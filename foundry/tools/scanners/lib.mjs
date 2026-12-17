// Shared plumbing for every scanner. The one rule of this file: a finding is built only from a rule definition
// (id, static message, static hint) plus a path and a line number. Nothing read from a scanned file or from the
// denylist can reach a finding, an error or a report.
import { createHash } from "node:crypto";
import { closeSync, lstatSync, openSync, readdirSync, readFileSync, readSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

export const HERE = dirname(fileURLToPath(import.meta.url));
export const FOUNDRY_ROOT = join(HERE, "..", "..");
export const MAX_TEXT_BYTES = 2_000_000;
const CHUNK = 20_000;
/** Directories a tree scan does not enter (counted in the summary). A copy-set scan enters everything but .git. */
export const SKIP_DIRS = new Set([".git", "node_modules", ".verify", ".venv", "__pycache__", ".pytest_cache", "coverage", ".turbo"]);
export const COPY_SET_SKIP = new Set([".git"]);
const CODE_EXT = new Set([".ts", ".tsx", ".mts", ".cts", ".js", ".jsx", ".mjs", ".cjs", ".py", ".vue", ".svelte", ".astro"]);
const TEXT_EXT = new Set([...CODE_EXT, ".json", ".md", ".mdx", ".yml", ".yaml", ".toml", ".env", ".txt", ".html", ".css", ".scss", ".sql", ".csv", ".tsv", ".sh", ".ini", ".xml", ".svg"]);
const LOCK_RE = /^(?:package-lock\.json|pnpm-lock\.yaml|yarn\.lock|poetry\.lock|uv\.lock|Cargo\.lock|foundry\.lock\.json)$/;

/** An error whose message is static text: it never echoes file, config or denylist content. */
export class ScannerError extends Error {
  constructor(message) {
    super(message);
    this.name = "ScannerError";
  }
}

export const sha256 = (value) => createHash("sha256").update(value).digest("hex");
export const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\/-]/g, "\\$&");

export function loadPatterns(name) {
  try {
    return JSON.parse(readFileSync(join(HERE, "patterns", `${name}.json`), "utf8"));
  } catch {
    throw new ScannerError(`pattern file ${name}.json is missing or is not valid JSON`);
  }
}

/** Shannon entropy in bits per character. */
export function entropy(s) {
  const counts = new Map();
  for (const c of s) counts.set(c, (counts.get(c) ?? 0) + 1);
  let h = 0;
  for (const n of counts.values()) h -= (n / s.length) * Math.log2(n / s.length);
  return h;
}

export function charClasses(s) {
  return Number(/[a-z]/.test(s)) + Number(/[A-Z]/.test(s)) + Number(/\d/.test(s)) + Number(/[^A-Za-z0-9]/.test(s));
}

// A value that is plainly a placeholder or a reference, never a credential.
const PLACEHOLDER = /^(?:\$\{?[A-Za-z_]\w*\}?|\{\{.*\}\}|<[^>]*>|%[sd]|%\(\w+\)s|x{3,}|\*{3,}|\.{3,}|(?:change[-_ ]?me|your[-_ ]|example|placeholder|replace|todo|dummy|fake|sample|not[-_ ]?a[-_ ]?secret|redacted)[\w .-]*)$/i;
/** A string that repeats a block of 16 characters or fewer (0123456789abcdef0123...) is a filler, never a random credential. */
const periodic = (v) => v.length >= 12 && Array.from({ length: 15 }, (_, i) => i + 2).some((p) => p <= v.length / 2 && [...v].every((c, i) => i < p || c === v[i - p]));
export const isPlaceholder = (v) => PLACEHOLDER.test(v.trim()) || /process\.env|os\.environ|getenv\(/.test(v) || periodic(v.trim());

// ---- findings ------------------------------------------------------------------------------------------------

export function makeFinding(def, file, line) {
  return { rule: def.id, file, line, message: `${def.message} Fix: ${def.hint}`, severity: def.severity ?? "error" };
}

export const SCAN_RULES = {
  empty: { id: "scan.empty", message: "The scan covered no files, so it proves nothing.", hint: "Check the path and the copy-set rules; pass allowEmpty only for a deliberately empty tree." },
  tooLarge: { id: "scan.file-too-large", message: "A text file is over the size cap and was not scanned.", hint: "Split or remove the file; a file the scanner cannot read is treated as a failure." },
  symlink: { id: "scan.symlink", message: "A symbolic link was found and not followed.", hint: "Replace the link with a real file or remove it; links are never followed." },
  unreadable: { id: "scan.unreadable", message: "A file or directory could not be read.", hint: "Fix the permissions or remove the entry; an unread file is a hole in the scan." },
  binaryText: { id: "scan.binary-text", message: "A file with a code or text extension holds NUL bytes, so its lines were not scanned.", hint: "Remove the NUL bytes or the file; a text file that reads as binary hides its content from every rule." },
};

// ---- globs and the allow list ----------------------------------------------------------------------------------

export function globToRegExp(glob) {
  let re = "";
  for (let i = 0; i < glob.length; ) {
    const c = glob[i];
    if (c === "*" && glob[i + 1] === "*") {
      if (glob[i + 2] === "/") { re += "(?:.*/)?"; i += 3; } else { re += ".*"; i += 2; }
    } else if (c === "*") { re += "[^/]*"; i++; }
    else if (c === "?") { re += "[^/]"; i++; }
    else if (c === "{" && glob.indexOf("}", i) > i) {
      const j = glob.indexOf("}", i);
      re += `(?:${glob.slice(i + 1, j).split(",").map(escapeRe).join("|")})`;
      i = j + 1;
    } else { re += escapeRe(c); i++; }
  }
  return new RegExp(glob.includes("/") ? `^${re}$` : `(?:^|/)${re}$`);
}
const globCache = new Map();
export function globTest(glob, rel) {
  if (!globCache.has(glob)) globCache.set(glob, globToRegExp(glob));
  return globCache.get(glob).test(rel);
}

const SAMPLE_PATHS = ["README.md", "src/index.ts", "a/b/c.json", ".env"];
export const coversWholeTree = (glob) => SAMPLE_PATHS.every((p) => globToRegExp(glob).test(p));
/** A wildcard path with fewer than two literal directories in front of it is too broad to be an exception. */
const WILD = /[*?{[]/;
const broadAllowPath = (glob) => { const at = glob.split("/").findIndex((seg) => WILD.test(seg)); return at !== -1 && at < 2; };
/** Allow entries are exceptions to a wall, so each names one rule, one path pattern and a reason. */
export function validateAllow(allow) {
  if (!Array.isArray(allow)) throw new ScannerError("allow must be an array of {rule, path, reason}");
  for (const entry of allow) {
    const ok = entry && typeof entry === "object" && typeof entry.rule === "string" && /^[a-z][a-z-]*\.(?:\*|[a-z][a-z0-9-]*)$/.test(entry.rule)
      && typeof entry.path === "string" && entry.path.length > 0 && typeof entry.reason === "string" && entry.reason.trim().length >= 8;
    if (!ok) throw new ScannerError("an allow entry needs a rule id, a path pattern and a reason of at least 8 characters");
    if (coversWholeTree(entry.path) || broadAllowPath(entry.path)) throw new ScannerError("an allow entry path may not cover the whole tree: name a file, or a glob under a directory at least two levels deep");
  }
}

export function applyAllow(findings, allow) {
  if (!allow.length) return findings;
  const entries = allow.map((a) => ({ rule: a.rule.endsWith(".*") ? a.rule.slice(0, -1) : a.rule, prefix: a.rule.endsWith(".*"), re: globToRegExp(a.path) }));
  return findings.filter((f) => !entries.some((e) => (e.prefix ? f.rule.startsWith(e.rule) : f.rule === e.rule) && e.re.test(f.file)));
}

// ---- files -----------------------------------------------------------------------------------------------------

const SOURCE_ROOTS = new Set(["src", "lib", "app", "server", "pages"]);
export function fileInfo(rel) {
  const base = rel.slice(rel.lastIndexOf("/") + 1);
  const dot = base.lastIndexOf(".");
  const ext = dot > 0 ? base.slice(dot).toLowerCase() : "";
  // Test code: *.test.* and *.spec.* files, Python test files, __tests__ and __fixtures__ anywhere, and test, tests, e2e or
  // fixtures directories that are not under a runtime source root (src/fixtures/config.ts is runtime code).
  const dirs = rel.split("/").slice(0, -1);
  const srcAt = dirs.findIndex((d) => SOURCE_ROOTS.has(d));
  const isTest = dirs.some((d, i) => /^(?:__tests__|__fixtures__)$/.test(d) || (/^(?:tests?|e2e)$/.test(d) && (srcAt === -1 || i < srcAt)) || (d === "fixtures" && i === 0))
    || /\.(?:test|spec)\.[a-z]+$/.test(base) || /^test_.*\.py$|_test\.py$|^conftest\.py$/.test(base);
  return { rel, base, ext, isCode: CODE_EXT.has(ext), isText: TEXT_EXT.has(ext) || base.startsWith(".env"), isTest, isLock: LOCK_RE.test(base) };
}

/** Walk a directory; symbolic links are recorded and never followed; `skip` names directories not entered (listed in skippedDirs). */
export function walk(root, { skip = SKIP_DIRS } = {}) {
  const files = [];
  const skipped = [];
  const skippedDirs = [];
  const visit = (abs, rel) => {
    let entries;
    try { entries = readdirSync(abs, { withFileTypes: true }); } catch { skipped.push({ rel, reason: "unreadable" }); return; }
    entries.sort((a, b) => Number(a.name > b.name) - Number(a.name < b.name)); // byte order, independent of locale
    for (const e of entries) {
      const r = rel === "." ? e.name : `${rel}/${e.name}`;
      const p = join(abs, e.name);
      if (e.isSymbolicLink()) skipped.push({ rel: r, reason: "symlink" });
      else if (e.isDirectory()) { if (skip.has(e.name)) skippedDirs.push(r); else visit(p, r); }
      else if (e.isFile()) files.push({ rel: r, abs: p, size: lstatSync(p).size });
      else skipped.push({ rel: r, reason: "unreadable" }); // a FIFO, socket or device is never read, so it is never clean
    }
  };
  visit(root, ".");
  return { files, skipped, skippedDirs };
}

/** Read one file: { text } for text, { binary } for NUL-bearing files, { tooLarge } over the cap. head is the first 16 bytes. */
export function readFileData(f) {
  const fd = openSync(f.abs, "r");
  try {
    const n = Math.min(f.size, MAX_TEXT_BYTES + 1);
    const buf = Buffer.alloc(n);
    const got = n ? readSync(fd, buf, 0, n, 0) : 0;
    const bytes = buf.subarray(0, got);
    const head = bytes.subarray(0, 16).toString("latin1");
    if (bytes.subarray(0, 8000).includes(0)) return { binary: true, head };
    if (f.size > MAX_TEXT_BYTES) return { tooLarge: true, head };
    return { text: bytes.toString("utf8").replace(/^\uFEFF/, ""), head };
  } finally {
    closeSync(fd);
  }
}

/** Is `rel` (inside `root`) ignored by git, tracked by git, or neither? "nogit" when git cannot answer. */
export function gitState(root, rel) {
  // git answers 0 or 1; anything else (not a repository, no git binary) is "nogit".
  const run = (args) => { const r = spawnSync("git", ["-C", root, ...args], { encoding: "utf8", timeout: 10_000 }); return [0, 1].includes(r.status) ? r.status : null; };
  const tracked = run(["ls-files", "--error-unmatch", "--", rel]);
  if (tracked === 0) return "tracked";
  const ignored = tracked === null ? null : run(["check-ignore", "-q", "--", rel]);
  return ignored === null ? "nogit" : ignored === 0 ? "ignored" : "untracked";
}

// ---- comments --------------------------------------------------------------------------------------------------

const REGEX_BEFORE = new Set([..."(,=:[!&|?{};+-*%<>~^"]);
const REGEX_KEYWORD = /(?:^|[^\w$])(?:return|typeof|case|void|in|of|yield|await|delete|throw|new|else|do)\s*$/;

/** End of a JS regex literal that starts at i (the opening slash), or -1 when the slash is not one. */
function regexEnd(text, i) {
  let inClass = false;
  for (let k = i + 1; k < text.length; k++) {
    const c = text[k];
    if (c === "\n") return -1;
    if (c === "\\") { k++; continue; }
    if (c === "[") inClass = true;
    else if (c === "]") inClass = false;
    else if (c === "/" && !inClass) return k + 1;
  }
  return -1;
}

/** Replace comment characters with spaces, keeping every newline, so line numbers stay exact. kind: "js" or "py". Regex literals are skipped, not read as comments. */
export function blankComments(text, kind) {
  const s = text.split("");
  const n = text.length;
  let quote = null;
  let last = -1; // index of the last significant character outside comments
  const blankTo = (from, to) => { for (let k = from; k < to; k++) if (text[k] !== "\n") s[k] = " "; };
  for (let i = 0; i < n; ) {
    const c = text[i];
    if (quote) {
      if (c === "\\") { i += 2; continue; }
      if (text.startsWith(quote, i)) { i += quote.length; last = i - 1; quote = null; continue; }
      if (c === "\n" && quote.length === 1 && quote !== "`") quote = null;
      i++;
      continue;
    }
    if (kind === "js" && c === "/" && text[i + 1] === "/") { const e = text.indexOf("\n", i); const stop = e < 0 ? n : e; blankTo(i, stop); i = stop; continue; }
    if (kind === "js" && c === "/" && text[i + 1] === "*") { const e = text.indexOf("*/", i + 2); const stop = e < 0 ? n : e + 2; blankTo(i, stop); i = stop; continue; }
    if (kind === "js" && c === "/" && (last < 0 || REGEX_BEFORE.has(text[last]) || REGEX_KEYWORD.test(text.slice(Math.max(0, last - 11), last + 1)))) {
      const e = regexEnd(text, i);
      if (e > 0) { last = e - 1; i = e; continue; }
    }
    if (kind === "py" && c === "#") { const e = text.indexOf("\n", i); const stop = e < 0 ? n : e; blankTo(i, stop); i = stop; continue; }
    if (c === '"' || c === "'" || c === "`") {
      quote = kind === "py" && text.startsWith(c.repeat(3), i) ? c.repeat(3) : c;
      i += quote.length;
      continue;
    }
    if (c !== " " && c !== "\t" && c !== "\n" && c !== "\r") last = i;
    i++;
  }
  return s.join("");
}

let linesText = null;
let lineStarts = [0];
/** 1-based line of a character index. Line starts are computed once per text and searched in O(log n). */
export function lineOf(text, index) {
  if (text !== linesText) {
    linesText = text;
    lineStarts = [0];
    for (let i = text.indexOf("\n"); i >= 0; i = text.indexOf("\n", i + 1)) lineStarts.push(i + 1);
  }
  let lo = 0;
  let hi = lineStarts.length - 1;
  while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (lineStarts[mid] <= index) lo = mid; else hi = mid - 1; }
  return lo + 1;
}

// ---- the line rule engine --------------------------------------------------------------------------------------

/** Compile the rules of a pattern file that carry a regex. */
export function compileRules(defs) {
  return defs.filter((d) => d.regex).map((d) => {
    try {
      return {
        ...d,
        re: new RegExp(d.regex, `${(d.flags ?? "").replace(/[gy]/g, "")}g`),
        contextRe: d.context ? new RegExp(d.context, d.contextFlags ?? "i") : null,
        skipRes: (d.skipLine ?? []).map((s) => new RegExp(s, "i")),
        fileRes: (d.files ?? []).map(globToRegExp),
      };
    } catch {
      throw new ScannerError(`rule ${d.id} has an invalid pattern`);
    }
  });
}

/** Run compiled rules over text, line by line (long lines in overlapping chunks). One finding per rule per line. */
export function scanLines(text, info, rules, validators = {}, opts = {}) {
  const out = [];
  const lines = text.split("\n");
  const applicable = rules.filter((r) => !(r.skipTests && info.isTest) && !(r.skipLock && info.isLock) && (!r.fileRes.length || r.fileRes.some((re) => re.test(info.rel))));
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    for (const rule of applicable) {
      if (rule.contextRe && !rule.contextRe.test(line)) continue;
      if (rule.skipRes.some((re) => re.test(line))) continue;
      let hit = false;
      for (let at = 0; at < line.length && !hit; at += CHUNK - 256) {
        const chunk = line.length > CHUNK ? line.slice(at, at + CHUNK) : line;
        rule.re.lastIndex = 0;
        for (let m = rule.re.exec(chunk); m; m = rule.re.exec(chunk)) {
          if (m[0] === "") { rule.re.lastIndex++; continue; }
          if (!rule.validate || validators[rule.validate](m, line, info, opts)) { hit = true; break; }
        }
      }
      if (hit) out.push(makeFinding(rule, info.rel, i + 1));
    }
  }
  return out;
}

// ---- running scanners ------------------------------------------------------------------------------------------

/**
 * scanners: [{ id, prepare?(opts), scan(file, state, opts) -> findings }]; file = { info, text, head, binary, size }.
 * opts: { root | files+skipped, allow, allowEmpty, symlinkSeverity, ...scanner options }.
 */
export function runScanners(scanners, opts) {
  const { files, skipped, skippedDirs } = opts.files ? { files: opts.files, skipped: opts.skipped ?? [], skippedDirs: opts.skippedDirs ?? [] } : walk(opts.root);
  validateAllow(opts.allow ?? []);
  const states = scanners.map((s) => (s.prepare ? s.prepare(opts) : null));
  const out = [];
  const stats = { files: 0, text: 0, binary: 0, skipped: skipped.length, skippedDirs: skippedDirs.length, scanners: scanners.map((s) => s.id) };
  for (const f of files) {
    const info = fileInfo(f.rel);
    let data;
    try { data = readFileData(f); } catch { out.push(makeFinding(SCAN_RULES.unreadable, f.rel, 1)); continue; }
    stats.files++;
    stats[data.binary ? "binary" : "text"]++;
    if (data.tooLarge) out.push(makeFinding(SCAN_RULES.tooLarge, f.rel, 1));
    if (data.binary && info.isText) out.push(makeFinding(SCAN_RULES.binaryText, f.rel, 1));
    const file = { info, text: data.text ?? null, head: data.head, binary: Boolean(data.binary), size: f.size };
    scanners.forEach((s, i) => out.push(...s.scan(file, states[i], opts)));
  }
  for (const s of skipped) {
    const def = SCAN_RULES[s.reason === "symlink" ? "symlink" : "unreadable"];
    out.push({ ...makeFinding(def, s.rel, 1), severity: s.reason === "symlink" ? opts.symlinkSeverity ?? "warning" : "error" });
  }
  out.push(...(opts.extra ?? []));
  if (stats.files === 0 && !opts.allowEmpty) out.push(makeFinding(SCAN_RULES.empty, ".", 0));
  const seen = new Set();
  const unique = out.filter((f) => { const key = `${f.rule}\u0000${f.file}\u0000${f.line}`; return !seen.has(key) && seen.add(key); });
  const key = (f) => `${f.file}\u0000${String(f.line).padStart(9, "0")}\u0000${f.rule}`; // unique after the de-duplication above
  const findings = applyAllow(unique, opts.allow ?? []).sort((a, b) => (key(a) < key(b) ? -1 : 1));
  return { findings, stats };
}

export function summarize(findings, stats) {
  const byRule = {};
  for (const f of findings) byRule[f.rule] = (byRule[f.rule] ?? 0) + 1;
  const errors = findings.filter((f) => f.severity === "error").length;
  return { ...stats, findings: findings.length, errors, warnings: findings.length - errors, byRule };
}

export const formatText = (findings) => findings.map((f) => `${f.file}:${f.line}  ${f.rule}  ${f.message}`).join("\n");
