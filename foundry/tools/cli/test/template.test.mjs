import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { join } from "node:path";
import { CLI_DIR } from "./helpers.mjs";

const TOOL = join(CLI_DIR, "templates", "tool.mjs");
const run = (...args) => {
  const env = { ...process.env };
  for (const k of Object.keys(env)) if (k.startsWith("NODE_TEST")) delete env[k];
  const r = spawnSync(process.execPath, [TOOL, ...args], { encoding: "utf8", env });
  return { status: r.status, stdout: r.stdout, stderr: r.stderr };
};

test("the template tool prints generated help with --help and exits 0", () => {
  const r = run("--help");
  assert.equal(r.status, 0);
  assert.match(r.stdout, /usage: foundry tool <target>/);
  assert.equal(r.stderr, "");
});

test("the template tool exits 2 on a bad flag, naming it on stderr and keeping stdout empty", () => {
  const r = run("acme", "--bogus");
  assert.equal(r.status, 2);
  assert.equal(r.stdout, "");
  assert.match(r.stderr, /^FND-E002 /m);
  assert.match(r.stderr, /^Fix: /m);
});

test("the template tool exits 0 with data on stdout and the log line on stderr", () => {
  const r = run("acme", "--json");
  assert.equal(r.status, 0);
  assert.deepEqual(JSON.parse(r.stdout), { target: "acme", ok: true });
  assert.match(r.stderr, /^\[tool\] checking acme\n$/);
});

test("the template tool exits 2 when the target is not a valid id", () => {
  assert.equal(run("../etc").status, 2);
  assert.equal(run().status, 2);
});
