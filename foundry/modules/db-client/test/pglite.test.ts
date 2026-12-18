// The driver suite on PGlite (in memory), plus createTestDb, which applies migrations to a fresh database.
import { sql } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { createDb, createTestDb, queryRows, runScript } from "../src/server";
import { runDriverSuite } from "./driver-suite";
import { FIXTURE_MIGRATIONS, schema, tempDir } from "./helpers";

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
