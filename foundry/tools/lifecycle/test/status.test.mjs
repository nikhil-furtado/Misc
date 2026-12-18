// status, outdated, fleet status, detach: read-only views of where an app stands against the local kit.
import test from "node:test";
import assert from "node:assert/strict";
import { foundry, isoDaysAgo, newApp, read, readJ, release, snapshot, write } from "./helpers.mjs";

test("status lists every module current right after new, and status --ci exits 0", async () => {
  const s = await newApp({ add: ["ui-cards"] });
  const r = await foundry(s, ["status", "--ci"]);
  assert.equal(r.code, 0, r.out);
  assert.match(r.stdout, /core-guard\s+1\.0\.0\s+managed\s+current/);
  assert.match(r.stdout, /ui-cards\s+1\.0\.0\s+owned\s+current/);
  assert.match(r.stdout, /theme:calm\s+current/);
});

test("[INV-foundry-cli-lifecycle-1] status --ci exits non-zero on an unapplied security advisory and on managed drift", async () => {
  const s = await newApp();
  release(s, "core-guard", "1.0.1", { entries: ["- [security] trim before comparing"], files: { "src/index.ts": "// @foundry-managed\nexport const guard = (v: string): string => v.trim().normalize();\n" } });
  const sec = await foundry(s, ["status", "--ci"]);
  assert.equal(sec.code, 1, sec.out);
  assert.match(sec.stdout, /SECURITY core-guard: fixed in 1\.0\.1 \(high\) trim before comparing/);
  assert.match(sec.stderr, /FND-E050[^\n]*SECURITY core-guard/);
  assert.equal((await foundry(s, ["status"])).code, 0, "plain status reports, it does not fail");

  const t = await newApp();
  write(t.app, "src/foundry/core-guard/src/index.ts", "// edited by hand\n");
  const drift = await foundry(t, ["status", "--ci"]);
  assert.equal(drift.code, 1, drift.out);
  assert.match(drift.stdout, /DRIFT core-guard: src\/index\.ts/);
  assert.match(drift.stderr, /DRIFT core-guard/);

  const x = await newApp();
  write(x.app, "src/foundry/core-guard/src/added.ts", "export const extra = 1;\n");
  const extra = await foundry(x, ["status", "--ci"]);
  assert.equal(extra.code, 1, `a file added inside a managed module is drift: ${extra.out}`);
  assert.match(extra.stdout, /DRIFT core-guard: src\/added\.ts/);
});

test("[INV-foundry-cli-lifecycle-26] a stale advisories file is united with the CHANGELOG, so a new [security] entry still fails status --ci and doctor --ci", async () => {
  const s = await newApp({ scanners: true });
  release(s, "core-guard", "1.0.1", { entries: ["- [security] fix token check"], date: isoDaysAgo(30) });
  for (const stale of [[], [{ module: "core-guard", fixed_in: "0.9.0", severity: "low", summary: "an older fix" }]]) {
    write(s.home, "advisories/core-guard.json", JSON.stringify(stale));
    const st = await foundry(s, ["status", "--ci"]);
    assert.equal(st.code, 1, st.out);
    assert.match(st.stdout, /SECURITY core-guard: fixed in 1\.0\.1 \(high\) fix token check/);
    const doc = await foundry(s, ["doctor", "--ci"]);
    assert.equal(doc.code, 1, doc.out);
    assert.match(doc.stdout, /FAIL advisories: SECURITY core-guard/);
    assert.doesNotMatch(doc.stdout, /FAIL secrets/);
  }
  write(s.home, "advisories/core-guard.json", JSON.stringify([{ module: "core-guard", fixed_in: "1.0.1", severity: "high", summary: "fix token check" }]));
  const once = await foundry(s, ["status"]);
  assert.equal(once.stdout.match(/SECURITY core-guard: fixed in 1\.0\.1/g).length, 1, "the same advisory from both sources is listed once");
});

test("[INV-foundry-cli-lifecycle-27] a malformed advisories file fails closed: status --ci and doctor --ci fail until it is regenerated", async () => {
  const s = await newApp({ scanners: true });
  assert.equal((await foundry(s, ["status", "--ci"])).code, 0);
  assert.equal((await foundry(s, ["doctor", "--ci"])).code, 0);
  for (const bad of ['{"core-guard":[]}', "[{\"module\":\"other\",\"fixed_in\":\"1.0.1\",\"summary\":\"x\"}]", "not json"]) {
    write(s.home, "advisories/core-guard.json", bad);
    const st = await foundry(s, ["status", "--ci"]);
    assert.equal(st.code, 1, `${bad}: ${st.out}`);
    assert.match(st.stdout, /advisories\/core-guard\.json is malformed/);
    assert.match(st.stdout, /remedy: the Foundry checkout's advisories file is unreadable: rerun foundry index/);
    const doc = await foundry(s, ["doctor", "--ci"]);
    assert.equal(doc.code, 1, doc.out);
    assert.match(doc.stdout, /FAIL advisories: SECURITY core-guard/);
    assert.doesNotMatch(doc.stdout, /FAIL secrets/);
  }
});

test("an owned module edited in the app is 'modified', not DRIFT, and status --ci passes", async () => {
  const s = await newApp({ add: ["ui-cards"] });
  write(s.app, "src/foundry/ui-cards/src/index.ts", "export const mine = 1;\n");
  const r = await foundry(s, ["status", "--ci"]);
  assert.equal(r.code, 0, r.out);
  assert.match(r.stdout, /ui-cards\s+1\.0\.0\s+owned\s+modified/);
});

test("status shows behind (patch|minor|major) and outdated lists the release entries with SECURITY and MIGRATION flags", async () => {
  const s = await newApp({ add: ["ui-cards"] });
  release(s, "core-guard", "1.1.0", { entries: ["- [feat] new helper"] });
  release(s, "ui-cards", "2.0.0", { api: 2, entries: ["- [breaking] cardTitle takes an object"], migration: "pass { name } to cardTitle" });
  const st = await foundry(s, ["status"]);
  assert.match(st.stdout, /core-guard\s+1\.0\.0 -> 1\.1\.0\s+managed\s+behind \(minor\)/);
  assert.match(st.stdout, /ui-cards\s+1\.0\.0 -> 2\.0\.0\s+owned\s+behind \(major\)/);
  const out = await foundry(s, ["outdated"]);
  assert.equal(out.code, 0);
  assert.match(out.stdout, /1\.1\.0[^\n]*new helper/);
  assert.match(out.stdout, /2\.0\.0[^\n]*BREAKING/);
  assert.match(out.stdout, /MIGRATION/);
});

test("status --json is one parseable document and reading never writes", async () => {
  const s = await newApp({ add: ["ui-cards"] });
  release(s, "core-guard", "1.0.1", { entries: ["- [security] fix"] });
  const before = snapshot(s.app);
  const r = await foundry(s, ["status", "--json"]);
  const doc = JSON.parse(r.stdout);
  assert.equal(doc.ok, false);
  assert.deepEqual(doc.modules.find((m) => m.id === "core-guard").states, ["SECURITY", "behind (patch)"]);
  await foundry(s, ["outdated"]);
  await foundry(s, ["diff", "core-guard"]);
  await foundry(s, ["fleet", "status"]);
  assert.deepEqual(snapshot(s.app), before);
});

test("fleet status reads the fleet file new wrote and counts behind, SECURITY and DRIFT per app (offline)", async () => {
  const s = await newApp();
  release(s, "core-guard", "1.0.1", { entries: ["- [security] fix"] });
  write(s.app, "src/foundry/db-client/src/index.ts", "// hand edit\n");
  const r = await foundry(s, ["fleet", "status"], { cwd: s.root });
  assert.equal(r.code, 0, r.out);
  assert.match(r.stdout, /2 module\(s\), 1 behind, 1 SECURITY, 1 DRIFT/);
  const ci = await foundry(s, ["fleet", "status", "--ci"], { cwd: s.root });
  assert.equal(ci.code, 1);
  write(s.cfg, "foundry/apps.json", JSON.stringify({ version: 1, apps: [{ name: "gone", path: `${s.root}/nowhere` }] }));
  const gone = await foundry(s, ["fleet", "status"], { cwd: s.root });
  assert.match(gone.stdout, /gone\s+(FND-E020|unreadable)/);
  const bad = await foundry(s, ["fleet", "list"], { cwd: s.root });
  assert.equal(bad.code, 2);
  write(s.cfg, "foundry/apps.json", "{ not json");
  assert.equal((await foundry(s, ["fleet", "status"], { cwd: s.root })).code, 0, "plain fleet status reports");
  const unreadable = await foundry(s, ["fleet", "status", "--ci"], { cwd: s.root });
  assert.equal(unreadable.code, 1, `an unreadable fleet file fails --ci: ${unreadable.out}`);
  assert.match(unreadable.out, /is not valid JSON/);
});

test("detach: upgrade --all skips the module, status and outdated still show its advisory", async () => {
  const s = await newApp({ add: ["ui-cards"] });
  assert.equal((await foundry(s, ["detach", "ui-cards"])).code, 0);
  assert.deepEqual(readJ(s.app, "foundry.lock.json").detached, ["ui-cards"]);
  release(s, "ui-cards", "1.0.1", { entries: ["- [security] escape the label"], files: { "src/index.ts": "export const changed = true;\n" } });
  const up = await foundry(s, ["upgrade", "--all"]);
  assert.equal(up.code, 0, up.out);
  assert.equal(readJ(s.app, "foundry.lock.json").modules["ui-cards"].version, "1.0.0");
  const st = await foundry(s, ["status"]);
  assert.match(st.stdout, /ui-cards[^\n]*SECURITY[^\n]*detached/);
  assert.match(st.stdout, /remedy: ui-cards is detached, so upgrade will not take the fix: port it by hand[^\n]*foundry detach ui-cards --undo/);
  const named = await foundry(s, ["upgrade", "ui-cards"]);
  assert.equal(named.code, 2, named.out);
  assert.equal((await foundry(s, ["detach", "ui-cards", "--undo"])).code, 0);
  assert.deepEqual(readJ(s.app, "foundry.lock.json").detached, []);
  assert.equal((await foundry(s, ["upgrade", "ui-cards", "--security-only"])).code, 0);
  assert.equal(readJ(s.app, "foundry.lock.json").modules["ui-cards"].version, "1.0.1");
  assert.equal((await foundry(s, ["status", "--ci"])).code, 0, "the fixed version is recorded");
  // A managed module: the remedy is undo, then upgrade (a hand port would be drift the upgrade refuses); following it works.
  const m = await newApp();
  assert.equal((await foundry(m, ["detach", "core-guard"])).code, 0);
  release(m, "core-guard", "1.0.1", { entries: ["- [security] reject NUL"], files: { "src/index.ts": "export const fixed = true;\n" } });
  const mst = await foundry(m, ["status"]);
  assert.match(mst.stdout, /remedy: core-guard is detached, so upgrade will not take the fix: foundry detach core-guard --undo, then foundry upgrade core-guard --security-only/);
  assert.doesNotMatch(mst.stdout, /core-guard is detached[^\n]*port it by hand \(/);
  assert.equal((await foundry(m, ["detach", "core-guard", "--undo"])).code, 0);
  const fixed = await foundry(m, ["upgrade", "core-guard", "--security-only"]);
  assert.equal(fixed.code, 0, fixed.out);
  assert.equal(read(m.app, "src/foundry/core-guard/src/index.ts"), "export const fixed = true;\n");
  assert.equal((await foundry(m, ["status", "--ci"])).code, 0, "no SECURITY and no DRIFT left");
});
