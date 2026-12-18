// The contract gate over one resolved mode: every PAIRS row, text on glass over the worst backdrop, and the signal
// hue gap of the chart slots. Every check reads colours through one ColorReader. The built-in reader is hex only (the
// reference theme is hex); inject `read` (for example the parser of design-color-science) to gate rgb(), hsl() or
// oklch() values. Anything unreadable is NaN, and NaN fails every row: a colour the gate cannot read never passes.
import { GLASS_TEXT, PAIRS, VIZ_RULES, type PairRow } from "./pairs";
import { TOKEN_ROLES, type Mode, type ThemeTokens, type TokenRole } from "./roles";
import { GLASS } from "./scales";
import { declaredModes, resolveTheme, themeProblems } from "./theme";

/** sRGB channels 0-255 (already gamut-mapped) and alpha 0-1. */
export type Rgba = readonly [number, number, number, number];

/** Reads one colour value as sRGB, or null when it cannot. The gate refuses out-of-range output (fail closed). */
export type ColorReader = (value: string) => Rgba | null;

const HEX = /^#(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i;

/** A hex colour as 0-255 channels and 0-1 alpha, or null. The built-in ColorReader. */
export function parseHex(input: unknown): Rgba | null {
  if (typeof input !== "string" || !HEX.test(input)) return null;
  let h = input.slice(1);
  if (h.length <= 4) h = [...h].map((c) => c + c).join("");
  const n = (i: number): number => parseInt(h.slice(i, i + 2), 16);
  return [n(0), n(2), n(4), h.length === 8 ? n(6) / 255 : 1];
}

/** Run a reader and keep only well-formed output: four finite numbers, channels 0-255, alpha 0-1. */
function readWith(read: ColorReader, value: unknown): Rgba | null {
  if (typeof value !== "string") return null;
  const c = read(value);
  if (!Array.isArray(c) || c.length !== 4 || !c.every((x) => typeof x === "number" && Number.isFinite(x))) return null;
  if (c.slice(0, 3).some((x) => x < 0 || x > 255) || c[3] < 0 || c[3] > 1) return null;
  return c;
}

const lin = (c: number): number => (c <= 0.04045 * 255 ? c / 255 / 12.92 : ((c / 255 + 0.055) / 1.055) ** 2.4);
const toHex = (c: readonly number[]): string => `#${c.slice(0, 3).map((x) => Math.round(x).toString(16).padStart(2, "0")).join("")}`;
const over = (f: Rgba, b: Rgba, alpha = 1): Rgba | null => {
  const a = alpha * f[3];
  if (!(a >= 0 && a <= 1) || b[3] !== 1) return null;
  const mix = (i: 0 | 1 | 2): number => a * f[i] + (1 - a) * b[i];
  return [mix(0), mix(1), mix(2), 1];
};
const lum = (c: Rgba): number => 0.2126 * lin(c[0]) + 0.7152 * lin(c[1]) + 0.0722 * lin(c[2]);
const ratioOf = (f: Rgba, b: Rgba): number => {
  const fg = over(f, b);
  if (fg === null) return NaN;
  const [hi, lo] = [lum(fg), lum(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
};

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
  return c ? lum(c) : NaN;
}

/** A contrast measure: two colour strings in, a ratio (or NaN) out. */
export type ContrastFn = (fg: string, bg: string) => number;

/** The WCAG 2 measure over a ColorReader (a translucent fg is composited over bg first); NaN if unreadable. */
export function contrastWith(read: ColorReader): ContrastFn {
  return (fg, bg) => {
    const f = readWith(read, fg);
    const b = readWith(read, bg);
    return f && b ? ratioOf(f, b) : NaN;
  };
}

/** WCAG 2 contrast ratio of two hex colours (a translucent fg is composited over bg first); NaN if unreadable. */
export const contrastHex: ContrastFn = contrastWith(parseHex);

export interface PairResult extends PairRow {
  readonly ratio: number;
  readonly ok: boolean;
}

/** Every pairs row measured on one resolved mode. `ok` is `ratio >= min`, so NaN is never ok. */
export function checkPairs(tokens: ThemeTokens, opts: { pairs?: readonly PairRow[]; contrast?: ContrastFn; read?: ColorReader } = {}): PairResult[] {
  const measure = opts.contrast ?? contrastWith(opts.read ?? parseHex);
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
 * opaque colour of the mode. Blur is ignored, which only makes the check stricter.
 */
export function checkGlass(tokens: ThemeTokens, opts: { opacity?: number; read?: ColorReader } = {}): GlassResult[] {
  const opacity = opts.opacity ?? GLASS.opacity;
  const read = opts.read ?? parseHex;
  const surface = readWith(read, tokens[GLASS.surface]);
  const backdrops: [string, Rgba][] = [["#000000", [0, 0, 0, 1]], ["#ffffff", [255, 255, 255, 1]]];
  for (const r of TOKEN_ROLES) {
    const c = readWith(read, tokens[r]);
    if (c?.[3] === 1) backdrops.push([tokens[r], c]);
  }
  return GLASS_TEXT.map(({ fg, min }) => {
    const text = readWith(read, tokens[fg]);
    let worst = { ratio: Infinity, backdrop: "" };
    for (const [name, b] of backdrops) {
      const glass = surface ? over(surface, b, opacity) : null;
      const ratio = glass && text ? ratioOf(text, glass) : NaN;
      if (!(ratio >= worst.ratio)) worst = { ratio, backdrop: name };
    }
    return Object.freeze({ fg, min, ratio: worst.ratio, worstBackdrop: worst.backdrop, ok: worst.ratio >= min });
  });
}

/** HSL hue (degrees) and saturation (0-1) of a colour read by `read` (hex by default), or null. */
export function hueOf(color: string, read: ColorReader = parseHex): { hue: number; saturation: number } | null {
  const c = readWith(read, color);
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
export function vizSignalClashes(tokens: ThemeTokens, opts: { read?: ColorReader } = {}): TokenRole[] {
  const read = opts.read ?? parseHex;
  const signal = hueOf(tokens.signal, read);
  if (signal === null) return [...VIZ_RULES.slotOrder];
  if (signal.saturation < VIZ_RULES.achromaticSaturation) return [];
  return VIZ_RULES.slotOrder.filter((slot) => {
    const h = hueOf(tokens[slot], read);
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

/** Roles the glass and chart checks read through the ColorReader (pairs may use an injected `contrast` instead). */
const READ_ROLES: readonly TokenRole[] = Object.freeze(["signal", ...VIZ_RULES.slotOrder, GLASS.surface, ...GLASS_TEXT.map((g) => g.fg)]);

export interface GateOptions {
  /** Pairs measure. Defaults to the WCAG 2 measure over `read`. */
  readonly contrast?: ContrastFn;
  /** Colour reader for every check (pairs too, unless `contrast` is given). Defaults to hex only. */
  readonly read?: ColorReader;
}

/**
 * The contract gate for a theme file: completeness first (an incomplete theme is not measured), then every declared
 * mode. `ok` only when nothing failed. Problems are sentences naming roles and ratios, never more than the values.
 * Without `read`, signal, viz-1..8, surface-1, ink-1 and ink-2 must be hex: anything else fails with a sentence that
 * says so, whatever `contrast` is injected.
 */
export function gateTheme(theme: unknown, opts: GateOptions = {}): GateReport {
  const problems = themeProblems(theme);
  if (problems.length > 0) return Object.freeze({ ok: false, problems: Object.freeze(problems), modes: Object.freeze([]) });
  const read = opts.read ?? parseHex;
  const measure = opts.contrast ?? contrastWith(read);
  const modes = declaredModes(theme as { modes: Partial<Record<Mode, object>> }).map((mode): ModeReport => {
    const tokens = resolveTheme(theme, mode);
    const pairs = checkPairs(tokens, { contrast: measure });
    const glass = checkGlass(tokens, { read });
    const clashes = vizSignalClashes(tokens, { read });
    for (const p of pairs) if (!p.ok) problems.push(`${mode}: ${p.fg} on ${p.bg} is ${fmt(p.ratio)}:1, needs ${p.min}:1 (${p.regression ?? p.purpose})`);
    const unreadable = READ_ROLES.filter((r) => readWith(read, tokens[r]) === null);
    if (unreadable.length > 0) {
      problems.push(`${mode}: ${unreadable.join(", ")} cannot be read for the glass and chart checks; ${opts.read ? "the injected reader refused them" : "they must be hex unless a colour reader is passed (read)"}`);
    } else {
      for (const g of glass) if (!g.ok) problems.push(`${mode}: ${g.fg} on glass is ${fmt(g.ratio)}:1 over ${g.worstBackdrop}, needs ${g.min}:1`);
      for (const c of clashes) problems.push(`${mode}: ${c} sits in the signal hue band (viz-signal-hue)`);
    }
    return Object.freeze({ mode, pairs, glass, vizSignalClashes: clashes, ok: unreadable.length === 0 && pairs.every((p) => p.ok) && glass.every((g) => g.ok) && clashes.length === 0 });
  });
  return Object.freeze({ ok: problems.length === 0, problems: Object.freeze(problems), modes: Object.freeze(modes) });
}

/** A ratio floored to two decimals for messages (never rounded up into a pass). */
const fmt = (r: number): string => (Number.isFinite(r) ? (Math.floor(r * 100) / 100).toFixed(2) : "n/a");
