// The only file that reads or writes the process environment. Every other file takes a source record as a
// parameter, so a test can hand in its own and nothing reads DATABASE_URL behind the caller's back.
import type { EnvSource } from "../../core-config-env/src/index";

export type DbMode = "pglite" | "postgres";

export interface TestEnv {
  /** DB_MODE: pglite (the default) or postgres. Any other value is an error, never a silent fallback. */
  readonly dbMode: DbMode;
  /** FOUNDRY_PG_URL: the real Postgres 16 the postgres mode connects to (set by pg-sandbox's with-pg). */
  readonly pgUrl: string | undefined;
  /** FOUNDRY_REQUIRE_PG=1: a skipped Postgres leg becomes a failure. */
  readonly requirePg: boolean;
  /** FOUNDRY_PG_ALLOW_REMOTE=<reason>: the one deliberate way to point the harness at a non-local server. */
  readonly allowRemote: string | undefined;
  /** FOUNDRY_KEEP_TMP=1: leave temporary folders in place for a post-mortem. */
  readonly keepTmp: boolean;
}

const blank = (v: string | undefined): string | undefined => (v === undefined || v.trim() === "" ? undefined : v.trim());

/** The process environment, for callers that do not pass their own record. */
export const processEnv = (): EnvSource => process.env;

export function readTestEnv(source: EnvSource = processEnv()): TestEnv {
  const mode = blank(source["DB_MODE"]) ?? "pglite";
  if (mode !== "pglite" && mode !== "postgres") throw new Error(`DB_MODE must be pglite or postgres (got an unknown mode)`);
  return {
    dbMode: mode,
    pgUrl: blank(source["FOUNDRY_PG_URL"]),
    requirePg: blank(source["FOUNDRY_REQUIRE_PG"]) === "1",
    allowRemote: blank(source["FOUNDRY_PG_ALLOW_REMOTE"]),
    keepTmp: blank(source["FOUNDRY_KEEP_TMP"]) === "1",
  };
}

/** The current TZ variable (undefined when unset). */
export function currentTz(): string | undefined {
  return process.env["TZ"];
}

/** Set (or, with undefined, remove) TZ. Node re-reads the zone on assignment. */
export function setTz(zone: string | undefined): void {
  if (zone === undefined) delete process.env["TZ"];
  else process.env["TZ"] = zone;
}
