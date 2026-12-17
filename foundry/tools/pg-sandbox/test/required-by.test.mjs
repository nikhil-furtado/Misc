// REQUIRED-BY.md lists exactly the units that need this fixture according to the build plan.
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { FOUNDRY_ROOT, TOOL_DIR } from "./helpers.mjs";

const PLAN = join(FOUNDRY_ROOT, "BUILD-PLAN.json");

test("REQUIRED-BY.md names every unit with needs postgres16 in the plan, plus e2e-generated-apps, with its wave", { skip: existsSync(PLAN) ? false : "BUILD-PLAN.json is not beside this tool" }, () => {
  /** @type {{ units: { id: string, wave: number, needs?: string[] }[] }} */
  const plan = JSON.parse(readFileSync(PLAN, "utf8"));
  const expected = new Map(plan.units.filter((u) => (u.needs ?? []).includes("postgres16") || u.id === "e2e-generated-apps").map((u) => [u.id, u.wave]));
  const rows = [...readFileSync(join(TOOL_DIR, "REQUIRED-BY.md"), "utf8").matchAll(/^\| ([a-z0-9-]+) \| (\d+) \|/gm)];
  const listed = new Map(rows.map((m) => [m[1], Number(m[2])]));
  assert.equal(rows.length, listed.size, "no unit is listed twice");
  assert.deepEqual([...listed.keys()].sort(), [...expected.keys()].sort());
  for (const [id, wave] of expected) assert.equal(listed.get(id), wave, `wave of ${id}`);
  for (const id of ["db-client", "db-migrate", "db-integrity", "tenancy-rls", "jobs-queue", "jobs-scheduler", "jobs-outbox", "e2e-generated-apps"]) {
    assert.ok(listed.has(id), `the brief names ${id}`);
  }
});
