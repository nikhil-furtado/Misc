// The column vocabulary every Drizzle schema uses, so a unit, nullability or time-zone decision is made once.
import { and, isNull, type SQL } from "drizzle-orm";
import { boolean, customType, jsonb, timestamp, varchar, type PgColumn } from "drizzle-orm/pg-core";
import { definePrefixes, newId, type Id } from "../../core-ids-utils/src/index";

/** Width of id() and ref(): an 8-character prefix, "_" and a 26-character sortable id fit. */
export const ID_LENGTH = 36;
export type MoneyUnit = "paise" | "cents" | "minor";

/** Throws RangeError unless `value` is a whole number of minor units JavaScript holds exactly (|n| <= 2^53 - 1). */
export function assertSafeMinor(value: unknown, column = "money"): number {
  if (typeof value !== "number" || !Number.isSafeInteger(value)) {
    const what = typeof value === "number" ? (Number.isInteger(value) ? "beyond the safe-integer range" : "not a whole number") : `a ${typeof value}`;
    throw new RangeError(`${column}: money must be a whole number of minor units within +/-(2^53 - 1); got ${what}`);
  }
  return value;
}

/**
 * Money as int8 minor units read as a JS number. The column name must end in `_<unit>` (amount_paise), so a unit
 * mistake shows in review. Writes and reads outside the safe-integer range throw instead of rounding.
 */
export function money(name: string, opts: { readonly unit: MoneyUnit }) {
  if (!name.endsWith(`_${opts.unit}`)) throw new RangeError(`money column "${name}" must end in _${opts.unit}`);
  const col = customType<{ data: number; driverData: string | number | bigint }>({
    dataType: () => "bigint",
    toDriver: (v) => assertSafeMinor(v, name),
    fromDriver: (v) => assertSafeMinor(typeof v === "number" ? v : Number(v), name),
  });
  return col(name);
}

/** timestamptz read as a Date. Storage is UTC; render in the user's zone. */
export const ts = (name: string) => timestamp(name, { withTimezone: true, mode: "date" });
export const createdAt = () => ts("created_at").notNull().defaultNow();
/** Bumped by the query builder on update; add updatedAtTrigger(table) when raw SQL may update the table too. */
export const updatedAt = () => ts("updated_at").notNull().defaultNow().$onUpdate(() => new Date());
export const deletedAt = () => ts("deleted_at");
export const timestamps = () => ({ createdAt: createdAt(), updatedAt: updatedAt() });
export const softDelete = () => ({ deletedAt: deletedAt() });

/** A non-null boolean with a default (false unless given). */
export const flag = (name: string, dflt = false) => boolean(name).notNull().default(dflt);

/** The primary key `id`: a prefixed sortable id (`ord_01J...`) made on insert. The prefix is 2 to 8 lower-case characters. */
export function id<const P extends string>(prefix: P) {
  definePrefixes({ id: prefix });
  return varchar("id", { length: ID_LENGTH }).primaryKey().$type<Id<P>>().$defaultFn(() => newId(prefix));
}

/** A soft reference to another table's id, same width, no foreign key: check orphans with countOrphans in tests. */
export const ref = <const P extends string = string>(name: string) => varchar(name, { length: ID_LENGTH }).$type<Id<P>>();

/** jsonb typed as T. */
export const json = <T>(name: string) => jsonb(name).$type<T>();

/** `deleted_at IS NULL`, and-ed with any further conditions: the read filter a soft-deleting table must not forget. */
export function softDeleteWhere(table: { readonly deletedAt: PgColumn }, ...more: (SQL | undefined)[]): SQL {
  return and(isNull(table.deletedAt), ...more) as SQL;
}

const IDENT = /^[a-z_][a-z0-9_]{0,62}$/;
/**
 * SQL for a hand-written migration: a BEFORE UPDATE trigger that sets updated_at through dbc_set_updated_at() (shipped
 * in this module's migrations), so raw SQL updates cannot leave it stale. Lower-case snake_case names only.
 */
export function updatedAtTrigger(table: string, schema = "public"): string {
  for (const n of [table, schema]) if (!IDENT.test(n)) throw new RangeError("updatedAtTrigger takes lower-case snake_case names only");
  return `CREATE OR REPLACE TRIGGER ${table}_set_updated_at BEFORE UPDATE ON ${schema}.${table} FOR EACH ROW EXECUTE FUNCTION dbc_set_updated_at();`;
}
