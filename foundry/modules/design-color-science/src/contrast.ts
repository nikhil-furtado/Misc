// WCAG 2.x relative luminance and contrast, the ratio as a person reads it, grades, best ink, alpha compositing and
// OKLab mixing. A colour that cannot be read gives NaN (which fails every `>=` check) or null, never a throw.
import { oklabToRgb, rgbToOklab, srgbToLinear, toHex, type Rgb } from "./oklab";
import { readColor, type ColorInput } from "./parse";

/** WCAG 2.x relative luminance (0..1) of the colour's channels; NaN when it is not a colour. Alpha is ignored. */
export function luminance(color: ColorInput): number {
  const c = readColor(color);
  if (!c) return Number.NaN;
  return 0.2126 * srgbToLinear(c.r / 255) + 0.7152 * srgbToLinear(c.g / 255) + 0.0722 * srgbToLinear(c.b / 255);
}

/** `fg` painted over an opaque `bg` (channels composited in sRGB, as browsers do). */
function over(fg: Rgb, bg: Rgb, alpha: number): Rgb {
  const a = Math.min(1, Math.max(0, alpha));
  return { r: fg.r * a + bg.r * (1 - a), g: fg.g * a + bg.g * (1 - a), b: fg.b * a + bg.b * (1 - a), a: 1 };
}

/**
 * '#RRGGBB' of `fg` painted over `bg` at `alpha` (default: fg's own alpha), e.g. what a 10% tint looks like on the page.
 * The background is treated as opaque. Null when either is not a colour or alpha is not a finite number.
 */
export function blendOver(fg: ColorInput, bg: ColorInput, alpha?: number): string | null {
  const f = readColor(fg);
  const b = readColor(bg);
  if (!f || !b || (alpha !== undefined && !Number.isFinite(alpha))) return null;
  return toHex(over(f, b, alpha ?? f.a));
}

/**
 * WCAG 2.x contrast ratio, 1..21, never rounded (4.499 fails 4.5). A translucent foreground is composited over the
 * background first. NaN when either input is not a colour, so a bad value fails every minimum instead of passing.
 */
export function contrast(fg: ColorInput, bg: ColorInput): number {
  const f = readColor(fg);
  const b = readColor(bg);
  if (!f || !b) return Number.NaN;
  const solid = f.a < 1 ? over(f, b, f.a) : f;
  const la = luminance(solid);
  const lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

/**
 * The ratio as a person reads it: FLOORED to one decimal, so 4.499 reads "4.4" and never "4.5". The label is never
 * above the ratio and less than 0.1 below it. "n/a" for a ratio that is not a finite number.
 */
export function ratioLabel(ratio: number): string {
  if (!Number.isFinite(ratio)) return "n/a";
  let t = Math.floor(ratio * 10);
  // ratio * 10 can land just under a whole number (2.3 * 10 = 22.999...): bump only when the next tenth is reached exactly
  if ((t + 1) / 10 <= ratio) t += 1;
  return (t / 10).toFixed(1);
}

export type Grade = "AAA" | "AA" | "AA-large" | "fail";

/**
 * WCAG 2.x grade of a raw ratio (never of a label). Body text: AAA at 7, AA at 4.5, "AA-large" (large text only) at 3.
 * Large text (24 px, or 18.66 px bold): AAA at 4.5, AA at 3. NaN is "fail". Show the grade with a word and a glyph,
 * never colour alone.
 */
export function grade(ratio: number, opts: { large?: boolean } = {}): Grade {
  if (!Number.isFinite(ratio)) return "fail";
  if (typeof opts === "object" && opts !== null && opts.large === true) return ratio >= 4.5 ? "AAA" : ratio >= 3 ? "AA" : "fail";
  return ratio >= 7 ? "AAA" : ratio >= 4.5 ? "AA" : ratio >= 3 ? "AA-large" : "fail";
}

/**
 * The candidate with the most contrast on `bg` (ties go to the earlier candidate), as '#RRGGBB'; by measuring, not by a
 * luminance cut-off. Unreadable candidates are skipped; null when `bg` or every candidate is unreadable.
 */
export function bestInk(bg: ColorInput, candidates: readonly ColorInput[] = ["#000000", "#FFFFFF"]): string | null {
  let best: { hex: string; ratio: number } | null = null;
  for (const c of Array.isArray(candidates) ? (candidates as readonly unknown[]) : []) {
    const rgb = readColor(c);
    if (!rgb) continue;
    const ratio = contrast(toHex(rgb), bg);
    if (!Number.isFinite(ratio)) return null;
    if (best === null || ratio > best.ratio) best = { hex: toHex(rgb), ratio };
  }
  return best?.hex ?? null;
}

/** Mix two colours in OKLab: t = 0 gives a, 1 gives b (t is clamped to 0..1). Null when either is not a colour. */
export function mixHex(a: ColorInput, b: ColorInput, t: number): string | null {
  const x = readColor(a);
  const y = readColor(b);
  if (!x || !y) return null;
  const k = Number.isFinite(t) ? Math.min(1, Math.max(0, t)) : 0;
  const p = rgbToOklab(x);
  const q = rgbToOklab(y);
  return toHex(oklabToRgb({ l: p.l + (q.l - p.l) * k, a: p.a + (q.a - p.a) * k, b: p.b + (q.b - p.b) * k }));
}
