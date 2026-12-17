// The consumers this fixture is made for: the postgres-js driver path, the toolchain's Python db_backend fixture and
// the run-heavy governor. A consumer whose client library is missing is skipped with the reason (and the install
// command), never passed.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { FOUNDRY_ROOT, TOOL_DIR, WITH_PG, cleanEnv, needsPg, runNode } from "./helpers.mjs";

const gate = needsPg();

function driverMissing() {
  try {
    createRequire(join(TOOL_DIR, "test", "fixtures", "x.mjs")).resolve("postgres");
    return null;
  } catch {
    return "postgres-js is not installed: npm install --no-save --no-package-lock --prefix tools/pg-sandbox postgres@4.3.0 (the pinned version)";
  }
}

function pythonMissing() {
  const out = spawnSync("python3", ["-c", "import psycopg, pytest"], { stdio: "ignore" });
  return out.status === 0 ? null : "python3 cannot import psycopg and pytest: use a venv built from the pinned versions (node tools/toolchain/check-pins.mjs --pip)";
}

/** @param {string | null} reason */
const skipUnless = (reason) => (gate.skip ? gate : reason ? { skip: reason } : {});

test("postgres-js over FOUNDRY_PG_URL: advisory locks, SKIP LOCKED, forced RLS and the pooled-transaction refusal are real", skipUnless(driverMissing()), () => {
  const out = runNode(WITH_PG, ["--id", "driver", "--", process.execPath, join(TOOL_DIR, "test", "fixtures", "pg-capabilities.mjs")], { env: cleanEnv() });
  assert.equal(out.status, 0, out.stderr);
  const result = JSON.parse(out.stdout.trim().split("\n").at(-1) ?? "{}");
  assert.deepEqual(result.advisory, [true, false, true], "a second session cannot take a held advisory lock");
  assert.deepEqual(result.skipLocked, [1, 2], "a second worker skips the row the first has locked");
  assert.deepEqual(result.rls, { tenants: ["a"], refused: true }, "forced RLS hides tenant b and refuses its insert");
  assert.equal(result.unsafeBegin, "UNSAFE_TRANSACTION", "the driver path a PGlite-only suite never reaches");
});

test("the toolchain's Python db_backend runs its Postgres leg against with-pg, required rather than skipped", skipUnless(pythonMissing()), () => {
  const out = runNode(WITH_PG, ["--id", "dualdb", "--", "python3", "-m", "pytest", "tools/toolchain/spike_py/test_dualdb.py", "-q", "-p", "no:cacheprovider", "-rs"], { env: cleanEnv() });
  assert.equal(out.status, 0, `${out.stdout}${out.stderr}`);
  assert.match(out.stdout, /\b6 passed\b/, "three tests on sqlite and on postgres");
  assert.doesNotMatch(out.stdout, /skipped|postgres leg not run/);
});

test("run-heavy gives with-pg two slots by its program name", gate, () => {
  const heavyDir = mkdtempSync(join(tmpdir(), "foundry-pg-sandbox-heavy-"));
  try {
    /** @type {NodeJS.ProcessEnv} */
    const env = { ...cleanEnv(), FOUNDRY_HEAVY_DIR: heavyDir };
    for (const key of Object.keys(env)) if (key.startsWith("FOUNDRY_HEAVY_") && key !== "FOUNDRY_HEAVY_DIR") delete env[key];
    const out = spawnSync(join(FOUNDRY_ROOT, "tools", "toolchain", "run-heavy"), [process.execPath, WITH_PG, "--", join(FOUNDRY_ROOT, "tools", "toolchain", "run-heavy"), "--status"], { encoding: "utf8", env, cwd: FOUNDRY_ROOT, timeout: 120000 });
    assert.equal(out.status, 0, out.stderr);
    assert.equal((out.stdout.match(/busy/g) ?? []).length, 2, out.stdout);
  } finally {
    rmSync(heavyDir, { recursive: true, force: true });
  }
});
