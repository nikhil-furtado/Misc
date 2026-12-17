// Document scan: secret-shaped strings, personal data, machine-local paths and truncated-log markers in committed
// docs, and stray artefacts among tracked files. Findings carry path, line and kind; the matched text is never kept.
import { statSync } from "node:fs";
import { join } from "node:path";
import { finding } from "./finding.mjs";
import { matcher, readText } from "./files.mjs";

const PLACEHOLDER = /CHANGE_?ME|REPLACE|PLACEHOLDER|EXAMPLE|YOUR[_-]|<[^>]*>|\$\{|\$\(|\{\{|x{6,}|\*{4,}|\.{3}|^(?:password|secret|pass|token|changeme|redacted)$/i;

/** Shannon entropy in bits per character. */
export function entropy(s) {
  const n = new Map();
  for (const c of s) n.set(c, (n.get(c) ?? 0) + 1);
  let h = 0;
  for (const k of n.values()) h -= (k / s.length) * Math.log2(k / s.length);
  return h;
}

/** Conservative built-in secret shapes: published key prefixes, key blocks, tokens, credentials in URLs, assignments. */
export const SECRET_RULES = [
  { id: "private-key", re: new RegExp(["-----BEGIN [A-Z0-9 ]*PRIV", "ATE KEY-----"].join("")) },
  { id: "aws-access-key", re: /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/ },
  { id: "github-token", re: /\b(?:gh[pousr]_[A-Za-z0-9]{36,}|github_pat_[A-Za-z0-9_]{60,})\b/ },
  { id: "slack-token", re: /\bxox[abposr]-[A-Za-z0-9-]{10,}/ },
  { id: "payment-live-key", re: /\b(?:(?:sk|rk)_live_[A-Za-z0-9]{16,}|rzp_live_[A-Za-z0-9]{12,})\b/ },
  { id: "google-api-key", re: /\bAIza[0-9A-Za-z_-]{35}\b/ },
  { id: "llm-api-key", re: /\bsk-(?:ant-|proj-)?[A-Za-z0-9_-]{32,}/ },
  { id: "jwt", re: /\beyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/ },
  { id: "chat-bot-token", re: /\b\d{8,10}:AA[A-Za-z0-9_-]{33}\b/ },
  { id: "url-credentials", re: /\b[a-z][a-z0-9+.-]*:\/\/[^\s:@/]+:([^\s@/]{6,})@/i, group: 1 },
  { id: "secret-assignment", re: /\b[A-Z0-9_]*(?:SECRET|TOKEN|PASSWORD|PASSWD|API_KEY|PRIVATE_KEY|ACCESS_KEY)[A-Z0-9_]*\s*[:=]\s*["']?([^\s"'`,;]{16,})/, group: 1, entropy: 3.5 },
];

const MACHINE_PATH = /(?:^|[\s"'`(=:,[])(?:\/(?:home|Users)\/[A-Za-z0-9._-]+\/|[A-Za-z]:\\Users\\[A-Za-z0-9._ -]+\\|\/root\/)/;
const TRUNCATED = [
  /\[\.{3}\s*\+?\d[\d,]*\s*(?:bytes|lines|chars|characters|tokens)\s+truncated/i,
  /\((?:output|log|lines?)\s+truncated\)/i,
  /<truncated(?:\s+\d+\s+\w+)?\s*\/?>/i,
  /\[(?:output |log )?truncated\]/i,
  /\.{3}\s*\(\d+ (?:more )?lines? (?:omitted|truncated|hidden)\)/i,
];
const EMAIL = /\b([A-Za-z0-9._%+-]+)@((?:[A-Za-z0-9-]+\.)+([A-Za-z]{2,}))\b/g;
const EMAIL_OK_DOMAINS = /(?:^|\.)(?:example\.(?:com|org|net)|example|test|invalid|localhost|local|noreply\.github\.com)$/i;
const FILE_TLDS = new Set(["png", "jpg", "jpeg", "svg", "webp", "gif", "js", "mjs", "ts", "tsx", "json", "md", "css", "html"]);
const PHONE = /(?<![\w+])\+\d{1,3}[ .-]?\(?\d{1,5}\)?(?:[ .-]?\d{2,5}){1,4}(?![\w])/g;

/** True when the value an assignment or URL rule captured is a placeholder or too uniform to be a secret. */
const looksPlaceholder = (v, minEntropy) => PLACEHOLDER.test(v) || (minEntropy ? entropy(v) < minEntropy : false);

function personalData(line, emailOk) {
  const kinds = [];
  for (const m of line.matchAll(EMAIL)) {
    const [, local, domain, tld] = m;
    if (FILE_TLDS.has(tld.toLowerCase()) || EMAIL_OK_DOMAINS.test(domain) || emailOk(domain.toLowerCase()) || /^(?:git|noreply|no-reply)$/i.test(local)) continue;
    kinds.push("pii:email");
    break;
  }
  for (const m of line.matchAll(PHONE)) {
    const digits = m[0].replace(/\D/g, "").length;
    if (digits >= 10 && digits <= 15) { kinds.push("pii:phone"); break; }
  }
  return kinds;
}

/**
 * Scan doc files (relative paths under root) line by line. `extraSecretPatterns` are `{id, regex, flags?}`;
 * `emailDomainsOk` are domain globs that are not personal (the app's own support domain, say).
 */
export function scanDocs(root, files, { read = (f) => readText(root, f), extraSecretPatterns = [], emailDomainsOk = [] } = {}) {
  const rules = [...SECRET_RULES, ...extraSecretPatterns.map((p) => ({ id: p.id, re: new RegExp(p.regex, (p.flags ?? "").replace(/[gy]/g, "")) }))];
  const emailOk = matcher(emailDomainsOk);
  const out = [];
  for (const file of files) {
    const text = read(file);
    if (text === null) continue;
    text.split("\n").forEach((line, i) => {
      const at = i + 1;
      for (const rule of rules) {
        const m = rule.re.exec(line);
        if (!m || (rule.group && looksPlaceholder(m[rule.group] ?? "", rule.entropy))) continue;
        out.push(finding("scan", file, at, `secret:${rule.id}`, "secret-shaped value; remove it, rotate it, and read it from the environment"));
      }
      if (MACHINE_PATH.test(line)) out.push(finding("scan", file, at, "machine-path", "absolute path of one machine; write it relative to the repository root"));
      for (const kind of personalData(line, emailOk)) out.push(finding("scan", file, at, kind, "personal data in a committed file; use a placeholder or move it out of the repository"));
      if (TRUNCATED.some((re) => re.test(line))) out.push(finding("scan", file, at, "truncated-log", "a pasted log was cut; regenerate it or link the full log instead"));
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
    let size;
    try { size = statSync(join(root, file)).size; } catch { continue; }
    if (size > maxFileBytes) out.push(finding("scan", file, 0, "large-file", `over ${maxFileBytes} bytes; a dump or build output, or raise maxFileBytes deliberately`));
  }
  return out;
}
