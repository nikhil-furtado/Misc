// Test databases: a fresh in-memory PGlite with the given SQL migrations applied in filename order. Ordering, the
// ledger and checksums for real deployments belong to db-migrate; this applier is for tests and local scratch only.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { createDb, type DbHandle, type DbSchema } from "./client";
import { runScript } from "./rows";

const BREAKPOINT = "--> statement-breakpoint";

/** This module's own migrations (the dbc_set_updated_at() trigger function). Apply them before an app's. */
export const DB_CLIENT_MIGRATIONS = fileURLToPath(new URL("../migrations", import.meta.url));

/** A migration file as one script: Drizzle's statement breakpoints become statement ends; comment-only chunks drop. */
export function migrationScript(text: string): string {
  return text
    .split(BREAKPOINT)
    .map((chunk) => chunk.trim())
    .filter((chunk) => chunk.split("\n").some((l) => l.trim() !== "" && !l.trim().startsWith("--")))
    .map((chunk) => (chunk.endsWith(";") ? chunk : `${chunk};`))
    .join("\n");
}

/**
 * Applies every `*.sql` file of each directory, directories in the given order and files in filename order, each file
 * as one transaction. Returns the applied file names. A failing file names itself and leaves nothing of it applied.
 */
export async function applyMigrations(handle: DbHandle, dirs: readonly string[]): Promise<string[]> {
  const applied: string[] = [];
  for (const dir of dirs) {
    const files = readdirSync(dir).filter((f) => f.endsWith(".sql")).sort();
    for (const file of files) {
      const script = migrationScript(readFileSync(join(dir, file), "utf8"));
      if (script === "") continue;
      try {
        await runScript(handle, script);
      } catch (e) {
        throw new Error(`migration ${file} failed and was rolled back: ${e instanceof Error ? e.message : String(e)}`, { cause: e });
      }
      applied.push(file);
    }
  }
  return applied;
}

export interface TestDbOptions<S extends DbSchema = DbSchema> {
  readonly schema?: S;
  readonly extensions?: readonly string[];
  /** Directories of `*.sql` migrations, applied in order (DB_CLIENT_MIGRATIONS is applied first unless own is false). */
  readonly migrationsDirs?: readonly string[];
  readonly own?: boolean;
}

/** A fresh in-memory PGlite database with migrations applied. Close it in afterAll/afterEach. */
export async function createTestDb<S extends DbSchema = DbSchema>(opts: TestDbOptions<S> = {}): Promise<DbHandle<S>> {
  const handle = await createDb<S>({
    env: { APP_ENV: "test" },
    driver: "pglite",
    pgliteDir: "memory://",
    ...(opts.schema ? { schema: opts.schema } : {}),
    ...(opts.extensions ? { extensions: opts.extensions } : {}),
  });
  try {
    await applyMigrations(handle, [...(opts.own === false ? [] : [DB_CLIENT_MIGRATIONS]), ...(opts.migrationsDirs ?? [])]);
  } catch (e) {
    await handle.close();
    throw e;
  }
  return handle;
}
