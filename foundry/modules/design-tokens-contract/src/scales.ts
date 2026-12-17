// The non-colour scales of token contract v1 and their reference values (the foundry-plain theme uses them as is).
// Every scale has a fixed key list; a theme may change values, never keys. The CSS custom property of each key is
// given by `scaleVar`, and `css/tokens.css` declares exactly these names (a test parses it).
import type { Mode, TokenRole } from "./roles";

/** Fluid space steps, 320px to 1280px viewports. */
export const SPACE = {
  "3xs": "clamp(0.25rem, 0.23rem + 0.1vw, 0.31rem)",
  "2xs": "clamp(0.5rem, 0.46rem + 0.21vw, 0.63rem)",
  xs: "clamp(0.75rem, 0.7rem + 0.26vw, 0.94rem)",
  s: "clamp(1rem, 0.93rem + 0.36vw, 1.25rem)",
  m: "clamp(1.5rem, 1.39rem + 0.52vw, 1.88rem)",
  l: "clamp(2rem, 1.86rem + 0.73vw, 2.5rem)",
  xl: "clamp(3rem, 2.79rem + 1.04vw, 3.75rem)",
  "2xl": "clamp(4rem, 3.72rem + 1.46vw, 5rem)",
  "3xl": "clamp(6rem, 5.58rem + 2.08vw, 7.5rem)",
} as const;

/** Fluid type steps -2 to 5 plus two display sizes (ratio 1.2 at 320px to 1.25 at 1280px). */
export const TYPE_STEPS = {
  "-2": "clamp(0.69rem, 0.68rem + 0.07vw, 0.72rem)",
  "-1": "clamp(0.83rem, 0.81rem + 0.12vw, 0.9rem)",
  "0": "clamp(1rem, 0.96rem + 0.21vw, 1.13rem)",
  "1": "clamp(1.2rem, 1.13rem + 0.33vw, 1.41rem)",
  "2": "clamp(1.44rem, 1.33rem + 0.53vw, 1.76rem)",
  "3": "clamp(1.73rem, 1.56rem + 0.81vw, 2.2rem)",
  "4": "clamp(2.07rem, 1.84rem + 1.18vw, 2.75rem)",
  "5": "clamp(2.49rem, 2.16rem + 1.67vw, 3.43rem)",
  "display-l": "clamp(2.99rem, 2.53rem + 2.29vw, 4.29rem)",
  "display-xl": "clamp(3.58rem, 2.96rem + 3.13vw, 5.36rem)",
} as const;

/** The three font roles. Themes name families; these neutral stacks need no font package. */
export const FONT_ROLES = {
  ui: "ui-sans-serif, system-ui, sans-serif",
  display: "ui-sans-serif, system-ui, sans-serif",
  mono: "ui-monospace, monospace",
} as const;

/** Radius steps; control, card and overlay are the semantic names components use. */
export const RADIUS = {
  sm: "4px",
  md: "6px",
  lg: "10px",
  pill: "999px",
  control: "var(--radius-sm)",
  card: "var(--radius-md)",
  overlay: "var(--radius-lg)",
} as const;

/**
 * Elevation. `none` is for in-flow content (cards on the page carry a border, not a shadow); 1 to 3 and overlay are
 * two layers each, ambient plus key, coloured by the per-mode tints below so they follow the theme.
 */
export const SHADOW = {
  none: "none",
  "1": "0 1px 2px -1px var(--shadow-ambient), 0 1px 3px 0 var(--shadow-key)",
  "2": "0 2px 4px -2px var(--shadow-ambient), 0 8px 20px -8px var(--shadow-key)",
  "3": "0 4px 8px -4px var(--shadow-ambient), 0 18px 40px -16px var(--shadow-key)",
  overlay: "0 4px 12px -4px var(--shadow-ambient), 0 24px 56px -16px var(--shadow-key)",
} as const;

/** The per-mode colours of the two shadow layers: a role mixed with transparent at a percentage. */
export const ELEVATION_TINT: Readonly<Record<Mode, { readonly base: TokenRole; readonly ambient: number; readonly key: number }>> = {
  light: { base: "ink-1", ambient: 6, key: 14 },
  dark: { base: "surface-sunken", ambient: 50, key: 70 },
};

/** Row height, control height and cell padding in px per density. */
export const DENSITY = {
  compact: { "row-h": 28, "ctl-h": 28, "cell-x": 10 },
  default: { "row-h": 32, "ctl-h": 32, "cell-x": 12 },
  comfortable: { "row-h": 40, "ctl-h": 36, "cell-x": 16 },
} as const;
export type Density = keyof typeof DENSITY;

/** Durations and easings. Under prefers-reduced-motion every duration is 0ms (REDUCED_MOTION). */
export const MOTION = {
  "duration-fast": "120ms",
  "duration-base": "200ms",
  "duration-slow": "320ms",
  "ease-standard": "cubic-bezier(0.2, 0, 0, 1)",
  "ease-emphasis": "cubic-bezier(0.05, 0.7, 0.1, 1)",
} as const;

/** The reduced-motion contract: what every duration becomes under `prefers-reduced-motion: reduce`. */
export const REDUCED_MOTION = { duration: "0ms" } as const;

/** Stacking order. */
export const Z = { base: 0, sticky: 10, overlay: 40, modal: 50, toast: 60 } as const;

/** Viewport breakpoints (min-width). Media queries cannot read custom properties, so these are literal. */
export const BREAKPOINTS = { sm: "40rem", md: "48rem", lg: "64rem", xl: "80rem", "2xl": "96rem" } as const;

/** Glass: surface-1 at this opacity with this blur, opaque wherever blur or transparency is unavailable or reduced. */
export const GLASS = { surface: "surface-1", opacity: 0.82, blurPx: 12, saturate: 1.4 } as const;

/** The scales and the CSS custom property prefix of each. */
export const SCALES = {
  space: { keys: Object.keys(SPACE), prefix: "space" },
  type: { keys: Object.keys(TYPE_STEPS), prefix: "step" },
  font: { keys: Object.keys(FONT_ROLES), prefix: "font" },
  radius: { keys: Object.keys(RADIUS), prefix: "radius" },
  shadow: { keys: Object.keys(SHADOW), prefix: "shadow" },
  density: { keys: Object.keys(DENSITY.default), prefix: "" },
  motion: { keys: Object.keys(MOTION), prefix: "" },
  z: { keys: Object.keys(Z), prefix: "z" },
} as const;
export type ScaleName = keyof typeof SCALES;

/** The custom property of a scale key: `scaleVar("space", "m")` is `--space-m`, `scaleVar("motion", "ease-standard")` is `--ease-standard`. */
export function scaleVar(scale: ScaleName, key: string): string {
  const s = SCALES[scale];
  if (!(s.keys as readonly string[]).includes(key)) throw new TypeError(`${scale} has no key ${JSON.stringify(key.slice(0, 40))}`);
  return s.prefix ? `--${s.prefix}-${key}` : `--${key}`;
}

/** Every scale custom property tokens.css declares on :root (breakpoints are not custom properties). */
export function scaleVars(): string[] {
  return (Object.keys(SCALES) as ScaleName[]).flatMap((s) => SCALES[s].keys.map((k) => scaleVar(s, k)));
}
