// One database handle, two drivers: postgres-js against real Postgres, PGlite (Postgres compiled to WASM, in-process)
// when DATABASE_URL is unset outside production. Each driver is imported lazily, so the unused one is never loaded.
import type { PGlite } from "@electric-sql/pglite";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import type { Sql } from "postgres";
import { EnvError, type EnvSource, type PlatformSignal } from "../../core-config-env/src/index";
import { createExtensionStatements, checkExtensions, pgliteExtensions } from "./extensions";
import { dbSettings, type SslMode } from "./env";
import { assertEmbeddedAllowed } from "./guard";

export type DbSchema = Record<string, unknown>;
/** The Drizzle database both drivers produce: write app code against this, never against a driver type. */
export type Db<S extends DbSchema = DbSchema> = PgDatabase<PgQueryResultHKT, S>;
export type DriverName = "postgres" | "pglite";

/** The smallest logger this module needs; a core-observability logger fits. */
export interface DbLogger {
  warn(message: string, fields?: Record<string, unknown>): void;
}

export interface CreateDbOptions<S extends DbSchema = DbSchema> {
  /** The process environment record (APP_ENV, DATABASE_URL and this module's variables). Required: no implicit read. */
  readonly env: EnvSource;
  /** auto (default): postgres when DATABASE_URL is set, else PGlite outside production. */
  readonly driver?: DriverName | "auto";
  readonly schema?: S;
  /** Overrides DATABASE_URL. */
  readonly url?: string;
  readonly poolMax?: number;
  /** PGlite directory, or "memory://". Overrides PGLITE_DATA_DIR. */
  readonly pgliteDir?: string;
  readonly extensions?: readonly string[];
  /** postgres-js prepared statements; off by default so a transaction-mode pooler (pgbouncer) works. */
  readonly prepare?: boolean;
  readonly logger?: DbLogger;
  /** Platform variables that mark production, as given to composeEnv; replaces the default (RAILWAY_ENVIRONMENT_NAME=production). */
  readonly platformSignals?: readonly PlatformSignal[];
}

export interface DbHandle<S extends DbSchema = DbSchema> {
  readonly db: Db<S>;
  readonly driver: DriverName;
  /** The driver's own client: postgres-js `Sql` or a `PGlite` instance. For migrations and maintenance only. */
  readonly raw: Sql | PGlite;
  close(): Promise<void>;
}

/** postgres-js `ssl` for a DATABASE_SSL mode; undefined leaves it to the URL's sslmode. Only `require` skips verification. */
export function sslOption(mode: SslMode | undefined): false | "require" | "verify-full" | undefined {
  if (mode === undefined) return undefined;
  return mode === "disable" ? false : mode;
}

function pickDriver(choice: DriverName | "auto", url: string | undefined): DriverName {
  if (choice === "pglite") return "pglite";
  if (choice === "postgres" || url !== undefined) {
    if (url === undefined) throw new EnvError(["DATABASE_URL is required for the postgres driver"]);
    return "postgres";
  }
  return "pglite";
}

/**
 * Opens a database handle. In production and staging it refuses to start on PGlite (EnvError naming DATABASE_URL)
 * unless ALLOW_PGLITE_IN_PROD=true, and an unsupported extension is refused before any connection opens.
 */
export async function createDb<S extends DbSchema = DbSchema>(opts: CreateDbOptions<S>): Promise<DbHandle<S>> {
  const s = dbSettings(opts.env);
  const url = opts.url?.trim() || s.url;
  const extensions = checkExtensions(opts.extensions ?? []);
  const driver = pickDriver(opts.driver ?? "auto", url);
  if (driver === "pglite") assertEmbeddedAllowed(opts.env, opts.platformSignals ? { platformSignals: opts.platformSignals } : {});
  if (driver === "postgres" && url !== undefined && !/^postgres(?:ql)?:\/\//i.test(url)) {
    throw new EnvError(["DATABASE_URL must be a postgres:// or postgresql:// URL"]);
  }
  if (s.problems.length > 0) throw new EnvError(s.problems.map((n) => `${n} could not be read`));
  const schema = (opts.schema ?? {}) as S;
  if (driver === "postgres" && url !== undefined) {
    const [{ default: postgres }, { drizzle }] = await Promise.all([import("postgres"), import("drizzle-orm/postgres-js")]);
    const timeout = s.statementTimeoutMs;
    const ssl = sslOption(s.ssl);
    const sql = postgres(url, {
      max: opts.poolMax ?? s.poolMax,
      idle_timeout: 20,
      connect_timeout: 10,
      prepare: opts.prepare ?? false,
      onnotice: (n) => opts.logger?.warn("postgres notice", { code: n["code"], message: n["message"] }),
      connection: { statement_timeout: timeout, idle_in_transaction_session_timeout: timeout, application_name: "foundry" },
      ...(ssl === undefined ? {} : { ssl }),
    });
    try {
      // data-layer-allow: statements come from the fixed extension allow-list
      for (const stmt of createExtensionStatements(extensions)) await sql.unsafe(stmt);
    } catch (e) {
      await sql.end({ timeout: 5 });
      throw e;
    }
    const db = drizzle(sql, { schema }) as unknown as Db<S>;
    return { db, driver, raw: sql, close: () => sql.end({ timeout: 5 }) };
  }
  const [{ PGlite: PGliteClass }, { drizzle }] = await Promise.all([import("@electric-sql/pglite"), import("drizzle-orm/pglite")]);
  const dir = opts.pgliteDir ?? s.pgliteDir;
  if (!dir.startsWith("memory://")) {
    const { mkdirSync } = await import("node:fs");
    mkdirSync(dir, { recursive: true });
  }
  // int8 stays a string, as postgres-js returns it, so raw rows have one shape on both drivers and never lose digits.
  const client = await PGliteClass.create(dir, {
    relaxedDurability: true,
    extensions: await pgliteExtensions(extensions),
    parsers: { 20: (v: string) => v },
  });
  for (const stmt of createExtensionStatements(extensions)) await client.exec(stmt);
  const db = drizzle(client, { schema }) as unknown as Db<S>;
  return { db, driver, raw: client, close: () => client.close() };
}

type Cached = { promise: Promise<DbHandle<DbSchema>> };
const slot = (key: string): symbol => Symbol.for(`foundry.db-client:${key}`);
const store = globalThis as unknown as Record<symbol, Cached | undefined>;

/**
 * The process-wide handle under `key` (default "default"), cached on globalThis so a hot reload reuses the pool instead
 * of opening a new one. The first call's options win; a failed open is not cached.
 */
export function getDb<S extends DbSchema = DbSchema>(opts: CreateDbOptions<S> & { readonly key?: string }): Promise<DbHandle<S>> {
  const k = slot(opts.key ?? "default");
  const hit = store[k];
  if (hit) return hit.promise as Promise<DbHandle<S>>;
  const promise = createDb(opts) as Promise<DbHandle<DbSchema>>;
  store[k] = { promise };
  promise.catch(() => {
    if (store[k]?.promise === promise) store[k] = undefined;
  });
  return promise as Promise<DbHandle<S>>;
}

/** Closes and forgets the cached handle under `key`. */
export async function closeDb(key = "default"): Promise<void> {
  const k = slot(key);
  const hit = store[k];
  store[k] = undefined;
  if (hit) await (await hit.promise.catch(() => null))?.close();
}
