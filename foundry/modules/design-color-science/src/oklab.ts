// sRGB <-> linear sRGB <-> OKLab <-> OKLCH, and gamut mapping by chroma reduction.
// Pure arithmetic with the published OKLab matrices; no dependencies, no I/O.

/** An sRGB colour: channels 0..255, alpha 0..1 (1 = opaque). */
export interface Rgb {
  r: number;
  g: number;
  b: number;
  a: number;
}

/** OKLCH: lightness 0..1, chroma 0..about 0.37, hue in degrees 0..360 (0 for a grey). */
export interface Oklch {
  l: number;
  c: number;
  h: number;
}

/** OKLab, the cartesian form of OKLCH. */
export interface Oklab {
  l: number;
  a: number;
  b: number;
}

export const clamp01 = (n: number): number => Math.min(1, Math.max(0, n));

/** Finite number or the fallback: NaN and infinities never reach the arithmetic. */
export const finite = (n: number, fallback = 0): number => (Number.isFinite(n) ? n : fallback);

/** IEC 61966-2-1 inverse transfer of one channel in 0..1. */
export function srgbToLinear(c: number): number {
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

/** IEC 61966-2-1 forward transfer, clamped to 0..1. */
export function linearToSrgb(c: number): number {
  const x = clamp01(c);
  return x <= 0.0031308 ? 12.92 * x : 1.055 * Math.pow(x, 1 / 2.4) - 0.055;
}

/** '#RRGGBB' (upper case) from channels; rounds, clamps and maps non-finite channels to 0. */
export function toHex(rgb: { r: number; g: number; b: number }): string {
  const h = (n: number): string => Math.round(Math.min(255, Math.max(0, finite(n)))).toString(16).padStart(2, "0");
  return `#${h(rgb.r)}${h(rgb.g)}${h(rgb.b)}`.toUpperCase();
}

export function rgbToOklab(c: { r: number; g: number; b: number }): Oklab {
  const r = srgbToLinear(c.r / 255);
  const g = srgbToLinear(c.g / 255);
  const b = srgbToLinear(c.b / 255);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return {
    l: 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    a: 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    b: 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  };
}

/** Linear sRGB from OKLab, unclamped (a channel may leave 0..1 when the colour is out of gamut). */
function oklabToLinear(c: Oklab): [number, number, number] {
  const l_ = c.l + 0.3963377774 * c.a + 0.2158037573 * c.b;
  const m_ = c.l - 0.1055613458 * c.a - 0.0638541728 * c.b;
  const s_ = c.l - 0.0894841775 * c.a - 1.291485548 * c.b;
  const l = l_ * l_ * l_;
  const m = m_ * m_ * m_;
  const s = s_ * s_ * s_;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
}

export function oklabToRgb(c: Oklab): Rgb {
  const [r, g, b] = oklabToLinear(c);
  return { r: linearToSrgb(r) * 255, g: linearToSrgb(g) * 255, b: linearToSrgb(b) * 255, a: 1 };
}

export function oklabToOklch(c: Oklab): Oklch {
  const C = Math.hypot(c.a, c.b);
  let h = (Math.atan2(c.b, c.a) * 180) / Math.PI;
  if (h < 0) h += 360;
  return { l: c.l, c: C, h: C < 1e-4 ? 0 : h };
}

export function oklchToOklab(c: Oklch): Oklab {
  const rad = (c.h * Math.PI) / 180;
  return { l: c.l, a: c.c * Math.cos(rad), b: c.c * Math.sin(rad) };
}

const IN_GAMUT_EPS = 1e-4;

function inGamut(lab: Oklab): boolean {
  return oklabToLinear(lab).every((v) => v >= -IN_GAMUT_EPS && v <= 1 + IN_GAMUT_EPS);
}

/**
 * The sRGB colour of an OKLCH value. Chroma sRGB cannot show at this lightness and hue is reduced (bisection, hue and
 * lightness kept) rather than clipped per channel, so a requested colour never turns into another hue at the gamut
 * edge. Lightness is clamped to 0..1, a negative chroma counts as 0, non-finite inputs count as 0.
 */
export function oklchToRgb(l: number, c: number, h: number): Rgb {
  const L = clamp01(finite(l));
  const H = finite(h);
  let lo = 0;
  let hi = Math.max(0, finite(c));
  let lab = oklchToOklab({ l: L, c: hi, h: H });
  if (!inGamut(lab)) {
    for (let i = 0; i < 24; i++) {
      const mid = (lo + hi) / 2;
      if (inGamut(oklchToOklab({ l: L, c: mid, h: H }))) lo = mid;
      else hi = mid;
    }
    lab = oklchToOklab({ l: L, c: lo, h: H });
  }
  return oklabToRgb(lab);
}

/** '#RRGGBB' of an OKLCH value, gamut-mapped by chroma reduction (see `oklchToRgb`). */
export function oklchToHex(l: number, c: number, h: number): string {
  return toHex(oklchToRgb(l, c, h));
}
