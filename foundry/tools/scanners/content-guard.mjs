// Content guard: forbidden strings, forbidden patterns and import boundaries as configuration, plus built-in rule
// packs (money-no-float, raw-colour). Every rule must carry a fixture it flags and a clean fixture it ignores;
// selfTestRules proves that, so a rule that quietly stopped matching is a failing rule, not a green one.
import { readFileSync } from "node:fs";
import { posix } from "node:path";
import { ScannerError, compileRules, escapeRe, fileInfo, globTest, globToRegExp, loadPatterns, makeFinding, runScanners, scanLines, validateAllow } from "./lib.mjs";

const PACKS = loadPatterns("packs").packs;
export const PACK_NAMES = Object.keys(PACKS);
const RESERVED_PREFIX = /^(?:secret|pii|brand|failopen|scan|copyset|hygiene)\./;
const ID_RE = /^[a-z][a-z-]*\.[a-z][a-z0-9-]*$/;
const IMPORT_RE = /\bfrom\s*["']([^"'\n]+)["']|\bimport\s*\(?\s*["']([^"'\n]+)["']|\brequire\(\s*["']([^"'\n]+)["']\s*\)/g;
const PY_IMPORT_RE = /^\s*(?:from\s+([\w.]+)\s+import|import\s+([\w.]+))/;

export const VALIDATORS = {
  hexColour(m, line) {
    const prev = m.index > 0 ? line[m.index - 1] : "";
    if (/[&\w/]/.test(prev)) return false;
    if (/(?:href|to|src)\s*=\s*["']?#|url\(\s*#/.test(line.slice(Math.max(0, m.index - 12), m.index + 1))) return false;
    if (/^\s*\{/.test(line.slice(m.index + m[0].length))) return false;
    return !(/^#\d+$/.test(m[0]) && !/color|colour|background|fill|stroke|border|shadow|bg|gradient/i.test(line));
  },
};

function phraseSource(strings) {
  return strings.map((s) => s.split(/[\s-]+/).map(escapeRe).join("[\\s-]+")).join("|");
}

function validateRule(rule, index) {
  const bad = (what) => { throw new ScannerError(`content rule #${index}: ${what}`); };
  if (!rule || typeof rule !== "object") bad("must be an object");
  if (typeof rule.id !== "string" || !ID_RE.test(rule.id) || RESERVED_PREFIX.test(rule.id)) bad("id must look like area.name and may not use a built-in area");
  if (typeof rule.message !== "string" || typeof rule.hint !== "string" || !rule.message || !rule.hint) bad("message and hint are required");
  if (!["denylist", "pattern", "boundary"].includes(rule.type)) bad("type must be denylist, pattern or boundary");
  const globs = (v) => v === undefined || (Array.isArray(v) && v.every((g) => typeof g === "string" && g));
  if (!globs(rule.files) || !globs(rule.except)) bad("files and except must be glob lists");
  if (rule.type === "denylist" && !(Array.isArray(rule.strings) && rule.strings.length && rule.strings.every((s) => typeof s === "string" && s.length >= 2))) bad("denylist needs strings of at least 2 characters");
  if (rule.type === "denylist" && rule.mode !== undefined && !["substring", "word", "phrase"].includes(rule.mode)) bad("denylist mode must be substring, word or phrase");
  if (rule.type === "pattern" && typeof rule.regex !== "string") bad("pattern needs a regex");
  if (rule.type === "boundary" && !(Array.isArray(rule.from) && rule.from.length && Array.isArray(rule.notImportFrom) && rule.notImportFrom.length)) bad("boundary needs from and notImportFrom");
}

function lineRule(rule) {
  if (rule.type === "pattern") return { ...rule };
  const cs = rule.caseSensitive === true;
  const mode = rule.mode ?? "substring";
  const body = mode === "phrase" ? phraseSource(rule.strings) : rule.strings.map(escapeRe).join("|");
  const regex = mode === "substring" ? `(?:${body})` : `(?<![A-Za-z0-9_])(?:${body})(?![A-Za-z0-9_])`;
  return { ...rule, regex, flags: cs ? "" : "i" };
}

function importsOf(text, info) {
  const found = [];
  text.split("\n").forEach((line, i) => {
    if (info.ext === ".py") { const m = PY_IMPORT_RE.exec(line); if (m) found.push([i + 1, (m[1] ?? m[2]).replaceAll(".", "/")]); return; }
    IMPORT_RE.lastIndex = 0;
    for (let m = IMPORT_RE.exec(line); m; m = IMPORT_RE.exec(line)) found.push([i + 1, m[1] ?? m[2] ?? m[3]]);
  });
  return found;
}

const specMatches = (entry, candidate) => (/[*?{]/.test(entry) ? globTest(entry, candidate) : candidate === entry || candidate.startsWith(`${entry}/`));

function boundaryFindings(rule, file) {
  const out = [];
  for (const [line, spec] of importsOf(file.text, file.info)) {
    const resolved = spec.startsWith(".") ? posix.normalize(posix.join(posix.dirname(file.info.rel), spec)) : null;
    const candidates = [spec, ...(resolved ? [resolved, resolved.replace(/\.[a-z]+$/, "")] : [])];
    if (rule.notImportFrom.some((e) => candidates.some((c) => specMatches(e, c)))) out.push(makeFinding(rule, file.info.rel, line));
  }
  return out;
}

/** Compile config rules and packs. config: { rules?: [...], packs?: [names] }. */
export function loadRules(config = {}) {
  const rules = [];
  for (const name of config.packs ?? []) {
    if (!PACKS[name]) throw new ScannerError("unknown rule pack");
    rules.push(...PACKS[name].rules.map((r) => ({ ...r, builtin: true })));
  }
  (config.rules ?? []).forEach((r, i) => { validateRule(r, i); rules.push(r); });
  const ids = rules.map((r) => r.id);
  if (new Set(ids).size !== ids.length) throw new ScannerError("content rule ids must be unique");
  return rules.map((r) => ({
    rule: r,
    applies: (info) => (!r.files || r.files.some((g) => globTest(g, info.rel))) && !(r.except ?? []).some((g) => globTest(g, info.rel)) && !(r.skipTests && info.isTest),
    line: r.type === "boundary" ? null : compileRules([lineRule(r)]),
  }));
}

function scanCompiled(compiled, file) {
  return compiled.flatMap((c) => {
    if (!c.applies(file.info)) return [];
    return c.rule.type === "boundary" ? boundaryFindings(c.rule, file) : scanLines(file.text, file.info, c.line, VALIDATORS);
  });
}

export function contentScanner(config = {}) {
  return { id: "content", prepare: () => loadRules(config), scan: (file, compiled) => (file.text === null ? [] : scanCompiled(compiled, file)) };
}

export const scanContent = (root, config = {}, opts = {}) => runScanners([contentScanner(config)], { root, ...opts });

/** Run the fixtures of every rule. Returns the problems found; an empty list means each rule proves it finds what it guards. */
export function selfTestRules(config = {}) {
  const problems = [];
  for (const c of loadRules(config)) {
    const fx = c.rule.fixtures;
    if (!fx || !Array.isArray(fx.flag) || fx.flag.length === 0 || !Array.isArray(fx.clean)) { problems.push({ rule: c.rule.id, problem: "needs flag and clean fixtures" }); continue; }
    const info = fileInfo(fx.file ?? "src/fixture.ts");
    const run = (text) => scanCompiled([c], { info, text, head: "", binary: false, size: text.length });
    for (const text of fx.flag) if (run(text).length === 0) problems.push({ rule: c.rule.id, problem: "a flag fixture was not flagged" });
    for (const text of fx.clean) if (run(text).length > 0) problems.push({ rule: c.rule.id, problem: "a clean fixture was flagged" });
  }
  return problems;
}

/** Read a guard config (JSON). Static errors only; the allow list is validated here too. */
export function loadConfig(path) {
  let config;
  try { config = JSON.parse(readFileSync(path, "utf8")); } catch { throw new ScannerError("the guard config is missing or is not valid JSON"); }
  if (!config || typeof config !== "object" || Array.isArray(config)) throw new ScannerError("the guard config must be an object");
  validateAllow(config.allow ?? []);
  loadRules(config);
  return config;
}

export { globToRegExp };
