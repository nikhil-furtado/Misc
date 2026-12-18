// Shared test helpers. The real-Postgres URL comes from pg-sandbox (FOUNDRY_PG_URL); nothing here has a default URL.
import { randomUUID } from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import postgres from "postgres";
import type { DbHandle } from "../src/index";
import { createDb } from "../src/server";
import * as schema from "./fixtures/schema";

export { schema };
export const FIXTURE_MIGRATIONS = fileURLToPath(new URL("./fixtures/migrations", import.meta.url));
export const MODULE_ROOT = fileURLToPath(new URL("..", import.meta.url));
export const pgUrl = (): string | undefined => process.env["FOUNDRY_PG_URL"]?.trim() || undefined;
const made: string[] = [];
/** A fresh temp directory, removed by removeTempDirs (call it in afterAll of every file that makes one). */
export const tempDir = (label: string): string => {
  const dir = mkdtempSync(join(tmpdir(), `dbc-${label}-`));
  made.push(dir);
  return dir;
};
export const removeTempDirs = (): void => {
  for (const dir of made.splice(0)) rmSync(dir, { recursive: true, force: true });
};

/** A fresh database on the sandbox server, so parallel files never share tables. Returns its URL and a dropper. */
export async function freshDatabase(baseUrl: string, label: string): Promise<{ url: string; drop: () => Promise<void> }> {
  const name = `dbc_${label}_${randomUUID().replace(/-/g, "").slice(0, 12)}`;
  const admin = postgres(baseUrl, { max: 1, onnotice: () => {} });
  await admin.unsafe(`CREATE DATABASE "${name}"`);
  await admin.end();
  const url = baseUrl.replace(/\/postgres(?=\?|$)/, `/${name}`);
  if (url === baseUrl) throw new Error("could not derive a database URL from FOUNDRY_PG_URL");
  return {
    url,
    drop: async () => {
      const a = postgres(baseUrl, { max: 1, onnotice: () => {} });
      await a.unsafe(`DROP DATABASE IF EXISTS "${name}" WITH (FORCE)`);
      await a.end();
    },
  };
}

/** A postgres-js handle on `url` with the fixture schema. */
export const openPostgres = (url: string, extra: { poolMax?: number } = {}): Promise<DbHandle<typeof schema>> =>
  createDb({ env: { APP_ENV: "test" }, url, schema, extensions: ["pg_trgm"], ...(extra.poolMax ? { poolMax: extra.poolMax } : {}) });
