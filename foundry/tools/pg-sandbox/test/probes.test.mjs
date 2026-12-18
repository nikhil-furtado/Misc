// Mutation probes: for each lesson of lessons.json, apply its probe to a scratch copy of this tool and require the cited
// test to fail; the same test must pass on the unmodified copy. Probes of real-cluster tests need Postgres.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, relative } from "node:path";
import test from "node:test";
import { FOUNDRY_ROOT, TOOL_DIR, cleanEnv, needsPg } from "./helpers.mjs";

/** @typedef {{ id: string, class: string, severity: string, rule: string, test: string, probe?: { file: string, find: string, replace: string } }} Lesson */
/** @type {Lesson[]} */
const lessons = JSON.parse(readFileSync(join(TOOL_DIR, "lessons.json"), "utf8")).lessons;
const PURE = new Set(["test/env.test.mjs", "test/missing.test.mjs", "test/guard.test.mjs"]);

function scratch() {
  const root = mkdtempSync(join(tmpdir(), "foundry-pg-sandbox-probe-"));
  const skip = (/** @type {string} */ src) => !/(^|\/)node_modules(\/|$)/.test(relative(TOOL_DIR, src));
  cpSync(TOOL_DIR, join(root, "tools", "pg-sandbox"), { recursive: true, filter: skip });
  return root;
}

/** @param {string} root @param {Lesson} lesson */
function runCited(root, lesson) {
  const [file = ""] = lesson.test.split("::");
  const env = cleanEnv();
  for (const key of Object.keys(env)) if (key.startsWith("NODE_TEST")) delete env[key];
  const target = join(root, "tools", "pg-sandbox", file);
  const out = spawnSync(process.execPath, ["--test", `--test-name-pattern=\\[${lesson.id}\\]`, target], { cwd: root, env, encoding: "utf8", timeout: 280000 });
  const text = `${out.stdout}${out.stderr}`;
  const counts = Object.fromEntries([...text.matchAll(/^# (pass|fail|skipped) (\d+)/gm)].map((m) => [m[1], Number(m[2])]));
  return { status: out.status, pass: counts.pass ?? 0, fail: counts.fail ?? 0, skipped: counts.skipped ?? 0 };
}

test("lessons.json is well formed: ids in order, cited titles that exist, a probe whose find occurs once", () => {
  const schemaFile = join(FOUNDRY_ROOT, "tools", "schema", "module.schema.json");
  const shape = existsSync(schemaFile) ? JSON.parse(readFileSync(schemaFile, "utf8")).properties.lessons.items.oneOf[0].properties : null;
  assert.deepEqual(lessons.map((l) => l.id), lessons.map((_, i) => `INV-pg-sandbox-${i + 1}`));
  for (const lesson of lessons) {
    assert.deepEqual(Object.keys(lesson).sort(), ["class", "id", "probe", "rule", "severity", "test"], lesson.id);
    assert.equal(lesson.class, "defect");
    assert.ok(["security", "correctness", "ux"].includes(lesson.severity));
    if (shape) assert.match(lesson.test, new RegExp(shape.test.pattern), lesson.id);
    const [file = "", title = ""] = lesson.test.split("::");
    assert.ok(/^\[INV-pg-sandbox-\d+\] /.test(title) && title.includes(`[${lesson.id}]`), `${lesson.id}: the cited title cites it`);
    assert.ok(readFileSync(join(TOOL_DIR, file), "utf8").includes(title), `${lesson.id}: the cited title is in ${file}`);
    const probe = lesson.probe;
    assert.ok(probe, `${lesson.id} has a probe`);
    const text = readFileSync(join(TOOL_DIR, probe.file), "utf8");
    assert.equal(text.split(probe.find).length - 1, 1, `${lesson.id}: find occurs exactly once in ${probe.file}`);
  }
});

for (const lesson of lessons) {
  const [file = ""] = lesson.test.split("::");
  const options = PURE.has(file) ? { timeout: 600000 } : { timeout: 600000, ...needsPg() };
  test(`the probe of ${lesson.id} breaks its test, and the unmodified test passes`, options, () => {
    const probe = /** @type {NonNullable<Lesson["probe"]>} */ (lesson.probe);
    const root = scratch();
    try {
      const base = runCited(root, lesson);
      assert.ok(base.status === 0 && base.pass >= 1 && base.fail === 0 && base.skipped === 0, `the cited test passes first: ${JSON.stringify(base)}`);
      const target = join(root, "tools", "pg-sandbox", probe.file);
      writeFileSync(target, readFileSync(target, "utf8").replace(probe.find, () => probe.replace));
      const mutated = runCited(root, lesson);
      assert.notEqual(mutated.status, 0, "the cited test still passes with the guard removed");
      assert.ok(mutated.fail >= 1, JSON.stringify(mutated));
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
}
