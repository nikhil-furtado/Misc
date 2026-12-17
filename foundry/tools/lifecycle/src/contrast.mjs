// The contrast gate over an app's final cascade: the theme copy's role colours per declared mode, overlaid with the
// custom properties of src/styles/foundry/overrides.css, checked against WCAG 2 pair minimums. An override that breaks
// a pair fails the gate, so `upgrade` (and `doctor`) catch it. An unreadable colour in a checked pair fails closed.
import { hashOf, readRel, textOf } from "./lib.mjs";

export const OVERRIDES_FILE = "src/styles/foundry/overrides.css";

/** True unless overrides.css is the template's untouched copy (tracked in the lock with the same hash). */
export function overridesEdited(appDir, lock) {
  const t = Object.hasOwn(lock.template_files ?? {}, OVERRIDES_FILE) ? lock.template_files[OVERRIDES_FILE] : null;
  return !(t !== null && hashOf(readRel(appDir, OVERRIDES_FILE) ?? "") === t.sha256);
}

/** Take an edited overrides.css out of a change set (writes: Map): no upgrade step, codemod included, rewrites it. */
export function dropEditedOverrides(appDir, lock, writes) {
  if (writes.has(OVERRIDES_FILE) && overridesEdited(appDir, lock)) writes.delete(OVERRIDES_FILE);
  return writes;
}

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

const MODES = ["light", "dark"];
const RANK = { no: 0, maybe: 1, yes: 2 };
const lowest = (a, b) => (RANK[a] <= RANK[b] ? a : b);
const highest = (a, b) => (RANK[a] >= RANK[b] ? a : b);

/**
 * Style rules in source order: [{ at: [enclosing @-rule preludes], selectors: [the style selector of each nesting
 * level], body }]; comments removed. Declarations before and after a nested rule stay in the parent's body, and a
 * block left open at the end is closed (as a browser does), so nothing a rule declares is dropped.
 */
export function rules(css) {
  const out = [];
  const stack = [];
  let buf = "";
  let order = 0;
  const close = () => {
    const frame = stack.pop();
    if (frame === undefined) return;
    frame.body += buf;
    buf = "";
    const chain = [...stack, frame];
    const selectors = chain.filter((x) => !x.prelude.startsWith("@")).map((x) => x.prelude);
    if (selectors.length > 0) out.push({ order: frame.order, at: chain.filter((x) => x.prelude.startsWith("@")).map((x) => x.prelude), selectors, body: frame.body });
  };
  for (const ch of String(css ?? "").replace(/\/\*[\s\S]*?(?:\*\/|$)/g, "")) {
    if (ch === "{") {
      const cut = buf.lastIndexOf(";");
      if (stack.length > 0) stack[stack.length - 1].body += buf.slice(0, cut + 1);
      stack.push({ prelude: buf.slice(cut + 1).trim(), body: "", order: order++ });
      buf = "";
    } else if (ch === "}") close();
    else buf += ch;
  }
  while (stack.length > 0) close();
  return out.sort((a, b) => a.order - b.order).map((r) => ({ at: r.at, selectors: r.selectors, body: r.body }));
}

/** Split a selector list on top-level commas. */
function selectorList(selector) {
  const parts = [""];
  let depth = 0;
  for (const ch of selector) {
    depth += "([".includes(ch) ? 1 : ")]".includes(ch) ? -1 : 0;
    if (ch === "," && depth === 0) parts.push("");
    else parts[parts.length - 1] += ch;
  }
  return parts.map((p) => p.trim()).filter((p) => p !== "");
}

const attrValues = (sel, name) => [...sel.matchAll(new RegExp(`\\[\\s*${name}\\s*=\\s*(["']?)([^"'\\]\\s]+)\\1\\s*(?:i\\s*)?\\]`, "gi"))].map((m) => m[2]);
const count = (text, re) => (text.match(re) ?? []).length;

/**
 * Whether one selector applies to this theme in each mode: "yes", "maybe" or "no". [data-mode="light|dark"] picks a
 * mode and [data-theme="<id>"] a theme when written as plain attribute tests; inside a functional pseudo-class (:not,
 * :is, :where, :has, ...) or with another operator they are not a scope, so the rule may apply in every mode.
 */
function selectorScope(sel, themeId) {
  let top = sel;
  let unsure = false;
  for (let m; (m = /:[\w-]+\(([^()]*)\)/.exec(top)) !== null;) {
    if (/data-(?:mode|theme)/i.test(m[1])) unsure = true;
    top = top.slice(0, m.index) + top.slice(m.index + m[0].length);
  }
  if (/[()]/.test(top) && /data-(?:mode|theme)/i.test(sel)) unsure = true;
  for (const name of ["data-mode", "data-theme"]) {
    if (count(top, new RegExp(`\\[\\s*${name}\\b`, "gi")) !== attrValues(top, name).length + count(top, new RegExp(`\\[\\s*${name}\\s*\\]`, "gi"))) unsure = true;
  }
  const no = { light: "no", dark: "no" };
  if (themeId && attrValues(top, "data-theme").some((t) => t !== themeId)) return no;
  const modes = new Set(attrValues(top, "data-mode").map((v) => v.toLowerCase()));
  if (modes.size > 1) return no;
  return Object.fromEntries(MODES.map((m) => [m, modes.size === 1 && !modes.has(m) ? "no" : unsure ? "maybe" : "yes"]));
}

const SCHEME_ONLY = /^@media\s*(?:(?:only\s+)?(?:screen|all)\s+and\s*)?\(\s*prefers-color-scheme\s*:\s*(light|dark)\s*\)$/i;

/** An @-rule's scope: a bare (prefers-color-scheme: light|dark) picks a mode; any other (print, not, a width) is "maybe". */
function atScope(prelude) {
  const m = SCHEME_ONLY.exec(prelude.replace(/\s+/g, " ").trim());
  return Object.fromEntries(MODES.map((mode) => [mode, m ? (m[1].toLowerCase() === mode ? "yes" : "no") : "maybe"]));
}

/** Where a rule applies for one theme: { light, dark } each "yes", "maybe" or "no" (every nesting level must apply). */
export function ruleScope(rule, themeId) {
  const levels = [...rule.at.map(atScope), ...rule.selectors.map((s) => selectorList(s).map((x) => selectorScope(x, themeId)).reduce((a, b) => ({ light: highest(a.light, b.light), dark: highest(a.dark, b.dark) }), { light: "no", dark: "no" }))];
  return levels.reduce((a, b) => ({ light: lowest(a.light, b.light), dark: lowest(a.dark, b.dark) }), { light: "yes", dark: "yes" });
}

const declarations = (body) => [...body.matchAll(/--(?:color-)?([a-z0-9-]+)\s*:\s*([^;]+)/gi)].map((d) => {
  const value = d[2].trim();
  return { role: d[1].toLowerCase(), value: value.replace(/!\s*important\s*$/i, "").trim(), important: /!\s*important\s*$/i.test(value) };
});

/** A rule's role values as layers: its winning values, then each other value it declares for a role. */
function ruleLayers(decls) {
  const normal = new Map();
  const important = new Map();
  for (const d of decls) (d.important ? important : normal).set(d.role, d.value);
  const main = new Map([...normal, ...important]);
  return [main, ...decls.filter((d) => main.get(d.role) !== d.value).map((d) => new Map([...main, [d.role, d.value]]))];
}

/**
 * Custom properties of a stylesheet per mode for one theme: { light: { base, variants }, dark: ... }. base is what
 * the rules that surely apply set (!important first, then source order); variants holds every rule that may apply,
 * each laid over base, so no value a role can take in that mode escapes the gate whatever order, specificity,
 * !important or an @-rule decides.
 */
export function overridesByMode(css, themeId = null) {
  const list = rules(css).map((rule) => ({ scope: ruleScope(rule, themeId), decls: declarations(rule.body) })).filter((r) => r.decls.length > 0);
  const out = {};
  for (const mode of MODES) {
    const sure = new Map();
    const strong = new Map();
    const variants = [];
    for (const r of list.filter((x) => x.scope[mode] !== "no")) {
      if (r.scope[mode] === "yes") for (const d of r.decls) (d.important ? strong : sure).set(d.role, d.value);
      variants.push(...ruleLayers(r.decls));
    }
    const base = new Map([...sure, ...strong]);
    out[mode] = { base, variants: variants.map((v) => new Map([...base, ...v])) };
  }
  return out;
}

/** The final role values of one mode: theme colours, then one layer of overrides, with var(--role) references resolved. */
export function cascade(theme, layer, mode) {
  const roles = new Map();
  for (const [role, value] of Object.entries(theme?.color ?? {})) if (value && typeof value[mode] === "string") roles.set(role, value[mode]);
  for (const [role, value] of layer) roles.set(role, value);
  const resolve = (value, depth = 0) => {
    const ref = /^var\(\s*--(?:color-)?([a-z0-9-]+)\s*(?:,[^)]*)?\)$/i.exec(value);
    if (!ref) return value;
    return depth < 8 && roles.has(ref[1].toLowerCase()) ? resolve(roles.get(ref[1].toLowerCase()), depth + 1) : value;
  };
  return new Map([...roles].map(([role, value]) => [role, resolve(value)]));
}

/**
 * Gate one theme over the cascade: { ok, rows: [{ mode, fg, bg, ratio, min, pass }] }, one row per pair and mode with
 * the worst ratio over every layer the overrides can produce. Pairs with an absent role are skipped.
 */
export function gateCascade(theme, overridesCss, themeId = theme?.id ?? null) {
  const overrides = overridesByMode(overridesCss, themeId);
  const declared = Array.isArray(theme?.modes) ? theme.modes : Object.keys(theme?.modes ?? { light: {} });
  const rows = [];
  for (const mode of declared.filter((m) => MODES.includes(m))) {
    const worst = new Map();
    for (const layer of [overrides[mode].base, ...overrides[mode].variants]) {
      const roles = cascade(theme, layer, mode);
      for (const p of PAIRS) {
        if (!roles.has(p.fg) || !roles.has(p.bg)) continue;
        const ratio = contrast(roles.get(p.fg), roles.get(p.bg));
        const score = Number.isFinite(ratio) ? ratio : -1;
        const key = `${p.fg}/${p.bg}`;
        if (worst.has(key) && worst.get(key).score <= score) continue;
        worst.set(key, { score, row: { mode, fg: p.fg, bg: p.bg, ratio: Number.isFinite(ratio) ? Math.floor(ratio * 100) / 100 : null, min: p.min, pass: ratio >= p.min, purpose: p.purpose } });
      }
    }
    rows.push(...[...worst.values()].map((w) => w.row));
  }
  return { ok: rows.every((r) => r.pass), rows };
}

/** Gate every theme copy of the app (or the given theme texts) with the app's overrides.css (or the given text). */
export function gateApp(appDir, lock, themeTexts = new Map(), css = textOf(readRel(appDir, OVERRIDES_FILE)) ?? "") {
  const results = [];
  for (const id of Object.keys(lock.themes).sort()) {
    const text = themeTexts.get(id) ?? textOf(readRel(appDir, `design/themes/${id}.theme.json`));
    let theme = null;
    try { theme = JSON.parse(text ?? ""); } catch { theme = null; }
    if (!theme) { results.push({ id, ok: false, rows: [], problem: "theme copy is missing or not JSON" }); continue; }
    results.push({ id, ...gateCascade(theme, css, id) });
  }
  return results;
}

export const failLines = (results) => results.flatMap((r) => (r.problem ? [`theme:${r.id}: ${r.problem}`] : r.rows.filter((x) => !x.pass).map((x) => `theme:${r.id} ${x.mode}: ${x.fg} on ${x.bg} is ${x.ratio ?? "unreadable"}:1, needs ${x.min}:1 (${x.purpose})`)));
