// The one usage snippet, type-checked and run as the offline smoke (PGlite in memory, no socket). In an app the
// schema lives in its own files and the env record comes from the generated env file; literals stand in here.
import { eq, sql } from "drizzle-orm";
import { pgTable } from "drizzle-orm/pg-core";
import { createdAt, dbBootProblems, flag, id, json, lintSchema, money, ref, softDelete, softDeleteWhere, ts, updatedAt } from "../src/index";
import { createDb, createTestDb, queryRows, runScript, withTx } from "../src/server";

export const invoices = pgTable("app_invoices", {
  id: id("inv"),
  customerId: ref<"cus">("customer_id").notNull(),
  totalPaise: money("total_paise", { unit: "paise" }).notNull(),
  paid: flag("paid"),
  lines: json<{ sku: string; qty: number }[]>("lines"),
  dueAt: ts("due_at"),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
  ...softDelete(),
});

const DDL = `CREATE TABLE app_invoices (
  id varchar(36) PRIMARY KEY, customer_id varchar(36) NOT NULL, total_paise bigint NOT NULL,
  paid boolean NOT NULL DEFAULT false, lines jsonb, due_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(), deleted_at timestamptz
);`;

export async function runUsage(): Promise<{ driver: string; open: number; total: number; lint: number; refused: readonly string[] }> {
  // Outside production an unset DATABASE_URL means embedded PGlite; createTestDb is the same thing in memory.
  const local = await createDb({ env: { APP_ENV: "development", PGLITE_DATA_DIR: "memory://" }, schema: { invoices } });
  await local.close();
  const db = await createTestDb({ schema: { invoices }, extensions: ["pgcrypto"] });
  try {
    await runScript(db, DDL);
    await withTx(db, async (tx) => {
      await tx.insert(invoices).values({ customerId: "cus_01HZX0000000000000000000AB", totalPaise: 125_000, lines: [{ sku: "room", qty: 2 }] });
      await tx.insert(invoices).values({ customerId: "cus_01HZX0000000000000000000AB", totalPaise: 9_900, deletedAt: new Date() });
    });
    const open = await db.db.select().from(invoices).where(softDeleteWhere(invoices, eq(invoices.paid, false)));
    const [sum] = await queryRows<{ total: string }>(db, sql`SELECT sum(total_paise)::bigint AS total FROM app_invoices`);
    return {
      driver: db.driver,
      open: open.length,
      total: Number(sum?.total ?? 0),
      lint: lintSchema({ invoices }).length,
      // In production the same boot check refuses a missing DATABASE_URL by name.
      refused: dbBootProblems({ APP_ENV: "production" }),
    };
  } finally {
    await db.close();
  }
}
