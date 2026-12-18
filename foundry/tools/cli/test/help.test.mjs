// help and the command surface: exactly the section 5.1 table, generated HELP.txt, provider dispatch, explain.
import test from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { CLI_DIR, FOUNDRY, cli, copyHome, inProc, tmp } from "./helpers.mjs";
import { COMMANDS, checkNode } from "../src/commands.mjs";
import { describe } from "../src/errors.mjs";
import { helpLines } from "../src/help.mjs";

/** Command names of the FRAMEWORK-SPEC section 5.1 table: the first word of every code span in the first column. */
function specCommands() {
  const spec = readFileSync(join(FOUNDRY, "FRAMEWORK-SPEC.md"), "utf8").split("\n");
  const start = spec.findIndex((l) => l.startsWith("### 5.1 "));
  const rows = [];
  for (let i = spec.findIndex((l, n) => n > start && l.startsWith("| Command |")) + 2; spec[i]?.startsWith("|"); i += 1) rows.push(spec[i]);
  const names = [];
  for (const row of rows) {
    const first = row.split(/(?<!\\)\|/)[1];
    for (const m of first.matchAll(/`([^`]+)`/g)) names.push(m[1].replace(/^foundry\s+/, "").split(/\s+/)[0]);
  }
  return names;
}

test("help lists exactly the commands of the FRAMEWORK-SPEC section 5.1 table, in order", async () => {
  const expected = specCommands();
  assert.equal(expected.length, 28, expected.join(" "));
  assert.deepEqual(COMMANDS.map((c) => c.name), expected);
  const r = await inProc(["help"]);
  assert.equal(r.code, 0);
  const listed = r.lines.filter((l) => /^ {2}[a-z]/.test(l)).map((l) => l.trim().split(/\s+/)[0]);
  assert.deepEqual(listed, expected);
  const json = JSON.parse((await inProc(["help", "--json"])).stdout);
  assert.deepEqual(json.commands.map((c) => c.name), expected);
});

test("module-local scripts are never top-level commands", async () => {
  for (const name of ["db", "db-migrate", "deploy", "guard", "fonts", "notices", "seo:audit", "design:lint", "deploy:check", "foundry-db", "theme"]) {
    if (name === "theme") continue;
    const r = await inProc([name]);
    assert.equal(r.code, 2, name);
    assert.match(r.stderr, /^FND-E002 /, name);
  }
  assert.ok(!helpLines().some((l) => /^ {2}(db|deploy|guard|fonts|notices)\b/.test(l)));
});

test("HELP.txt is the generated help output, byte for byte", () => {
  const file = readFileSync(join(CLI_DIR, "HELP.txt"), "utf8");
  assert.equal(file, `${helpLines().join("\n")}\n`);
  const child = cli(["help"], { env: { FOUNDRY_HOME: FOUNDRY } });
  assert.equal(child.stdout, file);
});

test("help works from an empty directory with FOUNDRY_HOME set, with no npm dependency installed", () => {
  const empty = tmp();
  const r = cli(["help"], { cwd: empty, env: { FOUNDRY_HOME: FOUNDRY } });
  assert.equal(r.status, 0);
  assert.equal(r.stderr, "");
  assert.match(r.stdout, /^foundry: dependency-free CLI/);
  assert.ok(r.stdout.split("\n").length <= 50);
});

test("every command answers --help and help <command> with exit 0, even when its unit is not installed", async () => {
  const bare = tmp();
  mkdirSync(join(bare, "modules"));
  for (const cmd of COMMANDS) {
    for (const args of [[cmd.name, "--help"], ["help", cmd.name]]) {
      const r = await inProc(args, { home: bare });
      assert.equal(r.code, 0, `${args.join(" ")}: ${r.stderr}`);
      assert.match(r.stdout, /^usage: /m, args.join(" "));
      assert.equal(r.stderr, "");
    }
  }
});

test("a command of another unit is loaded from its path in the checkout, or FND-E090 names the unit and path", async () => {
  const home = copyHome();
  const missing = await inProc(["status"], { home });
  assert.equal(missing.code, 4);
  assert.match(missing.stderr, /^FND-E090 .*status comes from unit foundry-cli-lifecycle \(tools\/lifecycle\/src\/status\.mjs\)/);
  mkdirSync(join(home, "tools/lifecycle/src"), { recursive: true });
  writeFileSync(join(home, "tools/lifecycle/src/status.mjs"), [
    'export const spec = { name: "status", usage: "status [--ci]", summary: "stub", positionals: { min: 0, max: 0 }, flags: { ci: { type: "boolean", doc: "stub flag" } } };',
    "export function run(ctx) { ctx.out.text([`ran status ci=${Boolean(ctx.flags.ci)} home=${ctx.home === ctx.env.FOUNDRY_HOME}`]); return 0; }",
  ].join("\n"));
  const ran = await inProc(["status", "--ci"], { home });
  assert.equal(ran.code, 0, ran.stderr);
  assert.equal(ran.stdout, "ran status ci=true home=true\n");
  assert.equal((await inProc(["status", "--nope"], { home })).code, 2, "the provider's spec drives flag parsing");
  assert.match((await inProc(["status", "--help"], { home })).stdout, /stub flag/);
  assert.match((await inProc(["help", "status"], { home })).stdout, /stub flag/);
});

test("explain prints the long form of a code from tools/schema/errors.json and lists codes without an argument", async () => {
  const one = await inProc(["explain", "FND-E012"]);
  assert.equal(one.code, 0);
  assert.match(one.stdout, /FND-E012/);
  assert.ok(one.lines.length <= 20);
  assert.equal((await inProc(["explain", "e012"])).code, 0, "case and prefix are forgiven");
  const all = await inProc(["explain"]);
  assert.equal(all.code, 0);
  assert.ok(all.lines.length > 20);
  assert.equal((await inProc(["explain", "FND-E999"])).code, 2);
});

test("a bare invocation is a usage error with the help header on stderr, and --help prints help with exit 0", async () => {
  const bare = await inProc([]);
  assert.equal(bare.code, 2);
  assert.match(bare.stderr, /^FND-E001 /m);
  assert.equal(bare.stdout, "");
  const flag = await inProc(["--help"]);
  assert.equal(flag.code, 0);
  assert.match(flag.stdout, /^Find:$/m);
  assert.equal((await inProc(["search", "x", "--json", "--help"])).code, 0);
});

test("a Node version below 22 is FND-E092 with exit 4 and nothing else runs", () => {
  assert.throws(() => checkNode("20.19.0"), (e) => e.code === "FND-E092" && describe(e).exit === 4);
  assert.throws(() => checkNode("18.0.0"), (e) => e.code === "FND-E092");
  assert.doesNotThrow(() => checkNode("22.0.0"));
  assert.doesNotThrow(() => checkNode("24.1.0"));
});
