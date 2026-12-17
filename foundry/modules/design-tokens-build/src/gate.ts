// The contrast gate over the final cascade: stylesheets in order (tokens.css, then overrides.css), one or more scopes,
// and a manifest of pairs. Each pair is measured in each scope with WCAG 2 (a translucent foreground is painted over
// its background; a translucent background over the scope's canvas, an approximation), and again in each variant a
// set of conditions (@media, @supports, @container) makes. It fails closed: a colour token that no pair names and no
// exemption explains fails, a colour it cannot read fails, a colour declaration no measured scope took into account
// fails with file:line (coverage.ts), and a gate that measured no scope or no pair fails. Optional rules: required
// tokens, a banned hue band for chart slots, a minimum CIEDE2000 between adjacent slots, and the unlayered
// :focus-visible rule Tailwind v4 needs.
import { contrast, deltaE2000 } from "../../design-color-science/src/index";
import { hexOf } from "./color";
import { parseCss, type CssRule, type CssSource, type ParsedCss } from "./css-parse";
import { cascadeOf, canonicalSelector, matchRules, readCssColor, resolveVars, type ScopedValue } from "./cascade";
import { checkIgnores, isColorDecl, isIgnored, isTailwindInternal, looksLikeColor, unplacedProblems, type GateIgnore } from "./coverage";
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
  /**
   * Measure each set of conditions (@media, @supports, @container) that changes a colour as an extra variant of the
   * scope, beside the base (default true). false leaves them unmeasured, and the gate then reports each one.
   */
  readonly conditions?: boolean;
  /** Selectors or conditions the gate leaves out on purpose, each with a reason (no reason fails the gate). */
  readonly ignore?: readonly GateIgnore[];
}

export interface PairCheck {
  readonly scope: string;
  readonly fg: string;
  readonly bg: string;
  readonly min: number;
  readonly purpose: string;
  readonly ratio: number;
  readonly ok: boolean;
}

export interface ContrastGateResult {
  readonly ok: boolean;
  readonly problems: readonly string[];
  readonly pairs: readonly PairCheck[];
  readonly scopes: readonly string[];
}

export const DEFAULT_GATE_SCOPES = Object.freeze({
  light: [":root", ".theme-light", '[data-mode="light"]'],
  dark: [":root", ".dark", '[data-mode="dark"]'],
});

/** A ratio floored to two decimals for messages (never rounded up into a pass). */
export const fmtRatio = (r: number): string => (Number.isFinite(r) ? (Math.floor(r * 100) / 100).toFixed(2) : "n/a");

interface Pair {
  fg: string;
  bg: string;
  min: number;
  purpose: string;
}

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

/** Measure `fg` on `bg` in one scope: NaN when either cannot be read. */
function measure(tokens: ReadonlyMap<string, ScopedValue>, fg: string, bg: string, canvas: string): { ratio: number; problem?: string } {
  const f = resolveVars(tokens, fg);
  const b = resolveVars(tokens, bg);
  const fc = readCssColor(f.value);
  let bc = readCssColor(b.value);
  if (fc === null) return { ratio: NaN, problem: f.problem ?? `--${fg} is not a readable colour` };
  if (bc === null) return { ratio: NaN, problem: b.problem ?? `--${bg} is not a readable colour` };
  if (bc.a < 1) {
    const under = readCssColor(resolveVars(tokens, canvas).value);
    if (under === null || under.a < 1) return { ratio: NaN, problem: `--${bg} is translucent and --${canvas} is not an opaque colour to paint it over` };
    const a = bc.a;
    bc = { r: a * bc.r + (1 - a) * under.r, g: a * bc.g + (1 - a) * under.g, b: a * bc.b + (1 - a) * under.b, a: 1 };
  }
  return { ratio: contrast(hexOf(fc), hexOf(bc)) };
}

/** Most condition variants measured per scope; more fail the gate. */
export const MAX_VARIANTS = 32;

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

/** Run the gate over parsed stylesheets. */
export function gateParsedCss(css: ParsedCss, manifest: GateManifest, opts: ContrastGateOptions = {}): ContrastGateResult {
  const problems: string[] = [];
  const pairs = expandPairs(manifest, problems);
  for (const e of manifest.exempt ?? []) if (typeof e.reason !== "string" || e.reason.trim() === "") problems.push(`manifest: the exemption of --${e.token} has no reason`);
  const named = new Set([...pairs.flatMap((p) => [p.fg, p.bg]), ...(manifest.exempt ?? []).map((e) => e.token), ...(manifest.exceptions ?? []).flatMap((e) => [e.fg, e.bg]), ...(manifest.required ?? [])]);
  const base = scopesOf(manifest, opts, problems);
  const ignores = checkIgnores(opts.ignore, problems);
  const withConditions = opts.conditions !== false;
  const canvas = opts.canvas ?? "canvas";
  const checks: PairCheck[] = [];
  const scopeNames: string[] = [];
  const measured = new Set<CssRule>();
  for (const [scope, selectors] of Object.entries(base)) {
    const matches = matchRules(css, selectors).filter((m) => !(m.rule.conditions.length > 0 && isIgnored(m.rule, ignores)));
    const plain = matches.filter((m) => m.rule.conditions.length === 0);
    const baseTokens = cascadeOf(css, plain);
    for (const m of plain) measured.add(m.rule);
    if (baseTokens.size === 0) problems.push(`${scope}: no custom property is declared for this scope`);
    scopeNames.push(scope);
    measureScope(scope, baseTokens, null);
    if (!withConditions) continue;
    const variants = new Map<string, readonly string[]>();
    for (const m of matches) {
      const c = m.rule.conditions;
      if (c.length > 0 && m.rule.decls.some((d) => d.prop.startsWith("--") && isColorDecl(d.prop.slice(2), d.value, named))) variants.set(c.join("\u0000"), c);
    }
    if (variants.size > MAX_VARIANTS) problems.push(`${scope}: ${variants.size} condition variants, more than the ${MAX_VARIANTS} measured; split the stylesheet or ignore conditions with a reason`);
    for (const conds of [...variants.values()].slice(0, MAX_VARIANTS)) {
      const name = `${scope} @${conds.join(" @")}`;
      const inVariant = matches.filter((m) => m.rule.conditions.every((x) => conds.includes(x)));
      for (const m of inVariant) measured.add(m.rule);
      scopeNames.push(name);
      measureScope(name, cascadeOf(css, inVariant), baseTokens);
    }
  }
  if (checks.length === 0) problems.push("no pair was measured: the manifest names no pair or no scope was measured, so the gate proves nothing");
  for (const p of unplacedProblems(css, measured, named, ignores, !withConditions)) problems.push(p);
  if (opts.focusRing === true) {
    const ok = css.rules.some((r) => r.layer === null && r.conditions.length === 0 && r.selectors.some((s) => canonicalSelector(s) === ":focus-visible") && r.decls.some((d) => (d.prop === "--tw-outline-style" || d.prop === "outline-style") && d.value === "solid"));
    if (!ok) problems.push("focus ring: no unlayered :focus-visible rule sets the outline style to solid, so outline-none plus a focus-visible outline draws nothing in Tailwind v4");
  }
  return Object.freeze({ ok: problems.length === 0, problems: Object.freeze(problems), pairs: Object.freeze(checks), scopes: scopeNames });

  /** Measure one scope (or a condition variant of it: then only what the condition changes is reported). */
  function measureScope(scope: string, tokens: ReadonlyMap<string, ScopedValue>, under: ReadonlyMap<string, ScopedValue> | null): void {
    const changed = (n: string): boolean => under === null || resolveVars(tokens, n).via.some((v) => !sameDecl(tokens.get(v), under.get(v)));
    for (const r of manifest.required ?? []) if (under === null && !tokens.has(r)) problems.push(`${scope}: required token --${r} is not declared`);
    for (const p of pairs) {
      if (!changed(p.fg) && !changed(p.bg)) continue;
      const m = measure(tokens, p.fg, p.bg, canvas);
      const ok = m.ratio >= p.min;
      checks.push(Object.freeze({ scope, ...p, ratio: m.ratio, ok }));
      if (!ok) problems.push(`${scope}: ${p.fg} on ${p.bg} is ${fmtRatio(m.ratio)}:1, needs ${p.min}:1 (${p.purpose})${m.problem ? `: ${m.problem}` : ""}`);
    }
    for (const [name, decl] of tokens) {
      if (named.has(name) || isTailwindInternal(name) || (under !== null && !changed(name))) continue;
      const r = resolveVars(tokens, name);
      const readable = readCssColor(r.value) !== null;
      if (!readable && !looksLikeColor(r.value) && !looksLikeColor(decl.value)) continue;
      if (readable && r.via.slice(1).some((v) => named.has(v))) continue; // an alias of a gated or exempt token
      if (!readable && r.via.slice(1).some((v) => named.has(v) && resolveVars(tokens, v).value === r.value)) continue; // a pure alias
      problems.push(
        readable
          ? `${scope}: colour token --${name} is in no pair and has no exemption; add a pair to the manifest (or an exemption with a reason)`
          : `${scope}: colour token --${name} (${decl.file}:${decl.line}) cannot be measured (${(r.value ?? decl.value).slice(0, 40)}); use a plain colour, or exempt it with a reason`,
      );
    }
    const viz = (opts.viz ?? ["viz-1", "viz-2", "viz-3", "viz-4", "viz-5", "viz-6", "viz-7", "viz-8"]).filter((v) => tokens.has(v));
    if (under !== null && !viz.some(changed)) return;
    const vizColors = viz.map((v) => ({ name: v, c: readCssColor(resolveVars(tokens, v).value) }));
    if (opts.vizHueBan) {
      for (const { name, c } of vizColors) {
        if (c === null) problems.push(`${scope}: --${name} is not a readable colour for the chart hue rule`);
        else if (hueSat(c).sat >= 0.12 && inBand(hueSat(c).hue, opts.vizHueBan)) problems.push(`${scope}: --${name} hue ${Math.round(hueSat(c).hue)} sits in the banned band ${opts.vizHueBan[0]} to ${opts.vizHueBan[1]}`);
      }
    }
    if (opts.minDeltaE !== undefined) {
      for (let i = 1; i < vizColors.length; i++) {
        const a = vizColors[i - 1];
        const b = vizColors[i];
        if (!a || !b) continue;
        const d = a.c && b.c ? deltaE2000(hexOf(a.c), hexOf(b.c)) : NaN;
        if (!(d >= opts.minDeltaE)) problems.push(`${scope}: --${a.name} and --${b.name} are ${Number.isFinite(d) ? d.toFixed(1) : "n/a"} apart (CIEDE2000), need ${opts.minDeltaE}`);
      }
    }
  }
}

/** Run the gate over stylesheet texts in cascade order (tokens.css, then overrides.css). */
export function gateCss(sources: readonly CssSource[], manifest: GateManifest, opts: ContrastGateOptions = {}): ContrastGateResult {
  return gateParsedCss(parseCss(sources), manifest, opts);
}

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
