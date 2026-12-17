// OKLCH <-> sRGB for the gate tests (Ottosson's OKLab matrices). A test-side ColorReader, standing in for the
// parser an app injects from its colour library; the module itself ships no OKLCH maths.
import { parseHex, type Rgba } from "../../src/gate";

const enc = (x: number): number => 255 * (x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055);
const dec = (c: number): number => (c <= 0.04045 * 255 ? c / 255 / 12.92 : ((c / 255 + 0.055) / 1.055) ** 2.4);

/** A hex colour as an oklch() string, rounded to six decimals (alpha kept). */
export function hexToOklch(hex: string): string {
  const c = parseHex(hex);
  if (!c) throw new Error(`not hex: ${hex}`);
  const [r, g, b] = [dec(c[0]), dec(c[1]), dec(c[2])];
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
  const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  const C = Math.hypot(A, B);
  const H = C < 1e-7 ? 0 : ((Math.atan2(B, A) * 180) / Math.PI + 360) % 360;
  const f = (x: number): string => String(Number(x.toFixed(6)));
  return `oklch(${f(L)} ${f(C)} ${f(H)}${c[3] === 1 ? "" : ` / ${f(c[3])}`})`;
}

/** Read `oklch(L C H [/ A])` as sRGB, clamping rounding noise and refusing real out-of-gamut colours. */
export function readOklch(value: string): Rgba | null {
  const m = /^oklch\((-?[0-9.]+) ([0-9.]+) ([0-9.]+)(?: \/ ([0-9.]+))?\)$/.exec(value);
  if (!m) return null;
  const [L, C, H] = [Number(m[1]), Number(m[2]), (Number(m[3]) * Math.PI) / 180];
  const [A, B] = [C * Math.cos(H), C * Math.sin(H)];
  const l = (L + 0.3963377774 * A + 0.2158037573 * B) ** 3;
  const mm = (L - 0.1055613458 * A - 0.0638541728 * B) ** 3;
  const s = (L - 0.0894841775 * A - 1.291485548 * B) ** 3;
  const rgb = [
    4.0767416621 * l - 3.3077115913 * mm + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * mm - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * mm + 1.707614701 * s,
  ].map(enc);
  if (rgb.some((x) => !(x > -0.5 && x < 255.5))) return null;
  const [r, g, b] = rgb.map((x) => Math.min(255, Math.max(0, x))) as [number, number, number];
  return [r, g, b, m[4] === undefined ? 1 : Number(m[4])];
}
