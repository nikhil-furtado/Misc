// The built-in catalogue proves itself: every rule of every pattern file carries a fixture it flags and a clean
// fixture it ignores, and the pattern files are well formed.
import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync } from "node:fs";
import { join } from "node:path";
import { BUILTINS, runFixture, selfTestAll } from "../selftest.mjs";
import { UNIT, pattern, seg } from "./helpers.mjs";

const defs = BUILTINS.flatMap((b) => b.defs.map((def) => ({ builtin: b, def })));

test("every built-in rule flags its fixtures and ignores its clean ones", () => {
  assert.deepEqual(selfTestAll(), []);
});

test("every built-in rule has both fixture lists, a catalogue id, a message and a hint", () => {
  assert.ok(defs.length >= 60, "the catalogue is large enough to be real");
  for (const { def } of defs) {
    assert.match(def.id, /^(?:secret|pii|brand|failopen|copyset|hygiene)\.[a-z][a-z0-9-]*$/, def.id);
    assert.ok(def.message && def.hint, `${def.id} has a message and a hint`);
    assert.ok(def.selfTest && Array.isArray(def.selfTest.flag) && def.selfTest.flag.length > 0, `${def.id} has a flag fixture`);
    assert.ok(Array.isArray(def.selfTest.clean), `${def.id} has a clean list`);
    if (def.selfTest.clean.length === 0) assert.ok(def.selfTest.requireDenylist, `${def.id}: only the missing-denylist rule has no clean fixture`);
    assert.ok(["error", "warning", undefined].includes(def.severity), def.id);
  }
});

test("one definition per rule id: entries that share an id are pattern variants with one message, hint and severity", () => {
  const byId = new Map();
  for (const { def } of defs) byId.set(def.id, [...(byId.get(def.id) ?? []), def]);
  for (const [id, list] of byId) {
    assert.equal(new Set(list.map((d) => `${d.message}|${d.hint}|${d.severity}`)).size, 1, id);
    if (list.length > 1) assert.ok(list.every((d) => d.regex || d.nameRegex), `${id}: only pattern variants may repeat an id`);
  }
  const secretDefault = defs.filter(({ def }) => def.id === "failopen.secret-default");
  assert.equal(secretDefault.length, 1);
  assert.deepEqual(secretDefault[0].def.selfTest.also.map((g) => g.file), ["src/x.py", "deploy/compose.yml", "start.sh", "Dockerfile"], "other file kinds are fixture groups of the one rule");
});

test("a rule whose fixture it cannot find is reported: runFixture finds nothing for unrelated text", () => {
  for (const { builtin, def } of defs.filter(({ def }) => def.regex && !def.selfTest.external)) {
    assert.equal(runFixture(builtin, def, "// nothing to see here\n", def.selfTest.file ?? "src/fixture.ts").length, 0, def.id);
  }
});

test("every pattern file is valid JSON and every regex compiles", () => {
  const names = readdirSync(join(UNIT, "patterns")).filter((n) => n.endsWith(".json"));
  assert.ok(names.length >= 8);
  const walk = (value, where) => {
    if (typeof value === "string" && /regex|nameRegex|nameExcept/i.test(where)) assert.doesNotThrow(() => new RegExp(value.replaceAll("{TLDS}", "com"), "i"), where);
    else if (Array.isArray(value)) value.forEach((v, i) => walk(v, `${where}[${i}]`));
    else if (value && typeof value === "object") for (const [k, v] of Object.entries(value)) walk(v, `${where}.${k}`);
  };
  for (const n of names) walk(pattern(n.replace(/\.json$/, "")), n);
});

test("fixtures are stored as segment lists so no committed pattern file holds a whole secret-shaped value", () => {
  for (const { def } of defs) for (const g of [def.selfTest, ...(def.selfTest.also ?? [])]) for (const f of [...g.flag, ...g.clean]) assert.ok(Array.isArray(f) || typeof f === "string", def.id);
  assert.ok(defs.some(({ def }) => def.selfTest.flag.some((f) => Array.isArray(f) && f.length > 1)));
  assert.equal(seg(["a", "b"]), "ab");
});

test("the ambiguity list stores digests only, never a name", () => {
  const a = pattern("ambiguous");
  for (const key of ["proseWords", "fieldLike"]) assert.ok(a[key].every((h) => /^[0-9a-f]{64}$/.test(h)), key);
});
