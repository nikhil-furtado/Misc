// The schema lint against seeded bad tables and the clean fixture schema.
import { doublePrecision, integer, pgSchema, pgTable, primaryKey, real, text, timestamp, varchar } from "drizzle-orm/pg-core";
import { describe, expect, it } from "vitest";
import { lintSchema, MONEY_NAME } from "../src/index";
import { schema } from "./helpers";

const bad = {
  events: pgTable("bad_events", { id: varchar("id", { length: 36 }).primaryKey(), at: timestamp("at"), at3: timestamp("at3", { precision: 3 }) }),
  prices: pgTable("bad_prices", { id: integer("id").primaryKey(), amount: real("amount"), totalPaise: doublePrecision("total_paise"), ratio: real("ratio") }),
  keyless: pgTable("bad_keyless", { note: text("note") }),
  joined: pgTable("ok_joined", { a: text("a").notNull(), b: text("b").notNull() }, (t) => [primaryKey({ columns: [t.a, t.b] })]),
  scoped: pgSchema("billing").table("bad_scoped", { name: text("name") }),
  // camelCase keys, as a schema written for Drizzle's casing: "snake_case" has them.
  camel: pgTable("bad_camel", { id: integer("id").primaryKey(), unitPrice: doublePrecision(), taxAmount: real("taxAmount"), latitude: real() }),
  notATable: { hello: "world" },
};

describe("schema lint", () => {
  it("[INV-db-client-11] flags timestamps without a time zone, floating-point money and tables without a primary key", () => {
    const findings = lintSchema(bad);
    expect(findings.map((f) => `${f.rule} ${f.table}${f.column ? `.${f.column}` : ""}`).sort()).toEqual(
      [
        "float-money bad_camel.taxAmount",
        "float-money bad_camel.unitPrice",
        "float-money bad_prices.amount",
        "float-money bad_prices.total_paise",
        "no-primary-key bad_keyless",
        "no-primary-key billing.bad_scoped",
        "timestamp-without-time-zone bad_events.at",
        "timestamp-without-time-zone bad_events.at3",
      ].sort(),
    );
    expect(findings.every((f) => f.message.length > 10)).toBe(true);
  });

  it("the fixture schema built from the helpers is clean, as a record or a list", () => {
    expect(lintSchema(schema)).toEqual([]);
    expect(lintSchema([schema.customers, schema.orders])).toEqual([]);
    expect(lintSchema({})).toEqual([]);
  });

  it("money names match amounts, prices, totals and unit suffixes but not look-alikes", () => {
    for (const n of ["amount", "total_paise", "unit_price", "fee", "tip_cents", "balance_minor", "tax"]) expect(MONEY_NAME.test(n)).toBe(true);
    for (const n of ["ratio", "latitude", "taxonomy", "priceless_note", "amounted"]) expect(MONEY_NAME.test(n)).toBe(false);
  });
});
