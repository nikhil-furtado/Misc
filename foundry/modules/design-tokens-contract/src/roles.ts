// The colour roles of token contract v1. A theme defines every role in every mode it declares; the theme schema
// (`$defs.role`) carries the same list and a test keeps the two identical. Additive only after the contract freeze.

/** The contract version a theme file declares in its `contract` field. */
export const CONTRACT_VERSION = 1;

/** The modes a theme may declare. */
export const MODES = ["light", "dark"] as const;
export type Mode = (typeof MODES)[number];

/** The four state tones; each has a text step, a mark, a wash and a line. */
export const STATE_TONES = ["positive", "caution", "critical", "info"] as const;
export type StateTone = (typeof STATE_TONES)[number];

/** Roles by group, in contract order. */
export const ROLE_GROUPS = {
  surface: ["canvas", "surface-1", "surface-2", "surface-3", "surface-sunken", "surface-inverse", "on-inverse", "scrim"],
  ink: ["ink-1", "ink-2", "ink-3", "ink-4"],
  line: ["line-1", "line-2", "line-3", "line-ink", "ring"],
  signal: ["signal", "signal-hover", "signal-press", "signal-edge", "on-signal", "signal-ink", "signal-wash"],
  state: [
    "positive", "positive-mark", "positive-wash", "positive-line",
    "caution", "caution-mark", "caution-wash", "caution-line",
    "critical", "critical-mark", "critical-wash", "critical-line",
    "info", "info-mark", "info-wash", "info-line",
    "on-state",
  ],
  viz: [
    "viz-1", "viz-2", "viz-3", "viz-4", "viz-5", "viz-6", "viz-7", "viz-8",
    "viz-seq-1", "viz-seq-2", "viz-seq-3", "viz-seq-4",
    "viz-div-neg", "viz-div-mid", "viz-div-pos", "viz-grid", "viz-axis", "viz-context-1", "viz-context-2",
  ],
} as const;

export type RoleGroup = keyof typeof ROLE_GROUPS;
export type TokenRole = (typeof ROLE_GROUPS)[RoleGroup][number];

/** Every colour role of contract v1 (60), in group order. */
export const TOKEN_ROLES: readonly TokenRole[] = Object.freeze(
  (Object.keys(ROLE_GROUPS) as RoleGroup[]).flatMap((g): readonly TokenRole[] => ROLE_GROUPS[g]),
);

/** One resolved mode of a theme: a colour for every role. */
export type ThemeTokens = Readonly<Record<TokenRole, string>>;

const ROLE_SET: ReadonlySet<string> = new Set(TOKEN_ROLES);

/** True when `name` is a contract role. */
export function isTokenRole(name: unknown): name is TokenRole {
  return typeof name === "string" && ROLE_SET.has(name);
}

/**
 * The CSS reference to a role: `tokenVar("ink-1")` is `var(--ink-1)`. Throws on a name that is not a contract role,
 * so a typo fails where it is written instead of rendering an unset colour.
 */
export function tokenVar(role: TokenRole, fallback?: TokenRole): string {
  if (!isTokenRole(role)) throw new TypeError(`not a token role: ${JSON.stringify(String(role).slice(0, 40))}`);
  if (fallback === undefined) return `var(--${role})`;
  if (!isTokenRole(fallback)) throw new TypeError(`not a token role: ${JSON.stringify(String(fallback).slice(0, 40))}`);
  return `var(--${role}, var(--${fallback}))`;
}
