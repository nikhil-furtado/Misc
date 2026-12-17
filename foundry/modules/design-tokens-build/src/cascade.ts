// The final cascade of custom properties for one scope (the element a list of selectors describes, for example
// `:root` plus `.dark` for <html class="dark">), across every stylesheet in order: tokens.css, then the app's
// overrides.css. A rule takes part when one of its selectors matches that element (selector.ts: `html`, `:root:root`,
// `:is(:root)`, `:where(.dark)`, an escaped class and `:root.dark` all do). Winner per property: !important first
// (where earlier layers beat later ones and layers beat unlayered), else unlayered beats layered and later layers beat
// earlier ones, then specificity, then source order. Conditional rules take part only when their conditions are
// asked for. Values then resolve var() chains with a depth guard and a work budget, in one linear scan per step.
import { parseColor, type Rgb } from "../../design-color-science/src/index";
import { splitTopLevel, type CssRule, type ParsedCss } from "./css-parse";
import { canonicalSelector, compareSpecificity, matchSpecificity, scopeElement, specificity, type Specificity } from "./selector";

export { canonicalSelector, compareSpecificity, specificity };

/** A scope given as a selector list ("`:root, .dark`") or an array. */
export function scopeSelectors(scope: string | readonly string[]): string[] {
  const list = typeof scope === "string" ? splitTopLevel(scope) : [...scope];
  return list.map(canonicalSelector).filter((s) => s !== "");
}

/** The winning declaration of a custom property in a scope. */
export interface ScopedValue {
  readonly value: string;
  readonly file: string;
  readonly line: number;
}

/** A rule whose selector list matches the scope's element, with the specificity it matches at. */
export interface RuleMatch {
  readonly rule: CssRule;
  readonly spec: Specificity;
}

/** Every rule (any condition) that applies to the element the scope describes. */
export function matchRules(css: ParsedCss, scope: string | readonly string[]): RuleMatch[] {
  const el = scopeElement(scopeSelectors(scope));
  const out: RuleMatch[] = [];
  for (const rule of css.rules) {
    let spec: Specificity | null = null;
    for (const s of rule.selectors) {
      const m = matchSpecificity(el, s);
      if (m && (spec === null || compareSpecificity(m, spec) > 0)) spec = m;
    }
    if (spec) out.push({ rule, spec });
  }
  return out;
}

/** The cascade winners over matched rules (all of them; filter the list first). */
export function cascadeOf(css: ParsedCss, matches: readonly RuleMatch[]): Map<string, ScopedValue> {
  const rank = new Map(css.layers.map((l, i) => [l, i]));
  type Cand = ScopedValue & { important: boolean; layer: number; spec: Specificity; order: number };
  const best = new Map<string, Cand>();
  const beats = (a: Cand, b: Cand): boolean => {
    if (a.important !== b.important) return a.important;
    if (a.layer !== b.layer) return a.important ? a.layer < b.layer : a.layer > b.layer;
    const s = compareSpecificity(a.spec, b.spec);
    return s !== 0 ? s > 0 : a.order >= b.order;
  };
  for (const { rule, spec } of matches) {
    const layer = rule.layer === null ? Infinity : (rank.get(rule.layer) ?? -1);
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

/**
 * Every custom property (name without `--`) declared for the element the scope's selectors describe. `conditions`:
 * false (default) leaves conditional rules out, true takes every one, a list takes the rules whose every condition
 * is in it.
 */
export function scopeTokens(css: ParsedCss, scope: string | readonly string[], opts: { conditions?: boolean | readonly string[] } = {}): Map<string, ScopedValue> {
  const c = opts.conditions ?? false;
  const keep = (r: CssRule): boolean => r.conditions.length === 0 || c === true || (Array.isArray(c) && r.conditions.every((x) => c.includes(x)));
  return cascadeOf(css, matchRules(css, scope).filter((m) => keep(m.rule)));
}

/** The deepest var() chain followed; deeper is unresolved. */
export const MAX_VAR_DEPTH = 8;
/** The most var() substitutions one value may take, and the longest value it may grow to. */
const VAR_BUDGET = 256;
const MAX_VALUE_CHARS = 65_536;

/** A value with every var() replaced, the custom properties it went through, or the reason it could not resolve. */
export interface Resolved {
  readonly value: string | null;
  readonly via: readonly string[];
  readonly problem?: string;
}

interface VarRef {
  readonly start: number;
  readonly end: number;
  readonly name: string;
  readonly fallback: string | undefined;
}

/** The first `var(--name[, fallback])` at or after `from`, found by one scan with paren matching; "bad" if malformed. */
export function findVar(s: string, from = 0): VarRef | null | "bad" {
  const re = /(?<![\w-])var\(/gi;
  re.lastIndex = from;
  const hit = re.exec(s);
  if (!hit) return null;
  const at = hit.index;
  let i = at + 4;
  while (/\s/.test(s[i] ?? "")) i++;
  if (s[i] !== "-" || s[i + 1] !== "-") return "bad";
  const nameStart = i + 2;
  i = nameStart;
  while (i < s.length && /[\w-]/.test(s[i] ?? "")) i++;
  const name = s.slice(nameStart, i);
  while (/\s/.test(s[i] ?? "")) i++;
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

/** Resolve var() references against a scope (fallbacks honoured); cycles, chains over 8 and runaway expansion are unresolved. */
export function resolveVars(tokens: ReadonlyMap<string, ScopedValue>, name: string): Resolved {
  const via: string[] = [name];
  const start = tokens.get(name);
  if (!start) return { value: null, via, problem: `--${name} is not declared` };
  let budget = VAR_BUDGET;
  const expand = (value: string, depth: number, chain: readonly string[]): string | { problem: string } => {
    if (value.length > MAX_VALUE_CHARS) return { problem: `--${name} is longer than ${MAX_VALUE_CHARS} characters` };
    let out = value;
    let pos = 0;
    for (;;) {
      const m = findVar(out, pos);
      if (m === null) return out;
      if (m === "bad") return { problem: `--${name} has a malformed var()` };
      if (--budget < 0 || out.length > MAX_VALUE_CHARS) return { problem: `--${name} has too many var() references` };
      if (chain.includes(m.name)) return { problem: `var() cycle through --${m.name}` };
      if (depth + 1 > MAX_VAR_DEPTH) return { problem: `var() chain from --${name} is deeper than ${MAX_VAR_DEPTH}` };
      const hit = tokens.get(m.name);
      let rep: string | { problem: string };
      if (hit) {
        via.push(m.name);
        rep = expand(hit.value, depth + 1, [...chain, m.name]);
      } else if (m.fallback !== undefined) rep = expand(m.fallback.trim(), depth + 1, chain);
      else return { problem: `--${m.name} is not declared` };
      if (typeof rep !== "string") return rep;
      out = out.slice(0, m.start) + rep + out.slice(m.end);
      pos = m.start + rep.length;
    }
  };
  const r = expand(start.value, 0, [name]);
  return typeof r === "string" ? { value: r.trim(), via } : { value: null, via, problem: r.problem };
}

const TRIPLET = /^-?\d+(?:\.\d+)?(?:deg)?\s+\d+(?:\.\d+)?%\s+\d+(?:\.\d+)?%(?:\s*\/\s*\d+(?:\.\d+)?%?)?$/;

/**
 * A resolved CSS value as a colour, or null: hex, rgb(), hsl(), oklch() and named basics through
 * design-color-science, plus the shadcn bare HSL triplet `222 47% 11%` (read as hsl()).
 */
export function readCssColor(value: string | null): Rgb | null {
  if (value === null) return null;
  const v = value.trim();
  if (v.length > 200) return null;
  return parseColor(TRIPLET.test(v) ? `hsl(${v})` : v);
}
