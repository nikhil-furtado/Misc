// The one database contract, run unchanged on PGlite (test/db.test.ts, DB_MODE unset or pglite) and on a real
// Postgres 16 (the same file under with-pg with DB_MODE=postgres, and test/pg/postgres.test.ts).
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { createTestDb, type DbMode, type TestDb } from "../src/server";
import { TEST_DB_PREFIX } from "../src/index";

export const MIGRATIONS = fileURLToPath(new URL("./fixtures/migrations", import.meta.url));
/** drizzle-kit 0.31 output: names qualified with "public", a statement-breakpoint after each statement. */
export const DRIZZLE = fileURLToPath(new URL("./fixtures/drizzle", import.meta.url));
const ENV = (mode: DbMode, pgUrl: string | undefined): Record<string, string | undefined> => ({ APP_ENV: "test", DB_MODE: mode, FOUNDRY_PG_URL: pgUrl });

export function runDbContract(mode: DbMode, pgUrl: string | undefined): void {
  describe(`test database contract (${mode})`, () => {
    let db: TestDb;
    beforeAll(async () => {
      db = await createTestDb({ migrations: MIGRATIONS, env: ENV(mode, pgUrl) });
    });
    afterAll(async () => {
      await db.close();
    });
    beforeEach(async () => {
      await db.reset({ keep: ["plan_kind"] });
    });

    it("[INV-test-vitest-pglite-7] applies the migrations in order in the public schema of a database of its own", async () => {
      expect(db.mode).toBe(mode);
      const [where] = await db.query<{ s: string; d: string }>("SELECT current_schema() AS s, current_database() AS d");
      expect(where?.s).toBe("public");
      if (mode === "postgres") expect([db.database.startsWith(TEST_DB_PREFIX), where?.d]).toEqual([true, db.database]);
      else expect(db.database).toBe("memory://");
      expect(await db.tables()).toEqual(["member", "note", "org", "plan_kind"]);
      expect((await db.foreignKeys()).map((f) => `${f.child}>${f.parent}`).sort()).toEqual(["member>org", "note>member", "org>plan_kind"]);
    });

    it("[INV-test-vitest-pglite-7] writes in one test are gone in the next, identities restart, and kept reference data stays", async () => {
      await seedRows(db);
      expect(await count(db, "note")).toBe(2);
      await db.reset({ keep: ["plan_kind"] });
      for (const t of ["org", "member", "note"]) expect(await count(db, t)).toBe(0);
      expect(await count(db, "plan_kind")).toBe(2);
      const [org] = await db.query<{ id: number }>("INSERT INTO org (name) VALUES ($1) RETURNING id", ["again"]);
      expect(org?.id).toBe(1);
    });

    it("[INV-test-vitest-pglite-7] the reset bypasses an append-only DELETE trigger that the application itself cannot", async () => {
      await seedRows(db);
      await expect(db.exec("DELETE FROM note")).rejects.toThrow(/append-only/);
      await db.reset({ keep: ["plan_kind"] });
      expect(await count(db, "note")).toBe(0);
    });

    it("[INV-test-vitest-pglite-8] keeping a table that references a reset table refuses and names both; an unknown kept table refuses", async () => {
      await expect(db.reset({ keep: ["member"] })).rejects.toThrow(/member references org/);
      await expect(db.reset({ keep: ["nope"] })).rejects.toThrow(/not a table/);
      await db.reset();
      expect(await count(db, "plan_kind")).toBe(0);
      // Put the migration's reference rows back, so the tests stay independent of their (shuffled) order.
      await db.exec("INSERT INTO plan_kind (code, label) VALUES ('basic', 'Basic'), ('plus', 'Plus')");
    });

    it("parameters bind as values, never as SQL", async () => {
      const hostile = "x'); DROP TABLE org; --";
      await db.query("INSERT INTO org (name) VALUES ($1)", [hostile]);
      const [row] = await db.query<{ name: string }>("SELECT name FROM org WHERE name = $1", [hostile]);
      expect(row?.name).toBe(hostile);
      expect(await db.tables()).toContain("org");
    });

    it("[INV-test-vitest-pglite-7] two test databases at once never see each other's tables", async () => {
      const other = await createTestDb({ env: ENV(mode, pgUrl), setupSql: ["CREATE TABLE org (id int)", "INSERT INTO org VALUES (7)"] });
      try {
        if (mode === "postgres") expect(other.database).not.toBe(db.database);
        expect(await other.tables()).toEqual(["org"]);
        expect(await count(other, "org")).toBe(1);
        expect(await count(db, "org")).toBe(0);
      } finally {
        await other.close();
      }
      await expect(other.query("SELECT 1")).rejects.toThrow(/closed/);
      await other.close();
    });

    it("[INV-test-vitest-pglite-7] a drizzle-kit migration qualified with \"public\" applies, and what a database wrote is gone after close", async () => {
      const d = await createTestDb({ migrations: DRIZZLE, env: ENV(mode, pgUrl), setupSql: ["CREATE TABLE public.leak (id int)"] });
      try {
        expect(await d.tables()).toEqual(["account", "leak", "org"]);
        const [o] = await d.query<{ id: number }>("INSERT INTO org (name) VALUES ($1) RETURNING id", ["first"]);
        const [a] = await d.query<{ role: string }>("INSERT INTO account (org_id) VALUES ($1) RETURNING role", [o?.id]);
        expect(a?.role).toBe("member");
        await expect(d.query("INSERT INTO account (org_id, role) VALUES ($1, 'guest')", [o?.id])).rejects.toThrow(/enum/);
        expect((await d.foreignKeys()).map((f) => `${f.child}>${f.parent}`)).toEqual(["account>org"]);
        await d.reset();
        expect(await count(d, "org")).toBe(0);
      } finally {
        await d.close();
      }
      const again = await createTestDb({ env: ENV(mode, pgUrl) });
      try {
        expect(await again.tables()).toEqual([]);
      } finally {
        await again.close();
      }
    });
  });
}

export async function count(db: TestDb, table: string): Promise<number> {
  const [r] = await db.query<{ n: string | number }>(`SELECT count(*) AS n FROM "${table}"`);
  return Number(r?.n);
}

export async function seedRows(db: TestDb): Promise<void> {
  const [org] = await db.query<{ id: number }>("INSERT INTO org (name, plan) VALUES ($1, $2) RETURNING id", ["first", "basic"]);
  const [m] = await db.query<{ id: number }>("INSERT INTO member (org_id, email) VALUES ($1, $2) RETURNING id", [org?.id, "member@example.test"]);
  await db.query("INSERT INTO note (member_id, body) VALUES ($1, $2), ($1, $3)", [m?.id, "one", "two"]);
}
