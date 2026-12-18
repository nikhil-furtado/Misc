import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { exists, files, foundry, newApp, read, readJ, sha, snapshot, write } from "./helpers.mjs";

test("[INV-foundry-cli-apply-9] the copy is the module minus PROVENANCE.md and files.exclude, byte for byte", async () => {
  const s = await newApp();
  const r = await foundry(s, ["add", "auth-sessions", "ui-panels"], { cwd: s.app });
  assert.equal(r.code, 0, r.out);
  for (const [id, excluded] of [["auth-sessions", ["PROVENANCE.md"]], ["ui-panels", ["PROVENANCE.md", "README.md"]], ["core-config-env", ["PROVENANCE.md"]]]) {
    const source = files(join(s.home, "modules", id));
    const copied = files(join(s.app, "src/foundry", id));
    assert.deepEqual(copied, source.filter((f) => !excluded.includes(f)), id);
    for (const f of copied) assert.equal(sha(readFileSync(join(s.app, "src/foundry", id, f))), sha(readFileSync(join(s.home, "modules", id, f))), `${id}/${f}`);
  }
  assert.ok(exists(s.app, "src/foundry/core-config-env/README.md"), "a README the manifest does not exclude travels");
});

test("a brand scan over the copy set finds no repository name", async (t) => {
  let scanCopySet;
  try {
    ({ scanCopySet } = await import("../../scanners/index.mjs"));
  } catch {
    t.skip("tools/scanners is not importable in this checkout");
    return;
  }
  const s = await newApp(["--option", "profile=api"]);
  for (const id of ["auth-sessions", "core-config-env", "core-errors"]) {
    const result = scanCopySet(join(s.app, "src/foundry", id), { kind: "tool" });
    assert.ok(result.summary.scanners.includes("brand"), "the brand scanner ran");
    assert.ok(result.summary.files > 0, "the scan saw the copied files");
    assert.deepEqual(result.findings, [], id);
  }
});

test("add copies the closure, merges pinned packages and rewrites module scripts to their installed path", async () => {
  const s = await newApp();
  const r = await foundry(s, ["add", "auth-sessions"], { cwd: s.app });
  assert.equal(r.code, 0, r.out);
  const pkg = readJ(s.app, "package.json");
  assert.equal(pkg.dependencies["drizzle-orm"], "0.45.2");
  assert.equal(pkg.dependencies.postgres, "3.4.5");
  assert.equal(pkg.devDependencies["fixture-dev-tool"], "1.2.3");
  assert.equal(pkg.scripts["sessions:purge"], "node src/foundry/auth-sessions/bin/purge.mjs --older-than 30");
  assert.equal(readJ(s.app, "foundry.lock.json").modules["auth-sessions"].added_by, "add");
  assert.match(r.stdout, /add to src\/foundry\/registry\/jobs\.ts \(auth-sessions\): \{"name":"auth\.purge-expired-sessions"/);
  assert.match(r.stdout, /add to src\/foundry\/registry\/permissions\.ts/);
});

test("[INV-foundry-cli-apply-5] add changes only dependencies, devDependencies and scripts; every other byte stays", async () => {
  const s = await newApp();
  const before = read(s.app, "package.json");
  const r = await foundry(s, ["add", "auth-sessions"], { cwd: s.app });
  assert.equal(r.code, 0, r.out);
  const after = read(s.app, "package.json");
  const strip = (text) => { const doc = JSON.parse(text); for (const k of ["dependencies", "devDependencies", "scripts"]) delete doc[k]; return doc; };
  assert.deepEqual(Object.keys(JSON.parse(after)), [...Object.keys(JSON.parse(before)), "dependencies", "devDependencies"]);
  assert.deepEqual(strip(after), strip(before));
  assert.ok(after.includes('    "files": ["src",   "public"],\n'), "an inline array keeps its spacing");
  assert.ok(after.includes('        "db": "node scripts/own-db.mjs",\n'), "existing scripts keep their four-space indent");
  assert.ok(after.includes('        "sessions:purge": "node src/foundry/auth-sessions/bin/purge.mjs --older-than 30"\n'), "a new script takes the file's indent");
  const after_lines = after.split("\n");
  const removed = before.split("\n").filter((l) => !after_lines.includes(l));
  assert.ok(removed.every((l) => after_lines.includes(`${l},`)), `a changed line may only gain a trailing comma: ${JSON.stringify(removed)}`);
});

test("[INV-foundry-cli-apply-6] a script clash with the app exits 3 naming both owners and writes nothing", async () => {
  const s = await newApp();
  const before = snapshot(s.app);
  const r = await foundry(s, ["add", "db-tool"], { cwd: s.app });
  assert.equal(r.code, 3, r.out);
  assert.match(r.stderr, /FND-E025 package\.json script db already exists \(owned by the app's package\.json; module db-tool also declares it\)/);
  assert.deepEqual(snapshot(s.app), before);
});

test("a script clash between two modules exits 3 naming both, installed or arriving together", async () => {
  const s = await newApp();
  const together = await foundry(s, ["add", "ui-panels", "panels-twin"], { cwd: s.app });
  assert.equal(together.code, 3);
  assert.match(together.stderr, /panels:check already exists \(declared by module (panels-twin|ui-panels) and by module (panels-twin|ui-panels)\)/);
  assert.equal((await foundry(s, ["add", "ui-panels"], { cwd: s.app })).code, 0);
  const later = await foundry(s, ["add", "panels-twin"], { cwd: s.app });
  assert.equal(later.code, 3);
  assert.match(later.stderr, /owned by module ui-panels; module panels-twin also declares it/);
});

test("[INV-foundry-cli-apply-16] a refused add writes nothing: unpinned package, route collision, exclusive capability", async () => {
  const s = await newApp(["--option", "profile=api"]);
  const before = snapshot(s.app);
  const unpinned = await foundry(s, ["add", "needs-unpinned"], { cwd: s.app });
  assert.equal(unpinned.code, 1);
  assert.match(unpinned.stderr, /FND-E073 needs-unpinned uses left-pad, which is not in pins\.json/);
  const route = await foundry(s, ["add", "health-route"], { cwd: s.app });
  assert.equal(route.code, 3);
  assert.match(route.stderr, /FND-E024 src\/app\/api\/health\/route\.ts already exists and Foundry did not generate it/);
  const twin = await foundry(s, ["add", "session-twin"], { cwd: s.app });
  assert.equal(twin.code, 3);
  assert.match(twin.stderr, /FND-E012/);
  const again = await foundry(s, ["add", "auth-sessions"], { cwd: s.app });
  assert.equal(again.code, 3);
  assert.match(again.stderr, /FND-E022 auth-sessions is already installed at src\/foundry\/auth-sessions/);
  assert.deepEqual(snapshot(s.app), before);
});

test("add copies a module's scaffold file once into its app place and tracks it as scaffold", async () => {
  const s = await newApp();
  assert.equal((await foundry(s, ["add", "ui-panels"], { cwd: s.app })).code, 0);
  assert.equal(read(s.app, "src/app/panels/page.tsx"), read(s.home, "modules/ui-panels/scaffold/src/app/panels/page.tsx"));
  assert.equal(readJ(s.app, "foundry.lock.json").template_files["src/app/panels/page.tsx"].zone, "scaffold");
});

test("add theme:<id> copies one allowed theme file and records it", async () => {
  const s = await newApp();
  const r = await foundry(s, ["add", "theme:warm-paper"], { cwd: s.app });
  assert.equal(r.code, 0, r.out);
  assert.equal(read(s.app, "design/themes/warm-paper.theme.json"), read(s.home, "modules/themes-fixture/themes/warm-paper.theme.json"));
  assert.equal(readJ(s.app, "foundry.lock.json").themes["warm-paper"].pack, "themes-fixture");
  assert.equal((await foundry(s, ["add", "theme:night-grid"], { cwd: s.app })).code, 2);
});

test("add --dest installs into a workspace root with its own generated files and lock section", async () => {
  const s = await newApp();
  const r = await foundry(s, ["add", "panels-twin", "--dest", "packages/ui/src/foundry"], { cwd: s.app });
  assert.equal(r.code, 0, r.out);
  const lock = readJ(s.app, "foundry.lock.json");
  assert.deepEqual(Object.keys(lock.workspaces), ["packages/ui/src/foundry"]);
  assert.deepEqual(Object.keys(lock.workspaces["packages/ui/src/foundry"].modules), ["panels-twin"]);
  assert.ok(exists(s.app, "packages/ui/src/foundry/_generated/middleware.ts"));
  assert.equal(readJ(s.app, "package.json").scripts["panels:check"], "node packages/ui/src/foundry/panels-twin/bin/twin.mjs");
  const twice = await foundry(s, ["add", "panels-twin"], { cwd: s.app });
  assert.equal(twice.code, 3);
  const split = await foundry(s, ["add", "ui-panels", "--dest", "packages/ui/src/foundry"], { cwd: s.app });
  assert.equal(split.code, 3, "a dependency installed in another root cannot be imported sibling-relatively");
  assert.match(split.stderr, /FND-E022 core-errors is already installed at src\/foundry\/core-errors \(one module, one install root\)/);
});

test("add finds the app from a subdirectory and refuses outside an app (FND-E020)", async () => {
  const s = await newApp();
  write(s.app, "src/lib/deep/x.ts", "");
  assert.equal((await foundry(s, ["add", "auth-sessions"], { cwd: join(s.app, "src/lib/deep") })).code, 0);
  const outside = await foundry(s, ["add", "auth-sessions"], { cwd: s.home });
  assert.equal(outside.code, 2);
  assert.match(outside.stderr, /FND-E020/);
});
