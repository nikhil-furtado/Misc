// Mutation probes: for each lesson with a probe, apply its find and replace to a scratch copy of the unit and require
// the cited test to fail; the same test must pass on the unmodified copy first.
import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { LC_DIR, FOUNDRY } from "./helpers.mjs";

const lessons = JSON.parse(readFileSync(join(LC_DIR, "lessons.json"), "utf8")).lessons.filter((l) => l.probe);

function scratchRoot() {
  const root = mkdtempSync(join(tmpdir(), "foundry-lc-probe-"));
  mkdirSync(join(root, "tools"));
  cpSync(LC_DIR, join(root, "tools", "lifecycle"), { recursive: true });
  for (const dir of ["apply", "cli", "schema", "scanners"]) symlinkSync(join(FOUNDRY, "tools", dir), join(root, "tools", dir));
  symlinkSync(join(FOUNDRY, "bin"), join(root, "bin"));
  return root;
}

function runCited(root, lesson) {
  const [file] = lesson.test.split("::");
  const env = { PATH: process.env.PATH, HOME: process.env.HOME };
  const r = spawnSync(process.execPath, ["--test", `--test-name-pattern=\\[${lesson.id}\\]`, join(root, "tools", "lifecycle", file)], { env, encoding: "utf8", timeout: 240000 });
  const counts = Object.fromEntries([...r.stdout.matchAll(/^# (pass|fail) (\d+)/gm)].map((m) => [m[1], Number(m[2])]));
  return { status: r.status, pass: counts.pass ?? 0, fail: counts.fail ?? 0 };
}

for (const lesson of lessons) {
  test(`probe of ${lesson.id} breaks its test and the unmodified test passes`, () => {
    const root = scratchRoot();
    try {
      const base = runCited(root, lesson);
      assert.equal(base.status, 0, `the cited test passes before the probe: ${JSON.stringify(base)}`);
      assert.ok(base.pass >= 1 && base.fail === 0);
      const target = join(root, "tools", "lifecycle", lesson.probe.file);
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

test("there is a probe for every security lesson", () => {
  const all = JSON.parse(readFileSync(join(LC_DIR, "lessons.json"), "utf8")).lessons;
  for (const l of all.filter((x) => x.severity === "security")) assert.ok(l.probe, l.id);
});
