import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { FOUNDRY_ROOT } from "./helpers.mjs";
import { SchemaError, describeProblems, formatFndError, loadErrors } from "../src/index.mjs";

const errors = loadErrors();
const codes = Object.keys(errors);
const placeholders = (text) => [...text.matchAll(/\{([a-z_]+)\}/g)].map((m) => m[1]);

/** The FND codes named in the Appendix C seed paragraph of the spec. */
function specSeedCodes() {
  const text = readFileSync(join(FOUNDRY_ROOT, "FRAMEWORK-SPEC.md"), "utf8");
  const line = text.split("\n").find((l) => l.startsWith("Error catalogue seed"));
  assert.ok(line, "seed paragraph found in the spec");
  return [...new Set([...line.matchAll(/`(FND-E\d{3})`/g)].map((m) => m[1]))];
}

test("codes are sorted FND-Exxx identifiers and every entry has the documented shape", () => {
  assert.deepEqual(codes, [...codes].sort());
  for (const code of codes) {
    const e = errors[code];
    assert.match(code, /^FND-E\d{3}$/);
    for (const key of ["title", "exit", "params", "cause", "fix", "explain"]) assert.ok(Object.hasOwn(e, key), `${code}.${key}`);
    assert.ok(Object.keys(e).every((k) => ["title", "exit", "params", "cause", "fix", "explain", "seed"].includes(k)), `${code} has an unknown key`);
    assert.ok([1, 2, 3, 4].includes(e.exit), `${code} exit ${e.exit}`);
    assert.ok(Array.isArray(e.explain) && e.explain.length >= 1 && e.explain.every((l) => typeof l === "string" && l.length > 0 && !l.includes("\n")), `${code} explain`);
  }
});

test("the spec's seed codes are all present and flagged, and only they are flagged", () => {
  const seeds = specSeedCodes();
  assert.equal(seeds.length, 14);
  for (const code of seeds) assert.equal(errors[code]?.seed, true, `${code} is a seed`);
  assert.deepEqual(codes.filter((c) => errors[c].seed).sort(), [...seeds].sort());
  assert.equal(errors["FND-E030"].exit, 3, "merge conflict exits 3");
});

test("[INV-foundry-schemas-17] cause and fix are one line each, their placeholders are declared params, and every param is used", () => {
  for (const code of codes) {
    const { cause, fix, params } = errors[code];
    for (const text of [cause, fix]) {
      assert.ok(typeof text === "string" && text.length > 8 && !/[\r\n]/.test(text), `${code} line`);
    }
    assert.ok(!cause.startsWith("Fix:") && !fix.startsWith("Fix:"), `${code} must not repeat the Fix: label`);
    const used = new Set([...placeholders(cause), ...placeholders(fix)]);
    for (const name of used) assert.ok(params.includes(name), `${code} uses {${name}} without declaring it`);
    for (const name of params) {
      assert.match(name, /^[a-z_]+$/);
      assert.ok(used.has(name), `${code} declares {${name}} but never uses it`);
    }
    assert.equal(new Set(params).size, params.length, `${code} duplicate param`);
  }
});

function sampleParams(code) {
  return Object.fromEntries(errors[code].params.map((p) => [p, `value-of-${p}`]));
}

test("[INV-foundry-schemas-11] a formatted error is exactly one cause line and one Fix line, whatever the parameters contain", () => {
  for (const code of codes) {
    const out = formatFndError(code, sampleParams(code));
    assert.equal(out.lines.length, 2, code);
    assert.ok(out.lines[0].startsWith(`${code} `) && out.lines[1].startsWith("Fix: "), code);
    assert.ok(out.lines.every((l) => !/[\r\n]/.test(l) && !l.includes("{")), `${code}: ${JSON.stringify(out.lines)}`);
  }
  const hostile = "first\nsecond\r\nthird  {name} " + "x".repeat(500);
  const out = formatFndError("FND-E010", { name: hostile, nearest: hostile });
  assert.equal(out.lines.length, 2);
  for (const line of out.lines) {
    assert.ok(!/[\r\n]/.test(line), "no line break survives");
    assert.ok(line.length < 700, "parameter values are capped");
  }
  assert.ok(!out.lines.join("").includes("x".repeat(250)), "a long value is truncated");
});

test("formatFndError throws on an unknown code or a missing parameter instead of printing a half-filled message", () => {
  assert.throws(() => formatFndError("FND-E999"), SchemaError);
  assert.throws(() => formatFndError("constructor"), SchemaError);
  assert.throws(() => formatFndError("FND-E010", { name: "x" }), /nearest/);
  assert.doesNotThrow(() => formatFndError("FND-E001", { detail: "missing <dir>" }));
  assert.equal(formatFndError("FND-E001", { detail: "missing <dir>" }).cause, "Usage error: missing <dir>.");
});

test("the exit code of a returned error is the catalogue default", () => {
  assert.equal(formatFndError("FND-E001", { detail: "x" }).exit, 2);
  assert.equal(formatFndError("FND-E030", sampleParams("FND-E030")).exit, 3);
});

test("describeProblems gives one human line per problem, none for a valid document, and never the offending value", () => {
  const manifest = JSON.parse(readFileSync(join(FOUNDRY_ROOT, "tools", "schema", "test", "fixtures", "module", "auth-sessions.json"), "utf8"));
  assert.deepEqual(describeProblems("module", manifest), []);
  const leaked = ["not", "a", "valid", "version", "value"].join("-");
  manifest.version = leaked;
  const lines = describeProblems("module", manifest);
  assert.ok(lines.length >= 1 && lines.every((l) => l.startsWith("/")), JSON.stringify(lines));
  assert.equal(lines.join("\n").includes(leaked), false);
});
