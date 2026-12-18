// Checks a Drizzle schema module against the data-layer rules, and finds orphans of soft references at run time.
import { getTableName, is, sql } from "drizzle-orm";
import { getTableConfig, PgTable, type PgColumn } from "drizzle-orm/pg-core";
import type { Db, DbHandle } from "./client";
import { queryRows } from "./rows";

export type SchemaRule = "timestamp-without-time-zone" | "float-money" | "no-primary-key";
export interface SchemaFinding {
  readonly rule: SchemaRule;
  readonly table: string;
  readonly column?: string;
  readonly message: string;
}

/** Column names that hold money: amounts, prices, totals, fees, balances, or a minor-unit suffix. */
export const MONEY_NAME = /(?:^|_)(?:amount|price|total|subtotal|fee|fees|cost|balance|tax|discount|refund|payout|salary|money)(?:_|$)|_(?:paise|cents|minor)$/i;
const FLOAT = /^(?:real|double precision|float[48]?)$/;
const snakeCase = (name: string): string => name.replace(/([a-z0-9])([A-Z])/g, "$1_$2").toLowerCase();

/**
 * Lints every table exported by a schema module (or a list of tables): timestamps must carry a time zone, money-named
 * columns must not be floating point, and every table needs a primary key. Non-table exports are ignored.
 */
export function lintSchema(schema: Record<string, unknown> | readonly unknown[]): SchemaFinding[] {
  const out: SchemaFinding[] = [];
  for (const t of Object.values(schema)) {
    if (!is(t, PgTable)) continue;
    const cfg = getTableConfig(t);
    const table = cfg.schema ? `${cfg.schema}.${cfg.name}` : cfg.name;
    if (!cfg.columns.some((c) => c.primary) && cfg.primaryKeys.length === 0) {
      out.push({ rule: "no-primary-key", table, message: `${table} has no primary key` });
    }
    for (const c of cfg.columns) {
      const type = c.getSQLType().toLowerCase();
      if (/^timestamp(?:\s*\(\d+\))?(?: without time zone)?$/.test(type)) {
        out.push({ rule: "timestamp-without-time-zone", table, column: c.name, message: `${table}.${c.name} is ${type}; use timestamptz (ts())` });
      }
      // A camelCase key (Drizzle casing: "snake_case" stores it snake_cased) is judged by its snake_case form.
      if (FLOAT.test(type) && MONEY_NAME.test(snakeCase(c.name))) {
        out.push({ rule: "float-money", table, column: c.name, message: `${table}.${c.name} holds money in ${type}; use integer minor units (money())` });
      }
    }
  }
  return out;
}

const tableOf = (c: PgColumn): PgTable => c.table;
const ident = (t: PgTable) => {
  const s = getTableConfig(t).schema;
  return s ? sql`${sql.identifier(s)}.${sql.identifier(getTableName(t))}` : sql.identifier(getTableName(t));
};

/**
 * Counts rows whose soft reference (a ref() column, no foreign key) points at no row of the parent column. Null
 * references are not orphans. Works for a table that references itself.
 */
export async function countOrphans(target: Db | DbHandle, child: PgColumn, parent: PgColumn): Promise<number> {
  const c = sql.identifier(child.name);
  const p = sql.identifier(parent.name);
  const rows = await queryRows<{ n: string | number }>(
    target,
    sql`SELECT count(*) AS n FROM ${ident(tableOf(child))} AS ch WHERE ch.${c} IS NOT NULL AND NOT EXISTS (SELECT 1 FROM ${ident(tableOf(parent))} AS pa WHERE pa.${p} = ch.${c})`,
  );
  return Number(rows[0]?.n ?? 0);
}
