// Managed modules: upgrade replaces them cleanly; drift fails doctor and refuses the upgrade; released migrations are
// append-only; --security-only takes [security] patch releases only; the app lock is exclusive.
import test from "node:test";
import assert from "node:assert/strict";
import { join } from "node:path";
import { foundry, newApp, read, readJ, release, sha, snapshot, write } from "./helpers.mjs";
import { MUTEX_FILE } from "../src/lib.mjs";

const NEXT = "// @foundry-managed\nexport const guard = (value: string): string => value.trim();\nexport const strict = true;\n";

test("upgrade of a managed module overwrites it with the new release, refreshes the lock hashes and the CLAUDE.md block", async () => {
  const s = await newApp();
  release(s, "core-guard", "1.1.0", { files: { "src/index.ts": NEXT, "src/extra.ts": "// @foundry-managed\nexport const extra = 1;\n" } });
  const r = await foundry(s, ["upgrade", "core-guard"]);
  assert.equal(r.code, 0, r.out);
  assert.equal(read(s.app, "src/foundry/core-guard/src/index.ts"), NEXT);
  assert.equal(read(s.app, "src/foundry/core-guard/src/extra.ts"), read(join(s.home, "modules/core-guard"), "src/extra.ts"));
  const lock = readJ(s.app, "foundry.lock.json");
  assert.equal(lock.modules["core-guard"].version, "1.1.0");
  assert.equal(lock.modules["core-guard"].files["src/index.ts"], sha(NEXT));
  assert.match(read(s.app, "CLAUDE.md"), /\| core-guard \| 1\.1\.0 \| managed \|/);
  assert.match(read(s.app, "CLAUDE.md"), /^# app\n\nNotes above the block\./);
  const doc = await foundry(s, ["doctor"]);
  assert.equal(doc.code, 0, doc.out);
  assert.equal((await foundry(s, ["status", "--ci"])).code, 0);
});

test("[INV-foundry-cli-lifecycle-2] doctor exits non-zero when a managed file's hash differs from the lock, and upgrade refuses it with the tree unchanged", async () => {
  const s = await newApp();
  write(s.app, "src/foundry/core-guard/src/index.ts", "// @foundry-managed\nexport const guard = (value: string): string => value;\n");
  const doc = await foundry(s, ["doctor"]);
  assert.equal(doc.code, 1, doc.out);
  assert.match(doc.stdout, /FAIL drift: DRIFT core-guard: src\/index\.ts/);
  assert.match(doc.stderr, /FND-E050/);
  release(s, "core-guard", "1.1.0", { files: { "src/index.ts": NEXT } });
  const before = snapshot(s.app);
  const up = await foundry(s, ["upgrade", "core-guard"]);
  assert.equal(up.code, 3, up.out);
  assert.match(up.stderr, /FND-E021 Managed file src\/foundry\/core-guard\/src\/index\.ts of core-guard differs from the lock/);
  assert.match(up.stderr, /foundry eject core-guard/);
  assert.deepEqual(snapshot(s.app), before);
});

test("[INV-foundry-cli-lifecycle-3] a release that edits or removes a released migration is refused and nothing is written", async () => {
  const s = await newApp();
  release(s, "core-guard", "1.1.0", { files: { "migrations/0001_init.sql": "-- 0001: renamed\nCREATE TABLE guard_marks2 (id text PRIMARY KEY);\n" } });
  const before = snapshot(s.app);
  const r = await foundry(s, ["upgrade", "core-guard"]);
  assert.equal(r.code, 1, r.out);
  assert.match(r.stderr, /FND-E032[^\n]*released migration migrations\/0001_init\.sql was edited upstream/);
  assert.match(r.out, /note: no temporary tree was made for this check/, "the catalogue's temporary-tree wording is corrected");
  assert.deepEqual(snapshot(s.app), before);
  const released = read(s.app, "src/foundry/core-guard/migrations/0001_init.sql");
  for (const [version, files] of [["1.1.1", { "migrations/0001_init.sql": null }], ["1.1.2", { "migrations/0001_init.sql": null, "migrations/0001_init_renamed.sql": released }]]) {
    release(s, "core-guard", version, { files });
    const gone = await foundry(s, ["upgrade", "core-guard"]);
    assert.equal(gone.code, 1, `${version}: ${gone.out}`);
    assert.match(gone.stderr, /released migration migrations\/0001_init\.sql was removed or renamed upstream/);
    assert.deepEqual(snapshot(s.app), before);
  }
  release(s, "core-guard", "1.2.0", { files: { "migrations/0001_init.sql": read(s.app, "src/foundry/core-guard/migrations/0001_init.sql"), "migrations/0002_more.sql": "-- 0002\nCREATE TABLE guard_more (id text);\n" } });
  const ok = await foundry(s, ["upgrade", "core-guard"]);
  assert.equal(ok.code, 0, ok.out);
  assert.match(read(s.app, "src/foundry/core-guard/migrations/0002_more.sql"), /guard_more/);
});

test("[INV-foundry-cli-lifecycle-24] a release that removes or renames a released migration is refused and nothing is written", async () => {
  const s = await newApp();
  const released = read(s.app, "src/foundry/core-guard/migrations/0001_init.sql");
  release(s, "core-guard", "1.1.0", { files: { "migrations/0001_init.sql": null, "migrations/0001_init_renamed.sql": released } });
  const before = snapshot(s.app);
  const r = await foundry(s, ["upgrade", "core-guard"]);
  assert.equal(r.code, 1, r.out);
  assert.match(r.stderr, /FND-E032[^\n]*migrations\/0001_init\.sql was removed or renamed upstream/);
  assert.deepEqual(snapshot(s.app), before);
  assert.equal(readJ(s.app, "foundry.lock.json").modules["core-guard"].version, "1.0.0");
  // An ejected (owned) module's released migrations are just as append-only: its merge path refuses the removal too.
  const o = await newApp();
  assert.equal((await foundry(o, ["eject", "core-guard"])).code, 0);
  release(o, "core-guard", "1.1.0", { files: { "migrations/0001_init.sql": null } });
  const ownedBefore = snapshot(o.app);
  const owned = await foundry(o, ["upgrade", "core-guard"]);
  assert.equal(owned.code, 1, owned.out);
  assert.match(owned.stderr, /FND-E032[^\n]*migrations\/0001_init\.sql was removed or renamed upstream/);
  assert.match(owned.out, /note: no temporary tree was made/);
  assert.deepEqual(snapshot(o.app), ownedBefore);
  assert.equal(readJ(o.app, "foundry.lock.json").modules["core-guard"].install, "owned");
});

test("[INV-foundry-cli-lifecycle-4] upgrade --security-only applies only [security] patch releases", async () => {
  const s = await newApp({ add: ["ui-cards"] });
  release(s, "core-guard", "1.0.1", { entries: ["- [security] reject NUL"], files: { "src/index.ts": NEXT } });
  release(s, "db-client", "1.1.0", { entries: ["- [security] a fix shipped in a minor"] });
  release(s, "ui-cards", "1.0.1", { entries: ["- [fix] spacing"] });
  const dry = await foundry(s, ["upgrade", "--all", "--security-only", "--dry-run", "--json"]);
  assert.equal(dry.code, 0, dry.out);
  assert.deepEqual(JSON.parse(dry.stdout).modules.map((m) => m.id), ["core-guard"]);
  const r = await foundry(s, ["upgrade", "--all", "--security-only"]);
  assert.equal(r.code, 0, r.out);
  const lock = readJ(s.app, "foundry.lock.json");
  assert.equal(lock.modules["core-guard"].version, "1.0.1");
  assert.equal(lock.modules["db-client"].version, "1.0.0");
  assert.equal(lock.modules["ui-cards"].version, "1.0.0");
  const named = await foundry(s, ["upgrade", "ui-cards", "--security-only"]);
  assert.equal(named.code, 0);
  assert.equal(readJ(s.app, "foundry.lock.json").modules["ui-cards"].version, "1.0.0");
});

test("upgrade --dry-run prints the plan and writes nothing; upgrade --all applies every module in dependency order", async () => {
  const s = await newApp({ add: ["ui-cards"] });
  release(s, "core-guard", "1.1.0", { files: { "src/index.ts": NEXT } });
  release(s, "db-client", "1.0.1", { entries: ["- [fix] doc"] });
  const before = snapshot(s.app);
  const dry = await foundry(s, ["upgrade", "--all", "--dry-run"]);
  assert.equal(dry.code, 0, dry.out);
  assert.match(dry.stdout, /core-guard 1\.0\.0 -> 1\.1\.0 \(managed\)/);
  assert.match(dry.stdout, /dry run: nothing was written/);
  assert.deepEqual(snapshot(s.app), before);
  const r = await foundry(s, ["upgrade", "--all"]);
  assert.equal(r.code, 0, r.out);
  assert.ok(r.stdout.indexOf("core-guard") < r.stdout.indexOf("db-client"));
});

test("[INV-foundry-cli-lifecycle-5] a mutating command refuses while another holds the app lock, and writes nothing", async () => {
  const s = await newApp({ add: ["ui-cards"] });
  release(s, "core-guard", "1.1.0", { files: { "src/index.ts": NEXT } });
  write(s.app, MUTEX_FILE, "4242\n");
  const before = snapshot(s.app);
  for (const args of [["upgrade", "core-guard"], ["eject", "core-guard"], ["detach", "ui-cards"], ["upgrade", "--pins"]]) {
    const r = await foundry(s, args);
    assert.equal(r.code, 4, `${args.join(" ")}: ${r.out}`);
    assert.match(r.stderr, /FND-E090[^\n]*foundry\.lock\.json\.lock \(pid 4242\)/);
  }
  assert.deepEqual(snapshot(s.app), before);
  const free = await newApp();
  release(free, "core-guard", "1.1.0", { files: { "src/index.ts": NEXT } });
  assert.equal((await foundry(free, ["upgrade", "core-guard"])).code, 0);
  assert.equal(snapshot(free.app).some((l) => l.startsWith(MUTEX_FILE)), false, "the lock file is removed afterwards");
});

test("a new dependency the release declares is added to package.json at its pin; an unpinned one is FND-E073 before any write", async () => {
  const s = await newApp();
  release(s, "core-guard", "1.1.0", { manifest: { npm: { "fixture-lib": "pin" } } });
  const r = await foundry(s, ["upgrade", "core-guard"]);
  assert.equal(r.code, 0, r.out);
  assert.equal(readJ(s.app, "package.json").dependencies["fixture-lib"], "1.2.3");
  release(s, "core-guard", "1.2.0", { manifest: { npm: { "fixture-lib": "pin", "not-pinned-anywhere": "pin" } } });
  const before = snapshot(s.app);
  const bad = await foundry(s, ["upgrade", "core-guard"]);
  assert.notEqual(bad.code, 0);
  assert.match(bad.stderr, /FND-E073/);
  assert.deepEqual(snapshot(s.app), before);
});

test("upgrade --pins edits package.json versions to pins.json and never installs", async () => {
  const s = await newApp();
  release(s, "core-guard", "1.1.0", { manifest: { npm: { "fixture-lib": "pin" } } });
  assert.equal((await foundry(s, ["upgrade", "core-guard"])).code, 0);
  const pkg = readJ(s.app, "package.json");
  pkg.dependencies["fixture-lib"] = "1.0.0";
  write(s.app, "package.json", `${JSON.stringify(pkg, null, 2)}\n`);
  const r = await foundry(s, ["upgrade", "--pins"]);
  assert.equal(r.code, 0, r.out);
  assert.match(r.stdout, /dependencies fixture-lib: 1\.0\.0 -> 1\.2\.3/);
  assert.equal(readJ(s.app, "package.json").dependencies["fixture-lib"], "1.2.3");
  assert.equal(snapshot(s.app).some((l) => l.startsWith("node_modules")), false);
});
