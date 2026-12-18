// Mutation probes: for each security lesson, apply its find and replace to a scratch copy of the unit and require the
// cited test to fail; the same test must pass on the unmodified copy.
import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { CLI_DIR, FOUNDRY } from "./helpers.mjs";

const lessons = JSON.parse(readFileSync(join(CLI_DIR, "lessons.json"), "utf8")).lessons.filter((l) => l.probe);

function scratchRoot() {
  const root = mkdtempSync(join(tmpdir(), "foundry-cli-core-probe-"));
  cpSync(CLI_DIR, join(root, "tools", "cli"), { recursive: true, filter: (src) => !src.includes("node_modules") });
  mkdirSync(join(root, "bin"));
  cpSync(join(FOUNDRY, "bin", "foundry.mjs"), join(root, "bin", "foundry.mjs"));
  for (const name of ["BUILD-PLAN.json", "FRAMEWORK-SPEC.md", "CLAUDE.md", "docs", "pins.json"]) symlinkSync(join(FOUNDRY, name), join(root, name));
  symlinkSync(join(FOUNDRY, "tools", "schema"), join(root, "tools", "schema"));
  return root;
}

function runCited(root, lesson) {
  const [file] = lesson.test.split("::");
  const env = { ...process.env };
  for (const key of Object.keys(env)) if (key.startsWith("NODE_TEST") || key === "FOUNDRY_HOME" || key === "FOUNDRY_TEST_SHUFFLE") delete env[key];
  const r = spawnSync(process.execPath, ["--test", `--test-name-pattern=\\[${lesson.id}\\]`, join(root, "tools", "cli", file)], { env, encoding: "utf8", timeout: 240000 });
  const counts = Object.fromEntries([...r.stdout.matchAll(/^# (pass|fail) (\d+)/gm)].map((m) => [m[1], Number(m[2])]));
  return { status: r.status, pass: counts.pass ?? 0, fail: counts.fail ?? 0 };
}

for (const lesson of lessons) {
  test(`probe of ${lesson.id} breaks its test and the unmodified test passes`, () => {
    const root = scratchRoot();
    try {
      const base = runCited(root, lesson);
      assert.deepEqual([base.status, base.pass, base.fail], [0, 1, 0], "the cited test passes before the probe");
      const target = join(root, "tools", "cli", lesson.probe.file);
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
  const all = JSON.parse(readFileSync(join(CLI_DIR, "lessons.json"), "utf8")).lessons;
  assert.equal(lessons.length, all.filter((l) => l.severity === "security").length);
});
