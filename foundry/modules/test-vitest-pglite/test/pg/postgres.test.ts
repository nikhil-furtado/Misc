// The real Postgres 16 leg (postgres-js driver): the shared contract plus what PGlite cannot show, namely
// advisory locks held across sessions, SKIP LOCKED and a database of its own per test database. Run it with
//   node tools/pg-sandbox/with-pg.mjs -- npx vitest run modules/test-vitest-pglite/test/pg
// Without FOUNDRY_PG_URL it is skipped with the reason in its title; FOUNDRY_REQUIRE_PG=1 turns that into a failure.
import postgres, { type Sql } from "postgres";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { parsePgUrl, TEST_DB_PREFIX } from "../../src/index";
import { createTestDb, postgresLeg, readTestEnv, type TestDb } from "../../src/server";
import { runDbContract } from "../db-contract";

const leg = postgresLeg();
const url = readTestEnv().pgUrl;

if (leg.run) runDbContract("postgres", url);

describe.skipIf(!leg.run)(leg.run ? "real Postgres only" : `real Postgres leg skipped: ${leg.reason}`, () => {
  let db: TestDb;
  let sql: Sql;
  beforeAll(async () => {
    db = await createTestDb({ mode: "postgres", env: { APP_ENV: "test", FOUNDRY_PG_URL: url }, setupSql: ["CREATE TABLE job (id int PRIMARY KEY, state text NOT NULL)"] });
    sql = db.client as Sql;
  });
  afterAll(async () => {
    await db.close();
  });

  it("[INV-test-vitest-pglite-7] an advisory lock held by one session blocks another (PGlite has one session)", async () => {
    const a = await sql.reserve();
    const b = await sql.reserve();
    try {
      await a`SELECT pg_advisory_lock(4242)`;
      const [r1] = await b<{ got: boolean }[]>`SELECT pg_try_advisory_lock(4242) AS got`;
      expect(r1?.got).toBe(false);
      await a`SELECT pg_advisory_unlock(4242)`;
      const [r2] = await b<{ got: boolean }[]>`SELECT pg_try_advisory_lock(4242) AS got`;
      expect(r2?.got).toBe(true);
      await b`SELECT pg_advisory_unlock(4242)`;
    } finally {
      a.release();
      b.release();
    }
  });

  it("[INV-test-vitest-pglite-7] SKIP LOCKED hands a second worker the next free row, inside the test database", async () => {
    await db.reset();
    await db.query("INSERT INTO job (id, state) VALUES (1, 'ready'), (2, 'ready')");
    const a = await sql.reserve();
    const b = await sql.reserve();
    try {
      await a`BEGIN`;
      const [first] = await a<{ id: number }[]>`SELECT id FROM job ORDER BY id LIMIT 1 FOR UPDATE SKIP LOCKED`;
      const [second] = await b<{ id: number }[]>`SELECT id FROM job ORDER BY id LIMIT 1 FOR UPDATE SKIP LOCKED`;
      expect([first?.id, second?.id]).toEqual([1, 2]);
      await a`ROLLBACK`;
    } finally {
      a.release();
      b.release();
    }
  });

  it("[INV-test-vitest-pglite-15] each test database is a database of its own, dropped on close: what it wrote to public never reaches the URL's database", async () => {
    const d = await createTestDb({ mode: "postgres", env: { APP_ENV: "test", FOUNDRY_PG_URL: url }, setupSql: ["CREATE TABLE public.tvp_leak (id int)"] });
    const name = d.database;
    const [here] = await d.query<{ d: string }>("SELECT current_database() AS d");
    expect([name.startsWith(TEST_DB_PREFIX), here?.d]).toEqual([true, name]);
    await d.close();
    const server = postgres(url ?? "", { max: 1, onnotice: () => undefined });
    try {
      const [gone] = await server<{ n: number }[]>`SELECT count(*)::int AS n FROM pg_database WHERE datname = ${name}`;
      const [leak] = await server<{ r: string | null }[]>`SELECT to_regclass('public.tvp_leak')::text AS r`;
      expect([gone?.n, leak?.r]).toEqual([0, null]);
    } finally {
      await server.end({ timeout: 5 });
    }
  });

  it("[INV-test-vitest-pglite-15] host, port and database go to the driver explicitly: PG* variables and a URL without a database change nothing", async () => {
    vi.stubEnv("PGHOST", "192.0.2.70");
    vi.stubEnv("PGPORT", "1");
    vi.stubEnv("PGDATABASE", "foundry_missing");
    try {
      const noDb = (url ?? "").replace(/@\/[^?]*\?/, "@/?");
      expect(parsePgUrl(noDb).database).toBe("");
      const d = await createTestDb({ mode: "postgres", url: noDb, env: { APP_ENV: "test" } });
      try {
        expect((await d.query<{ d: string }>("SELECT current_database() AS d"))[0]?.d).toBe(d.database);
      } finally {
        await d.close();
      }
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it("a raw BEGIN on the pool is refused by the driver; sql.begin is the transaction path", async () => {
    await expect(sql.unsafe("BEGIN")).rejects.toThrow(/UNSAFE_TRANSACTION|transaction/i);
    const n = await sql.begin(async (tx) => {
      await tx.unsafe("INSERT INTO job (id, state) VALUES (3, 'tx')");
      const [r] = await tx.unsafe<{ n: string }[]>("SELECT count(*) AS n FROM job WHERE state = 'tx'");
      return Number(r?.n);
    });
    expect(n).toBe(1);
  });
});
