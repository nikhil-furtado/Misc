// lessons.json is valid in the manifest lessons shape, every cited test exists with that exact title, every security
// lesson has a probe whose find text occurs exactly once, and every invariant id cited by a test is declared.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { validateDocument } from "../../cli/src/contract.mjs";
import { APPLY_DIR } from "./helpers.mjs";

const { lessons } = JSON.parse(readFileSync(join(APPLY_DIR, "lessons.json"), "utf8"));
const testFiles = readdirSync(join(APPLY_DIR, "test")).filter((f) => f.endsWith(".test.mjs"));
const titles = new Map(testFiles.map((f) => [f, [...readFileSync(join(APPLY_DIR, "test", f), "utf8").matchAll(/^test\("((?:[^"\\]|\\.)*)"/gm)].map((m) => m[1])]));

test("lessons.json validates as the lessons of a module manifest", () => {
  const manifest = { id: "foundry-cli-apply", title: "Foundry CLI apply", summary: "s", version: "0.1.0", api: 1, layer: "tooling", kind: "tool", track: "node", tier: "A", cut: "core", install: "managed", status: "draft", requires: [], exports: { ".": "src/index.mjs" }, size_budget: { src_lines: 2500 }, lessons, discover: { capabilities: [], keywords: ["apply"], when_to_use: "x", not_for: [] } };
  const { valid, errors } = validateDocument("module", manifest);
  assert.ok(valid, JSON.stringify(errors.slice(0, 3)));
  assert.deepEqual(lessons.map((l) => l.id), lessons.map((_, i) => `INV-foundry-cli-apply-${i + 1}`));
});

test("every defect lesson names an existing test by its exact title, and every security lesson has a probe that applies once", () => {
  for (const lesson of lessons.filter((l) => l.class === "defect")) {
    const [file, title] = lesson.test.split("::");
    assert.ok(titles.get(file.replace(/^test\//, ""))?.includes(title), `${lesson.id}: no test titled ${title} in ${file}`);
    assert.ok(title.startsWith(`[${lesson.id}] `));
    if (lesson.severity === "security") assert.ok(lesson.probe, `${lesson.id} has no probe`);
    if (lesson.probe) {
      const text = readFileSync(join(APPLY_DIR, lesson.probe.file), "utf8");
      assert.equal(text.split(lesson.probe.find).length - 1, 1, `${lesson.id}: probe text occurs once`);
    }
  }
});

test("every invariant id cited in a test title is declared", () => {
  const ids = new Set(lessons.map((l) => l.id));
  for (const list of titles.values()) for (const t of list) for (const m of t.matchAll(/\[(INV-[a-z0-9-]+-\d+)\]/g)) assert.ok(ids.has(m[1]), m[1]);
});
