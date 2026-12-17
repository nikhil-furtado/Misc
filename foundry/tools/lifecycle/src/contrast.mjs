// The contrast gate over an app's final cascade: the theme copy's role colours per declared mode, overlaid with the
// custom properties of src/styles/foundry/overrides.css, checked against WCAG 2 pair minimums. An override that breaks
// a pair fails the gate, so `upgrade` (and `doctor`) catch it. An unreadable colour in a checked pair fails closed.
import { readRel, textOf } from "./lib.mjs";

export const OVERRIDES_FILE = "src/styles/foundry/overrides.css";

const SURFACES = ["canvas", "surface-1", "surface-2"];
const on = (fg, min, purpose) => SURFACES.map((bg) => ({ fg, bg, min, purpose }));
/** WCAG AA text (4.5) and non-text (3) pairs; the authoritative table belongs to the token build's gate. */
export const PAIRS = Object.freeze([
  ...on("ink-1", 4.5, "body text"), ...on("ink-2", 4.5, "secondary text"), ...on("signal-ink", 4.5, "signal as text"),
  ...on("line-3", 3, "control edge"), ...on("ring", 3, "focus ring"),
  { fg: "on-signal", bg: "signal", min: 4.5, purpose: "label on a signal fill" },
  { fg: "on-inverse", bg: "surface-inverse", min: 4.5, purpose: "text on the inverse band" },
]);

const num = (s, scale = 1) => (s.endsWith("%") ? Number(s.slice(0, -1)) / 100 : Number(s) / scale);
const clamp = (x) => Math.min(1, Math.max(0, x));

function oklchToRgb(L, C, H) {
  const a = C * Math.cos((H * Math.PI) / 180);
  const b = C * Math.sin((H * Math.PI) / 180);
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const lin = [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s];
  return lin.map((c) => clamp(c <= 0.0031308 ? 12.92 * c : 1.055 * Math.max(c, 0) ** (1 / 2.4) - 0.055));
}

function hslToRgb(h, s, l) {
  const k = (n) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  return [0, 8, 4].map((n) => l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1)));
}

/** A CSS colour as { rgb: [r, g, b] in 0..1 (sRGB), alpha }, or null. Hex, rgb(a), hsl(a) and oklch are read. */
export function parseColor(input) {
  const text = String(input).trim().toLowerCase();
  const hex = /^#([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/.exec(text);
  if (hex) {
    const h = hex[1].length <= 4 ? [...hex[1]].map((c) => c + c).join("") : hex[1];
    const v = h.match(/../g).map((p) => parseInt(p, 16) / 255);
    return { rgb: v.slice(0, 3), alpha: v[3] ?? 1 };
  }
  const fn = /^(rgba?|hsla?|oklch)\(([^)]*)\)$/.exec(text);
  if (!fn) return null;
  const parts = fn[2].replace(/\//g, " / ").split(/[\s,]+/).filter((p) => p !== "" && p !== "/");
  if (parts.length < 3 || parts.length > 4) return null;
  const alpha = parts[3] === undefined ? 1 : num(parts[3]);
  let rgb;
  if (fn[1].startsWith("rgb")) rgb = parts.slice(0, 3).map((p) => num(p, 255));
  else if (fn[1].startsWith("hsl")) rgb = hslToRgb(Number(parts[0].replace(/deg$/, "")), num(parts[1].endsWith("%") ? parts[1] : `${parts[1]}%`), num(parts[2].endsWith("%") ? parts[2] : `${parts[2]}%`));
  else rgb = oklchToRgb(num(parts[0]), parts[1].endsWith("%") ? num(parts[1]) * 0.4 : Number(parts[1]), Number(parts[2].replace(/deg$/, "")));
  return rgb.every((c) => Number.isFinite(c)) && Number.isFinite(alpha) ? { rgb: rgb.map(clamp), alpha: clamp(alpha) } : null;
}

const lum = (rgb) => { const [r, g, b] = rgb.map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const over = (fg, bg) => fg.rgb.map((c, i) => c * fg.alpha + bg[i] * (1 - fg.alpha));

/** WCAG 2 contrast of fg on bg (a translucent fg is composited over bg; a translucent bg over white). NaN if unreadable. */
export function contrast(fg, bg) {
  const f = parseColor(fg);
  const b = parseColor(bg);
  if (!f || !b) return Number.NaN;
  const base = over(b, [1, 1, 1]);
  const [x, y] = [lum(over(f, base)), lum(base)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}

/** Custom properties of a stylesheet per mode: { light: Map, dark: Map } (a block that names neither mode sets both). */
export function overridesByMode(css) {
  const out = { light: new Map(), dark: new Map() };
  const text = String(css ?? "").replace(/\/\*[\s\S]*?\*\//g, "");
  for (const block of text.matchAll(/([^{}]*)\{([^{}]*)\}/g)) {
    const selector = block[1];
    const modes = /dark/i.test(selector) ? ["dark"] : /light/i.test(selector) ? ["light"] : ["light", "dark"];
    for (const decl of block[2].matchAll(/--(?:color-)?([a-z0-9-]+)\s*:\s*([^;]+)/gi)) for (const mode of modes) out[mode].set(decl[1].toLowerCase(), decl[2].replace(/!important/i, "").trim());
  }
  return out;
}

/** The final role values of one mode: theme colours, then overrides, with var(--role) references resolved. */
export function cascade(theme, overrides, mode) {
  const roles = new Map();
  for (const [role, value] of Object.entries(theme?.color ?? {})) if (value && typeof value[mode] === "string") roles.set(role, value[mode]);
  for (const [role, value] of overrides[mode]) roles.set(role, value);
  const resolve = (value, depth = 0) => {
    const ref = /^var\(\s*--(?:color-)?([a-z0-9-]+)\s*(?:,[^)]*)?\)$/i.exec(value);
    if (!ref) return value;
    return depth < 8 && roles.has(ref[1].toLowerCase()) ? resolve(roles.get(ref[1].toLowerCase()), depth + 1) : value;
  };
  return new Map([...roles].map(([role, value]) => [role, resolve(value)]));
}

/** Gate one theme over the cascade: { ok, rows: [{ mode, fg, bg, ratio, min, pass }] }. Pairs with an absent role are skipped. */
export function gateCascade(theme, overridesCss) {
  const overrides = overridesByMode(overridesCss);
  const declared = Array.isArray(theme?.modes) ? theme.modes : Object.keys(theme?.modes ?? { light: {} });
  const modes = declared.filter((m) => m === "light" || m === "dark");
  const rows = [];
  for (const mode of modes) {
    const roles = cascade(theme, overrides, mode);
    for (const p of PAIRS) {
      if (!roles.has(p.fg) || !roles.has(p.bg)) continue;
      const ratio = contrast(roles.get(p.fg), roles.get(p.bg));
      rows.push({ mode, fg: p.fg, bg: p.bg, ratio: Number.isFinite(ratio) ? Math.floor(ratio * 100) / 100 : null, min: p.min, pass: ratio >= p.min, purpose: p.purpose });
    }
  }
  return { ok: rows.every((r) => r.pass), rows };
}

/** Gate every theme copy of the app (or the given theme texts) with the app's overrides.css. */
export function gateApp(appDir, lock, themeTexts = new Map()) {
  const css = textOf(readRel(appDir, OVERRIDES_FILE)) ?? "";
  const results = [];
  for (const id of Object.keys(lock.themes).sort()) {
    const text = themeTexts.get(id) ?? textOf(readRel(appDir, `design/themes/${id}.theme.json`));
    let theme = null;
    try { theme = JSON.parse(text ?? ""); } catch { theme = null; }
    if (!theme) { results.push({ id, ok: false, rows: [], problem: "theme copy is missing or not JSON" }); continue; }
    results.push({ id, ...gateCascade(theme, css) });
  }
  return results;
}

export const failLines = (results) => results.flatMap((r) => (r.problem ? [`theme:${r.id}: ${r.problem}`] : r.rows.filter((x) => !x.pass).map((x) => `theme:${r.id} ${x.mode}: ${x.fg} on ${x.bg} is ${x.ratio ?? "unreadable"}:1, needs ${x.min}:1 (${x.purpose})`)));
