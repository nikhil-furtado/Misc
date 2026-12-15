import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { die, makeLog } from "../src/output.mjs";
import { FoundryError } from "../src/errors.mjs";
import { assertId, copySet, loadEnv, readJson, run, walk, writeJsonAtomic } from "../src/fsx.mjs";
import { tmp } from "./helpers.mjs";

test("[INV-foundry-cli-core-1] one loader serves every command: readJson, loadEnv, writeJsonAtomic and process spawning are each in fsx.mjs only", () => {
  const src = join(import.meta.dirname, "..", "src");
  const files = readdirSync(src).filter((f) => f.endsWith(".mjs"));
  const text = (f) => readFileSync(join(src, f), "utf8");
  for (const name of ["readJson", "loadEnv", "writeJsonAtomic"]) {
    assert.deepEqual(files.filter((f) => new RegExp(`function ${name}\\b`).test(text(f))), ["fsx.mjs"], `${name} must be defined in fsx.mjs only`);
  }
  assert.deepEqual(files.filter((f) => /\bexecFileSync\b|\bspawnSync\b|\bexecSync\b|child_process/.test(text(f))), ["fsx.mjs"], "only fsx.mjs spawns processes");
  assert.deepEqual(files.filter((f) => /JSON\.parse\(readFileSync/.test(text(f))), [], "no command parses a file on its own");
});

test("[INV-foundry-cli-core-2] run passes arguments as an argv array and never through a shell", () => {
  const dir = tmp();
  const marker = join(dir, "pwned");
  const hostile = [`; touch ${marker}`, `$(touch ${marker})`, `\`touch ${marker}\``, `&& touch ${marker}`, `| touch ${marker}`, "a b", "'quoted'", '"double"', "*"];
  const r = run(process.execPath, ["-e", "process.stdout.write(JSON.stringify(process.argv.slice(1)))", ...hostile], { cwd: dir });
  assert.equal(r.status, 0, r.stderr);
  assert.deepEqual(JSON.parse(r.stdout), hostile, "every hostile argument arrives verbatim");
  assert.equal(existsSync(marker), false, "no argument was executed");
});

test("run reports a failing program and a missing program as a status, never as an exception", () => {
  assert.equal(run(process.execPath, ["-e", "process.exit(7)"]).status, 7);
  const missing = run("definitely-not-a-program-xyz", []);
  assert.notEqual(missing.status, 0);
  assert.equal(missing.error, "ENOENT");
});

test("loadEnv reads KEY=VALUE lines and never overrides a variable that already exists", () => {
  const dir = tmp();
  const file = join(dir, ".env");
  writeFileSync(file, ["# comment", "export ALPHA=one", 'BETA="two words"', "GAMMA='three'", "DELTA=four # trailing", "EXISTING=from-file", "not a line", "", "  EPSILON = five"].join("\n"));
  const target = { EXISTING: "from-env" };
  const applied = loadEnv(file, target);
  assert.deepEqual(applied.sort(), ["ALPHA", "BETA", "DELTA", "EPSILON", "GAMMA"]);
  assert.deepEqual(target, { EXISTING: "from-env", ALPHA: "one", BETA: "two words", GAMMA: "three", DELTA: "four", EPSILON: "five" });
  assert.deepEqual(loadEnv(join(dir, "missing.env"), {}), []);
});

test("writeJsonAtomic leaves the old file when serialisation fails and no temp file behind", () => {
  const dir = tmp();
  const file = join(dir, "data.json");
  writeJsonAtomic(file, { a: 1 });
  assert.equal(readFileSync(file, "utf8"), '{\n  "a": 1\n}\n');
  const cyclic = {};
  cyclic.self = cyclic;
  assert.throws(() => writeJsonAtomic(file, cyclic));
  assert.deepEqual(readJson(file), { a: 1 });
  assert.deepEqual(readdirSync(dir), ["data.json"], "no .tmp file is left");
  writeJsonAtomic(join(dir, "deep", "er", "x.json"), [1]);
  assert.deepEqual(readJson(join(dir, "deep", "er", "x.json")), [1]);
});

test("[INV-foundry-cli-core-19] a JSON parse failure names the file and never echoes its content", () => {
  const dir = tmp();
  const secret = ["sk", "live", "ABCDEFGH12345678"].join("_");
  const file = join(dir, "broken.json");
  writeFileSync(file, `{ "token": "${secret}", oops`);
  let thrown;
  try { readJson(file, dir); } catch (e) { thrown = e; }
  assert.ok(thrown instanceof FoundryError);
  assert.equal(thrown.code, "FND-E090");
  assert.match(thrown.params.detail, /broken\.json is not valid JSON/);
  assert.equal(JSON.stringify(thrown.params).includes(secret), false);
  assert.equal(String(thrown.message).includes(secret), false);
});

test("assertId accepts module ids only and walk skips node_modules, .verify and .git", () => {
  assert.equal(assertId("core-errors"), "core-errors");
  for (const bad of ["../x", "a/b", "A", "1a", "", "a b", "a\nb", undefined, "a.b"]) assert.throws(() => assertId(bad), (e) => e.code === "FND-E001");
  const dir = tmp();
  for (const rel of ["a.txt", "src/b.ts", "node_modules/x/i.js", ".verify/r.json", ".git/HEAD", "PROVENANCE.md", "PINS-REQUEST.json", "test/t.ts"]) { mkdirSync(join(dir, rel, ".."), { recursive: true }); writeFileSync(join(dir, rel), "x"); }
  assert.deepEqual(walk(dir), ["PINS-REQUEST.json", "PROVENANCE.md", "a.txt", "src/b.ts", "test/t.ts"]);
  assert.deepEqual(copySet(dir, { files: { exclude: ["a.txt"] } }), ["src/b.ts", "test/t.ts"]);
  assert.deepEqual(copySet(dir, {}, { noTests: true }), ["a.txt", "src/b.ts"]);
});

test("makeLog writes a prefixed line to the stream it is given and die exits with the code it is given", () => {
  const lines = [];
  const log = makeLog("tool", { write: (s) => lines.push(s) });
  log.info("hello");
  log.warn("careful\nforged line");
  assert.deepEqual(lines, ["[tool] hello\n", "[tool] warn: careful\\u000aforged line\n"]);
  let exited;
  const err = [];
  die("broken", 2, { stderr: { write: (s) => err.push(s) }, exit: (c) => { exited = c; }, tool: "tool" });
  assert.equal(exited, 2);
  assert.deepEqual(err, ["[tool] broken\n"]);
});
