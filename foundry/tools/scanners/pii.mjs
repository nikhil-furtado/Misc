// Personal-data scanner: e-mail, phone, local user paths, bank and tax identifiers, committed data files and
// CSV files whose header names personal columns. Reports rule, file and line only.
import { compileRules, loadPatterns, makeFinding, runScanners, scanLines, sha256 } from "./lib.mjs";
const P = loadPatterns("pii");
export const RULE_DEFS = P.rules;
const RULES = compileRules(P.rules);
const byId = (id) => P.rules.find((r) => r.id === id);
const DATA_FILE = byId("pii.data-file");
const CSV_RULE = byId("pii.csv-columns");
const DATA_NAME = new RegExp(DATA_FILE.nameRegex, "i");
const RESERVED_DOMAIN = new RegExp(P.reservedEmailDomain, "i");
const FILE_DOMAIN = new RegExp(P.fileLikeDomain, "i");
const GENERIC_USER = new RegExp(P.genericUser, "i");
const ALLOWED_EMAIL = new Set(P.allowEmails);
const ALLOWED_CARD = new Set(P.allowCardSha256);
const COLUMN_RES = P.personalColumns.map((s) => new RegExp(s));
function luhn(d) {
  let sum = 0;
  for (let i = d.length - 1, alt = false; i >= 0; i--, alt = !alt) {
    let n = Number(d[i]);
    if (alt) { n *= 2; if (n > 9) n -= 9; }
    sum += n;
  }
  return sum % 10 === 0;
}

function ibanOk(s) {
  const t = s.replace(/ /g, "");
  if (t.length < 15 || t.length > 34) return false;
  let rem = 0;
  for (const ch of t.slice(4) + t.slice(0, 4)) for (const c of /\d/.test(ch) ? ch : String(ch.charCodeAt(0) - 55)) rem = (rem * 10 + Number(c)) % 97;
  return rem === 1;
}
const placeholderDigits = (d) => /^(\d)\1+$/.test(d) || "01234567890123456789".includes(d.slice(-10)) || "98765432109876543210".includes(d.slice(-10));
export const VALIDATORS = {
  realEmail(m) {
    const domain = m[1].toLowerCase();
    return !ALLOWED_EMAIL.has(m[0].toLowerCase()) && !RESERVED_DOMAIN.test(domain) && !FILE_DOMAIN.test(domain);
  },
  phone(m) {
    const digits = m[0].replace(/\D/g, "");
    return digits.length >= 9 && digits.length <= 15 && !placeholderDigits(digits) && !/555[ .-]?01\d\d/.test(m[0]);
  },
  realUser: (m) => { const name = m[1].replace(/[.,;)\]]+$/, ""); return !GENERIC_USER.test(name) && !/^[<$%{~.*]/.test(name); },
  card(m, _line, info) {
    const digits = m[0].replace(/\D/g, "");
    return digits.length >= 13 && digits.length <= 19 && luhn(digits) && !placeholderDigits(digits) && !(info.isTest && ALLOWED_CARD.has(sha256(digits)));
  },
  iban: (m) => ibanOk(m[0]),
};

function splitRow(row, delim) {
  const cells = [];
  let cur = "";
  let quoted = false;
  for (const c of row) {
    if (c === '"') quoted = !quoted;
    else if (c === delim && !quoted) { cells.push(cur); cur = ""; } else cur += c;
  }
  cells.push(cur);
  return cells;
}
const DELIMS = [",", ";", "\t", "|"];
/** Header columns and the number of non-empty data records of a delimited text file. The header is the first of
 * the first five non-empty lines that is not a comment and holds a delimiter, so a title row cannot hide it. */
export function csvShape(text) {
  let start = 0;
  for (let seen = 0, at = 0; at < text.length && seen < 5; seen++) {
    const nl = text.indexOf("\n", at);
    const line = text.slice(at, nl < 0 ? text.length : nl);
    if (!line.trim()) { seen--; } else if (!/^\s*(?:#|\/\/)/.test(line) && DELIMS.some((d) => line.includes(d))) { start = at; break; }
    if (nl < 0) break;
    at = nl + 1;
  }
  const rest = text.slice(start);
  const nl = rest.search(/\r?\n/);
  const head = nl < 0 ? rest : rest.slice(0, nl);
  const delim = DELIMS.map((d) => [d, head.split(d).length]).sort((a, b) => b[1] - a[1])[0][0];
  let records = 0;
  let quoted = false;
  let filled = false;
  for (let i = start + head.length; i < text.length; i++) {
    const c = text[i];
    if (c === '"') quoted = !quoted;
    else if (!quoted && c === "\n") { if (filled) records++; filled = false; } else if (c !== "\r" && c !== delim && c !== " ") filled = true;
  }
  if (filled) records++;
  return { cols: splitRow(head, delim), records };
}
const personalColumn = (c) => COLUMN_RES.some((re) => re.test(c.trim().toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "")));
const INSERT = /\binsert\s+into\s+[\w."`[\]]+\s*\(([^)]{1,2000})\)\s*values\s*/gi;
// Rows a SQL file inserts into tables with personal columns (a dump of people, not reference data), counted up to
// limit + 1. One forward pass: a statement's rows end at its ';' or at the next INSERT, whichever comes first.
function sqlPersonalRows(text, limit) {
  let rows = 0;
  let open = -1; // where the rows of the current personal INSERT start
  let semi = -1;
  const count = (from, to) => {
    if (semi < from) { semi = text.indexOf(";", from); if (semi < 0) semi = text.length; }
    rows += 1 + (text.slice(from, Math.min(semi, to)).match(/\)\s*,\s*\(/g) ?? []).length;
  };
  for (const m of text.matchAll(INSERT)) {
    if (open >= 0) count(open, m.index);
    if (rows > limit) return rows;
    open = m[1].split(",").some((c) => personalColumn(c.replace(/["`[\]]/g, ""))) ? m.index + m[0].length : -1;
  }
  if (open >= 0) count(open, text.length);
  return rows;
}

function csvFindings(file) {
  if (file.info.ext === ".sql") return sqlPersonalRows(file.text, P.maxCsvRows) > P.maxCsvRows ? [makeFinding(CSV_RULE, file.info.rel, 1)] : [];
  if (file.info.ext !== ".csv" && file.info.ext !== ".tsv") return [];
  const { cols, records } = csvShape(file.text);
  return cols.some(personalColumn) && records > P.maxCsvRows ? [makeFinding(CSV_RULE, file.info.rel, 1)] : [];
}

export const piiScanner = {
  id: "pii",
  scan(file) {
    const out = [];
    const sqliteMagic = file.head.startsWith("SQLite format 3");
    if (DATA_NAME.test(file.info.base) || sqliteMagic) out.push(makeFinding(DATA_FILE, file.info.rel, 1));
    if (file.text === null) return out;
    out.push(...csvFindings(file));
    out.push(...scanLines(file.text, file.info, RULES, VALIDATORS));
    return out;
  },
};
export const scanPii = (root, opts = {}) => runScanners([piiScanner], { root, ...opts });
