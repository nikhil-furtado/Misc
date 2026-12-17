// What the gate must not let pass unmeasured. `looksLikeColor` says a value is a colour even when the colour reader
// cannot read it (color-mix(), lab(), light-dark(), a named colour): such a token is reported, never skipped.
// `unplacedProblems` walks every parsed rule after measuring and reports each colour declaration that no measured
// scope took into account (a selector no scope describes, `*`, `body`, a descendant, a condition left out), with
// file:line, unless an explicit ignore entry with a reason names its selector or condition.
import { readCssColor } from "./cascade";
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

/** True when the whole value is a colour: a `#` literal, a colour function, a named or system colour. */
export function looksLikeColor(value: string | null): boolean {
  if (value === null) return false;
  const v = value.trim().toLowerCase();
  if (v.startsWith("#")) return true;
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

/** A declaration the gate must account for: a name the manifest uses, a colour value, or a var() of such a name. */
export function isColorDecl(name: string, value: string, named: ReadonlySet<string>): boolean {
  if (isTailwindInternal(name)) return false;
  return named.has(name) || readCssColor(value) !== null || looksLikeColor(value) || refsAny(value, named);
}

/** A reasoned decision to leave a selector or a condition out of the gate (a print sheet, a component's own scope). */
export interface GateIgnore {
  readonly selector?: string;
  readonly condition?: string;
  readonly reason: string;
}

const condKey = (c: string): string => c.replace(/^@/, "").replace(/\s+/g, " ").trim().toLowerCase();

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

/** True when a valid ignore entry covers the rule (its selector is one of the rule's, its condition one of the rule's). */
export function isIgnored(rule: CssRule, ignores: readonly GateIgnore[]): boolean {
  return ignores.some(
    (g) =>
      (g.selector === undefined || rule.selectors.some((s) => canonicalSelector(s) === canonicalSelector(g.selector ?? ""))) &&
      (g.condition === undefined || rule.conditions.some((c) => condKey(c) === condKey(g.condition ?? ""))),
  );
}

/** One problem per colour declaration of a rule that no measured scope (or variant) took into account. */
export function unplacedProblems(css: ParsedCss, measured: ReadonlySet<CssRule>, named: ReadonlySet<string>, ignores: readonly GateIgnore[], skippedConditions: boolean): string[] {
  const out: string[] = [];
  for (const rule of css.rules) {
    if (measured.has(rule) || isIgnored(rule, ignores)) continue;
    const sel = rule.selectors.join(", ").slice(0, 120);
    const cond = rule.conditions.length > 0 ? ` under @${rule.conditions.join(" @")}` : "";
    const why = rule.conditions.length > 0 && skippedConditions ? "conditional rules are not measured (conditions: false)" : "no measured scope matches that selector";
    for (const d of rule.decls) {
      if (!d.prop.startsWith("--") || !isColorDecl(d.prop.slice(2), d.value, named)) continue;
      out.push(`${rule.file}:${d.line}: ${sel}${cond} sets ${d.prop}, but ${why}; list the selector in a scope, or in ignore with a reason`);
    }
  }
  return out;
}
