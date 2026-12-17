// Colour plumbing between the two design modules and the emitters. design-color-science reads any CSS colour as an
// object `{ r, g, b, a }` (or null); the contract gate takes a ColorReader that returns the tuple `[r, g, b, a]`.
// `colorReader` is the one explicit adapter between the two shapes. Everything an emitter needs (opaque hex for
// email and PDF, shadcn HSL triplets, Dart ARGB, DTCG colour objects) is derived from that one reading.
import type { ColorReader } from "../../design-tokens-contract/src/index";
import { blendOver, hexToOklch, parseColor, type Rgb } from "../../design-color-science/src/index";
import { TokenBuildError, short } from "./model";

/** design-color-science's `parseColor` ({ r, g, b, a } | null) as the contract's ColorReader ([r, g, b, a] | null). */
export const colorReader: ColorReader = (value) => {
  const c = parseColor(value);
  return c === null ? null : [c.r, c.g, c.b, c.a];
};

/** Read a colour or throw a TokenBuildError naming the path. */
export function readOrThrow(value: string, path: string): Rgb {
  const c = parseColor(value);
  if (c === null) throw new TokenBuildError("bad-value", path, `${path} cannot be read as a colour (${short(value)})`);
  return c;
}

const byte = (n: number): string => Math.round(Math.min(255, Math.max(0, n))).toString(16).padStart(2, "0");

/** #rrggbb, or #rrggbbaa when translucent (lower case). */
export function hexOf(c: Rgb): string {
  const base = `#${byte(c.r)}${byte(c.g)}${byte(c.b)}`;
  return c.a < 1 ? `${base}${byte(c.a * 255)}` : base;
}

/**
 * An opaque #rrggbb for targets that cannot show alpha (email clients, PDF, the PWA manifest): a translucent value is
 * painted over `under` (the mode's canvas) first.
 */
export function opaqueHex(value: string, under: string, path: string): string {
  const c = readOrThrow(value, path);
  if (c.a >= 1) return hexOf(c);
  const mixed = blendOver(value, under);
  if (mixed === null) throw new TokenBuildError("bad-value", path, `${path} cannot be composited over its canvas`);
  return mixed.toLowerCase();
}

const round1 = (n: number): number => Math.round(n * 10) / 10;

/** The shadcn HSL triplet `H S% L%` (one decimal) of an opaque colour. */
export function hslTriplet(hex: string, path: string): string {
  const c = readOrThrow(hex, path);
  const [r, g, b] = [c.r / 255, c.g / 255, c.b / 255];
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const d = max - min;
  let h = 0;
  let s = 0;
  if (d > 0) {
    s = d / (1 - Math.abs(2 * l - 1));
    h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
    h = (h * 60 + 360) % 360;
  }
  return `${round1(h)} ${round1(s * 100)}% ${round1(l * 100)}%`;
}

/** Flutter's `Color(0xAARRGGBB)` literal. */
export function dartColor(value: string, path: string): string {
  const c = readOrThrow(value, path);
  return `Color(0x${(byte(c.a * 255) + byte(c.r) + byte(c.g) + byte(c.b)).toUpperCase()})`;
}

/** A DTCG 2025.10 colour value. */
export interface DtcgColor {
  readonly colorSpace: "srgb" | "oklch";
  readonly components: readonly [number, number, number];
  readonly alpha?: number;
  readonly hex?: string;
}

const r4 = (n: number): number => Math.round(n * 10000) / 10000;
const OKLCH = /^oklch\(/i;
/** A plain `oklch(L C H [/ a])` literal: its own components are kept (no trip through 8-bit sRGB). */
const OKLCH_LITERAL = /^oklch\(\s*([0-9]*\.?[0-9]+)(%?)\s+([0-9]*\.?[0-9]+)\s+([0-9]*\.?[0-9]+)(?:deg)?\s*(?:\/\s*[0-9]*\.?[0-9]+%?\s*)?\)$/i;

/** The DTCG colour object of a CSS colour: oklch stays oklch, everything else is sRGB with a hex twin. */
export function toDtcgColor(value: string, path: string): DtcgColor {
  const c = readOrThrow(value, path);
  const alpha = c.a < 1 ? { alpha: r4(c.a) } : {};
  if (OKLCH.test(value.trim())) {
    const lit = OKLCH_LITERAL.exec(value.trim());
    if (lit) return { colorSpace: "oklch", components: [r4(Number(lit[1]) / (lit[2] === "%" ? 100 : 1)), r4(Number(lit[3])), r4(Number(lit[4]))], ...alpha, hex: hexOf({ ...c, a: 1 }) };
    const o = hexToOklch(value);
    if (o === null) throw new TokenBuildError("bad-value", path, `${path} cannot be read as oklch`);
    return { colorSpace: "oklch", components: [r4(o.l), r4(o.c), r4(o.h)], ...alpha, hex: hexOf({ ...c, a: 1 }) };
  }
  return { colorSpace: "srgb", components: [r4(c.r / 255), r4(c.g / 255), r4(c.b / 255)], ...alpha, hex: hexOf({ ...c, a: 1 }) };
}

const fmt = (n: number): string => String(r4(n));

/**
 * A CSS colour string from a DTCG colour value: a string is taken as written (older drafts), an object by its colour
 * space (srgb through `hex` or components, oklch as an oklch() literal). Null when it is not a colour.
 */
export function fromDtcgColor(v: unknown): string | null {
  if (typeof v === "string") return parseColor(v) === null ? null : v;
  if (typeof v !== "object" || v === null) return null;
  const o = v as { colorSpace?: unknown; components?: unknown; alpha?: unknown; hex?: unknown };
  const alpha = typeof o.alpha === "number" && Number.isFinite(o.alpha) ? Math.min(1, Math.max(0, o.alpha)) : 1;
  const comps = Array.isArray(o.components) && o.components.length >= 3 && o.components.slice(0, 3).every((x) => typeof x === "number" && Number.isFinite(x)) ? (o.components as number[]) : null;
  if (o.colorSpace === "oklch" && comps) {
    const [l, ch, h] = comps as [number, number, number];
    return `oklch(${fmt(l)} ${fmt(ch)} ${fmt(h)}${alpha < 1 ? ` / ${fmt(alpha)}` : ""})`;
  }
  if (o.colorSpace !== undefined && o.colorSpace !== "srgb") return null;
  if (typeof o.hex === "string") {
    const c = parseColor(o.hex);
    return c === null ? null : hexOf({ ...c, a: alpha });
  }
  if (!comps) return null;
  const [r, g, b] = comps.map((x) => Math.min(1, Math.max(0, x)) * 255) as [number, number, number];
  return hexOf({ r, g, b, a: alpha });
}

/** True when two colour strings read as the same sRGB colour within one 8-bit step per channel (alpha too). */
export function sameColor(a: string, b: string): boolean {
  const x = parseColor(a);
  const y = parseColor(b);
  if (x === null || y === null) return false;
  return Math.abs(x.r - y.r) <= 1 && Math.abs(x.g - y.g) <= 1 && Math.abs(x.b - y.b) <= 1 && Math.abs(x.a - y.a) <= 1 / 255 + 1e-9;
}
