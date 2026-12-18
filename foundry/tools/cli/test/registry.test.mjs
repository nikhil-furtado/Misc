// Registry loading, dependency resolution and template composition against the fixture home.
import test from "node:test";
import assert from "node:assert/strict";
import { copyHome, FIXTURE_HOME, write } from "./helpers.mjs";
import { closure, composeTemplate, parseOptions } from "../src/resolve.mjs";
import { editDistance, loadRegistry, lookup, meetsStatus, nearest, pinned, splitRef } from "../src/registry.mjs";

const reg = () => loadRegistry(FIXTURE_HOME);

test("registry loads every valid manifest and reports invalid ones without trusting them", () => {
  const home = copyHome();
  write(home, "modules/bad-schema/module.json", { id: "bad-schema" });
  write(home, "modules/wrong-dir/module.json", { ...reg().modules.get("core-errors").manifest, id: "other-name" });
  write(home, "modules/not-json/module.json", "{ nope");
  const r = loadRegistry(home);
  assert.ok(r.modules.has("core-errors") && !r.modules.has("bad-schema") && !r.modules.has("wrong-dir") && !r.modules.has("not-json"));
  assert.deepEqual(r.problems.map((p) => p.id).sort(), ["bad-schema", "not-json", "wrong-dir"]);
  assert.ok(r.problems.every((p) => !/nope/.test(p.message) || p.message === "not valid JSON"), "a parse error never echoes file content");
  assert.equal(r.templates.size, 1);
});

test("lookup resolves ids, template ids, template: refs and aliases, and names the nearest ids on a miss", () => {
  const r = reg();
  assert.equal(lookup(r, "core-errors").kind, "module");
  assert.equal(lookup(r, "template:fixture-app").kind, "template");
  assert.equal(lookup(r, "fixture-app").kind, "template");
  assert.throws(() => lookup(r, "core-eror"), (e) => e.code === "FND-E010" && /core-errors/.test(e.params.nearest));
  assert.throws(() => lookup(r, "zzzzzzzzzz"), (e) => e.code === "FND-E010" && e.params.nearest === "(nothing close)");
  assert.throws(() => lookup(r, "../etc/passwd"), (e) => e.code === "FND-E010");
  assert.equal(editDistance("kitten", "sitting"), 3);
  assert.deepEqual(nearest("core-eror", ["core-errors", "pay-gateway"]), ["core-errors"]);
  assert.deepEqual(splitRef("core-errors@2"), { id: "core-errors", api: 2 });
});

test("status levels: a verified-offline unit meets verified-offline but not verified", () => {
  assert.equal(meetsStatus("verified", "verified-offline"), true);
  assert.equal(meetsStatus("verified-offline", "verified"), false);
  assert.equal(meetsStatus("verified-partial", "verified-offline"), false);
  assert.equal(meetsStatus("draft", "verified-partial"), false);
  assert.equal(meetsStatus("verified", "verified"), true);
});

test("pinned() reads only own properties", () => {
  const table = { postgres: "3.4.5" };
  assert.equal(pinned(table, "postgres"), "3.4.5");
  assert.equal(pinned(table, "__proto__"), undefined);
  assert.equal(pinned(table, "constructor"), undefined);
  assert.equal(pinned(undefined, "postgres"), undefined);
});

test("closure orders dependencies first with ties broken by id, and is stable", () => {
  const a = closure(reg(), ["auth-sessions"]);
  assert.deepEqual(a.order, ["core-errors", "core-config-env", "db-client", "auth-sessions"]);
  assert.deepEqual(a.conflicts, []);
  assert.deepEqual(closure(reg(), ["auth-sessions", "core-errors"]).order, a.order);
});

test("closure reports a missing dependency or api mismatch as FND-E011 and an exclusive pair as FND-E012", () => {
  const needs = closure(reg(), ["needs-newer-core"]);
  assert.equal(needs.conflicts[0].code, "FND-E011");
  const both = closure(reg(), ["auth-sessions", "auth-sessions-alt"]);
  assert.deepEqual(both.conflicts.map((c) => c.code), ["FND-E012"]);
  assert.equal(both.conflicts[0].params.capability, "auth.session");
  assert.throws(() => closure(reg(), ["nothing-here"]), (e) => e.code === "FND-E010");
});

test("closure reports an environment variable owned twice (FND-E081) and a table prefix shared (FND-E082)", () => {
  const home = copyHome();
  const owner = (id, extra) => {
    const m = structuredClone(loadRegistry(home).modules.get("core-config-env").manifest);
    write(home, `modules/${id}/module.json`, { ...m, id, provides: [id === "env-twin" ? "ai.eval" : "ai.gateway"], requires: [], ...extra });
  };
  owner("env-twin", {});
  owner("db-twin", { env: [], db: { prefix: "auth_", tables: ["auth_x"], schema: "src/schema.ts", migrations: "migrations" } });
  const r = loadRegistry(home);
  const envs = closure(r, ["core-config-env", "env-twin"]);
  assert.ok(envs.conflicts.some((c) => c.code === "FND-E081"), JSON.stringify(envs.conflicts));
  const pre = closure(r, ["auth-sessions", "db-twin"]);
  assert.ok(pre.conflicts.some((c) => c.code === "FND-E082"), JSON.stringify(pre.conflicts));
});

test("a requires cycle is reported rather than looping", () => {
  const home = copyHome();
  const base = loadRegistry(home).modules.get("core-errors").manifest;
  write(home, "modules/cyc-a/module.json", { ...base, id: "cyc-a", provides: ["ai.eval"], requires: ["cyc-b@1"] });
  write(home, "modules/cyc-b/module.json", { ...base, id: "cyc-b", provides: ["ai.gateway"], requires: ["cyc-a@1"] });
  const c = closure(loadRegistry(home), ["cyc-a"]);
  assert.ok(c.conflicts.some((x) => x.code === "FND-E011" && /cycle/.test(x.params.found)));
});

test("templates: defaults, option rules, removal, and hidden options by needs_status", () => {
  const r = reg();
  const t = r.templates.get("fixture-app");
  const base = composeTemplate(r, t);
  assert.deepEqual(base.selected, { profile: "saas", billing: "none", tenancy: "app" });
  assert.ok(base.ids.includes("sec-rate-limit"));
  assert.deepEqual(base.hidden.map((h) => h.option).sort(), ["billing=billing", "tenancy=rls"]);
  const gw = composeTemplate(r, t, { billing: "gateway" });
  assert.ok(gw.ids.includes("pay-gateway"), "verified-offline is enough for needs_status verified-offline");
  const ops = composeTemplate(r, t, { profile: "ops" });
  assert.ok(!ops.ids.includes("sec-rate-limit"));
  assert.equal(ops.removed[0].id, "sec-rate-limit");
  assert.throws(() => composeTemplate(r, t, { billing: "billing" }), (e) => e.code === "FND-E014" && e.params.unit === "pay-billing");
  assert.throws(() => composeTemplate(r, t, { tenancy: "rls" }), (e) => e.code === "FND-E014");
  assert.throws(() => composeTemplate(r, t, { nope: "1" }), (e) => e.code === "FND-E013");
  assert.throws(() => composeTemplate(r, t, { billing: "weird" }), (e) => e.code === "FND-E013");
  assert.throws(() => composeTemplate(r, t, { __proto__x: "1" }), (e) => e.code === "FND-E013");
});

test("a template that names an unbuilt module is FND-E010 and an unknown extends is FND-E013", () => {
  const home = copyHome();
  const t = JSON.parse(JSON.stringify(loadRegistry(home).templates.get("fixture-app").manifest));
  write(home, "templates/ghost/template.json", { ...t, id: "ghost", compose: { always: ["core-errors", "ghost-module"] }, options: {} });
  const r = loadRegistry(home);
  assert.throws(() => composeTemplate(r, r.templates.get("ghost")), (e) => e.code === "FND-E010" && e.params.name === "ghost-module");
  write(home, "templates/orphan/template.json", { ...t, id: "orphan", extends: "no-parent", compose: { always: ["core-errors"] }, options: {} });
  const r2 = loadRegistry(home);
  assert.throws(() => composeTemplate(r2, r2.templates.get("orphan")), (e) => e.code === "FND-E013");
});

test("parseOptions turns name=value pairs into a prototype-less object and rejects a bare word", () => {
  const o = parseOptions(["a=1", "__proto__=2"]);
  assert.equal(Object.getPrototypeOf(o), null);
  assert.equal(o.a, "1");
  assert.throws(() => parseOptions(["nope"]), (e) => e.code === "FND-E001");
});
