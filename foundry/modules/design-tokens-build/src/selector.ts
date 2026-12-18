// Selectors as the gate needs them: one canonical spelling (lower-case pseudo-classes and type selectors, CSS
// escapes decoded, attribute values quoted, the attribute `s` flag dropped and `i` lower-cased), specificity, and
// whether a selector matches one element state of a scope: the root (`:root`, `html`) or an island, with the classes
// and attributes its one selector names (a scope is a list of such states, each measured on its own). Anything this reader cannot decide (`:hover`, `:has()`,
// a combinator, `*` alone) is "no" or "unknown", which the gate treats as not placed and reports. Recursive descent,
// one pass over the text, nesting of :is()/:not() capped at MAX_SELECTOR_NESTING.

/** Deepest `:is(:not(...))` nesting read; deeper selectors are unreadable (not placed). */
export const MAX_SELECTOR_NESTING = 16;
/** Longest selector read (a selector list of a token rule is short). */
export const MAX_SELECTOR_CHARS = 20_000;
type Simple =
  | { readonly k: "type"; readonly name: string }
  | { readonly k: "id" | "class"; readonly name: string }
  | { readonly k: "attr"; readonly name: string; readonly op: string; readonly value: string; readonly flag: string }
  | { readonly k: "pseudo"; readonly name: string; readonly list: Complex[] | null; readonly raw: string | null }
  | { readonly k: "element"; readonly name: string; readonly raw: string | null }
  | { readonly k: "nest" };
type Complex = { readonly parts: Simple[][]; readonly combinators: string[] };
const LIST_PSEUDO = new Set(["is", "where", "not", "matches", "any", "-webkit-any", "-moz-any"]);
const LEGACY_ELEMENTS = new Set(["before", "after", "first-line", "first-letter"]);
const isIdentChar = (c: string): boolean => /[A-Za-z0-9_-]/.test(c) || c.charCodeAt(0) >= 0x80;
const isHex = (c: string): boolean => /[0-9A-Fa-f]/.test(c);
/** CSS whitespace only: JS `\s` and trim() also take U+00A0, U+FEFF, U+000B, U+2028, U+3000 ..., which CSS keeps in a name. */
export const cssTrim = (s: string): string => s.replace(/^[ \t\n\r\f]+|[ \t\n\r\f]+$/g, "");
export const cssNorm = (s: string): string => cssTrim(s.replace(/[ \t\n\r\f]+/g, " "));
const bad = (m: string): never => {
  throw new SyntaxError(m);
};

class Reader {
  i = 0;
  readonly s: string;
  constructor(s: string) {
    this.s = s;
  }
  peek(o = 0): string {
    return this.s[this.i + o] ?? "";
  }
  ws(): boolean {
    const start = this.i;
    while (/[ \t\n\r\f]/.test(this.peek())) this.i++;
    return this.i > start;
  }
  /** One escape after the backslash at this.i, decoded (`lenient`: a bad one is U+FFFD, else a SyntaxError). */
  escape(lenient = false): string {
    this.i++;
    if (isHex(this.peek())) {
      let h = "";
      while (h.length < 6 && isHex(this.peek())) h += this.s[this.i++];
      if (/[ \t\n\r\f]/.test(this.peek())) this.i++;
      const cp = parseInt(h, 16);
      return cp === 0 || cp > 0x10ffff || (cp >= 0xd800 && cp <= 0xdfff) ? "\ufffd" : String.fromCodePoint(cp);
    }
    const c = this.peek();
    if (c === "" || c === "\n") return lenient ? "\ufffd" : bad("bad escape");
    this.i++;
    return c;
  }
  ident(): string {
    let out = "";
    for (;;) {
      const c = this.peek();
      if (c === "\\") out += this.escape();
      else if (c !== "" && isIdentChar(c)) {
        out += c;
        this.i++;
      } else break;
    }
    if (out === "") throw new SyntaxError("identifier expected");
    return out;
  }
  string(): string {
    const q = this.s[this.i++];
    let out = "";
    for (;;) {
      const c = this.peek();
      if (c === "" || c === "\n") throw new SyntaxError("unterminated string");
      if (c === q) {
        this.i++;
        return out;
      }
      if (c === "\\") out += this.escape();
      else {
        out += c;
        this.i++;
      }
    }
  }
  /** The text up to the ")" that closes the "(" just read, whitespace collapsed. */
  balanced(): string {
    const start = this.i;
    let depth = 1;
    while (this.i < this.s.length) {
      const c = this.s[this.i];
      if (c === "\\") this.i += 2;
      else if (c === '"' || c === "'") this.string();
      else {
        if (c === "(") depth++;
        else if (c === ")" && --depth === 0) break;
        this.i++;
      }
    }
    if (depth !== 0) throw new SyntaxError("unclosed (");
    const raw = cssNorm(this.s.slice(start, this.i));
    this.i++;
    return raw;
  }
}
function list(r: Reader, depth: number): Complex[] {
  if (depth > MAX_SELECTOR_NESTING) throw new SyntaxError("nested too deep");
  const out: Complex[] = [complex(r, depth)];
  while (r.peek() === ",") {
    r.i++;
    out.push(complex(r, depth));
  }
  return out;
}
function complex(r: Reader, depth: number): Complex {
  r.ws();
  const parts: Simple[][] = [compound(r, depth)];
  const combinators: string[] = [];
  for (;;) {
    const sawWs = r.ws();
    const c = r.peek();
    if (c === "" || c === "," || c === ")") break;
    if (c === ">" || c === "+" || c === "~") {
      r.i++;
      r.ws();
      combinators.push(c);
    } else if (sawWs) combinators.push(" ");
    else throw new SyntaxError("unexpected character");
    parts.push(compound(r, depth));
  }
  return { parts, combinators };
}
function compound(r: Reader, depth: number): Simple[] {
  const out: Simple[] = [];
  for (;;) {
    const c = r.peek();
    if (c === "*") {
      r.i++;
      out.push({ k: "type", name: "*" });
    } else if (c === "&") {
      r.i++;
      out.push({ k: "nest" });
    } else if (c === "#" || c === ".") {
      r.i++;
      out.push({ k: c === "#" ? "id" : "class", name: r.ident() });
    } else if (c === "[") out.push(attribute(r));
    else if (c === ":") out.push(pseudo(r, depth));
    else if (c === "\\" || (c !== "" && isIdentChar(c) && !/[0-9]/.test(c))) out.push({ k: "type", name: r.ident().toLowerCase() });
    else break;
  }
  if (out.length === 0) throw new SyntaxError("selector expected");
  return out;
}
function attribute(r: Reader): Simple {
  r.i++;
  r.ws();
  const name = r.ident().toLowerCase();
  r.ws();
  let op = "";
  let value = "";
  let flag = "";
  if (r.peek() === "=") op = "=";
  else if ("~|^$*".includes(r.peek()) && r.peek() !== "" && r.peek(1) === "=") op = `${r.peek()}=`;
  if (op !== "") {
    r.i += op.length;
    r.ws();
    value = r.peek() === '"' || r.peek() === "'" ? r.string() : r.ident();
    r.ws();
    if (/[is]/i.test(r.peek()) && !isIdentChar(r.peek(1))) {
      flag = r.peek().toLowerCase() === "i" ? "i" : "";
      r.i++;
      r.ws();
    }
  }
  if (r.peek() !== "]") throw new SyntaxError("] expected");
  r.i++;
  return { k: "attr", name, op, value: flag === "i" ? value.toLowerCase() : value, flag };
}
function pseudo(r: Reader, depth: number): Simple {
  r.i++;
  const element = r.peek() === ":";
  if (element) r.i++;
  const name = r.ident().toLowerCase();
  let list_: Complex[] | null = null;
  let raw: string | null = null;
  if (r.peek() === "(") {
    r.i++;
    if (!element && LIST_PSEUDO.has(name)) {
      list_ = list(r, depth + 1);
      r.ws();
      if (r.peek() !== ")") throw new SyntaxError(") expected");
      r.i++;
    } else raw = r.balanced();
  }
  if (element || (raw === null && LEGACY_ELEMENTS.has(name))) return { k: "element", name, raw };
  return { k: "pseudo", name, list: list_, raw };
}
const cache = new Map<string, Complex[] | null>();
/** A selector list read, or null when it is not one this reader understands. */
function parse(sel: string): Complex[] | null {
  const hit = cache.get(sel);
  if (hit !== undefined) return hit;
  let out: Complex[] | null = null;
  if (sel.length <= MAX_SELECTOR_CHARS) {
    try {
      const r = new Reader(sel);
      out = list(r, 0);
      r.ws();
      if (r.i < sel.length) out = null;
    } catch {
      out = null;
    }
  }
  if (cache.size > 50_000) cache.clear();
  cache.set(sel, out);
  return out;
}
const escIdent = (s: string): string => [...s].map((c, i) => (isIdentChar(c) && !(i === 0 && /[0-9]/.test(c)) ? c : `\\${c.codePointAt(0)?.toString(16) ?? ""} `)).join("").replace(/ $/, "");
const escString = (s: string): string => s.replace(/["\\\n]/g, (c) => `\\${c.charCodeAt(0).toString(16)} `);
function writeSimple(x: Simple): string {
  switch (x.k) {
    case "type":
      return x.name === "*" ? "*" : escIdent(x.name);
    case "id":
      return `#${escIdent(x.name)}`;
    case "class":
      return `.${escIdent(x.name)}`;
    case "attr":
      return `[${escIdent(x.name)}${x.op === "" ? "" : `${x.op}"${escString(x.value)}"${x.flag === "i" ? " i" : ""}`}]`;
    case "pseudo":
      return `:${escIdent(x.name)}${x.list ? `(${x.list.map(writeComplex).join(", ")})` : x.raw !== null ? `(${x.raw})` : ""}`;
    case "element":
      return `::${escIdent(x.name)}${x.raw !== null ? `(${x.raw})` : ""}`;
    default:
      return "&";
  }
}
const writeComplex = (c: Complex): string => c.parts.map((p, i) => `${i > 0 ? (c.combinators[i - 1] === " " ? " " : ` ${c.combinators[i - 1] ?? " "} `) : ""}${p.map(writeSimple).join("")}`).join("");
/** Every CSS escape in a name decoded as a browser does (`-\-x`, `--x\-y`, `\2d -x`, `@\import`); a bad one is U+FFFD. */
export function decodeEscapes(s: string): string {
  const r = new Reader(s);
  let out = "";
  while (r.i < s.length) out += r.peek() === "\\" ? r.escape(true) : s[r.i++];
  return out;
}
/** One selector (or list) in its canonical spelling; text this reader cannot read keeps its own, whitespace collapsed. */
export function canonicalSelector(sel: string): string {
  const p = parse(sel);
  return p ? p.map(writeComplex).join(", ") : cssNorm(sel);
}
export type Specificity = [number, number, number];
const add = (a: Specificity, b: Specificity): Specificity => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const max = (xs: Specificity[]): Specificity => xs.reduce<Specificity>((m, x) => (compareSpecificity(x, m) > 0 ? x : m), [0, 0, 0]);
/** Compare two specificities (negative when a is lower). */
export const compareSpecificity = (a: readonly number[], b: readonly number[]): number => (a[0] ?? 0) - (b[0] ?? 0) || (a[1] ?? 0) - (b[1] ?? 0) || (a[2] ?? 0) - (b[2] ?? 0);
function specOf(c: Complex): Specificity {
  let s: Specificity = [0, 0, 0];
  for (const part of c.parts)
    for (const x of part) {
      if (x.k === "id") s = add(s, [1, 0, 0]);
      else if (x.k === "class" || x.k === "attr") s = add(s, [0, 1, 0]);
      else if (x.k === "element" || (x.k === "type" && x.name !== "*")) s = add(s, [0, 0, 1]);
      else if (x.k === "pseudo") s = x.name === "where" ? s : x.list ? add(s, max(x.list.map(specOf))) : add(s, [0, 1, 0]);
    }
  return s;
}
/** Specificity [ids, classes + attributes + pseudo-classes, types] of one selector; `:where()` counts 0, `:is()` its highest argument. */
export function specificity(selector: string): Specificity {
  const p = parse(selector);
  return p ? max(p.map(specOf)) : [0, 0, 0];
}
/** One element state of a scope (html with no class, html.dark, a `.dark` island ...): what its one selector says. */
export interface ScopeElement {
  readonly root: boolean;
  readonly types: ReadonlySet<string>;
  readonly ids: ReadonlySet<string>;
  readonly classes: ReadonlySet<string>;
  readonly attrs: readonly { readonly name: string; readonly value: string | null }[];
  /** The state's selector, canonical: a rule selector written exactly so matches whatever its shape. */
  readonly exact: ReadonlySet<string>;
}
/** The element state one selector describes (`:root`, `:root.dark`, `.dark`, `[data-theme="x"] [data-mode="dark"]` ...). */
export function scopeElement(selector: string): ScopeElement {
  const [types, ids, classes] = [new Set<string>(), new Set<string>(), new Set<string>()];
  const attrs: { name: string; value: string | null }[] = [];
  let root = false;
  const p = parse(selector);
  const c = p?.length === 1 ? p[0] : undefined;
  for (const x of c?.parts[c.parts.length - 1] ?? []) {
    if (x.k === "pseudo" && (x.name === "root" || x.name === "scope") && x.list === null && x.raw === null) root = c?.parts.length === 1;
    else if (x.k === "type" && x.name === "html") root = c?.parts.length === 1;
    else if (x.k === "type" && x.name !== "*") types.add(x.name);
    else if (x.k === "id") ids.add(x.name);
    else if (x.k === "class") classes.add(x.name);
    else if (x.k === "attr") attrs.push({ name: x.name, value: x.op === "=" ? x.value : null });
  }
  return { root, types, ids, classes, attrs, exact: new Set([canonicalSelector(selector)]) };
}
type Tri = "yes" | "no" | "unknown";
type Hit = { readonly t: Tri; readonly anchored: boolean };
const YES: Hit = { t: "yes", anchored: true };
const NO: Hit = { t: "no", anchored: false };
const UNKNOWN: Hit = { t: "unknown", anchored: false };
function attrHit(el: ScopeElement, x: Extract<Simple, { k: "attr" }>): boolean {
  const ci = x.flag === "i";
  return el.attrs.some((a) => {
    if (a.name !== x.name) return false;
    if (x.op === "") return true;
    if (a.value === null) return false;
    const v = ci ? a.value.toLowerCase() : a.value;
    const w = x.value;
    if (x.op === "=") return v === w;
    if (x.op === "~=") return v.split(/[ \t\n\r\f]+/).includes(w);
    if (x.op === "|=") return v === w || v.startsWith(`${w}-`);
    if (x.op === "^=") return w !== "" && v.startsWith(w);
    if (x.op === "$=") return w !== "" && v.endsWith(w);
    return w !== "" && v.includes(w);
  });
}
function anyOf(el: ScopeElement, xs: readonly Complex[]): Hit {
  const hits = xs.map((c) => complexHit(el, c));
  return hits.find((h) => h.t === "yes") ?? (hits.some((h) => h.t === "unknown") ? UNKNOWN : NO);
}
function simpleHit(el: ScopeElement, x: Simple): Hit {
  switch (x.k) {
    case "type":
      if (x.name === "*") return { t: "yes", anchored: false };
      return (x.name === "html" && el.root) || el.types.has(x.name) ? YES : NO;
    case "id":
      return el.ids.has(x.name) ? YES : NO;
    case "class":
      return el.classes.has(x.name) ? YES : NO;
    case "attr":
      return attrHit(el, x) ? YES : NO;
    case "element":
      return NO;
    case "nest":
      return el.root ? YES : NO;
    default: {
      if (x.name === "root" || x.name === "scope") return x.list === null && x.raw === null && el.root ? YES : x.list === null && x.raw === null ? NO : UNKNOWN;
      if (x.list === null) return UNKNOWN;
      if (x.name === "not") {
        const h = anyOf(el, x.list);
        return h.t === "yes" ? NO : h.t === "unknown" ? UNKNOWN : { t: "yes", anchored: false };
      }
      return anyOf(el, x.list);
    }
  }
}
function complexHit(el: ScopeElement, c: Complex): Hit {
  if (el.exact.has(writeComplex(c))) return YES;
  if (c.parts.length !== 1) return NO; // a combinator: the scope's element is not the subject
  let anchored = false;
  let unknown = false;
  for (const x of c.parts[0] ?? []) {
    const h = simpleHit(el, x);
    if (h.t === "no") return NO;
    if (h.t === "unknown") unknown = true;
    anchored ||= h.anchored;
  }
  return unknown ? UNKNOWN : { t: "yes", anchored };
}
/**
 * The specificity with which `selector` matches the scope's element, or null when it does not (or this reader cannot
 * tell). A selector that matches every element (`*`, `:not(.x)`) is null too: it also sets the value on every
 * descendant, which no single scope measures.
 */
export function matchSpecificity(el: ScopeElement, selector: string): Specificity | null {
  const p = parse(selector);
  if (!p) return el.exact.has(canonicalSelector(selector)) ? specificity(selector) : null;
  let best: Specificity | null = null;
  for (const c of p) {
    const h = complexHit(el, c);
    if (h.t === "yes" && h.anchored) best = best === null || compareSpecificity(specOf(c), best) > 0 ? specOf(c) : best;
  }
  return best;
}
