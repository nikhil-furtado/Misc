// The judgements every value goes through, shared by the env reader and the secret resolver. Each answers with a
// reason that names the variable's condition, never its value. Type and length are judged before any pattern runs.

/** Longer values are refused before any pattern sees them (a hostile or corrupted environment cannot stall boot). */
export const MAX_VALUE_LENGTH = 65_536;

/** Values that mean "nobody set this": copied from an example file or a README, never a real value. */
const PLACEHOLDERS: readonly RegExp[] = [
  /^change[_ -]?me/i,
  /^replace[_ -]?me/i,
  /^your[_ -]/i,
  /^(?:<[^<>]{0,200}>|\[[^[\]]{0,200}\]|\$\{[^{}]{0,200}\})$/,
  /^(?:x{3,}|\*{3,}|\.{3,})$/i,
  /^(?:todo|tbd|placeholder|example|dummy|undefined|null|unset|fill[_ -]?me)$/i,
];

/**
 * Generic values that example files and tutorials commit as "secrets"; apps extend the list with the values their
 * own history committed (`denylist`). Compared case-insensitively after trimming.
 */
export const COMMITTED_DEV_VALUES: readonly string[] = [
  "secret", "password", "changeit", "development", "dev", "test", "admin", "letmein", "supersecret", "postgres", "root",
  "dev-secret", "dev_secret", "devsecret", "development-secret", "test-secret", "insecure", "not-a-secret", "pass", "randompassword",
];

/** A string, trimmed; undefined for anything else, blank included (an empty line in a .env file is not a value). */
export function present(raw: unknown): string | undefined {
  if (typeof raw !== "string") return undefined;
  const v = raw.length > MAX_VALUE_LENGTH ? raw : raw.trim();
  return v === "" ? undefined : v;
}

export function isPlaceholder(value: string): boolean {
  return value.length <= 512 && PLACEHOLDERS.some((p) => p.test(value.trim()));
}

/** Exact comparison (linear at any length), so a long committed key on the app's denylist is still refused. */
export function isCommittedDevValue(value: string, denylist: readonly string[] = []): boolean {
  const v = value.toLowerCase();
  return COMMITTED_DEV_VALUES.includes(v) || denylist.some((d) => d.trim().toLowerCase() === v);
}

/** Why a value cannot be used at all (any environment), or null. */
export function unusable(value: string): string | null {
  if (value.length > MAX_VALUE_LENGTH) return `is longer than ${MAX_VALUE_LENGTH} characters`;
  return isPlaceholder(value) ? "holds a placeholder, which counts as unset" : null;
}

/** Why a secret's value may not be used in production, or null: a committed development value or too short. */
export function weakSecret(value: string, minLength: number, denylist: readonly string[] = []): string | null {
  if (isCommittedDevValue(value, denylist)) return "holds a committed development value";
  const n = [...value].length;
  return n < minLength ? `is ${n} characters, under the minimum of ${minLength}` : null;
}

// Problems are collected, never thrown while reading; only the boot check (or a script that cannot run) refuses.
/** `message` starts with the variable's name and never contains its value. */
export type EnvProblem = { readonly key: string; readonly severity: "error" | "warning"; readonly message: string };

/** The boot refusal. `lines` name variables and conditions only, so the error is safe to print and to log. */
export class EnvError extends Error {
  override readonly name = "EnvError";
  readonly code = "ENV_REFUSED";
  readonly lines: readonly string[];
  constructor(lines: readonly string[]) {
    super(`environment refused: ${lines.join("; ")}`);
    this.lines = [...lines];
  }
}

const ENV_NAME = /^[A-Z][A-Z0-9_]{0,127}$/;

/** A name of a variable in `env`; anything else (a value a hook returned by mistake, upper-case or not) is not printed. */
export const nameOrMarker = (s: unknown, env: object): string => (typeof s === "string" && ENV_NAME.test(s) && Object.hasOwn(env, s) ? s : "[not a variable name]");
