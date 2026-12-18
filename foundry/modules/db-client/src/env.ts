// The database variables this module reads, as data, and the one function that turns an environment record into
// connection settings. DATABASE_URL belongs to core-config-env (it judges the URL's password at boot); this module only
// reads it here. Nothing else in db-client looks at an environment name.
import { bool, defineEnv, enumOf, int, isPlaceholder, str, type EnvSource } from "../../core-config-env/src/index";

export const SSL_MODES = ["disable", "require", "verify-full"] as const;
export type SslMode = (typeof SSL_MODES)[number];

export const envSpec = {
  DATABASE_POOL_MAX: int({ min: 1, max: 200, doc: "Most connections the postgres-js pool opens (default 10). Keep pool size times replicas under the server's limit." }),
  DATABASE_SSL: enumOf(SSL_MODES, {
    doc: "disable, require (encrypted, certificate not checked) or verify-full. Unset leaves TLS to the URL's sslmode.",
  }),
  DATABASE_STATEMENT_TIMEOUT_MS: int({
    min: 0,
    max: 3_600_000,
    devDefault: "30000",
    doc: "statement_timeout and idle_in_transaction_session_timeout for every pooled connection, in ms; 0 turns them off.",
  }),
  PGLITE_DATA_DIR: str({
    devDefault: ".data/pglite",
    doc: "Directory of the embedded PGlite database used when DATABASE_URL is unset outside production; memory:// keeps it in memory.",
  }),
  ALLOW_PGLITE_IN_PROD: bool({
    doc: "true lets a production or staging process run on embedded PGlite (a throwaway demo whose data is lost on restart). Never set it for real data.",
  }),
} as const;

export interface DbSettings {
  /** DATABASE_URL, trimmed; undefined when unset, blank or a placeholder. */
  readonly url: string | undefined;
  readonly poolMax: number;
  readonly ssl: SslMode | undefined;
  readonly statementTimeoutMs: number;
  readonly pgliteDir: string;
  readonly allowPgliteInProd: boolean;
  /** Variable names (never values) whose value could not be read. */
  readonly problems: readonly string[];
}

const reader = defineEnv(envSpec);

/** DATABASE_URL as a usable value: blank and placeholder values count as unset. */
export function databaseUrlOf(env: EnvSource): string | undefined {
  const raw = env["DATABASE_URL"]?.trim();
  return raw === undefined || raw === "" || isPlaceholder(raw) ? undefined : raw;
}

/** Reads the database settings from an environment record. Problems name the variable, never the value. */
export function dbSettings(env: EnvSource): DbSettings {
  const reading = reader.read(env);
  const v = reading.env;
  return {
    url: databaseUrlOf(env),
    poolMax: v.DATABASE_POOL_MAX ?? 10,
    ssl: v.DATABASE_SSL,
    statementTimeoutMs: v.DATABASE_STATEMENT_TIMEOUT_MS ?? 30_000,
    pgliteDir: v.PGLITE_DATA_DIR ?? ".data/pglite",
    allowPgliteInProd: v.ALLOW_PGLITE_IN_PROD === true,
    problems: reading.problems.filter((p) => p.severity === "error" && Object.hasOwn(envSpec, p.key)).map((p) => p.key),
  };
}

/** The process environment, read in this one place. Only createTestDb uses it, and only to refuse a production-like process. */
export const processEnv = (): EnvSource => process.env;
