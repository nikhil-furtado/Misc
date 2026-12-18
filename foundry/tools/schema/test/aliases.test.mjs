import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { FOUNDRY_ROOT, readJson } from "./helpers.mjs";
import { loadAliases, resolveAlias } from "../src/index.mjs";

const aliases = loadAliases();
const synthesis = join(FOUNDRY_ROOT, "docs", "synthesis");
const seed = readJson(join(synthesis, "aliases.seed.json"));
const coverage = readJson(join(synthesis, "COVERAGE.json"));
const plan = readJson(join(FOUNDRY_ROOT, "BUILD-PLAN.json")).units;
const planIds = new Set(plan.map((u) => u.id));
const moduleIds = new Set(plan.filter((u) => u.dest.startsWith("modules/")).map((u) => u.id));

const clusters = readdirSync(join(synthesis, "clusters")).filter((f) => f.endsWith(".json")).map((f) => readJson(join(synthesis, "clusters", f)));
const candidates = clusters.flatMap((c) => c.candidates);
const candidateIds = new Set(candidates.map((c) => c.id));
const dangling = [...new Set(candidates.flatMap((c) => c.depends_on ?? []).filter((id) => !candidateIds.has(id)))].sort();

test("the seed lists 16 dangling cluster ids and the clusters still produce exactly that set", () => {
  assert.equal(Object.keys(seed).length, 16);
  assert.deepEqual(dangling, Object.keys(seed).sort());
});

test("[INV-foundry-schemas-15] every dangling cluster dependency id resolves through aliases.json", () => {
  for (const id of dangling) {
    const hit = resolveAlias(id);
    assert.ok(hit, `${id} is not in aliases.json`);
    if (hit.disposition === "unit") {
      assert.ok(hit.ids.length >= 1, `${id} resolves to no module`);
      for (const target of hit.ids) assert.ok(planIds.has(target), `${id} -> ${target} is not a plan unit`);
    } else {
      assert.equal(hit.disposition, "backlog", id);
      assert.deepEqual(hit.ids, [], `${id} is a backlog candidate with no unit`);
    }
  }
  for (const id of Object.keys(seed)) assert.ok(Object.hasOwn(aliases, id), `seed id ${id}`);
});

test("each entry records its candidate and agrees with the coverage table", () => {
  for (const [id, entry] of Object.entries(aliases)) {
    assert.deepEqual(Object.keys(entry).sort(), ["candidate", "disposition", "kind", "note", "to"], id);
    assert.equal(entry.candidate, seed[id], `${id} candidate matches the seed`);
    assert.ok(["cluster-id", "bundle", "rename"].includes(entry.kind), `${id} kind`);
    assert.ok(["unit", "backlog"].includes(entry.disposition), `${id} disposition`);
    const cov = coverage.candidates[entry.candidate];
    assert.ok(cov, `${id}: candidate ${entry.candidate} is in COVERAGE.json`);
    if (entry.disposition === "unit") {
      assert.ok(entry.to.length >= 1, `${id} has targets`);
      assert.ok(cov.disposition === "unit" || cov.unit, `${id}: coverage says a unit exists`);
    } else {
      assert.deepEqual(entry.to, [], `${id} backlog entries have no target`);
      assert.notEqual(cov.disposition, "unit", `${id}: backlog entry contradicts coverage`);
    }
    assert.ok(entry.note.length > 5 && !entry.note.includes("\n"), `${id} note`);
  }
});

test("a bundle alias lists several modules and ui-primitives is the primitives bundle", () => {
  assert.deepEqual(resolveAlias("ui-primitives"), { ids: ["ui-scaffold", "ui-atoms"], kind: "bundle", disposition: "unit" });
  for (const [id, entry] of Object.entries(aliases)) {
    if (entry.kind === "bundle") assert.ok(entry.to.length >= 2, `${id} bundle has at least two targets`);
    else assert.ok(entry.to.length <= 1, `${id} single-target kind has at most one target`);
  }
});

test("aliases never chain and never shadow a module, except an identity alias", () => {
  const keys = new Set(Object.keys(aliases));
  for (const [id, entry] of Object.entries(aliases)) {
    if (moduleIds.has(id)) assert.deepEqual(entry.to, [id], `${id} is a module id; only an identity alias may reuse it`);
    for (const target of entry.to) {
      if (target === id) continue;
      assert.ok(!keys.has(target), `${id} -> ${target} chains into another alias`);
      assert.ok(moduleIds.has(target) || planIds.has(target), `${id} -> ${target}`);
    }
  }
  assert.equal(Object.values(aliases).filter((e) => e.to.length === 1 && moduleIds.has(e.to[0]) && keys.has(e.to[0])).length, 1, "exactly one identity alias");
});

test("[INV-foundry-schemas-22] an id that names an Object.prototype member is not an alias", () => {
  for (const id of ["constructor", "toString", "hasOwnProperty", "__proto__", "valueOf"]) assert.equal(resolveAlias(id), null, id);
});

test("resolveAlias answers null for an id that is not an alias and copies its result", () => {
  assert.equal(resolveAlias("auth-sessions"), null);
  const a = resolveAlias("ui-primitives");
  a.ids.push("tamper");
  assert.deepEqual(resolveAlias("ui-primitives").ids, ["ui-scaffold", "ui-atoms"]);
  assert.ok(readFileSync(join(FOUNDRY_ROOT, "tools", "schema", "aliases.json"), "utf8").endsWith("\n"));
});
