// cn(): class merging that knows the token contract. No React and no "use client": server components call it too.
//
// tailwind-merge resolves conflicts by prefix. Out of the box it reads an unknown `text-*` class as a colour, so a
// custom size followed by a colour token (`text-step-n2 text-critical`) is one group and the size is silently dropped.
// Every size, colour, spacing step, radius, shadow and font name the kit uses is therefore registered, and the
// registry is generated from the token contract's own tables so a new step cannot desync the merge config.
import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";
import { ALIASES, FONT_ROLES, RADIUS, SHADOW, SPACE, TOKEN_ROLES, TYPE_STEPS } from "../../design-tokens-contract/src";

export type { ClassValue };

/** What the merge must know about: utility suffixes per theme group, plus optional extra groups. */
export interface CnScale {
  /** Font-size names: `text-<name>`. */
  readonly textSizes?: readonly string[];
  /** Colour names: `text-<name>`, `bg-<name>`, `border-<name>` ... */
  readonly colors?: readonly string[];
  /** Spacing names: `p-<name>`, `gap-<name>` ... */
  readonly spacing?: readonly string[];
  /** Radius names: `rounded-<name>`. */
  readonly radius?: readonly string[];
  /** Shadow names: `shadow-<name>`. */
  readonly shadows?: readonly string[];
  /** Font family names: `font-<name>`. */
  readonly fonts?: readonly string[];
  /** Voice utilities (whole class names) that set size, family, weight, leading and tracking at once. */
  readonly voices?: readonly string[];
  /** Extra class groups: group id -> whole class names that replace each other. */
  readonly extraGroups?: Readonly<Record<string, readonly string[]>>;
  /** Group id -> group ids a later class of that group removes. */
  readonly conflicts?: Readonly<Record<string, readonly string[]>>;
}

/** The groups a later voice utility replaces. A later size or weight does not remove a voice (one direction only). */
export const VOICE_CONFLICTS = ["font-size", "font-family", "font-weight", "leading", "tracking", "text-transform", "font-stretch"] as const;

const NAME = /^[a-z0-9][a-z0-9-]*$/;

/**
 * Utility names of a type scale: `textSizesFromScale(TYPE_STEPS)` is `["step-n2", "step-n1", "step-0", ...]`, the
 * names the Tailwind bridge declares (`--text-step-n2`). A leading minus becomes `n`, because a class cannot hold one.
 */
export function textSizesFromScale(scale: Readonly<Record<string, unknown>> | readonly string[], prefix = "step"): string[] {
  const keys = Array.isArray(scale) ? [...(scale as readonly string[])] : Object.keys(scale);
  return keys.map((k) => {
    const name = k.startsWith("-") ? `n${k.slice(1)}` : k;
    return prefix ? `${prefix}-${name}` : name;
  });
}

/** The token contract's names: the scale the default `cn` is built from. */
export const CONTRACT_SCALE: Required<Pick<CnScale, "textSizes" | "colors" | "spacing" | "radius" | "shadows" | "fonts">> = Object.freeze({
  textSizes: textSizesFromScale(TYPE_STEPS),
  colors: [...TOKEN_ROLES, ...Object.keys(ALIASES)],
  spacing: Object.keys(SPACE),
  radius: Object.keys(RADIUS),
  shadows: Object.keys(SHADOW),
  fonts: Object.keys(FONT_ROLES),
});

function names(label: string, list: readonly string[] | undefined): string[] {
  const out = [...(list ?? [])];
  for (const n of out) {
    if (typeof n !== "string" || !NAME.test(n)) throw new TypeError(`createCn: ${label} name ${JSON.stringify(String(n).slice(0, 40))} is not a class suffix`);
  }
  return out;
}

// Prefixes that take a colour. A colour name is registered for all of them at once, so it must not already mean
// something else under any of them (text-lg, border-2, bg-cover, ring-inset).
const COLOUR_PREFIXES = ["text", "bg", "border", "outline", "ring", "fill", "stroke", "decoration", "shadow", "divide", "accent", "caret", "from"] as const;
const PROBE = "zz-colour-probe";

/**
 * The first class the colour registration takes from another utility, or undefined. Registering colours may only add:
 * a name another utility already owns (text-lg, border-2, bg-cover) would be read as a colour and that utility dropped
 * beside any colour. A class the registration changes is taken when, without it, the class belongs to a known group
 * (tailwind-merge collapses a known class repeated twice and keeps an unknown one twice). Under tailwind-merge 3.7 an
 * unregistered name already reads as a colour, so for an accepted name the registration is defensive: it keeps the
 * names colours if a later version narrows that default, and then changes merges without taking anything.
 */
function takenByColours(before: (c: string) => string, after: (c: string) => string, colors: readonly string[]): string | undefined {
  for (const p of COLOUR_PREFIXES) {
    const all = [...colors.map((c) => `${p}-${c}`), `${p}-${PROBE}`].join(" ");
    if (before(all) === after(all)) continue; // one merge per prefix in the usual case: nothing changed
    for (const c of colors) {
      const cls = `${p}-${c}`;
      const pair = `${cls} ${p}-${PROBE}`;
      if (before(pair) !== after(pair) && before(`${cls} ${cls}`) === cls) return cls;
    }
  }
  return undefined;
}

/**
 * A `cn` that knows `scale`. Throws a TypeError when one name is both a text size and a colour, because
 * `text-<name>` could then only ever mean one of them and the other would be dropped without a word, and when a colour
 * is named like another utility (a t-shirt size, `base`, a number, a keyword such as `none` or `cover`).
 */
export function createCn(scale: CnScale = {}): (...inputs: ClassValue[]) => string {
  const textSizes = names("text size", scale.textSizes);
  const colors = names("colour", scale.colors);
  const clash = textSizes.find((n) => colors.includes(n));
  if (clash !== undefined) throw new TypeError(`createCn: "${clash}" is both a text size and a colour; text-${clash} would be ambiguous`);
  const voices = names("voice", scale.voices);
  const classGroups: Record<string, string[]> = {};
  for (const [id, list] of Object.entries(scale.extraGroups ?? {})) classGroups[id] = names(`group ${id}`, list);
  const conflicts: Record<string, string[]> = {};
  for (const [id, list] of Object.entries(scale.conflicts ?? {})) conflicts[id] = [...list];
  if (voices.length > 0) {
    classGroups["voice"] = voices;
    conflicts["voice"] = [...new Set([...(conflicts["voice"] ?? []), ...VOICE_CONFLICTS])];
  }
  const theme = {
    text: textSizes,
    spacing: names("spacing", scale.spacing),
    radius: names("radius", scale.radius),
    shadow: names("shadow", scale.shadows),
    font: names("font", scale.fonts),
  };
  const twMerge = extendTailwindMerge<string, string>({ extend: { theme: { ...theme, color: colors }, classGroups, conflictingClassGroups: conflicts } });
  if (colors.length > 0) {
    const withoutColours = extendTailwindMerge<string, string>({ extend: { theme, classGroups, conflictingClassGroups: conflicts } });
    const stolen = takenByColours(withoutColours, twMerge, colors);
    if (stolen !== undefined) throw new TypeError(`createCn: colour name in ${stolen} already means another utility; rename the colour token`);
  }
  return (...inputs: ClassValue[]): string => twMerge(clsx(inputs));
}

/** Merge class names with conflict resolution that knows every token of the contract. */
export const cn: (...inputs: ClassValue[]) => string = createCn(CONTRACT_SCALE);
