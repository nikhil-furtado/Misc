// The suite both drivers run: test/pglite.test.ts on PGlite, test/pg/postgres.test.ts on postgres-js against the
// pg-sandbox server. Same titles, same expectations: a difference between the drivers fails one of the two files.
import { eq, sql } from "drizzle-orm";
import { pgTable, varchar } from "drizzle-orm/pg-core";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { ref, softDeleteWhere } from "../src/index";
import type { DbHandle } from "../src/index";
import { applyMigrations, countOrphans, DB_CLIENT_MIGRATIONS, queryRows, runScript, withTx } from "../src/server";
import { FIXTURE_MIGRATIONS, schema } from "./helpers";

const { customers, orders } = schema;
type Handle = DbHandle<typeof schema>;

/** What a raw query returns on either driver; timestamps are rendered by the query so their text is the same. */
export const EXPECTED_ROW = {
  i: 1,
  b: "9007199254740993",
  n: "12.50",
  j: { a: [1, "two"], b: null },
  f: true,
  z: null,
  t: "x",
  at: "2026-03-01T10:00:00Z",
  by: new Uint8Array([1, 2, 255]),
  bs: [new Uint8Array([171])],
};

/** A table with a nullable soft reference, created by the orphan test (no migration): NULL is never an orphan. */
const notes = pgTable("dbc_fx_notes", { id: varchar("id", { length: 36 }).primaryKey(), customerId: ref<"cus">("customer_id") });

export function runDriverSuite(label: string, open: () => Promise<{ handle: Handle; done: () => Promise<void> }>): void {
  describe(`driver suite: ${label}`, () => {
    let h: Handle;
    let done: () => Promise<void>;
    let applied: string[] = [];
    beforeAll(async () => {
      ({ handle: h, done } = await open());
      applied = await applyMigrations(h, [DB_CLIENT_MIGRATIONS, FIXTURE_MIGRATIONS]);
    }, 60_000);
    afterAll(async () => {
      await h?.close();
      await done?.();
    });

    it("[INV-db-client-17] migrations apply directory by directory, files in filename order, hand-written SQL after generated", async () => {
      expect(applied).toEqual(["0001_dbc_set_updated_at.sql", "0001_tables.sql", "0002_integrity.sql"]);
      const checks = await queryRows<{ conname: string }>(h, sql`SELECT conname FROM pg_constraint WHERE conname = 'dbc_fx_orders_total_nonneg'`);
      expect(checks).toHaveLength(1);
      const idx = await queryRows(h, sql`SELECT indexname FROM pg_indexes WHERE indexname = 'dbc_fx_customers_live_name'`);
      expect(idx).toHaveLength(1);
    });

    it("[INV-db-client-5] queryRows returns the same plain rows on both drivers", async () => {
      const rows = await queryRows(
        h,
        sql`SELECT 1::int AS i, 9007199254740993::bigint AS b, 12.50::numeric(10,2) AS n, '{"a":[1,"two"],"b":null}'::jsonb AS j,
                   true AS f, NULL::text AS z, ${"x"}::text AS t,
                   to_char(timestamptz '2026-03-01 10:00:00+00' AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') AS at,
                   '\\x0102ff'::bytea AS by, ARRAY['\\xab'::bytea] AS bs`,
      );
      expect(Array.isArray(rows)).toBe(true);
      expect(rows).toEqual([EXPECTED_ROW]);
      expect(Object.getPrototypeOf(rows)).toBe(Array.prototype);
      expect(Object.getPrototypeOf(rows[0])).toBe(Object.prototype);
      // bytea is one type on both drivers (postgres-js alone would hand back a Buffer).
      expect(Object.getPrototypeOf(rows[0]?.["by"])).toBe(Uint8Array.prototype);
      expect(Object.getPrototypeOf((rows[0]?.["bs"] as unknown[])[0])).toBe(Uint8Array.prototype);
      expect(await queryRows(h, sql`SELECT 1 AS x WHERE false`)).toEqual([]);
    });

    it("[INV-db-client-4] a failing script or transaction leaves nothing behind; a good one lands whole", async () => {
      await expect(runScript(h, "CREATE TABLE dbc_fx_atomic (x int);\nINSERT INTO dbc_fx_atomic VALUES (1);\nSELECT * FROM dbc_fx_missing_table;")).rejects.toThrow();
      expect(await queryRows(h, sql`SELECT to_regclass('public.dbc_fx_atomic')::text AS t`)).toEqual([{ t: null }]);
      await runScript(h, "CREATE TABLE dbc_fx_atomic (x int);\nINSERT INTO dbc_fx_atomic VALUES (1), (2);");
      expect(await queryRows(h, sql`SELECT count(*)::int AS n FROM dbc_fx_atomic`)).toEqual([{ n: 2 }]);
      await expect(applyMigrations(h, [FIXTURE_MIGRATIONS])).rejects.toThrow(/migration 0001_tables\.sql failed and was rolled back/);
      await expect(
        withTx(h, async (tx) => {
          await tx.insert(customers).values({ name: "Rolled Back" });
          throw new Error("boom");
        }),
      ).rejects.toThrow("boom");
      expect(await h.db.select().from(customers).where(eq(customers.name, "Rolled Back"))).toEqual([]);
      const id = await withTx(h, async (tx) => (await tx.insert(customers).values({ name: "Kept" }).returning({ id: customers.id }))[0]?.id);
      expect(id).toMatch(/^cus_[0-9A-HJKMNP-TV-Z]{26}$/);
    });

    it("[INV-db-client-6] money round-trips at the safe-integer boundary and refuses overflow explicitly", async () => {
      const [c] = await h.db.insert(customers).values({ name: "Money" }).returning();
      if (!c) throw new Error("no customer");
      const at = new Date("2026-01-01T00:00:00Z");
      for (const v of [Number.MAX_SAFE_INTEGER, 0, 1]) {
        const [o] = await h.db.insert(orders).values({ customerId: c.id, totalPaise: v, tipCents: -Number.MAX_SAFE_INTEGER, placedAt: at }).returning();
        expect(o?.totalPaise).toBe(v);
        expect(o?.tipCents).toBe(-Number.MAX_SAFE_INTEGER);
        if (!o) throw new Error("no order");
        const [back] = await h.db.select().from(orders).where(eq(orders.id, o.id));
        expect(back?.totalPaise).toBe(v);
      }
      for (const bad of [Number.MAX_SAFE_INTEGER + 1, 1.5, Number.NaN, Number.POSITIVE_INFINITY]) {
        await expect(h.db.insert(orders).values({ customerId: c.id, totalPaise: bad, placedAt: at })).rejects.toThrow(/total_paise: money must be a whole number/);
      }
      await runScript(h, `INSERT INTO dbc_fx_orders (id, customer_id, total_paise, placed_at) VALUES ('ord_raw', '${c.id}', 9007199254740993, now())`);
      await expect(h.db.select().from(orders).where(eq(orders.id, "ord_raw"))).rejects.toThrow(/beyond the safe-integer range/);
      await runScript(h, "DELETE FROM dbc_fx_orders WHERE id = 'ord_raw'");
    });

    it("[INV-db-client-12] the updated_at trigger bumps a row changed by raw SQL", async () => {
      const [c] = await h.db.insert(customers).values({ name: "Trigger" }).returning();
      if (!c) throw new Error("no customer");
      const old = new Date("2020-01-01T00:00:00Z");
      const [o] = await h.db.insert(orders).values({ customerId: c.id, totalPaise: 5, placedAt: old, updatedAt: old }).returning();
      if (!o) throw new Error("no order");
      expect(o.updatedAt.toISOString()).toBe(old.toISOString());
      await runScript(h, `UPDATE dbc_fx_orders SET archived = true WHERE id = '${o.id}'`);
      const [after] = await h.db.select().from(orders).where(eq(orders.id, o.id));
      expect(after?.archived).toBe(true);
      expect(after?.updatedAt.getTime()).toBeGreaterThan(old.getTime());
    });

    it("[INV-db-client-13] countOrphans finds soft references that point at no row", async () => {
      const [c] = await h.db.insert(customers).values({ name: "Parent" }).returning();
      if (!c) throw new Error("no customer");
      const at = new Date();
      const before = await countOrphans(h, orders.customerId, customers.id);
      await h.db.insert(orders).values({ customerId: c.id, totalPaise: 1, placedAt: at });
      await h.db.insert(orders).values({ customerId: "cus_01HZZZZZZZZZZZZZZZZZZZZZZZ", totalPaise: 1, placedAt: at });
      expect(await countOrphans(h, orders.customerId, customers.id)).toBe(before + 1);
      await runScript(h, "CREATE TABLE dbc_fx_notes (id varchar(36) PRIMARY KEY, customer_id varchar(36))");
      await h.db.insert(notes).values([
        { id: "n1", customerId: null },
        { id: "n2", customerId: c.id },
        { id: "n3", customerId: "cus_01HYYYYYYYYYYYYYYYYYYYYYYY" },
      ]);
      expect(await countOrphans(h, notes.customerId, customers.id)).toBe(1);
    });

    it("soft-deleted rows are filtered by softDeleteWhere, ids carry their prefix, extensions load", async () => {
      await h.db.insert(customers).values([{ name: "Live One" }, { name: "Gone One", deletedAt: new Date() }, { name: "Idle One", active: false }]);
      const live = await h.db.select({ name: customers.name }).from(customers).where(softDeleteWhere(customers, eq(customers.active, true)));
      expect(live.map((r) => r.name)).toContain("Live One");
      expect(live.map((r) => r.name)).not.toContain("Gone One");
      // The extra conditions apply too: a live but inactive row is excluded.
      expect(live.map((r) => r.name)).not.toContain("Idle One");
      expect(await queryRows(h, sql`SELECT similarity('postgres', 'postgress') > 0.5 AS close`)).toEqual([{ close: true }]);
    });
  });
}
