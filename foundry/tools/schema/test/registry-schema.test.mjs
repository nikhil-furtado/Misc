import test from "node:test";
import { assertRejected, assertValid, fixture, mutate } from "./helpers.mjs";

const good = fixture("registry", "small.registry.json");
const bad = (fn) => mutate(good, fn);
const mod = (fn) => bad((r) => fn(r.modules["core-errors"]));

test("a small generated registry validates", () => assertValid("registry", good));

test("required top-level keys and closed shape; entries accept x- keys only", () => {
  for (const key of ["registry", "kit", "counts", "modules", "templates", "themes", "recipes", "capabilities", "env", "table_prefixes"]) {
    assertRejected("registry", bad((r) => { delete r[key]; }), { keyword: "required", path: "", message: key });
  }
  assertRejected("registry", bad((r) => { r.extra = 1; }), { keyword: "additionalProperties", path: "" });
  assertValid("registry", bad((r) => { r["x-generated-by"] = "foundry index"; }));
  assertRejected("registry", mod((m) => { m.surprise = 1; }), { keyword: "additionalProperties", path: "/modules/core-errors" });
  assertRejected("registry", bad((r) => { r.registry = 2; }), { keyword: "const", path: "/registry" });
});

test("module entries carry the full derived record, including hashes", () => {
  for (const key of ["id", "version", "api", "layer", "kind", "track", "tier", "cut", "install", "status", "area", "path", "requires", "provides", "content_hash", "verified_hash"]) {
    assertRejected("registry", mod((m) => { delete m[key]; }), { keyword: "required", path: "/modules/core-errors", message: key });
  }
  assertRejected("registry", mod((m) => { m.content_hash = "sha256:xyz"; }), { keyword: "pattern", path: "/modules/core-errors/content_hash" });
  assertRejected("registry", mod((m) => { m.verified_hash = "nope"; }), { keyword: "anyOf", path: "/modules/core-errors/verified_hash" });
  assertValid("registry", mod((m) => { m.verified_hash = null; }));
  assertRejected("registry", mod((m) => { m.path = "../modules/core-errors"; }), { keyword: "pattern", path: "/modules/core-errors/path" });
  assertRejected("registry", mod((m) => { m.requires = ["core-config-env"]; }), { keyword: "pattern", path: "/modules/core-errors/requires/0" });
  assertRejected("registry", mod((m) => { m.status = "ready"; }), { keyword: "enum", path: "/modules/core-errors/status" });
  assertRejected("registry", mod((m) => { m.needs = ["mysql"]; }), { keyword: "enum", path: "/modules/core-errors/needs/0" });
  assertRejected("registry", mod((m) => { m.provides = ["error.model", "error.model"]; }), { keyword: "uniqueItems" });
});

test("template, theme, recipe, capability and env entries keep their shapes", () => {
  assertRejected("registry", bad((r) => { r.themes["fixture-plain"].status = "ready"; }), { keyword: "enum", path: "/themes/fixture-plain/status" });
  assertRejected("registry", bad((r) => { r.themes["fixture-plain"].modes = ["sepia"]; }), { keyword: "enum", path: "/themes/fixture-plain/modes/0" });
  assertRejected("registry", bad((r) => { r.recipes["add-inbound-webhook"].path = "/abs/recipes/x"; }), { keyword: "pattern" });
  assertRejected("registry", bad((r) => { delete r.templates["saas-dashboard"].compose; }), { keyword: "required" });
  assertRejected("registry", bad((r) => { delete r.capabilities["error.model"].providers; }), { keyword: "required" });
  assertRejected("registry", bad((r) => { r.capabilities["Error"] = r.capabilities["error.model"]; }), { keyword: "propertyNames" });
  assertRejected("registry", bad((r) => { r.env["lower"] = r.env.APP_ENV; }), { keyword: "propertyNames" });
  assertRejected("registry", bad((r) => { delete r.env.APP_ENV.secret; }), { keyword: "required" });
  assertRejected("registry", bad((r) => { r.table_prefixes["auth"] = "auth-sessions"; }), { keyword: "propertyNames" });
  assertRejected("registry", bad((r) => { r.counts.modules = -1; }), { keyword: "minimum", path: "/counts/modules" });
});
