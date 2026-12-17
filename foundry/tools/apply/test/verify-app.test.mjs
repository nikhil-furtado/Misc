// The inner loop of a generated app, for real: npm run verify typechecks and tests the app while the copied modules'
// travelling tests (which fail on purpose in the fixture) and .foundry/base stay out. Needs the root toolchain.
import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, symlinkSync } from "node:fs";
import { join } from "node:path";
import { foundry, newApp, FOUNDRY } from "./helpers.mjs";

const BIN = join(FOUNDRY, "node_modules", ".bin");
const HEAVY = join(FOUNDRY, "tools", "toolchain", "run-heavy");
const ready = existsSync(join(BIN, "tsc")) && existsSync(join(BIN, "vitest"));

function npm(app, script) {
  const argv = existsSync(HEAVY) ? [HEAVY, "npm", "run", script] : ["npm", "run", script];
  return spawnSync(argv[0], argv.slice(1), { cwd: app, encoding: "utf8", timeout: 300000, env: { PATH: `${BIN}:${process.env.PATH}`, HOME: process.env.HOME, CI: "1", NO_COLOR: "1" } });
}

test("[INV-foundry-cli-apply-19] npm run verify passes while module tests and .foundry/base would fail if included", { skip: ready ? false : "the root toolchain (tsc, vitest) is not installed" }, async () => {
  const s = await newApp(["--option", "profile=api"]);
  assert.equal((await foundry(s, ["add", "ui-panels"], { cwd: s.app })).code, 0);
  assert.ok(existsSync(join(s.app, ".foundry/base/ui-panels/test/panels.test.ts")));
  symlinkSync(join(FOUNDRY, "node_modules"), join(s.app, "node_modules"));
  const r = npm(s.app, "verify");
  assert.equal(r.status, 0, `${r.stdout}\n${r.stderr}`.slice(-2000));
  assert.match(r.stdout, /Test Files +1 passed \(1\)/);
  const plain = spawnSync(join(BIN, "vitest"), ["run"], { cwd: s.app, encoding: "utf8", timeout: 300000, env: { PATH: `${BIN}:${process.env.PATH}`, HOME: process.env.HOME, CI: "1", NO_COLOR: "1" } });
  assert.notEqual(plain.status, 0, "control: without the exclusions the travelling tests run and fail");
});
