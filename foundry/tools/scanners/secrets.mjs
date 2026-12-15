// Secret-shape scanner (C11). It encodes shapes (prefixes, lengths, entropy), never values, and reports
// rule, file and line only. A documented example key is allowed only in test files and only by its sha-256.
import { charClasses, compileRules, entropy, isPlaceholder, loadPatterns, makeFinding, runScanners, scanLines, sha256 } from "./lib.mjs";

const P = loadPatterns("secrets");
export const RULE_DEFS = P.rules;
const RULES = compileRules(P.rules);
const NAME_RULES = P.rules.filter((r) => r.nameRegex).map((r) => ({ ...r, re: new RegExp(r.nameRegex), except: r.nameExcept ? new RegExp(r.nameExcept) : null }));
const ALLOWED = new Set(P.allowSha256);
const WEAK = /^(?:password|passwd|pass|secret|postgres|root|admin|test|user|username|example|changeme|dev|demo)$/i;
const TAIL_NOT_SECRET = new Set(P.keyTailsNotSecret);
const LOOPBACK = /^(?:localhost|127\.0\.0\.1|0\.0\.0\.0|\[::1\]|host\.docker\.internal)$/i;
const WORDY = /^-{0,2}(?:[a-z]+|[A-Z][a-z]+|\d{1,4})(?:[-_./:](?:[a-z]+|[A-Z][a-z]+|\d{1,4}))+$/; // a slug or token name such as color-text-primary, not a random value
const TESTY = /(?:^|[^a-z])(?:test|dummy|fake|example|sample|mock|placeholder|insecure|not[-_ ]?(?:a[-_ ])?(?:real|secret))(?:[^a-z]|$)/i;

function genericSecret(m, _line, info) {
  const key = m[1];
  const val = m[2];
  const tokens = key.replace(/([a-z0-9])([A-Z])/g, "$1_$2").toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
  if (TAIL_NOT_SECRET.has(tokens[tokens.length - 1])) return false;
  if (isPlaceholder(val) || /\s/.test(val) || /^[$<{]|\$\{|^(?:[a-z][a-z0-9+.-]*:\/\/|\.{0,2}\/)/i.test(val)) return false;
  if (/^[A-Z][A-Z0-9_]+$/.test(val) || val.toLowerCase() === key.toLowerCase()) return false;
  if (tokens.some((t) => /^(?:password|passwd|pwd|passphrase)$/.test(t))) return !info?.isTest && val.length >= 8 && charClasses(val) >= 2 && !/^[a-z]+$/i.test(val);
  if (WORDY.test(val) || (info?.isTest && TESTY.test(val))) return false;
  return val.length >= 16 && entropy(val) >= 3.0 && charClasses(val) >= 2;
}

export const VALIDATORS = {
  notAllowedExample: (m, _line, info) => !(info.isTest && ALLOWED.has(sha256(m[1] ?? m[0]))),
  entropyDigit: (m) => /\d/.test(m[0]) && entropy(m[0]) >= 3.5,
  realPassword(m) {
    const [, user, pass, host] = m;
    return !isPlaceholder(pass) && !WEAK.test(pass) && pass.toLowerCase() !== user.toLowerCase() && !(LOOPBACK.test(host) && pass.length < 12);
  },
  bearer: (m) => !isPlaceholder(m[1]) && entropy(m[1]) >= 3.2,
  genericSecret,
  highEntropy(m) {
    const v = m[1];
    return /[A-Za-z]/.test(v) && /\d/.test(v) && !/^[0-9a-fA-F]+$/.test(v) && !isPlaceholder(v) && entropy(v) >= 4.3 && (v.match(/\//g) ?? []).length < 3;
  },
};

export const secretsScanner = {
  id: "secrets",
  scan(file) {
    const out = [];
    for (const r of NAME_RULES) if (r.re.test(file.info.base) && !(r.except && r.except.test(file.info.base))) out.push(makeFinding(r, file.info.rel, 1));
    if (file.text !== null) out.push(...scanLines(file.text, file.info, RULES, VALIDATORS));
    return out;
  },
};

export const scanSecrets = (root, opts = {}) => runScanners([secretsScanner], { root, ...opts });
