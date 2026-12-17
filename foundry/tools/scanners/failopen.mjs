// Fail-open scanner (C12). It finds the shapes that make an unconfigured deploy open: a literal default on a
// secret, Math.random in runtime code, a dev bypass flag outside its one home, NODE_ENV used alone as a guard,
// and a handler that turns an error into a 200 with an empty list. Test files are not runtime code and are skipped.
import { blankComments, escapeRe, lineOf, loadPatterns, makeFinding, runScanners } from "./lib.mjs";

const P = loadPatterns("failopen");
export const RULE_DEFS = P.rules;
const DEF = Object.fromEntries(P.rules.map((r) => [r.id, r]));
const SECRET_TOKENS = new Set(P.secretNameTokens);
const SECRET_SUFFIX = new RegExp(P.suffixPattern);
const HASH_EXEMPT = new Set(P.hashExemptTokens);
const SKIP_RANDOM_LAYERS = new Set(P.mathRandomSkipLayers);
const RE = Object.fromEntries(Object.entries(P.patterns).map(([k, v]) => [k, new RegExp(v, "g")]));

// Anchored: an env read starts where no identifier character or dot precedes it, so a long word run costs one try.
const ENV = String.raw`(?<![\w$.])(?:[A-Za-z_$][\w$]*\.)*env\b`;
const NAME = String.raw`(?:\.get\(\s*["'\`]([A-Za-z_]\w*)["'\`]\s*\)|\.([A-Za-z_]\w*)|\[\s*["'\`]([A-Za-z_]\w*)["'\`]\s*\])`;
const ENV_DEFAULT = new RegExp(`${ENV}${NAME}(?:\\s*!|\\s+as\\s+[\\w.<>]+)?\\s*(?:\\?\\?=?|\\|\\|=?)\\s*(["'\`])(\\4)?`, "g");
const ENV_IDENT_DEFAULT = new RegExp(`${ENV}${NAME}\\s*(?:\\?\\?=?|\\|\\|=?)\\s*([A-Z][A-Z0-9_]{2,})\\b(?!\\s*[.(\\[])`, "g");
const ENV_TERNARY = new RegExp(`${ENV}${NAME}\\s*\\?\\s*[^:?\\n{}]{1,80}?\\s*:\\s*(["'\`])(\\4)?`, "g");
const ENV_DESTRUCT = /\{([^{}]{1,600})\}\s*=\s*(?:[A-Za-z_$][\w$]*\.)*env\b/g;
const DESTRUCT_ENTRY = /^\s*([A-Za-z_$][\w$]*)\s*(?::\s*([A-Za-z_$][\w$]*))?\s*=\s*(["'`])(\3)?/;
const PY_GET = /\b(?:os\.environ\.get|os\.getenv|environ\.get|getenv|environ\.setdefault)\(\s*["']([A-Za-z_]\w*)["']\s*,\s*(["'])(\2)?/g;
const PY_OR = /\b(?:os\.environ\.get|os\.getenv|environ\.get|getenv)\(\s*["']([A-Za-z_]\w*)["']\s*\)\s*or\s*(["'])(\2)?/g;
const PY_FIELD = /^[ \t]*([a-z_]\w*)\s*:\s*(?:str|SecretStr|Optional\[str\])\s*=\s*(["'])(\2)?/gm;

const nameTokens = (name) => name.replace(/([a-z0-9])([A-Z])/g, "$1_$2").toUpperCase().split(/[^A-Z0-9]+/).filter(Boolean);

/** Does a variable or env name denote a secret: SECRET, PASSWORD, TOKEN, KEY, HASH and kin, never a public key or a commit hash. */
export function isSecretName(name) {
  const tokens = nameTokens(name);
  if (tokens.some((t) => t.includes("PUBLIC"))) return false;
  // A token is secret when it is a secret word or ends with one: JWTSECRET, DBPASSWORD and APIKEY count like JWT_SECRET.
  const hits = tokens.filter((t) => SECRET_TOKENS.has(t) || SECRET_SUFFIX.test(t));
  if (!hits.length) return false;
  const commitHash = (t) => t.endsWith("HASH") && (tokens.some((x) => HASH_EXEMPT.has(x)) || [...HASH_EXEMPT].some((x) => t === `${x}HASH`));
  return !hits.every(commitHash);
}

export const isBypassHome = (info, opts) => {
  const home = opts.devBypassHome ?? P.devBypassHome;
  return opts.moduleId === home || `/${info.rel}`.includes(`/modules/${home}/`);
};

function* matches(re, text) {
  re.lastIndex = 0;
  for (let m = re.exec(text); m; m = re.exec(text)) {
    if (m[0] === "") re.lastIndex++;
    yield m;
  }
}

function secretDefaults(text, kind) {
  const hits = [];
  const add = (index, names, empty) => { if (names.some((n) => n && isSecretName(n))) hits.push({ index, empty }); };
  if (kind === "py") {
    for (const m of matches(PY_GET, text)) add(m.index, [m[1]], Boolean(m[3]));
    for (const m of matches(PY_OR, text)) add(m.index, [m[1]], Boolean(m[3]));
    for (const m of matches(PY_FIELD, text)) add(m.index, [m[1]], Boolean(m[3]));
    return hits;
  }
  for (const m of matches(ENV_IDENT_DEFAULT, text)) add(m.index, [m[1] ?? m[2] ?? m[3]], false);
  for (const re of [ENV_DEFAULT, ENV_TERNARY]) {
    for (const m of matches(re, text)) {
      const before = text.slice(Math.max(0, m.index - 80), m.index);
      const assigned = /([A-Za-z_$][\w$]*)\s*(?::[^=;]{1,60})?=\s*(?:await\s+)?$/.exec(before);
      add(m.index, [m[1] ?? m[2] ?? m[3], assigned?.[1]], Boolean(m[5]));
    }
  }
  for (const m of matches(ENV_DESTRUCT, text)) {
    let offset = m.index + 1;
    for (const part of m[1].split(",")) {
      const entry = DESTRUCT_ENTRY.exec(part);
      if (entry) add(offset, [entry[1], entry[2]], Boolean(entry[4]));
      offset += part.length + 1;
    }
  }
  return hits;
}

function swallowed(text) {
  const hits = [];
  for (const m of matches(RE.swallowedEmpty, text)) {
    const around = text.slice(m.index, m.index + m[0].length + 120);
    if (!/status\s*\(\s*[45]\d\d|status\s*:\s*[45]\d\d|\b[45]\d\d\b/.test(around)) hits.push(m.index);
  }
  return hits;
}

const SAFE_CONTEXT = new RegExp(`\\b(?:${P.nodeEnvSafeContext.map(escapeRe).join("|")})\\b`);
const ASSIGNED = /([A-Za-z_$][\w$]*)\s*(?::[^=;\n]{1,60})?=(?![=>])[^=;\n]*$/;
/** A flag such as isProduction counts as context only where the file defines it from APP_ENV. */
const flagFromAppEnv = (text, flag) => new RegExp(`\\b${escapeRe(flag)}\\s*(?::[^=;\\n]{1,60})?=(?![=>])[^;\\n]*\\bAPP_ENV\\b`).test(text);

function nodeEnvGuards(text) {
  if (!text.includes("NODE_ENV")) return [];
  const lines = text.split("\n");
  const hits = [];
  for (const m of matches(RE.nodeEnv, text)) {
    const line = lineOf(text, m.index);
    const own = lines[line - 1];
    const lineStart = m.index - (text.lastIndexOf("\n", m.index - 1) + 1);
    // The variable that receives the comparison is not context: `const isProduction = NODE_ENV === "production"` guards nothing.
    const target = ASSIGNED.exec(own.slice(0, lineStart))?.[1];
    const ownLine = target ? own.replace(new RegExp(`\\b${escapeRe(target)}\\b`), "") : own;
    const window = [...lines.slice(Math.max(0, line - 4), line - 1), ownLine, ...lines.slice(line, line + 3)].join("\n");
    const safe = SAFE_CONTEXT.test(window) || P.nodeEnvSafeFlags.some((f) => new RegExp(`\\b${escapeRe(f)}\\b`).test(window) && flagFromAppEnv(text, f));
    if (!safe) hits.push(m.index);
  }
  return hits;
}

export const failopenScanner = {
  id: "failopen",
  scan(file, _state, opts) {
    const { info } = file;
    if (file.text === null || !info.isCode || info.isTest) return [];
    const kind = info.ext === ".py" ? "py" : "js";
    const text = blankComments(file.text, kind);
    const out = new Map();
    const hit = (id, index) => { const line = lineOf(text, index); out.set(`${id}:${line}`, makeFinding(DEF[id], info.rel, line)); };
    for (const { index, empty } of secretDefaults(text, kind)) hit(`failopen.secret-${empty ? "empty-default" : "default"}`, index);
    if (!SKIP_RANDOM_LAYERS.has(opts.layer)) for (const m of matches(RE.mathRandom, text)) hit("failopen.math-random", m.index);
    if (!isBypassHome(info, opts)) {
      for (const m of matches(RE.bypassFlag, text)) hit("failopen.bypass-flag", m.index);
      for (const m of matches(RE.staticCode, text)) hit("failopen.fixed-otp", m.index);
      for (const m of matches(RE.fakeLoginPath, text)) hit("failopen.dummy-login", m.index);
    }
    for (const index of nodeEnvGuards(text)) hit("failopen.node-env-guard", index);
    for (const index of swallowed(text)) hit("failopen.swallowed-empty", index);
    return [...out.values()];
  },
};

export const scanFailOpen = (root, opts = {}) => runScanners([failopenScanner], { root, ...opts });
