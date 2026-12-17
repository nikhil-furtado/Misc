// backport turns the app's edits to a module into a patch that `git apply` accepts at the kit root; diff shows the
// upstream side; eject makes a managed module owned so upgrades merge it from then on.
import test from "node:test";
import assert from "node:assert/strict";
import { rmSync, symlinkSync } from "node:fs";
import { join } from "node:path";
import { HAS_GIT, exists, foundry, git, newApp, read, readJ, release, snapshot, write } from "./helpers.mjs";

const SRC = "src/foundry/ui-cards/src/index.ts";

test("[INV-foundry-cli-lifecycle-15] backport emits a patch git apply accepts against modules/<id>/ in the kit", { skip: !HAS_GIT && "git is not installed" }, async () => {
  const s = await newApp({ add: ["ui-cards"] });
  write(s.app, SRC, read(s.app, SRC).replace("cardGap = 16", "cardGap = 20"));
  write(s.app, "src/foundry/ui-cards/src/new-helper.ts", "export const helper = 1;\n");
  const r = await foundry(s, ["backport", "ui-cards"]);
  assert.equal(r.code, 0, r.out);
  const patch = read(s.app, ".foundry/backport/ui-cards-1.0.0.patch");
  assert.match(patch, /^diff --git a\/modules\/ui-cards\/src\/index\.ts b\/modules\/ui-cards\/src\/index\.ts$/m);
  assert.match(patch, /^\+\+\+ b\/modules\/ui-cards\/src\/new-helper\.ts$/m);
  assert.equal(patch.includes(s.app), false, "no absolute path in the patch");
  assert.equal(patch.includes("src/foundry/"), false, "paths are rewritten to the kit layout");
  assert.equal(git(["init", "-q", "."], s.home).status, 0);
  const check = git(["apply", "--check", join(s.app, ".foundry/backport/ui-cards-1.0.0.patch")], s.home);
  assert.equal(check.status, 0, check.stderr);
  assert.equal(git(["apply", join(s.app, ".foundry/backport/ui-cards-1.0.0.patch")], s.home).status, 0);
  assert.match(read(s.home, "modules/ui-cards/src/index.ts"), /cardGap = 20/);
  assert.equal(read(s.home, "modules/ui-cards/src/new-helper.ts"), "export const helper = 1;\n");
});

test("backport of a managed module diffs against the kit copy of the same version, hash-checked; another version is refused", async () => {
  const s = await newApp();
  write(s.app, "src/foundry/core-guard/src/index.ts", "// @foundry-managed\nexport const guard = (value: string): string => value.trim().toLowerCase();\n");
  const r = await foundry(s, ["backport", "core-guard", "--out", "fix.patch", "--json"]);
  assert.equal(r.code, 0, r.out);
  const doc = JSON.parse(r.stdout);
  assert.deepEqual(doc.files, ["src/index.ts"]);
  assert.match(read(s.app, "fix.patch"), /^\+export const guard = \(value: string\): string => value\.trim\(\)\.toLowerCase\(\);$/m);
  release(s, "core-guard", "1.1.0", { files: { "src/index.ts": "// @foundry-managed\nexport const guard = (v: string): string => v;\n" } });
  const old = await foundry(s, ["backport", "core-guard"]);
  assert.equal(old.code, 2, old.out);
  assert.match(old.stderr, /no pristine copy[^\n]*installed from 1\.0\.0/);
  const clean = await newApp();
  const none = await foundry(clean, ["backport", "core-guard"]);
  assert.equal(none.code, 0);
  assert.match(none.stdout, /nothing to backport/);
});

test("diff shows the upstream changes between the installed version and the kit, with the release notes", async () => {
  const s = await newApp({ add: ["ui-cards"] });
  write(s.app, SRC, read(s.app, SRC).replace("cardGap = 16", "cardGap = 99"));
  release(s, "ui-cards", "1.1.0", { entries: ["- [feat] wider cards"], files: { "src/index.ts": read(join(s.home, "modules/ui-cards"), "src/index.ts").replace("cardWidth = 320", "cardWidth = 360") } });
  const r = await foundry(s, ["diff", "ui-cards"]);
  assert.equal(r.code, 0, r.out);
  assert.match(r.stdout, /ui-cards 1\.0\.0 -> 1\.1\.0/);
  assert.match(r.stdout, /1\.1\.0: \[feat\] wider cards/);
  assert.match(r.stdout, /^-export const cardWidth = 320;$/m);
  assert.match(r.stdout, /^\+export const cardWidth = 360;$/m);
  assert.doesNotMatch(r.stdout, /cardGap = 99/, "the app's own edits are not part of the upstream diff");
});

test("[INV-foundry-cli-lifecycle-16] eject records the pristine copy as the base and makes the module owned; later upgrades merge it", { skip: !HAS_GIT && "git is not installed" }, async () => {
  const s = await newApp();
  const r = await foundry(s, ["eject", "core-guard"]);
  assert.equal(r.code, 0, r.out);
  const lock = readJ(s.app, "foundry.lock.json");
  assert.equal(lock.modules["core-guard"].install, "owned");
  assert.equal(read(s.app, ".foundry/base/core-guard/src/index.ts"), read(s.home, "modules/core-guard/src/index.ts"));
  assert.match(read(s.app, "CLAUDE.md"), /\| core-guard \| 1\.0\.0 \| owned \|/);
  write(s.app, "src/foundry/core-guard/src/index.ts", `${read(s.app, "src/foundry/core-guard/src/index.ts")}export const mine = 1;\n`);
  assert.equal((await foundry(s, ["doctor"])).code, 0, "an owned module's edits are not drift");
  release(s, "core-guard", "1.1.0", { files: { "src/index.ts": read(s.home, "modules/core-guard/src/index.ts").replace("// @foundry-managed\n", "// @foundry-managed\n// v1.1\n") } });
  const up = await foundry(s, ["upgrade", "core-guard"]);
  assert.equal(up.code, 0, up.out);
  assert.match(read(s.app, "src/foundry/core-guard/src/index.ts"), /\/\/ v1\.1\n[\s\S]*export const mine = 1;/);
});

test("eject of an edited managed module recovers the pristine copy from the kit when it ships the same version, else refuses", async () => {
  const s = await newApp();
  write(s.app, "src/foundry/core-guard/src/index.ts", "// mine\n");
  assert.equal((await foundry(s, ["eject", "core-guard"])).code, 0);
  assert.equal(read(s.app, ".foundry/base/core-guard/src/index.ts"), read(s.home, "modules/core-guard/src/index.ts"));
  const t = await newApp();
  write(t.app, "src/foundry/core-guard/src/index.ts", "// mine\n");
  release(t, "core-guard", "1.1.0");
  const before = snapshot(t.app);
  const r = await foundry(t, ["eject", "core-guard"]);
  assert.equal(r.code, 3, r.out);
  assert.match(r.stderr, /FND-E021/);
  assert.deepEqual(snapshot(t.app), before);
  assert.equal(exists(t.app, ".foundry/base/core-guard"), false);
});

test("backport refuses --out outside the app with a usage error, and reads nothing through a directory link out of the app", async () => {
  const s = await newApp({ add: ["ui-cards"] });
  write(s.app, "src/foundry/ui-cards/src/index.ts", `${read(s.app, "src/foundry/ui-cards/src/index.ts")}// app fix\n`);
  const out = await foundry(s, ["backport", "ui-cards", "--out", "../outside.patch"]);
  assert.equal(out.code, 2, out.out);
  assert.match(out.stderr, /FND-E001[^\n]*--out \.\.\/outside\.patch is outside the app/);
  assert.equal(exists(s.root, "outside.patch"), false);
  const secret = join(s.root, "outside");
  write(secret, "index.ts", "export const outside = \"not the app's\";\n");
  rmSync(join(s.app, "src/foundry/ui-cards/src"), { recursive: true });
  symlinkSync(secret, join(s.app, "src/foundry/ui-cards/src"));
  const r = await foundry(s, ["backport", "ui-cards"]);
  assert.equal(r.code, 0, r.out);
  assert.equal(r.out.includes("not the app's"), false);
  const patch = exists(s.app, ".foundry/backport/ui-cards-1.0.0.patch") ? read(s.app, ".foundry/backport/ui-cards-1.0.0.patch") : "";
  assert.equal(patch.includes("not the app's"), false, "no byte from outside the app enters the patch");
});
