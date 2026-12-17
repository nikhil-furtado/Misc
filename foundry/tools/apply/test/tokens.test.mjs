import test from "node:test";
import assert from "node:assert/strict";
import { rmSync } from "node:fs";
import { join } from "node:path";
import { cli, foundry, newApp, scratch, write } from "./helpers.mjs";

test("tokens build passes validated flags to design-tokens-build as an argv array, in any directory", async () => {
  const s = scratch();
  const r = await foundry(s, ["tokens", "build", "--theme", "calm-blue", "--target", "css", "--out", "out dir"]);
  assert.equal(r.code, 0, r.out);
  assert.equal(r.stdout, `tokens ["build","--theme","calm-blue","--target","css","--out","out dir"] in ${s.root}\n`);
  assert.match(r.stderr, /\[tokens\] fixture/);
  const failing = await foundry(s, ["tokens", "build", "--target", "dart"]);
  assert.equal(failing.code, 1, "the module's exit code is passed through");
});

test("[INV-foundry-cli-apply-20] tokens refuses hostile values before starting the module", async () => {
  const s = scratch();
  for (const args of [["--theme", "--out=/elsewhere"], ["--theme", "Calm Blue"], ["--target", "sass"], ["--out", "-rf"], ["--out", "a\u0007b"]]) {
    const r = await foundry(s, ["tokens", "build", ...args]);
    assert.equal(r.code, 2, `${args.join(" ")}: ${r.out}`);
    assert.equal(r.stdout, "");
  }
  assert.equal((await foundry(s, ["tokens", "lint"])).code, 2);
});

test("an app's installed copy of design-tokens-build wins over the checkout's", async () => {
  const s = await newApp();
  assert.equal((await foundry(s, ["add", "design-tokens-build"], { cwd: s.app })).code, 0);
  write(s.app, "src/foundry/design-tokens-build/bin/tokens.mjs", 'process.stdout.write("app copy\\n");\n');
  const r = cli(s, ["tokens", "build"], { cwd: s.app });
  assert.equal(r.code, 0, r.out);
  assert.equal(r.stdout, "app copy\n");
});

test("tokens without design-tokens-build anywhere is an environment error (exit 4)", async () => {
  const s = scratch();
  rmSync(join(s.home, "modules", "design-tokens-build"), { recursive: true });
  const r = await foundry(s, ["tokens", "build"]);
  assert.equal(r.code, 4);
  assert.match(r.stderr, /FND-E090 Environment problem: design-tokens-build \(bin\/tokens\.mjs\) is not installed/);
});
