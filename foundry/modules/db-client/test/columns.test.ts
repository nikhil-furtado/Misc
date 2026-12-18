// The column vocabulary: names, guards, the trigger helper, and the SQL drizzle-kit generates from them.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { getTableConfig, pgTable } from "drizzle-orm/pg-core";
import { describe, expect, it } from "vitest";
import { assertSafeMinor, flag, id, ID_LENGTH, json, money, ref, softDelete, timestamps, ts, updatedAtTrigger } from "../src/index";
import { migrationScript } from "../src/server";
import { FIXTURE_MIGRATIONS, schema } from "./helpers";

describe("columns", () => {
  it("[INV-db-client-15] drizzle-kit generates exactly the committed SQL snapshot for a schema using every helper", async () => {
    const kit = await import("drizzle-kit/api");
    const statements = await kit.generateMigration(kit.generateDrizzleJson({}), kit.generateDrizzleJson({ ...schema }));
    const norm = (s: string) => s.replace(/^--.*$/gm, "").replace(/\s+/g, " ").replace(/;\s*$/, "").trim();
    const snapshot = migrationScript(readFileSync(join(FIXTURE_MIGRATIONS, "0001_tables.sql"), "utf8"))
      .split(/;\n/)
      .map(norm)
      .filter((s) => s !== "");
    expect(statements.map(norm)).toEqual(snapshot);
  });

  it("money needs its unit suffix and only whole minor units within the safe-integer range pass", () => {
    expect(() => money("total", { unit: "paise" })).toThrow(/must end in _paise/);
    expect(() => money("total_cents", { unit: "paise" })).toThrow(/must end in _paise/);
    expect(getTableConfig(schema.orders).columns.find((c) => c.name === "total_paise")?.getSQLType()).toBe("bigint");
    expect(assertSafeMinor(Number.MAX_SAFE_INTEGER)).toBe(Number.MAX_SAFE_INTEGER);
    expect(assertSafeMinor(-Number.MAX_SAFE_INTEGER)).toBe(-Number.MAX_SAFE_INTEGER);
    expect(() => assertSafeMinor(Number.MAX_SAFE_INTEGER + 1, "x_paise")).toThrow(/x_paise: .*beyond the safe-integer range/);
    expect(() => assertSafeMinor(0.1)).toThrow(/not a whole number/);
    expect(() => assertSafeMinor("100")).toThrow(/a string/);
    expect(() => assertSafeMinor(10n)).toThrow(/a bigint/);
  });

  it("ids are prefixed and sized; refs share the width; helpers carry time zones, defaults and nullability", () => {
    expect(() => id("X")).toThrow(RangeError);
    expect(() => id("toolongprefix")).toThrow(RangeError);
    const cols = getTableConfig(schema.orders).columns;
    const byName = (n: string) => cols.find((c) => c.name === n);
    expect(byName("id")?.getSQLType()).toBe(`varchar(${ID_LENGTH})`);
    expect(byName("id")?.primary).toBe(true);
    expect(byName("customer_id")?.getSQLType()).toBe(`varchar(${ID_LENGTH})`);
    expect(byName("placed_at")?.getSQLType()).toBe("timestamp with time zone");
    expect(byName("deleted_at")?.notNull).toBe(false);
    expect(byName("archived")?.default).toBe(false);
    expect(byName("meta")?.getSQLType()).toBe("jsonb");
    expect(Object.keys(timestamps())).toEqual(["createdAt", "updatedAt"]);
    expect(Object.keys(softDelete())).toEqual(["deletedAt"]);
    const t = pgTable("dbc_fx_helpers", { f: flag("f", true), t: ts("t"), j: json<{ a: 1 }>("j"), r: ref("r") });
    const hc = getTableConfig(t).columns;
    expect(hc.map((c) => `${c.name} ${c.getSQLType()} ${c.notNull ? "not null" : "null"} ${String(c.default)}`)).toEqual([
      "f boolean not null true",
      "t timestamp with time zone null undefined",
      "j jsonb null undefined",
      `r varchar(${ID_LENGTH}) null undefined`,
    ]);
  });

  it("updatedAtTrigger takes plain snake_case names only, so it cannot carry injected SQL", () => {
    expect(updatedAtTrigger("orders")).toBe("CREATE OR REPLACE TRIGGER orders_set_updated_at BEFORE UPDATE ON public.orders FOR EACH ROW EXECUTE FUNCTION dbc_set_updated_at();");
    expect(updatedAtTrigger("orders", "billing")).toContain("ON billing.orders");
    for (const bad of ["Orders", "orders; DROP TABLE x", "o\"x", "", "1orders"]) expect(() => updatedAtTrigger(bad)).toThrow(RangeError);
    expect(() => updatedAtTrigger("orders", "public; x")).toThrow(RangeError);
  });
});
