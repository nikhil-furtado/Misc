// The final cascade of custom properties for one element state (html, html.dark, a `.dark` island), across every
// stylesheet in order. A rule takes part when one of its selectors matches the state (selector.ts). Winner: !important,
// then the layer tree path (sublayers inside their parent, its own styles after them, unlayered last; reversed for
// !important), then specificity, then order. var() resolves with a depth guard, memoised per cascade, with a work
// budget per value and an expansion budget per cascade. An island inherits its parent's computed (resolved) values.
import { parseColor, type Rgb } from "../../design-color-science/src/index";
import { splitTopLevel, type CssRule, type ParsedCss } from "./css-parse";
import { canonicalSelector, compareSpecificity, cssTrim, matchSpecificity, scopeElement, specificity, type Specificity } from "./selector";

export { canonicalSelector, compareSpecificity, specificity };
/** A scope given as a selector list ("`:root, .dark`") or an array: each selector is one element state. */
export function scopeSelectors(scope: string | readonly string[]): string[] {
  const list = typeof scope === "string" ? splitTopLevel(scope) : [...scope];
  return list.map(canonicalSelector).filter((s) => s !== "");
}

/** The winning declaration of a custom property in a scope. */
export type ScopedValue = { readonly value: string; readonly file: string; readonly line: number };
/** A rule with a selector that matches the element state, the specificity it matches at and which alternatives matched ("selector:alternative"). */
export type RuleMatch = { readonly rule: CssRule; readonly spec: Specificity; readonly sels: readonly string[] };
/** Every rule (any condition) that applies to one element state; `skip` leaves a rule's selector out; `known`: see ScopeElement. */
export function matchRules(css: ParsedCss, state: string, skip?: (rule: CssRule, i: number) => boolean, known?: ReadonlySet<string>): RuleMatch[] {
  const el = scopeElement(canonicalSelector(state), known);
  const out: RuleMatch[] = [];
  for (const rule of css.rules) {
    let spec: Specificity | null = null;
    const sels: string[] = [];
    rule.selectors.forEach((s, i) => {
      const m = skip?.(rule, i) ? null : matchSpecificity(el, s);
      if (m) sels.push(...m.alts.map((k) => `${i}:${k}`));
      if (m && (spec === null || compareSpecificity(m.spec, spec) > 0)) spec = m.spec;
    });
    if (spec) out.push({ rule, spec, sels });
  }
  return out;
}

/** True when the state is the root element (html), which inherits nothing; any other state is an island inside it. */
export const isRootState = (state: string): boolean => scopeElement(canonicalSelector(state)).root;
const layerTrees = new WeakMap<ParsedCss, Map<string, number[]>>();
/** A layer's path of sibling ranks, ending in Infinity for its own styles (unlayered is [Infinity]). */
function layerPath(css: ParsedCss, layer: string | null): number[] {
  let tree = layerTrees.get(css);
  if (!tree) {
    const next = new Map<string, number>();
    tree = new Map();
    for (const l of css.layers) {
      const parent = l.includes(".") ? l.slice(0, l.lastIndexOf(".")) : "";
      next.set(parent, (next.get(parent) ?? -1) + 1);
      tree.set(l, [...(tree.get(parent) ?? []), next.get(parent) ?? 0]);
    }
    layerTrees.set(css, tree);
  }
  return layer === null ? [Infinity] : [...(tree.get(layer) ?? [-1]), Infinity];
}
const comparePath = (a: readonly number[], b: readonly number[]): number => {
  for (let i = 0; i < Math.max(a.length, b.length); i++) if (a[i] !== b[i]) return (a[i] ?? -1) < (b[i] ?? -1) ? -1 : 1;
  return 0;
};

/** The cascade winners over matched rules (all of them; filter the list first). */
export function cascadeOf(css: ParsedCss, matches: readonly RuleMatch[]): Map<string, ScopedValue> {
  type Cand = ScopedValue & { important: boolean; layer: number[]; spec: Specificity; order: number };
  const best = new Map<string, Cand>();
  const beats = (a: Cand, b: Cand): boolean => {
    if (a.important !== b.important) return a.important;
    const l = comparePath(a.layer, b.layer);
    if (l !== 0) return a.important ? l < 0 : l > 0;
    const s = compareSpecificity(a.spec, b.spec);
    return s !== 0 ? s > 0 : a.order >= b.order;
  };
  for (const { rule, spec } of matches) {
    const layer = layerPath(css, rule.layer);
    for (const d of rule.decls) {
      if (!d.prop.startsWith("--")) continue;
      const cand: Cand = { value: d.value, file: rule.file, line: d.line, important: d.important, layer, spec, order: rule.order };
      const name = d.prop.slice(2);
      const prev = best.get(name);
      if (!prev || beats(cand, prev)) best.set(name, cand);
    }
  }
  return new Map([...best].map(([k, v]) => [k, Object.freeze({ value: v.value, file: v.file, line: v.line })]));
}

/** An island's cascade: its own winners over the computed values (var() already resolved there) of its parent element. */
export function withInherited(parent: ReadonlyMap<string, ScopedValue>, own: ReadonlyMap<string, ScopedValue>): Map<string, ScopedValue> {
  const out = new Map<string, ScopedValue>();
  const done = new Map<string, Deep>();
  for (const [name, d] of parent) {
    if (own.has(name)) continue;
    const r = resolveVars(parent, name);
    out.set(name, Object.freeze({ value: r.value ?? "", file: d.file, line: d.line }));
    done.set(name, r.value === null ? { problem: r.problem ?? `--${name} is not resolved`, via: [...r.via] } : { value: r.value, via: [...r.via], depth: 0 });
  }
  for (const [k, v] of own) out.set(k, v);
  memos.set(out, { done, busy: new Set(), left: MAX_EXPANSION });
  return out;
}

/** Every custom property (name without `--`) declared for one element state. `conditions`: false (default) leaves conditional rules out, true takes every one, a list takes the rules whose every condition is in it. */
export function scopeTokens(css: ParsedCss, state: string, opts: { conditions?: boolean | readonly string[] } = {}): Map<string, ScopedValue> {
  const c = opts.conditions ?? false;
  const keep = (r: CssRule): boolean => r.conditions.length === 0 || c === true || (Array.isArray(c) && r.conditions.every((x) => c.includes(x)));
  return cascadeOf(css, matchRules(css, state).filter((m) => keep(m.rule)));
}

/** The deepest var() chain followed; deeper is unresolved. */
export const MAX_VAR_DEPTH = 8;
/** The most var() substitutions one value may take, and the longest value it may grow to. */
const VAR_BUDGET = 256;
const MAX_VALUE_CHARS = 65_536;
/** The most characters var() substitution may scan and produce in one cascade (a scope or variant). */
const MAX_EXPANSION = 8_000_000;
/** A value with every var() replaced, the custom properties it went through, or the reason it could not resolve. */
export type Resolved = { readonly value: string | null; readonly via: readonly string[]; readonly problem?: string };
type VarRef = { readonly start: number; readonly end: number; readonly name: string; readonly fallback: string | undefined };
/** The first `var(--name[, fallback])` at or after `from` that is a function token (not in a string, not glued after a name, number, `#` or `@`: `#var(` is a hash), found by one scan from the start with paren matching; "bad" if malformed. */
export function findVar(s: string, from = 0): VarRef | null | "bad" {
  let at = -1;
  for (let k = 0, q = ""; k < s.length && at < 0; k++) {
    const ch = s[k] ?? "";
    if (q !== "") [k, q] = ch === "\\" ? [k + 1, q] : [k, ch === q ? "" : q];
    else if (ch === '"' || ch === "'") q = ch;
    else if (k >= from && (ch === "v" || ch === "V") && s.slice(k, k + 4).toLowerCase() === "var(" && !/[\w\-#@\u0080-\uffff]/.test(s[k - 1] ?? "")) at = k;
  }
  if (at < 0) return null;
  let i = at + 4;
  while (/[ \t\n\r\f]/.test(s[i] ?? "")) i++;
  if (s[i] !== "-" || s[i + 1] !== "-") return "bad";
  const nameStart = i + 2;
  i = nameStart;
  while (i < s.length && /[\w-]/.test(s[i] ?? "")) i++;
  const name = s.slice(nameStart, i);
  while (/[ \t\n\r\f]/.test(s[i] ?? "")) i++;
  if (name === "") return "bad";
  if (s[i] === ")") return { start: at, end: i + 1, name, fallback: undefined };
  if (s[i] !== ",") return "bad";
  const fbStart = i + 1;
  let depth = 1;
  for (i = fbStart; i < s.length; i++) {
    const ch = s[i];
    if (ch === "(") depth++;
    else if (ch === ")" && --depth === 0) return { start: at, end: i + 1, name, fallback: s.slice(fbStart, i) };
  }
  return "bad";
}

/** Characters that join a number, name or hash into one token with what touches them (`.` and `%` on a number, `+` before one; `(` after a name). */
const GLUE = /[\w\-#@.%+\u0080-\uffff]/;
type Deep = { value: string; via: string[]; depth: number } | { problem: string; via: string[] };
type Memo = { readonly done: Map<string, Deep>; readonly busy: Set<string>; left: number };
const memos = new WeakMap<ReadonlyMap<string, ScopedValue>, Memo>();
/** Resolve var() references against a cascade (fallbacks honoured); cycles, chains over 8 and runaway expansion are unresolved. A chain is followed no deeper than the depth left, so a long one never recurses past it. */
export function resolveVars(tokens: ReadonlyMap<string, ScopedValue>, name: string): Resolved {
  if (!tokens.has(name)) return { value: null, via: [name], problem: `--${name} is not declared` };
  let memo = memos.get(tokens);
  if (!memo) memos.set(tokens, (memo = { done: new Map(), busy: new Set(), left: MAX_EXPANSION }));
  const r = deep(tokens, memo, name);
  return "problem" in r ? { value: null, via: r.via, problem: r.problem.replace("$", name) } : { value: cssTrim(r.value), via: r.via };
}

/** One declared name resolved once per cascade ("$" in a problem stands for the name asked for); `room`: the var() levels left below it (a problem found with less than the full depth is not kept). */
function deep(tokens: ReadonlyMap<string, ScopedValue>, memo: Memo, name: string, room = MAX_VAR_DEPTH): Deep {
  const hit = memo.done.get(name);
  if (hit) return hit;
  memo.busy.add(name);
  const via = new Set([name]);
  let depth = 0;
  let budget = VAR_BUDGET;
  const expand = (value: string, d: number): string | { problem: string } => {
    let out = value;
    let pos = 0;
    for (;;) {
      const m = findVar(out, pos);
      if (m === null) return out;
      if (m === "bad") return { problem: `--$ has a malformed var()` };
      if (--budget < 0 || out.length > MAX_VALUE_CHARS) return { problem: `--$ has too many var() references or is longer than ${MAX_VALUE_CHARS} characters` };
      let rep: string | { problem: string };
      if (tokens.has(m.name)) {
        if (memo.busy.has(m.name)) return { problem: `var() cycle through --${m.name}` };
        const r = d + 1 > room ? { problem: `var() chain from --$ is deeper than ${MAX_VAR_DEPTH}`, via: [m.name] } : deep(tokens, memo, m.name, room - d - 1);
        for (const v of r.via) via.add(v);
        if ("problem" in r) return r;
        if (d + 1 + r.depth > room) return { problem: `var() chain from --$ is deeper than ${MAX_VAR_DEPTH}` };
        depth = Math.max(depth, d + 1 + r.depth);
        rep = r.value;
      } else if (m.fallback !== undefined) {
        depth = Math.max(depth, d + 1);
        if (d + 1 > room) return { problem: `var() chain from --$ is deeper than ${MAX_VAR_DEPTH}` };
        rep = expand(cssTrim(m.fallback), d + 1);
      } else return { problem: `--${m.name} is not declared` };
      if (typeof rep !== "string") return rep;
      const [l, r] = [out[m.start - 1] ?? "", out[m.end] ?? ""]; // a browser substitutes tokens: `rgb(var(--d)1 ...)` with 16 is "16 1", not 161
      if ((GLUE.test(l) && GLUE.test(rep[0] ?? r)) || (GLUE.test(rep.at(-1) ?? l) && (GLUE.test(r) || r === "("))) return { problem: "--$ glues a var() result to the text beside it, which a browser keeps as separate tokens" };
      if ((memo.left -= out.length + rep.length) < 0) return { problem: `var() expansion is over ${MAX_EXPANSION} characters for this scope` };
      out = out.slice(0, m.start) + rep + out.slice(m.end);
      pos = m.start + rep.length;
    }
  };
  const r = expand(tokens.get(name)?.value ?? "", 0);
  memo.busy.delete(name);
  const out: Deep = typeof r === "string" ? { value: r, via: [...via], depth } : { problem: r.problem, via: [...via] };
  if (typeof r === "string" || room === MAX_VAR_DEPTH) memo.done.set(name, out);
  return out;
}

const TRIPLET = /^-?\d+(?:\.\d+)?(?:deg)?\s+\d+(?:\.\d+)?%\s+\d+(?:\.\d+)?%(?:\s*\/\s*\d+(?:\.\d+)?%?)?$/;
/** A bare shadcn HSL triplet (`222 47% 11%`), which is a colour only inside hsl(var(--x)). */
export const isTriplet = (v: string | null): boolean => v !== null && !/[^\S \t\n\r\f]/.test(v) && TRIPLET.test(cssTrim(v));
const NUM = "[+-]?(?:\\d+(?:\\.\\d+)?|\\.\\d+)(?:e[+-]?\\d+)?";
/** CSS Color 4 legacy (comma) syntax: rgb() all numbers or all percentages, hsl() a hue then percentages; alpha optional. */
const LEGACY = new RegExp(`^(?:rgba?\\(\\s*(?:${NUM}(?:\\s*,\\s*${NUM}){2}|${NUM}%(?:\\s*,\\s*${NUM}%){2})|hsla?\\(\\s*${NUM}(?:deg|rad|grad|turn)?(?:\\s*,\\s*${NUM}%){2})(?:\\s*,\\s*${NUM}%?)?\\s*\\)$`, "i");
/** A resolved CSS value as a colour, or null: hex, rgb(), hsl(), oklch() and named basics through design-color-science; a bare triplet only with `triplet` (read as hsl()). Whitespace CSS does not count as whitespace (U+00A0 ...), a number ending in "." or a comma outside the legacy rgb()/hsl() grammar makes it unreadable. */
export function readCssColor(value: string | null, triplet = false): Rgb | null {
  const v = cssTrim(value ?? "");
  if (value === null || v.length > 200 || /[^\S \t\n\r\f]|\d\.(?!\d)/.test(v) || (v.includes(",") && !LEGACY.test(v))) return null; // "161." is a number and a "." in CSS
  return parseColor(triplet && TRIPLET.test(v) ? `hsl(${v})` : v);
}
