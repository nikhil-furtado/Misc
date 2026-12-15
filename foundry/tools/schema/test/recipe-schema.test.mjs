import test from "node:test";
import { assertRejected, assertValid, fixture, mutate } from "./helpers.mjs";

const good = fixture("recipe", "add-inbound-webhook.json");
const bad = (fn) => mutate(good, fn);

test("a complete recipe validates", () => assertValid("recipe", good));

test("every required recipe field is enforced", () => {
  for (const key of ["id", "title", "summary", "pack", "status", "fits_when", "compose", "steps", "verify", "defects_not_to_copy", "not_covered", "keywords"]) {
    assertRejected("recipe", bad((r) => { delete r[key]; }), { keyword: "required", path: "", message: key });
  }
});

test("enums, closed shape and list rules", () => {
  assertRejected("recipe", bad((r) => { r.pack = "misc"; }), { keyword: "enum", path: "/pack" });
  assertRejected("recipe", bad((r) => { r.status = "done"; }), { keyword: "enum", path: "/status" });
  assertRejected("recipe", bad((r) => { r.extra = 1; }), { keyword: "additionalProperties", path: "" });
  assertRejected("recipe", bad((r) => { r.steps = []; }), { keyword: "minItems", path: "/steps" });
  assertRejected("recipe", bad((r) => { r.verify = []; }), { keyword: "minItems", path: "/verify" });
  assertRejected("recipe", bad((r) => { r.keywords = []; }), { keyword: "minItems", path: "/keywords" });
  assertRejected("recipe", bad((r) => { r.steps[0] = { detail: "no title" }; }), { keyword: "required", path: "/steps/0" });
  assertRejected("recipe", bad((r) => { r.summary = "x".repeat(141); }), { keyword: "maxLength", path: "/summary" });
  assertRejected("recipe", bad((r) => { r.compose.modules.push("int-webhooks"); }), { keyword: "uniqueItems", path: "/compose/modules" });
  assertRejected("recipe", bad((r) => { r.compose.add_command = "rm -rf /"; }), { keyword: "pattern", path: "/compose/add_command" });
  assertRejected("recipe", bad((r) => { r.compose.add_command = "foundry add a; rm b"; }), { keyword: "pattern", path: "/compose/add_command" });
  assertRejected("recipe", bad((r) => { delete r.compose.modules; }), { keyword: "required", path: "/compose" });
  assertRejected("recipe", bad((r) => { r.capabilities = ["Webhook"]; }), { keyword: "pattern", path: "/capabilities/0" });
});

test("optional parts may be omitted", () => {
  assertValid("recipe", bad((r) => { delete r.domain_sketch; delete r.kind; delete r.capabilities; delete r.compose.template; delete r.compose.options; delete r.compose.add_command; }));
});
