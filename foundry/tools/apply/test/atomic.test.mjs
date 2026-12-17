// add and remove are all-or-nothing: every refusal (including the CLAUDE.md marker check and the .env.local and
// .gitignore link checks, which used to be raised after the copies were written) leaves the app byte for byte as it was.
import test from "node:test";
import assert from "node:assert/strict";
import { rmSync, symlinkSync } from "node:fs";
import { join } from "node:path";
import { foundry, newApp, read, readJ, snapshot, tmp, write } from "./helpers.mjs";

const PROSE = "\nNotes: the block starts at a `<!-- foundry:begin -->` line.\n";

test("[INV-foundry-cli-apply-16] a refused add or remove writes nothing when CLAUDE.md mentions a marker in prose", async () => {
  const s = await newApp(["--option", "profile=api"]);
  const claude = read(s.app, "CLAUDE.md");
  write(s.app, "CLAUDE.md", `${claude}${PROSE}`);
  const before = snapshot(s.app);
  const add = await foundry(s, ["add", "ui-panels"], { cwd: s.app });
  assert.equal(add.code, 3, add.out);
  assert.match(add.stderr, /FND-E024 CLAUDE\.md \(broken markers: keep one foundry:begin line before one foundry:end line/);
  assert.deepEqual(snapshot(s.app), before, "add wrote nothing");
  const remove = await foundry(s, ["remove", "auth-sessions"], { cwd: s.app });
  assert.equal(remove.code, 3, remove.out);
  assert.deepEqual(snapshot(s.app), before, "remove deleted and wrote nothing");
  write(s.app, "CLAUDE.md", claude);
  assert.equal((await foundry(s, ["add", "ui-panels"], { cwd: s.app })).code, 0);
  assert.equal((await foundry(s, ["remove", "auth-sessions"], { cwd: s.app })).code, 0);
  assert.equal((await foundry(s, ["wire", "--check"], { cwd: s.app })).code, 0);
});

test("[INV-foundry-cli-apply-16] a linked .env.local or .gitignore refuses add before the first write", async () => {
  for (const target of [".env.local", ".gitignore"]) {
    const s = await newApp();
    const outside = tmp("foundry-apply-outside-");
    write(outside, "file", "node_modules\n");
    rmSync(join(s.app, target), { force: true });
    if (target === ".env.local") write(s.app, ".gitignore", ".env.local\n");
    symlinkSync(join(outside, "file"), join(s.app, target));
    const before = snapshot(s.app);
    const r = await foundry(s, ["add", "auth-sessions"], { cwd: s.app });
    assert.equal(r.code, 3, `${target}: ${r.out}`);
    assert.match(r.stderr, new RegExp(`FND-E024 ${target.replace(".", "\\.")} already exists`));
    assert.deepEqual(snapshot(s.app), before, `${target}: nothing written`);
    assert.equal(read(outside, "file"), "node_modules\n");
    assert.equal(Object.hasOwn(readJ(s.app, "foundry.lock.json").modules, "auth-sessions"), false);
  }
});

test("[INV-foundry-cli-apply-16] a linked package.json or generated file refuses remove before the first deletion", async () => {
  const s = await newApp(["--option", "profile=api"]);
  const outside = tmp("foundry-apply-outside-");
  write(outside, "package.json", read(s.app, "package.json"));
  rmSync(join(s.app, "package.json"));
  symlinkSync(join(outside, "package.json"), join(s.app, "package.json"));
  const before = snapshot(s.app);
  const r = await foundry(s, ["remove", "auth-sessions"], { cwd: s.app });
  assert.equal(r.code, 3, r.out);
  assert.match(r.stderr, /FND-E024 package\.json already exists/);
  assert.deepEqual(snapshot(s.app), before);
});

test("a CLAUDE.md or package.json that is not valid UTF-8 is refused, never rewritten with replacement characters", async () => {
  const s = await newApp(["--option", "profile=api"]);
  const claude = read(s.app, "CLAUDE.md");
  write(s.app, "CLAUDE.md", Buffer.concat([Buffer.from("x"), Buffer.from([0xe9]), Buffer.from(`y\n${claude}`)]));
  const before = snapshot(s.app);
  for (const args of [["add", "ui-panels"], ["remove", "auth-sessions"], ["wire"]]) {
    const r = await foundry(s, args, { cwd: s.app });
    assert.equal(r.code, 3, `${args.join(" ")}: ${r.out}`);
    assert.match(r.stderr, /FND-E024 CLAUDE\.md \(not valid UTF-8: Foundry will not rewrite it/);
    assert.deepEqual(snapshot(s.app), before);
  }
  write(s.app, "CLAUDE.md", claude);
  const pkg = read(s.app, "package.json");
  write(s.app, "package.json", Buffer.concat([Buffer.from(pkg.replace(/\n$/, "")), Buffer.from([0x0a, 0xff, 0x0a])]));
  const pkgBefore = snapshot(s.app);
  const r = await foundry(s, ["add", "ui-panels"], { cwd: s.app });
  assert.equal(r.code, 3, r.out);
  assert.match(r.stderr, /FND-E024 package\.json \(not valid UTF-8/);
  assert.deepEqual(snapshot(s.app), pkgBefore);
});
