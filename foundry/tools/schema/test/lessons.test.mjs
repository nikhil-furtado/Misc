import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { SCHEMA_DIR, readJson } from "./helpers.mjs";
import { compile, loadSchema } from "../src/index.mjs";

const lessons = readJson(join(SCHEMA_DIR, "lessons.json")).lessons;
const testFiles = readdirSync(join(SCHEMA_DIR, "test")).filter((f) => f.endsWith(".test.mjs"));

test("lessons.json is a valid module manifest lessons array", () => {
  const module = loadSchema("module");
  const check = compile({ $defs: module.$defs, ...module.properties.lessons });
  const { valid, errors } = check(lessons);
  assert.equal(valid, true, JSON.stringify(errors.slice(0, 3)));
  assert.equal(new Set(lessons.map((l) => l.id)).size, lessons.length, "ids are unique");
  lessons.forEach((l, i) => assert.equal(l.id, `INV-foundry-schemas-${i + 1}`, "ids run 1..n in order"));
});

test("every lesson names a test that exists with exactly that title", () => {
  for (const lesson of lessons) {
    const [file, title] = lesson.test.split("::");
    assert.ok(testFiles.includes(file.replace(/^test\//, "")), `${lesson.id}: ${file} exists`);
    const body = readFileSync(join(SCHEMA_DIR, file), "utf8");
    assert.ok(body.includes(`test(${JSON.stringify(title)},`), `${lesson.id}: title not found in ${file}`);
    assert.ok(title.startsWith(`[${lesson.id}] `), `${lesson.id}: title starts with its invariant id`);
  }
});

test("every invariant id used in a test title has a lesson, and none is used twice", () => {
  const used = [];
  for (const f of testFiles) {
    for (const m of readFileSync(join(SCHEMA_DIR, "test", f), "utf8").matchAll(/test\("\[(INV-[a-z0-9-]+-\d+)\]/g)) used.push(m[1]);
  }
  assert.equal(new Set(used).size, used.length, "an invariant id appears in two titles");
  assert.deepEqual([...used].sort(), lessons.map((l) => l.id).sort());
});

test("every security lesson carries a probe whose find text occurs exactly once in its file", () => {
  const security = lessons.filter((l) => l.severity === "security");
  assert.ok(security.length >= 10, `security lessons: ${security.length}`);
  for (const l of security) {
    assert.ok(l.probe, `${l.id} has no probe`);
    const body = readFileSync(join(SCHEMA_DIR, l.probe.file), "utf8");
    assert.equal(body.split(l.probe.find).length - 1, 1, `${l.id}: probe find occurs other than once in ${l.probe.file}`);
    assert.notEqual(l.probe.find, l.probe.replace, `${l.id}: probe changes nothing`);
  }
  for (const l of lessons.filter((x) => x.severity !== "security")) assert.equal(l.probe, undefined, `${l.id} has a probe it does not need`);
});
