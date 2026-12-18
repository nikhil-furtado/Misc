// Reading colours: a strict hex sanitiser for anything spliced into markup, and a CSS colour parser that answers null
// for anything it cannot read. Neither ever throws.
import { clamp01, oklabToOklch, oklchToRgb, rgbToOklab, toHex, type Oklch, type Rgb } from "./oklab";

/** What every function of this module accepts as a colour: a CSS colour string or channels (alpha defaults to 1). */
export type ColorInput = string | { r: number; g: number; b: number; a?: number };

/** Longer text is not a colour; the cap also bounds the work done on hostile input. */
const MAX_INPUT = 80;

const SAFE_HEX = /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i;
const ANY_HEX = /^#([0-9a-f]{3,8})$/i;
const FN = /^(rgba?|hsla?|oklch)\(([^()]*)\)$/;
const NUM = /^([+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?)(%|deg)?$/;

const NAMED: Readonly<Record<string, string>> = {
  black: "#000000", white: "#ffffff", red: "#ff0000", green: "#008000", lime: "#00ff00", blue: "#0000ff",
  yellow: "#ffff00", cyan: "#00ffff", aqua: "#00ffff", magenta: "#ff00ff", fuchsia: "#ff00ff", gray: "#808080",
  grey: "#808080", silver: "#c0c0c0", maroon: "#800000", olive: "#808000", teal: "#008080", navy: "#000080",
  purple: "#800080", orange: "#ffa500", transparent: "#00000000",
};

/**
 * The only value that may be spliced into an inline style or an attribute: '#RGB' or '#RRGGBB' (the hash is required),
 * answered as '#RRGGBB' in upper case. Anything else, including 4- and 8-digit hex and every functional form, is null.
 */
export function safeHex(input: unknown): string | null {
  if (typeof input !== "string") return null;
  const t = input.trim();
  if (!SAFE_HEX.test(t)) return null;
  return expandHex(t.slice(1)).toUpperCase();
}

function expandHex(d: string): string {
  return d.length <= 4 ? `#${[...d].map((x) => x + x).join("")}` : `#${d}`;
}

interface Token {
  value: number;
  unit: "" | "%" | "deg";
}

function token(text: string): Token | null {
  const m = NUM.exec(text);
  if (!m || m[1] === undefined) return null;
  const value = Number(m[1]);
  if (!Number.isFinite(value)) return null;
  return { value, unit: (m[2] ?? "") as Token["unit"] };
}

/** Splits the inside of a functional colour into three components and an optional alpha (legacy commas or modern spaces). */
function components(inner: string, allowCommas: boolean): { parts: Token[]; alpha: Token | null } | null {
  let raw: string[];
  let alphaRaw: string | undefined;
  if (inner.includes(",")) {
    if (!allowCommas || inner.includes("/")) return null;
    raw = inner.split(",").map((s) => s.trim());
    if (raw.length === 4) alphaRaw = raw.pop();
  } else {
    const halves = inner.split("/");
    if (halves.length > 2) return null;
    raw = (halves[0] ?? "").trim().split(/\s+/);
    if (halves.length === 2) alphaRaw = (halves[1] ?? "").trim();
  }
  if (raw.length !== 3) return null;
  const parts: Token[] = [];
  for (const r of raw) {
    const t = token(r);
    if (!t) return null;
    parts.push(t);
  }
  if (alphaRaw === undefined) return { parts, alpha: null };
  const alpha = token(alphaRaw);
  if (!alpha || alpha.unit === "deg") return null;
  return { parts, alpha };
}

const alphaOf = (t: Token | null): number => (t === null ? 1 : clamp01(t.unit === "%" ? t.value / 100 : t.value));
const byte = (n: number): number => Math.round(Math.min(255, Math.max(0, n)));
const hue = (t: Token): number | null => (t.unit === "%" ? null : ((t.value % 360) + 360) % 360);

function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  const S = clamp01(s / 100);
  const L = clamp01(l / 100);
  const k = (n: number): number => (n + h / 30) % 12;
  const a = S * Math.min(L, 1 - L);
  const f = (n: number): number => L - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1));
  return [f(0) * 255, f(8) * 255, f(4) * 255];
}

function parseFunctional(name: string, inner: string): Rgb | null {
  const c = components(inner, name !== "oklch");
  if (!c) return null;
  const [x, y, z] = c.parts as [Token, Token, Token];
  const a = alphaOf(c.alpha);
  if (name === "rgb" || name === "rgba") {
    if ([x, y, z].some((t) => t.unit === "deg")) return null;
    const ch = (t: Token): number => byte(t.unit === "%" ? (t.value * 255) / 100 : t.value);
    return { r: ch(x), g: ch(y), b: ch(z), a };
  }
  if (name === "hsl" || name === "hsla") {
    const h = hue(x);
    if (h === null || y.unit === "deg" || z.unit === "deg") return null;
    const [r, g, b] = hslToRgb(h, y.value, z.value);
    return { r: byte(r), g: byte(g), b: byte(b), a };
  }
  const h = hue(z);
  if (h === null || x.unit === "deg" || y.unit === "deg") return null;
  const l = x.unit === "%" ? x.value / 100 : x.value;
  const ch = y.unit === "%" ? (y.value / 100) * 0.4 : y.value;
  const rgb = oklchToRgb(l, ch, h);
  return { r: byte(rgb.r), g: byte(rgb.g), b: byte(rgb.b), a };
}

/**
 * Any CSS colour this module understands, as sRGB channels (integers) and alpha, or null. Reads '#rgb', '#rgba',
 * '#rrggbb', '#rrggbbaa', rgb()/rgba() and hsl()/hsla() in legacy (commas) and modern (spaces, '/ alpha') syntax,
 * oklch() (out-of-gamut values are gamut-mapped by chroma) and a few named colours. Never throws.
 */
export function parseColor(input: unknown): Rgb | null {
  if (typeof input !== "string") return null;
  const t = input.trim().toLowerCase();
  if (t.length === 0 || t.length > MAX_INPUT) return null;
  const named = Object.prototype.hasOwnProperty.call(NAMED, t) ? NAMED[t] : undefined;
  const hex = ANY_HEX.exec(named ?? t);
  if (hex) {
    const d = hex[1] ?? "";
    if (![3, 4, 6, 8].includes(d.length)) return null;
    const full = expandHex(d).slice(1);
    const n = (i: number): number => parseInt(full.slice(i, i + 2), 16);
    return { r: n(0), g: n(2), b: n(4), a: full.length === 8 ? n(6) / 255 : 1 };
  }
  const fn = FN.exec(t);
  return fn && fn[1] !== undefined && fn[2] !== undefined ? parseFunctional(fn[1], fn[2]) : null;
}

/** A `ColorInput` as channels, or null when it is not a colour (non-finite channels are not a colour). */
export function readColor(input: unknown): Rgb | null {
  if (typeof input === "string") return parseColor(input);
  if (typeof input !== "object" || input === null) return null;
  const o = input as Record<string, unknown>;
  const n = (k: string): number | null => (typeof o[k] === "number" && Number.isFinite(o[k]) ? o[k] : null);
  const r = n("r");
  const g = n("g");
  const b = n("b");
  if (r === null || g === null || b === null) return null;
  const a = o["a"] === undefined ? 1 : n("a");
  if (a === null) return null;
  const c = (v: number): number => Math.min(255, Math.max(0, v));
  return { r: c(r), g: c(g), b: c(b), a: clamp01(a) };
}

/** '#RRGGBB' of any colour input (alpha dropped: composite with `blendOver` first), or null. */
export function hexOf(input: unknown): string | null {
  const c = readColor(input);
  return c ? toHex(c) : null;
}

/** OKLCH of any colour input (alpha ignored), or null when it is not a colour. */
export function hexToOklch(input: ColorInput): Oklch | null {
  const c = readColor(input);
  return c ? oklabToOklch(rgbToOklab(c)) : null;
}
