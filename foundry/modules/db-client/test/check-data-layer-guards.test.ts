// DL4 guards: what counts as refusing to boot, and which PGlite files a guard clears. Run as a process on temp repos.
import { afterAll, describe, expect, it } from "vitest";
import { ids, installed, PGLITE, report, repo, run, unguarded, URL_NAME } from "./dl-helpers";
import { removeTempDirs } from "./helpers";

afterAll(removeTempDirs);

const U = URL_NAME;
/** Plausible app files that mention the database, production and a throw or exit, but do not refuse to boot. */
const notGuards: Record<string, [string, string]> = {
  migrateRunner: [
    "src/db/migrate.ts",
    [
      'import { drizzle } from "drizzle-orm/postgres-js";',
      'import { migrate } from "drizzle-orm/postgres-js/migrator";',
      'import postgres from "postgres";',
      `const url = process.env.${U};`,
      "if (!url) {",
      `  console.error("${U} is not set");`,
      "  process.exit(1);",
      "}",
      'const sql = postgres(url, { max: 1, ssl: process.env.NODE_ENV === "production" ? "require" : false });',
      'await migrate(drizzle(sql), { migrationsFolder: "drizzle" });',
      "await sql.end();",
    ].join("\n"),
  ],
  devResetRoute: [
    "src/app/api/dev/reset/route.ts",
    [
      'import { assertNotProduction } from "@/foundry/core-config-env/src/index";',
      "export async function POST() {",
      '  assertNotProduction(process.env, "the database reset tool");',
      `  return Response.json({ reset: true, database: process.env.${U} ? "server" : "embedded" });`,
      "}",
    ].join("\n"),
  ],
  doctorRoute: [
    "src/app/api/doctor/route.ts",
    ['import { dbBootProblems } from "@/foundry/db-client/src/index";', "export function GET() {", "  return Response.json({ problems: dbBootProblems(process.env) });", "}"].join("\n"),
  ],
  healthRoute: [
    "src/app/api/health/route.ts",
    [
      "export async function GET() {",
      `  const embedded = !process.env.${U};`,
      '  const mode = process.env.APP_ENV === "production" ? "live" : "dev";',
      "  try {",
      "    await ping();",
      "  } catch (e) {",
      "    throw e;",
      "  }",
      "  return Response.json({ embedded, mode });",
      "}",
      "declare function ping(): Promise<void>;",
    ].join("\n"),
  ],
  loggerInit: [
    "src/lib/logger.ts",
    [
      'const LEVELS = ["debug", "info", "warn", "error"];',
      "export function initLogger(env = process.env) {",
      `  if (!env.${U}) console.warn("${U} is not set: the embedded database is used");`,
      '  const level = env.LOG_LEVEL ?? "info";',
      "  if (!LEVELS.includes(level)) throw new Error(`unknown LOG_LEVEL ${level}`);",
      '  if (env.APP_ENV === "production") console.info("production logging");',
      "  return level;",
      "}",
    ].join("\n"),
  ],
  envLoader: [
    "src/lib/env.ts",
    [
      "export function loadEnv(env = process.env) {",
      '  if (env.APP_ENV === "production" && !env.SESSION_SECRET) throw new Error("SESSION_SECRET is required");',
      `  return { embedded: !env.${U}, secret: env.SESSION_SECRET };`,
      "}",
    ].join("\n"),
  ],
  devOnlyThrow: [
    "src/lib/check.ts",
    `export function check() {\n  if (!process.env.${U} && process.env.NODE_ENV !== "production") throw new Error("set ${U} for local work");\n}`,
  ],
  caughtThrow: [
    "src/lib/boot.ts",
    `export function boot() {\n  try {\n    if (!process.env.${U} && process.env.APP_ENV === "production") throw new Error("no database");\n  } catch (e) {\n    console.error(e);\n  }\n}`,
  ],
  urlOfAnotherFunction: [
    "src/lib/fetcher.ts",
    `export function databaseUrl() {\n  const url = process.env.${U};\n  return url;\n}\nexport function get(url?: string) {\n  if (url) return fetch(url);\n  if (process.env.APP_ENV === "production") throw new Error("no endpoint");\n}`,
  ],
  exitInCallback: [
    "src/lib/ready.ts",
    `export function boot(onReady: (f: () => void) => void) {\n  if (!process.env.${U} && process.env.APP_ENV === "production") onReady(() => process.exit(1));\n}`,
  ],
  returnOffPath: [
    "src/lib/fast.ts",
    `export function check(env = process.env, fast = false) {\n  if (fast) {\n    if (env.${U}) return;\n  }\n  if (env.APP_ENV === "production") throw new Error("production is not fast");\n}`,
  ],
  guardInDeadArrow: [
    "src/lib/later.ts",
    `export function later(env = process.env) {\n  if (!env.${U} && env.APP_ENV === "production") return () => { throw new Error("no database"); };\n  return () => undefined;\n}`,
  ],
};

/** In the PGlite file itself: the incident's warning shape, and a dev-only helper's assertNotProduction. */
const inFile: Record<string, string> = {
  warnThenUnrelatedThrow: [
    PGLITE,
    `const url = process.env.${U};`,
    `if (!url && process.env.NODE_ENV === "production") console.warn("no ${U} in production: using PGlite");`,
    "function must<T>(v: T | undefined): T {",
    '  if (v === undefined) throw new Error("missing");',
    "  return v;",
    "}",
    'export const db = url ? connect(must(url)) : new PGlite(".data/db");',
    "declare function connect(u: string): unknown;",
  ].join("\n"),
  devResetHelper: [
    PGLITE,
    'import { assertNotProduction } from "./env";',
    `const url = process.env.${U};`,
    'export const db = url ? connect(url) : new PGlite(".data/db");',
    "export async function resetLocalDb() {",
    '  assertNotProduction(process.env, "resetting the local database");',
    "}",
    "declare function connect(u: string): unknown;",
  ].join("\n"),
};

const app = (files: Record<string, string>) => installed({ "package.json": JSON.stringify({ name: "app" }), "src/lib/db.ts": unguarded, ...files });

describe("check-data-layer DL4 guards", () => {
  it("[INV-db-client-33] plausible app files that do not refuse to boot never clear DL4: at their own path, as the boot entry, or imported by the client", () => {
    for (const [name, [path, text]] of Object.entries(notGuards)) {
      for (const [where, files] of [
        ["own path", { [path]: text }],
        ["boot entry", { "src/instrumentation.ts": text }],
        ["imported", { "src/lib/db.ts": `import "./shape";\n${unguarded}`, "src/lib/shape.ts": text }],
      ] as const) {
        const r = report(app(files));
        expect({ name, where, guards: r.guards, dl4: r.findings.filter((f) => f.id === "DL4").length }).toEqual({ name, where, guards: [], dl4: 1 });
      }
    }
    for (const [name, text] of Object.entries(inFile)) expect({ name, found: ids(report(repo({ "src/db.ts": text }))) }).toEqual({ name, found: ["DL4 src/db.ts:1"] });
    expect(run(app({ [notGuards["migrateRunner"]![0]]: notGuards["migrateRunner"]![1] })).code).toBe(1);
  });

  it("[INV-db-client-33] shapes that refuse to boot in production on a missing URL do clear DL4", () => {
    const guards = {
      throwInIf: `export function boot() {\n  if (!process.env.${U} && process.env.APP_ENV === "production") throw new Error("${U} is required");\n}`,
      nestedIf: `const url = process.env.${U}?.trim();\nif (process.env.APP_ENV === "production") {\n  if (!url) {\n    process.exit(1);\n  }\n}`,
      earlyReturns: `export function boot(env = process.env) {\n  if (env.APP_ENV !== "production") return;\n  if (env.${U}) return;\n  throw new Error("${U} is required");\n}`,
      elseBranch: `export function boot(env = process.env) {\n  if (env.${U}) {\n    return;\n  } else if (["production", "staging"].includes(env.APP_ENV ?? "")) {\n    throw new Error("${U} is required");\n  }\n}`,
      assertInIf: `import { assertNotProduction } from "./env";\nexport function boot() {\n  if (!process.env.${U}) assertNotProduction(process.env, "an embedded database");\n}`,
      listNotEmpty: `export function register() {\n  const problems = [];\n  if (process.env.NODE_ENV === "production" && !process.env.${U}) problems.push("${U}");\n  if (problems.length > 0) {\n    throw new Error(problems.join(", "));\n  }\n}`,
    };
    for (const [name, text] of Object.entries(guards)) {
      expect({ name, ...report(app({ "src/instrumentation.ts": text })) }).toMatchObject({ name, guards: ["src/instrumentation.ts"], findings: [] });
    }
  });

  it("[INV-db-client-32] a guard clears only the PGlite files it protects: a boot entry clears all, a related module its own client, anything else none", () => {
    const guard = `export function boot() {\n  if (!process.env.${U} && process.env.APP_ENV === "production") throw new Error("${U} is required");\n}`;
    const other = unguarded.replace(".data/db", ".data/other");
    // An unrelated file with a perfect guard clears nothing: it is not on the way the client boots.
    expect(report(app({ "src/boot.ts": guard, "src/other/db.ts": other }))).toMatchObject({ guards: [] });
    expect(ids(report(app({ "src/boot.ts": guard, "src/other/db.ts": other }))).sort()).toEqual(["DL4 src/lib/db.ts:1", "DL4 src/other/db.ts:1"]);
    // Boot entries, at the root or under src/, clear every PGlite file.
    for (const entry of ["src/instrumentation.ts", "instrumentation.ts", "instrumentation.node.ts", "src/instrumentation.node.ts"]) {
      expect(report(app({ [entry]: guard, "src/other/db.ts": other }))).toMatchObject({ guards: [entry], findings: [] });
    }
    expect(report(app({ "src/app/instrumentation.ts": guard })).findings).toHaveLength(1);
    // A module the client imports (relative or @/) clears that client only.
    const imported = report(app({ "src/lib/db.ts": `import { boot } from "@/lib/boot";\nboot();\n${unguarded}`, "src/lib/boot.ts": guard, "src/other/db.ts": other }));
    expect(imported.guards).toEqual(["src/lib/boot.ts"]);
    expect(ids(imported)).toEqual(["DL4 src/other/db.ts:1"]);
    // A module that imports the client clears it too, and only it.
    const importer = report(app({ "src/lib/index.ts": `import { db } from "./db.js";\nexport { db };\n${guard}`, "src/other/db.ts": other }));
    expect(importer.guards).toEqual(["src/lib/index.ts"]);
    expect(ids(importer)).toEqual(["DL4 src/other/db.ts:1"]);
    // A type-only import is no relation.
    expect(ids(report(app({ "src/lib/types.ts": `import type { db } from "./db";\n${guard}` })))).toEqual(["DL4 src/lib/db.ts:1"]);
  });

  it("[INV-db-client-34] DL4 fires for a file that opens PGlite with its URL from a config object, never naming the variable", () => {
    const cfg = [PGLITE, 'import { config } from "./config";', "export const db = config.databaseUrl ? connect(config.databaseUrl) : new PGlite(config.dataDir);", "declare function connect(u: string): unknown;"].join("\n");
    const viaCreate = [PGLITE, 'import { config } from "./config";', "export const db = config.databaseUrl ? connect(config.databaseUrl) : await PGlite.create(config.dataDir);", "declare function connect(u: string): unknown;"].join("\n");
    const typeOnly = ['import type { PGlite } from "@electric-sql/pglite";', "export const close = (c: PGlite) => c.close();"].join("\n");
    expect(ids(report(repo({ "src/a.ts": cfg, "src/b.ts": viaCreate, "src/c.ts": typeOnly }))).sort()).toEqual(["DL4 src/a.ts:1", "DL4 src/b.ts:1"]);
  });

  it("[INV-db-client-35] DL2 reads any quoted column name, a finding is reported once per rule and line, and a test helper outside test dirs is silenced on its import line", () => {
    const schema = ['import { pgTable, timestamp } from "drizzle-orm/pg-core";', 'export const t = pgTable("t", {', '  created: timestamp("created-at"),', "  seen: timestamp('seen at', { mode: \"date\" }),", '  ok: timestamp("ok-at", { withTimezone: true }),', "});"].join("\n");
    const raw = ["declare const sql: { raw(s: string): unknown }; declare const db: { execute(s: unknown): unknown }; declare const t: string;", 'db.execute(sql.raw("delete from " + t));'].join("\n");
    const helper = ["// data-layer-allow: test helper, refused in production by createTestDb's caller check", PGLITE, "export const createTestDb = () => new PGlite();"].join("\n");
    const r = report(repo({ "src/schema.ts": schema, "src/raw.ts": raw, "src/testing.ts": helper }));
    expect(ids(r).sort()).toEqual(["DL2 src/schema.ts:3", "DL2 src/schema.ts:4", "DL5 src/raw.ts:2"]);
    expect(ids(report(repo({ "src/testing.ts": helper.split("\n").slice(1).join("\n") })))).toEqual(["DL4 src/testing.ts:1"]);
  });
});
