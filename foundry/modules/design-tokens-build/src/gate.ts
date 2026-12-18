// The contrast gate over the final cascade: stylesheets in order (tokens.css, then overrides.css), scopes of element
// states (html, html.dark, a .dark island inheriting from html, each measured alone) and a manifest of pairs, measured
// with WCAG 2 (translucent colours painted over the background, a translucent background over the canvas) and again in
// every combination of the @media / @supports conditions that set a colour (MAX_VARIANTS, MAX_CONDITIONS). It fails
// closed: an unpaired or unreadable colour token, a colour declaration no measured state took into account
// (coverage.ts), an unreadable stylesheet, no measured scope or pair. Optional: required tokens, chart hue band and
// CIEDE2000 distance, the unlayered :focus-visible rule Tailwind v4 needs.
import { contrast, deltaE2000, type Rgb } from "../../design-color-science/src/index";
import { hexOf } from "./color";
import { parseCss, type CssRule, type CssSource, type ParsedCss } from "./css-parse";
import { cascadeOf, canonicalSelector, isRootState, isTriplet, matchRules, readCssColor, resolveVars, scopeSelectors, withInherited, type RuleMatch, type ScopedValue } from "./cascade";
import { knownNames } from "./selector";
import { checkIgnores, colourNames, condKey, isColorDecl, isIgnored, isTailwindInternal, looksLikeColor, unplacedProblems, type GateIgnore } from "./coverage";
import type { Exemption } from "./emit-data";

/** Named minimums: text 4.5, large text 3, ui (lines, focus ring, input borders) 3, labels on an accent fill 4.5. */
export const PAIR_GROUPS = Object.freeze({ text: 4.5, large: 3, ui: 3, "on-accent": 4.5 });
/** `[fg, bg, min or group, purpose]` or the object form. */
export type PairInput = readonly [string, string, number | keyof typeof PAIR_GROUPS, string?] | { readonly fg: string; readonly bg: string; readonly min: number | keyof typeof PAIR_GROUPS; readonly purpose?: string };
/** What the gate reads (tokenManifest() output fits). */
export interface GateManifest {
  readonly pairs: readonly PairInput[];
  readonly required?: readonly string[];
  readonly exempt?: readonly Exemption[];
  /** Every ink against every surface at `min` (default 4.5). Explicit pairs win; `exceptions` remove a cell with a reason. */
  readonly expand?: { readonly ink: readonly string[]; readonly surface: readonly string[]; readonly min?: number };
  readonly exceptions?: readonly { readonly fg: string; readonly bg: string; readonly reason: string }[];
  readonly modes?: readonly string[];
  /** Names (shadcn) that pass where their value shows the named role's colour, a translucent role painted over the canvas. */
  readonly hslAliases?: Readonly<Record<string, string>>;
  /** How those names are read: `hsl` (shadcn-hsl.css, `hsl(var(--primary))`: each must hold a bare triplet) or `color` (default: a full colour, and a bare triplet on any token is reported). */
  readonly aliasForm?: "color" | "hsl";
}
export interface ContrastGateOptions {
  /** Scope name to selectors (`":root, .theme-light"` or an array). Default: light and dark as in the contract. */
  readonly scopes?: Readonly<Record<string, string | readonly string[]>>;
  /** The token a translucent background is painted over (default `canvas`). */
  readonly canvas?: string;
  /** Chart slot tokens for the hue and distance rules (default viz-1 to viz-8, those declared). */
  readonly viz?: readonly string[];
  /** Hue band [from, to] in degrees that no chromatic chart slot may sit in. */
  readonly vizHueBan?: readonly [number, number];
  /** Minimum CIEDE2000 between adjacent chart slots. */
  readonly minDeltaE?: number;
  /** Require an unlayered, unconditional `:focus-visible` rule that sets the outline style to solid. */
  readonly focusRing?: boolean;
  /** Measure every combination of the conditions (@media, @supports) that set a colour as an extra variant of each state, beside the base (default true). false leaves them unmeasured, and the gate then reports each one. */
  readonly conditions?: boolean;
  /** Groups of conditions that are never true together (`["media (prefers-color-scheme: dark)", "media (prefers-color-scheme: light)"]`). */
  readonly exclusive?: readonly (readonly string[])[];
  /** Selectors or conditions the gate leaves out on purpose, each with a reason (no reason fails the gate). */
  readonly ignore?: readonly GateIgnore[];
}
export type PairCheck = { readonly scope: string; readonly fg: string; readonly bg: string; readonly min: number; readonly purpose: string; readonly ratio: number; readonly ok: boolean };
export type ContrastGateResult = { readonly ok: boolean; readonly problems: readonly string[]; readonly pairs: readonly PairCheck[]; readonly scopes: readonly string[] };
/** Element states per mode: html with no class, with the class, the attribute or both (next-themes may set both), and the islands that force the mode. */
export const DEFAULT_GATE_SCOPES = Object.freeze({
  light: [":root", ":root.theme-light", ':root[data-mode="light"]', ':root.theme-light[data-mode="light"]', ".theme-light", '[data-mode="light"]'],
  dark: [":root.dark", ':root[data-mode="dark"]', ':root.dark[data-mode="dark"]', ".dark", '[data-mode="dark"]'],
});

/** A ratio floored to two decimals for messages (never rounded up into a pass). */
export const fmtRatio = (r: number): string => (Number.isFinite(r) ? (Math.floor(r * 100) / 100).toFixed(2) : "n/a");
type Pair = { fg: string; bg: string; min: number; purpose: string };
function minOf(v: number | string, where: string, problems: string[]): number {
  if (typeof v === "number" && v >= 1 && v <= 21) return v;
  if (typeof v === "string" && Object.hasOwn(PAIR_GROUPS, v)) return PAIR_GROUPS[v as keyof typeof PAIR_GROUPS];
  problems.push(`manifest: ${where} has no valid minimum`);
  return Infinity;
}
/** The manifest's pairs with groups turned into numbers and the ink x surface expansion applied. */
export function expandPairs(m: GateManifest, problems: string[] = []): Pair[] {
  const out: Pair[] = [];
  const key = (fg: string, bg: string): string => `${fg}\u0000${bg}`;
  const seen = new Set<string>();
  for (const p of m.pairs) {
    const [fg, bg, min, purpose] = Array.isArray(p) ? (p as readonly [string, string, number | string, string?]) : [(p as { fg: string }).fg, (p as { bg: string }).bg, (p as { min: number | string }).min, (p as { purpose?: string }).purpose];
    if (typeof fg !== "string" || typeof bg !== "string") {
      problems.push("manifest: a pair needs a foreground and a background token");
      continue;
    }
    seen.add(key(fg, bg));
    out.push({ fg, bg, min: minOf(min, `${fg} on ${bg}`, problems), purpose: purpose ?? `${fg} on ${bg}` });
  }
  const except = new Map((m.exceptions ?? []).map((e) => [key(e.fg, e.bg), e.reason]));
  for (const [k, reason] of except) if (typeof reason !== "string" || reason.trim() === "") problems.push(`manifest: the exception ${k.replace("\u0000", " on ")} has no reason`);
  if (m.expand) {
    for (const ink of m.expand.ink)
      for (const surface of m.expand.surface) {
        const k = key(ink, surface);
        if (seen.has(k) || except.has(k)) continue;
        seen.add(k);
        out.push({ fg: ink, bg: surface, min: minOf(m.expand.min ?? 4.5, `${ink} on ${surface}`, problems), purpose: `${ink} on ${surface} (every ink on every surface)` });
      }
  }
  return out;
}
/** HSL hue and saturation (0-1) of a colour. */
function hueSat(c: { r: number; g: number; b: number }): { hue: number; sat: number } {
  const [r, g, b] = [c.r / 255, c.g / 255, c.b / 255];
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  if (d === 0) return { hue: 0, sat: 0 };
  const l = (max + min) / 2;
  const h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return { hue: (h * 60 + 360) % 360, sat: d / (1 - Math.abs(2 * l - 1)) };
}

const inBand = (hue: number, [from, to]: readonly [number, number]): boolean => (from <= to ? hue >= from && hue <= to : hue >= from || hue <= to);
/** A token's resolved value as the colour it paints (a bare triplet only where the manifest reads it as hsl(var(--x)), and there only a triplet). */
type Read = (name: string, value: string | null) => Rgb | null;
/** Why a value is not a colour where it is used, when the reason is its form (`hsl`: the name is read as hsl(var(--x))). */
const formProblem = (label: string, name: string, v: string | null, hsl: boolean): string | undefined =>
  hsl ? `${label} is read as hsl(var(--${name})) (shadcn), so it must hold a bare H S% L% triplet` : isTriplet(v) ? `${label} holds an HSL triplet, but it is used as var(--${name}); write hsl(${v})` : undefined;
/** Measure `fg` on `bg` in one scope (a translucent background painted over the canvas): NaN when either cannot be read. */
function measure(tokens: ReadonlyMap<string, ScopedValue>, fg: string, bg: string, canvas: string, read: Read, hsl: (n: string) => boolean): { ratio: number; problem?: string } {
  const [f, b] = [resolveVars(tokens, fg), resolveVars(tokens, bg)];
  const [fc, bc] = [read(fg, f.value), painted(tokens, bg, canvas, read)];
  if (fc === null) return { ratio: NaN, problem: f.problem ?? formProblem(`--${fg}`, fg, f.value, hsl(fg)) ?? `--${fg} is not a readable colour` };
  if (read(bg, b.value) === null) return { ratio: NaN, problem: b.problem ?? formProblem(`--${bg}`, bg, b.value, hsl(bg)) ?? `--${bg} is not a readable colour` };
  return bc === null ? { ratio: NaN, problem: `--${bg} is translucent and --${canvas} is not an opaque colour to paint it over` } : { ratio: contrast(hexOf(fc), hexOf(bc)) };
}
/** A token's colour in a scope, a translucent one painted over the canvas (null when unreadable). */
function painted(tokens: ReadonlyMap<string, ScopedValue>, name: string, canvas: string, read: Read): Rgb | null {
  const c = read(name, resolveVars(tokens, name).value);
  if (c === null || c.a >= 1) return c;
  const u = readCssColor(resolveVars(tokens, canvas).value);
  return u === null || u.a < 1 ? null : { r: c.a * c.r + (1 - c.a) * u.r, g: c.a * c.g + (1 - c.a) * u.g, b: c.a * c.b + (1 - c.a) * u.b, a: 1 };
}
/** Within 1 per channel (a one-decimal H S% L% triplet rounds by less). */
const sameRgb = (a: Rgb | null, b: Rgb | null): boolean => a !== null && b !== null && a.a === 1 && b.a === 1 && Math.max(Math.abs(a.r - b.r), Math.abs(a.g - b.g), Math.abs(a.b - b.b)) <= 1;
/** Most token problems listed (one per declaration); the rest are counted. */
export const MAX_TOKEN_PROBLEMS = 500;
/** Most condition combinations measured per state; more fail the gate (singles and all-true are still measured). */
export const MAX_VARIANTS = 32;
/** Most distinct conditions in one gate run; past it no variant is measured and the gate fails. */
export const MAX_CONDITIONS = 1_000;
/** The scopes to measure: the options' scopes, else the default scope of every manifest mode. */
function scopesOf(manifest: GateManifest, opts: ContrastGateOptions, problems: string[]): Record<string, string | readonly string[]> {
  const modes: readonly unknown[] | undefined = manifest.modes === undefined ? undefined : Array.isArray(manifest.modes) ? (manifest.modes as readonly unknown[]) : [];
  if (modes !== undefined && modes.length === 0) problems.push("manifest: modes is empty, so no scope would be measured");
  const base: Record<string, string | readonly string[]> = opts.scopes ? { ...opts.scopes } : {};
  if (!opts.scopes) {
    for (const [k, v] of Object.entries(DEFAULT_GATE_SCOPES)) if (modes === undefined || modes.includes(k)) base[k] = v;
  }
  for (const m of modes ?? []) if (typeof m !== "string" || !Object.hasOwn(base, m)) problems.push(`manifest: mode ${JSON.stringify(String(m).slice(0, 24))} has no scope to measure (known: ${Object.keys(opts.scopes ?? DEFAULT_GATE_SCOPES).join(", ")})`);
  if (Object.keys(base).length === 0) problems.push("no scope is measured: pass scopes or a manifest with light and/or dark modes");
  return base;
}

const sameDecl = (a: ScopedValue | undefined, b: ScopedValue | undefined): boolean => a?.file === b?.file && a?.line === b?.line && a?.value === b?.value;
/** Every combination of the conditions (exclusive groups take at most one), or the singles plus all-true past the cap. */
function combos(conds: readonly string[], exclusive: readonly (readonly string[])[], state: string, problems: string[]): string[][] {
  const units: string[][] = [];
  const unitOf = new Map<number, string[]>();
  for (const c of conds) {
    const g = exclusive.findIndex((x) => x.some((y) => condKey(y) === condKey(c)));
    const u = g < 0 ? undefined : unitOf.get(g);
    if (u) u.push(c);
    else units.push(g < 0 ? [c] : (unitOf.set(g, [c]).get(g) ?? []));
  }
  const count = units.reduce((n, u) => n * (u.length + 1), 1) - 1;
  if (count <= MAX_VARIANTS) return units.reduce<string[][]>((acc, u) => acc.flatMap((o) => [o, ...u.map((c) => [...o, c])]), [[]]).filter((x) => x.length > 0);
  problems.push(`${state}: ${count} combinations of ${conds.length} conditions, more than the ${MAX_VARIANTS} measured; name conditions that are never true together in exclusive, or ignore conditions with a reason`);
  return [...conds.slice(0, MAX_VARIANTS).map((c) => [c]), [...conds]];
}
/** Run the gate over parsed stylesheets. */
export function gateParsedCss(css: ParsedCss, manifest: GateManifest, opts: ContrastGateOptions = {}): ContrastGateResult {
  const problems = css.unreadable.map((u) => `${u.file}:${u.line}: the gate cannot read this with certainty (${u.reason}); simplify it or move it out of the gated files`);
  const pairs = expandPairs(manifest, problems);
  for (const e of manifest.exempt ?? []) if (typeof e.reason !== "string" || e.reason.trim() === "") problems.push(`manifest: the exemption of --${e.token} has no reason`);
  const named = new Set([...pairs.flatMap((p) => [p.fg, p.bg]), ...(manifest.exempt ?? []).map((e) => e.token), ...(manifest.exceptions ?? []).flatMap((e) => [e.fg, e.bg]), ...(manifest.required ?? [])]);
  const colour = colourNames(css, named);
  const colourRule = (r: CssRule): boolean => r.decls.some((d) => d.prop.startsWith("--") && isColorDecl(d.prop.slice(2), d.value, colour));
  const base = scopesOf(manifest, opts, problems);
  const known = knownNames(Object.values(base).flatMap((s) => scopeSelectors(s)));
  const overConds = new Set(css.rules.flatMap((r) => r.conditions)).size > MAX_CONDITIONS;
  if (overConds) problems.push(`the stylesheets hold more than ${MAX_CONDITIONS} distinct conditions; no condition variant is measured`);
  const ignores = checkIgnores(opts.ignore, problems);
  const skip = (r: CssRule, i: number): boolean => r.conditions.length > 0 && isIgnored(r, i, ignores, true);
  const withConditions = opts.conditions !== false;
  const canvas = opts.canvas ?? "canvas";
  const checks: PairCheck[] = [];
  const scopeNames: string[] = [];
  const measured = new Map<CssRule, Set<string>>();
  const mark = (ms: readonly RuleMatch[]): void => ms.forEach((m) => m.sels.forEach((i) => measured.set(m.rule, (measured.get(m.rule) ?? new Set()).add(i))));
  const initial = new Map(css.properties.flatMap((p) => p.decls.filter((d) => d.prop === "initial-value").map((d) => [p.name, { value: d.value, file: p.file, line: d.line }] as const)));
  const matchCache = new Map<string, RuleMatch[]>();
  const matchesOf = (state: string): RuleMatch[] => matchCache.get(state) ?? (matchCache.set(state, matchRules(css, state, skip, known)).get(state) as RuleMatch[]);
  const cascades = new Map<string, Map<string, ScopedValue>>();
  const colourMemo = new Map<string, boolean>();
  const colourish = (v: string): boolean => colourMemo.get(v) ?? (colourMemo.set(v, readCssColor(v, true) !== null || looksLikeColor(v)).get(v) as boolean);
  const roleOf = (n: string): string | undefined => (Object.hasOwn(manifest.hslAliases ?? {}, n) ? manifest.hslAliases?.[n] : undefined);
  const hsl = (n: string): boolean => manifest.aliasForm === "hsl" && roleOf(n) !== undefined; // shadcn reads it as hsl(var(--n))
  const read: Read = (n, v) => (hsl(n) ? (isTriplet(v) ? readCssColor(v, true) : null) : readCssColor(v));
  // a token problem is reported once per declaration, with the states it appears in (the first few named)
  const byToken = new Map<string, { at: number; states: string[]; more: number }>();
  const omitted = new Set<string>(); // keys past the cap
  let unvaried = 0; // runs whose condition variants were skipped past the cap
  const tokenProblem = (scope: string, key: string, text: () => string): void => {
    const t = byToken.get(key);
    if (t !== undefined) return t.states.length < 4 ? void t.states.push(scope) : void t.more++;
    if (byToken.size >= MAX_TOKEN_PROBLEMS) return void omitted.add(key);
    byToken.set(key, { at: problems.push(`${scope}: ${text()}`) - 1, states: [scope], more: 0 });
  };
  /** A state's tokens under a condition set; an island inherits the computed values of its parents (outermost first). */
  const tokensOf = (state: string, parents: readonly string[], set: readonly string[]): Map<string, ScopedValue> => {
    const key = `${state}\u0001${parents.join("\u0000")}\u0001${set.join("\u0000")}`;
    const hit = cascades.get(key);
    if (hit) return hit;
    const has = new Set(set);
    const own = matchesOf(state).filter((m) => m.rule.conditions.every((x) => has.has(x)));
    mark(own);
    const p = parents.at(-1);
    const t = p === undefined ? new Map([...initial, ...cascadeOf(css, own)]) : withInherited(tokensOf(p, parents.slice(0, -1), set), cascadeOf(css, own));
    if (parents.length === 0 || (parents.length === 1 && set.length === 0)) cascades.set(key, t); // a variant of an island is rebuilt, not kept
    return t;
  };
  const roots = [...new Set(Object.values(base).flatMap((s) => scopeSelectors(s)).filter(isRootState))];
  const declCache = new Map<string, Set<string>>();
  const declared = (x: string, always: boolean): Set<string> => declCache.get(`${always}${x}`) ?? (declCache.set(`${always}${x}`, new Set(matchesOf(x).flatMap((m) => (always && m.rule.conditions.length > 0 ? [] : m.rule.decls.map((d) => d.prop))))).get(`${always}${x}`) as Set<string>);
  const islands = Object.entries(base).map(([s, sel]) => [s, scopeSelectors(sel).filter((x) => !isRootState(x) && matchesOf(x).length > 0)] as const);
  for (const [scope, selectors] of Object.entries(base)) {
    const seen = new Set<string>(); // pair measurements already taken in this scope (same pair, same declarations)
    let first: ReadonlyMap<string, ScopedValue> | null = null;
    const states = scopeSelectors(selectors);
    if (states.length === 0) problems.push(`${scope}: the scope names no element state`);
    // an island is measured inside every root state of every scope (html with no class when no scope names one), and
    // inside each other island (of any scope) there that sets a property it does not always set; one that no rule matches
    // computes exactly its parent's values, which that parent's own run already measures
    const outer = islands.flatMap(([, xs]) => xs);
    const tops = roots.length > 0 ? roots : [":root"];
    const runs = states.flatMap((state): (readonly [string, readonly string[]])[] => (isRootState(state) ? [[state, []]] : roots.length > 0 && matchesOf(state).length === 0 ? [] : tops.flatMap((r) => [[state, [r]] as const, ...outer.filter((o) => o !== state && [...declared(o, false)].some((n) => !declared(state, true).has(n))).map((o) => [state, [r, o]] as const)])));
    for (const [k, [state, parents]] of runs.entries()) {
      const name = k === 0 ? scope : `${scope} (${[state, ...[...parents].reverse()].join(" in ")})`;
      const baseTokens = tokensOf(state, parents, []);
      if (baseTokens.size === initial.size) problems.push(`${name}: no custom property is declared for this scope`);
      if (k === 0) for (const n of Object.keys(manifest.hslAliases ?? {})) if (!baseTokens.has(n)) problems.push(`${name}: --${n} is read as ${hsl(n) ? `hsl(var(--${n})) but no gated stylesheet declares it; add shadcn-hsl.css to the gated stylesheets` : `var(--${n}) but no gated stylesheet declares it; gate tokens.css with its alias block`}`);
      measureScope(name, baseTokens, first, seen, k === 0);
      first ??= baseTokens;
      if (!withConditions) continue;
      const all = [...matchesOf(state), ...parents.flatMap(matchesOf)];
      const conds = [...new Set(all.filter((m) => m.rule.conditions.length > 0 && colourRule(m.rule)).flatMap((m) => m.rule.conditions))];
      const capped = conds.length > 0 && (overConds || byToken.size >= MAX_TOKEN_PROBLEMS); // past a cap the gate fails; its variants wait for the fix
      if (capped) mark(all);
      unvaried += capped && !overConds ? 1 : 0;
      for (const set of capped ? [] : combos(conds, opts.exclusive ?? [], name, problems)) measureScope(`${name} @${set.join(" @")}`, tokensOf(state, parents, set), baseTokens, seen, false);
    }
  }
  for (const t of byToken.values()) if (t.states.length > 1 || t.more > 0) problems[t.at] += ` (also in ${t.states.slice(1).join(", ")}${t.more > 0 ? `${t.states.length > 1 ? " and" : ""} ${t.more} more states` : ""})`;
  if (omitted.size > 0) problems.push(`${omitted.size} more colour token problems are not listed (the first ${MAX_TOKEN_PROBLEMS} are)`);
  if (unvaried > 0) problems.push(`${unvaried} states were not measured under their conditions, as ${MAX_TOKEN_PROBLEMS} colour token problems were listed first; fix those and run the gate again`);
  if (checks.length === 0) problems.push("no pair was measured: the manifest names no pair or no scope was measured, so the gate proves nothing");
  for (const p of unplacedProblems(css, measured, colour, ignores, !withConditions)) problems.push(p);
  if (opts.focusRing === true) {
    const ok = css.rules.some((r) => r.layer === null && r.conditions.length === 0 && r.selectors.some((s) => canonicalSelector(s) === ":focus-visible") && r.decls.some((d) => (d.prop === "--tw-outline-style" || d.prop === "outline-style") && d.value === "solid"));
    if (!ok) problems.push("focus ring: no unlayered :focus-visible rule sets the outline style to solid, so outline-none plus a focus-visible outline draws nothing in Tailwind v4");
  }
  return Object.freeze({ ok: problems.length === 0, problems: Object.freeze(problems), pairs: Object.freeze(checks), scopes: scopeNames });

  /** Measure one scope (or a condition variant of it: then only what the condition changes is reported). */
  function measureIn(scope: string, tokens: ReadonlyMap<string, ScopedValue>, under: ReadonlyMap<string, ScopedValue> | null, seen: Set<string>): void {
    const changed = (n: string): boolean => under === null || resolveVars(tokens, n).via.some((v) => !sameDecl(tokens.get(v), under.get(v)));
    const sig = (n: string): string => resolveVars(tokens, n).via.map((v) => `${tokens.get(v)?.file}:${tokens.get(v)?.line}:${tokens.get(v)?.value}`).join("|");
    for (const r of manifest.required ?? []) if (!tokens.has(r) && (under === null || under.has(r))) problems.push(`${scope}: required token --${r} is not declared`);
    for (const [i, p] of pairs.entries()) {
      const key = `${i}\u0000${sig(p.fg)}\u0000${sig(p.bg)}\u0000${sig(canvas)}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const m = measure(tokens, p.fg, p.bg, canvas, read, hsl);
      const ok = m.ratio >= p.min;
      checks.push(Object.freeze({ scope, ...p, ratio: m.ratio, ok }));
      if (!ok) problems.push(`${scope}: ${p.fg} on ${p.bg} is ${fmtRatio(m.ratio)}:1, needs ${p.min}:1 (${p.purpose})${m.problem ? `: ${m.problem}` : ""}`);
    }
    for (const [name, decl] of tokens) {
      const plain = !decl.value.includes("var("); // a value without var() is read once per gate run, and once per declaration
      const [role, trip] = [roleOf(name), hsl(name)];
      if (named.has(name) || isTailwindInternal(name) || (plain && !trip && !colourish(decl.value)) || (under !== null && ((plain && sameDecl(decl, under.get(name))) || !changed(name)))) continue;
      const r = resolveVars(tokens, name);
      const readable = read(name, r.value) !== null;
      if (!readable && !trip && !looksLikeColor(r.value) && !looksLikeColor(decl.value) && ![...decl.value.matchAll(/var\(\s*--([\w-]+)/g)].some(([, v = ""]) => named.has(v) || readCssColor(resolveVars(tokens, v).value) !== null) && !r.problem?.startsWith("var() expansion")) continue;
      // an alias of a gated or exempt token with that token's value here (an island may inherit another value); a shadcn alias must show its role
      if (role === undefined && !trip && r.via.slice(1).some((v) => named.has(v) && resolveVars(tokens, v).value === r.value)) continue;
      // the alias is opaque, as an emitted triplet is (it carries no alpha), and shows its role painted over the canvas
      if (role !== undefined && read(name, r.value)?.a === 1 && sameRgb(painted(tokens, name, canvas, read), painted(tokens, role, canvas, read))) continue;
      const alias = r.via.slice(1).find((v) => named.has(v));
      const at = `--${name} (${decl.file}:${decl.line})`;
      tokenProblem(scope, `${readable ? `a${alias ?? ""}` : "u"}\u0000${at}`, () =>
        !readable
          ? (formProblem(at, name, r.value, trip) ?? `colour token ${at} cannot be measured (${(r.value ?? decl.value).slice(0, 40)}); use a plain colour, or exempt it with a reason`)
          : role !== undefined
            ? `${at} stands for --${role} (shadcn), but shows another colour here; change --${role} instead`
            : alias !== undefined
            ? `${at} reads --${alias} as computed on the parent element, so this island shows another colour; declare it in every scope's selectors (or pair it)`
            : `colour token --${name} is in no pair and has no exemption (${decl.file}:${decl.line}); add a pair to the manifest (or an exemption with a reason)`,
      );
    }
    const viz = (opts.viz ?? ["viz-1", "viz-2", "viz-3", "viz-4", "viz-5", "viz-6", "viz-7", "viz-8"]).filter((v) => tokens.has(v));
    if (under !== null && !viz.some(changed)) return;
    const vizColors = viz.map((v) => ({ name: v, c: read(v, resolveVars(tokens, v).value) }));
    if (opts.vizHueBan) {
      for (const { name, c } of vizColors) {
        if (c === null) problems.push(`${scope}: --${name} is not a readable colour for the chart hue rule`);
        else if (hueSat(c).sat >= 0.12 && inBand(hueSat(c).hue, opts.vizHueBan)) problems.push(`${scope}: --${name} hue ${Math.round(hueSat(c).hue)} sits in the banned band ${opts.vizHueBan[0]} to ${opts.vizHueBan[1]}`);
      }
    }
    if (opts.minDeltaE !== undefined) {
      for (let i = 1; i < vizColors.length; i++) {
        const [a, b] = [vizColors[i - 1], vizColors[i]];
        if (!a || !b) continue;
        const d = a.c && b.c ? deltaE2000(hexOf(a.c), hexOf(b.c)) : NaN;
        if (!(d >= opts.minDeltaE)) problems.push(`${scope}: --${a.name} and --${b.name} are ${Number.isFinite(d) ? d.toFixed(1) : "n/a"} apart (CIEDE2000), need ${opts.minDeltaE}`);
      }
    }
  }
  function measureScope(scope: string, tokens: ReadonlyMap<string, ScopedValue>, under: ReadonlyMap<string, ScopedValue> | null, seen: Set<string>, listed: boolean): void {
    const before = checks.length + problems.length;
    measureIn(scope, tokens, under, seen);
    if (listed || checks.length + problems.length > before) scopeNames.push(scope);
  }
}
/** Run the gate over stylesheet texts in cascade order (tokens.css, then overrides.css). */
export const gateCss = (sources: readonly CssSource[], manifest: GateManifest, opts: ContrastGateOptions = {}): ContrastGateResult => gateParsedCss(parseCss(sources), manifest, opts);
/** `contrast-report.md`: every pair in every scope with its ratio and verdict, then the problems. */
export function formatContrastReport(result: ContrastGateResult, title = "Contrast report"): string {
  const lines = [`# ${title}`, "", `Result: ${result.ok ? "pass" : "FAIL"} (${result.pairs.length} measurements, ${result.problems.length} problems)`, ""];
  for (const scope of result.scopes) {
    lines.push(`## ${scope}`, "", "| Foreground | Background | Ratio | Needs | Result | Purpose |", "|---|---|---|---|---|---|");
    for (const p of result.pairs.filter((x) => x.scope === scope)) lines.push(`| ${p.fg} | ${p.bg} | ${fmtRatio(p.ratio)} | ${p.min} | ${p.ok ? "pass" : "FAIL"} | ${p.purpose.replace(/\|/g, "/")} |`);
    lines.push("");
  }
  if (result.problems.length > 0) lines.push("## Problems", "", ...result.problems.map((p) => `- ${p}`), "");
  return lines.join("\n");
}
