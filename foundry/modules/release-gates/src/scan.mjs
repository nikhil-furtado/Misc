// Document scan: secret-shaped strings, personal data, machine-local paths and truncated-log markers in committed
// docs, and stray artefacts among tracked files. Findings carry path, line and kind; the matched text is never kept.
//
// Every built-in pattern runs in time linear in the line, because a committed doc may be hostile or minified:
// a pattern may start only where its run starts (a lookbehind refuses mid-run starts), a run is taken whole with
// `(?=(run))\N` (a possessive match: no backtracking into it), and every other quantifier is bounded. Lines longer
// than SCAN_WINDOW are read in overlapping windows, so no single regex call ever sees more than one window.
import { finding } from "./finding.mjs";
import { DEFAULT_MAX_FILE_BYTES, entrySize, matcher, readText } from "./files.mjs";

export const SCAN_WINDOW = 16_384;
const WINDOW_OVERLAP = 1_024;
const PLACEHOLDER = /CHANGE_?ME|REPLACE|PLACEHOLDER|EXAMPLE|YOUR[_-]|<[^<>]*>|\$\{|\$\(|\{\{|x{6,}|\*{4,}|\.{3}|^(?:password|secret|pass|token|changeme|redacted)$/i;
const ASSIGNED_NAME = /SECRET|TOKEN|PASSWORD|PASSWD|API_KEY|PRIVATE_KEY|ACCESS_KEY/;

/** Shannon entropy in bits per character. */
export function entropy(s) {
  const n = new Map();
  for (const c of s) n.set(c, (n.get(c) ?? 0) + 1);
  let h = 0;
  for (const k of n.values()) h -= (k / s.length) * Math.log2(k / s.length);
  return h;
}

/**
 * Conservative built-in secret shapes: published key prefixes, key blocks, tokens, credentials in URLs, assignments.
 * `group` is the captured value checked against placeholders; `name` must match the captured name group when set.
 */
export const SECRET_RULES = [
  { id: "private-key", re: new RegExp(["-----BEGIN [A-Z0-9 ]{0,40}PRIV", "ATE KEY-----"].join("")) },
  { id: "aws-access-key", re: /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/ },
  { id: "github-token", re: /\b(?:gh[pousr]_[A-Za-z0-9]{36,}|github_pat_[A-Za-z0-9_]{60,})\b/ },
  { id: "slack-token", re: /\bxox[abposr]-[A-Za-z0-9-]{10,}/ },
  { id: "payment-live-key", re: /\b(?:(?:sk|rk)_live_[A-Za-z0-9]{16,}|rzp_live_[A-Za-z0-9]{12,})\b/ },
  { id: "google-api-key", re: /\bAIza[0-9A-Za-z_-]{35}\b/ },
  { id: "llm-api-key", re: /\bsk-(?:ant-|proj-)?[A-Za-z0-9_-]{32,}/ },
  { id: "jwt", re: /(?<![A-Za-z0-9_-])eyJ(?=([A-Za-z0-9_-]{10,}))\1\.eyJ(?=([A-Za-z0-9_-]{10,}))\2\.[A-Za-z0-9_-]{10}/ },
  { id: "chat-bot-token", re: /\b\d{8,10}:AA[A-Za-z0-9_-]{33}\b/ },
  { id: "url-credentials", re: /(?<![a-z0-9+.-])(?=([a-z][a-z0-9+.-]{0,31}))\1:\/\/(?=([^\s:@/]{1,256}))\2:(?=([^\s@/]{6,512}))\3@/i, group: 3 },
  { id: "secret-assignment", re: /(?<![A-Za-z0-9_])(?=([A-Z0-9_]{1,128}))\1[ \t]{0,8}[:=][ \t]{0,8}["']?(?=([^\s"'`,;]{16,512}))\2/, name: 1, group: 2, entropy: 3.5 },
];

const MACHINE_PATH = /(?:^|[\s"'`(=:,[])(?:\/(?:home|Users)\/[A-Za-z0-9._-]{1,128}\/|[A-Za-z]:\\Users\\[A-Za-z0-9._ -]{1,128}\\|\/root\/)/;
const TRUNCATED = [
  /\[\.{3}[ \t]{0,4}\+?\d[\d,]{0,15}[ \t]{0,4}(?:bytes|lines|chars|characters|tokens)[ \t]{1,4}truncated/i,
  /\((?:output|log|lines?)[ \t]{1,4}truncated\)/i,
  /<truncated(?:[ \t]{1,4}\d{1,12}[ \t]{1,4}\w{1,20})?[ \t]{0,4}\/?>/i,
  /\[(?:output |log )?truncated\]/i,
  /\.{3}[ \t]{0,4}\(\d{1,12} (?:more )?lines? (?:omitted|truncated|hidden)\)/i,
];
// Local part taken whole from where its run starts; the domain is bounded (labels of at most 63, at most 10 labels).
const EMAIL = /(?<![A-Za-z0-9._%+-])(?=([A-Za-z0-9._%+-]{1,64}))\1@(?=((?:[A-Za-z0-9-]{1,63}\.){1,10}([A-Za-z]{2,24}))\b)\2/g;
const EMAIL_OK_DOMAINS = /(?:^|\.)(?:example\.(?:com|org|net)|example|test|invalid|localhost|local|noreply\.github\.com)$/i;
const FILE_TLDS = new Set(["png", "jpg", "jpeg", "svg", "webp", "gif", "js", "mjs", "ts", "tsx", "json", "md", "css", "html"]);
const PHONE = /(?<![\w+])\+\d{1,3}[ .-]?\(?\d{1,5}\)?(?:[ .-]?\d{2,5}){1,4}(?![\w])/g;

/** True when the value an assignment or URL rule captured is a placeholder or too uniform to be a secret. */
const looksPlaceholder = (v, minEntropy) => PLACEHOLDER.test(v) || (minEntropy ? entropy(v) < minEntropy : false);
const globalCopy = (re) => new RegExp(re.source, re.flags.includes("g") ? re.flags : `${re.flags}g`);

/** The pieces of a line that the regexes see: the line itself, or overlapping windows of a very long line. */
export function lineWindows(line, size = SCAN_WINDOW) {
  if (line.length <= size) return [line];
  const out = [];
  for (let at = 0; at < line.length; at += size - WINDOW_OVERLAP) {
    out.push(line.slice(at, at + size));
    if (at + size >= line.length) break;
  }
  return out;
}

/** The first match of `rule` in `text` whose value is not a placeholder (every match is considered), or null. */
function ruleHit(rule, text) {
  for (const m of text.matchAll(rule.g)) {
    if (rule.name && !ASSIGNED_NAME.test(m[rule.name] ?? "")) continue;
    if (rule.group && looksPlaceholder(m[rule.group] ?? "", rule.entropy)) continue;
    return m;
  }
  return null;
}

function personalData(text, emailOk) {
  const kinds = [];
  for (const m of text.matchAll(EMAIL)) {
    const [, local, domain, tld] = m;
    if (FILE_TLDS.has(tld.toLowerCase()) || EMAIL_OK_DOMAINS.test(domain) || emailOk(domain.toLowerCase()) || /^(?:git|noreply|no-reply)$/i.test(local)) continue;
    kinds.push("pii:email");
    break;
  }
  for (const m of text.matchAll(PHONE)) {
    const digits = m[0].replace(/\D/g, "").length;
    if (digits >= 10 && digits <= 15) { kinds.push("pii:phone"); break; }
  }
  return kinds;
}

/** Kinds found in one line, in a fixed order, each at most once (windows of a long line are merged). */
export function scanLine(line, { rules = SECRET_RULES.map((r) => ({ ...r, g: globalCopy(r.re) })), emailOk = () => false, window = SCAN_WINDOW } = {}) {
  const parts = lineWindows(line, window);
  const kinds = [];
  for (const rule of rules) {
    const hit = parts.reduce((m, p) => m ?? ruleHit(rule, p), null);
    // Only the rule id leaves this function: the matched text is dropped here.
    if (hit) kinds.push(`secret:${rule.id}`);
  }
  if (parts.some((p) => MACHINE_PATH.test(p))) kinds.push("machine-path");
  const pii = new Set(parts.flatMap((p) => personalData(p, emailOk)));
  for (const k of ["pii:email", "pii:phone"]) if (pii.has(k)) kinds.push(k);
  if (parts.some((p) => TRUNCATED.some((re) => re.test(p)))) kinds.push("truncated-log");
  return kinds;
}

const SECRET_HINT = "secret-shaped value; remove it, rotate it, and read it from the environment";
const HINTS = {
  "machine-path": "absolute path of one machine; write it relative to the repository root",
  "pii:email": "personal data in a committed file; use a placeholder or move it out of the repository",
  "pii:phone": "personal data in a committed file; use a placeholder or move it out of the repository",
  "truncated-log": "a pasted log was cut; regenerate it or link the full log instead",
};

/**
 * Scan doc files (relative paths under root) line by line. `extraSecretPatterns` are `{id, regex, flags?}` (a
 * pattern from config is the repository's own and is not checked for linear cost); `emailDomainsOk` are domain
 * globs that are not personal (the app's own support domain, say). Files over `maxBytes` are not read.
 */
export function scanDocs(root, files, { maxBytes = DEFAULT_MAX_FILE_BYTES, read = (f) => readText(root, f, maxBytes), extraSecretPatterns = [], emailDomainsOk = [], window = SCAN_WINDOW } = {}) {
  const rules = [...SECRET_RULES, ...extraSecretPatterns.map((p) => ({ id: p.id, re: new RegExp(p.regex, (p.flags ?? "").replace(/[gy]/g, "")) }))].map((r) => ({ ...r, g: globalCopy(r.re) }));
  const emailOk = matcher(emailDomainsOk);
  const out = [];
  for (const file of files) {
    const text = read(file);
    if (text === null) continue;
    text.split("\n").forEach((line, i) => {
      for (const kind of scanLine(line, { rules, emailOk, window })) {
        out.push(finding("scan", file, i + 1, kind, kind.startsWith("secret:") ? SECRET_HINT : HINTS[kind]));
      }
    });
  }
  return out;
}

export const DEFAULT_ARTEFACTS = ["**/__pycache__/**", "**/*.py{c,o}", "**/*.orig", "**/*.rej", "**/*.diff", "**/*.patch", "**/.DS_Store", "**/*.log", "**/.env", "**/.env.local", "**/.env.*.local", "**/.env.production", "**/npm-debug.log*"];
export const DEFAULT_ARTEFACT_OK = ["patches/**", "**/.env.example", "**/.env.sample", "**/.env.template"];

/** Tracked files that are build or session artefacts (caches, diff dumps, env files, logs) or larger than maxFileBytes. */
export function findArtefacts(root, files, { artefacts = DEFAULT_ARTEFACTS, artefactOk = DEFAULT_ARTEFACT_OK, maxFileBytes = 2_000_000 } = {}) {
  const isArtefact = matcher(artefacts);
  const ok = matcher(artefactOk);
  const out = [];
  for (const file of files) {
    if (ok(file)) continue;
    if (isArtefact(file)) { out.push(finding("scan", file, 0, "artefact", "a cache, dump, log or env file is committed; remove it from the index and ignore it")); continue; }
    const size = entrySize(root, file);
    if (size !== null && size > maxFileBytes) out.push(finding("scan", file, 0, "large-file", `over ${maxFileBytes} bytes; a dump or build output, or raise maxFileBytes deliberately`));
  }
  return out;
}
