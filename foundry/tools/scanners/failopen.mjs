// Fail-open scanner (C12). It finds the shapes that make an unconfigured deploy open: a literal default on a
// secret, Math.random in runtime code, a dev bypass flag outside its one home, NODE_ENV used alone as a guard,
// and a handler that turns an error into a 200 with an empty list. Test files are not runtime code and are skipped.
import { STR, escapeRe, isPlaceholder, lexCode, lineOf, loadPatterns, makeFinding, runScanners } from "./lib.mjs";
const P = loadPatterns("failopen");
export const RULE_DEFS = P.rules;
const DEF = Object.fromEntries(P.rules.map((r) => [r.id, r]));
const SECRET_TOKENS = new Set(P.secretNameTokens);
const SECRET_SUFFIX = new RegExp(P.suffixPattern);
const HASH_EXEMPT = new Set(P.hashExemptTokens);
const PUBLIC_TOKENS = P.publicTokens;
const QUALIFIERS = new Set(P.qualifierTokens);
const SUFFIX_WORDS = new Set(P.suffixExemptWords);
const DATA_KEYS = new Set(P.dataKeyPrefixes);
const SKIP_RANDOM_LAYERS = new Set(P.mathRandomSkipLayers);
const RE = Object.fromEntries(Object.entries(P.patterns).map(([k, v]) => [k, new RegExp(v, k === "bypassFlag" ? P.bypassFlagFlags : "g")]));
// Anchored: an env read starts where no identifier character or dot precedes it, so a long word run costs one try.
const ENV = String.raw`(?<![\w$.])(?:[A-Za-z_$][\w$]*\.)*env\b`;
const NAME = String.raw`(?:\.get\(\s*["'\`]([A-Za-z_]\w*)["'\`]\s*\)|\.([A-Za-z_]\w*)|\[\s*["'\`]([A-Za-z_]\w*)["'\`]\s*\])`;
const ENV_DEFAULT = new RegExp(`${ENV}${NAME}(?:\\s*!|\\s+as\\s+[\\w.<>]+)?\\)?(?:\\?\\.\\w+\\(\\s*\\))?\\s*(?:\\?\\?=?|\\|\\|=?)\\s*(["'\`])(\\4)?`, "g");
const ENV_IDENT_DEFAULT = new RegExp(`${ENV}${NAME}\\s*(?:\\?\\?=?|\\|\\|=?)\\s*([A-Z][A-Z0-9_]{2,})\\b(?!\\s*[.(\\[])`, "g");
const ENV_TERNARY = new RegExp(`${ENV}${NAME}\\s*\\?\\s*[^:?\\n{}]{1,80}?\\s*:\\s*(["'\`])(\\4)?`, "g");
const ENV_DESTRUCT = /\{([^{}]{1,600})\}\s*=\s*(?:[A-Za-z_$][\w$]*\.)*env\b/g;
const DESTRUCT_ENTRY = /^\s*([A-Za-z_$][\w$]*)\s*(?::\s*([A-Za-z_$][\w$]*))?\s*=\s*(["'`])(\3)?/;
const PY_GET = /\b(?:os\.environ\.get|os\.getenv|environ\.get|getenv|environ\.setdefault)\(\s*["']([A-Za-z_]\w*)["']\s*,\s*(?:default\s*=\s*)?(["'])(\2)?/g;
const PY_OR = /\b(?:os\.environ\.get|os\.getenv|environ\.get|getenv)\(\s*["']([A-Za-z_]\w*)["']\s*\)\s*or\s*(["'])(\2)?/g;
const PY_FIELD = /^[ \t]*([A-Za-z_]\w*)\s*:\s*(?:str|SecretStr|Optional\[str\])\s*=\s*(?:Field\(\s*(?:default\s*=\s*)?)?(["'])(\2)?/gm;
// A schema default on a secret key (zod: JWT_SECRET: z.string().default("dev")), and a default given in a second
// statement to a variable read from the environment (let s = process.env.X; s ||= "dev" / if (!s) s = "dev").
const ZOD_DEFAULT = /\b([A-Za-z_$][\w$]*)["'`]?\s*:\s*z\s*\.[^\n]{0,160}?\.default\(\s*(["'`])(\2)?/g;
const LET_ENV = new RegExp(`\\b(?:let|var)\\s+([A-Za-z_$][\\w$]*)\\s*(?::[^=;\\n]{1,60})?=\\s*${ENV}${NAME}`, "g");
// A shell or compose default on a secret: ${NAME:-literal}, ${NAME-literal}, ${NAME:=literal}; ${NAME:?} fails closed.
const SHELL_FILE = /\.(?:sh|bash|zsh|ya?ml|env)$|^\.env|^Dockerfile|\.dockerfile$/i;
const SHELL_DEFAULT = /\$\{([A-Za-z_]\w*):?[-=]([^}\n]{0,256})\}/g;
// A Dockerfile ARG or ENV with a literal value bakes a default into the image (ARG X=v, ENV X=v, ENV X v); ${...} is a reference.
const DOCKER_DEFAULT = /^[ \t]*(?:ARG|ENV)[ \t]+([A-Za-z_]\w*)(?:=|[ \t]+)(?!["']?\$)([^\s\\]{1,256})/gim;
// In markup only <script> bodies (and an Astro --- fence) are code: template text is never blanked, so a /* there hides
// nothing. A tag that would not change state (a "<script>" string inside a script) is code text, not a boundary.
const MARKUP = new Set([".vue", ".svelte", ".astro"]);
const MARKUP_CODE = /<script\b[^>]{0,500}>|<\/script\s*>|^---[ \t]*$/gim;
function lexFile(raw, ext) {
  if (!MARKUP.has(ext)) return lexCode(raw, ext === ".py" ? "py" : "js");
  const [mask, out] = [new Uint8Array(raw.length), []];
  let [code, from] = [false, 0];
  const take = (to, lex) => {
    const lexed = lex ? lexCode(raw.slice(from, to), "js") : { text: raw.slice(from, to).replace(/\r(?!\n)/g, "\n"), mask: [] };
    out.push(lexed.text); mask.set(lexed.mask, from); from = to;
  };
  for (const m of raw.matchAll(MARKUP_CODE)) {
    const open = m[0][0] !== "-" ? m[0][1] !== "/" : ext === ".astro" ? !code : code;
    if (open !== code) { take(m.index, code); take(m.index + m[0].length, false); code = open; }
  }
  take(raw.length, code);
  return { text: out.join(""), mask };
}
const nameTokens = (name) => name.replace(/([a-z0-9])([A-Z])/g, "$1_$2").toUpperCase().split(/[^A-Z0-9]+/).filter(Boolean);
/** Does a variable or env name denote a secret: SECRET, PASSWORD, TOKEN, KEY, HASH and kin, never a public key or a commit hash. */
export function isSecretName(name) {
  const tokens = nameTokens(name);
  if (tokens.some((t) => PUBLIC_TOKENS.some((p) => t.includes(p)))) return false;
  // A trailing qualifier names a setting about a secret, not the secret: SALT_ROUNDS, PASSWORD_MIN_LENGTH, TOKEN_URL.
  if (QUALIFIERS.has(tokens.at(-1))) return false;
  // A token is secret when it is a secret word or ends with one: JWTSECRET, DBPASSWORD and APIKEY count like JWT_SECRET;
  // an ordinary word that happens to end in one (MONKEY, BASALT) and a data-structure key (CACHE_KEY, SORT_KEY) do not.
  const hits = tokens.filter((t, i) => (SECRET_TOKENS.has(t) || (SECRET_SUFFIX.test(t) && !SUFFIX_WORDS.has(t))) && !(t === "KEY" && DATA_KEYS.has(tokens[i - 1])));
  if (!hits.length) return false;
  const commitHash = (t) => t.endsWith("HASH") && (tokens.some((x) => HASH_EXEMPT.has(x)) || [...HASH_EXEMPT].some((x) => t === `${x}HASH`));
  return !hits.every(commitHash);
}

/** The bypass home is the module itself, in the repository (modules/), in an app (src/foundry/) or as an app's merge base (.foundry/base/). */
export const isBypassHome = (info, opts) => {
  const home = opts.devBypassHome ?? P.devBypassHome;
  return opts.moduleId === home || ["modules", "src/foundry", ".foundry/base"].some((at) => `/${info.rel}`.includes(`/${at}/${home}/`));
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
  for (const m of matches(ZOD_DEFAULT, text)) add(m.index, [m[1]], Boolean(m[3]));
  for (const m of matches(LET_ENV, text)) {
    const v = escapeRe(m[1]);
    const later = new RegExp(`\\b${v}\\s*(?:\\|\\||\\?\\?)=\\s*(["'\`])(\\1)?|\\bif\\s*\\(\\s*!\\s*${v}\\s*\\)\\s*\\{?\\s*${v}\\s*=\\s*(["'\`])(\\3)?`).exec(text.slice(m.index + m[0].length, m.index + m[0].length + 300));
    if (later) add(m.index, [m[1], m[2] ?? m[3] ?? m[4]], Boolean(later[2] ?? later[4]));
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
const SAFE_CONTEXT = new Set(P.nodeEnvSafeContext);
const SAFE_WORD = new RegExp(`\\b(?:${[...P.nodeEnvSafeContext, ...P.nodeEnvSafeFlags].map(escapeRe).join("|")})\\b`, "g");
const ASSIGNED = /([A-Za-z_$][\w$]*)\s*(?::[^=;\n]{1,60})?=(?![=>])[^=;\n]*$/;
/** A flag such as isProduction counts as context only where the file defines it from APP_ENV (one bounded test per file and flag). */
const flagFromAppEnv = (text, flag) => new RegExp(`\\b${escapeRe(flag)}\\s*(?::[^=;\\n]{1,60})?=(?![=>])[^;\\n]{0,200}\\bAPP_ENV\\b`).test(text);
// NODE_ENV comparisons with no APP_ENV, assertNotProduction or APP_ENV-defined flag within three lines. Every per-line
// and per-file fact is computed once, so many comparisons on one long line stay linear in the text.
function nodeEnvGuards(text) {
  if (!text.includes("NODE_ENV")) return [];
  const lines = text.split("\n");
  const starts = [0];
  for (const l of lines) starts.push(starts.at(-1) + l.length + 1);
  const words = new Map();
  const wordsOn = (i) => {
    if (!words.has(i)) { const w = new Map(); for (const m of lines[i].matchAll(SAFE_WORD)) w.set(m[0], (w.get(m[0]) ?? 0) + 1); words.set(i, w); }
    return words.get(i);
  };
  const fromAppEnv = new Map();
  const counts = (w) => SAFE_CONTEXT.has(w) || (fromAppEnv.has(w) ? fromAppEnv.get(w) : fromAppEnv.set(w, flagFromAppEnv(text, w)).get(w));
  const hits = [];
  for (const m of matches(RE.nodeEnv, text)) {
    const at = lineOf(text, m.index) - 1;
    const col = m.index - starts[at];
    // The variable that receives the comparison is not context: `const isProduction = NODE_ENV === "production"` guards nothing.
    const target = ASSIGNED.exec(lines[at].slice(Math.max(0, col - 200), col))?.[1];
    let safe = false;
    for (let i = Math.max(0, at - 3); i <= Math.min(lines.length - 1, at + 3) && !safe; i++) {
      for (const [w, n] of wordsOn(i)) if ((i !== at || w !== target || n > 1) && counts(w)) { safe = true; break; }
    }
    if (!safe) hits.push(m.index);
  }
  return hits;
}
function shellDefaults(raw, rel) {
  const text = raw.replace(/^[ \t]*#.*$/gm, "");
  const lines = new Set();
  const docker = /^Dockerfile|\.dockerfile$/i.test(rel.slice(rel.lastIndexOf("/") + 1)) ? [...matches(DOCKER_DEFAULT, text)] : [];
  for (const m of [...matches(SHELL_DEFAULT, text), ...docker]) {
    const value = m[2].trim().replace(/^(["'])(.*)\1$/, "$2");
    if (value && !isPlaceholder(value) && isSecretName(m[1])) lines.add(lineOf(text, m.index));
  }
  return [...lines].map((line) => makeFinding(DEF["failopen.secret-default"], rel, line));
}
export const failopenScanner = {
  id: "failopen",
  scan(file, _state, opts) {
    const { info } = file;
    if (file.text === null || info.isTest) return [];
    if (!info.isCode) return SHELL_FILE.test(info.base) ? shellDefaults(file.text, info.rel) : [];
    const kind = info.ext === ".py" ? "py" : "js";
    const { text, mask } = lexFile(file.text, info.ext);
    const out = new Map();
    const hit = (id, index) => { const line = lineOf(text, index); out.set(`${id}:${line}`, makeFinding(DEF[id], info.rel, line)); };
    for (const { index, empty } of secretDefaults(text, kind)) hit(`failopen.secret-${empty ? "empty-default" : "default"}`, index);
    // Text inside a plain quoted string only names the call; a bypass flag in a string is still a read (env["X"]).
    if (!SKIP_RANDOM_LAYERS.has(opts.layer)) for (const m of matches(kind === "py" ? RE.pyRandom : RE.mathRandom, text)) if (mask[m.index] !== STR) hit("failopen.math-random", m.index);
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
