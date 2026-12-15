// Mutation probes: for each security lesson, apply its find and replace to a scratch copy of this directory and
// require the cited test to fail; the same test must pass on the unmodified copy.
import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { cpSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { FOUNDRY_ROOT, SCHEMA_DIR, readJson } from "./helpers.mjs";

const lessons = readJson(join(SCHEMA_DIR, "lessons.json")).lessons.filter((l) => l.probe);

function scratchRoot() {
  const root = mkdtempSync(join(tmpdir(), "foundry-probe-"));
  cpSync(SCHEMA_DIR, join(root, "tools", "schema"), { recursive: true });
  for (const name of ["pins.json", "BUILD-PLAN.json", "FRAMEWORK-SPEC.md", "CLAUDE.md", "docs"]) symlinkSync(join(FOUNDRY_ROOT, name), join(root, name));
  return root;
}

function runCited(root, lesson) {
  const [file] = lesson.test.split("::");
  const env = { ...process.env };
  for (const key of Object.keys(env)) if (key.startsWith("NODE_TEST")) delete env[key];
  const pattern = `\\[${lesson.id}\\]`;
  const r = spawnSync(process.execPath, ["--test", `--test-name-pattern=${pattern}`, join(root, "tools", "schema", file)], { env, encoding: "utf8", timeout: 120000 });
  const counts = Object.fromEntries([...r.stdout.matchAll(/^# (pass|fail) (\d+)/gm)].map((m) => [m[1], Number(m[2])]));
  return { status: r.status, pass: counts.pass ?? 0, fail: counts.fail ?? 0 };
}

for (const lesson of lessons) {
  test(`probe of ${lesson.id} breaks its test and the unmodified test passes`, () => {
    const root = scratchRoot();
    try {
      const base = runCited(root, lesson);
      assert.deepEqual([base.status, base.pass, base.fail], [0, 1, 0], "the cited test passes before the probe");
      const target = join(root, "tools", "schema", lesson.probe.file);
      const before = readFileSync(target, "utf8");
      assert.equal(before.split(lesson.probe.find).length - 1, 1, "find occurs exactly once");
      writeFileSync(target, before.replace(lesson.probe.find, () => lesson.probe.replace));
      const mutated = runCited(root, lesson);
      assert.notEqual(mutated.status, 0, "the cited test still passes with the guard removed");
      assert.ok(mutated.fail >= 1, `expected a failing test, got ${JSON.stringify(mutated)}`);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
}

test("there is one probe per security lesson", () => {
  assert.equal(lessons.length, readJson(join(SCHEMA_DIR, "lessons.json")).lessons.filter((l) => l.severity === "security").length);
});
