// The production guard. An embedded PGlite database lives in a directory (or in memory) that a production host wipes on
// every restart, so a production process that cannot reach Postgres must refuse to start, never fall back.
import { assertNotProduction, EnvError, type EnvSource } from "../../core-config-env/src/index";
import { dbSettings } from "./env";

const NO_URL =
  "DATABASE_URL is required in production and staging: refusing to run on an embedded PGlite database whose data is lost on restart (ALLOW_PGLITE_IN_PROD=true is only for a throwaway demo)";

/**
 * True when this process must be treated as production for the database: APP_ENV production or staging, a platform
 * signal, an unreadable APP_ENV, or APP_ENV unset beside NODE_ENV=production (NODE_ENV can only make it stricter).
 */
export function isProductionLike(env: EnvSource): boolean {
  try {
    assertNotProduction(env, "an embedded database");
    return false;
  } catch {
    return true;
  }
}

/** Throws EnvError (naming variables only) when an embedded PGlite database is not allowed in this process. */
export function assertEmbeddedAllowed(env: EnvSource): void {
  if (!isProductionLike(env)) return;
  if (dbSettings(env).allowPgliteInProd) return;
  throw new EnvError([NO_URL]);
}

/**
 * A BootHook for core-config-env's assertBoot: the names (never values) of variables that refuse boot. Outside
 * production nothing; in a production-like process an unreadable setting, and DATABASE_URL when it is unset, blank or
 * a placeholder, unless ALLOW_PGLITE_IN_PROD=true.
 */
export function dbBootProblems(env: EnvSource): readonly string[] {
  if (!isProductionLike(env)) return [];
  const s = dbSettings(env);
  return s.url === undefined && !s.allowPgliteInProd ? [...s.problems, "DATABASE_URL"] : s.problems;
}

/** The boot check for the database: throws EnvError naming each variable from dbBootProblems. */
export function assertProductionSafe(env: EnvSource): void {
  const names = dbBootProblems(env);
  if (names.length > 0) throw new EnvError(names.map((n) => (n === "DATABASE_URL" ? NO_URL : `${n} could not be read`)));
}
