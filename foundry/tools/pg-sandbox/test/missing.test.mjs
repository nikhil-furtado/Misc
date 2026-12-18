// A machine without the Postgres 16 binaries (simulated with FOUNDRY_PG_BINDIR): exit 4 with a Fix: line, and the
// wrapped command never runs, so a dependent's real-Postgres leg cannot pass silently.
import assert from "node:assert/strict";
import { chmodSync, existsSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { legStatus } from "../lib.mjs";
import { START, WITH_PG, cleanEnv, runNode } from "./helpers.mjs";

/** @param {(dir: string) => void} body */
function withTemp(body) {
  const dir = mkdtempSync(join(tmpdir(), "foundry-pg-sandbox-test-"));
  try {
    body(dir);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

test("[INV-pg-sandbox-3] without the binaries with-pg exits 4 with FND-E060 and a Fix: line and never runs the command", () => {
  withTemp((dir) => {
    const marker = join(dir, "ran");
    const env = { ...cleanEnv(), FOUNDRY_PG_BINDIR: join(dir, "empty") };
    const out = runNode(WITH_PG, ["--", process.execPath, "-e", `require("node:fs").writeFileSync(${JSON.stringify(marker)}, "x")`], { env });
    assert.equal(out.status, 4);
    assert.match(out.stderr, /^FND-E060 Postgres sandbox unavailable: the Postgres 16 binaries are not installed/m);
    assert.match(out.stderr, /^Fix: .*FOUNDRY_PG_BINDIR/m);
    assert.equal(existsSync(marker), false, "the wrapped command must not run without Postgres");
    assert.equal(legStatus(out.status), "verified-partial");
  });
});

test("without the binaries start.mjs --check --json answers available false with exit 4", () => {
  withTemp((dir) => {
    const out = runNode(START, ["--check", "--json"], { env: { ...cleanEnv(), FOUNDRY_PG_BINDIR: dir } });
    assert.equal(out.status, 4);
    const answer = JSON.parse(out.stdout);
    assert.equal(answer.available, false);
    assert.match(answer.reason, /not installed/);
    assert.match(out.stderr, /^Fix: /m);
  });
});

test("binaries of another major version are refused with exit 4 before anything starts", () => {
  withTemp((dir) => {
    for (const name of ["initdb", "pg_ctl", "postgres"]) {
      writeFileSync(join(dir, name), "#!/bin/sh\necho 'postgres (PostgreSQL) 15.7'\n");
      chmodSync(join(dir, name), 0o755);
    }
    const out = runNode(WITH_PG, ["--", "true"], { env: { ...cleanEnv(), FOUNDRY_PG_BINDIR: dir } });
    assert.equal(out.status, 4);
    assert.match(out.stderr, /holds Postgres 15, not 16/);
    assert.match(out.stderr, /^Fix: /m);
  });
});

test("usage errors exit 2 with a Fix: line", () => {
  const none = runNode(WITH_PG, [], { env: cleanEnv() });
  assert.equal(none.status, 2);
  assert.match(none.stderr, /^FND-E001 Usage error: no command to run\.\nFix: /m);
  const badId = runNode(WITH_PG, ["--id", "../escape", "--", "true"], { env: cleanEnv() });
  assert.equal(badId.status, 2);
  const badFlag = runNode(START, ["--owner-pid", "abc"], { env: cleanEnv() });
  assert.equal(badFlag.status, 2);
  const empty = runNode(WITH_PG, ["--", ""], { env: cleanEnv() });
  assert.equal(empty.status, 2, "an empty command name is a usage error before any cluster starts");
  assert.match(empty.stderr, /^FND-E001 Usage error: the command name is empty\.\nFix: /m);
  assert.doesNotMatch(empty.stderr, /\n\s+at /, "no stack trace");
});
