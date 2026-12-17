// The rule tables are data with tests, so a prose rule cannot drift from what the checks enforce.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { RUNTIME_CHECKS, STATIC_CHECKS, discoverChecks, verifyTargets } from "../verify.mjs";
import { FOUNDRY, GATES } from "./helpers.mjs";

const json = (f) => JSON.parse(readFileSync(join(GATES, f), "utf8"));
const plan = existsSync(join(FOUNDRY, "BUILD-PLAN.json")) ? JSON.parse(readFileSync(join(FOUNDRY, "BUILD-PLAN.json"), "utf8")).units : null;
const schemaLayers = JSON.parse(readFileSync(join(FOUNDRY, "tools", "schema", "module.schema.json"), "utf8")).properties.layer.enum;

test("the 25 checks are split once: 14 static here, 11 runtime in module-verify-runtime, each file exporting its own id", async () => {
  assert.equal(new Set([...STATIC_CHECKS, ...RUNTIME_CHECKS]).size, 25);
  const found = await discoverChecks(FOUNDRY, { runtimeDir: join(GATES, "no-such-dir") });
  for (const id of STATIC_CHECKS) assert.equal(found.get(id).meta.id, id);
  for (const id of RUNTIME_CHECKS) assert.equal(found.get(id).missing, true);
  assert.deepEqual(readdirSync(join(GATES, "checks")).filter((f) => f.endsWith(".mjs")).map((f) => f.slice(0, 3)).sort(), [...STATIC_CHECKS].sort());
});

test("areas.json names the area of every planned module", { skip: !plan && "no build plan in this checkout" }, () => {
  const areas = json("areas.json").areas;
  const missing = plan.filter((u) => u.dest.startsWith("modules/")).map((u) => u.id).filter((id) => !Object.keys(areas).some((a) => id === a || id.startsWith(`${a}-`)));
  assert.deepEqual(missing, []);
});

test("layers.json covers exactly the layers of the module schema, and every direction names a known layer", () => {
  const layers = json("layers.json");
  assert.deepEqual(Object.keys(layers.direction).sort(), [...schemaLayers].sort());
  for (const [from, to] of Object.entries(layers.direction)) for (const l of to) assert.ok(l === "*" || schemaLayers.includes(l), `${from} -> ${l}`);
  assert.ok(layers.direction.foundation.every((l) => ["foundation", "design", "tooling"].includes(l)), "foundation imports nothing above it");
});

test("arch-rules.json: the bypass home is a planned module, Math.random layers exist, every allowable rule is one a check emits", { skip: !plan && "no build plan in this checkout" }, () => {
  const rules = json("arch-rules.json");
  assert.ok(plan.some((u) => u.id === rules.devBypassHome && u.dest === `modules/${rules.devBypassHome}`));
  for (const l of rules.mathRandomLayers) assert.ok(schemaLayers.includes(l));
  for (const rule of rules.allowable) {
    const [check, name] = rule.split(".");
    assert.ok(readFileSync(join(GATES, "checks", `${check}.mjs`), "utf8").includes(`"${check}.${name}"`), rule);
  }
  assert.deepEqual(rules.requiredHeadings, ["Use when", "Not for", "Install", "Wire", "Gotchas", "Verify"]);
});

test("[INV-module-verify-19] a check run on real code finds the code it guards (sanity counts, never an empty pass)", { skip: !plan && "no build plan in this checkout" }, async () => {
  const r = await verifyTargets(FOUNDRY, ["module-verify"], { only: ["C05", "C19"] });
  const t = r.targets[0];
  assert.ok(t.checks.find((c) => c.id === "C05").scanned >= 20, "C05 read the imports of this unit");
  assert.ok(t.checks.find((c) => c.id === "C19").scanned >= 20, "C19 counted this unit's files");
});
