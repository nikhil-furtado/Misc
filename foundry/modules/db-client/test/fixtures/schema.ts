// A fixture schema that uses every column helper; drizzle-kit generates test/fixtures/migrations/0001_tables.sql from it.
import { index, pgTable, text } from "drizzle-orm/pg-core";
import { createdAt, deletedAt, flag, id, json, money, ref, softDelete, timestamps, ts, updatedAt } from "../../src/index";

export const customers = pgTable("dbc_fx_customers", {
  id: id("cus"),
  name: text("name").notNull(),
  active: flag("active", true),
  ...timestamps(),
  ...softDelete(),
});

export const orders = pgTable(
  "dbc_fx_orders",
  {
    id: id("ord"),
    customerId: ref<"cus">("customer_id").notNull(),
    totalPaise: money("total_paise", { unit: "paise" }).notNull(),
    tipCents: money("tip_cents", { unit: "cents" }),
    meta: json<{ source: string; tags: string[] }>("meta"),
    placedAt: ts("placed_at").notNull(),
    archived: flag("archived"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
    deletedAt: deletedAt(),
  },
  (t) => [index("dbc_fx_orders_customer_idx").on(t.customerId)],
);
