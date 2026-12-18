// Size budget, file size, dependency-free imports and the command contract tools/cli dispatches to.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { COMMANDS } from "../../cli/src/commands.mjs";
import { APPLY_DIR } from "./helpers.mjs";

const src = readdirSync(join(APPLY_DIR, "src")).filter((f) => f.endsWith(".mjs"));

test("source stays within the 2,500-line budget and every file under 400 lines", () => {
  let total = 0;
  for (const f of src) {
    const lines = readFileSync(join(APPLY_DIR, "src", f), "utf8").split("\n").length - 1;
    assert.ok(lines < 400, `${f} has ${lines} lines`);
    total += lines;
  }
  assert.ok(total <= 2500, `${total} source lines`);
});

test("every import is a node: built-in, a sibling file or tools/cli; no package is needed", () => {
  for (const f of src) {
    for (const m of readFileSync(join(APPLY_DIR, "src", f), "utf8").matchAll(/^import .* from "([^"]+)";$/gm)) {
      assert.ok(/^node:/.test(m[1]) || /^\.\/[a-z-]+\.mjs$/.test(m[1]) || /^\.\.\/\.\.\/cli\/src\/[a-z-]+\.mjs$/.test(m[1]), `${f} imports ${m[1]}`);
    }
  }
});

test("each apply command tools/cli dispatches exists and exports run and a spec named after it", async () => {
  const ours = COMMANDS.filter((c) => c.unit === "foundry-cli-apply");
  assert.deepEqual(ours.map((c) => c.name), ["new", "add", "remove", "wire", "env", "tokens"]);
  for (const c of ours) {
    const mod = await import(pathToFileURL(join(APPLY_DIR, c.path.replace("tools/apply/", ""))).href);
    assert.equal(typeof mod.run, "function", c.name);
    assert.equal(mod.spec.name, c.name);
    assert.ok(mod.spec.usage.startsWith(c.name));
  }
});

test("the public entry exports the documented names", async () => {
  const mod = await import(pathToFileURL(join(APPLY_DIR, "src", "index.mjs")).href);
  const agent = readFileSync(join(APPLY_DIR, "AGENT.md"), "utf8");
  for (const name of Object.keys(mod)) assert.ok(agent.includes(name), `AGENT.md names ${name}`);
  assert.ok(Object.keys(mod).length <= 40);
});
