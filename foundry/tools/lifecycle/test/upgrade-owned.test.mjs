// Owned modules: three-way merge against the app's own base copy with git merge-file; overlapping hunks stage the
// module, write UPGRADE-REPORT.md, exit 3 and leave the app tree as it was; accept applies the resolution.
import test from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, readFileSync, renameSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { HAS_GIT, exists, foundry, newApp, read, readJ, release, snapshot, tmp, write } from "./helpers.mjs";

const SRC = "src/foundry/ui-cards/src/index.ts";
const STAGED = `.foundry/upgrade/ui-cards/files/${SRC}`;
/** Upstream 1.1.0 changes the first and last helpers; the app edits the one in the middle. */
function upstream(s) {
  const text = read(join(s.home, "modules/ui-cards"), "src/index.ts").replace("`Card ${name}`", "`Card: ${name}`").replace('cardShadow = "none"', 'cardShadow = "soft"');
  release(s, "ui-cards", "1.1.0", { files: { "src/index.ts": text } });
}
const outsideStaging = (dir) => snapshot(dir, { skip: [".foundry/upgrade", "UPGRADE-REPORT.md"] });

test("[INV-foundry-cli-lifecycle-6] non-overlapping edits merge automatically against .foundry/base and the base is refreshed", { skip: !HAS_GIT && "git is not installed" }, async () => {
  const s = await newApp({ add: ["ui-cards"] });
  write(s.app, SRC, read(s.app, SRC).replace("cardGap = 16", "cardGap = 24"));
  upstream(s);
  const r = await foundry(s, ["upgrade", "ui-cards"]);
  assert.equal(r.code, 0, r.out);
  const merged = read(s.app, SRC);
  assert.match(merged, /cardGap = 24/, "the app's edit is kept");
  assert.match(merged, /`Card: \$\{name\}`/, "upstream's first change is applied");
  assert.match(merged, /cardShadow = "soft"/, "upstream's last change is applied");
  assert.doesNotMatch(merged, /<<<<<<<|>>>>>>>/);
  assert.equal(read(s.app, ".foundry/base/ui-cards/src/index.ts"), read(join(s.home, "modules/ui-cards"), "src/index.ts"));
  assert.equal(readJ(s.app, "foundry.lock.json").modules["ui-cards"].version, "1.1.0");
  const st = await foundry(s, ["status"]);
  assert.match(st.stdout, /ui-cards\s+1\.1\.0\s+owned\s+modified/);
});

test("[INV-foundry-cli-lifecycle-7] overlapping hunks stage markers, write UPGRADE-REPORT.md, exit 3 and leave the tree unchanged", { skip: !HAS_GIT && "git is not installed" }, async () => {
  const s = await newApp({ add: ["ui-cards"] });
  write(s.app, SRC, read(s.app, SRC).replace("`Card ${name}`", "`Tile ${name}`"));
  upstream(s);
  const before = snapshot(s.app);
  const r = await foundry(s, ["upgrade", "ui-cards"]);
  assert.equal(r.code, 3, r.out);
  assert.match(r.stderr, /FND-E030 Upgrade of ui-cards has merge conflicts; the tree is unchanged/);
  assert.deepEqual(outsideStaging(s.app), before.filter((l) => !l.startsWith(".foundry/upgrade")), "nothing outside the staging area changed");
  assert.match(read(s.app, SRC), /`Tile \$\{name\}`/);
  assert.equal(readJ(s.app, "foundry.lock.json").modules["ui-cards"].version, "1.0.0");
  const report = read(s.app, "UPGRADE-REPORT.md");
  assert.match(report, /## ui-cards 1\.0\.0 -> 1\.1\.0: 1 file\(s\) need a decision/);
  assert.match(report, /foundry accept ui-cards/);
  const staged = read(s.app, STAGED);
  assert.match(staged, /^<<<<<<< app\n[\s\S]*^=======\n[\s\S]*^>>>>>>> upstream$/m);
  assert.match(staged, /cardShadow = "soft"/, "the non-overlapping hunk is merged in the staged copy");
  const again = await foundry(s, ["upgrade", "ui-cards"]);
  assert.equal(again.code, 3, "a staged module is not upgraded twice");
});

test("[INV-foundry-cli-lifecycle-8] accept refuses while markers remain or the app file changed since staging, then applies the resolution", { skip: !HAS_GIT && "git is not installed" }, async () => {
  const s = await newApp({ add: ["ui-cards"] });
  write(s.app, SRC, read(s.app, SRC).replace("`Card ${name}`", "`Tile ${name}`"));
  upstream(s);
  assert.equal((await foundry(s, ["upgrade", "ui-cards"])).code, 3);
  const before = snapshot(s.app);
  const markers = await foundry(s, ["accept", "ui-cards"]);
  assert.equal(markers.code, 3, markers.out);
  assert.match(markers.stderr, /FND-E030/);
  assert.deepEqual(snapshot(s.app), before);
  const staged = read(s.app, STAGED);
  const first = staged.split("\n").findIndex((l) => l.startsWith("<<<<<<<")) + 1;
  assert.ok(markers.stderr.includes(`${STAGED}:${first}`), `FND-E030 names the first marker line: ${markers.stderr}`);
  for (const half of [staged.replace(/^<<<<<<< app\n/m, "").replace(/^>>>>>>> upstream\n/m, ""), staged.replace(/^<<<<<<< app\n/m, "").replace(/^=======\n/m, "")]) {
    write(s.app, STAGED, half);
    const r = await foundry(s, ["accept", "ui-cards"]);
    assert.equal(r.code, 3, `a half-removed marker block is still a conflict: ${r.out}`);
  }
  const resolved = staged.replace(/^<<<<<<< app\n([\s\S]*?)^=======\n[\s\S]*?^>>>>>>> upstream\n/m, "$1");
  write(s.app, STAGED, resolved);
  write(s.app, SRC, `${read(s.app, SRC)}// a later edit\n`);
  const changed = await foundry(s, ["accept", "ui-cards"]);
  assert.equal(changed.code, 2, changed.out);
  assert.match(changed.stderr, /changed since the upgrade was staged/);
  write(s.app, SRC, read(s.app, SRC).replace("// a later edit\n", ""));
  const ok = await foundry(s, ["accept", "ui-cards"]);
  assert.equal(ok.code, 0, ok.out);
  assert.equal(read(s.app, SRC), resolved);
  assert.equal(exists(s.app, "UPGRADE-REPORT.md"), false);
  assert.equal(exists(s.app, ".foundry/upgrade"), false);
  assert.equal(readJ(s.app, "foundry.lock.json").modules["ui-cards"].version, "1.1.0");
  assert.equal(read(s.app, ".foundry/base/ui-cards/src/index.ts"), read(join(s.home, "modules/ui-cards"), "src/index.ts"));
  assert.match(read(s.app, "CLAUDE.md"), /\| ui-cards \| 1\.1\.0 \| owned \|/);
  assert.equal((await foundry(s, ["doctor"])).code, 0);

  // A CRLF file: git merge-file writes "=======\r\n", which is still a marker.
  const c = await newApp();
  const kitSrc = join(c.home, "modules/ui-cards/src/index.ts");
  writeFileSync(kitSrc, readFileSync(kitSrc, "utf8").replace(/\r?\n/g, "\r\n"));
  assert.equal((await foundry(c, ["add", "ui-cards"])).code, 0);
  write(c.app, SRC, read(c.app, SRC).replace("`Card ${name}`", "`Tile ${name}`"));
  upstream(c);
  assert.equal((await foundry(c, ["upgrade", "ui-cards"])).code, 3);
  assert.match(read(c.app, STAGED), /\r\n=======\r\n/);
  const crlfBefore = snapshot(c.app);
  const crlf = await foundry(c, ["accept", "ui-cards"]);
  assert.equal(crlf.code, 3, crlf.out);
  assert.match(crlf.stderr, /FND-E030/);
  assert.deepEqual(snapshot(c.app), crlfBefore, "no CRLF marker reaches the app");
  const onlyMiddle = read(c.app, STAGED).replace(/^<{7}[^\n]*\n/m, "").replace(/^>{7}[^\n]*\n/m, "");
  assert.match(onlyMiddle, /^=======\r\n/m);
  assert.doesNotMatch(onlyMiddle, /^(?:<{7}|>{7}|\|{7})/m, "the only marker left is the CRLF middle line");
  write(c.app, STAGED, onlyMiddle);
  const middleBefore = outsideStaging(c.app);
  const middle = await foundry(c, ["accept", "ui-cards"]);
  assert.equal(middle.code, 3, `a lone "=======\\r\\n" is still a marker: ${middle.out}`);
  assert.match(middle.stderr, /FND-E030/);
  assert.match(middle.out, /the only marker lines left are a bare "=======" \(line \d+\)/);
  assert.deepEqual(outsideStaging(c.app), middleBefore, "the app is untouched");
});

test("[INV-foundry-cli-lifecycle-25] a conflict nothing could merge forces a decision: whole-file markers for text, --take for binary", async () => {
  const s = await newApp({ add: ["ui-cards"] });
  write(s.app, SRC, read(s.app, SRC).replace("cardGap = 16", "cardGap = 24"));
  upstream(s);
  const bin = tmp("foundry-lc-path-");
  symlinkSync(process.execPath, join(bin, "node"));
  const before = snapshot(s.app);
  const r = await foundry(s, ["upgrade", "ui-cards"], { env: { PATH: bin } });
  assert.equal(r.code, 3, r.out);
  assert.match(r.stdout, /git is not on the PATH/);
  assert.deepEqual(outsideStaging(s.app), before);
  const staged = read(s.app, STAGED);
  assert.match(staged, /^<<<<<<< app\n[\s\S]*cardGap = 24[\s\S]*^=======\n[\s\S]*cardShadow = "soft"[\s\S]*^>>>>>>> upstream\n$/m);
  const refused = await foundry(s, ["accept", "ui-cards"], { env: { PATH: bin } });
  assert.equal(refused.code, 3, `a bare accept never takes the upstream file over the app's edits: ${refused.out}`);
  assert.match(read(s.app, SRC), /cardGap = 24/);
  const mine = staged.replace(/^<<<<<<< app\n([\s\S]*?)^=======\n[\s\S]*?^>>>>>>> upstream\n/m, "$1").replace('cardShadow = "none"', 'cardShadow = "soft"');
  write(s.app, STAGED, mine);
  assert.equal((await foundry(s, ["accept", "ui-cards"], { env: { PATH: bin } })).code, 0);
  assert.equal(read(s.app, SRC), mine);

  // Added in the app and upstream: a binary file needs --take upstream|app; a text file gets markers.
  const t = await newApp({ add: ["ui-cards"] });
  const png = (n) => Buffer.from([0x89, 0x50, 0x4e, 0x47, 0, n, 0, 1]);
  writeFileSync(join(t.app, "src/foundry/ui-cards/logo.png"), png(1));
  write(t.app, "src/foundry/ui-cards/src/extra.ts", "export const mine = 1;\n");
  release(t, "ui-cards", "1.1.0", { files: { "src/extra.ts": "export const theirs = 2;\n" } });
  writeFileSync(join(t.home, "modules/ui-cards/logo.png"), png(2));
  assert.equal((await foundry(t, ["upgrade", "ui-cards"])).code, 3);
  const extra = ".foundry/upgrade/ui-cards/files/src/foundry/ui-cards/src/extra.ts";
  assert.equal(read(t.app, extra), "<<<<<<< app\nexport const mine = 1;\n=======\nexport const theirs = 2;\n>>>>>>> upstream\n");
  write(t.app, extra, "export const mine = 1;\nexport const theirs = 2;\n");
  assert.match(read(t.app, "UPGRADE-REPORT.md"), /--take upstream/);
  const bare = await foundry(t, ["accept", "ui-cards"]);
  assert.equal(bare.code, 2, bare.out);
  assert.match(bare.stderr, /logo\.png is a binary conflict and needs a decision/);
  assert.deepEqual(readFileSync(join(t.app, "src/foundry/ui-cards/logo.png")), png(1));
  assert.equal((await foundry(t, ["accept", "ui-cards", "--take", "app"])).code, 0);
  assert.deepEqual(readFileSync(join(t.app, "src/foundry/ui-cards/logo.png")), png(1), "--take app keeps the app's bytes");
  assert.equal(read(t.app, "src/foundry/ui-cards/src/extra.ts"), "export const mine = 1;\nexport const theirs = 2;\n");

  // Deleted in the app, changed upstream: a bare accept is refused; deleting the staged copy keeps the file deleted.
  const d = await newApp({ add: ["ui-cards"] });
  rmSync(join(d.app, SRC));
  upstream(d);
  assert.equal((await foundry(d, ["upgrade", "ui-cards"])).code, 3);
  assert.match(read(d.app, STAGED), /^<<<<<<< app \(deleted in the app[^\n]*\n=======\n[\s\S]*cardShadow = "soft"[\s\S]*^>>>>>>> upstream\n$/m);
  const deletedBefore = outsideStaging(d.app);
  const bareDeleted = await foundry(d, ["accept", "ui-cards"]);
  assert.equal(bareDeleted.code, 3, `a bare accept never restores a file the app deleted: ${bareDeleted.out}`);
  assert.match(bareDeleted.stderr, /FND-E030/);
  assert.deepEqual(outsideStaging(d.app), deletedBefore);
  rmSync(join(d.app, STAGED));
  const kept = await foundry(d, ["accept", "ui-cards"]);
  assert.equal(kept.code, 0, kept.out);
  assert.equal(exists(d.app, SRC), false, "the file stays deleted");
  assert.equal(readJ(d.app, "foundry.lock.json").modules["ui-cards"].version, "1.1.0");
});

test("[INV-foundry-cli-lifecycle-9] upgrade needs neither Foundry's git history nor the path the app was made from", { skip: !HAS_GIT && "git is not installed" }, async () => {
  const s = await newApp({ add: ["ui-cards"] });
  const lockText = read(s.app, "foundry.lock.json");
  assert.equal(lockText.includes(s.home), false, "the lock records no absolute Foundry path");
  assert.equal(lockText.includes(s.root), false);
  assert.equal(exists(s.home, ".git"), false, "the kit has no git history at all");
  write(s.app, SRC, read(s.app, SRC).replace("cardGap = 16", "cardGap = 24"));
  upstream(s);
  const moved = join(s.root, "elsewhere");
  mkdirSync(moved);
  renameSync(s.home, join(moved, "kit"));
  s.home = join(moved, "kit");
  const r = await foundry(s, ["upgrade", "ui-cards"]);
  assert.equal(r.code, 0, r.out);
  assert.match(read(s.app, SRC), /cardGap = 24[\s\S]*cardShadow = "soft"/);
});

test("an untouched owned module upgrades like a managed one; a file the app deleted that upstream changed is a conflict", { skip: !HAS_GIT && "git is not installed" }, async () => {
  const s = await newApp({ add: ["ui-cards"] });
  upstream(s);
  assert.equal((await foundry(s, ["upgrade", "ui-cards"])).code, 0);
  assert.equal(read(s.app, SRC), read(join(s.home, "modules/ui-cards"), "src/index.ts"));
  const t = await newApp({ add: ["ui-cards"] });
  write(t.app, SRC, "");
  upstream(t);
  const r = await foundry(t, ["upgrade", "ui-cards", "--dry-run"]);
  assert.equal(r.code, 3, r.out);
});
