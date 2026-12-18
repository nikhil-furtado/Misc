// The real Postgres 16 leg (postgres-js driver): the shared contract plus what PGlite cannot show, namely
// advisory locks held across sessions, SKIP LOCKED and parallel schemas on one server. Run it with
//   node tools/pg-sandbox/with-pg.mjs -- npx vitest run modules/test-vitest-pglite/test/pg
// Without FOUNDRY_PG_URL it is skipped with the reason in its title; FOUNDRY_REQUIRE_PG=1 turns that into a failure.
import type { Sql } from "postgres";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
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

  it("[INV-test-vitest-pglite-7] SKIP LOCKED hands a second worker the next free row, inside the test schema", async () => {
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
