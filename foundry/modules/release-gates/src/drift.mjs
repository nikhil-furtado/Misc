// Docs-versus-code drift: backticked repository paths that do not exist, env names that README, .env.example,
// manifests and code disagree on, and counts typed by hand into docs.
import { existsSync, statSync } from "node:fs";
import { dirname, join, resolve, sep } from "node:path";
import { finding } from "./finding.mjs";
import { DEFAULT_MAX_FILE_BYTES, readText } from "./files.mjs";

/** Lines longer than this are not read for drift (minified or generated text makes no claims); the scan reads them. */
export const DRIFT_MAX_LINE = 16_384;
/** Each line of `text` at most `max` characters long, with its 1-based number. */
const shortLines = (text, max) => text.split("\n").flatMap((line, i) => (line.length <= max ? [[line, i + 1]] : []));

const SPAN = /`([^`\n]+)`/g;
const exists = (p) => existsSync(p);
const isDir = (p) => existsSync(p) && statSync(p).isDirectory();
/** True when some ancestor directory of `full` strictly inside `base` exists (the path points into this tree). */
function anchoredIn(base, full) {
  for (let d = dirname(full); d.length > base.length && d.startsWith(`${base}/`); d = dirname(d)) if (isDir(d)) return true;
  return false;
}

/** The repository path a backtick span names, or null when it is a command, URL, glob, placeholder or prose. */
export function pathOfSpan(span) {
  let p = span.trim().replace(/[#?].*$/, "").replace(/:\d+(?::\d+)?$/, "").replace(/[.,;:]$/, "");
  if (!p || /\s/.test(p) || /^[a-z][a-z0-9+.-]*:/i.test(p) || /[*?{}[\]<>|$~"'=@!]/.test(p)) return null;
  if (/^(?:\/|-)/.test(p) || /(?:^|\/)node_modules\//.test(p) || !p.includes("/")) return null;
  if (!/\.[A-Za-z0-9]{1,8}$/.test(p) && !p.endsWith("/")) return null;
  return p;
}

/**
 * Backticked paths in docs that do not exist. A span counts as a path when it has a slash and a file extension (or a
 * trailing slash) and one of its parent directories exists beside the doc or under the root, so a path into another
 * repository is left alone.
 */
export function checkDocPaths(root, docFiles, { maxBytes = DEFAULT_MAX_FILE_BYTES, read = (f) => readText(root, f, maxBytes), maxLine = DRIFT_MAX_LINE } = {}) {
  const out = [];
  const top = resolve(root);
  const inside = (p) => p === top || p.startsWith(`${top}${sep}`);
  for (const doc of docFiles) {
    const text = read(doc);
    if (text === null) continue;
    const docDir = join(top, dirname(doc));
    for (const [line, at] of shortLines(text, maxLine)) {
      for (const m of line.matchAll(SPAN)) {
        const p = pathOfSpan(m[1]);
        if (!p) continue;
        // Only paths that stay inside the repository are looked up: nothing outside the root is probed.
        const bases = [top, docDir].filter((b) => inside(resolve(b, p)));
        if (bases.length === 0 || bases.some((b) => exists(join(b, p)))) continue;
        const anchored = bases.some((b) => anchoredIn(b, join(b, p)));
        if (anchored) out.push(finding("drift", doc, at, "missing-path", "this path does not exist; fix the reference or remove the claim"));
      }
    }
  }
  return out;
}

const CODE_READS = [
  /process\.env\.([A-Z_][A-Z0-9_]*)/g,
  /process\.env\[\s*["'`]([A-Z_][A-Z0-9_]*)["'`]\s*\]/g,
  /import\.meta\.env\.([A-Z_][A-Z0-9_]*)/g,
  /os\.environ(?:\.get)?\s*[([]\s*["']([A-Z_][A-Z0-9_]*)["']/g,
  /os\.getenv\(\s*["']([A-Z_][A-Z0-9_]*)["']/g,
];
export const DEFAULT_ENV_IGNORE = ["NODE_ENV", "CI", "TZ", "HOME", "PATH", "PWD", "TMPDIR", "SHELL", "USER", "LANG", "NEXT_RUNTIME"];

function collect(files, read, scan) {
  const at = new Map();
  for (const f of files) {
    const text = read(f);
    if (text === null) continue;
    for (const [line, n] of shortLines(text, DRIFT_MAX_LINE)) {
      for (const name of scan(line)) if (!at.has(name)) at.set(name, { path: f, line: n });
    }
  }
  return at;
}

/**
 * Compare env names: read in code, declared in env files (`NAME=`), declared by module manifests (`env[].name`),
 * and named in env docs (backticked UPPER_SNAKE). Returns findings: env-undocumented (code reads a name nobody
 * declares), env-unused (an env file declares a name nothing reads or owns), env-doc-only (a doc names a variable
 * that exists nowhere else). `ignore` lists platform names (NODE_ENV, PATH...).
 */
export function diffEnvNames(root, { codeFiles = [], envFiles = [], envDocs = [], manifests = [], ignore = DEFAULT_ENV_IGNORE, maxBytes = DEFAULT_MAX_FILE_BYTES, read = (f) => readText(root, f, maxBytes) } = {}) {
  const code = collect(codeFiles, read, (l) => CODE_READS.flatMap((re) => [...l.matchAll(re)].map((m) => m[1])));
  const declared = collect(envFiles, read, (l) => { const m = /^\s*(?:export\s+)?([A-Z_][A-Z0-9_]*)\s*=/.exec(l); return m ? [m[1]] : []; });
  const docs = collect(envDocs, read, (l) => [...l.matchAll(/`([A-Z][A-Z0-9]*(?:_[A-Z0-9]+)+)`/g)].map((m) => m[1]));
  const owned = new Set();
  for (const f of manifests) {
    try {
      for (const e of JSON.parse(read(f) ?? "{}").env ?? []) if (e && typeof e.name === "string") owned.add(e.name);
    } catch { /* not a manifest */ }
  }
  const skip = new Set(ignore);
  const out = [];
  for (const [name, at] of code) if (!skip.has(name) && !declared.has(name) && !owned.has(name)) out.push(finding("drift", at.path, at.line, "env-undocumented", `${name} is read here but declared in no env file or manifest`));
  for (const [name, at] of declared) if (!skip.has(name) && !code.has(name) && !owned.has(name)) out.push(finding("drift", at.path, at.line, "env-unused", `${name} is declared but nothing reads it`));
  for (const [name, at] of docs) if (!skip.has(name) && !code.has(name) && !declared.has(name) && !owned.has(name)) out.push(finding("drift", at.path, at.line, "env-doc-only", `${name} is documented but no env file, manifest or code knows it`));
  return out;
}

// Every quantifier is bounded, so a line of "1,1,1,..." costs linear time.
const COUNT = /\b\d[\d,]{0,15}\s{1,4}(?:(?:unit|e2e|integration|end-to-end)\s{1,4})?(?:tests?|specs?|suites?|test files|modules?|checks?)\s{1,4}(?:all\s{1,4}|now\s{1,4})?(?:pass(?:ing|ed|es)?|green|ok)\b|\b\d{1,9}\s{0,4}\/\s{0,4}\d{1,9}\s{1,4}(?:tests?|checks?|specs?)\s{1,4}(?:pass(?:ing|ed)?|green)\b/i;

/** Lines in docs that type a pass count by hand ("143 tests passing"): such numbers drift; generate them instead. */
export function findHandTypedCounts(root, docFiles, { maxBytes = DEFAULT_MAX_FILE_BYTES, read = (f) => readText(root, f, maxBytes), maxLine = DRIFT_MAX_LINE } = {}) {
  const out = [];
  for (const doc of docFiles) {
    const text = read(doc);
    if (text === null) continue;
    for (const [line, at] of shortLines(text, maxLine)) {
      if (COUNT.test(line) && !/status\.(?:txt|json)/.test(line)) out.push(finding("drift", doc, at, "hand-typed-count", "a typed pass count goes stale; point at .gate/status.txt, which the gate writes"));
    }
  }
  return out;
}
