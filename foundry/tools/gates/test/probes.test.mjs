// Mutation probes of lessons.json: each security lesson's probe, applied to a scratch copy of this unit, must make
// its cited test fail (the static half is C04; the runtime half for modules is C25 in module-verify-runtime).
import { test } from "node:test";
import assert from "node:assert/strict";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { FOUNDRY, GATES } from "./helpers.mjs";

const lessons = JSON.parse(readFileSync(join(GATES, "lessons.json"), "utf8")).lessons;
const probed = lessons.filter((l) => l.probe);
const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** A scratch checkout: this unit copied, its neighbours and the CLI entry linked read-only. */
function scratch() {
  const root = mkdtempSync(join(tmpdir(), "mv-probe-"));
  mkdirSync(join(root, "tools"));
  cpSync(GATES, join(root, "tools", "gates"), { recursive: true, filter: (src) => !src.includes(`${join(GATES, ".verify")}`) });
  for (const dir of ["cli", "schema", "scanners"]) symlinkSync(join(FOUNDRY, "tools", dir), join(root, "tools", dir));
  symlinkSync(join(FOUNDRY, "bin"), join(root, "bin"));
  return { root, cleanup: () => rmSync(root, { recursive: true, force: true }) };
}

// A child of the test runner inherits NODE_TEST_CONTEXT and would report in the runner's private format; drop it.
const childEnv = Object.fromEntries(Object.entries(process.env).filter(([k]) => k !== "NODE_TEST_CONTEXT"));
const runCited = (root, lesson) => {
  const [file, title] = lesson.test.split("::");
  return spawnSync(process.execPath, ["--test", "--test-reporter=tap", `--test-name-pattern=^${escape(title)}$`, join(root, "tools", "gates", file)], { encoding: "utf8", timeout: 300_000, env: childEnv });
};

test("every security lesson carries a probe, and every probe's find text occurs exactly once", () => {
  for (const l of lessons.filter((x) => x.severity === "security")) assert.ok(l.probe, `${l.id} has no probe`);
  for (const l of probed) assert.equal(readFileSync(join(GATES, l.probe.file), "utf8").split(l.probe.find).length - 1, 1, l.id);
});

test("each cited test passes on the unmodified scratch copy, so a probe failure is the probe's doing", () => {
  const { root, cleanup } = scratch();
  try {
    for (const l of probed) {
      const r = runCited(root, l);
      assert.equal(r.status, 0, `${l.id}: ${r.stdout.slice(-800)}`);
      assert.match(r.stdout, /# pass [1-9]/, `${l.id}: the pattern matched no test`);
    }
  } finally { cleanup(); }
});

for (const l of probed) {
  test(`probe of ${l.id} makes its cited test fail`, () => {
    const { root, cleanup } = scratch();
    try {
      const target = join(root, "tools", "gates", l.probe.file);
      writeFileSync(target, readFileSync(target, "utf8").replace(l.probe.find, l.probe.replace));
      const r = runCited(root, l);
      assert.notEqual(r.status, 0, `${l.id}: the cited test still passes with the probe applied`);
      assert.match(r.stdout, /# fail [1-9]/);
    } finally { cleanup(); }
  });
}
