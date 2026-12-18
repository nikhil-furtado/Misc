// Source reading for the static checks: which files are code, comments blanked (line numbers kept), the four import
// shapes plus require and Python imports, the names an entry file exports, and env reads. Regex over blanked text,
// not an AST: the limits are listed in AGENT.md (Gotchas).
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { isFile, walk } from "../../cli/src/index.mjs";

export const CODE_EXT = /\.(?:ts|tsx|mts|cts|js|jsx|mjs|cjs|py|dart)$/;
const TEST_PATH = /(?:^|\/)(?:test|tests|__tests__|fixtures|examples)\//;
const TEST_FILE = /(?:\.test\.|\.spec\.|(?:^|\/)test_[^/]*\.py$|(?:^|\/)conftest\.py$)/;

/** A test, fixture or example file: anything the module's own toolchain provides may be imported there. */
export const isTestFile = (rel) => TEST_PATH.test(rel) || TEST_FILE.test(rel) || /(?:^|\/)specimens\.(?:tsx|html)$/.test(rel);

/** Relative paths of the code files of a directory (node_modules, .verify and .git are never walked). */
export const codeFiles = (dir) => walk(dir).filter((f) => CODE_EXT.test(f));

const cache = new Map();
/** File text, read once per run. */
export function readText(path) {
  if (!cache.has(path)) cache.set(path, readFileSync(path, "utf8"));
  return cache.get(path);
}
export const clearTextCache = () => cache.clear();

/**
 * Blank comments to spaces, keeping every newline, so a rule about code never fires on prose about the rule and a
 * commented-out import neither triggers nor hides a finding. Strings and template literals are kept; a backslash
 * outside a string escapes the next character (regex literals such as /a\/*b/). Python: only # comments.
 * With { strings: true } the contents of strings, template text and regex literals are blanked too (the quotes stay),
 * so a keyword found in the result is code, never text inside a fixture string.
 */
export function stripComments(text, kind = "js", { strings = false } = {}) {
  const out = text.split("");
  const blank = (from, to) => { for (let k = from; k < to; k += 1) if (out[k] !== "\n") out[k] = " "; };
  let i = 0;
  const n = text.length;
  const depth = [];
  const inner = (from, to) => { if (strings) blank(from, Math.max(from, to)); };
  while (i < n) {
    const c = text[i];
    const next = text[i + 1];
    if (kind === "py") {
      if (c === "#") { const end = text.indexOf("\n", i); blank(i, end === -1 ? n : end); i = end === -1 ? n : end; continue; }
      if (c === '"' || c === "'") { const end = skipString(text, i, c, true); inner(i + 1, end - 1); i = end; continue; }
      i += 1;
      continue;
    }
    if (c === "\\") { i += 2; continue; }
    if (c === "/" && next === "/") { const end = text.indexOf("\n", i); blank(i, end === -1 ? n : end); i = end === -1 ? n : end; continue; }
    if (c === "/" && next === "*") { const end = text.indexOf("*/", i + 2); const stop = end === -1 ? n : end + 2; blank(i, stop); i = stop; continue; }
    if (c === "/" && regexAllowed(text, i)) { const end = skipRegex(text, i); inner(i + 1, end - 1); i = end; continue; }
    if (c === '"' || c === "'") { const end = skipString(text, i, c, false); inner(i + 1, end - 1); i = end; continue; }
    if (c === "`") { const end = skipTemplate(text, i + 1, depth); inner(i + 1, end - (text[end - 1] === "`" ? 1 : 2)); i = end; continue; }
    if (c === "}" && depth.length > 0 && depth[depth.length - 1] === 0) { depth.pop(); const end = skipTemplate(text, i + 1, depth); inner(i + 1, end - (text[end - 1] === "`" ? 1 : 2)); i = end; continue; }
    if (c === "{" && depth.length > 0) depth[depth.length - 1] += 1;
    if (c === "}" && depth.length > 0) depth[depth.length - 1] -= 1;
    i += 1;
  }
  return out.join("");
}

/** A slash starts a regex literal after an operator, an opening bracket, a comma or a keyword such as return. */
function regexAllowed(text, i) {
  let k = i - 1;
  while (k >= 0 && /\s/.test(text[k])) k -= 1;
  if (k < 0) return true;
  if ("(,=:[!&|?{};+-*%<>~^".includes(text[k])) return true;
  const word = /([A-Za-z_$][\w$]*)$/.exec(text.slice(Math.max(0, k - 11), k + 1));
  return Boolean(word) && ["return", "typeof", "case", "do", "else", "in", "of", "void", "yield", "await"].includes(word[1]);
}

function skipRegex(text, i) {
  let inClass = false;
  for (let k = i + 1; k < text.length; k += 1) {
    const c = text[k];
    if (c === "\\") k += 1;
    else if (c === "\n") return k;
    else if (inClass) inClass = c !== "]";
    else if (c === "[") inClass = true;
    else if (c === "/") return k + 1;
  }
  return text.length;
}

function skipString(text, i, quote, py) {
  if (py && text.startsWith(quote.repeat(3), i)) {
    const end = text.indexOf(quote.repeat(3), i + 3);
    return end === -1 ? text.length : end + 3;
  }
  for (let k = i + 1; k < text.length; k += 1) {
    if (text[k] === "\\") k += 1;
    else if (text[k] === quote || text[k] === "\n") return k + 1;
  }
  return text.length;
}

/** From inside a template literal to its end, or into a ${ expression (depth tracks the braces inside it). */
function skipTemplate(text, i, depth) {
  for (let k = i; k < text.length; k += 1) {
    if (text[k] === "\\") k += 1;
    else if (text[k] === "`") return k + 1;
    else if (text[k] === "$" && text[k + 1] === "{") { depth.push(0); return k + 2; }
  }
  return text.length;
}

/** 1-based line of a character index. */
export const lineAt = (text, index) => { let line = 1; for (let k = 0; k < index && k < text.length; k += 1) if (text[k] === "\n") line += 1; return line; };

const typeOnlyBraces = (clause) => { const m = /^\{([\s\S]*)\}$/.exec(clause.trim()); return Boolean(m) && m[1].split(",").map((s) => s.trim()).filter(Boolean).every((s) => s.startsWith("type ")); };

/** Every import of a file: static, side-effect, re-export, dynamic import(), require() and Python imports. */
export function importsOf(text, kind = "js") {
  const code = stripComments(text, kind);
  const bare = stripComments(text, kind, { strings: true });
  const found = [];
  // A match counts only when its keyword is code: an import written inside a fixture string is text.
  // A computed specifier (a template with \${...}) names no file and is left to the code that builds it.
  const add = (spec, index, shape, typeOnly = false) => { if (bare[index] !== " " && !spec.includes("${")) found.push({ spec, line: lineAt(code, index), shape, typeOnly }); };
  if (kind === "py") {
    for (const m of code.matchAll(/^[ \t]*(?:from[ \t]+([\w.]+)[ \t]+import\b|import[ \t]+([\w., \t]+))/gm)) {
      for (const name of (m[1] ?? m[2]).split(",")) add(name.trim().split(/\s+/)[0], m.index + m[0].search(/\S/), "static");
    }
    return found;
  }
  for (const m of code.matchAll(/(^|[;\n}])[ \t]*import[ \t]+(type[ \t]+)?([^"'`;]*?)\s*from\s*(["'])([^"'\n]+)\4/g)) add(m[5], m.index + m[0].indexOf("import", m[1].length), "static", Boolean(m[2]) || typeOnlyBraces(m[3]));
  for (const m of code.matchAll(/(^|[;\n}])[ \t]*import[ \t]*(["'])([^"'\n]+)\2/g)) add(m[3], m.index + m[0].indexOf("import", m[1].length), "side-effect");
  for (const m of code.matchAll(/(^|[;\n}])[ \t]*export[ \t]+(type[ \t]+)?([^"'`;=()]*?)\s*from\s*(["'])([^"'\n]+)\4/g)) add(m[5], m.index + m[0].indexOf("export", m[1].length), "re-export", Boolean(m[2]) || typeOnlyBraces(m[3]));
  for (const m of code.matchAll(/\bimport[ \t]*\([ \t\n]*(["'`])([^"'`\n]+)\1[ \t\n]*\)/g)) add(m[2], m.index, "dynamic");
  for (const m of code.matchAll(/\brequire[ \t]*\([ \t]*(["'])([^"'\n]+)\1[ \t]*\)/g)) add(m[2], m.index, "require");
  return found;
}

const EXT_TRY = ["", ".ts", ".tsx", ".mts", ".cts", ".mjs", ".js", ".jsx", ".cjs", "/index.ts", "/index.tsx", "/index.mjs", "/index.js"];
/** Resolve a relative specifier the way TypeScript's bundler resolution does; a ".js" specifier may name a ".ts" file. */
export function resolveRelative(fromAbs, spec) {
  const base = join(dirname(fromAbs), spec);
  for (const ext of EXT_TRY) if (isFile(base + ext)) return base + ext;
  const js = /\.(m|c)?js$/.exec(base);
  if (js) for (const ext of [".ts", ".tsx", ".mts", ".cts"]) if (isFile(base.slice(0, -js[0].length) + ext)) return base.slice(0, -js[0].length) + ext;
  return base;
}

const DECL = /(?:^|[;\n}])[ \t]*export[ \t]+(?:declare[ \t]+)?(?:default[ \t]+)?(?:async[ \t]+)?(?:abstract[ \t]+)?(?:function\*?|class|const|let|var|interface|type|enum|namespace)[ \t]+\*?[ \t]*([A-Za-z_$][\w$]*)/g;

/** Names exported by an entry file, following `export *` into files of the same module. Python: __all__ or public defs. */
export function exportsOf(fileAbs, seen = new Set()) {
  if (seen.has(fileAbs) || !isFile(fileAbs)) return [];
  seen.add(fileAbs);
  const kind = fileAbs.endsWith(".py") ? "py" : "js";
  const code = stripComments(readText(fileAbs), kind);
  const names = new Set();
  if (kind === "py") {
    const all = /^__all__\s*=\s*[[(]([\s\S]*?)[\])]/m.exec(code);
    if (all) for (const m of all[1].matchAll(/["']([\w]+)["']/g)) names.add(m[1]);
    else for (const m of code.matchAll(/^(?:async[ \t]+)?(?:def|class)[ \t]+([A-Za-z]\w*)/gm)) names.add(m[1]);
    return [...names].sort();
  }
  for (const m of code.matchAll(DECL)) names.add(m[1]);
  if (/(?:^|[;\n}])[ \t]*export[ \t]+default\b/.test(code)) names.add("default");
  for (const m of code.matchAll(/(^|[;\n}])[ \t]*export[ \t]+(?:type[ \t]+)?\{([^}]*)\}/g)) {
    for (const part of m[2].split(",")) { const name = part.trim().replace(/^type[ \t]+/, "").split(/[ \t]+as[ \t]+/).pop(); if (name) names.add(name.trim()); }
  }
  for (const m of code.matchAll(/(?:^|[;\n}])[ \t]*export[ \t]+\*[ \t]+as[ \t]+([A-Za-z_$][\w$]*)/g)) names.add(m[1]);
  for (const m of code.matchAll(/(?:^|[;\n}])[ \t]*export[ \t]+\*[ \t]+from[ \t]*["']([^"']+)["']/g)) {
    if (m[1].startsWith(".")) for (const name of exportsOf(resolveRelative(fileAbs, m[1]), seen)) names.add(name);
  }
  return [...names].sort();
}

// What stands for the process object: `process`, `(process)`, `(process as T)`, `require("process")`,
// `(await import("node:process"))`, and the local names a default or namespace import (or a `const p = require(...)`)
// of the process module binds. A name bound to `env` itself (`import { env } from "node:process"`) is a whole read.
const PROCESS_MODULE = String.raw`(?<mq>["'])(?:node:)?process\k<mq>`;
const PROCESS_IDS = [String.raw`\bprocess\b`, String.raw`\(\s*process\s*(?:as\s+[^()]*?)?\)`, String.raw`\brequire\s*\(\s*(?<rq>["'\`])(?:node:)?process\k<rq>\s*\)`,
  String.raw`\(\s*await\s+import\s*\(\s*(?<iq>["'\`])(?:node:)?process\k<iq>\s*\)\s*\)`];
const ID = String.raw`[A-Za-z_$][\w$]*`;
const escapeRe = (x) => x.replace(/[$]/g, "\\$&");

/** Local names of the process module, and the positions where `env` itself is bound off it. */
function processBindings(code) {
  const aliases = new Set();
  const envAt = [];
  for (const m of code.matchAll(new RegExp(String.raw`\bimport\s+(?!type\b)(?:(?<def>${ID})\s*,?\s*)?(?:\*\s*as\s+(?<ns>${ID})|\{(?<named>[^}]*)\})?\s*from\s*${PROCESS_MODULE}`, "g"))) {
    for (const a of [m.groups.def, m.groups.ns]) if (a) aliases.add(a);
    for (const part of (m.groups.named ?? "").split(",")) {
      const [orig, local] = part.trim().split(/\s+as\s+/);
      if (orig === "default" && local) aliases.add(local.trim());
      else if (orig === "env") envAt.push(m.index);
    }
  }
  for (const m of code.matchAll(new RegExp(String.raw`\b(?:const|let|var)\s+(?<a>${ID})\s*(?::[^=;]+)?=\s*require\s*\(\s*${PROCESS_MODULE}\s*\)(?!\s*(?:\?\.|\.|\[))`, "g"))) aliases.add(m.groups.a);
  aliases.delete("process");
  return { aliases: [...aliases], envAt };
}

/** The process-env pattern for one file: `process.env`, `process?.env`, `process["env"]`, a chain split over lines. */
const processEnv = (aliases) => {
  const proc = [...PROCESS_IDS, ...aliases.map((a) => String.raw`(?<![\w$.])${escapeRe(a)}(?![\w$])`)].join("|");
  return { proc, env: String.raw`(?:${proc})\s*(?:\?\.\s*env\b|\.\s*env\b|(?:\?\.)?\s*\[\s*(?<pq>["'\`])env\k<pq>\s*\])` };
};

/**
 * Env reads of a file: { name | null, line, computed? }. name null: the whole environment is touched (destructured or
 * passed on), or the name is computed (`process.env[prefix + "_KEY"]`, a template with a substitution: computed true).
 * Only the complete literal forms (`.NAME`, `["NAME"]`, `get("NAME")`) give a name; every other access is a read too.
 * Regexes, not a parser: an alias of process itself (`const p = process; p.env`) is not followed.
 */
export function envReadsOf(text, kind = "js") {
  const code = stripComments(text, kind);
  const bare = stripComments(text, kind, { strings: true });
  const reads = [];
  const add = (name, index, computed = false) => { if (bare[index] !== " ") reads.push({ name, line: lineAt(code, index), ...(computed ? { computed: true } : {}) }); };
  const bound = kind === "py" ? { aliases: [], envAt: [] } : processBindings(code);
  const { proc, env: PROCESS_ENV } = processEnv(bound.aliases);
  for (const at of bound.envAt) add(null, at);
  const NOT_MEMBER = String.raw`(?!\s*(?:\?\.|\.|\[))`;
  const patterns = kind === "py"
    ? [
      [/\bos\.environ\.get\(\s*(["'])([A-Z_][A-Z0-9_]*)\1\s*[,)]/g, 2], [/\bos\.environ\[\s*(["'])([A-Z_][A-Z0-9_]*)\1\s*\]/g, 2], [/\bos\.getenv\(\s*(["'])([A-Z_][A-Z0-9_]*)\1\s*[,)]/g, 2],
      [/\bos\.environ\b(?!\s*(?:\.get\(\s*(["'])[A-Z_][A-Z0-9_]*\1\s*[,)]|\[\s*(["'])[A-Z_][A-Z0-9_]*\2\s*\]|\[|\.get\())/g, 0],
      [/\bos\.environ\s*(?:\[|\.get\()(?!\s*(["'])[A-Z_][A-Z0-9_]*\1\s*[,)\]])/g, -1], [/\bos\.getenv\((?!\s*(["'])[A-Z_][A-Z0-9_]*\1\s*[,)])/g, -1],
    ]
    : [
      [new RegExp(`${PROCESS_ENV}(?:\\?\\.|\\s*\\.)\\s*(?<name>[A-Za-z_][A-Za-z0-9_]*)`, "g"), "name"],
      [new RegExp(`${PROCESS_ENV}(?:\\?\\.)?\\s*\\[\\s*(?<q>["'\`])(?<name>[A-Za-z_][A-Za-z0-9_]*)\\k<q>\\s*\\]`, "g"), "name"],
      [new RegExp(`${PROCESS_ENV}(?:\\?\\.)?\\s*\\[(?!\\s*(?<q>["'\`])[A-Za-z_][A-Za-z0-9_]*\\k<q>\\s*\\])`, "g"), -1],
      [new RegExp(`${PROCESS_ENV}${NOT_MEMBER}`, "g"), 0], [/\bimport\.meta\.env\b/g, 0], [/\bDeno\.env\b/g, 0],
      // The environment taken off process whole: `Reflect.get(process, "env")`, `const { env } = process`, `{ ...rest } = process`,
      // and a nested pattern under the env key (`const { env: { NAME = "x" } } = process`).
      [/\bReflect\s*\.\s*get\s*\(\s*process\s*,\s*(?=(?<q>["'`])env\k<q>|[^\s"'`])/g, 0],
      [new RegExp(String.raw`\{(?<names>[^{}]*)\}\s*(?::\s*[\w.]+\s*)?=\s*(?:${proc})${NOT_MEMBER}`, "g"), "destructure"],
      [new RegExp(String.raw`\{(?:[^{}]|\{[^{}]*\})*?\benv\s*:\s*\{[^{}]*\}(?:[^{}]|\{[^{}]*\})*\}\s*(?::\s*[\w.]+\s*)?=\s*(?:${proc})${NOT_MEMBER}`, "g"), 0],
    ];
  // "name" or group > 0: the literal name; 0: the whole environment; -1: a computed name; "destructure": a whole read
  // when the pattern takes env (or a rest element) off process.
  for (const [re, group] of patterns) {
    for (const m of code.matchAll(re)) {
      if (group === "destructure") { if (/(?:^|[\s,{])(?:env\b|\.\.\.)/.test(m.groups.names)) add(null, m.index); continue; }
      add(group === "name" ? m.groups.name : group > 0 ? m[group] : null, m.index, group === -1);
    }
  }
  return reads.sort((a, b) => a.line - b.line);
}
