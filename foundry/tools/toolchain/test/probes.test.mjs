// Mutation probes: for each probe of lessons.json (and the root-file probes below), apply find and replace to a
// scratch copy of the tree and require the cited test to fail; the same test must pass on the unmodified copy.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { chmodSync, copyFileSync, cpSync, existsSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, relative } from "node:path";
import test from "node:test";
import { FOUNDRY_ROOT, TOOLCHAIN, read, readJson } from "./helpers.mjs";

const all = readJson(join(TOOLCHAIN, "lessons.json")).lessons;
const lessons = all.filter((l) => l.class === "defect");
const ROOT_FILES = ["package.json", "package-lock.json", "tsconfig.base.json", "vitest.config.ts", "eslint.config.mjs", "pyproject.toml", "conftest.py", ".gitignore", ".nvmrc", ".editorconfig", "pins.json"];

// INV-16 and INV-17 are about files outside tools/toolchain, which a lessons.json probe path (relative to the module) cannot name.
const ROOT_PROBES = {
  "INV-toolchain-root-16": [
    { file: "tsconfig.base.json", find: '"noUncheckedIndexedAccess": true', replace: '"noUncheckedIndexedAccess": false' },
    { file: "tsconfig.base.json", find: '"exactOptionalPropertyTypes": true', replace: '"exactOptionalPropertyTypes": false' },
  ],
  "INV-toolchain-root-17": [{ file: ".gitignore", find: "/catalog/", replace: "catalog/" }],
};

/** Every probe of a lesson: the root-file probes above, or the one probe of lessons.json. */
function probesOf(lesson) {
  const root = ROOT_PROBES[lesson.id];
  if (root) return root.map((probe) => ({ ...probe, base: "" }));
  return lesson.probe ? [{ ...lesson.probe, base: "tools/toolchain" }] : [];
}

function scratchRoot() {
  const root = mkdtempSync(join(tmpdir(), "foundry-probe-"));
  for (const name of ROOT_FILES) copyFileSync(join(FOUNDRY_ROOT, name), join(root, name));
  const skip = (src) => !/(^|\/)(__pycache__|\.pytest_cache|\.next|node_modules|\.ruff_cache)(\/|$)|\.tsbuildinfo$/.test(relative(TOOLCHAIN, src));
  cpSync(TOOLCHAIN, join(root, "tools", "toolchain"), { recursive: true, filter: skip });
  symlinkSync(join(FOUNDRY_ROOT, "node_modules"), join(root, "node_modules"));
  chmodSync(join(root, "tools", "toolchain", "run-heavy"), 0o755);
  return root;
}

function runCited(root, lesson) {
  const [file] = lesson.test.split("::");
  const env = { ...process.env };
  for (const key of Object.keys(env)) if (key.startsWith("NODE_TEST") || key.startsWith("FOUNDRY_HEAVY_")) delete env[key];
  const target = join(root, "tools", "toolchain", file);
  const [command, args] = file.endsWith(".py")
    ? ["python3", ["-m", "pytest", target, "-q", "-p", "no:cacheprovider", "-k", `${lesson.id}]`]]
    : [process.execPath, ["--test", `--test-name-pattern=\\[${lesson.id}\\]`, target]];
  const result = spawnSync(command, args, { cwd: root, env, encoding: "utf8", timeout: 280000, maxBuffer: 64 << 20 });
  const out = `${result.stdout}${result.stderr}`;
  if (file.endsWith(".py")) {
    const count = (word) => Number(new RegExp(`(\\d+) ${word}`).exec(out)?.[1] ?? 0);
    return { status: result.status, pass: count("passed"), fail: count("failed") + count("error") };
  }
  const counts = Object.fromEntries([...out.matchAll(/^# (pass|fail) (\d+)/gm)].map((m) => [m[1], Number(m[2])]));
  return { status: result.status, pass: counts.pass ?? 0, fail: counts.fail ?? 0 };
}

test("lessons.json is well formed: ids in order, titles that exist, a probe for every security lesson, finds that occur once", () => {
  const schemaFile = join(FOUNDRY_ROOT, "tools", "schema", "module.schema.json");
  const patterns = existsSync(schemaFile) ? readJson(schemaFile).properties.lessons.items.oneOf[0].properties : undefined;
  assert.deepEqual(all.map((l) => l.id), Array.from({ length: all.length }, (_, i) => `INV-toolchain-root-${i + 1}`), "ids run 1..n without a gap");
  const agent = read(join(TOOLCHAIN, "AGENT.md"));
  for (const design of all.filter((l) => l.class === "design")) {
    assert.deepEqual(Object.keys(design).sort(), ["class", "id", "mapped_to", "rule", "severity"]);
    const [file, anchor] = design.mapped_to.split("#");
    assert.equal(file, "AGENT.md");
    assert.match(agent, new RegExp(`^## ${anchor}$`, "im"), `${design.id}: ${design.mapped_to} is a heading of AGENT.md`);
  }
  for (const lesson of lessons) {
    assert.deepEqual(Object.keys(lesson).filter((k) => !["id", "class", "severity", "rule", "test", "probe"].includes(k)), [], lesson.id);
    assert.equal(lesson.class, "defect");
    assert.ok(["security", "correctness", "ux"].includes(lesson.severity), lesson.id);
    if (patterns) assert.match(lesson.test, new RegExp(patterns.test.pattern), `${lesson.id}: the test reference has the shape the manifest schema asks for`);
    const [file, title] = lesson.test.split("::");
    assert.ok(title.startsWith(`[${lesson.id}] `), `${lesson.id}: the title starts with the id`);
    const source = read(join(TOOLCHAIN, file));
    const fragment = title.slice(title.indexOf("] ") + 2);
    assert.ok(source.includes(file.endsWith(".py") ? `inv(${lesson.id.split("-").pop()}, "${fragment}")` : title), `${lesson.id}: the cited title is in ${file}`);
    const probes = probesOf(lesson);
    if (lesson.severity === "security") assert.ok(probes.length > 0, `${lesson.id}: a security lesson carries a probe`);
    for (const probe of probes) {
      const text = read(join(FOUNDRY_ROOT, probe.base, probe.file));
      assert.equal(text.split(probe.find).length - 1, 1, `${lesson.id}: ${probe.find} occurs exactly once in ${probe.file}`);
      assert.notEqual(probe.find, probe.replace);
    }
  }
});

for (const lesson of lessons) {
  for (const [index, probe] of probesOf(lesson).entries()) {
    test(`probe ${index + 1} of ${lesson.id} breaks its test, and the unmodified test passes`, { timeout: 600000 }, () => {
      const root = scratchRoot();
      try {
        const base = runCited(root, lesson);
        assert.equal(base.status, 0, `the cited test passes before the probe: ${JSON.stringify(base)}`);
        assert.ok(base.pass >= 1 && base.fail === 0, JSON.stringify(base));
        const target = join(root, probe.base, probe.file);
        const before = readFileSync(target, "utf8");
        assert.equal(before.split(probe.find).length - 1, 1, "find occurs exactly once");
        writeFileSync(target, before.replace(probe.find, () => probe.replace));
        const mutated = runCited(root, lesson);
        assert.notEqual(mutated.status, 0, "the cited test still passes with the guard removed");
        assert.ok(mutated.fail >= 1, `expected a failing test, got ${JSON.stringify(mutated)}`);
      } finally {
        rmSync(root, { recursive: true, force: true });
      }
    });
  }
}

test("this unit probes every invariant, not only the security ones", () => {
  assert.ok(lessons.some((l) => l.severity === "security"));
  assert.deepEqual(lessons.filter((l) => probesOf(l).length === 0).map((l) => l.id), []);
});
