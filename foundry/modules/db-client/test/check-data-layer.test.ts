// The data-layer checker, run as a process against a violating and a clean repository built in a temp directory.
import { spawnSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { describe, expect, it } from "vitest";
import { MODULE_ROOT, tempDir } from "./helpers";

const BIN = join(MODULE_ROOT, "bin/check-data-layer.mjs");
const run = (...args: string[]) => {
  const r = spawnSync(process.execPath, [BIN, ...args], { encoding: "utf8", timeout: 30_000 });
  return { code: r.status, out: r.stdout, err: r.stderr };
};
function repo(files: Record<string, string>): string {
  const root = tempDir("repo");
  for (const [rel, text] of Object.entries(files)) {
    mkdirSync(dirname(join(root, rel)), { recursive: true });
    writeFileSync(join(root, rel), text);
  }
  return root;
}

const URL_NAME = ["DATABASE", "URL"].join("_");
const violating = {
  "package.json": JSON.stringify({ scripts: { "db:push": "drizzle-kit push", sync: "prisma db push --skip-generate", migrate: "node migrate.mjs" } }, null, 2),
  "src/db/schema.ts": [
    'import { pgTable, real, timestamp, doublePrecision } from "drizzle-orm/pg-core";',
    'export const t = pgTable("t", {',
    '  at: timestamp("at"),',
    '  ok: timestamp("ok", { withTimezone: true }),',
    '  amount: real("amount"),',
    "  totalPaise: doublePrecision(),",
    '  ratio: real("ratio"),',
    "});",
  ].join("\n"),
  "src/db/client.ts": [
    'import { PGlite } from "@electric-sql/pglite";',
    `export const db = process.env.${URL_NAME} ? connect(process.env.${URL_NAME}) : new PGlite(".data/db");`,
    "declare function connect(u: string): unknown;",
  ].join("\n"),
  "src/db/raw.ts": ["export const q = (sql: { raw(s: string): unknown }, table: string) =>", "  sql.raw(`SELECT * FROM ${table}`);"].join("\n"),
  "drizzle/0001_init.sql": ['CREATE TABLE "t" (', '  "at" timestamp DEFAULT now(),', '  "ok" timestamp with time zone,', '  "price" double precision,', '  "fx" timestamp(3) with time zone', ");", "-- timestamp in a comment is ignored"].join("\n"),
  "prisma/schema.prisma": ["model Order {", "  id        String   @id", "  placedAt  DateTime", "  shippedAt DateTime @db.Timestamptz(3)", "  total     Float", "  weight    Float", "}"].join("\n"),
};

const clean = {
  "package.json": JSON.stringify({ scripts: { "db:migrate": "node bin/migrate.mjs", "db:generate": "drizzle-kit generate" } }),
  "src/db/schema.ts": ['import { pgTable, timestamp, bigint } from "drizzle-orm/pg-core";', 'export const t = pgTable("t", { at: timestamp("at", { withTimezone: true, mode: "date" }), amountPaise: bigint("amount_paise", { mode: "number" }) });'].join("\n"),
  "src/db/client.ts": ['import { PGlite } from "@electric-sql/pglite";', 'import { assertProductionSafe } from "./guard";', `assertProductionSafe(process.env); export const db = process.env.${URL_NAME} ?? new PGlite();`].join("\n"),
  "src/db/raw.ts": ["export const q = (sql: (s: TemplateStringsArray, ...v: unknown[]) => unknown, id: string) => sql`SELECT * FROM t WHERE id = ${id}`;", "// data-layer-allow: identifier from a fixed list", "export const r = (x: { unsafe(s: string): unknown }, t: string) => x.unsafe(`SELECT * FROM ${t}`);"].join("\n"),
  "drizzle/0001_init.sql": 'CREATE TABLE "t" ("at" timestamptz, "b" timestamp with time zone, "amount_paise" bigint, "ratio" real);',
  "prisma/schema.prisma": "model A {\n  id String @id\n  at DateTime @db.Timestamptz(3)\n}\n",
  "src/db/schema.test.ts": 'import { timestamp } from "drizzle-orm/pg-core"; timestamp("x");',
};

describe("check-data-layer", () => {
  it("[INV-db-client-10] flags every rule in a violating repository with exit 1 and a located message, and passes a clean one with exit 0", () => {
    const bad = run(repo(violating));
    expect(bad.code).toBe(1);
    const lines = bad.out.trim().split("\n");
    const has = (re: RegExp) => expect(lines.some((l) => re.test(l)), `missing ${re}\n${bad.out}`).toBe(true);
    has(/^DL1 db-push package\.json:\d+ script "db:push" pushes the schema/);
    has(/^DL1 db-push package\.json:\d+ script "sync" pushes the schema/);
    has(/^DL2 timestamp-without-time-zone src\/db\/schema\.ts:3 /);
    has(/^DL3 float-money src\/db\/schema\.ts:5 amount holds money in real\(\)/);
    has(/^DL3 float-money src\/db\/schema\.ts:6 totalPaise holds money in doublePrecision\(\)/);
    has(/^DL4 pglite-fallback src\/db\/client\.ts:1 /);
    has(/^DL5 sql-interpolation src\/db\/raw\.ts:2 /);
    has(/^DL2 timestamp-without-time-zone drizzle\/0001_init\.sql:2 at is timestamp without time zone/);
    has(/^DL3 float-money drizzle\/0001_init\.sql:4 price holds money/);
    has(/^DL2 timestamp-without-time-zone prisma\/schema\.prisma:3 placedAt/);
    has(/^DL3 float-money prisma\/schema\.prisma:5 total holds money in Float/);
    expect(lines.filter((l) => /^DL\d/.test(l))).toHaveLength(11);
    expect(lines.at(-1)).toBe("check-data-layer: 11 finding(s) in 6 file(s)");

    const good = run(repo(clean));
    expect(good.err).toBe("");
    expect(good.out).toBe("check-data-layer: 0 finding(s) in 7 file(s)\n");
    expect(good.code).toBe(0);
  });

  it("a boot guard elsewhere in the repository clears a PGlite fallback; --json reports it", () => {
    const guard = `export function register() { if (process.env.APP_ENV === "production" && !process.env.${URL_NAME}) throw new Error("${URL_NAME} missing"); }`;
    const root = repo({ "src/db/client.ts": violating["src/db/client.ts"], "src/instrumentation.ts": guard });
    const r = run(root, "--json");
    expect(r.code).toBe(0);
    const report = JSON.parse(r.out) as { scanned: number; guards: string[]; findings: unknown[] };
    expect(report).toMatchObject({ scanned: 2, guards: ["src/instrumentation.ts"], findings: [] });
  });

  it("config include and exclude narrow the scan; usage errors and an empty scan exit 2", () => {
    const root = repo({ ...violating, "data-layer.config.json": JSON.stringify({ include: ["drizzle"], exclude: ["drizzle/legacy"] }), "drizzle/legacy/old.sql": 'CREATE TABLE "x" ("at" timestamp);' });
    const r = run(root);
    expect(r.code).toBe(1);
    expect(r.out).toMatch(/^DL1 /m);
    expect(r.out).toMatch(/drizzle\/0001_init\.sql/);
    expect(r.out).not.toMatch(/src\/db|prisma\/|legacy/);
    const empty = tempDir("empty");
    expect(run(empty).code).toBe(2);
    expect(run(empty).err).toMatch(/nothing to check/);
    expect(run(root, "--bogus").code).toBe(2);
    expect(run(join(root, "missing")).code).toBe(2);
    expect(run(root, "--config").code).toBe(2);
    writeFileSync(join(root, "bad.json"), JSON.stringify({ include: "drizzle" }));
    expect(run(root, "--config", join(root, "bad.json")).err).toMatch(/arrays of directory prefixes/);
  });

  it("db-client itself passes its own checker", () => {
    const r = run(MODULE_ROOT);
    expect(r.out).toMatch(/0 finding\(s\)/);
    expect(r.code).toBe(0);
  });
});
