// The scan check: secret-shaped strings in every tracked text file; personal data, machine-local paths and
// truncated-log markers in committed docs; stray artefacts among tracked files. Findings carry path, line and kind
// and a keyed fingerprint of the values, so an allow entry can pin them; never the matched text.
//
// Every built-in pattern runs in time linear in the line, because a committed doc may be hostile or minified:
// a pattern may start only where its run starts (a lookbehind refuses mid-run starts), a run is taken whole with
// `(?=(run))\N` (a possessive match: no backtracking into it), and every other quantifier is bounded. They read the
// whole line, however long, so a secret is never split at a window edge; only a repository's own secretPatterns
// (whose cost is not checked) are read in overlapping windows of SCAN_WINDOW characters.
import { createHmac } from "node:crypto";
import { finding } from "./finding.mjs";
import { DEFAULT_MAX_FILE_BYTES, entrySize, matcher, readForScan, readText } from "./files.mjs";

export const SCAN_WINDOW = 16_384;
export const WINDOW_OVERLAP = 1_024;
/** Secret rules read every tracked text file up to this size, whatever maxFileBytes says; a larger one is reported. */
export const SECRET_SCAN_CAP = 64 * 1024 * 1024;
const PLACEHOLDER = /CHANGE_?ME|REPLACE|PLACEHOLDER|EXAMPLE|YOUR[_-]|<[^<>]*>|\$\{|\$\(|\{\{|x{6,}|\*{4,}|\.{3}|^\[[A-Za-z][\w-]{0,31}(?::[\w-]{0,31})?\]$|^(?:password|secret|pass|token|changeme|redacted)$/i;
// An environment reference (process.env.API_KEY): a dotted path ending in an UPPER_SNAKE name. Not a value anywhere.
const ENV_REF = /^[A-Za-z_$][\w$]*(?:\.[A-Za-z_$][\w$]*)*\.[A-Z][A-Z0-9_]*$/;
/** A credential name: a word (split at _ . - and camelCase, any case) ends in secret, token, password, passwd or
 * passphrase, starts with secret, token or password (SECRETKEY), is "pass", or is "key" after api, private, access,
 * secret, signing or encryption. Plurals (tokens, SECRETS, passwords) are lists; PWD is a directory. */
export function credentialName(name) {
  const words = name.split(/[_.-]+|(?<=[a-z0-9])(?=[A-Z])/).filter(Boolean).map((w) => w.toLowerCase());
  return words.some((w, i) => /(?:secret|token|password|passwd|passphrase|apikey|privatekey|accesskey)$/.test(w) || /^(?:secret|token|password)(?!s)/.test(w) || w === "pass" || (w === "key" && /^(?:api|private|access|secret|signing|encryption)$/.test(words[i - 1] ?? "")));
}
/** Program source by extension: only there may an assigned value be an expression (codeShaped). */
export const CODE_FILE = /\.(?:[cm]?[jt]sx?|py|go|rs|java|kts?|cs|swift|rb|php|c|h|c(?:c|pp)|hpp|scala|dart)$/i;
// Code only, and only for a value that is not a quoted literal: a dotted or indexed path, a call (cut or balanced and
// chained), a regex literal, a short string's tail; or a whole-value `{name}` field. Docs and config never get it.
const CODE_PATH = /^[A-Za-z_$][\w$]*(?:\.[A-Za-z_$][\w$]*|\[[^[\]\s]{1,128}\])+$/;
const CODE_CALL = /^[A-Za-z_$][\w$.]*\((?:[^()]*\)[\w$.]*\()*[^()]*(?:\)[\w$.]*)?$/;
const FORMAT_FIELD = /^\{[A-Za-z_][A-Za-z0-9_.]{0,64}\}$/;
// Any file: a call followed by a return-type arrow is an interface sketch (`auth.password: hash(plain) -> str`).
const SIGNATURE = /[ \t]{0,8}->/y;
/** True when a captured value in a code file is an expression or a format field rather than a literal. */
export const codeShaped = (value, literal, afterQuote = false) => FORMAT_FIELD.test(value) || (!literal && (afterQuote || CODE_PATH.test(value) || CODE_CALL.test(value) || value.startsWith("/")));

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
 * `group` lists the groups that may hold the value (checked against placeholders); `name` is the group credentialName
 * judges; `literal` is set when the value was a closed quoted literal, `quote` when a quote opened an unclosed run.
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
  { id: "url-credentials", re: /(?<![a-z0-9+.-])(?=([a-z][a-z0-9+.-]{0,31}))\1:\/\/(?=([^\s:@/]{1,256}))\2:(?=([^\s@/]{6,512}))\3@/i, group: [3], inLiteral: true },
  // The name in any case, optionally quoted (JSON, YAML). The value is a closed quoted literal (groups 2, 3: any
  // character but a space and its own quote), else the run up to a space (groups 4, 5; ruleValues trims a , or ;).
  { id: "secret-assignment", re: /(?<![A-Za-z0-9_.-])(?=([A-Za-z0-9_.-]{1,128}))\1["']?[ \t]{0,8}[:=][ \t]{0,8}(?:(["'`])(?=((?:(?!\2)\S){16,512}))\3\2|(?=(["'`]?))\4(?=(\S{16,512}))\5)/, name: 1, literal: 3, quote: 4, group: [3, 5], entropy: 3.5 },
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
const compile = (rule, custom) => ({ ...rule, custom, g: globalCopy(rule.re) });
const BUILT_IN = SECRET_RULES.map((r) => compile(r, false));

/** The overlapping windows of a line (only a repository's own secretPatterns are read this way). */
export function lineWindows(line, size = SCAN_WINDOW, overlap = WINDOW_OVERLAP) {
  if (!(size > overlap) || !(overlap >= 0)) throw new RangeError(`a scan window (${size}) must be larger than its overlap (${overlap})`);
  if (line.length <= size) return [line];
  const out = [];
  for (let at = 0; at < line.length; at += size - overlap) {
    out.push(line.slice(at, at + size));
    if (at + size >= line.length) break;
  }
  return out;
}

/**
 * The values of every match of `rule` in `text` that is not a placeholder (the captured value group, or the whole
 * match for rules without one). In a code file (`code`) a value that is an expression or a format field is not a
 * secret either (codeShaped).
 */
function ruleValues(rule, text, code) {
  const out = [];
  const lastQuote = {};
  for (const m of text.matchAll(rule.g)) {
    if (rule.name && !credentialName(m[rule.name] ?? "")) continue;
    let value = rule.group ? m[rule.group.find((g) => m[g] !== undefined) ?? 0] : m[0];
    let literal = Boolean(rule.inLiteral || (rule.literal && m[rule.literal] !== undefined));
    const quote = (rule.quote && m[rule.quote]) || "";
    const end = m.index + m[0].length;
    if (rule.quote && !literal) {
      // A run a quote opened: its quote inside the run closed a literal too short to judge; its quote later on the line
      // (a space inside) or a run longer than the rule reads makes it a literal. An unquoted run loses a trailing , ;.
      if (quote && value.includes(quote)) continue;
      if (quote) literal = value.length >= 512 || (lastQuote[quote] ??= text.lastIndexOf(quote)) >= end;
      else value = value.replace(/[,;]+$/, "");
      SIGNATURE.lastIndex = end;
      if (!quote && CODE_CALL.test(value) && SIGNATURE.test(text)) continue;
    }
    if (rule.group && (looksPlaceholder(value, rule.entropy) || ENV_REF.test(value))) continue;
    if (code && rule.group && codeShaped(value, literal, Boolean(quote))) continue;
    out.push(value);
  }
  return out;
}

/** Personal data on a line: `[kind, values]` for each kind present, every value of that kind collected. */
function personalData(text, emailOk) {
  const emails = new Set();
  for (const m of text.matchAll(EMAIL)) {
    const [, local, domain, tld] = m;
    if (FILE_TLDS.has(tld.toLowerCase()) || EMAIL_OK_DOMAINS.test(domain) || emailOk(domain.toLowerCase()) || /^(?:git|noreply|no-reply)$/i.test(local)) continue;
    emails.add(`${local}@${domain}`.toLowerCase());
  }
  const phones = new Set();
  for (const m of text.matchAll(PHONE)) {
    const digits = m[0].replace(/\D/g, "");
    if (digits.length >= 10 && digits.length <= 15) phones.add(digits);
  }
  return [["pii:email", emails], ["pii:phone", phones]].filter(([, v]) => v.size > 0);
}

/**
 * A 16-hex-character fingerprint of a set of values (order does not matter): it tells a new value from a pinned one
 * and never shows it. It is an HMAC-SHA-256 keyed with `key` (integrity.config.json's fingerprintKey): a reader of a
 * report who does not have the key cannot test guesses against it, which matters for low-entropy values such as a
 * phone number. Without a key a fixed one is used and a phone number or a common address CAN be recovered by guessing.
 */
export const DEFAULT_FINGERPRINT_KEY = "release-gates/fingerprint/v1";
export const fingerprintOf = (values, key = DEFAULT_FINGERPRINT_KEY) => createHmac("sha256", key).update([...values].sort().join("\n")).digest("hex").slice(0, 16);

/**
 * Findings on one line, each kind at most once: `{kind, fingerprint}`. Built-in secret rules read the whole line,
 * custom ones (`custom: true`) windows. `docKinds: false` runs the secret rules only; `code` (a CODE_FILE line) lets
 * an assigned expression pass. A secret's fingerprint covers every value its rule matched on the line.
 */
export function lineFindings(line, { rules = BUILT_IN, emailOk = () => false, window = SCAN_WINDOW, docKinds = true, code = false, fingerprintKey = DEFAULT_FINGERPRINT_KEY } = {}) {
  const out = [];
  let windows = null;
  for (const rule of rules) {
    const parts = rule.custom ? (windows ??= lineWindows(line, window)) : [line];
    const values = new Set(parts.flatMap((p) => ruleValues(rule, p, code)));
    // Only the rule id and a keyed hash of every value it matched leave this function: the text is dropped here.
    if (values.size) out.push({ kind: `secret:${rule.id}`, fingerprint: fingerprintOf(values, fingerprintKey) });
  }
  if (!docKinds) return out;
  if (MACHINE_PATH.test(line)) out.push({ kind: "machine-path" });
  for (const [kind, values] of personalData(line, emailOk)) out.push({ kind, fingerprint: fingerprintOf(values, fingerprintKey) });
  if (TRUNCATED.some((re) => re.test(line))) out.push({ kind: "truncated-log" });
  return out;
}

/** Kinds found in one line (see lineFindings). */
export const scanLine = (line, opts) => lineFindings(line, opts).map((f) => f.kind);

const SECRET_HINT = "secret-shaped value; remove it, rotate it, and read it from the environment";
const HINTS = {
  "machine-path": "absolute path of one machine; write it relative to the repository root",
  "pii:email": "personal data in a committed file; use a placeholder or move it out of the repository",
  "pii:phone": "personal data in a committed file; use a placeholder or move it out of the repository",
  "truncated-log": "a pasted log was cut; regenerate it or link the full log instead",
};

/** Built-in rules plus the repository's own `{id, regex, flags?}` patterns (read in windows: their cost is unchecked). */
const rulesWith = (extra) => [...BUILT_IN, ...extra.map((p) => compile({ id: p.id, re: new RegExp(p.regex, (p.flags ?? "").replace(/[gy]/g, "")) }, true))];

/**
 * Scan tracked files. The secret rules read every non-binary file whatever the doc scope or maxBytes says (the config
 * is the checked repository's); a text file over `cap` is `secret:unscanned`, which no allow entry covers. Doc files
 * that fit `maxBytes` also get the doc checks. `staged` (readIndex's `[path, versions]` pairs) adds the index content:
 * a file is scanned as staged and as in the working tree when the two differ. Returns `{findings, stats: {scanned,
 * docs, excluded, binary, unread}}` (`excluded`: secret rules only; `unread`: no readable content). CODE_FILE paths
 * get codeShaped.
 */
export function scanFiles(root, files, { isDoc = () => true, maxBytes = DEFAULT_MAX_FILE_BYTES, cap = SECRET_SCAN_CAP, read = (f) => readForScan(root, f, cap), staged = null, extraSecretPatterns = [], emailDomainsOk = [], window = SCAN_WINDOW, fingerprintKey } = {}) {
  const rules = rulesWith(extraSecretPatterns);
  const emailOk = matcher(emailDomainsOk);
  const stats = { scanned: 0, docs: 0, excluded: 0, binary: 0, unread: 0 };
  const out = [];
  const scanOne = (file, versions) => {
    const texts = [];
    for (const v of versions) if (typeof v.text === "string" && !texts.some((t) => t.text === v.text)) texts.push(v);
    if (versions.some((v) => v.skip === "too-large")) out.push(finding("scan", file, 0, "secret:unscanned", `over ${cap} bytes, too large to scan for secrets; remove it from the repository`));
    if (texts.length === 0) {
      if (versions.some((v) => v.skip === "binary")) stats.binary++;
      else if (!versions.some((v) => v.skip === "too-large")) stats.unread++;
      return;
    }
    stats.scanned++;
    const code = CODE_FILE.test(file);
    let anyDoc = false;
    for (const r of texts) {
      const docKinds = isDoc(file) && r.size <= maxBytes && !r.text.includes("\0");
      anyDoc ||= docKinds;
      r.text.split("\n").forEach((line, i) => {
        for (const { kind, fingerprint } of lineFindings(line, { rules, emailOk, window, docKinds, code, fingerprintKey })) {
          out.push(finding("scan", file, i + 1, kind, kind.startsWith("secret:") ? SECRET_HINT : HINTS[kind], fingerprint));
        }
      });
    }
    stats[anyDoc ? "docs" : "excluded"]++;
  };
  // The staged versions arrive in index order, one batch of blobs at a time; each is scanned with its working copy.
  const wanted = new Set(files);
  const done = new Set();
  for (const [file, versions] of staged ?? []) if (wanted.has(file) && !done.has(file)) { done.add(file); scanOne(file, [...versions, read(file)]); }
  for (const file of files) if (!done.has(file)) scanOne(file, [read(file)]);
  return { findings: out, stats };
}

/**
 * Scan doc files (relative paths under root) with every rule. `read(file)` returns the text or null; by default files
 * over `maxBytes` are not read. `emailDomainsOk` are domain globs that are not personal (the app's support domain).
 */
export function scanDocs(root, files, { maxBytes = DEFAULT_MAX_FILE_BYTES, read = (f) => readText(root, f, maxBytes), extraSecretPatterns = [], emailDomainsOk = [], window = SCAN_WINDOW } = {}) {
  const text = (f) => { const t = read(f); return t === null ? { skip: "unread" } : { text: t, size: 0 }; };
  return scanFiles(root, files, { read: text, maxBytes: Infinity, extraSecretPatterns, emailDomainsOk, window }).findings;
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
