// The machine-readable contract (contract/tokens.manifest.json): what non-TypeScript readers (the token build, the
// lint, the specimen page, the gates) load instead of importing this module. `contractManifest()` builds it from the
// TypeScript tables; a test keeps the committed JSON byte-for-byte equal to it.
import { PAIRS, REGRESSIONS, GLASS_TEXT, VIZ_RULES } from "./pairs";
import { CONTRACT_VERSION, MODES, ROLE_GROUPS, TOKEN_ROLES, type TokenRole } from "./roles";
import { BREAKPOINTS, ELEVATION_TINT, GLASS, REDUCED_MOTION, SCALES, scaleVar, type ScaleName } from "./scales";

/**
 * The shadcn-style alias block: library variable -> contract role. Declared on every mode scope (never only on
 * :root), because a custom property that holds var() is resolved where it is declared and inherited as a value.
 */
export const ALIASES = Object.freeze({
  background: "canvas",
  foreground: "ink-1",
  card: "surface-1",
  "card-foreground": "ink-1",
  popover: "surface-1",
  "popover-foreground": "ink-1",
  primary: "signal",
  "primary-foreground": "on-signal",
  secondary: "surface-2",
  "secondary-foreground": "ink-1",
  muted: "surface-2",
  "muted-foreground": "ink-3",
  accent: "surface-2",
  "accent-foreground": "ink-1",
  destructive: "critical",
  "destructive-foreground": "on-state",
  border: "line-1",
  input: "line-3",
  "chart-1": "viz-1",
  "chart-2": "viz-2",
  "chart-3": "viz-3",
  "chart-4": "viz-4",
  "chart-5": "viz-5",
} as const satisfies Record<string, TokenRole>);

/**
 * The variables declared on every mode scope besides the roles and aliases: they differ per mode or hold var() of
 * something that does (the elevation shadows read the mode's tints).
 */
export const MODE_SCOPE_VARS = [
  "--shadow-ambient", "--shadow-key", "--grain-opacity", "--shadow-1", "--shadow-2", "--shadow-3", "--shadow-overlay",
] as const;

/** The contract as plain JSON data. */
export function contractManifest() {
  return {
    contract: CONTRACT_VERSION,
    modes: [...MODES],
    roles: [...TOKEN_ROLES],
    groups: Object.fromEntries(Object.entries(ROLE_GROUPS).map(([g, rs]) => [g, [...rs]])),
    aliases: { ...ALIASES },
    scales: Object.fromEntries(
      (Object.keys(SCALES) as ScaleName[]).map((s) => [s, Object.fromEntries(SCALES[s].keys.map((k) => [k, scaleVar(s, k)]))]),
    ),
    breakpoints: { ...BREAKPOINTS },
    modeScopeVars: [...MODE_SCOPE_VARS],
    elevationTint: ELEVATION_TINT,
    reducedMotion: REDUCED_MOTION,
    glass: { ...GLASS, text: GLASS_TEXT },
    pairs: PAIRS.map((p) => ({ ...p })),
    vizRules: { ...VIZ_RULES, slotOrder: [...VIZ_RULES.slotOrder] },
    regressions: { ...REGRESSIONS },
  };
}
