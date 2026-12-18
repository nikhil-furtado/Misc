// The only file that reads or writes the process environment. Every other file takes a source record as a
// parameter, so a test can hand in its own and nothing reads DATABASE_URL behind the caller's back.
import type { EnvSource } from "../../core-config-env/src/index";

export type DbMode = "pglite" | "postgres";

export interface TestEnv {
  readonly dbMode: DbMode; // DB_MODE: pglite (default) or postgres; anything else is an error, never a fallback
  readonly pgUrl: string | undefined; // FOUNDRY_PG_URL: the Postgres 16 server of the postgres mode (with-pg sets it)
  readonly requirePg: boolean; // FOUNDRY_REQUIRE_PG=1: a skipped Postgres leg becomes a failure
  readonly allowRemote: string | undefined; // FOUNDRY_PG_ALLOW_REMOTE=<reason>: the one way to a non-local server
  readonly keepTmp: boolean; // FOUNDRY_KEEP_TMP=1: leave temporary folders for a post-mortem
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
