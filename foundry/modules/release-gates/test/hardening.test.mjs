// Round-two hardening: steps whose runner reports failures, forged shard files, linear scanning, allow-list limits,
// process groups, symlinks, printed paths and source-directory globs.
import assert from "node:assert/strict";
import { existsSync, mkdirSync, readFileSync, symlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import {
  applyAllow, checkDocPaths, findHandTypedCounts, findShadowedSource, gateMain, integrityMain, mergeStatuses, normaliseSteps, parseShard, parseTestCounts,
  resolveConfig, runGate, runIntegrity, scanLine, selectSteps, UsageError,
} from "../src/index.mjs";
import { readText } from "../src/files.mjs";
import { hasExecutable } from "../src/proc.mjs";
import { captureIo, gitRepo, NODE, readJson, schema, scratch, validate, writeTree } from "./helpers.mjs";

const KEY_ID = ["AK", "IA", "Q7XW", "R2ZT", "M4NB", "P8LC"].join("");
const js = (code) => [NODE, "-e", code];
const PASS = js("console.log('# tests 2\\n# pass 2\\n# fail 0')");
const LIES = js("console.log('# tests 5\\n# pass 2\\n# fail 3'); process.exit(0)");
let clock = 0;
const now = () => (clock += 5);
const run = (dir, raw, extra = {}) => {
  const steps = normaliseSteps(raw);
  return runGate(steps, { root: dir, outDir: join(dir, ".gate"), selected: selectSteps(steps, extra), now });
};
const kinds = (r) => r.findings.map((f) => `${f.path}:${f.line}:${f.kind}`);
async function cli(dir, args) {
  const c = captureIo(dir);
  const code = await integrityMain(args, c.io);
  return { code, text: c.all(), json: args.includes("--json") && code !== 2 ? JSON.parse(c.out.join("\n")) : null };
}
/** True while `pid` is a live (not zombie) process. */
function alive(pid) {
  try { process.kill(pid, 0); } catch { return false; }
  try { return !/^\d+ \(.*\) Z/.test(readFileSync(`/proc/${pid}/stat`, "utf8")); } catch { return false; }
}

test("[INV-release-gates-16] a step that exits 0 while its runner reports failures is a failed attempt, on the first run and on the rerun; shell pipes keep the suite's exit code", async (t) => {
  const dir = scratch(t);
  const once = (name) => js(`const f=require('fs'),p=${JSON.stringify(join(dir, name))};if(f.existsSync(p)){console.log('# pass 4\\n# fail 0')}else{f.writeFileSync(p,'1');console.log('# pass 1\\n# fail 3')}`);
  const status = await run(dir, [
    { id: "lies", cmd: LIES },
    { id: "lies-once", cmd: once("m1") },
    { id: "no-retry", cmd: LIES, retry: 0 },
  ]);
  const [lies, lone, noRetry] = status.steps;
  assert.deepEqual([lies.status, lies.attempts, lies.exitCode], ["fail", 2, 0]);
  assert.equal(lies.reason, "exit 0 but the runner reported 3 failure(s)");
  assert.equal(lies.counts.failed, 3);
  assert.equal(lone.status, "pass-on-rerun");
  assert.equal(lone.reason, "first run: exit 0 but the runner reported 3 failure(s)");
  assert.deepEqual([lone.firstCounts.failed, lone.rerunCounts.failed, lone.counts.passed], [3, 0, 4]);
  assert.deepEqual([noRetry.status, noRetry.attempts], ["fail", 1]);
  assert.equal(status.verdict, "FAIL");
  assert.deepEqual(validate(readJson(join(dir, ".gate", "status.json")), schema("status.schema.json")), []);
  if (!hasExecutable("bash")) { t.diagnostic("bash is not installed: the pipefail half is not exercised"); return; }
  const piped = await run(dir, [{ id: "tee", cmd: `"${NODE}" -e "process.exit(1)" | cat`, retry: 0 }]);
  assert.equal(piped.steps[0].status, "fail", "suite | cat keeps the suite's exit code (pipefail)");
});

test("[INV-release-gates-17] merge refuses garbled or forged step records (prototype-key statuses included), and a step some shard files do not list is not a pass", async (t) => {
  const dir = scratch(t);
  const steps = normaliseSteps([{ id: "a", cmd: PASS }, { id: "b", cmd: PASS }]);
  const shard = (k) => runGate(steps, { root: dir, outDir: join(dir, `s${k}`), selected: selectSteps(steps, { shard: parseShard(`${k}/2`) }), now });
  const [s1, s2] = [await shard(1), await shard(2)];
  assert.equal(mergeStatuses([s1, s2]).verdict, "PASS");
  const forged = (edit) => { const d = structuredClone(s1); edit(d.steps[1]); return d; };
  for (const status of ["toString", "__proto__", "constructor", "valueOf", "hasOwnProperty", "bogus"]) {
    assert.throws(() => mergeStatuses([forged((r) => { r.status = status; }), s2]), UsageError, status);
  }
  const fromJson = JSON.parse(JSON.stringify(s1).replace('"id":"b"', '"__proto__":{"x":1},"id":"b"'));
  for (const doc of [forged((r) => { r.blocking = "yes"; }), forged((r) => { delete r.counts; }), forged((r) => { r.extra = 1; }), fromJson,
    forged((r) => { r.status = "pass"; r.counts = { passed: 1, failed: 2, skipped: 0, total: 3, framework: "tap" }; }),
    forged((r) => { r.status = "pass"; r.attempts = 1; r.exitCode = 1; }), forged((r) => { r.status = "pass"; r.attempts = 0; r.exitCode = 0; }),
    forged((r) => { r.status = "pass-on-rerun"; r.attempts = 1; r.exitCode = 0; }), forged((r) => { r.status = "fail"; r.attempts = 0; }),
    { ...s1, steps: [] }, { ...s1, steps: [s1.steps[0], s1.steps[0]] }]) {
    assert.throws(() => mergeStatuses([doc, s2]), UsageError);
  }
  assert.throws(() => mergeStatuses([{ ...s1, steps: [s1.steps[0], { ...s1.steps[0] }] }, s2]), /lists step a twice/);
  assert.throws(() => mergeStatuses([{ ...s1, steps: [] }, s2]), /lists no steps/);
  assert.throws(() => mergeStatuses([forged((r) => { r.status = "pass"; r.attempts = 1; r.exitCode = 1; }), s2]), /which no run produces/);
  // Same CLI path the verifier used: a real shard file whose not-run row was edited to "toString".
  writeFileSync(join(dir, "forged.json"), JSON.stringify(forged((r) => { r.status = "toString"; })));
  assert.equal(await gateMain(["merge", "forged.json", "s2/status.json"], captureIo(dir, now).io), 2);
  const short = structuredClone(s2);
  short.steps = short.steps.filter((r) => r.id === "b");
  const merged = mergeStatuses([s1, short]);
  assert.equal(merged.steps.find((r) => r.id === "a").status, "unavailable", "a step one shard file does not list is not a pass");
  assert.equal(merged.verdict, "FAIL");
  assert.equal(Object.values(merged.summary).reduce((n, x) => n + x, 0), merged.steps.length, "the summary counts every step");
});

// Hostile one-line docs: each generator repeats a fragment that made a pattern backtrack over the rest of the line.
const HOSTILE = ["a.", "a@", "eyJ-", "eyJa", "SECRET", "A=", "a=", 'token="', "x.y:'", "x://b:", "a://", "+12345678901", "<", "-----BEGIN ", "ghp_", "sk-", "1,", "`a/b.md", ` /home/${"a"}`, "[... 1,", "@a.", "%+"];

/**
 * The cost of `fn` on `line` at its quietest: the minimum of `reps` runs, so a busy machine (other suites, a CI box
 * running shards in parallel) slows one run, not the measurement.
 */
function quietest(fn, line, reps = 3) {
  let best = Infinity;
  for (let i = 0; i < reps; i++) {
    const started = performance.now();
    fn(line);
    best = Math.min(best, performance.now() - started);
  }
  return best;
}

test("[INV-release-gates-18] scanning is linear on hostile lines: the cost grows with the size, not its square, and the first breach fails at once", () => {
  const lineCheck = (line) => {
    scanLine(line, { window: Infinity });
    scanLine(line, { window: Infinity, code: true });
    findHandTypedCounts("/", ["d.md"], { read: () => line, maxLine: Infinity });
    checkDocPaths(scratchRoot, ["d.md"], { read: () => line, maxLine: Infinity });
    parseTestCounts(`${"\u001b]".repeat(line.length / 4)}\n${"=\n".repeat(line.length / 4)}`);
  };
  // Growth is judged, not wall time: each step quadruples the size, so a linear scan costs about 4x more and a
  // quadratic one 16x. A ratio of 8 leaves room for noise, the 100 ms floor keeps timer noise on short runs out of
  // it, and a breach is measured again with more runs before it fails (a busy machine slows a run, not every run).
  // A step that already takes 2 s fails at once, so a regression never hangs the suite.
  const grows = (small, large) => large >= Math.max(100, 8 * small);
  for (const g of HOSTILE) {
    const lineOf = (size) => g.repeat(Math.ceil(size / g.length)).slice(0, size);
    let previous = null;
    for (const size of [16_000, 64_000, 256_000]) {
      let ms = quietest(lineCheck, lineOf(size));
      assert.ok(ms < 2_000, `${JSON.stringify(g)} x ${size} took ${ms.toFixed(0)} ms: a pattern is super-linear`);
      if (previous !== null && grows(previous, ms)) {
        previous = quietest(lineCheck, lineOf(size / 4), 7);
        ms = quietest(lineCheck, lineOf(size), 7);
        assert.ok(!grows(previous, ms), `${JSON.stringify(g)}: ${size} characters took ${ms.toFixed(0)} ms after ${previous.toFixed(0)} ms for a quarter of that: the cost grows faster than the size`);
      }
      previous = ms;
    }
  }
});
const scratchRoot = join(import.meta.dirname, "..");

test("a one-line doc of 300 KB is scanned whole (a secret past the first 16 KB is found) and quickly; a file over maxFileBytes gets the secret rules only", async (t) => {
  const filler = "a.".repeat(150_000);
  const dir = gitRepo(t, { "docs/min.json": `${filler} ${KEY_ID} ${filler}\n`, "docs/big.md": `${"x".repeat(5_000)}\n${KEY_ID}\n` });
  writeFileSync(join(dir, "integrity.config.json"), JSON.stringify({ maxFileBytes: 1_000_000 }));
  const started = performance.now();
  const r = await cli(dir, ["--only", "scan", "--json"]);
  assert.ok(performance.now() - started < 5_000, "a long line must not stall the scan");
  assert.ok(kinds(r.json).includes("docs/min.json:1:secret:aws-access-key"));
  assert.equal(readText(dir, "docs/big.md", 1_000), null, "readText honours the byte cap");
  const capped = runIntegrity(dir, { only: ["scan"], config: resolveConfig({ maxFileBytes: 1_000 }) });
  assert.ok(kinds(capped).includes("docs/big.md:0:large-file") && kinds(capped).includes("docs/big.md:2:secret:aws-access-key"));
  assert.deepEqual([capped.checks.scan.scanned, capped.checks.scan.docs, capped.checks.scan.excluded], [2, 0, 2], "both files are read; neither fits maxFileBytes for the doc checks");
});

const ALLOW_REASON = "a long enough reason here";

test("[INV-release-gates-19] allow entries need a kind; wildcards that cover secrets and secret entries without an exact path and line are usage errors", async (t) => {
  const dir = gitRepo(t, { "docs/a.md": `# A\n\nkey ${KEY_ID}\n` });
  const config = (allow) => writeFileSync(join(dir, "integrity.config.json"), JSON.stringify({ allow }));
  const refused = [
    { path: "**", reason: "anything goes here" },
    { path: "**", kind: "*", reason: ALLOW_REASON },
    { path: "docs/**", kind: "secret:*", reason: ALLOW_REASON },
    { path: "docs/**", kind: "s*", reason: ALLOW_REASON },
    { path: "docs/a.md", kind: "secret:aws-access-key", reason: ALLOW_REASON },
    { path: "docs/*.md", kind: "secret:aws-access-key", line: 3, reason: ALLOW_REASON },
  ];
  for (const entry of refused) {
    config([entry]);
    const r = await cli(dir, ["--only", "scan"]);
    assert.equal(r.code, 2, JSON.stringify(entry));
    assert.equal(r.text.includes(KEY_ID), false);
  }
  config([{ path: "docs/a.md", kind: "secret:aws-access-key", line: 3, reason: "test fixture key, rotated" }]);
  assert.equal((await cli(dir, [])).code, 0, "an exact secret entry (kind, path, line) is accepted");
  assert.throws(() => resolveConfig({ envFiles: ["../outside/.env"] }), /inside the root/);
  assert.throws(() => resolveConfig({ sourceDirs: ["**/src"] }), /one-level globs/);
});

test("[INV-release-gates-20] a kind-scoped allow entry on the same path leaves secret and other-kind findings in place; forged entries passed directly cannot hide a secret", async (t) => {
  const dir = gitRepo(t, { "docs/a.md": `# A\n\nkey ${KEY_ID}\nfrom /home/${"devbox"}/x\nmail ${"jane.roe"}@${"mail-host"}.org\n` });
  writeFileSync(join(dir, "integrity.config.json"), JSON.stringify({ allow: [{ path: "docs/**", kind: "machine-path", reason: "survey notes record read locations" }] }));
  const r = await cli(dir, ["--json"]);
  assert.deepEqual(kinds(r.json), ["docs/a.md:3:secret:aws-access-key", "docs/a.md:5:pii:email"]);
  const secret = { check: "scan", path: "docs/a.md", line: 3, kind: "secret:aws-access-key", hint: "h" };
  for (const entry of [{ path: "**" }, { path: "**", kind: "*" }, { path: "docs/**", kind: "secret:*" }, { path: "docs/*.md", kind: "secret:aws-access-key", line: 3 }, { path: "docs/a.md", kind: "secret:aws-access-key" }]) {
    assert.equal(applyAllow([secret], [{ ...entry, reason: ALLOW_REASON }]).kept.length, 1, JSON.stringify(entry));
  }
  assert.equal(applyAllow([secret], [{ path: "docs/a.md", kind: "secret:aws-access-key", line: 3 }]).kept.length, 0);
});

test("a timeout kills the step's grandchildren, and processes a step leaves behind are reaped when it exits", async (t) => {
  const dir = scratch(t);
  const status = await run(dir, [
    { id: "hangs", cmd: "sleep 60 & echo $! > hang.pid; wait", timeoutSec: 1, retry: 0 },
    { id: "leaks", cmd: "sleep 60 & echo $! > leak.pid; exit 0" },
  ]);
  assert.deepEqual(status.steps.map((s) => s.status), ["fail", "pass"]);
  assert.equal(status.steps[0].reason, "timed out after 1 s");
  const pids = ["hang.pid", "leak.pid"].map((f) => [f, Number(readFileSync(join(dir, f), "utf8"))]);
  t.after(() => { for (const [, pid] of pids) if (alive(pid)) process.kill(pid, "SIGKILL"); }); // only this test's own sleepers, by pid
  for (const [f, pid] of pids) {
    for (let i = 0; i < 50 && alive(pid); i++) await new Promise((r) => setTimeout(r, 20));
    assert.equal(alive(pid), false, `${f}: the step's grandchild is gone`);
  }
});

test("a rerun command is visible: first and rerun counts are kept and status.txt says the narrower command passed", async (t) => {
  const dir = scratch(t);
  const status = await run(dir, [{ id: "suite", cmd: js("console.log('# pass 97\\n# fail 3'); process.exit(1)"), rerun: js("console.log('# pass 3\\n# fail 0')") }]);
  const [s] = status.steps;
  assert.deepEqual([s.status, s.rerunCommand, s.firstCounts.total, s.rerunCounts.total], ["pass-on-rerun", true, 100, 3]);
  assert.match(readFileSync(join(dir, ".gate", "status.txt"), "utf8"), /flaky: passed only on the rerun of the narrower rerun command/);
});

test("tracked symlinks that leave the root are not read, and printed paths escape control characters", async (t) => {
  const outside = scratch(t);
  writeFileSync(join(outside, "notes.md"), `key ${KEY_ID}\nfrom /home/${"devbox"}/x\n`);
  const dir = gitRepo(t, { "README.md": "# R\n" });
  mkdirSync(join(dir, "docs"));
  symlinkSync(join(outside, "notes.md"), join(dir, "docs", "notes.md"));
  const esc = `docs/x${String.fromCharCode(27)}[31m.md`;
  writeTree(dir, { [esc]: `from /home/${"devbox"}/x\n` });
  const { git } = await import("./helpers.mjs");
  git(dir, "add", "-A");
  git(dir, "commit", "-q", "-m", "links");
  const r = await cli(dir, ["--only", "scan"]);
  assert.equal(r.text.includes("docs/notes.md"), false, "a symlink out of the root is not read");
  assert.equal(r.text.includes(String.fromCharCode(27)), false, "no raw control character reaches the terminal");
  assert.match(r.text, /docs\/x\\u001b\[31m\.md:1 {2}machine-path/);
});

test("ignore rules from .git/info/exclude are named without a machine path; sourceDirs globs cover monorepo layouts", async (t) => {
  const dir = gitRepo(t, { "src/storage/a.ts": "export {};\n", "apps/web/src/main.ts": "export {};\n" }, { "apps/web/src/new.ts": "export {};\n" });
  writeFileSync(join(dir, ".git", "info", "exclude"), "storage/\n");
  const [f] = findShadowedSource(dir);
  assert.match(f.hint, /^matches \.git\/info\/exclude:1 "storage\/"/);
  assert.deepEqual(kinds(runIntegrity(dir, { only: ["tree"] })).filter((k) => k.endsWith("local-only")), ["apps/web/src/new.ts:0:local-only"]);
  assert.ok(existsSync(join(dir, "apps/web/src/new.ts")));
});
