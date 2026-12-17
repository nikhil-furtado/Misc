// The one input every emitter reads: a resolved theme. Contract roles come from a theme file (or a DTCG document);
// extension tokens are extra colours an app adds beside the contract (a second spot colour, a brand tint). Extension
// names are checked here, once, so no emitter can ever write a variable that overwrites a role, an alias or a
// mode-scope variable of the contract.
import { MODES, TOKEN_ROLES, ThemeContractError, contractManifest, isTokenRole, themeProblems, type Mode, type ThemeFile, type TokenRole } from "../../design-tokens-contract/src/index";
import { parseColor } from "../../design-color-science/src/index";

/** A colour per declared mode. */
export type ModeValues = Readonly<Partial<Record<Mode, string>>>;

/** Flags of a declared mode, as in the theme file. */
export type ModeFlags = { readonly default?: boolean; readonly forced?: boolean };

/** A contrast requirement on an extension token (`fg` is the extension; `bg` a role or another extension). */
export type ExtensionPair = { readonly fg: string; readonly bg: string; readonly min: number; readonly purpose: string };

/** Font families by role (from the theme's language.fonts); PDF targets still need the font files themselves. */
export type ThemeFonts = { readonly ui?: string; readonly display?: string; readonly mono?: string };

/** What every emitter reads. Built by `resolveSource` (theme file) or `readDtcg` (DTCG JSON). */
export interface ResolvedTheme {
  readonly id: string;
  readonly contract: 1;
  readonly modes: Readonly<Partial<Record<Mode, ModeFlags>>>;
  readonly color: Readonly<Record<TokenRole, ModeValues>>;
  readonly extensions: Readonly<Record<string, ModeValues>>;
  readonly extensionPairs: readonly ExtensionPair[];
  readonly fonts?: ThemeFonts;
}

/** A failure of the token build. `code` says which rule; the message never echoes more than 24 characters of a value. */
export class TokenBuildError extends Error {
  readonly code: "alias-cycle" | "alias-depth" | "alias-missing" | "reserved-name" | "bad-name" | "bad-value" | "bad-document" | "bad-option";
  readonly path: string;
  constructor(code: TokenBuildError["code"], path: string, message: string) {
    super(message);
    this.name = "TokenBuildError";
    this.code = code;
    this.path = path;
  }
}

/** Short, safe rendering of an unknown value for an error message. */
export const short = (v: unknown): string => (typeof v === "string" ? JSON.stringify(v.slice(0, 24)) : typeof v);

/**
 * Custom properties the contract's stylesheet declares that its data names nowhere else (the radius base and the
 * glass knobs), plus `color-scheme`, which an extension name must never shadow. A test reads the contract's
 * tokens.css and fails when a variable it declares is not reserved.
 */
const STYLESHEET_ONLY = ["radius", "glass-blur", "glass-opacity", "color-scheme"];

/**
 * Names no extension may take, built from the contract's own data so a contract change cannot drift past it: every
 * role, every alias key (`secondary`, `primary`, `chart-1` ...), every mode-scope variable (shadow tints, grain,
 * elevations) and every scale variable (`font-ui`, `radius-md`, `space-xs`, `step-0`, `z-modal`, `duration-base`,
 * `ease-standard`, `row-h` ...). An extension called `secondary` would write `--secondary: #...` and overwrite the alias.
 */
export const RESERVED_NAMES: ReadonlySet<string> = (() => {
  const c = contractManifest();
  const bare = (v: string): string => v.replace(/^--/, "");
  const scales = Object.values(c.scales).flatMap((s) => Object.values(s as Record<string, string>));
  return new Set([...c.roles, ...Object.keys(c.aliases), ...c.modeScopeVars.map(bare), ...scales.map(bare), ...STYLESHEET_ONLY]);
})();

/** A theme id: the contract's lower-case slug, at most 64 characters (it is written into CSS, Dart and JS comments). */
export const THEME_ID = /^[a-z][a-z0-9-]{0,63}$/;

const SLUG = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/;

/** Throws unless `name` can be an extension token: a lower-case slug of at most 40 characters that is not reserved. */
export function assertExtensionName(name: string, path = name): void {
  if (typeof name !== "string" || name.length > 40 || !SLUG.test(name)) throw new TokenBuildError("bad-name", path, `extension name ${short(name)} must be a lower-case slug of at most 40 characters`);
  if (RESERVED_NAMES.has(name) || name.startsWith("tw-")) throw new TokenBuildError("reserved-name", path, `extension name ${short(name)} is reserved by the token contract (a role, an alias, a mode-scope variable or Tailwind's tw- prefix); rename it`);
}

/**
 * A colour value an emitter may write: the contract's anchored colour literal (hex, rgb, hsl, oklch) that the colour
 * reader can also read, so nothing can leave its CSS declaration and nothing unreadable reaches an output.
 */
export function assertColorValue(value: unknown, path: string): string {
  if (typeof value !== "string" || !COLOR_VALUE.test(value) || parseColor(value) === null) {
    throw new TokenBuildError("bad-value", path, `${path} is not a plain colour value (${short(value)})`);
  }
  return value;
}

/** The contract's anchored colour literal (the same expression as the theme schema's colorValue; a test compares). */
export const COLOR_VALUE = /^(?:#(?:[0-9a-fA-F]{3,4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})|(?:rgb|rgba|hsl|hsla|oklch)\([-+0-9.%a-z ,/]{3,80}\))$/;

/** Declared modes, default first. */
export function modesOf(theme: Pick<ResolvedTheme, "modes">): Mode[] {
  const ms = MODES.filter((m) => theme.modes[m] !== undefined);
  return ms.sort((a, b) => Number(theme.modes[b]?.default === true) - Number(theme.modes[a]?.default === true));
}

/** The default mode. */
export const defaultMode = (theme: Pick<ResolvedTheme, "modes">): Mode => modesOf(theme)[0] ?? "light";

/** Every colour token of the theme (roles then extensions), in emit order. */
export function tokenNames(theme: ResolvedTheme): string[] {
  return [...TOKEN_ROLES, ...Object.keys(theme.extensions)];
}

/** The value of a role or extension in a mode (empty string when absent). */
export function valueOf(theme: ResolvedTheme, name: string, mode: Mode): string {
  const v = isTokenRole(name) ? theme.color[name]?.[mode] : theme.extensions[name]?.[mode];
  return v ?? "";
}

export type SourceExtras = { readonly extensions?: Readonly<Record<string, ModeValues>>; readonly extensionPairs?: readonly ExtensionPair[] };

/**
 * A theme file (token contract v1) as a ResolvedTheme. The contract's `themeProblems` runs first; extensions are
 * checked for names, modes, values and pairs. Throws ThemeContractError or TokenBuildError.
 */
export function resolveSource(theme: ThemeFile, extras: SourceExtras = {}): ResolvedTheme {
  const problems = themeProblems(theme);
  if (problems.length > 0) throw new ThemeContractError(problems);
  const modes: Partial<Record<Mode, ModeFlags>> = {};
  for (const m of MODES) {
    const f = theme.modes[m];
    if (f !== undefined) modes[m] = { ...(f.default === true ? { default: true } : {}), ...(f.forced === true ? { forced: true } : {}) };
  }
  const color = {} as Record<TokenRole, ModeValues>;
  for (const role of TOKEN_ROLES) color[role] = { ...theme.color[role] };
  const lang = theme["language"] as { fonts?: Record<string, unknown> } | undefined;
  const fonts = fontsOf(lang?.fonts);
  return checkResolved({ id: theme.id, contract: 1, modes, color, extensions: { ...(extras.extensions ?? {}) }, extensionPairs: [...(extras.extensionPairs ?? [])], ...(fonts ? { fonts } : {}) });
}

function fontsOf(f: Record<string, unknown> | undefined): ThemeFonts | undefined {
  if (typeof f !== "object" || f === null) return undefined;
  const out: { ui?: string; display?: string; mono?: string } = {};
  for (const k of ["ui", "display", "mono"] as const) {
    const v = f[k];
    if (typeof v === "string" && v.trim() !== "") out[k] = v.trim();
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

/** Validate a ResolvedTheme built by hand or by a reader; returns it frozen. Throws on the first problem. */
export function checkResolved(t: ResolvedTheme): ResolvedTheme {
  if (typeof t.id !== "string" || !THEME_ID.test(t.id)) throw new TokenBuildError("bad-name", "id", `theme id ${short(t.id)} must be a lower-case slug of at most 64 characters`);
  const ms = modesOf(t);
  if (ms.length === 0) throw new TokenBuildError("bad-document", "modes", "no mode is declared");
  for (const role of TOKEN_ROLES) for (const m of ms) assertColorValue(t.color[role]?.[m], `color.${role}.${m}`);
  for (const [name, values] of Object.entries(t.extensions)) {
    assertExtensionName(name, `extensions.${name}`);
    for (const m of ms) assertColorValue(values[m], `extensions.${name}.${m}`);
    for (const k of Object.keys(values)) if (!ms.includes(k as Mode)) throw new TokenBuildError("bad-document", `extensions.${name}.${k}`, `extension ${name} has a value for an undeclared mode ${short(k)}`);
  }
  for (const p of t.extensionPairs) {
    if (!Object.hasOwn(t.extensions, p.fg)) throw new TokenBuildError("bad-document", `pairs.${p.fg}`, `pair foreground ${short(p.fg)} is not an extension token`);
    if (!isTokenRole(p.bg) && !Object.hasOwn(t.extensions, p.bg)) throw new TokenBuildError("bad-document", `pairs.${p.fg}`, `pair background ${short(p.bg)} is not a token`);
    if (!(typeof p.min === "number" && p.min >= 1 && p.min <= 21)) throw new TokenBuildError("bad-document", `pairs.${p.fg}`, "pair minimum must be a ratio between 1 and 21");
  }
  return Object.freeze(t);
}
