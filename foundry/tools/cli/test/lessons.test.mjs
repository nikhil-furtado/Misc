// lessons.json is the manifest-shaped list of this unit's lessons: each defect names an existing test by exact title,
// each security lesson carries a probe, each design lesson is mapped to AGENT.md.
import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { CLI_DIR } from "./helpers.mjs";
import { validateDocument } from "../src/contract.mjs";

const doc = JSON.parse(readFileSync(join(CLI_DIR, "lessons.json"), "utf8"));
const lessons = doc.lessons;
const testFiles = readdirSync(join(CLI_DIR, "test")).filter((f) => f.endsWith(".test.mjs"));

test("lessons.json holds valid manifest lessons with ids 1..n in order", () => {
  const manifest = JSON.parse(readFileSync(join(CLI_DIR, "test", "fixtures", "home", "modules", "core-errors", "module.json"), "utf8"));
  const check = validateDocument("module", { ...manifest, lessons });
  assert.equal(check.valid, true, JSON.stringify(check.errors?.slice(0, 2)));
  lessons.forEach((l, i) => assert.equal(l.id, `INV-foundry-cli-core-${i + 1}`));
});

test("every defect lesson names a test that exists with exactly that title", () => {
  for (const lesson of lessons.filter((l) => l.class === "defect")) {
    const [file, title] = lesson.test.split("::");
    assert.ok(testFiles.includes(file.replace(/^test\//, "")), `${lesson.id}: ${file} exists`);
    assert.ok(readFileSync(join(CLI_DIR, file), "utf8").includes(`test(${JSON.stringify(title)},`), `${lesson.id}: title not found in ${file}`);
    assert.ok(title.startsWith(`[${lesson.id}] `));
  }
});

test("an invariant id appears in at most one test title, and every id in a title has a lesson", () => {
  const used = testFiles.flatMap((f) => [...readFileSync(join(CLI_DIR, "test", f), "utf8").matchAll(/^test\("\[(INV-[a-z0-9-]+-\d+)\]/gm)].map((m) => m[1]));
  assert.equal(new Set(used).size, used.length, "an invariant id appears in two titles");
  const known = new Set(lessons.map((l) => l.id));
  for (const id of used) assert.ok(known.has(id), `${id} has no lesson`);
  for (const l of lessons.filter((x) => x.class === "defect")) assert.ok(used.includes(l.id), `${l.id} has no test`);
});

test("every security lesson has a probe whose find text occurs exactly once; others have none", () => {
  const security = lessons.filter((l) => l.severity === "security");
  assert.ok(security.length >= 8);
  for (const l of security) {
    assert.ok(l.probe, `${l.id} has no probe`);
    assert.equal(readFileSync(join(CLI_DIR, l.probe.file), "utf8").split(l.probe.find).length - 1, 1, `${l.id}: find occurs other than once in ${l.probe.file}`);
    assert.notEqual(l.probe.find, l.probe.replace);
  }
  for (const l of lessons.filter((x) => x.severity !== "security")) assert.equal(l.probe, undefined, `${l.id} has a probe it does not need`);
});

test("every design lesson maps to a heading that AGENT.md has", () => {
  const agent = existsSync(join(CLI_DIR, "AGENT.md")) ? readFileSync(join(CLI_DIR, "AGENT.md"), "utf8") : "";
  for (const l of lessons.filter((x) => x.class === "design")) {
    const heading = l.mapped_to.split("#")[1];
    assert.ok(new RegExp(`^## ${heading}$`, "im").test(agent), `${l.id}: AGENT.md has no "## ${heading}"`);
  }
});
