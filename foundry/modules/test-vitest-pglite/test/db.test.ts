// The database contract on the engine DB_MODE selects: PGlite by default; under
//   node tools/pg-sandbox/with-pg.mjs -- sh -c 'DB_MODE=postgres npx vitest run <this file>'
// the very same file runs against a real Postgres 16.
import { describe, expect, it } from "vitest";
import { createTestDb, readTestEnv, testDbMode } from "../src/server";
import { MIGRATIONS, runDbContract } from "./db-contract";

const te = readTestEnv();
runDbContract(testDbMode(), te.pgUrl);

describe("test database refusals", () => {
  it("[INV-test-vitest-pglite-1] never opens in production, never falls back to PGlite when postgres is asked for, refuses a remote server and a non-test PGlite folder", async () => {
    await expect(createTestDb({ env: { APP_ENV: "production" } })).rejects.toThrow(/refused/);
    await expect(createTestDb({ env: { APP_ENV: "test", DB_MODE: "postgres" } })).rejects.toThrow(/needs FOUNDRY_PG_URL/);
    await expect(createTestDb({ env: { APP_ENV: "test", DB_MODE: "mysql" } })).rejects.toThrow(/DB_MODE/);
    await expect(createTestDb({ mode: "postgres", url: "postgres://u@db.example.invalid/app_test", env: { APP_ENV: "test" } })).rejects.toThrow(/not this machine/);
    await expect(createTestDb({ dataDir: "/srv/app/pgdata", env: { APP_ENV: "test" } })).rejects.toThrow(/test database/);
  });

  it("[INV-test-vitest-pglite-1] DATABASE_URL is never read: a development URL in the environment is not where the test database goes", async () => {
    const db = await createTestDb({ env: { APP_ENV: "test", DATABASE_URL: "postgres://u@db.example.invalid/production" } });
    try {
      expect(db.mode).toBe("pglite");
      expect(await db.tables()).toEqual([]);
    } finally {
      await db.close();
    }
  });

  it("[INV-test-vitest-pglite-1] reset refuses once the connection's schema is not the test schema, and after close", async () => {
    const db = await createTestDb({ migrations: MIGRATIONS, env: { APP_ENV: "test" } });
    try {
      await db.exec("SET search_path TO public");
      await expect(db.reset()).rejects.toThrow(/schema is not this test database's/);
    } finally {
      await db.close();
    }
    await expect(db.reset()).rejects.toThrow(/closed/);
  });

  it("a failing migration closes the database and rethrows", async () => {
    await expect(createTestDb({ env: { APP_ENV: "test" }, setupSql: ["CREATE TABLE broken ("] })).rejects.toThrow();
    await expect(createTestDb({ env: { APP_ENV: "test" }, migrations: [MIGRATIONS + "/0001_init.sql"] })).rejects.toThrow(/not a folder/);
  });
});
