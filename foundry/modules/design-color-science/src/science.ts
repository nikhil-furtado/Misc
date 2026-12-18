// Perceptual tools: 11-step ramps, harmonies, CIEDE2000, colour-vision-deficiency simulation and confusable pairs.
import { linearToSrgb, oklchToHex, srgbToLinear, toHex } from "./oklab";
import { hexToOklch, readColor, type ColorInput } from "./parse";

// ───────────────────────────── ramp ─────────────────────────────

export const RAMP_STEPS = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950] as const;

/** OKLCH lightness of each step: 950 on 50 is about 17:1, 700 on 50 at least 5.9:1. */
const RAMP_L = [0.975, 0.945, 0.89, 0.82, 0.74, 0.65, 0.56, 0.46, 0.37, 0.28, 0.2] as const;

/**
 * Eleven steps of one hue, 50 lightest to 950 darkest. The colour itself takes the step nearest its lightness (its own
 * hex, unchanged); the others share its hue with a chroma envelope that fades at both ends (gamut-mapped). A step's
 * contrast is a property to measure, never to assume. Null when the input is not a colour.
 */
export function ramp(color: ColorInput): Record<(typeof RAMP_STEPS)[number], string> | null {
  const rgb = readColor(color);
  const lch = hexToOklch(color);
  if (!rgb || !lch) return null;
  let at = 0;
  RAMP_L.forEach((l, i) => {
    if (Math.abs(l - lch.l) < Math.abs((RAMP_L[at] ?? 0) - lch.l)) at = i;
  });
  const out = {} as Record<(typeof RAMP_STEPS)[number], string>;
  RAMP_STEPS.forEach((step, i) => {
    const l = RAMP_L[i] ?? 0.5;
    const k = Math.sin(Math.PI * Math.min(1, Math.max(0.12, l))) ** 0.8;
    out[step] = i === at ? toHex(rgb) : oklchToHex(l, lch.c * (0.35 + 0.65 * k), lch.h);
  });
  return out;
}

// ───────────────────────────── harmony ─────────────────────────────

export type Harmony = "complementary" | "analogous" | "triadic" | "split" | "tetradic" | "monochrome";

const HARMONY_TURNS: Readonly<Record<Exclude<Harmony, "monochrome">, readonly number[]>> = {
  complementary: [180],
  analogous: [-30, 30],
  triadic: [120, 240],
  split: [150, 210],
  tetradic: [90, 180, 270],
};

/** Colours that go with `color`: hue turns at the same lightness and chroma (monochrome: four lightness steps). */
export function harmony(color: ColorInput, kind: Harmony): string[] | null {
  const lch = hexToOklch(color);
  if (!lch) return null;
  if (kind === "monochrome")
    return [0.25, 0.45, 0.65, 0.85].map((L) => oklchToHex(L, lch.c * (0.6 + 0.4 * (1 - Math.abs(L - 0.55))), lch.h));
  // own keys only: "constructor" or "__proto__" is not a harmony
  const turns = Object.hasOwn(HARMONY_TURNS, kind) ? HARMONY_TURNS[kind] : undefined;
  return turns ? turns.map((d) => oklchToHex(lch.l, lch.c, (lch.h + d + 360) % 360)) : null;
}

// ───────────────────────────── CIEDE2000 ─────────────────────────────

/** CIELAB (D65, 2 degree observer): L 0..100. */
export interface Lab {
  L: number;
  a: number;
  b: number;
}

const D65 = { x: 0.95047, y: 1, z: 1.08883 } as const;
const EPSILON = 216 / 24389;
const KAPPA = 24389 / 27;
const compand = (t: number): number => (t > EPSILON ? Math.cbrt(t) : (KAPPA * t + 16) / 116);

function toLab(c: { r: number; g: number; b: number }): Lab {
  const r = srgbToLinear(c.r / 255);
  const g = srgbToLinear(c.g / 255);
  const b = srgbToLinear(c.b / 255);
  const fx = compand((0.4124564 * r + 0.3575761 * g + 0.1804375 * b) / D65.x);
  const fy = compand((0.2126729 * r + 0.7151522 * g + 0.072175 * b) / D65.y);
  const fz = compand((0.0193339 * r + 0.119192 * g + 0.9503041 * b) / D65.z);
  return { L: 116 * fy - 16, a: 500 * (fx - fy), b: 200 * (fy - fz) };
}

const isLab = (x: unknown): x is Lab =>
  typeof x === "object" && x !== null && ["L", "a", "b"].every((k) => Number.isFinite((x as Record<string, unknown>)[k]));

const RAD = Math.PI / 180;
const wrap = (d: number): number => ((d % 360) + 360) % 360;

function ciede2000(p: Lab, q: Lab, kL: number, kC: number, kH: number): number {
  const C1 = Math.hypot(p.a, p.b);
  const C2 = Math.hypot(q.a, q.b);
  const cBar7 = ((C1 + C2) / 2) ** 7;
  // G uses the mean of the ORIGINAL chromas, not the primed ones
  const G = 0.5 * (1 - Math.sqrt(cBar7 / (cBar7 + 25 ** 7)));
  const a1 = (1 + G) * p.a;
  const a2 = (1 + G) * q.a;
  const C1p = Math.hypot(a1, p.b);
  const C2p = Math.hypot(a2, q.b);
  const h1 = C1p === 0 ? 0 : wrap(Math.atan2(p.b, a1) / RAD);
  const h2 = C2p === 0 ? 0 : wrap(Math.atan2(q.b, a2) / RAD);
  const prod = C1p * C2p;
  let dh = 0;
  if (prod !== 0) dh = h2 - h1 > 180 ? h2 - h1 - 360 : h2 - h1 < -180 ? h2 - h1 + 360 : h2 - h1;
  const dH = 2 * Math.sqrt(prod) * Math.sin((dh / 2) * RAD);
  // the mean hue wraps at 360, and is the SUM when either chroma is zero
  let hBar = h1 + h2;
  if (prod !== 0) hBar = Math.abs(h1 - h2) <= 180 ? hBar / 2 : hBar < 360 ? (hBar + 360) / 2 : (hBar - 360) / 2;
  const T =
    1 - 0.17 * Math.cos((hBar - 30) * RAD) + 0.24 * Math.cos(2 * hBar * RAD) +
    0.32 * Math.cos((3 * hBar + 6) * RAD) - 0.2 * Math.cos((4 * hBar - 63) * RAD);
  const cBarP7 = ((C1p + C2p) / 2) ** 7;
  const RT = -Math.sin(2 * 30 * Math.exp(-(((hBar - 275) / 25) ** 2)) * RAD) * 2 * Math.sqrt(cBarP7 / (cBarP7 + 25 ** 7));
  const lOff = ((p.L + q.L) / 2 - 50) ** 2;
  const tL = (q.L - p.L) / (kL * (1 + (0.015 * lOff) / Math.sqrt(20 + lOff)));
  const tC = (C2p - C1p) / (kC * (1 + 0.045 * ((C1p + C2p) / 2)));
  const tH = dH / (kH * (1 + 0.015 * ((C1p + C2p) / 2) * T));
  return Math.sqrt(tL * tL + tC * tC + tH * tH + RT * tC * tH);
}

/**
 * CIEDE2000 colour difference (Sharma, Wu and Dalal 2005) between two colours or two CIELAB values. About 1 is the
 * smallest difference most people notice. Weights default to the reference conditions (1, 1, 1). NaN when an input is
 * neither a colour nor a Lab value.
 */
export function deltaE2000(a: ColorInput | Lab, b: ColorInput | Lab, w: { kL?: number; kC?: number; kH?: number } = {}): number {
  const lab = (x: ColorInput | Lab): Lab | null => {
    if (isLab(x)) return x;
    const c = readColor(x);
    return c ? toLab(c) : null;
  };
  const p = lab(a);
  const q = lab(b);
  if (!p || !q) return Number.NaN;
  const k = typeof w === "object" && w !== null ? w : {};
  return ciede2000(p, q, k.kL ?? 1, k.kC ?? 1, k.kH ?? 1);
}

// ───────────────────────────── colour-vision deficiency ─────────────────────────────

export type Vision = "normal" | "protan" | "deutan" | "tritan";

/** Machado, Oliveira and Fernandes (2009) at severity 1.0 (dichromacy), applied to linear sRGB. */
const MACHADO: Readonly<Record<Exclude<Vision, "normal">, readonly number[]>> = {
  protan: [0.152286, 1.052583, -0.204868, 0.114503, 0.786281, 0.099216, -0.003882, -0.048116, 1.051998],
  deutan: [0.367322, 0.860646, -0.227968, 0.280085, 0.672501, 0.047413, -0.01182, 0.04294, 0.968881],
  tritan: [1.255528, -0.076749, -0.178779, -0.078411, 0.930809, 0.147602, 0.004733, 0.691367, 0.3039],
};

const isVision = (v: unknown): v is Vision => v === "normal" || (typeof v === "string" && Object.hasOwn(MACHADO, v));

/**
 * The colour as someone with this deficiency sees it, '#RRGGBB'. Severity 0..1 (default 1) blends the identity with
 * the published severity-1 matrix linearly: exact at 0 and 1, an approximation between. Null when not a colour or
 * not one of the four visions.
 */
export function simulateCvd(color: ColorInput, vision: Vision, severity = 1): string | null {
  const c = readColor(color);
  if (!c || !isVision(vision)) return null;
  if (vision === "normal") return toHex(c);
  const m = MACHADO[vision];
  const s = Number.isFinite(severity) ? Math.min(1, Math.max(0, severity)) : 1;
  const lin = [srgbToLinear(c.r / 255), srgbToLinear(c.g / 255), srgbToLinear(c.b / 255)];
  const row = (i: number): number => {
    let sum = 0;
    for (let j = 0; j < 3; j++) sum += ((1 - s) * (i === j ? 1 : 0) + s * (m[i * 3 + j] ?? 0)) * (lin[j] ?? 0);
    return linearToSrgb(sum) * 255;
  };
  return toHex({ r: row(0), g: row(1), b: row(2) });
}

export interface ConfusablePair {
  a: string;
  b: string;
  vision: Vision;
  deltaE: number;
}

/**
 * Pairs of a palette that fall under `minDeltaE` (CIEDE2000) for any of `visions` (default: normal sight and the three
 * dichromacies), closest first. Unreadable entries are skipped. Use it on chart slots and status colours. Null (never
 * "nothing is confusable") when `minDeltaE` is not a finite positive number, a vision is unknown or the palette is
 * not a list: a QA check with a bad threshold fails closed.
 */
export function confusablePairs(
  palette: readonly ColorInput[],
  opts: { minDeltaE: number; visions?: readonly Vision[] },
): ConfusablePair[] | null {
  const o: { minDeltaE?: unknown; visions?: unknown } = typeof opts === "object" && opts !== null ? opts : {};
  const min = o.minDeltaE;
  if (typeof min !== "number" || !Number.isFinite(min) || min <= 0 || !Array.isArray(palette)) return null;
  const visions: readonly unknown[] = o.visions === undefined ? ["normal", "protan", "deutan", "tritan"] : Array.isArray(o.visions) ? o.visions : [null];
  if (!visions.every(isVision)) return null;
  const hexes = (palette as readonly unknown[]).map((c) => readColor(c)).filter((c) => c !== null).map((c) => toHex(c));
  const out: ConfusablePair[] = [];
  for (const vision of visions) {
    const sim = hexes.map((h) => simulateCvd(h, vision) ?? h);
    for (let i = 0; i < hexes.length; i++)
      for (let j = i + 1; j < hexes.length; j++) {
        const d = deltaE2000(sim[i] ?? "", sim[j] ?? "");
        if (d < min) out.push({ a: hexes[i] ?? "", b: hexes[j] ?? "", vision, deltaE: d });
      }
  }
  return out.sort((x, y) => x.deltaE - y.deltaE || (x.a < y.a ? -1 : x.a > y.a ? 1 : 0));
}
