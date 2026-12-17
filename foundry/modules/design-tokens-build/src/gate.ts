// The contrast gate over the final cascade: stylesheets in order (tokens.css, then overrides.css), one or more scopes,
// and a manifest of pairs. Each pair is measured in each scope with WCAG 2 (a translucent foreground is painted over
// its background; a translucent background over the scope's canvas, an approximation). The manifest is the source:
// a colour token declared in a scope that no pair names and no exemption explains fails the gate, so a new token
// cannot ship unmeasured. Optional rules: required tokens, a banned hue band for chart slots, a minimum CIEDE2000
// between adjacent slots, and the unlayered :focus-visible rule Tailwind v4 needs.
import { contrast, deltaE2000 } from "../../design-color-science/src/index";
import { hexOf } from "./color";
import { parseCss, type CssSource, type ParsedCss } from "./css-parse";
import { readCssColor, resolveVars, scopeTokens, type ScopedValue } from "./cascade";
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
  /** Include declarations inside @media / @supports (default false). */
  readonly conditions?: boolean;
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

/** Run the gate over parsed stylesheets. */
export function gateParsedCss(css: ParsedCss, manifest: GateManifest, opts: ContrastGateOptions = {}): ContrastGateResult {
  const problems: string[] = [];
  const pairs = expandPairs(manifest, problems);
  for (const e of manifest.exempt ?? []) if (typeof e.reason !== "string" || e.reason.trim() === "") problems.push(`manifest: the exemption of --${e.token} has no reason`);
  const named = new Set([...pairs.flatMap((p) => [p.fg, p.bg]), ...(manifest.exempt ?? []).map((e) => e.token), ...(manifest.exceptions ?? []).flatMap((e) => [e.fg, e.bg])]);
  const base = opts.scopes ?? (manifest.modes ? Object.fromEntries(Object.entries(DEFAULT_GATE_SCOPES).filter(([k]) => manifest.modes?.includes(k))) : DEFAULT_GATE_SCOPES);
  const canvas = opts.canvas ?? "canvas";
  const checks: PairCheck[] = [];
  for (const [scope, selectors] of Object.entries(base)) {
    const tokens = scopeTokens(css, selectors, { conditions: opts.conditions === true });
    if (tokens.size === 0) problems.push(`${scope}: no custom property is declared for this scope`);
    for (const r of manifest.required ?? []) if (!tokens.has(r)) problems.push(`${scope}: required token --${r} is not declared`);
    for (const p of pairs) {
      const m = measure(tokens, p.fg, p.bg, canvas);
      const ok = m.ratio >= p.min;
      checks.push(Object.freeze({ scope, ...p, ratio: m.ratio, ok }));
      if (!ok) problems.push(`${scope}: ${p.fg} on ${p.bg} is ${fmtRatio(m.ratio)}:1, needs ${p.min}:1 (${p.purpose})${m.problem ? `: ${m.problem}` : ""}`);
    }
    for (const [name] of tokens) {
      if (named.has(name) || name.startsWith("tw-")) continue;
      const r = resolveVars(tokens, name);
      if (readCssColor(r.value) === null) continue;
      if (r.via.slice(1).some((v) => named.has(v))) continue; // an alias of a gated or exempt token
      problems.push(`${scope}: colour token --${name} is in no pair and has no exemption; add a pair to the manifest (or an exemption with a reason)`);
    }
    const viz = (opts.viz ?? ["viz-1", "viz-2", "viz-3", "viz-4", "viz-5", "viz-6", "viz-7", "viz-8"]).filter((v) => tokens.has(v));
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
  if (opts.focusRing === true) {
    const ok = css.rules.some((r) => r.layer === null && r.conditions.length === 0 && r.selectors.includes(":focus-visible") && r.decls.some((d) => (d.prop === "--tw-outline-style" || d.prop === "outline-style") && d.value === "solid"));
    if (!ok) problems.push("focus ring: no unlayered :focus-visible rule sets the outline style to solid, so outline-none plus a focus-visible outline draws nothing in Tailwind v4");
  }
  return Object.freeze({ ok: problems.length === 0, problems: Object.freeze(problems), pairs: Object.freeze(checks), scopes: Object.keys(base) });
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
