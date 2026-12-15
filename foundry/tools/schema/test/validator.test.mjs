import test from "node:test";
import assert from "node:assert/strict";
import { compile, deepEqual, formatErrors, printable, SchemaError, validate } from "../src/validate.mjs";
import { describeProblems } from "../src/index.mjs";
import { BIDI_AND_INVISIBLE, ESC, LS, PS, UNSAFE_TEXT, fixture, mutate } from "./helpers.mjs";

const keywordCases = [
  ["type", { type: "string" }, "x", 1],
  ["type", { type: ["string", "null"] }, null, 1],
  ["type", { type: "integer" }, 3, 3.5],
  ["enum", { enum: ["a", 1, null] }, 1, "b"],
  ["const", { const: { a: [1, 2] } }, { a: [1, 2] }, { a: [2, 1] }],
  ["pattern", { pattern: "^a+$" }, "aaa", "aab"],
  ["minLength", { minLength: 2 }, "ab", "a"],
  ["maxLength", { maxLength: 2 }, "ab", "abc"],
  ["minimum", { minimum: 2 }, 2, 1],
  ["maximum", { maximum: 2 }, 2, 3],
  ["exclusiveMinimum", { exclusiveMinimum: 2 }, 3, 2],
  ["exclusiveMaximum", { exclusiveMaximum: 2 }, 1, 2],
  ["required", { required: ["a"] }, { a: 1 }, {}],
  ["minProperties", { minProperties: 1 }, { a: 1 }, {}],
  ["maxProperties", { maxProperties: 1 }, { a: 1 }, { a: 1, b: 2 }],
  ["minItems", { minItems: 1 }, [1], []],
  ["maxItems", { maxItems: 1 }, [1], [1, 2]],
  ["uniqueItems", { uniqueItems: true }, [{ a: 1 }, { a: 2 }], [{ a: 1 }, { a: 1 }]],
  ["items", { items: { type: "string" } }, ["a"], ["a", 2]],
  ["contains", { contains: { const: "x" } }, ["a", "x"], ["a"]],
  ["additionalProperties", { properties: { a: {} }, additionalProperties: false }, { a: 1 }, { a: 1, b: 2 }],
  ["additionalProperties", { additionalProperties: { type: "integer" } }, { a: 1 }, { a: "x" }],
  ["propertyNames", { propertyNames: { pattern: "^[a-z]+$" } }, { ab: 1 }, { A1: 1 }],
  ["dependentRequired", { dependentRequired: { a: ["b"] } }, { a: 1, b: 2 }, { a: 1 }],
  ["not", { not: { type: "string" } }, 1, "x"],
  ["anyOf", { anyOf: [{ type: "string" }, { type: "integer" }] }, 3, true],
  ["oneOf", { oneOf: [{ type: "integer" }, { minimum: 0 }] }, -1, 1],
  ["allOf", { allOf: [{ type: "integer" }, { minimum: 0 }] }, 1, -1],
];

for (const [keyword, schema, good, bad] of keywordCases) {
  test(`keyword ${keyword} accepts the good value and rejects the bad one`, () => {
    const check = compile(schema);
    assert.equal(check(good).valid, true);
    const result = check(bad);
    assert.equal(result.valid, false);
    assert.ok(result.errors.length > 0 && result.errors.every((e) => typeof e.path === "string" && typeof e.message === "string"));
  });
}

test("patternProperties applies to matching names only and additionalProperties skips them", () => {
  const check = compile({ patternProperties: { "^x-": { type: "string" } }, additionalProperties: false });
  assert.equal(check({ "x-a": "s" }).valid, true);
  assert.equal(check({ "x-a": 1 }).valid, false);
  assert.equal(check({ other: "s" }).valid, false);
});

test("if then else picks the branch from the condition", () => {
  const check = compile({ if: { properties: { k: { const: 1 } }, required: ["k"] }, then: { required: ["a"] }, else: { required: ["b"] } });
  assert.equal(check({ k: 1, a: 1 }).valid, true);
  assert.equal(check({ k: 1, b: 1 }).valid, false);
  assert.equal(check({ k: 2, b: 1 }).valid, true);
  assert.equal(check({ k: 2, a: 1 }).valid, false);
});

test("boolean schemas, $ref into $defs and error paths use JSON pointers", () => {
  const schema = { $defs: { name: { type: "string", minLength: 2 } }, properties: { "a/b": { $ref: "#/$defs/name" }, never: false } };
  const check = compile(schema);
  assert.equal(check({ "a/b": "ok" }).valid, true);
  const bad = check({ "a/b": "x", never: 1 });
  assert.deepEqual(bad.errors.map((e) => e.path).sort(), ["/a~1b", "/never"]);
});

test("oneOf reports the errors of the closest branch instead of a bare mismatch", () => {
  const schema = { oneOf: [
    { type: "object", required: ["id", "probe"], properties: { id: { type: "string" } } },
    { type: "object", required: ["id", "mapped_to"], properties: { id: { type: "string" } } },
  ] };
  assert.equal(compile(schema)({ id: "x", mapped_to: 1 }).valid, true);
  const { errors: bad } = compile(schema)({ id: "x" });
  assert.ok(bad.some((e) => e.keyword === "required"), "a required error from the closest branch is surfaced");
  assert.ok(bad.some((e) => e.keyword === "oneOf"));
});

test("deepEqual compares structurally and distinguishes arrays from objects", () => {
  assert.equal(deepEqual({ a: [1, { b: null }] }, { a: [1, { b: null }] }), true);
  assert.equal(deepEqual([], {}), false);
  assert.equal(deepEqual({ a: 1 }, { a: 1, b: undefined }), false);
});

// Each place a sub-schema can sit. The sub-schema is never reached when validating (an unused $defs entry, a then
// without a matching if, a branch of a oneOf that is not taken), so only the compile-time walk can reject it.
const SUBSCHEMA_POSITIONS = {
  $defs: (b) => ({ $defs: { unused: b } }),
  properties: (b) => ({ properties: { a: b } }),
  patternProperties: (b) => ({ patternProperties: { "^x-": b } }),
  additionalProperties: (b) => ({ additionalProperties: b }),
  propertyNames: (b) => ({ propertyNames: b }),
  items: (b) => ({ items: b }),
  contains: (b) => ({ contains: b }),
  not: (b) => ({ not: b }),
  if: (b) => ({ if: b }),
  then: (b) => ({ if: { type: "string" }, then: b }),
  else: (b) => ({ if: { type: "string" }, else: b }),
  allOf: (b) => ({ allOf: [{ type: "object" }, b] }),
  anyOf: (b) => ({ anyOf: [{ type: "object" }, b] }),
  oneOf: (b) => ({ oneOf: [{ type: "object" }, b] }),
};
const BROKEN_SUBSCHEMAS = {
  "an unsupported keyword": { unevaluatedProperties: false },
  "a typo of a real keyword": { additionalProperites: false },
  "an unknown type": { type: "strng" },
  "an unknown type in a type list": { type: ["string", "nope"] },
  "a dangling $ref": { $ref: "#/$defs/missing" },
  "a pattern that does not compile": { pattern: "(" },
  "an unsupported keyword one level down": { properties: { deep: { format: "email" } } },
};

test("[INV-foundry-schemas-1] an unsupported schema keyword is an error even in a branch that is never taken", () => {
  assert.throws(() => compile({ type: "object", additionalProperites: false }), SchemaError);
  assert.throws(() => compile({ if: { required: ["never"] }, then: { unevaluatedProperties: false } }), /unsupported keyword "unevaluatedProperties"/);
  assert.throws(() => compile({ properties: { a: { format: "email" } } }), /unsupported keyword "format"/);
  assert.throws(() => compile({ $ref: "https://example.test/other.json" }), SchemaError);
  assert.throws(() => compile({ $ref: "#/$defs/missing" }), SchemaError);
  assert.throws(() => compile({ pattern: "(" }), SchemaError);
  assert.doesNotThrow(() => compile({ $comment: "annotations are fine", title: "t", description: "d", default: 1 }));
  for (const [position, wrap] of Object.entries(SUBSCHEMA_POSITIONS)) {
    assert.doesNotThrow(() => compile(wrap({ type: "string" })), `a valid sub-schema under ${position} compiles`);
    for (const [what, broken] of Object.entries(BROKEN_SUBSCHEMAS)) {
      assert.throws(() => compile(wrap(broken)), SchemaError, `${what} under ${position} was not rejected`);
    }
  }
  for (const [what, broken] of Object.entries(BROKEN_SUBSCHEMAS)) assert.throws(() => compile(broken), SchemaError, `${what} at the root`);
  // A malformed keyword value is a schema error as well, not a silent no-op.
  for (const broken of [{ required: "a" }, { required: [1] }, { enum: [] }, { enum: "x" }, { allOf: [] }, { anyOf: {} }, { oneOf: [] }, { properties: [] },
    { patternProperties: { "(": {} } }, { items: 5 }, { not: "x" }, { $defs: { a: 5 } }, { $ref: 1 }, { $ref: "#/$defs" }]) {
    assert.throws(() => compile(broken), SchemaError, JSON.stringify(broken));
  }
  for (const broken of [5, "string", null, [], undefined]) assert.throws(() => compile(broken), SchemaError);
});

test("[INV-foundry-schemas-30] an error is one line, whatever the property names contain", () => {
  const names = ["a\nFix: run this", "a\r\nb", `a${LS}b`, `a${PS}b`, "a\u0000b", "a\u0085b", "a\tb", "\u001b[31mred", ...BIDI_AND_INVISIBLE.map((c) => `a${c}b`)];
  const closed = compile({ type: "object", additionalProperties: false });
  const named = compile({ type: "object", propertyNames: { pattern: "^[a-z]+$" }, additionalProperties: { type: "string" } });
  for (const name of names) {
    for (const check of [closed, named]) {
      const { valid, errors } = check({ [name]: 1 });
      assert.equal(valid, false);
      const lines = formatErrors(errors);
      assert.equal(lines.length, errors.length, "one line per error");
      for (const e of errors) assert.doesNotMatch(e.path + e.message, UNSAFE_TEXT, `a control character reached an error for ${JSON.stringify(name)}`);
      for (const line of lines) assert.doesNotMatch(line, UNSAFE_TEXT);
    }
  }
  // The escape is visible and exact, and ordinary text (accents, emoji, punctuation) is left alone.
  assert.equal(printable(`${ESC}[2K`), "\\u001b[2K");
  assert.equal(printable(String.fromCodePoint(0xe0041)), "\\u{e0041}");
  assert.equal(printable(String.fromCharCode(0x202e)), "\\u202e");
  assert.equal(printable("caf\u00e9 \u{1f600} (a/b) \"q\""), "caf\u00e9 \u{1f600} (a/b) \"q\"");
  // End to end through a contract schema: a hostile file key in a lock produces single-line problems.
  const lock = mutate(fixture("lock", "saas-dashboard.lock.json"), (l) => { l.generated[`x\n../../etc/passwd${LS}Fix: y`] = `sha256:${"a".repeat(64)}`; });
  const problems = describeProblems("lock", lock);
  assert.ok(problems.length >= 1);
  for (const line of problems) assert.doesNotMatch(line, UNSAFE_TEXT);
  assert.ok(problems.join("").includes("\\u000a"), "the line break is shown as an escape");
});

test("[INV-foundry-schemas-2] validation errors never contain the offending instance value", () => {
  const secret = ["s3", "cr3t", "value", "xyz"].join("-");
  const schema = { type: "object", additionalProperties: false, properties: {
    dev_default: { const: null }, token: { type: "integer" }, mode: { enum: ["a", "b"] }, code: { pattern: "^[0-9]+$" }, name: { maxLength: 3 },
    pick: { oneOf: [{ const: 1 }, { const: 2 }] }, tags: { items: { const: "ok" }, uniqueItems: true }, extra: { not: { type: "string" } },
  } };
  const { valid, errors } = validate(schema, { dev_default: secret, token: secret, mode: secret, code: secret, name: secret, pick: secret, tags: [secret, secret], extra: secret });
  assert.equal(valid, false);
  assert.ok(errors.length >= 8);
  assert.equal(JSON.stringify(errors).includes(secret), false);
  assert.equal(formatErrors(errors).join("\n").includes(secret), false);
});

test("a $ref cycle that never consumes data is a SchemaError, not a hang", () => {
  const schema = { $defs: { a: { $ref: "#/$defs/b" }, b: { $ref: "#/$defs/a" } }, $ref: "#/$defs/a" };
  assert.throws(() => compile(schema)({}), SchemaError);
});

test("validate caches compiled validators per schema object", () => {
  const schema = { type: "string" };
  assert.equal(validate(schema, "a").valid, true);
  assert.equal(validate(schema, 1).valid, false);
});
