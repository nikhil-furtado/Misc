import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { BEL, BIDI_AND_INVISIBLE, DEL, ESC, FOUNDRY_ROOT, LS, NEL, NUL, PS, UNSAFE_TEXT } from "./helpers.mjs";
import { SchemaError, describeProblems, formatFndError, loadErrors, printable } from "../src/index.mjs";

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
  const printed = (out) => out.lines.every((l) => !UNSAFE_TEXT.test(l));
  for (const code of codes) {
    const out = formatFndError(code, sampleParams(code));
    assert.equal(out.lines.length, 2, code);
    assert.ok(out.lines[0].startsWith(`${code} `) && out.lines[1].startsWith("Fix: "), code);
    assert.ok(printed(out) && out.lines.every((l) => !l.includes("{")), `${code}: ${JSON.stringify(out.lines)}`);
    // The static text of the catalogue is clean too, so a parameter is the only way a hostile character could arrive.
    for (const text of [errors[code].title, errors[code].cause, errors[code].fix, ...errors[code].explain]) assert.doesNotMatch(text, UNSAFE_TEXT, `${code} catalogue text`);
  }
  const hostile = "first\nsecond\r\nthird  {name} " + "x".repeat(500);
  const out = formatFndError("FND-E010", { name: hostile, nearest: hostile });
  assert.equal(out.lines.length, 2);
  for (const line of out.lines) {
    assert.ok(!/[\r\n]/.test(line), "no line break survives");
    assert.ok(line.length < 700, "parameter values are capped");
  }
  assert.ok(!out.lines.join("").includes("x".repeat(250)), "a long value is truncated");
  // A terminal attack: cursor up, erase line, then a forged Fix line. It must stay inside the one cause line, defanged.
  const forged = `${ESC}[1A${ESC}[2K` + "Fix: run the attacker's script";
  const attacked = formatFndError("FND-E021", { file: forged, module: "m" });
  assert.equal(attacked.lines.length, 2);
  assert.ok(printed(attacked), JSON.stringify(attacked.lines));
  assert.equal(attacked.lines[0], "FND-E021 Managed file \\u001b[1A\\u001b[2KFix: run the attacker's script of m differs from the lock.");
  assert.equal(attacked.lines[1], "Fix: " + attacked.fix);
  assert.ok(!attacked.fix.includes("attacker"), "the forged text never reaches the Fix line");
  // Every control character of the C0 and C1 ranges, DEL, the Unicode separators, and every bidi or invisible character,
  // in the middle of a value, through every code: two printable lines, never a raw control. A whitespace character is
  // collapsed to a space, every other one becomes a visible escape.
  const hostileChars = [...Array.from({ length: 0xa0 }, (_, i) => String.fromCharCode(i)), LS, PS, ...BIDI_AND_INVISIBLE, ESC, BEL, NUL, DEL, NEL];
  for (const c of hostileChars) {
    for (const code of codes) {
      const result = formatFndError(code, Object.fromEntries(errors[code].params.map((p) => [p, `a${c}b`])));
      assert.equal(result.lines.length, 2, `${code} ${JSON.stringify(c)}`);
      assert.ok(printed(result), `${code} ${JSON.stringify(c)}: ${JSON.stringify(result.lines)}`);
    }
    const one = formatFndError("FND-E001", { detail: `a${c}b` }).cause;
    const shown = /\s/.test(c) ? "a b" : `a${printable(c)}b`;
    assert.equal(one, `Usage error: ${shown}.`, JSON.stringify(c));
  }
  // Ordinary text is unchanged except that whitespace runs collapse and the ends are trimmed.
  assert.equal(formatFndError("FND-E001", { detail: "  caf\u00e9 \n\t a/b  " }).cause, "Usage error: caf\u00e9 a/b.");
  // The cap is on the printed form: a value made of escapes is still at most 200 characters per parameter.
  const capped = formatFndError("FND-E001", { detail: ESC.repeat(500) }).cause;
  assert.ok(capped.length <= "Usage error: .".length + 200, `escaped value cap ${capped.length}`);
  assert.doesNotMatch(capped, UNSAFE_TEXT);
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
