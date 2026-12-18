// The theme file shape (FRAMEWORK-SPEC 8.2, tools/schema/theme.schema.json) as far as the contract owns it: declared
// modes, a colour for every role in every declared mode, and colour values that cannot leave a CSS declaration.
// The JSON Schema validates the whole file; this check is the one the build and the gates run in code.
import { MODES, TOKEN_ROLES, isTokenRole, type Mode, type ThemeTokens, type TokenRole } from "./roles";

export interface ThemeModeFlags {
  readonly default?: boolean;
  readonly forced?: boolean;
}

/** A role's colour per mode. */
export type RoleValue = Readonly<Partial<Record<Mode, string>>>;

/** The parts of a theme file the contract reads (the file has more: language, scale, overrides). */
export interface ThemeFile {
  readonly id: string;
  readonly contract: number;
  readonly modes: Readonly<Partial<Record<Mode, ThemeModeFlags>>>;
  readonly color: Readonly<Partial<Record<TokenRole, RoleValue>>>;
  readonly [key: string]: unknown;
}

/**
 * A colour value a theme may hold: hex (3, 4, 6 or 8 digits) or one rgb()/rgba()/hsl()/hsla()/oklch() call with
 * plain arguments. Anchored and character-limited, because the value is written into a stylesheet: `red;}` or a
 * `url(` cannot pass. The same expression as the theme schema's `colorValue` (a test compares the two sources).
 */
export const COLOR_VALUE = /^(?:#(?:[0-9a-fA-F]{3,4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})|(?:rgb|rgba|hsl|hsla|oklch)\([-+0-9.%a-z ,/]{3,80}\))$/;

/** True for a string the contract accepts as a role colour. */
export function isColorValue(v: unknown): v is string {
  return typeof v === "string" && COLOR_VALUE.test(v);
}

const short = (v: unknown): string => (typeof v === "string" ? JSON.stringify(v.slice(0, 24)) : typeof v);

/** The modes a theme declares, default first. */
export function declaredModes(theme: Pick<ThemeFile, "modes">): Mode[] {
  const modes = MODES.filter((m) => theme.modes?.[m] !== undefined);
  return modes.sort((a, b) => Number(theme.modes[b]?.default === true) - Number(theme.modes[a]?.default === true));
}

/**
 * Everything wrong with a theme against the contract, as plain sentences (empty when it conforms): a mode set that
 * is not exactly one default, a forced mode beside another, a missing role in a declared mode, a value for a mode the
 * theme does not declare, an unknown role, or a value that is not a plain colour. Messages never echo more than 24
 * characters of a value.
 */
export function themeProblems(theme: unknown): string[] {
  const out: string[] = [];
  if (typeof theme !== "object" || theme === null) return ["the theme is not an object"];
  const t = theme as Partial<ThemeFile>;
  if (typeof t.id !== "string" || !/^[a-z][a-z0-9-]*$/.test(t.id)) out.push("id must be a lower-case slug");
  if (t.contract !== 1) out.push(`contract must be 1 (got ${short(t.contract)})`);
  if (typeof t.modes !== "object" || t.modes === null) return [...out, "modes is missing"];
  for (const k of Object.keys(t.modes)) if (!(MODES as readonly string[]).includes(k)) out.push(`unknown mode ${short(k)}`);
  const modes = MODES.filter((m) => t.modes?.[m] !== undefined);
  if (modes.length === 0) out.push("no mode is declared");
  const defaults = modes.filter((m) => t.modes?.[m]?.default === true);
  if (defaults.length !== 1) out.push(`exactly one mode must be the default (found ${defaults.length})`);
  if (modes.some((m) => t.modes?.[m]?.forced === true) && modes.length > 1) out.push("a forced mode must be the only mode");
  if (typeof t.color !== "object" || t.color === null) return [...out, "color is missing"];
  for (const k of Object.keys(t.color)) if (!isTokenRole(k)) out.push(`unknown role ${short(k)}`);
  for (const role of TOKEN_ROLES) {
    const v: unknown = (t.color as Record<string, unknown>)[role];
    if (typeof v !== "object" || v === null) {
      out.push(`role ${role} is missing`);
      continue;
    }
    for (const k of Object.keys(v)) if (!(MODES as readonly string[]).includes(k)) out.push(`role ${role} has an unknown mode ${short(k)}`);
    for (const m of MODES) {
      const c: unknown = (v as Record<string, unknown>)[m];
      if (!modes.includes(m)) {
        if (c !== undefined) out.push(`role ${role} has a ${m} value but the theme does not declare ${m}`);
      } else if (c === undefined) out.push(`role ${role} is missing in ${m}`);
      else if (!isColorValue(c)) out.push(`role ${role} in ${m} is not a plain colour value (${short(c)})`);
    }
  }
  return out;
}

/** A theme that failed `themeProblems`. The message lists at most five problems. */
export class ThemeContractError extends Error {
  readonly problems: readonly string[];
  constructor(problems: readonly string[]) {
    super(`theme does not meet token contract v1: ${problems.slice(0, 5).join("; ")}${problems.length > 5 ? ` (+${problems.length - 5} more)` : ""}`);
    this.name = "ThemeContractError";
    this.problems = Object.freeze([...problems]);
  }
}

/** One declared mode of a conforming theme as a flat role map. Throws ThemeContractError on any problem. */
export function resolveTheme(theme: unknown, mode: Mode): ThemeTokens {
  const problems = themeProblems(theme);
  const t = theme as ThemeFile;
  if (problems.length === 0 && t.modes[mode] === undefined) problems.push(`the theme does not declare ${mode}`);
  if (problems.length > 0) throw new ThemeContractError(problems);
  const out: Partial<Record<TokenRole, string>> = {};
  for (const role of TOKEN_ROLES) out[role] = t.color[role]?.[mode] ?? "";
  return Object.freeze(out as Record<TokenRole, string>);
}
