// One test database API over two engines: PGlite in process (the default, no server) and a real Postgres 16
// (DB_MODE=postgres with FOUNDRY_PG_URL, e.g. under pg-sandbox's with-pg) through the postgres-js driver. Each
// createTestDb gets its own schema, named foundry_test_*, with the migrations applied inside it; reset() empties
// only that schema and close() drops it. DATABASE_URL is never read: a stray development URL cannot be reached.
import { randomBytes } from "node:crypto";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import type { PGlite } from "@electric-sql/pglite";
import type { Sql } from "postgres";
import type { EnvSource } from "../../core-config-env/src/index";
import { assertNotProduction } from "../../core-config-env/src/index";
import { assertTestDatabase, assertTestSchema, parsePgUrl, remoteCheck, TEST_SCHEMA_PREFIX } from "./dbguard";
import { readTestEnv, processEnv, type DbMode } from "./env";
import { truncationOrder, type ForeignKey } from "./graph";

export type { DbMode } from "./env";

export interface CreateTestDbOptions {
  readonly mode?: DbMode; // default DB_MODE, else pglite
  readonly migrations?: string | readonly string[]; // folders of *.sql, each in file-name order, folders in the order given
  readonly setupSql?: readonly string[]; // run after the migrations (fixtures, a role)
  readonly dataDir?: string; // PGlite only: a folder whose path names a test database; default in memory
  readonly url?: string; // postgres only: default FOUNDRY_PG_URL, never DATABASE_URL
  readonly max?: number; // postgres pool size, default 4
  readonly env?: EnvSource; // default the process environment: APP_ENV, DB_MODE, FOUNDRY_PG_URL ...
}

export interface TestDb {
  readonly mode: DbMode;
  /** The schema this database lives in; every unqualified name resolves here. */
  readonly schema: string;
  /** The driver client (a PGlite or a postgres-js Sql), e.g. for drizzle(t.client). */
  readonly client: PGlite | Sql;
  /** One parameterised statement ($1, $2 ...); returns the rows. */
  query<T = Record<string, unknown>>(text: string, params?: readonly unknown[]): Promise<T[]>;
  /** Several statements, no parameters. */
  exec(text: string): Promise<void>;
  tables(): Promise<string[]>; // alphabetical
  foreignKeys(): Promise<ForeignKey[]>; // between the schema's own tables
  /** Empty every table of the schema (identities restart; delete triggers are bypassed). `keep` lists tables to leave. */
  reset(opts?: { readonly keep?: readonly string[] }): Promise<void>;
  /** Drop the schema and release the driver. Idempotent. */
  close(): Promise<void>;
}

const created = new Set<string>();
const quote = (id: string): string => `"${id.replace(/"/g, '""')}"`;

function newSchemaName(): string {
  return `${TEST_SCHEMA_PREFIX}${process.pid}_${randomBytes(6).toString("hex")}`;
}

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
  query(text: string, params: readonly unknown[]): Promise<Record<string, unknown>[]>;
  exec(text: string): Promise<void>;
  end(): Promise<void>;
}

async function pgliteDriver(schema: string, dataDir: string | undefined): Promise<Driver> {
  const { PGlite } = await import("@electric-sql/pglite");
  const db = await PGlite.create(dataDir === undefined ? {} : { dataDir });
  await db.exec(`CREATE SCHEMA ${quote(schema)}; SET search_path TO ${quote(schema)};`);
  return {
    client: db,
    query: async (text, params) => (await db.query<Record<string, unknown>>(text, [...params])).rows,
    exec: async (text) => void (await db.exec(text)),
    end: () => db.close(),
  };
}

async function postgresDriver(schema: string, url: string, max: number): Promise<Driver> {
  const { default: postgres } = await import("postgres");
  const admin = postgres(url, { max: 1, onnotice: () => undefined, connect_timeout: 10 });
  try {
    await admin.unsafe(`CREATE SCHEMA ${quote(schema)}`);
  } finally {
    await admin.end({ timeout: 5 });
  }
  const sql = postgres(url, { max, onnotice: () => undefined, connect_timeout: 10, connection: { search_path: schema, application_name: "foundry-test-world" } });
  return {
    client: sql,
    query: async (text, params) => [...(await sql.unsafe<Record<string, unknown>[]>(text, [...params] as never[]))],
    exec: async (text) => void (await sql.unsafe(text).simple()),
    end: async () => {
      try {
        await sql.unsafe(`DROP SCHEMA IF EXISTS ${quote(schema)} CASCADE`);
      } finally {
        await sql.end({ timeout: 5 });
      }
    },
  };
}

/**
 * A fresh, migrated, isolated test database. Refuses production and staging; in postgres mode refuses a server
 * that is not this machine (FOUNDRY_PG_ALLOW_REMOTE=<reason> overrides) and a missing FOUNDRY_PG_URL (never a
 * silent fall back to PGlite).
 */
export async function createTestDb(opts: CreateTestDbOptions = {}): Promise<TestDb> {
  const env = opts.env ?? processEnv();
  assertNotProduction(env, "a test database");
  const te = readTestEnv(env);
  const mode = opts.mode ?? te.dbMode;
  const schema = newSchemaName();
  let driver: Driver;
  if (mode === "pglite") {
    if (opts.dataDir !== undefined) assertTestDatabase({ dataDir: opts.dataDir }, { env });
    driver = await pgliteDriver(schema, opts.dataDir);
  } else {
    const url = opts.url ?? te.pgUrl;
    if (url === undefined) throw new Error("postgres mode needs FOUNDRY_PG_URL (run under: node tools/pg-sandbox/with-pg.mjs -- <command>)");
    remoteCheck(parsePgUrl(url), te.allowRemote);
    driver = await postgresDriver(schema, url, opts.max ?? 4);
  }
  created.add(schema);
  let closed = false;
  const live = (): void => {
    if (closed) throw new Error("this test database is closed");
  };

  const tables = async (): Promise<string[]> => {
    const rows = await driver.query(
      `SELECT c.relname AS name FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
       WHERE n.nspname = $1 AND c.relkind IN ('r', 'p') AND NOT c.relispartition ORDER BY c.relname`,
      [schema],
    );
    return rows.map((r) => String(r["name"]));
  };
  const foreignKeys = async (): Promise<ForeignKey[]> => {
    const rows = await driver.query(
      `SELECT ch.relname AS child, pa.relname AS parent FROM pg_constraint k
       JOIN pg_class ch ON ch.oid = k.conrelid JOIN pg_namespace cn ON cn.oid = ch.relnamespace
       JOIN pg_class pa ON pa.oid = k.confrelid JOIN pg_namespace pn ON pn.oid = pa.relnamespace
       WHERE k.contype = 'f' AND cn.nspname = $1 AND pn.nspname = $1`,
      [schema],
    );
    return rows.map((r) => ({ child: String(r["child"]), parent: String(r["parent"]) }));
  };

  const db: TestDb = {
    mode,
    schema,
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
      assertTestSchema(schema);
      if (!created.has(schema)) throw new Error("refusing to reset a schema this process did not create");
      const [where] = await driver.query(`SELECT current_schema() AS s`, []);
      if (where?.["s"] !== schema) throw new Error("refusing to reset: the connection's schema is not this test database's");
      const keep = new Set(o.keep ?? []);
      const all = await tables();
      for (const k of keep) if (!all.includes(k)) throw new Error(`reset: keep names ${k}, which is not a table of this database`);
      const fks = await foreignKeys();
      const blocking = fks.filter((f) => keep.has(f.child) && !keep.has(f.parent));
      if (blocking.length > 0) {
        throw new Error(`reset: kept table ${blocking.map((f) => `${f.child} references ${f.parent}`).join(", ")}; keep the parent too or reset both`);
      }
      const targets = truncationOrder(all.filter((t) => !keep.has(t)), fks);
      if (targets.length === 0) return;
      await driver.exec(`TRUNCATE TABLE ${targets.map((t) => `${quote(schema)}.${quote(t)}`).join(", ")} RESTART IDENTITY`);
    },
    async close() {
      if (closed) return;
      closed = true;
      created.delete(schema);
      await driver.end();
    },
  };

  try {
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

/**
 * Whether the real-Postgres leg can run: { run: false, reason } when FOUNDRY_PG_URL is unset, so the leg is
 * skipped with a printed reason; with FOUNDRY_REQUIRE_PG=1 an unset URL throws instead (both means both).
 */
export function postgresLeg(env: EnvSource = processEnv()): { readonly run: boolean; readonly reason: string } {
  const te = readTestEnv(env);
  if (te.pgUrl !== undefined) return { run: true, reason: "FOUNDRY_PG_URL is set" };
  const reason = "FOUNDRY_PG_URL is unset: run under node tools/pg-sandbox/with-pg.mjs -- <command> for the real Postgres leg";
  if (te.requirePg) throw new Error(`FOUNDRY_REQUIRE_PG=1 but ${reason}`);
  return { run: false, reason };
}
