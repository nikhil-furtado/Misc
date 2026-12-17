// The final cascade of custom properties for one scope (an element described by the selectors that match it, for
// example `:root` plus `.dark` for <html class="dark">), across every stylesheet in order: tokens.css, then the
// app's overrides.css. Winner per property: !important first (where earlier layers beat later ones and layers beat
// unlayered), else unlayered beats layered and later layers beat earlier ones, then specificity, then source order.
// Rules inside @media/@supports are left out unless asked for. Values then resolve var() chains with a depth guard.
import { parseColor, type Rgb } from "../../design-color-science/src/index";
import { splitTopLevel, type ParsedCss } from "./css-parse";

/** Specificity [ids, classes + attributes + pseudo-classes, types]; `:where()` counts 0. */
export function specificity(selector: string): [number, number, number] {
  const s = selector.replace(/:where\((?:[^()]|\([^()]*\))*\)/g, "");
  const ids = (s.match(/#[\w-]+/g) ?? []).length;
  const classes = (s.match(/\.[\w-]+/g) ?? []).length + (s.match(/\[[^\]]+\]/g) ?? []).length + (s.replace(/::[\w-]+/g, "").match(/:(?!:)[\w-]+/g) ?? []).length;
  const types = (s.replace(/\[[^\]]+\]/g, "").replace(/\([^)]*\)/g, "").match(/(^|[\s>+~])[a-z][\w-]*/gi) ?? []).length;
  return [ids, classes, types];
}

/** Compare two specificities (negative when a is lower). */
export const compareSpecificity = (a: readonly number[], b: readonly number[]): number => (a[0] ?? 0) - (b[0] ?? 0) || (a[1] ?? 0) - (b[1] ?? 0) || (a[2] ?? 0) - (b[2] ?? 0);

/** One selector in a canonical spelling: collapsed whitespace, attribute values double-quoted. */
export function canonicalSelector(sel: string): string {
  return sel
    .replace(/\s+/g, " ")
    .replace(/\s*([>+~])\s*/g, " $1 ")
    .replace(/\[\s*([\w-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\]\s"']+))\s*\]/g, (_m, a: string, d?: string, q?: string, u?: string) => `[${a}="${d ?? q ?? u ?? ""}"]`)
    .trim();
}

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

/** Every custom property (name without `--`) declared for an element the scope's selectors describe. */
export function scopeTokens(css: ParsedCss, scope: string | readonly string[], opts: { conditions?: boolean } = {}): Map<string, ScopedValue> {
  const wanted = new Set(scopeSelectors(scope));
  const rank = (layer: string | null): number => (layer === null ? Infinity : css.layers.indexOf(layer));
  type Cand = ScopedValue & { important: boolean; layer: number; spec: [number, number, number]; order: number };
  const best = new Map<string, Cand>();
  const beats = (a: Cand, b: Cand): boolean => {
    if (a.important !== b.important) return a.important;
    if (a.layer !== b.layer) return a.important ? a.layer < b.layer : a.layer > b.layer;
    const s = compareSpecificity(a.spec, b.spec);
    return s !== 0 ? s > 0 : a.order >= b.order;
  };
  for (const rule of css.rules) {
    if (rule.conditions.length > 0 && opts.conditions !== true) continue;
    const matched = rule.selectors.map(canonicalSelector).filter((s) => wanted.has(s));
    if (matched.length === 0) continue;
    const spec = matched.map(specificity).sort((a, b) => compareSpecificity(b, a))[0] ?? [0, 0, 0];
    for (const d of rule.decls) {
      if (!d.prop.startsWith("--")) continue;
      const cand: Cand = { value: d.value, file: rule.file, line: d.line, important: d.important, layer: rank(rule.layer), spec, order: rule.order };
      const name = d.prop.slice(2);
      const prev = best.get(name);
      if (!prev || beats(cand, prev)) best.set(name, cand);
    }
  }
  return new Map([...best].map(([k, v]) => [k, { value: v.value, file: v.file, line: v.line }]));
}

/** The deepest var() chain followed; deeper is unresolved. */
export const MAX_VAR_DEPTH = 8;

/** A value with every var() replaced, the custom properties it went through, or the reason it could not resolve. */
export interface Resolved {
  readonly value: string | null;
  readonly via: readonly string[];
  readonly problem?: string;
}

const VAR = /var\(\s*--([\w-]+)\s*(?:,((?:[^()]|\((?:[^()]|\([^()]*\))*\))*))?\)/;

/** Resolve var() references against a scope (fallbacks honoured); cycles and chains over 8 are unresolved. */
export function resolveVars(tokens: ReadonlyMap<string, ScopedValue>, name: string): Resolved {
  const via: string[] = [name];
  const start = tokens.get(name);
  if (!start) return { value: null, via, problem: `--${name} is not declared` };
  const expand = (value: string, depth: number, chain: readonly string[]): string | { problem: string } => {
    let out = value;
    for (let guard = 0; guard < 64; guard++) {
      const m = VAR.exec(out);
      if (!m) return out;
      const ref = m[1] ?? "";
      if (chain.includes(ref)) return { problem: `var() cycle through --${ref}` };
      if (depth + 1 > MAX_VAR_DEPTH) return { problem: `var() chain from --${name} is deeper than ${MAX_VAR_DEPTH}` };
      const hit = tokens.get(ref);
      let rep: string | { problem: string };
      if (hit) {
        via.push(ref);
        rep = expand(hit.value, depth + 1, [...chain, ref]);
      } else if (m[2] !== undefined) rep = expand(m[2].trim(), depth + 1, chain);
      else return { problem: `--${ref} is not declared` };
      if (typeof rep !== "string") return rep;
      out = out.slice(0, m.index) + rep + out.slice(m.index + m[0].length);
    }
    return { problem: `--${name} has too many var() references` };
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
  return parseColor(TRIPLET.test(v) ? `hsl(${v})` : v);
}
