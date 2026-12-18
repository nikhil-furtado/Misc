import assert from "node:assert/strict";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { blocksRelease, gateMain, mergeStatuses, normaliseSteps, parseShard, runGate, selectSteps, verdictOf } from "../src/index.mjs";
import { captureIo, gitRepo, NODE, readJson, schema, scratch, validate } from "./helpers.mjs";

const js = (code) => [NODE, "-e", code];
const PASS = js("console.log('ℹ tests 3\\nℹ pass 3\\nℹ fail 0')");
const FAIL = js("console.error('broken'); process.exit(3)");
/** Fails the first time (leaves a marker), passes the second: a flaky step. */
const flaky = (dir) => js(`const f=require('fs'),p=${JSON.stringify(join(dir, "flaky.marker"))};if(f.existsSync(p))process.exit(0);f.writeFileSync(p,'1');process.exit(1)`);
let clock = 0;
const now = () => (clock += 5);

async function run(dir, rawSteps, extra = {}) {
  const steps = normaliseSteps(rawSteps);
  return runGate(steps, { root: dir, outDir: join(dir, ".gate"), selected: selectSteps(steps, extra), now });
}

test("[INV-release-gates-1] a failing step does not stop the gate: every later step runs and is reported", async (t) => {
  const dir = scratch(t);
  const touch = (name) => js(`require('fs').writeFileSync(${JSON.stringify(join(dir, name))}, 'ran')`);
  const status = await run(dir, [
    { id: "first", cmd: FAIL },
    { id: "second", cmd: touch("second.ran") },
    { id: "third", cmd: FAIL, retry: 0 },
    { id: "fourth", cmd: touch("fourth.ran") },
  ]);
  assert.deepEqual(status.steps.map((s) => [s.id, s.status]), [["first", "fail"], ["second", "pass"], ["third", "fail"], ["fourth", "pass"]]);
  assert.ok(existsSync(join(dir, "second.ran")) && existsSync(join(dir, "fourth.ran")), "steps after a failure still ran");
  assert.equal(status.verdict, "FAIL");
  assert.equal(status.steps[0].attempts, 2, "a failure is retried once");
  assert.equal(status.steps[2].attempts, 1, "retry: 0 is honoured");
});

test("[INV-release-gates-2] a step that cannot run is unavailable and blocks the release, never a pass", async (t) => {
  const dir = scratch(t);
  const status = await run(dir, [
    { id: "missing-binary", cmd: ["no-such-command-rg-test"] },
    { id: "missing-in-shell", cmd: "no-such-command-rg-test --flag" },
    { id: "missing-tool", cmd: PASS, needs: ["no-such-command-rg-test"] },
    { id: "missing-dir", cmd: PASS, cwd: "does/not/exist" },
    { id: "ok", cmd: PASS },
  ]);
  for (const s of status.steps.slice(0, 4)) {
    assert.equal(s.status, "unavailable", s.id);
    assert.equal(blocksRelease(s), true, s.id);
    assert.ok(s.reason && s.reason.length > 5, `${s.id} says why`);
  }
  assert.equal(status.steps[2].attempts, 0, "a missing prerequisite is not run at all");
  assert.equal(status.verdict, "FAIL");
  assert.equal(verdictOf([{ blocking: true, status: "unavailable" }]), "FAIL");
  assert.equal(verdictOf([{ blocking: false, status: "unavailable" }]), "PASS", "an advisory step that cannot run is reported, not blocking");
  const code = await gateMain(["--config", writeConfig(dir, [{ id: "gone", cmd: ["no-such-command-rg-test"] }])], captureIo(dir).io);
  assert.equal(code, 1, "the CLI exits 1 when a blocking step could not run");
});

function writeConfig(dir, steps, name = "gate.config.json") {
  writeFileSync(join(dir, name), JSON.stringify({ steps }));
  return name;
}

test("[INV-release-gates-3] a step that fails and then passes is reported as flaky, never as a clean pass", async (t) => {
  const dir = scratch(t);
  const status = await run(dir, [{ id: "wobbly", cmd: flaky(dir) }, { id: "steady", cmd: PASS }]);
  const [wobbly, steady] = status.steps;
  assert.equal(wobbly.status, "pass-on-rerun");
  assert.equal(wobbly.attempts, 2);
  assert.match(wobbly.reason, /first run: exit 1/);
  assert.deepEqual(status.flaky, ["wobbly"]);
  assert.equal(steady.status, "pass");
  assert.equal(status.verdict, "PASS");
  const txt = readFileSync(join(dir, ".gate", "status.txt"), "utf8");
  assert.match(txt, /^PASS-ON-RERUN\s+wobbly {2}\(flaky: passed only on the rerun\)$/m);
  assert.match(txt, /^PASS\s+steady$/m);
  assert.match(txt, /^ALL-DONE verdict=PASS pass=1 flaky=1 fail=0 unavailable=0 not-run=0$/m);
});

test("[INV-release-gates-4] a narrowed run reads PARTIAL, and a merge with a missing shard fails", async (t) => {
  const dir = scratch(t);
  const raw = [{ id: "a", cmd: PASS }, { id: "b", cmd: PASS }, { id: "c", cmd: PASS }];
  const partial = await run(dir, raw, { only: ["a"] });
  assert.equal(partial.verdict, "PARTIAL");
  assert.equal(partial.complete, false);
  assert.deepEqual(partial.steps.map((s) => s.status), ["pass", "not-run", "not-run"]);
  const steps = normaliseSteps(raw);
  const shard1 = await runGate(steps, { root: dir, outDir: join(dir, "s1"), selected: selectSteps(steps, { shard: parseShard("1/2") }), now });
  const shard2 = await runGate(steps, { root: dir, outDir: join(dir, "s2"), selected: selectSteps(steps, { shard: parseShard("2/2") }), now });
  assert.deepEqual([shard1, shard2].map((s) => s.steps.filter((r) => r.status === "pass").map((r) => r.id)), [["a", "c"], ["b"]]);
  assert.equal(mergeStatuses([shard1, shard2]).verdict, "PASS");
  const missing = mergeStatuses([shard1]);
  assert.equal(missing.verdict, "FAIL");
  assert.equal(missing.steps.find((s) => s.id === "b").status, "unavailable");
  assert.equal(missing.steps.find((s) => s.id === "b").reason, "no shard ran this step");
});

test("status.json validates against schema/status.schema.json for every kind of step, and counts are parsed from output", async (t) => {
  const dir = scratch(t);
  writeConfig(dir, [
    { id: "pass", cmd: PASS },
    { id: "fail", cmd: FAIL },
    { id: "flaky", cmd: flaky(dir) },
    { id: "unavailable", cmd: ["no-such-command-rg-test"] },
    { id: "advisory", cmd: FAIL, blocking: false, retry: 0 },
  ]);
  const c = captureIo(dir, now);
  assert.equal(await gateMain(["--json"], c.io), 1);
  const printed = JSON.parse(c.out.join("\n"));
  const onDisk = readJson(join(dir, ".gate", "status.json"));
  assert.deepEqual(printed, onDisk);
  assert.deepEqual(validate(onDisk, schema("status.schema.json")), []);
  assert.deepEqual(onDisk.summary, { pass: 1, "pass-on-rerun": 1, fail: 2, unavailable: 1, "not-run": 0 });
  assert.deepEqual(onDisk.steps[0].counts, { passed: 3, failed: 0, skipped: 0, total: 3, framework: "node:test" });
  assert.equal(onDisk.steps[4].blocking, false);
  assert.match(readFileSync(join(dir, ".gate", "status.txt"), "utf8"), /^FAIL\(3\)\s+advisory {2}\(\[advisory\] exit 3\)$/m);
  assert.match(readFileSync(join(dir, ".gate", "fail.log"), "utf8"), /broken[\s\S]*--- rerun of the failure ---[\s\S]*broken/);
});

test("a step over its timeout is killed, reported as a failure and retried", async (t) => {
  const dir = scratch(t);
  const status = await run(dir, [{ id: "slow", cmd: js("setTimeout(() => {}, 60000)"), timeoutSec: 1 }, { id: "after", cmd: PASS }]);
  assert.equal(status.steps[0].status, "fail");
  assert.equal(status.steps[0].reason, "timed out after 1 s");
  assert.equal(status.steps[0].attempts, 2);
  assert.equal(status.steps[1].status, "pass");
});

test("a rerun command replaces the original on the retry (as a --last-failed rerun does)", async (t) => {
  const dir = scratch(t);
  const status = await run(dir, [{ id: "suite", cmd: FAIL, rerun: PASS }]);
  assert.equal(status.steps[0].status, "pass-on-rerun");
});

test("--last-failed reruns only the steps that failed or could not run last time", async (t) => {
  const dir = scratch(t);
  writeConfig(dir, [{ id: "good", cmd: PASS }, { id: "bad", cmd: FAIL, retry: 0 }, { id: "gone", cmd: ["no-such-command-rg-test"] }]);
  assert.equal(await gateMain([], captureIo(dir, now).io), 1);
  const c = captureIo(dir, now);
  assert.equal(await gateMain(["--last-failed", "--json"], c.io), 1);
  const status = JSON.parse(c.out.join("\n"));
  assert.deepEqual(status.steps.map((s) => s.status), ["not-run", "fail", "unavailable"]);
  assert.equal(status.selection.lastFailed, true);
});

test("config errors are usage errors (exit 2): unknown keys, duplicate ids, unknown --only ids, bad shards", async (t) => {
  const dir = scratch(t);
  assert.throws(() => normaliseSteps([{ id: "a", cmd: "x", blocking: "yes" }]), /blocking/);
  assert.throws(() => normaliseSteps([{ id: "a", cmd: "x" }, { id: "a", cmd: "y" }]), /used twice/);
  assert.throws(() => normaliseSteps([{ id: "../a", cmd: "x" }]), /id must match/);
  assert.throws(() => normaliseSteps([{ id: "a", cmd: "x", retries: 3 }]), /unknown keys/);
  assert.throws(() => parseShard("3/2"), /k\/n/);
  writeConfig(dir, [{ id: "a", cmd: PASS }]);
  for (const args of [["--only", "nope"], ["--shard", "0/3"], ["--bogus"], ["--config", "missing.json"], ["merge"]]) {
    const c = captureIo(dir);
    assert.equal(await gateMain(args, c.io), 2, args.join(" "));
    assert.match(c.err.join("\n"), /^gate: /);
  }
});

test("gate merge combines shard files from the command line and writes the merged status", async (t) => {
  const dir = scratch(t);
  writeConfig(dir, [{ id: "a", cmd: PASS }, { id: "b", cmd: PASS }]);
  assert.equal(await gateMain(["--shard", "1/2", "--out", "s1"], captureIo(dir, now).io), 0);
  assert.equal(await gateMain(["--shard", "2/2", "--out", "s2"], captureIo(dir, now).io), 0);
  const c = captureIo(dir, now);
  assert.equal(await gateMain(["merge", "s1/status.json", "s2/status.json", "--out", "all"], c.io), 0);
  assert.match(c.out.join("\n"), /^PASS: pass 2/m);
  assert.deepEqual(validate(readJson(join(dir, "all", "status.json")), schema("status.schema.json")), []);
  assert.equal(await gateMain(["merge", "s1/status.json", "--out", "half"], captureIo(dir, now).io), 1, "a missing shard fails the merge");
});

test("run on an example app: package.json scripts become steps, the integrity check is the last step", async (t) => {
  const dir = gitRepo(t, {
    "package.json": JSON.stringify({ name: "example-app", private: true, scripts: { lint: `"${NODE}" -e "process.exit(0)"`, test: `"${NODE}" -e "console.log('# pass 2'); console.log('# fail 0')"`, start: "never-run" } }),
    "src/index.js": "export const answer = 42;\n",
    "README.md": "# Example\n\nRun `npm test`; the entry is `src/index.js`.\n",
  });
  const c = captureIo(dir, now);
  assert.equal(await gateMain(["--list"], c.io), 0);
  assert.deepEqual(c.out, ["lint", "test", "integrity"]);
  const run2 = captureIo(dir, now);
  const code = await gateMain([], run2.io);
  const status = readJson(join(dir, ".gate", "status.json"));
  assert.deepEqual(status.steps.map((s) => [s.id, s.status]), [["lint", "pass"], ["test", "pass"], ["integrity", "pass"]], run2.all());
  assert.equal(code, 0);
  assert.equal(status.verdict, "PASS");
  assert.equal(status.steps[1].counts.passed, 2);
});
