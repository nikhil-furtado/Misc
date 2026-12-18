// The real-Postgres leg: the same driver suite on postgres-js against a pg-sandbox server, plus what PGlite cannot
// show (pool transactions, concurrency, connection settings). Run it through tools/pg-sandbox/with-pg.mjs.
// Without FOUNDRY_PG_URL the leg FAILS, unless FOUNDRY_PG_OPTIONAL=1 records a PGlite-only (verified-partial) run.
import { eq, sql } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { createDb, closeDb, getDb, queryRows, runScript, withTx } from "../../src/server";
import { runDriverSuite } from "../driver-suite";
import { freshDatabase, openPostgres, pgUrl, schema } from "../helpers";

const base = pgUrl();
const optional = process.env["FOUNDRY_PG_OPTIONAL"] === "1";

it("[INV-db-client-3] the postgres-js leg ran against a real Postgres server", async () => {
  if (base === undefined && optional) {
    process.stderr.write("db-client: the real-Postgres leg was skipped (FOUNDRY_PG_OPTIONAL=1): the run is verified-partial at best\n");
    return;
  }
  expect(base, "FOUNDRY_PG_URL is unset: run this leg through tools/pg-sandbox/with-pg.mjs (or set FOUNDRY_PG_OPTIONAL=1 to record a PGlite-only run)").toBeDefined();
  const h = await createDb({ env: { APP_ENV: "test" }, url: base ?? "" });
  try {
    expect(h.driver).toBe("postgres");
    const [row] = await queryRows<{ v: string }>(h, sql`SELECT current_setting('server_version_num') AS v`);
    expect(Number(row?.v)).toBeGreaterThanOrEqual(160000);
  } finally {
    await h.close();
  }
});

const describePg = base === undefined ? describe.skip : describe;

if (base !== undefined) {
  runDriverSuite("postgres-js", async () => {
    const d = await freshDatabase(base, "suite");
    return { handle: await openPostgres(d.url), done: d.drop };
  });
}

describePg("postgres-js only", () => {
  it("[INV-db-client-18] a hand-written BEGIN on the pool is refused (UNSAFE_TRANSACTION) while runScript and withTx work", async () => {
    const d = await freshDatabase(base ?? "", "begin");
    const h = await openPostgres(d.url, { poolMax: 4 });
    try {
      const err = await h.db.execute(sql`BEGIN`).then(() => null, (e: unknown) => e);
      const code = (err as { code?: string; cause?: { code?: string } } | null)?.cause?.code ?? (err as { code?: string } | null)?.code;
      expect(code).toBe("UNSAFE_TRANSACTION");
      await runScript(h, "CREATE TABLE t (x int);\nINSERT INTO t VALUES (1);");
      expect(await withTx(h, async (tx) => queryRows(tx, sql`SELECT count(*)::int AS n FROM t`))).toEqual([{ n: 1 }]);
    } finally {
      await h.close();
      await d.drop();
    }
  });

  it("[INV-db-client-7] concurrent transactions really overlap, and row locks keep a read-modify-write exact", async () => {
    const d = await freshDatabase(base ?? "", "race");
    const h = await openPostgres(d.url, { poolMax: 6 });
    try {
      await runScript(h, "CREATE TABLE counter (id int PRIMARY KEY, n int NOT NULL);\nINSERT INTO counter VALUES (1, 0);");
      let release: () => void = () => {};
      const held = new Promise<void>((r) => (release = r));
      let locked: () => void = () => {};
      const isLocked = new Promise<void>((r) => (locked = r));
      const holder = withTx(h, async (tx) => {
        await tx.execute(sql`SELECT n FROM counter WHERE id = 1 FOR UPDATE`);
        locked();
        await held;
      });
      await isLocked;
      const blocked = await withTx(h, (tx) => tx.execute(sql`SELECT n FROM counter WHERE id = 1 FOR UPDATE NOWAIT`)).then(() => "ran", (e: unknown) => String((e as { cause?: { code?: string } }).cause?.code ?? e));
      expect(blocked).toBe("55P03");
      release();
      await holder;
      await Promise.all(
        Array.from({ length: 20 }, () =>
          withTx(h, async (tx) => {
            const [r] = await queryRows<{ n: number }>(tx, sql`SELECT n FROM counter WHERE id = 1 FOR UPDATE`);
            await tx.execute(sql`UPDATE counter SET n = ${(r?.n ?? 0) + 1} WHERE id = 1`);
          }),
        ),
      );
      expect(await queryRows(h, sql`SELECT n FROM counter`)).toEqual([{ n: 20 }]);
    } finally {
      await h.close();
      await d.drop();
    }
  });

  it("[INV-db-client-16] a pooled connection the server kills does not crash the process; the next query reconnects", async () => {
    const d = await freshDatabase(base ?? "", "kill");
    const h = await openPostgres(d.url, { poolMax: 1 });
    const crashes: unknown[] = [];
    const onCrash = (e: unknown) => crashes.push(e);
    process.on("uncaughtException", onCrash);
    process.on("unhandledRejection", onCrash);
    try {
      const [before] = await queryRows<{ pid: number }>(h, sql`SELECT pg_backend_pid() AS pid`);
      const admin = await openPostgres(d.url, { poolMax: 1 });
      await queryRows(admin, sql`SELECT pg_terminate_backend(${before?.pid ?? 0})`);
      await admin.close();
      await new Promise((r) => setTimeout(r, 200));
      const [after] = await queryRows<{ pid: number }>(h, sql`SELECT pg_backend_pid() AS pid`);
      expect(after?.pid).not.toBe(before?.pid);
      expect(crashes).toEqual([]);
    } finally {
      process.off("uncaughtException", onCrash);
      process.off("unhandledRejection", onCrash);
      await h.close();
      await d.drop();
    }
  });

  it("every pooled connection carries the statement and idle-in-transaction timeouts", async () => {
    const d = await freshDatabase(base ?? "", "conf");
    const h = await createDb({ env: { APP_ENV: "test", DATABASE_STATEMENT_TIMEOUT_MS: "1500" }, url: d.url });
    try {
      const rows = await queryRows(h, sql`SELECT current_setting('statement_timeout') AS s, current_setting('idle_in_transaction_session_timeout') AS i, current_setting('application_name') AS a`);
      expect(rows).toEqual([{ s: "1500ms", i: "1500ms", a: "foundry" }]);
      await expect(h.db.execute(sql`SELECT pg_sleep(3)`)).rejects.toThrow();
    } finally {
      await h.close();
      await d.drop();
    }
  });

  it("getDb opens one pool per key on the real server and closeDb ends it", async () => {
    const d = await freshDatabase(base ?? "", "cache");
    try {
      const opts = { env: { APP_ENV: "test", DATABASE_URL: d.url }, schema, key: "pg-leg" } as const;
      const [a, b] = await Promise.all([getDb(opts), getDb(opts)]);
      expect(a).toBe(b);
      expect(a.driver).toBe("postgres");
      await runScript(a, "CREATE TABLE IF NOT EXISTS dbc_fx_customers (id varchar(36) PRIMARY KEY, name text NOT NULL, active boolean NOT NULL DEFAULT true, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(), deleted_at timestamptz)");
      await a.db.insert(schema.customers).values({ name: "Pooled" });
      expect(await a.db.select({ n: schema.customers.name }).from(schema.customers).where(eq(schema.customers.name, "Pooled"))).toEqual([{ n: "Pooled" }]);
    } finally {
      await closeDb("pg-leg");
      await d.drop();
    }
  });
});
