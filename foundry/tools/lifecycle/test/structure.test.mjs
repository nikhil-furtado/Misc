// Size budget, file size, imports limited to the plan closure (tools/apply, tools/cli), the command contract tools/cli
// dispatches to, and the lessons file the verifier reads.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { COMMANDS } from "../../cli/src/commands.mjs";
import { LC_DIR } from "./helpers.mjs";

const src = readdirSync(join(LC_DIR, "src")).filter((f) => f.endsWith(".mjs"));

test("source stays within the 2,500-line budget and every file under 400 lines", () => {
  let total = 0;
  for (const f of src) {
    const lines = readFileSync(join(LC_DIR, "src", f), "utf8").split("\n").length - 1;
    assert.ok(lines < 400, `${f} has ${lines} lines`);
    total += lines;
  }
  assert.ok(total <= 2500, `${total} source lines`);
});

test("every static import is a node: built-in, a sibling file, tools/apply or tools/cli; no package is needed", () => {
  for (const f of src) {
    for (const m of readFileSync(join(LC_DIR, "src", f), "utf8").matchAll(/^import .* from "([^"]+)";$/gm)) {
      assert.ok(/^node:/.test(m[1]) || /^\.\/[a-z-]+\.mjs$/.test(m[1]) || /^\.\.\/\.\.\/(cli|apply)\/src\/[a-z-]+\.mjs$/.test(m[1]), `${f} imports ${m[1]}`);
    }
  }
});

test("each lifecycle command tools/cli dispatches exists and exports run and a spec named after it", async () => {
  const ours = COMMANDS.filter((c) => c.unit === "foundry-cli-lifecycle");
  assert.deepEqual(ours.map((c) => c.name).sort(), ["accept", "backport", "detach", "diff", "doctor", "eject", "fleet", "install-skills", "outdated", "status", "upgrade"]);
  for (const c of ours) {
    const mod = await import(pathToFileURL(join(LC_DIR, c.path.replace("tools/lifecycle/", ""))).href);
    assert.equal(typeof mod.run, "function", c.name);
    assert.equal(mod.spec.name, c.name);
    assert.ok(mod.spec.usage.startsWith(c.name), c.name);
  }
});

test("lessons.json: every lesson cites an existing test by its id, and every security lesson has a probe", () => {
  const { lessons } = JSON.parse(readFileSync(join(LC_DIR, "lessons.json"), "utf8"));
  assert.ok(lessons.length >= 20);
  for (const l of lessons) {
    assert.match(l.id, /^INV-foundry-cli-lifecycle-\d+$/);
    const [file, title] = l.test.split("::");
    assert.ok(title.startsWith(`[${l.id}] `), l.id);
    assert.ok(readFileSync(join(LC_DIR, file), "utf8").includes(title), `${l.id} cites a test that exists`);
    if (l.severity === "security") assert.ok(l.probe, `${l.id} has a probe`);
  }
});
