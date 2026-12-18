import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { FOUNDRY_ROOT, assertRejected, assertValid, fixture, mutate, readJson } from "./helpers.mjs";
import { loadCapabilities, loadSchema } from "../src/index.mjs";

const caps = loadCapabilities();
const names = Object.keys(caps);
const plan = readJson(join(FOUNDRY_ROOT, "BUILD-PLAN.json")).units;
const planIds = new Set(plan.map((u) => u.id));
const moduleUnits = plan.filter((u) => u.dest.startsWith("modules/"));
const good = fixture("module", "auth-sessions.json");

/** Rows of the Appendix C capability table: [capability names, backticked provider ids]. */
function appendixRows() {
  const text = readFileSync(join(FOUNDRY_ROOT, "FRAMEWORK-SPEC.md"), "utf8");
  const start = text.indexOf("## Appendix C");
  const end = text.indexOf("## Appendix D");
  assert.ok(start > 0 && end > start, "Appendix C found in the spec");
  const ticks = (cell) => [...cell.matchAll(/`([^`]+)`/g)].map((m) => m[1]);
  return text.slice(start, end).split("\n").filter((l) => /^\| `/.test(l)).map((l) => {
    const cells = l.split("|").map((c) => c.trim());
    return { capabilities: ticks(cells[1]), providers: ticks(cells[2]), line: l };
  });
}

test("the vocabulary is non-empty, names are well formed and every entry has the documented shape", () => {
  assert.ok(names.length >= 100);
  assert.deepEqual(names, [...names].sort(), "names are sorted");
  for (const [name, c] of Object.entries(caps)) {
    assert.match(name, /^[a-z][a-z0-9-]*(\.[a-z][a-z0-9-]*)+$/, name);
    assert.deepEqual(Object.keys(c).sort(), ["alternates", "default", "exclusive", "summary"], name);
    assert.equal(typeof c.exclusive, "boolean", name);
    assert.ok(Array.isArray(c.alternates) && c.summary.length > 10 && c.summary.length <= 140, name);
  }
});

test("[INV-foundry-schemas-13] the manifest capability enum equals capabilities.json and an unknown capability is rejected", () => {
  const schema = loadSchema("module");
  assert.deepEqual([...schema.$defs.capability.enum], names, "module.schema.json $defs.capability.enum mirrors capabilities.json");
  const at = good.provides.length;
  assertRejected("module", mutate(good, (m) => { m.provides.push("invented.capability"); }), { keyword: "enum", path: `/provides/${at}` });
  assertRejected("module", mutate(good, (m) => { m.discover = { ...m.discover, capabilities: ["made.up"] }; }), { keyword: "enum" });
  assertValid("module", mutate(good, (m) => { m.provides = [names[0]]; }));
});

test("every default and alternate provider is a unit of the build plan", () => {
  for (const [name, c] of Object.entries(caps)) {
    assert.ok(planIds.has(c.default), `${name} default ${c.default}`);
    for (const alt of c.alternates) assert.ok(planIds.has(alt), `${name} alternate ${alt}`);
    assert.ok(!c.alternates.includes(c.default), `${name} lists its default as an alternate`);
  }
});

test("[INV-foundry-schemas-20] every module unit of the plan is the default or an alternate provider of some capability", () => {
  const providers = new Set(names.flatMap((n) => [caps[n].default, ...caps[n].alternates]));
  const missing = moduleUnits.map((u) => u.id).filter((id) => !providers.has(id));
  assert.deepEqual(missing, [], "modules that provide no capability");
  for (const id of ["module-verify", "module-verify-runtime"]) assert.ok(providers.has(id), id);
  assert.equal(moduleUnits.length, 102);
});

test("exclusive capabilities are exactly the ones whose providers cannot coexist", () => {
  const exclusive = names.filter((n) => caps[n].exclusive);
  assert.deepEqual(exclusive, ["auth.session", "email.send", "tenant.scope"]);
  assert.ok(caps["tenant.scope"].alternates.includes("tenancy-rls"));
});

test("every capability named in the spec appendix exists, with its documented default provider", () => {
  const rows = appendixRows();
  assert.ok(rows.length >= 30, `rows parsed: ${rows.length}`);
  const knownDifferent = new Map([["authz.route-wall", "rbac"]]); // plan puts the route wall in rbac, not auth-access
  let checked = 0;
  for (const row of rows) {
    for (const cap of row.capabilities) {
      assert.ok(Object.hasOwn(caps, cap), `Appendix C names ${cap} but capabilities.json lacks it`);
    }
    const concrete = row.providers.filter((p) => !p.includes("*"));
    if (concrete.length === row.capabilities.length && row.capabilities.every((c) => !c.includes("*"))) {
      row.capabilities.forEach((cap, i) => {
        if (!planIds.has(concrete[i])) return;
        const want = knownDifferent.get(cap) ?? concrete[i];
        assert.equal(caps[cap].default, want, `default provider of ${cap}`);
        checked += 1;
      });
    }
  }
  assert.ok(checked >= 40, `defaults compared: ${checked}`);
});
