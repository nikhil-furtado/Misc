// The data-layer checker, run as a process against repositories built in temp directories.
import { spawnSync } from "node:child_process";
import { cpSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { MODULE_ROOT, removeTempDirs, tempDir } from "./helpers";

afterAll(removeTempDirs);

const BIN = join(MODULE_ROOT, "bin/check-data-layer.mjs");
const run = (...args: string[]) => {
  const r = spawnSync(process.execPath, [BIN, ...args], { encoding: "utf8", timeout: 30_000 });
  return { code: r.status, out: r.stdout, err: r.stderr };
};
type Report = { scanned: number; guards: string[]; findings: { id: string; file: string; line: number }[] };
const report = (root: string): Report => JSON.parse(run(root, "--json").out) as Report;
const ids = (r: Report) => r.findings.map((f) => `${f.id} ${f.file}:${f.line}`);
function repo(files: Record<string, string>): string {
  const root = tempDir("repo");
  for (const [rel, text] of Object.entries(files)) {
    mkdirSync(dirname(join(root, rel)), { recursive: true });
    writeFileSync(join(root, rel), text);
  }
  return root;
}
/** An app with db-client installed the way `foundry add` copies it: every shipped folder under src/foundry/db-client. */
function installed(files: Record<string, string>): string {
  const root = repo(files);
  for (const dir of ["bin", "src", "scripts", "examples", "migrations"]) cpSync(join(MODULE_ROOT, dir), join(root, "src/foundry/db-client", dir), { recursive: true });
  return root;
}

const URL_NAME = ["DATABASE", "URL"].join("_");
const PGLITE = 'import { PGlite } from "@electric-sql/pglite";';
const unguarded = [PGLITE, `const url = process.env.${URL_NAME};`, 'export const db = url ? connect(url) : new PGlite(".data/db");', "declare function connect(u: string): unknown;"].join("\n");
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
  "src/db/client.ts": [PGLITE, `export const db = process.env.${URL_NAME} ? connect(process.env.${URL_NAME}) : new PGlite(".data/db");`, "declare function connect(u: string): unknown;"].join("\n"),
  "src/db/raw.ts": ["export const q = (sql: { raw(s: string): unknown }, table: string) =>", "  sql.raw(`SELECT * FROM ${table}`);"].join("\n"),
  "drizzle/0001_init.sql": ['CREATE TABLE "t" (', '  "at" timestamp DEFAULT now(),', '  "ok" timestamp with time zone,', '  "price" double precision,', '  "fx" timestamp(3) with time zone', ");", "-- timestamp in a comment is ignored"].join("\n"),
  "prisma/schema.prisma": ["model Order {", "  id        String   @id", "  placedAt  DateTime", "  shippedAt DateTime @db.Timestamptz(3)", "  total     Float", "  weight    Float", "}"].join("\n"),
};

const clean = {
  "package.json": JSON.stringify({ scripts: { "db:migrate": "node bin/migrate.mjs", "db:generate": "drizzle-kit generate", note: "drizzle-kit generate && echo push" } }),
  "src/db/schema.ts": ['import { pgTable, timestamp, bigint } from "drizzle-orm/pg-core";', 'export const t = pgTable("t", { at: timestamp("at", { withTimezone: true, mode: "date" }), amountPaise: bigint("amount_paise", { mode: "number" }) });', '// old: timestamp("x"), real("price")'].join("\n"),
  "src/db/client.ts": [PGLITE, 'import { assertProductionSafe } from "./guard";', `assertProductionSafe(process.env); export const db = process.env.${URL_NAME} ?? new PGlite();`].join("\n"),
  "src/db/raw.ts": [
    "export const q = (sql: (s: TemplateStringsArray, ...v: unknown[]) => unknown, id: string) => sql`SELECT * FROM t WHERE id = ${id}`;",
    "// data-layer-allow: identifier from a fixed list",
    "export const r = (x: { unsafe(s: string): unknown }, t: string) => x.unsafe(`SELECT * FROM ${t}`);",
    'export const s = (x: { unsafe(s: string): unknown; query(s: string): unknown }) => [x.unsafe("SELECT 1"), x.query(`SELECT 1`), x.query("a" + "b")];',
  ].join("\n"),
  "drizzle/0001_init.sql": 'CREATE TABLE "t" ("at" timestamptz, "b" timestamp with time zone, "amount_paise" bigint, "ratio" real);\nSELECT CAST(1 AS money);',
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

  it("[INV-db-client-24] each evasive shape is still caught: tokens before push, aliased and namespaced pg-core, the money type, SQL built at run time", () => {
    const r = report(
      repo({
        "package.json": JSON.stringify({ scripts: { a: "npx drizzle-kit@0.31 push", b: "drizzle-kit --config=x.ts push", c: "prisma --schema p.prisma db push" } }, null, 2),
        "src/ns.ts": ['import * as pg from "drizzle-orm/pg-core";', 'export const a = pg.pgTable("a", {', '  at: pg.timestamp("at"),', '  price: pg.real("price"),', '  unit: pg.doublePrecision("unit_price"),', "});"].join("\n"),
        "src/alias.ts": ['import { timestamp as t0, real as r0, pgTable } from "drizzle-orm/pg-core";', 'export const b = pgTable("b", {', '  at: t0("at"),', '  fee: r0("fee"),', '  ok: t0("ok", { withTimezone: true }),', "});"].join("\n"),
        "db/0001.sql": 'CREATE TABLE "t" (\n  "price" money,\n  "x" text\n);',
        "prisma/schema.prisma": "model A {\n  id String @id\n  total Decimal @db.Money\n}\n",
        "src/raw.ts": [
          "declare const sql: { raw(s: string): unknown }; declare const db: { $queryRawUnsafe(s: string): unknown; $executeRawUnsafe(s: string): unknown; execute(s: string): unknown; query(s: string): unknown; unsafe(s: string): unknown }; declare const t: string;",
          "const q = `SELECT * FROM ${t}`;",
          "sql.raw(q);",
          'db.$queryRawUnsafe("SELECT * FROM " + t);',
          "export const x = tag`SELECT * FROM ${sql.raw(t)}`;",
          "db.execute(`TRUNCATE ${t}`);",
          'db.query("DELETE FROM x WHERE id = " + t);',
          "db.unsafe(q);",
          "db.$executeRawUnsafe(`UPDATE x SET a = ${t}`);",
          'sql.raw("SELECT 1"); db.query(`SELECT 1`); db.execute(tag`SELECT ${t}`);',
          "declare function tag(s: TemplateStringsArray, ...v: unknown[]): unknown;",
        ].join("\n"),
      }),
    );
    expect(ids(r).sort()).toEqual(
      [
        "DL1 package.json:3",
        "DL1 package.json:4",
        "DL1 package.json:5",
        "DL2 src/ns.ts:3",
        "DL3 src/ns.ts:4",
        "DL3 src/ns.ts:5",
        "DL2 src/alias.ts:3",
        "DL3 src/alias.ts:4",
        "DL3 db/0001.sql:2",
        "DL3 prisma/schema.prisma:3",
        "DL5 src/raw.ts:3",
        "DL5 src/raw.ts:4",
        "DL5 src/raw.ts:5",
        "DL5 src/raw.ts:6",
        "DL5 src/raw.ts:7",
        "DL5 src/raw.ts:8",
        "DL5 src/raw.ts:9",
      ].sort(),
    );
  });

  it("[INV-db-client-21] an app with db-client installed under src/foundry still gets DL4 for an unguarded PGlite client; the installed copy itself is clean", () => {
    const app = installed({ "package.json": JSON.stringify({ name: "app" }), "src/lib/db.ts": unguarded });
    const r = report(app);
    expect(r.guards).toEqual([]);
    expect(ids(r)).toEqual(["DL4 src/lib/db.ts:1"]);
    expect(run(app).code).toBe(1);
    // Without the app's client, db-client's own copied files raise nothing and guard nothing.
    const bare = report(installed({ "package.json": JSON.stringify({ name: "app" }) }));
    expect(bare).toMatchObject({ guards: [], findings: [] });
    // A real boot guard in app code clears it, as an instrumentation hook or a boot module would.
    const hook = `export async function register() {\n  if (process.env.NODE_ENV !== "production") return;\n  const missing: string[] = [];\n  if (!process.env.${URL_NAME}) missing.push("${URL_NAME}");\n\n  if (missing.length === 0) return;\n  console.error(missing.join(", "));\n  process.exit(1);\n}`;
    for (const guard of [hook, 'import { assertProductionSafe } from "@/foundry/db-client/src/index";\nassertProductionSafe(process.env);', 'import { dbBootProblems } from "./db";\nassertBoot(reading, process.env, [dbBootProblems]);']) {
      const ok = report(installed({ "package.json": "{}", "src/lib/db.ts": unguarded, "src/boot.ts": guard }));
      expect(ok).toMatchObject({ guards: ["src/boot.ts"], findings: [] });
    }
  });

  it("[INV-db-client-22] a file that imports PGlite is never a boot guard for another file, even when it guards itself", () => {
    const selfGuarded = [PGLITE, 'import { assertProductionSafe } from "./guard";', "assertProductionSafe(process.env);", `export const a = process.env.${URL_NAME} ?? new PGlite();`].join("\n");
    const r = report(repo({ "src/a.ts": selfGuarded, "src/b.ts": unguarded }));
    expect(r.guards).toEqual([]);
    expect(ids(r)).toEqual(["DL4 src/b.ts:1"]);
  });

  it("[INV-db-client-23] words in comments, unrelated assertions and scripts are not guards; a production-gated throw on a missing URL is", () => {
    const commentOnly = [PGLITE, "// In production we throw: assertProductionSafe(process.env) runs at boot.", `const url = process.env.${URL_NAME};`, "export const db = url ?? new PGlite();"].join("\n");
    expect(ids(report(repo({ "src/client.ts": commentOnly })))).toEqual(["DL4 src/client.ts:1"]);
    const notGuards = {
      "src/client.ts": unguarded,
      "src/notes.ts": `/* production: throw when ${URL_NAME} is missing */\nexport const u = process.env.${URL_NAME} ?? "";\nexport function f() { throw new Error("x"); }`,
      "src/auth.ts": 'import { assertNotProduction } from "./env";\nexport const dummy = () => assertNotProduction(process.env, "dummy sign-in");',
      "src/prod.ts": `export function isProduction() { return true; }\nif (isProduction()) console.log(process.env.${URL_NAME});`,
      "scripts/seed.ts": `const url = process.env.${URL_NAME};\nif (!url) throw new Error("missing");\nif (process.env.APP_ENV === "production") throw new Error("refusing");`,
    };
    const r = report(repo(notGuards));
    expect(r.guards).toEqual([]);
    expect(ids(r)).toEqual(["DL4 src/client.ts:1"]);
    const gated = [PGLITE, `const url = process.env.${URL_NAME}?.trim();`, 'if (!url && process.env.APP_ENV === "production") throw new Error("no database");', "export const db = url ?? new PGlite();"].join("\n");
    expect(report(repo({ "src/client.ts": gated })).findings).toEqual([]);
    const db = 'import { assertNotProduction } from "./env";\n' + `if (!process.env.${URL_NAME}) assertNotProduction(process.env, "an embedded database");`;
    expect(report(repo({ "src/client.ts": unguarded, "src/db-guard.ts": db }))).toMatchObject({ guards: ["src/db-guard.ts"], findings: [] });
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
