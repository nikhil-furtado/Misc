// The builder commands: brief, build-queue and new-module.
import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdirSync, readFileSync, readdirSync, symlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { FOUNDRY, copyHome, inProc, readJ, snapshot, tmp, write } from "./helpers.mjs";
import { validateDocument } from "../src/contract.mjs";
import { sizeOf } from "../src/brief.mjs";

const PLAN = JSON.parse(readFileSync(join(FOUNDRY, "BUILD-PLAN.json"), "utf8"));

test("brief prints sources, acceptance and the verify command for every unit of the real BUILD-PLAN.json", async () => {
  assert.ok(PLAN.units.length >= 100);
  for (const unit of PLAN.units) {
    const r = await inProc(["brief", unit.id], { home: FOUNDRY, env: { FOUNDRY_SURVEY_ROOT: undefined } });
    assert.equal(r.code, 0, `${unit.id}: ${r.stderr}`);
    assert.match(r.stdout, new RegExp(`^# Brief: ${unit.id}$`, "m"));
    assert.match(r.stdout, /^## Acceptance/m, unit.id);
    assert.match(r.stdout, /^## Sources/m, unit.id);
    assert.ok(r.stdout.includes(`node bin/foundry.mjs verify ${unit.id} --strict`), `${unit.id}: no verify command`);
    for (const a of unit.acceptance) assert.ok(r.stdout.includes(a), `${unit.id}: acceptance line missing`);
    for (const d of unit.deliverables) assert.ok(r.stdout.includes(d), `${unit.id}: deliverable missing`);
  }
});

test("brief lists dependencies with their verified flag, sources with sizes, candidates, lessons and env owners", async () => {
  const r = await inProc(["brief", "u-auth"]);
  assert.equal(r.code, 0);
  assert.match(r.stdout, /^- `u-core` -> `modules\/u-core` verified$/m);
  assert.match(r.stdout, /src\/a\.txt` {2}\[3 lines\]/);
  assert.match(r.stdout, /sample-repo\/docs` {2}\[dir, 2 files, 3 lines\]/);
  assert.match(r.stdout, /src\/\*\.js` {2}\[glob\]/);
  assert.match(r.stdout, /missing\.txt` {2}\[MISSING\]/);
  assert.match(r.stdout, /\.\.\/escape\.txt` {2}\[outside the repository\]/);
  assert.match(r.stdout, /### cand-a: Candidate A/);
  assert.match(r.stdout, /### cand-missing\n\(not found in the cluster files\)/);
  assert.match(r.stdout, /L9001 \[defect\] \(cand-a\): Keep one copy of the loader\./);
  assert.match(r.stdout, /Owned by this unit: SESSION_SECRET/);
  assert.match(r.stdout, /^- unit tests: node --test modules\/u-auth\/test$|^- unit tests: /m);
  const j = JSON.parse((await inProc(["brief", "u-auth", "--json"])).stdout);
  assert.equal(j.unit.id, "u-auth");
});

test("[INV-foundry-cli-core-20] brief sizes: a symlink that leaves the repository and a path with .. are never followed", () => {
  const survey = tmp();
  const repo = join(survey, "sample-repo");
  mkdirSync(join(repo, "src"), { recursive: true });
  writeFileSync(join(repo, "src", "a.txt"), "1\n2\n");
  writeFileSync(join(survey, "secret.txt"), "a\nb\nc\nd\n");
  symlinkSync(join(survey, "secret.txt"), join(repo, "src", "link.txt"));
  assert.match(sizeOf(survey, "Sample-Repo", "src/a.txt"), /2 lines/);
  assert.match(sizeOf(survey, "Sample-Repo", "../secret.txt"), /outside the repository/);
  assert.match(sizeOf(survey, "Sample-Repo", "/etc/passwd"), /outside the repository|MISSING/);
  assert.doesNotMatch(sizeOf(survey, "Sample-Repo", "src/link.txt"), /4 lines/);
});

test("brief of an unknown unit is FND-E010 with the nearest ids, and a missing plan degrades to a clear error", async () => {
  const r = await inProc(["brief", "u-auht"]);
  assert.equal(r.code, 2);
  assert.match(r.stderr, /^FND-E010 /);
  assert.match(r.stderr, /u-auth/);
  const empty = tmp();
  mkdirSync(join(empty, "modules"));
  const none = await inProc(["brief", "x"], { home: empty });
  assert.notEqual(none.code, 0);
  assert.match(none.stderr, /^FND-E0\d\d /);
});

test("brief works without the synthesis files (older checkout) and says what is missing", async () => {
  const home = copyHome();
  write(home, ["docs", "synthesis", "clusters", "test.json"].join("/"), { candidates: [] });
  const r = await inProc(["brief", "u-auth"], { home });
  assert.equal(r.code, 0);
  assert.match(r.stdout, /not found in the cluster files/);
});

test("[INV-foundry-cli-core-14] build-queue prints exactly the units whose depends_on are all verified and that are not verified themselves", async () => {
  const r = await inProc(["build-queue"]);
  assert.equal(r.code, 0);
  assert.deepEqual(r.lines.map((l) => l.split(/\s+/)[0]), ["u-auth", "u-bad", "u-failed"]);
  assert.ok(!r.stdout.includes("u-ui") && !r.stdout.includes("u-docs"), "units with an unverified dependency are not ready");
  assert.ok(!/u-core|u-db/.test(r.stdout), "an already verified unit is not queued again");
  assert.match(r.stderr, /3 ready; 2 of 7 units verified/);
  assert.deepEqual((await inProc(["build-queue", "--tier", "A"])).lines, []);
  const json = JSON.parse((await inProc(["build-queue", "--json"])).stdout);
  assert.deepEqual(json.ready.map((u) => u.id), ["u-auth", "u-bad", "u-failed"]);
});

test("[INV-foundry-cli-core-21] a failed, malformed, empty or symlinked verdict never counts as verified", async () => {
  const home = copyHome();
  write(home, "docs/build/verdicts/u-auth.json", { verdict: "pass-ish" });
  write(home, "docs/build/verdicts/u-ui.json", "[]");
  write(home, "docs/build/verdicts/u-docs.json", "");
  let q = await inProc(["build-queue"], { home });
  assert.deepEqual(q.lines.map((l) => l.split(/\s+/)[0]), ["u-auth", "u-bad", "u-failed"]);
  write(home, "docs/build/verdicts/u-auth.json", { unit: "u-auth", verdict: "pass" });
  q = await inProc(["build-queue"], { home });
  assert.deepEqual(q.lines.map((l) => l.split(/\s+/)[0]), ["u-bad", "u-failed", "u-ui"], "verifying u-auth readies u-ui");
  assert.ok(!q.stdout.includes("u-docs"));
});

test("build-queue on the real checkout agrees with the plan: every unit listed has all dependencies verified", async () => {
  const r = await inProc(["build-queue", "--json"], { home: FOUNDRY });
  assert.equal(r.code, 0);
  const { ready } = JSON.parse(r.stdout);
  const verified = (id) => { try { return JSON.parse(readFileSync(join(FOUNDRY, "docs/build/verdicts", `${id}.json`), "utf8")).verdict === "pass"; } catch { return false; } };
  const byId = new Map(PLAN.units.map((u) => [u.id, u]));
  for (const u of ready) {
    assert.ok(byId.get(u.id).depends_on.every(verified), `${u.id} listed with an unverified dependency`);
    assert.ok(!verified(u.id), `${u.id} already verified`);
  }
  const expected = PLAN.units.filter((u) => !verified(u.id) && u.depends_on.every(verified)).map((u) => u.id).sort();
  assert.deepEqual([...ready.map((u) => u.id)].sort(), expected);
});

const KINDS = [["lib", "platform", "node"], ["ui", "ui", "ts-next"], ["theme", "design", "static"], ["doctrine", "process", "cross"], ["static", "design", "static"], ["py", "platform", "python"], ["tool", "tooling", "node"], ["process", "process", "cross"], ["flutter", "vertical", "flutter"], ["electron", "vertical", "electron"]];

test("new-module stamps a skeleton whose manifest validates, for every kind", async () => {
  for (const [kind, layer, track] of KINDS) {
    const home = copyHome();
    const id = kind === "py" ? "py-sample-kit" : `new-${kind}-kit`;
    const r = await inProc(["new-module", id, "--layer", layer, "--track", track, "--kind", kind], { home });
    assert.equal(r.code, 0, `${kind}: ${r.stderr}`);
    const m = readJ(home, `modules/${id}/module.json`);
    assert.equal(validateDocument("module", m).valid, true, kind);
    assert.equal(m.status, "draft");
    assert.deepEqual(m.lessons, []);
    assert.deepEqual(m.files.exclude, ["PROVENANCE.md", "PINS-REQUEST.json"]);
    for (const f of ["AGENT.md", "PROVENANCE.md", "CHANGELOG.md"]) assert.ok(existsSync(join(home, "modules", id, f)), `${kind}: ${f}`);
    assert.ok(existsSync(join(home, "modules", id, Object.values(m.exports)[0])), `${kind}: entry file`);
    const agent = readFileSync(join(home, "modules", id, "AGENT.md"), "utf8");
    assert.deepEqual([...agent.matchAll(/^## (.+)$/gm)].map((x) => x[1]), ["Use when", "Not for", "Install", "Wire", "Gotchas", "Verify"]);
    assert.ok(agent.includes("FILL:") && !agent.includes(["TO", "DO"].join("")), "unfinished work is marked FILL:, never the usual to-do word");
    assert.ok(!(await inProc(["index", "--check"], { home })).stderr.includes("FND-E050"), `${kind}: the index accepts the new manifest`);
  }
});

test("new-module takes its defaults from the BUILD-PLAN unit and refuses flags that contradict it", async () => {
  const home = copyHome();
  const r = await inProc(["new-module", "u-auth"], { home });
  assert.equal(r.code, 0, r.stderr);
  const m = readJ(home, "modules/u-auth/module.json");
  assert.deepEqual([m.layer, m.track, m.tier, m.size_budget.src_lines], ["platform", "node", "B", 600]);
  assert.deepEqual(m.requires, ["u-core@1", "u-db@1"]);
  assert.match(readFileSync(join(home, "modules/u-auth/PROVENANCE.md"), "utf8"), /Sample-Repo \(primary\)/);
  const bad = await inProc(["new-module", "u-ui", "--layer", "ui", "--track", "node"], { home });
  assert.equal(bad.code, 2);
  assert.match(bad.stderr, /BUILD-PLAN\.json says u-ui is/);
});

test("new-module --dry-run writes nothing and a second stamp is FND-E024 exit 3 without touching the first", async () => {
  const home = copyHome();
  const before = snapshot(home);
  const dry = await inProc(["new-module", "fresh-kit", "--layer", "platform", "--track", "node", "--dry-run"], { home });
  assert.equal(dry.code, 0);
  assert.match(dry.stdout, /^would create modules\/fresh-kit/);
  assert.deepEqual(snapshot(home), before);
  assert.equal((await inProc(["new-module", "fresh-kit", "--layer", "platform", "--track", "node"], { home })).code, 0);
  write(home, "modules/fresh-kit/MINE.md", "keep");
  const again = await inProc(["new-module", "fresh-kit", "--layer", "platform", "--track", "node"], { home });
  assert.equal(again.code, 3);
  assert.match(again.stderr, /^FND-E024 /);
  assert.equal(readFileSync(join(home, "modules/fresh-kit/MINE.md"), "utf8"), "keep");
  assert.equal((await inProc(["new-module", "core-errors", "--layer", "foundation", "--track", "node"], { home })).code, 3, "an existing module is never overwritten");
});

test("[INV-foundry-cli-core-7] new-module writes only inside modules/<id>: traversal, absolute, hidden and odd ids are refused", async () => {
  const home = copyHome();
  const outside = tmp();
  const before = snapshot(home);
  const ids = ["../escape", "..", ".", "a/b", "/abs", "-lead", "UPPER", "under_score", "a b", "a\u0000b", "x".repeat(200) + "/..", "core-errors/../../x", "%2e%2e", "mod\nule", "", "con.d"];
  for (const id of ids) {
    const r = await inProc(["new-module", id, "--layer", "platform", "--track", "node"], { home });
    assert.equal(r.code, 2, `${JSON.stringify(id)} is refused as a usage error by the id check, before any later guard`);
    assert.match(r.stderr, /^FND-E00[12] /, JSON.stringify(id));
  }
  assert.deepEqual(snapshot(home), before);
  assert.deepEqual(readdirSync(outside), []);
  const link = join(home, "modules", "linked");
  symlinkSync(outside, link);
  assert.equal((await inProc(["new-module", "linked", "--layer", "platform", "--track", "node"], { home })).code, 3, "a symlink in the way is an existing path");
  assert.deepEqual(readdirSync(outside), []);
});

test("new-module validates flags: bad layer, kind, tier, requires and summary length", async () => {
  const home = copyHome();
  const base = ["new-module", "flag-kit", "--layer", "platform", "--track", "node"];
  for (const extra of [["--layer", "nowhere"], ["--kind", "weird"], ["--tier", "Z"], ["--cut", "half"], ["--size", "XL"], ["--requires", "Bad Id"], ["--requires", "core-errors@0"]]) {
    const r = await inProc([...base, ...extra].slice(0, 1).concat([...base.slice(1), ...extra]), { home });
    assert.equal(r.code, 2, extra.join(" "));
  }
  assert.equal((await inProc(["new-module", "py-wrong", "--layer", "platform", "--track", "node"], { home })).code, 2, "py- prefix needs a py module");
  const long = await inProc([...base, "--summary", "s".repeat(500), "--dry-run"], { home });
  assert.equal(long.code, 0);
  const full = await inProc([...base, "--summary", "s".repeat(500)], { home });
  assert.equal(readJ(home, "modules/flag-kit/module.json").summary.length, 140);
  assert.equal(full.code, 0);
});
