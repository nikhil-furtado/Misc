// Driver-neutral helpers. postgres-js returns raw query results as an array (a RowList), PGlite as `{ rows }`, and
// postgres-js refuses a hand-written BEGIN on a pool. These helpers are the one place either difference is handled.
import type { ExtractTablesWithRelations, SQL } from "drizzle-orm";
import type { PgTransaction, PgQueryResultHKT } from "drizzle-orm/pg-core";
import type { Db, DbHandle, DbSchema } from "./client";

/** A transaction handle from withTx. */
export type Tx<S extends DbSchema = DbSchema> = PgTransaction<PgQueryResultHKT, S, ExtractTablesWithRelations<S>>;
type Executor = { execute(query: SQL): PromiseLike<unknown> };

const dbOf = (x: Db | DbHandle | Executor): Executor => ("db" in x && "driver" in x ? x.db : x);

/**
 * Runs a raw SQL query and returns its rows as plain objects, the same shape on both drivers: int8 and numeric as
 * strings, json and jsonb parsed, bytea as a plain Uint8Array, timestamps as the driver's text. Use the query builder for typed columns.
 */
export async function queryRows<T extends Record<string, unknown> = Record<string, unknown>>(
  target: Db | DbHandle | Tx | Executor,
  query: SQL,
): Promise<T[]> {
  const result = await dbOf(target).execute(query);
  const rows = Array.isArray(result) ? result : ((result as { rows?: unknown } | null)?.rows ?? []);
  if (!Array.isArray(rows)) throw new TypeError("queryRows: the driver returned no rows array");
  return rows.map((r) => {
    const row: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(r as Record<string, unknown>)) row[k] = plainBytes(v);
    return row as T;
  });
}

/** bytea as a plain Uint8Array on both drivers: postgres-js returns a Buffer (a Uint8Array subclass), PGlite does not. */
function plainBytes(v: unknown): unknown {
  if (v instanceof Uint8Array && Object.getPrototypeOf(v) !== Uint8Array.prototype) return new Uint8Array(v.buffer, v.byteOffset, v.byteLength);
  return Array.isArray(v) ? v.map(plainBytes) : v;
}

/** Runs `fn` in one transaction on one connection (sql.begin on postgres-js); a throw rolls it back. */
export function withTx<S extends DbSchema, T>(target: Db<S> | DbHandle<S>, fn: (tx: Tx<S>) => Promise<T>): Promise<T> {
  const db = "driver" in target ? target.db : target;
  return db.transaction(fn);
}

type PgliteLike = { exec(sql: string): Promise<unknown>; transaction<T>(fn: (tx: { exec(sql: string): Promise<unknown> }) => Promise<T>): Promise<T> };
type PostgresJsLike = { begin<T>(fn: (tx: { unsafe(sql: string): { simple(): Promise<unknown> } }) => Promise<T>): Promise<T> };

/**
 * Runs a multi-statement script atomically: PGlite in its transaction, postgres-js inside sql.begin (a raw BEGIN on a
 * pool fails with UNSAFE_TRANSACTION). Either the whole script lands or none of it does.
 */
export async function runScript(handle: DbHandle, script: string): Promise<void> {
  if (handle.driver === "postgres") {
    await (handle.raw as unknown as PostgresJsLike).begin(async (tx) => {
      // data-layer-allow: runScript runs a migration file the caller owns, never request input
      await tx.unsafe(script).simple();
    });
    return;
  }
  await (handle.raw as unknown as PgliteLike).transaction(async (tx) => {
    await tx.exec(script);
  });
}
