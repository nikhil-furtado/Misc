// Selectors as the gate needs them: a canonical spelling, specificity, and whether a selector matches one element state
// of a scope (the root `:root` / `html`, or an island) by the classes and attributes its one selector names. It reads a
// plain subset and refuses the rest (parse null: the CSS reader calls it unreadable): no escapes, a type or `*` only
// first in a compound, a known pseudo-element only at the very end, known pseudo-classes, :is(), :where(), :not(), and
// inside :not() no combinator, no type but html and no [class] / [id]. What it reads but cannot decide (`:hover`, a
// combinator, a class or attribute no scope state names) is "no" or "unknown": not placed, so reported.

/** Deepest `:is(:not(...))` nesting read; deeper selectors are unreadable (not placed). */
export const MAX_SELECTOR_NESTING = 16;
/** Longest selector read (a selector list of a token rule is short). */
export const MAX_SELECTOR_CHARS = 20_000;
type Simple =
  | { readonly k: "type"; readonly name: string }
  | { readonly k: "id" | "class"; readonly name: string }
  | { readonly k: "attr"; readonly name: string; readonly op: string; readonly value: string; readonly flag: string }
  | { readonly k: "pseudo"; readonly name: string; readonly list: Complex[] | null }
  | { readonly k: "element"; readonly name: string };
type Complex = { readonly parts: Simple[][]; readonly combinators: string[] };
const LIST_PSEUDO = new Set(["is", "where", "not"]);
const LEGACY_ELEMENTS = new Set(["before", "after", "first-line", "first-letter"]);
const ELEMENTS = new Set([...LEGACY_ELEMENTS, "placeholder", "selection", "marker", "backdrop", "file-selector-button"]);
const CLASSES = new Set(
  "root scope hover focus focus-visible focus-within active visited link any-link first-child last-child only-child first-of-type last-of-type only-of-type empty checked disabled enabled required optional invalid valid placeholder-shown read-only read-write target defined indeterminate default in-range out-of-range".split(" "),
);
const isIdentChar = (c: string): boolean => /[A-Za-z0-9_-]/.test(c) || c.charCodeAt(0) >= 0x80;
/** CSS whitespace only: JS `\s` and trim() also take U+00A0, U+FEFF, U+000B, U+2028, U+3000 ..., which CSS keeps in a name. */
export const cssTrim = (s: string): string => s.replace(/^[ \t\n\r\f]+|[ \t\n\r\f]+$/g, "");
export const cssNorm = (s: string): string => cssTrim(s.replace(/[ \t\n\r\f]+/g, " "));
const bad = (m: string): never => { throw new SyntaxError(m); };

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
  ident(): string {
    const start = this.i;
    while (this.peek() !== "" && isIdentChar(this.peek())) this.i++;
    const out = this.s.slice(start, this.i);
    if (!/^(?:--|-?[A-Za-z_\u0080-\uffff])/.test(out)) throw new SyntaxError("identifier expected");
    return out;
  }
  string(): string {
    const q = this.s[this.i++];
    const end = this.s.indexOf(q ?? "", this.i);
    const out = this.s.slice(this.i, end);
    if (end < 0 || /[\n\\]/.test(out)) throw new SyntaxError("unterminated string or an escape");
    this.i = end + 1;
    return out;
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
    if (parts.at(-1)?.some((x) => x.k === "element")) throw new SyntaxError("a pseudo-element before another compound");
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
    const type = c === "*" || (c !== "" && isIdentChar(c) && !/[0-9]/.test(c));
    if (type && out.length > 0) throw new SyntaxError("a type selector after another simple selector");
    if (c === "*") {
      r.i++;
      out.push({ k: "type", name: "*" });
    } else if (c === "#" || c === ".") {
      r.i++;
      out.push({ k: c === "#" ? "id" : "class", name: r.ident() });
    } else if (c === "[") out.push(attribute(r));
    else if (c === ":") {
      out.push(pseudo(r, depth));
      if (out.at(-1)?.k === "element") break;
    } else if (type) out.push({ k: "type", name: r.ident().toLowerCase() });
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
    if (/i/i.test(r.peek()) && !isIdentChar(r.peek(1))) {
      flag = "i";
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
  if (r.peek() === "(") {
    if (element || !LIST_PSEUDO.has(name)) throw new SyntaxError("a functional pseudo-class other than :is(), :where() or :not()");
    r.i++;
    const list_ = list(r, depth + 1);
    r.ws();
    if (r.peek() !== ")") throw new SyntaxError(") expected");
    r.i++;
    return { k: "pseudo", name, list: list_ };
  }
  if (!(element || LEGACY_ELEMENTS.has(name))) return CLASSES.has(name) ? { k: "pseudo", name, list: null } : bad("an unknown pseudo-class");
  return depth === 0 && ELEMENTS.has(name) ? { k: "element", name } : bad("an unknown pseudo-element or one inside :is()");
}
/** Inside :not() (`neg`), a browser tests the element's real classes, attributes, type and ancestors, which a state does not list. */
const negOk = (xs: readonly Complex[], neg: boolean): boolean => xs.every((c) => !(neg && c.parts.length > 1) && c.parts.every((p) => p.every((x) => simpleOk(x, neg))));
const simpleOk = (x: Simple, neg: boolean): boolean =>
  x.k === "pseudo" ? x.list === null || negOk(x.list, neg || x.name === "not") : !neg || (x.k === "type" ? x.name === "html" : x.k !== "attr" || !["class", "id"].includes(x.name));
const cache = new Map<string, Complex[] | null>();
/** True when the selector (or list) is one this reader reads with certainty (the CSS reader stops on any other). */
export const isReadableSelector = (sel: string): boolean => parse(sel) !== null;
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
      if (r.i < sel.length || !negOk(out, false)) out = null;
    } catch {
      out = null;
    }
  }
  if (cache.size > 50_000) cache.clear();
  cache.set(sel, out);
  return out;
}
const escString = (s: string): string => s.replace(/["\\\n]/g, (c) => `\\${c.charCodeAt(0).toString(16)} `);
const writeSimple = (x: Simple): string =>
  x.k === "attr" ? `[${x.name}${x.op === "" ? "" : `${x.op}"${escString(x.value)}"${x.flag === "i" ? " i" : ""}`}]`
  : x.k === "pseudo" ? `:${x.name}${x.list ? `(${x.list.map(writeComplex).join(", ")})` : ""}`
  : `${x.k === "id" ? "#" : x.k === "class" ? "." : x.k === "element" ? "::" : ""}${x.name}`;
const writeComplex = (c: Complex): string => c.parts.map((p, i) => `${i > 0 ? (c.combinators[i - 1] === " " ? " " : ` ${c.combinators[i - 1] ?? " "} `) : ""}${p.map(writeSimple).join("")}`).join("");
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
  /** The `.class`, `#id` and `[attr` names some scope state names (knownNames): one absent from this state is absent from the element; any other may be present. Undefined: all are absent. */
  readonly known?: ReadonlySet<string> | undefined;
}
/** The element state one selector describes (`:root`, `:root.dark`, `.dark`, `[data-theme="x"] [data-mode="dark"]` ...). */
export function scopeElement(selector: string, known?: ReadonlySet<string>): ScopeElement {
  const [types, ids, classes] = [new Set<string>(), new Set<string>(), new Set<string>()];
  const attrs: { name: string; value: string | null }[] = [];
  let root = false;
  const p = parse(selector);
  const c = p?.length === 1 ? p[0] : undefined;
  for (const x of c?.parts[c.parts.length - 1] ?? []) {
    if (x.k === "pseudo" && (x.name === "root" || x.name === "scope") && x.list === null) root = c?.parts.length === 1;
    else if (x.k === "type" && x.name === "html") root = c?.parts.length === 1;
    else if (x.k === "type" && x.name !== "*") types.add(x.name);
    else if (x.k === "id") ids.add(x.name);
    else if (x.k === "class") classes.add(x.name);
    else if (x.k === "attr") attrs.push({ name: x.name, value: x.op === "=" ? x.value : null });
  }
  return { root, types, ids, classes, attrs, exact: new Set([canonicalSelector(selector)]), known };
}
/** The class, id and attribute names the scope states name: the closed world the states partition. */
export const knownNames = (states: readonly string[]): Set<string> =>
  new Set(states.flatMap((s) => ((e) => [...[...e.classes].map((c) => `.${c}`), ...[...e.ids].map((c) => `#${c}`), ...e.attrs.map((a) => `[${a.name}`)])(scopeElement(s))));
type Tri = "yes" | "no" | "unknown";
type Hit = { readonly t: Tri; readonly anchored: boolean };
const YES: Hit = { t: "yes", anchored: true };
const NO: Hit = { t: "no", anchored: false };
const UNKNOWN: Hit = { t: "unknown", anchored: false };
const absent = (el: ScopeElement, key: string): Hit => (el.known && !el.known.has(key) ? UNKNOWN : NO);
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
  return hits.find((h) => h.t === "yes") ?? (hits.some((h) => h.t === "unknown") ? UNKNOWN : NO); // only under :not() (matchSpecificity distributes :is()), where anchoring is moot
}
function simpleHit(el: ScopeElement, x: Simple): Hit {
  switch (x.k) {
    case "type":
      if (x.name === "*") return { t: "yes", anchored: false };
      return (x.name === "html" && el.root) || el.types.has(x.name) ? YES : NO;
    case "id":
      return el.ids.has(x.name) ? YES : absent(el, `#${x.name}`);
    case "class":
      return el.classes.has(x.name) ? YES : absent(el, `.${x.name}`);
    case "attr":
      return attrHit(el, x) ? YES : el.attrs.some((a) => a.name === x.name) ? NO : absent(el, `[${x.name}`);
    case "element":
      return NO;
    default: {
      if (x.name === "root" || x.name === "scope") return el.root ? YES : NO;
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
const isList = (x: Simple): boolean => x.k === "pseudo" && (x.name === "is" || x.name === "where");
/** Most alternatives one selector of a list is read as, and most :is() / :where() distributed along one; past either it matches nothing (reported). */
export const MAX_ALTERNATIVES = 64;
const alternativesOf = new WeakMap<Complex, Complex[] | null>();
/** The selector with each :is() / :where() outside :not() replaced by one of its arguments, every way (a nested parent list is one too). */
function expand(c: Complex, depth = 0): Complex[] | null {
  const hit = depth === 0 ? alternativesOf.get(c) : undefined;
  if (hit !== undefined) return hit;
  const pi = c.parts.findIndex((p) => p.some(isList));
  const part = c.parts[pi] ?? [];
  const x = part.find(isList);
  let out: Complex[] | null = x ? [] : [c];
  for (const a of x?.k === "pseudo" && x.list && depth < MAX_ALTERNATIVES ? x.list : []) {
    const merged = [...part.slice(0, part.indexOf(x as Simple)), ...(a.parts.at(-1) ?? []), ...part.slice(part.indexOf(x as Simple) + 1)].sort((p, q) => Number(q.k === "type") - Number(p.k === "type"));
    const more: Complex[] | null = out && expand({ parts: [...c.parts.slice(0, pi), ...a.parts.slice(0, -1), merged, ...c.parts.slice(pi + 1)], combinators: [...c.combinators.slice(0, pi), ...a.combinators, ...c.combinators.slice(pi)] }, depth + 1);
    out = out && more && out.length + more.length <= MAX_ALTERNATIVES ? [...out, ...more] : null;
  }
  if (out?.length === 0) out = null;
  if (depth === 0) alternativesOf.set(c, out);
  return out;
}
/** How many alternatives (see matchSpecificity) a selector is read as; an unreadable one is one. */
export const alternativeCount = (sel: string): number => parse(sel)?.reduce((n, c) => n + (expand(c)?.length ?? 1), 0) ?? 1;
/**
 * The specificity with which `selector` matches the scope's element and which of its alternatives do (numbered across
 * the list, one per :is() / :where() argument), or null when none does or this reader cannot tell. A selector that
 * matches every element (`*`, `:not(.x)`) does not: it also sets the value on every descendant, which no single scope
 * measures. The gate places a rule only when every alternative matches a state: `:where(.dark, .dark *)` is reported.
 */
export function matchSpecificity(el: ScopeElement, selector: string): { spec: Specificity; alts: number[] } | null {
  const p = parse(selector);
  if (!p) return el.exact.has(canonicalSelector(selector)) ? { spec: specificity(selector), alts: [0] } : null;
  let best: Specificity | null = null;
  const alts: number[] = [];
  let k = 0;
  for (const c of p) {
    const exact = el.exact.has(writeComplex(c));
    for (const e of expand(c) ?? [null]) {
      const h = exact ? YES : e ? complexHit(el, e) : NO;
      if (h.t === "yes" && h.anchored && alts.push(k)) best = best === null || compareSpecificity(specOf(c), best) > 0 ? specOf(c) : best;
      k++;
    }
  }
  return best === null ? null : { spec: best, alts };
}
