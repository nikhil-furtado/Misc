// Mutation probes: for each lesson that carries one, apply its find and replace to a scratch copy of this unit and
// require the cited test to fail; the same test must pass on the unmodified copy. Also validates lessons.json.
import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { UNIT, readJson } from "./helpers.mjs";

const all = readJson(join(UNIT, "lessons.json")).lessons;
const probed = all.filter((l) => l.probe);
const GENERATED = new Set(["denylist.json", "denylist.extra.txt"]);

function scratch() {
  const root = mkdtempSync(join(tmpdir(), "guard-probe-"));
  const unit = join(root, "tools", "scanners");
  mkdirSync(unit, { recursive: true });
  cpSync(UNIT, unit, { recursive: true, filter: (src) => !GENERATED.has(src.split("/").pop()) });
  // The survey index (read-only) is linked in, so the copy builds its denylist in memory like a checkout does.
  const survey = join(UNIT, "..", "..", "docs", "portfolio");
  if (existsSync(survey)) { mkdirSync(join(root, "docs"), { recursive: true }); symlinkSync(survey, join(root, "docs", "portfolio")); }
  return { root, unit };
}

function runCited(unit, lesson) {
  const [file] = lesson.test.split("::");
  const env = { ...process.env };
  for (const key of Object.keys(env)) if (key.startsWith("NODE_TEST")) delete env[key];
  const r = spawnSync(process.execPath, ["--test", `--test-name-pattern=\\[${lesson.id}\\]`, join(unit, file)], { env, encoding: "utf8", timeout: 240_000 });
  const counts = Object.fromEntries([...r.stdout.matchAll(/^# (pass|fail) (\d+)/gm)].map((m) => [m[1], Number(m[2])]));
  return { status: r.status, pass: counts.pass ?? 0, fail: counts.fail ?? 0 };
}

test("lessons.json is in the manifest lessons shape, ids are 1..n, every cited test title exists exactly once", () => {
  assert.ok(all.length >= 21);
  all.forEach((l, i) => assert.equal(l.id, `INV-guard-scanners-${i + 1}`, "ids are contiguous"));
  for (const l of all) {
    assert.ok(["defect", "design"].includes(l.class) && l.rule && !/\s{2,}/.test(l.rule), l.id);
    if (l.class === "design") { assert.ok(l.mapped_to && !l.test && !l.probe && l.severity !== "security", l.id); continue; }
    assert.ok(["security", "correctness", "ux"].includes(l.severity), l.id);
    const [file, title] = l.test.split("::");
    assert.ok(title.startsWith(`[${l.id}] `), `${l.id} title cites its id`);
    const source = readFileSync(join(UNIT, file), "utf8");
    assert.equal(source.split(`"${title}"`).length - 1, 1, `${l.id}: the test "${title}" exists once in ${file}`);
    if (l.severity === "security") assert.ok(l.probe, `${l.id} is security severity and needs a probe`);
    if (l.probe) assert.equal(readFileSync(join(UNIT, l.probe.file), "utf8").split(l.probe.find).length - 1, 1, `${l.id}: find occurs exactly once`);
  }
  const titled = new Set();
  for (const name of ["output", "failopen", "copyset", "secrets", "pii", "brand", "build-denylist", "content-guard", "selfscan"]) {
    for (const m of readFileSync(join(UNIT, "test", `${name}.test.mjs`), "utf8").matchAll(/test\("\[(INV-guard-scanners-\d+)\]/g)) { assert.ok(!titled.has(m[1]), `${m[1]} is used once`); titled.add(m[1]); }
  }
  for (const l of all.filter((x) => x.class === "defect")) assert.ok(titled.has(l.id), `${l.id} has a test`);
});

test("a design lesson maps to a heading that exists in AGENT.md", () => {
  const headings = readFileSync(join(UNIT, "AGENT.md"), "utf8").split("\n").filter((l) => /^#{1,3} /.test(l)).map((l) => l.replace(/^#+ /, "").toLowerCase());
  for (const l of all.filter((x) => x.class === "design")) assert.ok(headings.includes(l.mapped_to.split("#")[1]), `${l.id} -> ${l.mapped_to}`);
});

for (const lesson of probed) {
  test(`probe of ${lesson.id} breaks its test and the unmodified test passes`, () => {
    const { root, unit } = scratch();
    try {
      const base = runCited(unit, lesson);
      assert.deepEqual([base.status, base.pass, base.fail], [0, 1, 0], "the cited test passes before the probe");
      const target = join(unit, lesson.probe.file);
      const before = readFileSync(target, "utf8");
      assert.equal(before.split(lesson.probe.find).length - 1, 1, "find occurs exactly once");
      writeFileSync(target, before.replace(lesson.probe.find, () => lesson.probe.replace));
      const mutated = runCited(unit, lesson);
      assert.notEqual(mutated.status, 0, "the cited test still passes with the guard removed");
      assert.ok(mutated.fail >= 1, `expected a failing test, got ${JSON.stringify(mutated)}`);
    } finally { rmSync(root, { recursive: true, force: true }); }
  });
}

test("every security lesson carries a probe", () => {
  assert.equal(probed.filter((l) => l.severity === "security").length, all.filter((l) => l.severity === "security").length);
  assert.ok(probed.length >= 19);
});
