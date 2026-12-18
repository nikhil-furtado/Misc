// What the gate must not let pass unmeasured. `looksLikeColor` says a value is a colour even when the colour reader
// cannot read it (color-mix(), lab(), light-dark(), a named colour): such a token is reported, never skipped.
// `unplacedProblems` walks every parsed rule after measuring and reports each colour declaration that no measured
// scope took into account (a selector no scope describes, `*`, `body`, a descendant, a condition left out), with
// file:line, unless an explicit ignore entry with a reason names its selector or condition; and every colour declared
// inside a skipped at-rule (@theme, @keyframes, @utility ...), always when it sets or shadows a gated token.
import { isTriplet, readCssColor } from "./cascade";
import type { CssRule, ParsedCss } from "./css-parse";
import { canonicalSelector } from "./selector";

/** Tailwind's own internal colour variables (set by utilities, not tokens); every other `--tw-*` name is gated. */
const TAILWIND_INTERNAL =
  /^tw-(?:ring-color|ring-offset-color|inset-ring-color|shadow-color|shadow-colored|inset-shadow-color|drop-shadow-color|text-shadow-color|gradient-(?:from|via|to)|scrollbar-(?:thumb|track)|mask-(?:linear|radial|conic|top|right|bottom|left)-(?:from|to)-color)$/;

/** True for a Tailwind-internal variable name (without `--`). */
export const isTailwindInternal = (name: string): boolean => TAILWIND_INTERNAL.test(name);
const COLOR_FUNCTIONS = new Set(["rgb", "rgba", "hsl", "hsla", "hwb", "lab", "lch", "oklab", "oklch", "color", "color-mix", "light-dark", "device-cmyk", "contrast-color"]);

// CSS named colours (CSS Color 4), the system colours and the two keywords.
const NAMED_COLORS = new Set(
  (
    "aliceblue antiquewhite aqua aquamarine azure beige bisque black blanchedalmond blue blueviolet brown burlywood cadetblue " +
    "chartreuse chocolate coral cornflowerblue cornsilk crimson cyan darkblue darkcyan darkgoldenrod darkgray darkgreen darkgrey " +
    "darkkhaki darkmagenta darkolivegreen darkorange darkorchid darkred darksalmon darkseagreen darkslateblue darkslategray " +
    "darkslategrey darkturquoise darkviolet deeppink deepskyblue dimgray dimgrey dodgerblue firebrick floralwhite forestgreen " +
    "fuchsia gainsboro ghostwhite gold goldenrod gray green greenyellow grey honeydew hotpink indianred indigo ivory khaki " +
    "lavender lavenderblush lawngreen lemonchiffon lightblue lightcoral lightcyan lightgoldenrodyellow lightgray lightgreen " +
    "lightgrey lightpink lightsalmon lightseagreen lightskyblue lightslategray lightslategrey lightsteelblue lightyellow lime " +
    "limegreen linen magenta maroon mediumaquamarine mediumblue mediumorchid mediumpurple mediumseagreen mediumslateblue " +
    "mediumspringgreen mediumturquoise mediumvioletred midnightblue mintcream mistyrose moccasin navajowhite navy oldlace olive " +
    "olivedrab orange orangered orchid palegoldenrod palegreen paleturquoise palevioletred papayawhip peachpuff peru pink plum " +
    "powderblue purple rebeccapurple red rosybrown royalblue saddlebrown salmon sandybrown seagreen seashell sienna silver skyblue " +
    "slateblue slategray slategrey snow springgreen steelblue tan teal thistle tomato turquoise violet wheat white whitesmoke " +
    "yellow yellowgreen currentcolor transparent accentcolor accentcolortext activetext buttonborder buttonface buttontext " +
    "canvas canvastext field fieldtext graytext highlight highlighttext linktext mark marktext selecteditem selecteditemtext visitedtext"
  ).split(" "),
);

/** The index of the ")" closing the "(" at `open`, or -1 (one scan). */
function closing(s: string, open: number): number {
  let depth = 0;
  for (let i = open; i < s.length; i++) {
    if (s[i] === "(") depth++;
    else if (s[i] === ")" && --depth === 0) return i;
  }
  return -1;
}

const NS = "color|text-color|background-color|border-color|divide-color|ring-color|ring-offset-color|outline-color|accent-color|caret-color|placeholder-color|fill|stroke|text-decoration-color|box-shadow-color|drop-shadow-color|text-shadow-color";
/** A Tailwind v4 colour namespace a utility reads before (or instead of) `--color-*`; group 1 is the token. */
const TW_COLOUR_NS = new RegExp(`^(?:${NS})-(.+)$`);
/** Tailwind's --theme(--color-x / 20%) and theme(colors.x) read a colour the gate cannot follow. */
const TW_THEME_READ = new RegExp(`(?<![\\w-])(?:--theme\\(\\s*--(?:${NS})-|theme\\(\\s*(?:colors\\.|--(?:${NS})-))`);
/** True when the value is a colour: a `#` literal, a colour function, a named or system colour, a Tailwind theme colour read, or a CSS escape outside a string (never decoded, so never read). */
export function looksLikeColor(value: string | null): boolean {
  if (value === null) return false;
  const v = value.trim().toLowerCase();
  if (v.startsWith("#") || isTriplet(v) || TW_THEME_READ.test(v) || v.replace(/"(?:[^"\\]|\\[\s\S])*"|'(?:[^'\\]|\\[\s\S])*'/g, "").includes("\\")) return true;
  if (NAMED_COLORS.has(v)) return true;
  const open = v.indexOf("(");
  if (open <= 0 || !COLOR_FUNCTIONS.has(v.slice(0, open))) return false;
  const end = closing(v, open);
  return end === v.length - 1 || end === -1;
}
/** True when the value reads any of `names` through var(). */
export function refsAny(value: string, names: ReadonlySet<string>): boolean {
  for (const m of value.matchAll(/var\(\s*--([\w-]+)/gi)) if (names.has(m[1] ?? "")) return true;
  return false;
}
/** A declaration the gate must account for: a name in `colour` (see colourNames), a colour value, or a var() of such a name. */
export function isColorDecl(name: string, value: string, colour: ReadonlySet<string>): boolean {
  if (isTailwindInternal(name)) return false;
  return colour.has(name) || readCssColor(value, true) !== null || looksLikeColor(value) || refsAny(value, colour);
}
/**
 * The names the gate treats as colour: the manifest's, every custom property declared (anywhere) with a colour value,
 * and the closure of every name such a declaration reads through var(), fallbacks included (a lightness knob in
 * `hsl(0 0% var(--ink-l))` is a colour declaration too).
 */
export function colourNames(css: ParsedCss, named: ReadonlySet<string>): Set<string> {
  const reads = new Map<string, Set<string>>();
  const out = new Set(named);
  const decls = [...css.rules.flatMap((r) => r.decls), ...css.properties.map((p) => ({ prop: `--${p.name}`, value: p.decls.find((d) => d.prop === "initial-value")?.value ?? "" }))];
  for (const d of decls) {
    if (!d.prop.startsWith("--")) continue;
    const name = d.prop.slice(2);
    const set = reads.get(name) ?? new Set<string>();
    reads.set(name, set);
    for (const m of d.value.matchAll(/var\(\s*--([\w-]+)/gi)) set.add(m[1] ?? "");
    if (isColorDecl(name, d.value, named)) out.add(name);
  }
  const todo = [...out];
  for (let n = todo.pop(); n !== undefined; n = todo.pop())
    for (const r of reads.get(n) ?? [])
      if (!out.has(r) && !isTailwindInternal(r)) {
        out.add(r);
        todo.push(r);
      }
  return out;
}
/** A reasoned decision to leave a selector, a condition or `@import` out of the gate (a print sheet, a component's own scope). */
export type GateIgnore = { readonly selector?: string; readonly condition?: string; readonly reason: string };
export const condKey = (c: string): string => c.replace(/^@/, "").replace(/\s+/g, " ").trim().toLowerCase();
/** The ignore entries that are valid; a problem for each one without a reason or without a selector or condition. */
export function checkIgnores(ignores: readonly GateIgnore[] | undefined, problems: string[]): GateIgnore[] {
  const ok: GateIgnore[] = [];
  for (const g of ignores ?? []) {
    const what = g.selector ?? (g.condition !== undefined ? `@${condKey(g.condition)}` : "(nothing)");
    if (typeof g.reason !== "string" || g.reason.trim() === "") problems.push(`ignore: ${what} has no reason`);
    else if (typeof g.selector !== "string" && typeof g.condition !== "string") problems.push("ignore: an entry names neither a selector nor a condition");
    else ok.push(g);
  }
  return ok;
}

/** True when a valid ignore entry covers selector `i` of the rule (`byCondition`: only entries that name a condition). */
export function isIgnored(rule: CssRule, i: number, ignores: readonly GateIgnore[], byCondition = false): boolean {
  const sel = canonicalSelector(rule.selectors[i] ?? "");
  return ignores.some(
    (g) =>
      (g.selector === undefined || sel === canonicalSelector(g.selector)) &&
      (g.condition === undefined ? !byCondition : rule.conditions.some((c) => condKey(c) === condKey(g.condition ?? ""))),
  );
}

/** One problem per colour declaration of a rule with a selector that no measured state (or variant) took into account. */
export function unplacedProblems(css: ParsedCss, measured: ReadonlyMap<CssRule, ReadonlySet<number>>, colour: ReadonlySet<string>, ignores: readonly GateIgnore[], skippedConditions: boolean): string[] {
  const out: string[] = [];
  for (const rule of css.rules) {
    const left = rule.selectors.filter((_, i) => !measured.get(rule)?.has(i) && !isIgnored(rule, i, ignores));
    if (left.length === 0) continue;
    const sel = left.join(", ").slice(0, 120);
    const cond = rule.conditions.length > 0 ? ` under @${rule.conditions.join(" @")}` : "";
    const why = rule.conditions.length > 0 && skippedConditions ? "conditional rules are not measured (conditions: false)" : "no measured scope matches that selector";
    for (const d of rule.decls) {
      if (!d.prop.startsWith("--") || !isColorDecl(d.prop.slice(2), d.value, colour)) continue;
      out.push(`${rule.file}:${d.line}: ${sel}${cond} sets ${d.prop}, but ${why}; list the selector in a scope, or in ignore with a reason`);
    }
  }
  for (const d of css.skipped) {
    const name = d.prop.slice(2);
    const mapped = d.at === "theme" ? (TW_COLOUR_NS.exec(name)?.[1] ?? null) : null;
    if (mapped !== null && d.value === `var(--${mapped})`) continue; // the bridge's own mapping
    // a gated token set inside any skipped at-rule (an animation frame, a utility), or a Tailwind @theme colour that shadows the bridge's mapping of one
    const token = mapped !== null && colour.has(mapped) ? mapped : colour.has(name) ? name : null;
    if (token !== null) out.push(`${d.file}:${d.line}: @${d.at} sets ${d.prop}, which replaces the gated token --${token} where it applies, unmeasured; set the token in a scope's rule instead`);
    else if (isColorDecl(name, d.value, colour) && !ignores.some((g) => g.selector === `@${d.at}`))
      out.push(`${d.file}:${d.line}: ${d.prop} inside @${d.at} is a colour the gate does not measure; move it to a scope's rule, or ignore selector "@${d.at}" with a reason`);
  }
  for (const im of css.imports) {
    const at = `@${(/^@([\w-]+)/.exec(im.text)?.[1] ?? "import").toLowerCase()}`;
    if (ignores.some((g) => g.selector === at)) continue;
    if (at === "@import") out.push(`${im.file}:${im.line}: ${im.text} loads a stylesheet the gate cannot follow; pass the imported file in css, in cascade order (or ignore selector "@import" with a reason)`);
    else out.push(`${im.file}:${im.line}: ${im.text} loads code the gate cannot follow (it can set any token, even !important); ignore selector "${at}" with a reason once you know it sets no colour token`);
  }
  for (const p of css.properties) {
    const inherits = p.decls.find((d) => d.prop.toLowerCase() === "inherits")?.value.toLowerCase();
    const syntax = p.decls.find((d) => d.prop.toLowerCase() === "syntax")?.value.replace(/^(["'])(.*)\1$/, "$2").trim();
    if (colour.has(p.name) && inherits !== "true") out.push(`${p.file}:${p.line}: @property --${p.name} does not inherit (inherits: ${inherits ?? "missing"}), so every element below the scope shows its initial value, not the measured one`);
    if (colour.has(p.name) && syntax !== "*" && syntax?.toLowerCase() !== "<color>") out.push(`${p.file}:${p.line}: @property --${p.name} has syntax ${syntax ?? "missing"}, so a colour value is invalid there and the browser shows its initial value; use "<color>" or "*"`);
  }
  return out;
}
