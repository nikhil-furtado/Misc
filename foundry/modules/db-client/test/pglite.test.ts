// The driver suite on PGlite (in memory), plus createTestDb, which applies migrations to a fresh database.
import { sql } from "drizzle-orm";
import { afterAll, describe, expect, it, vi } from "vitest";
import { createDb, createTestDb, migrationScript, queryRows, runScript } from "../src/server";
import { runDriverSuite } from "./driver-suite";
import { FIXTURE_MIGRATIONS, removeTempDirs, schema, tempDir } from "./helpers";

afterAll(removeTempDirs);

runDriverSuite("pglite", async () => ({
  handle: await createDb({ env: { APP_ENV: "test" }, driver: "pglite", pgliteDir: "memory://", schema, extensions: ["pg_trgm"] }),
  done: async () => {},
}));

describe("createTestDb", () => {
  it("applies this module's migrations and the given directories to a fresh in-memory database", async () => {
    const h = await createTestDb({ schema, migrationsDirs: [FIXTURE_MIGRATIONS], extensions: ["pgcrypto", "uuid-ossp"] });
    try {
      expect(h.driver).toBe("pglite");
      const tables = await queryRows<{ t: string }>(h, sql`SELECT tablename AS t FROM pg_tables WHERE tablename LIKE 'dbc_fx_%' ORDER BY 1`);
      expect(tables.map((r) => r.t)).toEqual(["dbc_fx_customers", "dbc_fx_orders"]);
      expect(await queryRows(h, sql`SELECT length(gen_random_bytes(4)) AS n, length(uuid_generate_v4()::text) AS u`)).toEqual([{ n: 4, u: 36 }]);
      const fn = await queryRows(h, sql`SELECT proname FROM pg_proc WHERE proname = 'dbc_set_updated_at'`);
      expect(fn).toHaveLength(1);
    } finally {
      await h.close();
    }
    const bare = await createTestDb({ own: false });
    try {
      expect(await queryRows(bare, sql`SELECT proname FROM pg_proc WHERE proname = 'dbc_set_updated_at'`)).toEqual([]);
    } finally {
      await bare.close();
    }
  });

  it("[INV-db-client-26] createTestDb refuses a production-like caller, by default judged on process.env", async () => {
    await expect(createTestDb({ env: { APP_ENV: "production" } })).rejects.toThrow(/createTestDb is refused in a production-like process/);
    await expect(createTestDb({ env: { NODE_ENV: "production" } })).rejects.toThrow(/createTestDb is refused/);
    await expect(createTestDb({ env: { VERCEL_ENV: "production" }, platformSignals: [{ name: "VERCEL_ENV", equals: "production" }] })).rejects.toThrow(/createTestDb is refused/);
    vi.stubEnv("APP_ENV", "staging");
    try {
      await expect(createTestDb()).rejects.toThrow(/createTestDb is refused/);
    } finally {
      vi.unstubAllEnvs();
    }
    const ok = await createTestDb({ env: { APP_ENV: "test" }, own: false });
    await ok.close();
  });

  it("[INV-db-client-27] a chunk ending in a comment line after an unterminated statement still ends that statement", async () => {
    const text = ["CREATE TABLE dbc_fx_a (x int)", "-- trailing note", "--> statement-breakpoint", "CREATE TABLE dbc_fx_b (y int);", "-- after a semicolon"].join("\n");
    const h = await createTestDb({ own: false });
    try {
      await runScript(h, migrationScript(text));
      expect(await queryRows(h, sql`SELECT count(*)::int AS n FROM pg_tables WHERE tablename IN ('dbc_fx_a', 'dbc_fx_b')`)).toEqual([{ n: 2 }]);
    } finally {
      await h.close();
    }
  });

  it("a PGlite directory on disk keeps its data across reopen", async () => {
    const dir = `${tempDir("pglite")}/data`;
    const a = await createDb({ env: { APP_ENV: "development", PGLITE_DATA_DIR: dir } });
    expect(a.driver).toBe("pglite");
    await runScript(a, "CREATE TABLE kept (x int); INSERT INTO kept VALUES (7);");
    await a.close();
    const b = await createDb({ env: { APP_ENV: "development", PGLITE_DATA_DIR: dir } });
    try {
      expect(await queryRows(b, sql`SELECT x FROM kept`)).toEqual([{ x: 7 }]);
    } finally {
      await b.close();
    }
  });
});
