import test from "node:test";
import assert from "node:assert/strict";
import { templateProblems, validateDocument } from "../src/index.mjs";
import { assertRejected, assertValid, fixture, mutate } from "./helpers.mjs";

const good = fixture("template", "saas-dashboard.json");
const bad = (fn) => mutate(good, fn);

test("the worked example template from the spec validates and has no cross-field problems", () => {
  assertValid("template", good);
  assert.deepEqual(templateProblems(good), []);
});

test("required keys, closed shape and x- private keys", () => {
  for (const key of ["id", "version", "track", "title", "options", "compose", "themes", "scaffold", "placeholders"]) {
    assertRejected("template", bad((t) => { delete t[key]; }), { keyword: "required", path: "", message: key });
  }
  assertRejected("template", bad((t) => { t.surprise = true; }), { keyword: "additionalProperties", path: "" });
  assertValid("template", bad((t) => { t["x-private"] = { anything: 1 }; }));
  assertRejected("template", bad((t) => { t.track = "go"; }), { keyword: "enum", path: "/track" });
  assertRejected("template", bad((t) => { t.version = "1.0"; }), { keyword: "pattern", path: "/version" });
  assertRejected("template", bad((t) => { t.compose.when[0].option = "profile"; }), { keyword: "pattern", path: "/compose/when/0/option" });
  assertRejected("template", bad((t) => { t.compose.when[0] = { option: "profile=ops" }; }), { keyword: "anyOf", path: "/compose/when/0" });
  assertRejected("template", bad((t) => { t.compose.when[0].needs_status = "draft"; }), { keyword: "enum", path: "/compose/when/0/needs_status" });
  assertRejected("template", bad((t) => { t.compose.always.push("auth-sessions"); }), { keyword: "uniqueItems", path: "/compose/always" });
});

test("[INV-foundry-schemas-19] cross-field rules: option defaults, when.option targets, theme default, profiles", () => {
  const semantic = (fn, path, text) => {
    const { valid, errors } = validateDocument("template", bad(fn));
    assert.equal(valid, false, text);
    assert.ok(errors.some((e) => e.keyword === "semantic" && e.path === path), `${text}: ${JSON.stringify(errors.slice(0, 3))}`);
  };
  semantic((t) => { t.options.tenancy.default = "shared"; }, "/options/tenancy/default", "default outside values");
  semantic((t) => { t.compose.when[0].option = "region=eu"; }, "/compose/when/0/option", "undeclared option");
  semantic((t) => { t.compose.when[0].option = "profile=gone"; }, "/compose/when/0/option", "undeclared value");
  semantic((t) => { t.themes.default = "not-allowed"; }, "/themes/default", "theme default outside allowed");
  semantic((t) => { t.extends = t.id; }, "/extends", "self extension");
  semantic((t) => { t.profiles = { phantom: { title: "Phantom" } }; }, "/profiles/phantom", "profile not an option value");
  assertValid("template", bad((t) => { t.profiles = { saas: { title: "SaaS" }, ops: { pack: "ops" } }; t.extends = "base-app"; }));
});

test("option and placeholder names are restricted to safe identifier shapes", () => {
  assertRejected("template", bad((t) => { t.placeholders.push("App Name"); }), { keyword: "pattern", path: "/placeholders/3" });
  assertRejected("template", bad((t) => { t.options["Bad Name"] = { values: ["a"], default: "a" }; }), { keyword: "propertyNames" });
  assertRejected("template", bad((t) => { t.options.tenancy.values = []; }), { keyword: "minItems", path: "/options/tenancy/values" });
  assertRejected("template", bad((t) => { t.themes.allowed = []; }), { keyword: "minItems", path: "/themes/allowed" });
});
