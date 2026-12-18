// DL4 guard analysis for check-data-layer.mjs: the text scanner, a light statement reader (functions, if/else, early
// returns) and the rules that decide whether code refuses to boot in production when DATABASE_URL is missing. Zero
// dependencies; no parser, so it judges shapes conservatively: anything it cannot read is not a guard.
//
// A guard is one of:
// - a call to assertProductionSafe (in the PGlite file itself also assertEmbeddedAllowed), comments and strings ignored;
// - dbBootProblems passed as an argument of assertBoot(...) or bootProblems(...);
// - assertNotProduction called where DATABASE_URL is known to be missing;
// - a throw or process.exit where DATABASE_URL is known to be missing AND the process is known to be production.
// "Known" comes only from the statements around it in the same function: the condition of an enclosing if (its then
// branch; the else branch knows the negation), or an earlier `if (...) return` on the way (a hook's
// `if (NODE_ENV !== "production") return`). A list filled under a missing-URL test (`missing.push(...)`) carries the
// fact to a later `if (missing.length) ...` or past `if (missing.length === 0) return`. Never proximity or same-block.

export function scan(text) {
  // `code` has comments blanked; `masked` also blanks string, template and regex contents (delimiters kept,
  // `${...}` expressions kept as code, their own `${` and `}` blanked). Offsets and lines are kept.
  const n = text.length;
  const code = text.split("");
  const masked = text.split("");
  const blank = (k, both) => text[k] !== "\n" && ((masked[k] = " "), both && (code[k] = " "));
  const holes = [];
  let depth = 0;
  let prev = "";
  let i = 0;
  const template = (j) => {
    while (j < n) {
      if (text[j] === "\\") {
        blank(j++);
        blank(j++);
      } else if (text[j] === "`") return j + 1;
      else if (text[j] === "$" && text[j + 1] === "{") {
        blank(j);
        blank(j + 1);
        holes.push(depth);
        prev = "{";
        return j + 2;
      } else blank(j++);
    }
    return n;
  };
  while (i < n) {
    const c = text[i];
    const d = text[i + 1];
    if (c === "/" && d === "/") {
      while (i < n && text[i] !== "\n") blank(i++, true);
    } else if (c === "/" && d === "*") {
      const end = text.indexOf("*/", i + 2);
      const stop = end < 0 ? n : end + 2;
      while (i < stop) blank(i++, true);
    } else if (c === '"' || c === "'") {
      i++;
      while (i < n && text[i] !== c && text[i] !== "\n") {
        if (text[i] === "\\") blank(i++);
        blank(i++);
      }
      i++;
      prev = c;
    } else if (c === "`") {
      prev = "`";
      i = template(i + 1);
    } else if (c === "}" && holes.length > 0 && holes[holes.length - 1] === depth) {
      holes.pop();
      blank(i);
      prev = "`";
      i = template(i + 1);
    } else if (c === "/" && /^$|[(,=:[!&|?{};+\-*%<>~^]/.test(prev)) {
      let cls = false;
      for (i++; i < n && text[i] !== "\n"; i++) {
        if (text[i] === "\\") blank(i++);
        else if (text[i] === "[") cls = true;
        else if (text[i] === "]") cls = false;
        else if (text[i] === "/" && !cls) break;
        blank(i);
      }
      i++;
      prev = "/";
    } else {
      if (c === "{") depth++;
      else if (c === "}") depth--;
      if (!/\s/.test(c)) prev = c;
      i++;
    }
  }
  return { code: code.join(""), masked: masked.join("") };
}

export const blankOut = (text, re) => text.replace(re, (m) => m.replace(/[^\n]/g, " "));
export const PGLITE_IMPORT = /(?:\bfrom\s*|\bimport\(\s*|\brequire\(\s*)["'](?:@electric-sql\/pglite|drizzle-orm\/pglite)["']/;
export const PGLITE_OPEN = /\bnew\s+PGlite\w*\s*\(|\bPGlite\w*\.create\s*\(/;
export const TYPE_ONLY = /\b(?:import|export)\s+type\b[^;]*?\bfrom\s*["'][^"']*["']/g;
const IMPORTS = /\b(?:import|export)\s+(?:type\s+)?(?:\{[^}]*\}|\*(?:\s+as\s+[\w$]+)?|[\w$]+(?:\s*,\s*\{[^}]*\})?)\s*from\s*["'][^"']*["']/g;
const esc = (s) => s.replace(/[$.*+?()[\]{}|\\^]/g, "\\$&");
const call = (name) => new RegExp(`(?<!function\\s*)(?<![\\w$])${name}\\s*\\(`, "g");

const CONTROL = new Set(["if", "for", "while", "switch", "catch", "with", "await"]);
const NOT_FN_WORD = new Set(["else", "try", "finally", "do", "return", "typeof", "in", "of", "case", "yield", "void", "delete", "throw", "new", "default", "instanceof"]);
/** Index of the bracket that closes the one at `open` (or the end of the text). */
function closeOf(s, open) {
  let d = 0;
  for (let i = open; i < s.length; i++) {
    if ("([{".includes(s[i])) d++;
    else if (")]}".includes(s[i]) && --d === 0) return i;
  }
  return s.length;
}
const prevChar = (s, i) => {
  while (i > 0 && /\s/.test(s[i - 1])) i--;
  return i - 1;
};
const nextChar = (s, i) => {
  while (i < s.length && /\s/.test(s[i])) i++;
  return i;
};

/** Statement structure of one file: bracket pairs, function scopes, brace blocks and if statements. */
function structure(masked) {
  const pair = new Map();
  const back = new Map();
  const stack = [];
  for (let i = 0; i < masked.length; i++) {
    const c = masked[i];
    if (c === "(" || c === "[" || c === "{") stack.push(i);
    else if ((c === ")" || c === "]" || c === "}") && stack.length > 0) {
      const o = stack.pop();
      pair.set(o, i);
      back.set(i, o);
    }
  }
  const blocks = [];
  const fns = [];
  const tries = [];
  for (const [o, c] of pair) {
    if (masked[o] !== "{") continue;
    blocks.push([o, c]);
    const j = prevChar(masked, o);
    const ch = masked[j] ?? "";
    let fn = false;
    if (ch === ">" || ch === "]") fn = true; // `=> {`, `): Promise<T> {`, `): T[] {`
    else if (ch === ")") {
      const w = /([\w$]+)\s*$/.exec(masked.slice(Math.max(0, (back.get(j) ?? 0) - 40), back.get(j) ?? 0));
      fn = !(w && CONTROL.has(w[1]));
    } else if (/[\w$]/.test(ch)) fn = !NOT_FN_WORD.has(/([\w$]+)$/.exec(masked.slice(Math.max(0, j - 40), j + 1))[1]);
    if (fn) fns.push([o, c]);
    else if (/(?<![\w$.])try$/.test(masked.slice(Math.max(0, j - 3), j + 1))) tries.push([o, c]);
  }
  for (const m of masked.matchAll(/=>/g)) {
    const s = nextChar(masked, m.index + 2);
    if (masked[s] !== "{") fns.push([m.index, statementEnd(masked, s, pair, true)]);
  }
  const ifs = [];
  for (const m of masked.matchAll(/(?<![\w$.])if\s*\(/g)) ifs.push(readIf(masked, m.index, pair));
  return { pair, blocks, fns, tries, ifs };
}

const CONTINUES = /[=+\-*/%&|^!?:<>,.([{]/;
/** Index just past the statement (or arrow expression body) that starts at s. */
function statementEnd(masked, s, pair, expr = false) {
  if (!expr && masked[s] === "{") return (pair.get(s) ?? masked.length - 1) + 1;
  if (!expr && /^if\s*\(/.test(masked.slice(s, s + 40))) return readIf(masked, s, pair).end;
  let depth = 0;
  for (let i = s; i < masked.length; i++) {
    const c = masked[i];
    if (c === "(" || c === "[" || c === "{") depth++;
    else if (c === ")" || c === "]" || c === "}") {
      if (depth === 0) return i;
      depth--;
    } else if (depth === 0 && (c === ";" || (expr && c === ","))) return expr ? i : i + 1;
    else if (depth === 0 && c === "\n" && i > s) {
      const p = masked[prevChar(masked, i)] ?? "";
      const nx = masked[nextChar(masked, i)] ?? "";
      if (!CONTINUES.test(p) && !/[.?:+\-*/%&|^=<>)\]},]/.test(nx)) return i;
    }
  }
  return masked.length;
}

function readIf(masked, s, pair) {
  const open = masked.indexOf("(", s);
  const close = pair.get(open) ?? masked.length - 1;
  const cs = nextChar(masked, close + 1);
  const ce = statementEnd(masked, cs, pair);
  const el = /\s*;?\s*else\b/y;
  el.lastIndex = ce;
  let alt = null;
  if (el.test(masked)) {
    const as = nextChar(masked, el.lastIndex);
    alt = [as, statementEnd(masked, as, pair)];
  }
  const returns = alt === null && /^\{?\s*return\b/.test(masked.slice(cs, cs + 200));
  return { start: s, cond: [open + 1, close], cons: [cs, ce], alt, returns, end: alt ? alt[1] : ce };
}

const Q = `["'\`](?:production|staging|prod)["'\`]`;
const OPERAND = `[\\w$.?\\[\\]"']+(?:\\??\\.\\w+\\(\\s*\\))?`;
const PROD = `[\\w$.]*\\bis(?:Prod|Production)\\w*(?:\\([^()]*\\))?|\\[[^\\]]*${Q}[^\\]]*\\]\\.includes\\([^()]*\\)`;
const POS = new RegExp(`^(?:${OPERAND}\\s*={2,3}\\s*${Q}|${Q}\\s*={2,3}\\s*${OPERAND}|${PROD})$`);
const NEG = new RegExp(`^(?:${OPERAND}\\s*!={1,2}\\s*${Q}|${Q}\\s*!={1,2}\\s*${OPERAND}|!\\s*(?:${PROD}))$`);
const LIST_FULL = /^([\w$.]+)\.(?:length|size)(?:\s*(?:>|!={1,2})\s*0|\s*>=\s*1)?$/;
const LIST_EMPTY = /^(?:!\s*([\w$.]+)\.(?:length|size)|([\w$.]+)\.(?:length|size)\s*(?:={2,3}\s*0|<\s*1|<=\s*0))$/;

/** Variables read from DATABASE_URL (not negated), with where they are declared. */
const urlVars = (code) => [...code.matchAll(/\b(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*(?::[^=;\n]+)?=(?!=)\s*(?!!)[\w$.?[\]"'\s(]*\bDATABASE_URL\b/g)].map((m) => ({ name: esc(m[1]), at: m.index }));

function urlTests(vars) {
  const names = ["[\\w$.?\\[\\]\"']*\\bDATABASE_URL[\"'\\]]*", ...new Set(vars)];
  const s = `(?:${names.join("|")})(?:\\??\\.\\w+\\(\\s*\\))?`;
  const empty = `(?:undefined|null|""|''|\`\`)`;
  return {
    missing: new RegExp(`^(?:!\\s*\\(?\\s*${s}\\s*\\)?|${s}\\s*={2,3}\\s*${empty}|${empty}\\s*={2,3}\\s*${s}|typeof\\s+${s}\\s*={2,3}\\s*["']undefined["'])$`),
    present: new RegExp(`^(?:${s}|!!\\s*${s}|Boolean\\(\\s*${s}\\s*\\)|${s}\\s*!={1,2}\\s*${empty})$`),
  };
}

/** The top-level && / || parts of a condition (outer parentheses removed); mixed operators give no parts. */
function parts(code, masked, [s, e]) {
  const cuts = [];
  const ops = new Set();
  let depth = 0;
  for (let i = s; i < e; i++) {
    const c = masked[i];
    if (c === "(" || c === "[" || c === "{") depth++;
    else if (c === ")" || c === "]" || c === "}") depth--;
    else if (depth === 0 && c === "?" && masked[i + 1] === "." && !/\d/.test(masked[i + 2] ?? "")) i++; // optional chaining
    else if (depth === 0 && (c === "?" || (c === "&" && masked[i + 1] === "&") || (c === "|" && masked[i + 1] === "|"))) {
      ops.add(c === "?" ? (masked[i + 1] === "?" ? "??" : "?") : c + c);
      cuts.push(i);
      if (c !== "?" || masked[i + 1] === "?") i++;
    }
  }
  if (ops.size > 1 || ops.has("?") || ops.has("??")) return { op: "mixed", list: [] };
  const list = [];
  let from = s;
  for (const c of [...cuts, e]) {
    let t = code.slice(from, c).replace(/\s+/g, " ").trim();
    while (/^\(.*\)$/.test(t) && balanced(t.slice(1, -1))) t = t.slice(1, -1).trim();
    list.push(t);
    from = c + 2;
  }
  return { op: ops.size === 0 ? "single" : [...ops][0], list };
}
const balanced = (t) => {
  let d = 0;
  for (const c of t) if ((d += c === "(" ? 1 : c === ")" ? -1 : 0) < 0) return false;
  return d === 0;
};

/** Facts a branch knows: `truth` is the polarity of the condition in that branch. */
function condFacts(code, masked, st, truth, tests) {
  const f = { missing: false, prod: false, lists: [] };
  const { op, list } = parts(code, masked, st.cond);
  if (truth && (op === "&&" || op === "single")) {
    for (const p of list) {
      if (tests.missing.test(p)) f.missing = true;
      if (POS.test(p)) f.prod = true;
      const l = LIST_FULL.exec(p);
      if (l) f.lists.push(l[1]);
    }
  } else if (!truth && (op === "||" || op === "single")) {
    for (const p of list) {
      if (tests.present.test(p)) f.missing = true;
      if (NEG.test(p)) f.prod = true;
      const l = LIST_EMPTY.exec(p);
      if (l) f.lists.push(l[1] ?? l[2]);
    }
  }
  return f;
}

function analyser(code, masked) {
  const st = structure(masked);
  const inner = (ranges, p) => ranges.reduce((best, r) => (r[0] < p && p <= r[1] && (!best || r[0] > best[0]) ? r : best), null);
  const scopeOf = (p) => inner(st.fns, p)?.[0] ?? -1;
  // A variable counts as the URL only in the function that declares it and the functions inside that one.
  const vars = urlVars(code).map((v) => ({ ...v, range: inner(st.fns, v.at) }));
  const testsAt = new Map();
  const tests = (p) => {
    const key = scopeOf(p);
    if (!testsAt.has(key)) testsAt.set(key, urlTests(vars.filter((v) => v.range === null || (v.range[0] < p && p <= v.range[1])).map((v) => v.name)));
    return testsAt.get(key);
  };
  const within = (r, p) => r[0] <= p && p < r[1];
  const facts = (p) => {
    const scope = scopeOf(p);
    const out = { missing: false, prod: false, lists: new Set() };
    for (const s of st.ifs) {
      if (scopeOf(s.start) !== scope) continue;
      let truth;
      if (within(s.cons, p)) truth = true;
      else if (s.alt && within(s.alt, p)) truth = false;
      else if (s.returns && s.end <= p && (inner(st.blocks, s.start) ?? [-1, Infinity])[1] >= p) truth = false;
      else continue;
      const f = condFacts(code, masked, s, truth, tests(s.start));
      out.missing ||= f.missing;
      out.prod ||= f.prod;
      for (const l of f.lists) out.lists.add(l);
    }
    return out;
  };
  // Lists filled where DATABASE_URL is known missing; the value says whether production was known there too.
  const urlLists = new Map();
  for (const m of masked.matchAll(/([\w$.]+)\.(?:push|add)\s*\(/g)) {
    const f = facts(m.index);
    if (f.missing) urlLists.set(m[1], (urlLists.get(m[1]) ?? false) || f.prod);
  }
  return (p) => {
    const f = facts(p);
    const via = [...f.lists].filter((l) => urlLists.has(l));
    const t = inner(st.tries, p);
    const caught = t !== null && scopeOf(t[0]) === scopeOf(p);
    return { missing: f.missing || via.length > 0, prod: f.prod || via.some((l) => urlLists.get(l)), caught };
  };
}

/** True when `text` holds a guard. `inFile` is the PGlite file itself, where assertEmbeddedAllowed also counts. */
export function hasGuard(text, inFile) {
  const { code: raw, masked } = scan(text);
  const strip = (t) => blankOut(blankOut(t, TYPE_ONLY), IMPORTS);
  const code = strip(raw);
  const calls = strip(masked);
  const names = inFile ? ["assertProductionSafe", "assertEmbeddedAllowed"] : ["assertProductionSafe"];
  if (names.some((n) => call(n).test(calls))) return true;
  for (const m of calls.matchAll(/(?<![\w$.])(?:assertBoot|bootProblems)\s*\(/g)) {
    const open = m.index + m[0].length - 1;
    if (/(?<![\w$])dbBootProblems\b/.test(calls.slice(open, closeOf(calls, open)))) return true;
  }
  if (!/\bDATABASE_URL\b/.test(code)) return false;
  const known = analyser(code, calls);
  for (const m of calls.matchAll(call("assertNotProduction"))) if (known(m.index).missing) return true;
  for (const m of calls.matchAll(/(?<![\w$.])throw\b|(?<![\w$.])process\.exit\s*\(/g)) {
    const k = known(m.index);
    if (k.caught) continue;
    if (k.missing && k.prod) return true;
  }
  return false;
}

const RESOLVE_EXT = ["", ".ts", ".tsx", ".mts", ".cts", ".js", ".jsx", ".mjs", ".cjs", "/index.ts", "/index.tsx", "/index.js", "/index.mjs"];
/** Repository-relative files that `rel` imports (relative, `@/` or `~/` specifiers), resolved against `files`. */
export function importsOf(rel, text, files) {
  const code = blankOut(scan(text).code, TYPE_ONLY);
  const out = new Set();
  const dir = rel.includes("/") ? rel.slice(0, rel.lastIndexOf("/")) : "";
  for (const m of code.matchAll(/(?:\bfrom\s*|\bimport\s*\(\s*|\brequire\s*\(\s*|\bimport\s+)["']([^"'\n]+)["']/g)) {
    const spec = m[1];
    let bases;
    if (spec.startsWith(".")) bases = [normal(dir ? `${dir}/${spec}` : spec)];
    else if (/^[@~]\//.test(spec)) bases = [normal(`src/${spec.slice(2)}`), normal(spec.slice(2))];
    else continue;
    for (const base of bases) {
      if (base === null) continue;
      const stems = /\.[cm]?jsx?$/.test(base) ? [base, base.replace(/\.([cm]?)js(x?)$/, ".$1ts$2")] : [base];
      const hit = stems.flatMap((b) => RESOLVE_EXT.map((e) => b + e)).find((c) => files.has(c));
      if (hit) {
        out.add(hit);
        break;
      }
    }
  }
  return out;
}
function normal(p) {
  const out = [];
  for (const seg of p.split("/")) {
    if (seg === "" || seg === ".") continue;
    if (seg === "..") {
      if (out.length === 0) return null;
      out.pop();
    } else out.push(seg);
  }
  return out.join("/");
}
