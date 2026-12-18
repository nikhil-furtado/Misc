// One test database API over two engines. Each createTestDb is a database of its own: a fresh PGlite (in memory, or
// a folder named like a test database) or, with DB_MODE=postgres, a database this process CREATEs on the
// FOUNDRY_PG_URL server (foundry_test_<pid>_<hex>) and DROPs on close. Migrations run in its public schema exactly as
// in production (drizzle-kit's "public"-qualified SQL included); the URL's own database is used only to CREATE and
// DROP databases this process made. DATABASE_URL is never read: a stray development URL cannot be reached.
import { randomBytes } from "node:crypto";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import type { PGlite } from "@electric-sql/pglite";
import type { Sql } from "postgres";
import type { EnvSource } from "../../core-config-env/src/index";
import { assertNotProduction } from "../../core-config-env/src/index";
import { assertTestDatabase, assertTestDbName, parsePgUrl, remoteCheck, TEST_DB_PREFIX } from "./dbguard";
import { readTestEnv, processEnv, type DbMode } from "./env";
import { truncationOrder, type ForeignKey } from "./graph";

export type { DbMode } from "./env";

export interface CreateTestDbOptions {
  readonly mode?: DbMode; // default DB_MODE, else pglite
  readonly migrations?: string | readonly string[]; // folders of *.sql, each in file-name order, folders in the order given
  readonly setupSql?: readonly string[]; // run after the migrations (fixtures, a role)
  readonly dataDir?: string; // PGlite only: a folder whose own name says test; default in memory
  readonly url?: string; // postgres only: the server to CREATE the database on; default FOUNDRY_PG_URL, never DATABASE_URL
  readonly max?: number; // postgres pool size, default 4
  readonly env?: EnvSource; // default the process environment: APP_ENV, DB_MODE, FOUNDRY_PG_URL ...
}

export interface TestDb {
  readonly mode: DbMode;
  readonly database: string; // foundry_test_<pid>_<hex> on Postgres; the PGlite folder or memory://
  readonly client: PGlite | Sql; // the driver client, e.g. for drizzle(t.client)
  query<T = Record<string, unknown>>(text: string, params?: readonly unknown[]): Promise<T[]>; // one statement, $1 ...
  exec(text: string): Promise<void>; // several statements, no parameters
  tables(): Promise<string[]>; // the public schema's, alphabetical
  foreignKeys(): Promise<ForeignKey[]>; // between public tables
  /** Empty every public table (identities restart; delete triggers are bypassed). `keep` lists tables to leave. */
  reset(opts?: { readonly keep?: readonly string[] }): Promise<void>;
  /** Release the driver and, on Postgres, drop the database. Idempotent. */
  close(): Promise<void>;
}

const created = new Set<string>();
const quote = (id: string): string => `"${id.replace(/"/g, '""')}"`;

function migrationFiles(dirs: string | readonly string[] | undefined): string[] {
  const list = dirs === undefined ? [] : typeof dirs === "string" ? [dirs] : [...dirs];
  const out: string[] = [];
  for (const dir of list) {
    if (!statSync(dir).isDirectory()) throw new Error(`migrations: ${dir} is not a folder`);
    for (const f of readdirSync(dir).filter((n) => n.endsWith(".sql")).sort()) out.push(join(dir, f));
  }
  return out;
}

interface Driver {
  readonly client: PGlite | Sql;
  readonly database: string;
  query(text: string, params: readonly unknown[]): Promise<Record<string, unknown>[]>;
  exec(text: string): Promise<void>;
  end(): Promise<void>;
}

async function pgliteDriver(dataDir: string | undefined): Promise<Driver> {
  const { PGlite } = await import("@electric-sql/pglite");
  const db = await PGlite.create(dataDir === undefined ? {} : { dataDir });
  return {
    client: db,
    database: dataDir ?? "memory://",
    query: async (text, params) => (await db.query<Record<string, unknown>>(text, [...params])).rows,
    exec: async (text) => void (await db.exec(text)),
    end: () => db.close(),
  };
}

async function postgresDriver(url: string, allowRemote: string | undefined, max: number): Promise<Driver> {
  const t = parsePgUrl(url);
  remoteCheck(t, allowRemote);
  const { default: postgres } = await import("postgres");
  // host, port and database come from the guard's own reading, so PGHOST, PGPORT and PGDATABASE are never consulted
  const open = (database: string, n: number): Sql =>
    postgres(url, { host: [...t.hosts], port: [...t.ports], database, ...(t.user === "" ? {} : { user: t.user }), max: n, onnotice: () => undefined, connect_timeout: 10, connection: { application_name: "foundry-test-world" } });
  const admin = async (text: string): Promise<void> => {
    const a = open(t.database || "postgres", 1);
    try {
      await a.unsafe(text);
    } finally {
      await a.end({ timeout: 5 });
    }
  };
  const name = `${TEST_DB_PREFIX}${process.pid}_${randomBytes(6).toString("hex")}`;
  assertTestDbName(name);
  await admin(`CREATE DATABASE ${quote(name)}`);
  created.add(name);
  const sql = open(name, max);
  return {
    client: sql,
    database: name,
    query: async (text, params) => [...(await sql.unsafe<Record<string, unknown>[]>(text, [...params] as never[]))],
    exec: async (text) => void (await sql.unsafe(text).simple()),
    end: async () => {
      try {
        await sql.end({ timeout: 5 });
      } finally {
        assertTestDbName(name);
        if (created.delete(name)) await admin(`DROP DATABASE IF EXISTS ${quote(name)} WITH (FORCE)`);
      }
    },
  };
}

/**
 * A fresh, migrated test database of its own. Refuses production and staging; in postgres mode refuses a missing
 * FOUNDRY_PG_URL (never a silent fall back to PGlite), an ambiguous URL and a server that is not this machine
 * (FOUNDRY_PG_ALLOW_REMOTE=<reason> overrides).
 */
export async function createTestDb(opts: CreateTestDbOptions = {}): Promise<TestDb> {
  const env = opts.env ?? processEnv();
  assertNotProduction(env, "a test database");
  const te = readTestEnv(env);
  const mode = opts.mode ?? te.dbMode;
  let driver: Driver;
  if (mode === "pglite") {
    if (opts.dataDir !== undefined) assertTestDatabase({ dataDir: opts.dataDir }, { env });
    driver = await pgliteDriver(opts.dataDir);
  } else {
    const url = opts.url ?? te.pgUrl;
    if (url === undefined) throw new Error("postgres mode needs FOUNDRY_PG_URL (run under: node tools/pg-sandbox/with-pg.mjs -- <command>)");
    driver = await postgresDriver(url, te.allowRemote, opts.max ?? 4);
  }
  const where = async (): Promise<unknown> => (await driver.query("SELECT current_database() AS d", []))[0]?.["d"];
  let home: unknown;
  let closed = false;
  const live = (): void => {
    if (closed) throw new Error("this test database is closed");
  };

  const tables = async (): Promise<string[]> => {
    const rows = await driver.query(`SELECT c.relname AS name FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
       WHERE n.nspname = 'public' AND c.relkind IN ('r', 'p') AND NOT c.relispartition ORDER BY c.relname`, []);
    return rows.map((r) => String(r["name"]));
  };
  const foreignKeys = async (): Promise<ForeignKey[]> => {
    const rows = await driver.query(`SELECT ch.relname AS child, pa.relname AS parent FROM pg_constraint k
       JOIN pg_class ch ON ch.oid = k.conrelid JOIN pg_namespace cn ON cn.oid = ch.relnamespace
       JOIN pg_class pa ON pa.oid = k.confrelid JOIN pg_namespace pn ON pn.oid = pa.relnamespace
       WHERE k.contype = 'f' AND cn.nspname = 'public' AND pn.nspname = 'public'`, []);
    return rows.map((r) => ({ child: String(r["child"]), parent: String(r["parent"]) }));
  };

  const db: TestDb = {
    mode,
    database: driver.database,
    client: driver.client,
    async query<T>(text: string, params: readonly unknown[] = []) {
      live();
      return (await driver.query(text, params)) as T[];
    },
    async exec(text) {
      live();
      await driver.exec(text);
    },
    tables: async () => (live(), tables()),
    foreignKeys: async () => (live(), foreignKeys()),
    async reset(o = {}) {
      live();
      assertNotProduction(env, "resetting a test database");
      if ((await where()) !== home) throw new Error("refusing to reset: the connection is not in this test database");
      const keep = new Set(o.keep ?? []);
      const all = await tables();
      for (const k of keep) if (!all.includes(k)) throw new Error(`reset: keep names ${k}, which is not a table of this database`);
      const fks = await foreignKeys();
      const blocking = fks.filter((f) => keep.has(f.child) && !keep.has(f.parent));
      if (blocking.length > 0) {
        throw new Error(`reset: kept table ${blocking.map((f) => `${f.child} references ${f.parent}`).join(", ")}; keep the parent too or reset both`);
      }
      const targets = truncationOrder(all.filter((t) => !keep.has(t)), fks);
      if (targets.length > 0) await driver.exec(`TRUNCATE TABLE ${targets.map((t) => `public.${quote(t)}`).join(", ")} RESTART IDENTITY`);
    },
    async close() {
      if (closed) return;
      closed = true;
      await driver.end();
    },
  };

  try {
    home = await where();
    if (mode === "postgres" && home !== driver.database) throw new Error("the new test database is not where the connection landed");
    for (const file of migrationFiles(opts.migrations)) await driver.exec(readFileSync(file, "utf8"));
    for (const s of opts.setupSql ?? []) await driver.exec(s);
  } catch (e) {
    await db.close();
    throw e;
  }
  return db;
}

/** The mode DB_MODE selects (pglite unless set to postgres). */
export function testDbMode(env: EnvSource = processEnv()): DbMode {
  return readTestEnv(env).dbMode;
}

/** Whether the real-Postgres leg runs: { run: false, reason } without FOUNDRY_PG_URL; FOUNDRY_REQUIRE_PG=1 throws instead. */
export function postgresLeg(env: EnvSource = processEnv()): { readonly run: boolean; readonly reason: string } {
  const te = readTestEnv(env);
  if (te.pgUrl !== undefined) return { run: true, reason: "FOUNDRY_PG_URL is set" };
  const reason = "FOUNDRY_PG_URL is unset: run under node tools/pg-sandbox/with-pg.mjs -- <command> for the real Postgres leg";
  if (te.requirePg) throw new Error(`FOUNDRY_REQUIRE_PG=1 but ${reason}`);
  return { run: false, reason };
}
