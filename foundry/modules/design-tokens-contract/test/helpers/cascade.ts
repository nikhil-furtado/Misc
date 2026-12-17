// A small, deterministic CSS cascade for tests: enough of selectors, specificity, cascade layers, @supports, @media,
// custom-property inheritance and var() substitution to answer "what does this element compute" for token sheets
// and Tailwind output, without a browser. Unsupported selector features never match (fail closed).
import postcss, { type AtRule, type ChildNode, type Container, type Declaration, type Rule } from "postcss";

export interface El {
  tag?: string;
  classes?: string[];
  attrs?: Record<string, string>;
}

export interface Env {
  /** Feature queries: return true when the browser supports this `prop: value` declaration. */
  supports?: (prop: string, value: string) => boolean;
  /** Media features that match, e.g. "prefers-reduced-motion: reduce". */
  media?: string[];
}

interface Decl { prop: string; value: string; layer: number; spec: [number, number, number]; order: number }
interface FlatRule { selectors: string[]; decls: { prop: string; value: string }[]; layer: number; order: number; when: AtRule[] }

const UNLAYERED = 1_000_000;

/** Flatten a stylesheet into rules with their layer rank, at-rule context and source order. */
export function flatten(css: string): FlatRule[] {
  const root = postcss.parse(css);
  const layerOrder: string[] = [];
  const rank = (name: string): number => {
    if (!layerOrder.includes(name)) layerOrder.push(name);
    return layerOrder.indexOf(name);
  };
  const out: FlatRule[] = [];
  let order = 0;
  let anon = 0;
  const walk = (node: Container, layer: string | null, when: AtRule[]): void => {
    node.each((child: ChildNode) => {
      if (child.type === "atrule") {
        const at = child as AtRule;
        if (at.name === "layer") {
          if (!at.nodes) {
            for (const n of at.params.split(",")) rank(layer ? `${layer}.${n.trim()}` : n.trim());
            return;
          }
          const name = at.params.trim() || `anon-${(anon += 1)}`;
          const full = layer ? `${layer}.${name}` : name;
          rank(full);
          walk(at, full, when);
        } else if (at.name === "supports" || at.name === "media") walk(at, layer, [...when, at]);
        return;
      }
      if (child.type !== "rule") return;
      const rule = child as Rule;
      const decls = (rule.nodes ?? []).filter((n): n is Declaration => n.type === "decl").map((d) => ({ prop: d.prop, value: d.value }));
      out.push({ selectors: rule.selectors, decls, layer: layer === null ? UNLAYERED : rank(layer), order: (order += 1), when });
      const nested = (rule.nodes ?? []).filter((n): n is AtRule => n.type === "atrule" && (n.name === "supports" || n.name === "media"));
      for (const at of nested) {
        const inner = (at.nodes ?? []).filter((n): n is Declaration => n.type === "decl").map((d) => ({ prop: d.prop, value: d.value }));
        out.push({ selectors: rule.selectors, decls: inner, layer: layer === null ? UNLAYERED : rank(layer), order: (order += 1), when: [...when, at] });
      }
    });
  };
  walk(root, null, []);
  return out;
}

/** Evaluate a @supports condition: `(prop: value)`, `not`, `and`, `or`, nesting. Unknown syntax is false. */
export function evalSupports(cond: string, supports: (prop: string, value: string) => boolean): boolean {
  const s = cond.trim();
  const groups: string[] = [];
  const ops: string[] = [];
  let depth = 0;
  let cur = "";
  let negate = false;
  for (let i = 0; i < s.length; i += 1) {
    const ch = s[i]!;
    if (depth === 0 && /\s/.test(ch)) continue;
    if (depth === 0 && ch !== "(") {
      const word = /^(not|and|or)\b/.exec(s.slice(i))?.[1];
      if (!word) return false;
      if (word === "not") negate = true;
      else ops.push(word);
      i += word.length - 1;
      continue;
    }
    if (ch === "(") depth += 1;
    if (ch === ")") depth -= 1;
    cur += ch;
    if (depth === 0) {
      groups.push(`${negate ? "!" : ""}${cur}`);
      negate = false;
      cur = "";
    }
  }
  const val = (g: string): boolean => {
    const neg = g.startsWith("!");
    const inner = (neg ? g.slice(1) : g).slice(1, -1).trim();
    const decl = /^([a-z-]+)\s*:\s*(.+)$/i.exec(inner);
    const r = inner.startsWith("(") || /^(not|selector)\b/.test(inner) ? (inner.startsWith("selector") ? false : evalSupports(inner, supports)) : decl ? supports(decl[1]!, decl[2]!) : false;
    return neg ? !r : r;
  };
  if (groups.length === 0) return false;
  let acc = val(groups[0]!);
  for (let k = 1; k < groups.length; k += 1) acc = ops[k - 1] === "or" ? acc || val(groups[k]!) : acc && val(groups[k]!);
  return acc;
}

const applies = (r: FlatRule, env: Env): boolean =>
  r.when.every((at) => (at.name === "supports" ? evalSupports(at.params, env.supports ?? (() => true)) : (env.media ?? []).some((m) => at.params.replace(/[()]/g, "").replace(/\s+/g, " ").trim() === m)));

// --- selectors --------------------------------------------------------------------------------------------------

type Compound = string;
interface Complex { parts: { compound: Compound; combinator: " " | ">" }[] }

const splitTop = (s: string, sep: string): string[] => {
  const out: string[] = [];
  let depth = 0;
  let cur = "";
  for (const ch of s) {
    if (ch === "(" || ch === "[") depth += 1;
    if (ch === ")" || ch === "]") depth -= 1;
    if (ch === sep && depth === 0) {
      out.push(cur.trim());
      cur = "";
    } else cur += ch;
  }
  out.push(cur.trim());
  return out;
};

function parseComplex(sel: string): Complex | null {
  const parts: Complex["parts"] = [];
  let depth = 0;
  let cur = "";
  let pending: " " | ">" = " ";
  const flush = (): void => {
    if (!cur) return;
    parts.push({ compound: cur, combinator: pending });
    cur = "";
    pending = " ";
  };
  for (let i = 0; i < sel.length; i += 1) {
    const ch = sel[i]!;
    if (ch === "\\") {
      cur += ch + (sel[i + 1] ?? "");
      i += 1;
      continue;
    }
    if (ch === "(" || ch === "[") depth += 1;
    if (ch === ")" || ch === "]") depth -= 1;
    if (depth === 0 && (ch === " " || ch === ">" || ch === "+" || ch === "~")) {
      if (ch === "+" || ch === "~") return null;
      flush();
      if (ch === ">") pending = ">";
      continue;
    }
    cur += ch;
  }
  flush();
  return parts.length ? { parts } : null;
}

/** Simple selectors of a compound: [kind, text]. */
function simples(compound: string): string[] | null {
  const out: string[] = [];
  let i = 0;
  while (i < compound.length) {
    const ch = compound[i]!;
    let j = i + 1;
    if (ch === "[") j = compound.indexOf("]", i) + 1;
    else if (ch === ":") {
      if (compound[i + 1] === ":") return null; // pseudo-element: not the element itself
      while (j < compound.length && /[\w-]/.test(compound[j]!)) j += 1;
      if (compound[j] === "(") {
        let d = 0;
        for (; j < compound.length; j += 1) {
          if (compound[j] === "(") d += 1;
          if (compound[j] === ")") { d -= 1; if (d === 0) { j += 1; break; } }
        }
      }
    } else while (j < compound.length && !/[.#[:]/.test(compound[j]!)) j += compound[j] === "\\" ? 2 : 1;
    if (j <= i) return null;
    out.push(compound.slice(i, j));
    i = j;
  }
  return out;
}

const unescape = (s: string): string => s.replace(/\\(.)/g, "$1");

function matchSimple(s: string, path: El[], idx: number): boolean {
  const el = path[idx]!;
  if (s === "*") return true;
  if (s.startsWith(".")) return (el.classes ?? []).includes(unescape(s.slice(1)));
  if (s.startsWith("#")) return false;
  if (s.startsWith("[")) {
    const m = /^\[([\w-]+)(?:([~^$*|]?=)["']?([^"'\]]*)["']?)?\]$/.exec(s);
    if (!m) return false;
    const v = el.attrs?.[m[1]!];
    return m[2] === undefined ? v !== undefined : m[2] === "=" ? v === m[3] : false;
  }
  if (s === ":root") return idx === 0;
  const fn = /^:(where|is|not)\((.*)\)$/.exec(s);
  if (fn) {
    const any = splitTop(fn[2]!, ",").some((x) => matches(x, path, idx));
    return fn[1] === "not" ? !any : any;
  }
  if (s.startsWith(":")) return false; // states (:hover, :focus-visible, :host ...) are not modelled
  return (el.tag ?? "div") === s;
}

/** Does the complex selector match path[idx]? */
export function matches(sel: string, path: El[], idx = path.length - 1): boolean {
  const cx = parseComplex(sel.trim());
  if (!cx) return false;
  const match = (pi: number, ei: number): boolean => {
    const ss = simples(cx.parts[pi]!.compound);
    if (!ss || !ss.every((s) => matchSimple(s, path, ei))) return false;
    if (pi === 0) return true;
    if (cx.parts[pi]!.combinator === ">") return ei > 0 && match(pi - 1, ei - 1);
    for (let k = ei - 1; k >= 0; k -= 1) if (match(pi - 1, k)) return true;
    return false;
  };
  return match(cx.parts.length - 1, idx);
}

/** Specificity [ids, classes, types]; :where is zero, :is and :not take their most specific argument. */
export function specificity(sel: string): [number, number, number] {
  const total: [number, number, number] = [0, 0, 0];
  for (const part of parseComplex(sel)?.parts ?? []) {
    for (const s of simples(part.compound) ?? []) {
      const fn = /^:(where|is|not)\((.*)\)$/.exec(s);
      if (fn) {
        if (fn[1] === "where") continue;
        const best = splitTop(fn[2]!, ",").map(specificity).sort((a, b) => b[0] - a[0] || b[1] - a[1] || b[2] - a[2])[0]!;
        total[0] += best[0]; total[1] += best[1]; total[2] += best[2];
      } else if (s.startsWith("#")) total[0] += 1;
      else if (s.startsWith(".") || s.startsWith("[") || s.startsWith(":")) total[1] += 1;
      else if (s !== "*") total[2] += 1;
    }
  }
  return total;
}

// --- computing ---------------------------------------------------------------------------------------------------

const INHERITED = new Set(["color", "color-scheme", "font-family", "font-size"]);

export class Cascade {
  readonly rules: FlatRule[];
  constructor(css: string, private readonly env: Env = {}) {
    this.rules = flatten(css);
  }

  /** Declarations that apply to path[idx], winner last. */
  declarations(path: El[], idx: number): Decl[] {
    const out: Decl[] = [];
    for (const r of this.rules) {
      if (!applies(r, this.env)) continue;
      const hit = r.selectors.filter((s) => matches(s, path, idx)).map(specificity).sort((a, b) => b[0] - a[0] || b[1] - a[1] || b[2] - a[2])[0];
      if (!hit) continue;
      for (const d of r.decls) out.push({ ...d, layer: r.layer, spec: hit, order: r.order });
    }
    return out.sort((a, b) => a.layer - b.layer || a.spec[0] - b.spec[0] || a.spec[1] - b.spec[1] || a.spec[2] - b.spec[2] || a.order - b.order);
  }

  /** Computed custom properties of path[idx] (inherited, substituted; invalid ones dropped). */
  customs(path: El[], idx = path.length - 1): Map<string, string> {
    const parent = idx > 0 ? this.customs(path, idx - 1) : new Map<string, string>();
    const declared = new Map<string, string>();
    for (const d of this.declarations(path, idx)) if (d.prop.startsWith("--")) declared.set(d.prop, d.value);
    const out = new Map(parent);
    const resolving = new Set<string>();
    const resolve = (name: string): string | undefined => {
      if (!declared.has(name)) return out.get(name);
      if (resolving.has(name)) return undefined;
      resolving.add(name);
      const v = substitute(declared.get(name)!, resolve);
      resolving.delete(name);
      return v;
    };
    for (const name of declared.keys()) {
      const v = resolve(name);
      if (v === undefined) out.delete(name);
      else out.set(name, v);
    }
    return out;
  }

  /** The computed value of a normal property on the last element (var() substituted, color-mix evaluated). */
  computed(path: El[], prop: string): string | undefined {
    for (let idx = path.length - 1; idx >= 0; idx -= 1) {
      const ds = this.declarations(path, idx).filter((d) => d.prop === prop);
      const d = ds[ds.length - 1];
      if (d) {
        const vars = this.customs(path, idx);
        const v = substitute(d.value, (n) => vars.get(n));
        return v === undefined ? undefined : evalColorMix(v);
      }
      if (!INHERITED.has(prop)) return undefined;
    }
    return undefined;
  }
}

/** Replace var(--x[, fallback]) recursively; undefined when a reference cannot be resolved. */
export function substitute(value: string, lookup: (name: string) => string | undefined): string | undefined {
  let out = "";
  let i = 0;
  while (i < value.length) {
    const at = value.indexOf("var(", i);
    if (at < 0) return out + value.slice(i);
    out += value.slice(i, at);
    let d = 0;
    let j = at + 3;
    for (; j < value.length; j += 1) {
      if (value[j] === "(") d += 1;
      if (value[j] === ")") { d -= 1; if (d === 0) break; }
    }
    const [name, ...rest] = splitTop(value.slice(at + 4, j), ",");
    const fallback = rest.length ? rest.join(",") : undefined;
    const got = lookup(name!.trim()) ?? (fallback === undefined ? undefined : substitute(fallback, lookup));
    if (got === undefined) return undefined;
    out += got;
    i = j + 1;
  }
  return out;
}

/** Evaluate `color-mix(in srgb, #hex P%, transparent)` to rgba(); anything else is returned unchanged. */
export function evalColorMix(v: string): string {
  return v.replace(/color-mix\(in srgb,\s*#([0-9a-f]{6})\s+([0-9.]+)%,\s*transparent\)/gi, (_m, hex: string, pct: string) => {
    const n = (k: number): number => parseInt(hex.slice(k, k + 2), 16);
    return `rgba(${n(0)}, ${n(2)}, ${n(4)}, ${Number(pct) / 100})`;
  });
}
