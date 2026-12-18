// The contrast gate over an app's final cascade (the theme copy's role colours per mode, overlaid with overrides.css)
// against WCAG 2 pair minimums, for `upgrade` and `doctor`. An unreadable colour in a checked pair fails closed.
import { hashOf, readRel, textOf } from "./lib.mjs";
import { MAX_DEPTH, contents, lowerAscii, sheet } from "./css-read.mjs";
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
  const [a, b] = [C * Math.cos((H * Math.PI) / 180), C * Math.sin((H * Math.PI) / 180)];
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const lin = [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s];
  return lin.map((c) => clamp(c <= 0.0031308 ? 12.92 * c : 1.055 * Math.max(c, 0) ** (1 / 2.4) - 0.055));
}
function hslToRgb(h, s, l) {
  const k = (n) => (n + h / 30) % 12, a = s * Math.min(l, 1 - l);
  return [0, 8, 4].map((n) => l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1)));
}
const NUM = /^[+-]?(?:\d+(?:\.\d+)?|\.\d+)(?:e[+-]?\d+)?$/;
const isN = (p) => NUM.test(p), isP = (p) => p.endsWith("%") && isN(p.slice(0, -1)), isNP = (p) => isN(p) || isP(p), isH = (p) => isN(p.replace(/deg$/, ""));
// CSS Color 4: commas only in rgb(a)/hsl(a), between every component (rgb all numbers or all %, hsl %); else spaces, '/' alpha.
function components(fn, body) {
  const legacy = body.includes(","), p = legacy ? body.split(",").map((x) => x.trim()) : body.replace(/\//g, " / ").trim().split(/\s+/);
  if (legacy ? fn === "oklch" || p.length < 3 || p.length > 4 || p.some((x) => !/^[^\s/]+$/.test(x)) : p.length !== 3 && !(p.length === 5 && p[3] === "/")) return null;
  const [c, alpha] = [p.slice(0, 3), legacy ? p[3] : p[4]], rgb = fn.startsWith("rgb"), hsl = fn.startsWith("hsl");
  const ok = rgb ? (legacy ? c.every(isN) || c.every(isP) : c.every(isNP)) : hsl ? isH(c[0]) && c.slice(1).every(legacy ? isP : isNP) : isNP(c[0]) && isNP(c[1]) && isH(c[2]);
  return ok && (alpha === undefined || isNP(alpha)) ? [...c, alpha] : null;
}
/** A CSS colour as { rgb: [r, g, b] in 0..1 (sRGB), alpha }, or null. Hex, rgb(a), hsl(a) and oklch are read. */
export function parseColor(input) {
  const text = lowerAscii(String(input).trim());
  const hex = /^#([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/.exec(text);
  const v = hex && (hex[1].length <= 4 ? [...hex[1]].map((c) => c + c).join("") : hex[1]).match(/../g).map((p) => parseInt(p, 16) / 255);
  if (v) return { rgb: v.slice(0, 3), alpha: v[3] ?? 1 };
  const fn = /^(rgba?|hsla?|oklch)\(([^)]*)\)$/.exec(text);
  const parts = fn && components(fn[1], fn[2]);
  if (!parts) return null;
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
  const [f, b] = [parseColor(fg), parseColor(bg)]; if (!f || !b) return Number.NaN;
  const base = over(b, [1, 1, 1]);
  const [x, y] = [lum(over(f, base)), lum(base)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}
const MODES = ["light", "dark"];
const isD = (x, v) => x?.t === "delim" && x.v === v;
/** An attribute selector's parts (name and value unescaped, flag i or s), or null when it is malformed. Whitespace or a
 * comment inside a namespace prefix ('* | x', '| x') or a matcher ('| =') makes it malformed: g marks a token glued to the one before. */
function attribute(kids) {
  const a = kids.flatMap((x, k) => (x.t === "ws" ? [] : [{ ...x, g: k > 0 && kids[k - 1].t !== "ws" && !x.cm }]));
  const ns = (isD(a[0], "*") || a[0]?.t === "word") && isD(a[1], "|") && a[1].g && a[2]?.t === "word" && a[2].g ? 2 : isD(a[0], "|") && a[1]?.t === "word" && a[1].g ? 1 : 0;
  const op = isD(a[ns + 1], "=") ? "=" : a[ns + 1]?.t === "delim" && "~|^$*".includes(a[ns + 1].v) && isD(a[ns + 2], "=") && a[ns + 2].g ? `${a[ns + 1].v}=` : null;
  const at = ns + 1 + (op?.length ?? 0);
  const flag = op && a[at + 1]?.t === "word" && /^[is]$/i.test(a[at + 1].v) ? lowerAscii(a[at + 1].v) : null;
  if (a[ns]?.t !== "word" || (op === null ? ns + 1 : at + (flag ? 2 : 1)) !== a.length || (op && a[at]?.t !== "word" && a[at]?.t !== "str")) return null;
  return { k: "attr", name: lowerAscii(a[ns].v), ns: ns === 0 ? null : ns === 1 ? "" : a[0].v, op, value: op && a[at].v, flag };
}
/** Compounds of simple selectors (.comb: the combinator before), or null: relative, malformed, or a type/* after a non-&. */
function complex(toks) {
  const comps = [[]]; let gap = false;
  for (let i = 0; i < toks.length; i++) {
    const t = toks[i];
    const last = comps[comps.length - 1];
    if (t.t === "ws") { gap = true; continue; }
    const comb = t.t === "delim" && ">+~".includes(t.v);
    if (comb && last.length === 0) return null;
    if ((comb || gap) && last.length > 0) comps.push(Object.assign([], { comb: comb ? t.v : " " }));
    gap = false; if (comb) continue;
    const el = t.t === ":" && toks[i + 1]?.t === ":";
    let simple = null;
    if (t.t === "word") simple = { k: "type", v: lowerAscii(t.v) };
    else if (isD(t, "*") || isD(t, "&")) simple = { k: t.v === "&" ? "amp" : "univ" };
    else if (t.t === "hash") simple = { k: "id" };
    else if (isD(t, ".") && toks[i + 1]?.t === "word") simple = { k: "class", v: toks[++i].v };
    else if (t.t === "block" && t.open === "[") simple = attribute(t.kids);
    else if (t.t === ":" && toks[i + (el ? 2 : 1)]?.t === "word") {
      i += el ? 2 : 1;
      const args = toks[i + 1]?.t === "block" && toks[i + 1].open === "(" ? toks[i + 1].kids : null;
      simple = { k: el ? "element" : "pseudo", v: lowerAscii(toks[i].v), args }; if (args) i += 1;
    }
    const cur = comps[comps.length - 1];
    if (!simple || ((simple.k === "type" || simple.k === "univ") && cur.some((s) => s.k !== "amp"))) return null; else cur.push(simple);
  }
  return comps[comps.length - 1].length === 0 ? null : comps;
}
const eqv = (attr, want) => (attr.flag === "i" ? lowerAscii(attr.value) === lowerAscii(want) : attr.value === want);
const CLAIM = { dark: "dark", "theme-light": "light" }; // the token contract's class forms of the two modes
const isRoot = (s) => (s.k === "pseudo" && s.v === "root" && !s.args) || (s.k === "type" && s.v === "html");
// A compound's modes (plain `=` data-mode tests, .dark/.theme-light; another theme's data-theme matches nothing), whether
// it is only root tests (:root, html, data-mode, data-theme, &), and its specificity. :not()/:is()/... exclude nothing.
function facts(comp, themeId) {
  const attrs = (name) => comp.filter((s) => s.k === "attr" && s.name === name && s.op === "=" && (s.ns === null || s.ns === "*"));
  const modes = attrs("data-mode");
  const claims = new Set(comp.filter((s) => s.k === "class" && Object.hasOwn(CLAIM, s.v)).map((s) => CLAIM[s.v]));
  const themeOk = themeId === null || attrs("data-theme").every((a) => eqv(a, themeId));
  const plain = (s) => isRoot(s) || s.k === "amp" || (s.k === "attr" && s.op === "=" && s.ns === null && (s.name === "data-mode" || (s.name === "data-theme" && themeId !== null)));
  return { allowed: (m) => themeOk && ((modes.length === 0 && claims.size === 0) || (modes.length > 0 && modes.every((a) => eqv(a, m))) || claims.has(m)),
    plain: comp.every(plain), rootOnly: comp.some(isRoot), amp: comp.some((s) => s.k === "amp"),
    spec: specOf(comp) };
}
const specOf = (cs) => cs.filter((s) => s.k === "attr" || s.k === "pseudo").length * 1000 + cs.filter((s) => s.k === "type").length;
// Selectors a browser surely knows: one it may not know drops the whole rule, so then nothing in the rule is sure.
const known = (it) => it?.every((c) => c.every((s) => ["univ", "amp", "class"].includes(s.k) || (s.k === "type" && !s.v.startsWith("--"))
  || (s.k === "attr" && [null, "", "*"].includes(s.ns)) || (s.k === "pseudo" && s.v === "root" && !s.args)));
// The specificity with which a top-level selector surely matches a forced-mode island <x data-mode="m">, else null.
function islandSpec(comps, m, themeId) {
  if (!comps || comps.length > 2 || (comps.length === 2 && comps[1].comb !== " ")) return null;
  const subj = comps[comps.length - 1], anc = comps.length === 2 ? comps[0] : [];
  const attr = (s, name, want) => s.k === "attr" && s.ns === null && s.name === name && want !== null && (s.op === null || (s.op === "=" && eqv(s, want)));
  return subj.every((s) => s.k === "univ" || attr(s, "data-mode", m)) && anc.every((s) => isRoot(s) || s.k === "univ" || attr(s, "data-theme", themeId)) ? specOf(subj) + specOf(anc) : null;
}
/** One selector in mode m: "no", "maybe", or { spec, rootOnly } when it surely matches the page root. */
function itemState(comps, m, parent, themeId) {
  const f = comps && facts(comps[comps.length - 1], themeId);
  if (f && !f.allowed(m)) return "no";
  if (!f || !parent || !f.amp) return f && !parent && !f.amp && comps.length === 1 && f.plain ? { spec: f.spec, rootOnly: f.rootOnly } : "maybe";
  if (parent.per[m] === null) return "no";
  return comps.length === 1 && f.plain && parent.plain && parent.per[m].spec !== null ? { spec: f.spec + parent.spec, rootOnly: f.rootOnly } : "maybe";
}
// A rule's reach per mode: null (never) or { spec (it surely sets the root), cand (it may set another element), isl (it
// surely sets an island) }; nothing is sure under an @-rule. Only a subject compound's own tests and top & exclude.
function selectorInfo(prelude, parent, themeId) {
  const lists = [[]];
  for (const x of prelude) if (x.t === ",") lists.push([]); else lists[lists.length - 1].push(x);
  const items = lists.map(complex);
  const fs = items.map((it) => (it?.length === 1 ? facts(it[0], themeId) : null));
  const plain = fs.every((f) => f?.plain && (!f.amp || parent?.plain === true)), trusted = items.every(known), per = {};
  const max = (xs) => xs.reduce((a, x) => (x !== null && (a === null || x > a) ? x : a), null); // no spread: lists may be huge
  for (const m of MODES) {
    const states = items.map((it) => itemState(it, m, parent, themeId)).map((st) => (trusted || typeof st !== "object" ? st : "maybe"));
    per[m] = states.every((st) => st === "no") ? null : { spec: max(states.map((st) => (typeof st === "object" ? st.spec : null))),
      cand: states.some((st) => st === "maybe" || (typeof st === "object" && !st.rootOnly)), isl: trusted && !parent ? max(items.map((it) => islandSpec(it, m, themeId))) : null };
  }
  return { per, plain, spec: plain ? max(fs.map((f) => f.spec + (f.amp ? parent.spec : 0))) : 0 };
}
const maybe = (per) => Object.fromEntries(MODES.map((m) => [m, per[m] && { spec: null, cand: true }]));
const MAYBE = Object.freeze(maybe({ light: true, dark: true }));
const reach = (ctx) => (!ctx.sel ? MAYBE : !ctx.at ? ctx.sel.per : maybe(ctx.sel.per));
// tailwind-theme.css is `@theme inline` (utilities read var(--<role>)): --color-<role> never repairs <role>, only may show.
function addDecl(out, name, value, important, per) {
  out.decls.push({ name, role: name.slice(2), value, important, order: out.decls.length, per });
  if (name.startsWith("--color-")) out.decls.push({ name, role: name.slice(8), value, important, order: out.decls.length, per: maybe(per) });
}
function walk(items, ctx, out, themeId) {
  for (const it of items) {
    if (it.decl !== undefined) { if (it.decl.startsWith("--")) addDecl(out, it.decl, it.value, it.important, reach(ctx)); }
    else if (it.at === "import") out.problems.add("@import pulls in CSS the contrast gate cannot read; write the rules in overrides.css");
    else if (it.at === "namespace") out.problems.add("@namespace changes which elements every selector matches; remove it");
    else if (it.at === "property") {
      const init = contents(it.body ?? [], true).filter((d) => d.decl === "initial-value").pop();
      const name = it.prelude.find((x) => x.t === "word");
      if (init && name?.v.startsWith("--")) addDecl(out, name.v, init.value, false, MAYBE);
    } else if (it.at !== undefined) { if (it.body) walk(contents(it.body, true), { sel: ctx.sel, at: true }, out, themeId); }
    else walk(contents(it.body, true), { sel: selectorInfo(it.prelude, ctx.sel, themeId), at: ctx.at }, out, themeId);
  }
}
// The values a role can take in a mode: every declaration that may apply (a root-only one unless it surely loses there,
// to !important or a later one of equal name and specificity), plus the theme's, which tokens.css sets earlier at (0,2,0)
// on <html> and on every forced-mode island ([data-theme="<id>"] [data-mode="<m>"]) unless a rule surely beats it on both.
const THEME_SPEC = 2000;
function roleValues(theme, decls, mode) {
  const sets = new Map();
  const add = (role, v) => { if (!sets.has(role)) sets.set(role, new Set()); sets.get(role).add(v); };
  const sure = decls.filter((d) => d.per[mode]?.spec != null), last = new Map(); // indexed once: the gate stays linear
  for (const x of sure) for (const k of [`${x.name}!${x.important}`, `${x.name} ${x.important} ${x.per[mode].spec}`]) last.set(k, Math.max(last.get(k) ?? -1, x.order));
  for (const d of decls.filter((x) => x.per[mode])) {
    const p = d.per[mode], lost = p.spec != null && !p.cand && ((!d.important && last.has(`${d.name}!true`)) || last.get(`${d.name} ${d.important} ${p.spec}`) > d.order);
    if (!lost) add(d.role, d.value);
  }
  const beats = (at) => new Set(decls.filter((d) => d.per[mode]?.[at] != null && (d.important || d.per[mode][at] >= THEME_SPEC)).map((d) => d.role));
  const [root, isle] = [beats("spec"), beats("isl")], beat = new Set([...root].filter((r) => isle.has(r)));
  for (const [role, v] of Object.entries(theme?.color ?? {})) if (v && typeof v[mode] === "string" && !beat.has(role)) add(role, v[mode]);
  sets.defined = new Set([...sure.map((d) => d.role), ...Object.keys(theme?.color ?? {}).filter((r) => typeof theme.color[r]?.[mode] === "string")]);
  return sets;
}
const VAR = /^var\(\s*--([^\s,)]+)\s*(?:,([\s\S]*))?\)$/i, LIMIT = 256;
/** Every concrete value a role can resolve to through var() (a fallback when the reference may be unset), at most LIMIT. */
function resolveRole(sets, role, out = new Set()) {
  let calls = 0;
  const visit = (value, depth) => {
    if (++calls > 20_000 || out.size > LIMIT) return;
    const m = VAR.exec(value.trim()), name = m && depth < 8 ? m[1] : null;
    for (const v of (name && sets.get(name)) || []) visit(v, depth + 1);
    if (name && sets.defined.has(name)) return; // a role only some rules define may be unset: its fallback counts too
    if (name && m[2] !== undefined) visit(m[2], depth + 1); else out.add(value.trim());
  };
  for (const v of sets.get(role)) visit(v, 0);
  return calls > 20_000 || out.size > LIMIT ? null : [...out];
}
// Gate one theme: { ok, rows: [{ mode, fg, bg, ratio, min, pass }], problems }, the worst ratio over every combination of
// values per pair and mode. A pair with an absent role is skipped; unreadable, too many values or @import fail closed.
export function gateCascade(theme, overridesCss, themeId = theme?.id ?? null) {
  const out = { decls: [], problems: new Set() };
  const items = sheet(overridesCss);
  if (items) walk(items, { sel: null, at: false }, out, themeId); else out.problems.add(`overrides.css nests blocks deeper than ${MAX_DEPTH} levels; flatten it`);
  const [decls, problems] = [out.decls, [...out.problems]];
  const declared = Array.isArray(theme?.modes) ? theme.modes : Object.keys(theme?.modes ?? { light: {} });
  const rows = [];
  for (const mode of declared.filter((m) => MODES.includes(m))) {
    const sets = roleValues(theme, decls, mode);
    for (const p of PAIRS) {
      if (!sets.has(p.fg) || !sets.has(p.bg)) continue;
      const [fgs, bgs] = [resolveRole(sets, p.fg), resolveRole(sets, p.bg)];
      if (!fgs || !bgs) { problems.push(`${mode}: ${p.fg} on ${p.bg} can take more than ${LIMIT} values; simplify overrides.css`); continue; }
      let worst = Infinity;
      for (const f of fgs) for (const b of bgs) { const r = contrast(f, b); worst = Math.min(worst, Number.isFinite(r) ? r : -1); }
      rows.push({ mode, fg: p.fg, bg: p.bg, ratio: worst >= 0 ? Math.floor(worst * 100) / 100 : null, min: p.min, pass: worst >= p.min, purpose: p.purpose });
    }
  }
  return { ok: problems.length === 0 && rows.every((r) => r.pass), rows, problems };
}
/** Gate every theme copy of the app (or the given theme texts) with the app's overrides.css (or the given text). */
export function gateApp(appDir, lock, themeTexts = new Map(), css = textOf(readRel(appDir, OVERRIDES_FILE)) ?? "") {
  const results = [];
  for (const id of Object.keys(lock.themes).sort()) {
    const text = themeTexts.get(id) ?? textOf(readRel(appDir, `design/themes/${id}.theme.json`));
    let theme; try { theme = JSON.parse(text ?? ""); } catch { theme = null; }
    if (!theme) { results.push({ id, ok: false, rows: [], problem: "theme copy is missing or not JSON" }); continue; }
    results.push({ id, ...gateCascade(theme, css, id) });
  }
  return results;
}
export const failLines = (results) => results.flatMap((r) => (r.problem ? [`theme:${r.id}: ${r.problem}`] : [...(r.problems ?? []).map((p) => `theme:${r.id}: ${p}`), ...r.rows.filter((x) => !x.pass).map((x) => `theme:${r.id} ${x.mode}: ${x.fg} on ${x.bg} is ${x.ratio ?? "unreadable"}:1, needs ${x.min}:1 (${x.purpose})`)]));
