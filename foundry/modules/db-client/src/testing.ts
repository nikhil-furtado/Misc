// Test databases: a fresh in-memory PGlite with the given SQL migrations applied in filename order. Ordering, the
// ledger and checksums for real deployments belong to db-migrate; this applier is for tests and local scratch only.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { EnvError, type EnvSource } from "../../core-config-env/src/index";
import { createDb, type DbHandle, type DbSchema } from "./client";
import { processEnv } from "./env";
import { isProductionLike, type DbGuardOptions } from "./guard";
import { runScript } from "./rows";

const BREAKPOINT = "--> statement-breakpoint";

/** This module's own migrations (the dbc_set_updated_at() trigger function). Apply them before an app's. */
export const DB_CLIENT_MIGRATIONS = fileURLToPath(new URL("../migrations", import.meta.url));

/** The chunk without its trailing comment lines, to see whether its last statement already ends in ";". */
const withoutTrailingComments = (chunk: string): string => {
  const lines = chunk.split("\n");
  while (lines.length > 0 && /^\s*(?:--.*)?$/.test(lines[lines.length - 1] ?? "")) lines.pop();
  return lines.join("\n").trimEnd();
};

/** A migration file as one script: Drizzle's statement breakpoints become statement ends; comment-only chunks drop. */
export function migrationScript(text: string): string {
  return text
    .split(BREAKPOINT)
    .map((chunk) => chunk.trim())
    .filter((chunk) => chunk.split("\n").some((l) => l.trim() !== "" && !l.trim().startsWith("--")))
    .map((chunk) => (withoutTrailingComments(chunk).endsWith(";") ? chunk : `${chunk}\n;`))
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
  /**
   * The caller's environment, read only to refuse: a production-like one (as createDb judges it) throws EnvError.
   * Default `process.env`, so a test helper that app code reaches by mistake refuses in production.
   */
  readonly env?: EnvSource;
  readonly platformSignals?: DbGuardOptions["platformSignals"];
}

/** A fresh in-memory PGlite database with migrations applied; refused in a production-like process. Close it in afterAll/afterEach. */
export async function createTestDb<S extends DbSchema = DbSchema>(opts: TestDbOptions<S> = {}): Promise<DbHandle<S>> {
  const caller = opts.env ?? processEnv();
  if (isProductionLike(caller, opts.platformSignals ? { platformSignals: opts.platformSignals } : {})) {
    throw new EnvError(["createTestDb is refused in a production-like process (APP_ENV, NODE_ENV or a platform signal): it is for tests only"]);
  }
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
