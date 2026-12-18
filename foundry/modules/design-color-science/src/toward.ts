// Moving one colour until it reads on several backgrounds: a scan of its OKLCH lightness line (or its sRGB mix toward
// black and white) on BOTH sides, then a bisection back toward the start. Deterministic: no clock, no randomness.
import { luminance } from "./contrast";
import { clamp01, oklchToHex, toHex } from "./oklab";
import { hexOf, hexToOklch, readColor, type ColorInput } from "./parse";

/** A way to move a colour: `at(0)` is the start, `at(n)` the far end, one scan step per unit. */
interface Path {
  at: (step: number) => string;
  n: number;
}

/** One background and the ratio a colour needs on it (its luminance is measured once). */
export interface Target {
  bg: string;
  min: number;
  lum: number;
}

export const target = (bg: string, min: number): Target => ({ bg, min, lum: luminance(bg) });

/** How far the colour is from passing: the lowest of contrast / minimum over the targets (>= 1 passes). */
export const score = (c: string, targets: readonly Target[]): number => {
  const y = luminance(c);
  return Math.min(...targets.map((x) => (Math.max(y, x.lum) + 0.05) / (Math.min(y, x.lum) + 0.05) / x.min));
};

/** Scan step: 0.0025 OKLCH lightness (or 1/400 of a mix), fine enough for the narrow band two-sided rules leave. */
const STEP = 0.0025;

/**
 * The passing point nearest the start over one or two paths, scanned in equal steps (both paths in step, the first
 * path first at equal distance), so a band of passing colours on either side of the start is found even when the
 * backgrounds pull in opposite directions; the first passing step is bisected back toward the start. When nothing
 * passes: the scanned colour (start included) with the best score, the closest to passing.
 */
function nearestPass(paths: readonly Path[], targets: readonly Target[]): string {
  let best: { hex: string; v: number } | null = null;
  const longest = Math.max(0, ...paths.map((p) => p.n));
  for (let i = 0; i <= longest; i++)
    for (const p of paths) {
      if (i > p.n) continue;
      const hex = p.at(i);
      const v = score(hex, targets);
      if (!(v >= 1)) {
        if (best === null || v > best.v) best = { hex, v };
        continue;
      }
      if (i === 0) return hex;
      let lo = i - 1;
      let hi = i;
      for (let k = 0; k < 16; k++) {
        const mid = (lo + hi) / 2;
        if (score(p.at(mid), targets) >= 1) hi = mid;
        else lo = mid;
      }
      return p.at(hi);
    }
  return best?.hex ?? paths[0]?.at(0) ?? "#000000";
}

/**
 * The search behind `toward`, with a minimum per background (the solver's rules can ask 4.5:1 on the surfaces and 3:1
 * on the inverse band of the same role). `dirs` lists the sides to search, the preferred one first.
 */
export function solveTargets(start: string, targets: readonly Target[], dirs: readonly (-1 | 1)[], preserveHue: boolean): string {
  if (!targets.length || score(start, targets) >= 1) return start;
  let paths: Path[];
  if (!preserveHue) {
    const s = readColor(start) ?? { r: 0, g: 0, b: 0 };
    const n = Math.round(1 / STEP);
    paths = dirs.map((d) => {
      const e = d < 0 ? 0 : 255;
      const at = (i: number): string => {
        const t = i / n;
        return toHex({ r: s.r + (e - s.r) * t, g: s.g + (e - s.g) * t, b: s.b + (e - s.b) * t });
      };
      return { at, n };
    });
  } else {
    const c = hexToOklch(start) ?? { l: 0.5, c: 0, h: 0 };
    paths = dirs.map((d) => ({
      at: (i: number) => oklchToHex(clamp01(c.l + d * i * STEP), c.c, c.h),
      n: Math.ceil((d < 0 ? c.l : 1 - c.l) / STEP - 1e-9),
    }));
  }
  return nearestPass(paths, targets);
}

/** The side whose extreme (black -1, white 1) scores better on the targets; black on a tie. */
export const preferredSide = (targets: readonly Target[]): -1 | 1 =>
  score("#000000", targets) >= score("#FFFFFF", targets) ? -1 : 1;

const asList = (x: unknown): readonly unknown[] => (Array.isArray(x) ? x : []);

/**
 * `color` moved the least it takes to reach `minRatio` against the WORST of `backgrounds`, as '#RRGGBB'. With
 * `preserveHue` (default) it walks OKLCH lightness keeping hue and chroma (chroma gamut-mapped); with
 * `preserveHue: false` it mixes toward black or white in sRGB. BOTH sides are searched (the extreme that contrasts more
 * first at equal distance), so a target between backgrounds of opposite polarity (a ring on a light page AND on a dark
 * fill) is found whenever a colour on that lightness (or mix) line meets it, to a band of 0.0025 lightness;
 * `direction` restricts the search to one side. Unchanged when it already passes; when nothing on the line reaches
 * the target, the colour on it with the highest worst-case contrast (the caller checks). Unreadable backgrounds are
 * ignored; never throws.
 */
export function toward(
  color: ColorInput,
  backgrounds: readonly ColorInput[],
  minRatio: number,
  opts: { preserveHue?: boolean; direction?: -1 | 1 } = {},
): string {
  const o = typeof opts === "object" && opts !== null ? opts : {};
  const min = Number.isFinite(minRatio) ? Math.min(21, Math.max(1, minRatio)) : 21;
  const targets = asList(backgrounds)
    .map((b) => hexOf(b))
    .filter((h): h is string => h !== null)
    .map((bg) => target(bg, min));
  const fixed = o.direction === -1 || o.direction === 1 ? o.direction : null;
  const prefer = fixed ?? preferredSide(targets);
  const start = hexOf(color);
  if (start === null) return prefer < 0 ? "#000000" : "#FFFFFF";
  return solveTargets(start, targets, fixed ? [fixed] : [prefer, prefer === -1 ? 1 : -1], o.preserveHue !== false);
}
