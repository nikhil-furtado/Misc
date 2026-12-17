// The contract gate over one resolved mode: every PAIRS row, text on glass over the worst backdrop, and the signal
// hue gap of the chart slots. The built-in measure reads hex colours only (the reference theme is hex); pass
// `contrast` from design-color-science to measure rgb(), hsl() or oklch() values. Anything unreadable is NaN, and
// NaN fails every row: a colour the gate cannot read never passes.
import { GLASS_TEXT, PAIRS, VIZ_RULES, type PairRow } from "./pairs";
import { TOKEN_ROLES, type Mode, type ThemeTokens, type TokenRole } from "./roles";
import { GLASS } from "./scales";
import { declaredModes, resolveTheme, themeProblems } from "./theme";

type Rgba = readonly [number, number, number, number];

const HEX = /^#(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i;

/** A hex colour as 0-255 channels and 0-1 alpha, or null. */
export function parseHex(input: unknown): Rgba | null {
  if (typeof input !== "string" || !HEX.test(input)) return null;
  let h = input.slice(1);
  if (h.length <= 4) h = [...h].map((c) => c + c).join("");
  const n = (i: number): number => parseInt(h.slice(i, i + 2), 16);
  return [n(0), n(2), n(4), h.length === 8 ? n(6) / 255 : 1];
}

const lin = (c: number): number => (c <= 0.04045 * 255 ? c / 255 / 12.92 : ((c / 255 + 0.055) / 1.055) ** 2.4);
const toHex = (c: readonly number[]): string => `#${c.slice(0, 3).map((x) => Math.round(x).toString(16).padStart(2, "0")).join("")}`;

/** `fg` (alpha honoured) painted over an opaque `bg`, as #rrggbb; null if either is unreadable. */
export function compositeHex(fg: string, bg: string, alpha?: number): string | null {
  const f = parseHex(fg);
  const b = parseHex(bg);
  if (!f || !b) return null;
  const a = (alpha ?? 1) * f[3];
  if (!(a >= 0 && a <= 1)) return null;
  return toHex([0, 1, 2].map((i) => a * f[i]! + (1 - a) * b[i]!));
}

/** WCAG 2 relative luminance of an opaque hex colour; NaN when it cannot be read. */
export function luminanceHex(color: string): number {
  const c = parseHex(color);
  if (!c) return NaN;
  return 0.2126 * lin(c[0]) + 0.7152 * lin(c[1]) + 0.0722 * lin(c[2]);
}

/** WCAG 2 contrast ratio of two hex colours (a translucent fg is composited over bg first); NaN if unreadable. */
export function contrastHex(fg: string, bg: string): number {
  const b = parseHex(bg);
  if (!b || b[3] !== 1) return NaN;
  const f = compositeHex(fg, bg);
  if (f === null) return NaN;
  const [hi, lo] = [luminanceHex(f), luminanceHex(bg)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

/** A contrast measure: two colour strings in, a ratio (or NaN) out. */
export type ContrastFn = (fg: string, bg: string) => number;

export interface PairResult extends PairRow {
  readonly ratio: number;
  readonly ok: boolean;
}

/** Every pairs row measured on one resolved mode. `ok` is `ratio >= min`, so NaN is never ok. */
export function checkPairs(tokens: ThemeTokens, opts: { pairs?: readonly PairRow[]; contrast?: ContrastFn } = {}): PairResult[] {
  const measure = opts.contrast ?? contrastHex;
  return (opts.pairs ?? PAIRS).map((r) => {
    const ratio = measure(tokens[r.fg] ?? "", tokens[r.bg] ?? "");
    return Object.freeze({ ...r, ratio, ok: ratio >= r.min });
  });
}

export interface GlassResult {
  readonly fg: TokenRole;
  readonly min: number;
  readonly ratio: number;
  readonly worstBackdrop: string;
  readonly ok: boolean;
}

/**
 * Text on `.glass` (GLASS.surface at GLASS.opacity) over the worst backdrop it can cover: black, white and every
 * opaque colour of the mode. Blur is ignored, which only makes the check stricter. Hex colours only.
 */
export function checkGlass(tokens: ThemeTokens, opts: { opacity?: number } = {}): GlassResult[] {
  const opacity = opts.opacity ?? GLASS.opacity;
  const surface = tokens[GLASS.surface];
  const backdrops = ["#000000", "#ffffff", ...TOKEN_ROLES.map((r) => tokens[r]).filter((c) => parseHex(c)?.[3] === 1)];
  return GLASS_TEXT.map(({ fg, min }) => {
    let worst = { ratio: Infinity, backdrop: "" };
    for (const b of backdrops) {
      const glass = compositeHex(surface, b, opacity);
      const ratio = glass === null ? NaN : contrastHex(tokens[fg], glass);
      if (!(ratio >= worst.ratio)) worst = { ratio, backdrop: b };
    }
    return Object.freeze({ fg, min, ratio: worst.ratio, worstBackdrop: worst.backdrop, ok: worst.ratio >= min });
  });
}

/** HSL hue (degrees) and saturation (0-1) of a hex colour, or null. */
export function hueOf(color: string): { hue: number; saturation: number } | null {
  const c = parseHex(color);
  if (!c) return null;
  const [r, g, b] = [c[0] / 255, c[1] / 255, c[2] / 255];
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  if (d === 0) return { hue: 0, saturation: 0 };
  const l = (max + min) / 2;
  const h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return { hue: (h * 60 + 360) % 360, saturation: d / (1 - Math.abs(2 * l - 1)) };
}

/**
 * Chart slots that sit inside the signal's hue band (VIZ_RULES.signalHueGapDegrees), or that cannot be read. An
 * achromatic signal has no band. Returns the offending slot roles.
 */
export function vizSignalClashes(tokens: ThemeTokens): TokenRole[] {
  const signal = hueOf(tokens.signal);
  if (signal === null) return [...VIZ_RULES.slotOrder];
  if (signal.saturation < VIZ_RULES.achromaticSaturation) return [];
  return VIZ_RULES.slotOrder.filter((slot) => {
    const h = hueOf(tokens[slot]);
    if (h === null) return true;
    if (h.saturation < VIZ_RULES.achromaticSaturation) return false;
    const gap = Math.abs(h.hue - signal.hue);
    return Math.min(gap, 360 - gap) < VIZ_RULES.signalHueGapDegrees;
  });
}

export interface ModeReport {
  readonly mode: Mode;
  readonly pairs: readonly PairResult[];
  readonly glass: readonly GlassResult[];
  readonly vizSignalClashes: readonly TokenRole[];
  readonly ok: boolean;
}

export interface GateReport {
  readonly ok: boolean;
  readonly problems: readonly string[];
  readonly modes: readonly ModeReport[];
}

/**
 * The contract gate for a theme file: completeness first (an incomplete theme is not measured), then every declared
 * mode. `ok` only when nothing failed. Problems are sentences naming roles and ratios, never more than the values.
 */
export function gateTheme(theme: unknown, opts: { contrast?: ContrastFn } = {}): GateReport {
  const problems = themeProblems(theme);
  if (problems.length > 0) return Object.freeze({ ok: false, problems: Object.freeze(problems), modes: Object.freeze([]) });
  const modes = declaredModes(theme as { modes: Partial<Record<Mode, object>> }).map((mode): ModeReport => {
    const tokens = resolveTheme(theme, mode);
    const pairs = checkPairs(tokens, opts.contrast ? { contrast: opts.contrast } : {});
    const glass = checkGlass(tokens);
    const clashes = vizSignalClashes(tokens);
    for (const p of pairs) if (!p.ok) problems.push(`${mode}: ${p.fg} on ${p.bg} is ${fmt(p.ratio)}:1, needs ${p.min}:1 (${p.regression ?? p.purpose})`);
    for (const g of glass) if (!g.ok) problems.push(`${mode}: ${g.fg} on glass is ${fmt(g.ratio)}:1 over ${g.worstBackdrop}, needs ${g.min}:1`);
    for (const c of clashes) problems.push(`${mode}: ${c} sits in the signal hue band (viz-signal-hue)`);
    return Object.freeze({ mode, pairs, glass, vizSignalClashes: clashes, ok: pairs.every((p) => p.ok) && glass.every((g) => g.ok) && clashes.length === 0 });
  });
  return Object.freeze({ ok: problems.length === 0, problems: Object.freeze(problems), modes: Object.freeze(modes) });
}

/** A ratio floored to two decimals for messages (never rounded up into a pass). */
const fmt = (r: number): string => (Number.isFinite(r) ? (Math.floor(r * 100) / 100).toFixed(2) : "n/a");
