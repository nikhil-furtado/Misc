#!/usr/bin/env node
// Smoke: boot both drivers, create a scratch table, insert a row and read it back, then drop the table.
//   node scripts/smoke-db.mjs              PGlite in memory, then postgres-js on DATABASE_URL (pg-sandbox sets it)
//   node scripts/smoke-db.mjs --pglite-only
// Without a Postgres URL the run fails (exit 1) unless --pglite-only says the Postgres half is knowingly skipped.
// Exit 0 ok, 1 a driver failed or was missing, 2 usage. Needs Node 22.18+ (type stripping) and the module's packages.
import { randomUUID } from "node:crypto";
import { existsSync } from "node:fs";
import { register } from "node:module";

// Resolve the module's extensionless relative TypeScript imports ("./env" -> "./env.ts") under plain Node.
const HOOK = `export async function resolve(s, c, next) {
  if (/^\\.{1,2}\\//.test(s) && !/\\.[cm]?[jt]s$/.test(s) && c.parentURL?.endsWith(".ts")) {
    for (const ext of [".ts", "/index.ts"]) { try { return await next(s + ext, c); } catch {} }
  }
  return next(s, c);
}`;
register(`data:text/javascript,${encodeURIComponent(HOOK)}`, import.meta.url);

const args = process.argv.slice(2);
if (args.some((a) => a !== "--pglite-only")) {
  process.stderr.write("usage: node scripts/smoke-db.mjs [--pglite-only]\n");
  process.exit(2);
}
const pgliteOnly = args.includes("--pglite-only");
const server = new URL("../src/server.ts", import.meta.url);
if (!existsSync(server)) {
  process.stderr.write("smoke-db: src/server.ts not found next to this script\n");
  process.exit(2);
}
const { createDb, queryRows, runScript } = await import(server.href);
const { sql } = await import("drizzle-orm");

async function smoke(label, opts) {
  const table = `dbc_smoke_${randomUUID().replace(/-/g, "").slice(0, 12)}`;
  const h = await createDb(opts);
  try {
    await runScript(h, `CREATE TABLE ${table} (id int PRIMARY KEY, note text NOT NULL, at timestamptz NOT NULL DEFAULT now());`);
    await h.db.execute(sql`INSERT INTO ${sql.identifier(table)} (id, note) VALUES (${1}, ${"hello"})`);
    const rows = await queryRows(h, sql`SELECT id, note FROM ${sql.identifier(table)}`);
    if (rows.length !== 1 || rows[0].id !== 1 || rows[0].note !== "hello") throw new Error(`unexpected rows: ${JSON.stringify(rows)}`);
    await runScript(h, `DROP TABLE ${table};`);
    process.stdout.write(`smoke-db: ${label} ok (driver ${h.driver})\n`);
  } finally {
    await h.close();
  }
}

let failed = false;
try {
  await smoke("pglite", { env: { APP_ENV: "test", PGLITE_DATA_DIR: "memory://" }, driver: "pglite" });
} catch (e) {
  failed = true;
  process.stderr.write(`smoke-db: pglite failed: ${e instanceof Error ? e.message : String(e)}\n`);
}
// C06.env-outside-spec-allow: a command-line smoke reads the one URL it tests; the module itself reads env only in src/env.ts
const url = (process.env["DATABASE_URL"] ?? "").trim();
if (url !== "") {
  try {
    await smoke("postgres-js", { env: { APP_ENV: "test" }, url, driver: "postgres" });
  } catch (e) {
    failed = true;
    // The driver's message can quote the URL; print the error class and code only.
    const code = e && typeof e === "object" && "code" in e ? ` (${String(e.code)})` : "";
    process.stderr.write(`smoke-db: postgres-js failed: ${e instanceof Error ? e.name : "error"}${code}\n`);
  }
} else if (!pgliteOnly) {
  failed = true;
  process.stderr.write("smoke-db: no DATABASE_URL: the postgres-js half did not run (pass --pglite-only to skip it knowingly)\n");
} else {
  process.stdout.write("smoke-db: postgres-js skipped (--pglite-only)\n");
}
process.exit(failed ? 1 : 0);
