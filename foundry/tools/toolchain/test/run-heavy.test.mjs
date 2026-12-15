// run-heavy: the governor that caps concurrent heavy jobs at three slots. Every test uses its own lock directory
// (FOUNDRY_HEAVY_DIR), so the tests neither wait for nor disturb the real jobs of other agents.
import assert from "node:assert/strict";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { RUN_HEAVY, cleanEnv, run, runAsync, sleep } from "./helpers.mjs";

function scratch(t) {
  const dir = mkdtempSync(join(tmpdir(), "run-heavy-test-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
}

/** Start `count` jobs at once. Each logs S/E lines (id, weight, nanosecond clock) while it holds its slots. */
function launch(dir, specs, { hold = 0.6, wait = 60, env = {} } = {}) {
  const log = join(dir, "events.log");
  writeFileSync(log, "");
  const jobs = specs.map(({ id, weight = 1 }) => {
    const script = `echo "S ${id} ${weight} $(date +%s%N)" >> ${log}; sleep ${hold}; echo "E ${id} ${weight} $(date +%s%N)" >> ${log}`;
    const flags = weight === 1 ? [] : ["--slots", String(weight)];
    return runAsync(RUN_HEAVY, [...flags, "--wait", String(wait), "bash", "-c", script], { env: cleanEnv({ FOUNDRY_HEAVY_DIR: dir, ...env }) });
  });
  return { log, done: Promise.all(jobs) };
}

/** Peak number of jobs and peak total of slot weights, from the S/E lines (an end sorts before a start at the same instant). */
function peaks(log) {
  const events = readFileSync(log, "utf8").trim().split("\n").filter(Boolean).map((line) => {
    const [kind, id, weight, at] = line.split(" ");
    return { kind, id, weight: Number(weight), at: BigInt(at) };
  });
  events.sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : a.kind === "E" ? -1 : 1));
  let jobs = 0;
  let weight = 0;
  const peak = { jobs: 0, weight: 0, twoSlotJobs: 0, starts: events.filter((e) => e.kind === "S").length };
  let twoSlot = 0;
  for (const e of events) {
    const sign = e.kind === "S" ? 1 : -1;
    jobs += sign;
    weight += sign * e.weight;
    if (e.weight === 2) twoSlot += sign;
    peak.jobs = Math.max(peak.jobs, jobs);
    peak.weight = Math.max(peak.weight, weight);
    peak.twoSlotJobs = Math.max(peak.twoSlotJobs, twoSlot);
  }
  return peak;
}

const ids = (count, weight = 1) => Array.from({ length: count }, (_, i) => ({ id: `${weight}-${i}`, weight }));

test("[INV-toolchain-root-10] six concurrent jobs never run more than three at once, and three do run together", async (t) => {
  const dir = scratch(t);
  const { log, done } = launch(dir, ids(6));
  const results = await done;
  assert.deepEqual(results.map((r) => r.status), Array(6).fill(0));
  const peak = peaks(log);
  assert.equal(peak.starts, 6, "every job ran");
  assert.equal(peak.jobs, 3, `at most three at once, and the slots were really used in parallel: ${JSON.stringify(peak)}`);
});

test("[INV-toolchain-root-11] two-slot jobs never oversubscribe the slots and a queue of them does not deadlock", async (t) => {
  const dir = scratch(t);
  const specs = [...ids(3, 2), ...ids(2, 1)];
  const { log, done } = launch(dir, specs, { hold: 0.4, wait: 20, env: { FOUNDRY_HEAVY_PAUSE: "0.3" } });
  const results = await done;
  assert.deepEqual(results.map((r) => r.status), Array(5).fill(0), results.map((r) => r.stderr).join("\n"));
  const peak = peaks(log);
  assert.equal(peak.starts, 5);
  assert.ok(peak.weight <= 3, `slot weight peaked at ${peak.weight}`);
  assert.equal(peak.twoSlotJobs, 1, "two two-slot jobs never overlap: 2 + 2 is more than three slots");
});

test("[INV-toolchain-root-12] a job started inside a governed job runs at once instead of queueing behind its own parent", async (t) => {
  const dir = scratch(t);
  const env = cleanEnv({ FOUNDRY_HEAVY_DIR: dir });
  const others = [1, 2].map(() => runAsync(RUN_HEAVY, ["--wait", "30", "sleep", "3"], { env }));
  await sleep(700); // two slots are now held by other jobs; the outer job below takes the third
  const began = Date.now();
  const outer = await runAsync(RUN_HEAVY, ["--wait", "30", "bash", "-c", `${RUN_HEAVY} --wait 2 bash -c 'echo inner ran'`], { env });
  assert.equal(outer.status, 0, outer.out);
  assert.match(outer.stdout, /inner ran/);
  assert.ok(Date.now() - began < 2000, "the inner job did not wait for a slot");
  await Promise.all(others);
});

test("[INV-toolchain-root-13] a lock file that is a symlink is refused and the file it points at is left alone", (t) => {
  const dir = scratch(t);
  const victim = join(dir, "victim.txt");
  writeFileSync(victim, "keep me");
  symlinkSync(victim, join(dir, "foundry-heavy.1.lock"));
  const result = run(RUN_HEAVY, ["--wait", "5", "true"], { env: cleanEnv({ FOUNDRY_HEAVY_DIR: dir }) });
  assert.equal(result.status, 64, result.out);
  assert.match(result.stderr, /symlink/);
  assert.equal(readFileSync(victim, "utf8"), "keep me");
  const gate = scratch(t);
  symlinkSync(victim, join(gate, "foundry-heavy.gate.lock"));
  const viaGate = run(RUN_HEAVY, ["true"], { env: cleanEnv({ FOUNDRY_HEAVY_DIR: gate }) });
  assert.equal(viaGate.status, 64);
  assert.equal(readFileSync(victim, "utf8"), "keep me");
});

test("the command's exit status, its output and a missing command come through unchanged", (t) => {
  const env = cleanEnv({ FOUNDRY_HEAVY_DIR: scratch(t) });
  assert.equal(run(RUN_HEAVY, ["sh", "-c", "exit 7"], { env }).status, 7);
  assert.equal(run(RUN_HEAVY, ["sh", "-c", "printf hello"], { env }).stdout, "hello");
  assert.equal(run(RUN_HEAVY, ["no-such-command-here"], { env }).status, 127);
  assert.equal(run(RUN_HEAVY, ["--", "sh", "-c", "kill -TERM $$"], { env }).signal, "SIGTERM");
});

test("the lock files are the three named slots plus a queue lock, and they are free again after a job", (t) => {
  const dir = scratch(t);
  const env = cleanEnv({ FOUNDRY_HEAVY_DIR: dir });
  assert.equal(run(RUN_HEAVY, ["true"], { env }).status, 0);
  assert.equal(run(RUN_HEAVY, ["--status"], { env }).stdout, "slot 1: free\nslot 2: free\nslot 3: free\n");
  assert.deepEqual(readdirSync(dir).sort(), ["foundry-heavy.1.lock", "foundry-heavy.2.lock", "foundry-heavy.3.lock", "foundry-heavy.gate.lock"]);
});

test("--status names the holder of a busy slot, and a killed job frees its slot at once", async (t) => {
  const dir = scratch(t);
  const env = cleanEnv({ FOUNDRY_HEAVY_DIR: dir });
  const job = runAsync(RUN_HEAVY, ["sleep", "30"], { env });
  await sleep(500);
  const status = run(RUN_HEAVY, ["--status"], { env }).stdout;
  assert.match(status, /slot 1: busy \(pid \d+: sleep 30\)\nslot 2: free\nslot 3: free/);
  const pid = Number(/pid (\d+)/.exec(status)?.[1]);
  process.kill(pid, "SIGKILL");
  const finished = await job;
  assert.equal(finished.signal, "SIGKILL");
  assert.match(run(RUN_HEAVY, ["--status"], { env }).stdout, /slot 1: free/);
});

test("a process the command leaves running keeps the slot until it exits", async (t) => {
  const dir = scratch(t);
  const env = cleanEnv({ FOUNDRY_HEAVY_DIR: dir });
  const started = run(RUN_HEAVY, ["bash", "-c", "sleep 30 >/dev/null 2>&1 & echo $!"], { env });
  const leftover = Number(started.stdout.trim());
  assert.ok(leftover > 1);
  try {
    assert.match(run(RUN_HEAVY, ["--status"], { env }).stdout, /slot 1: busy/);
  } finally {
    process.kill(leftover, "SIGKILL");
  }
  await sleep(200);
  assert.match(run(RUN_HEAVY, ["--status"], { env }).stdout, /slot 1: free/);
});

test("--wait gives up with status 75 when every slot stays busy", async (t) => {
  const dir = scratch(t);
  const env = cleanEnv({ FOUNDRY_HEAVY_DIR: dir });
  const holders = [1, 2, 3].map(() => runAsync(RUN_HEAVY, ["sleep", "4"], { env }));
  await sleep(600);
  const began = Date.now();
  const refused = run(RUN_HEAVY, ["--wait", "1", "true"], { env });
  assert.equal(refused.status, 75, refused.out);
  assert.match(refused.stderr, /gave up waiting/);
  assert.ok(Date.now() - began < 3500);
  await Promise.all(holders);
});

test("Chrome, Postgres and --slots take the number of slots the brief says", (t) => {
  const dir = scratch(t);
  const bin = join(dir, "bin");
  mkdirSync(bin);
  for (const name of ["google-chrome", "google-chrome-stable", "chromium", "postgres", "initdb", "pg_ctl", "with-pg.mjs", "plain-tool"]) {
    writeFileSync(join(bin, name), '#!/bin/sh\necho "$FOUNDRY_HEAVY_ACTIVE"\n', { mode: 0o755 });
  }
  const env = cleanEnv({ FOUNDRY_HEAVY_DIR: dir, PATH: `${bin}:${process.env.PATH}` });
  const weight = (...args) => run(RUN_HEAVY, args, { env }).stdout.trim();
  for (const name of ["google-chrome", "google-chrome-stable", "chromium", "postgres", "initdb", "pg_ctl", "with-pg.mjs"]) assert.equal(weight(name), "2", name);
  assert.equal(weight("plain-tool"), "1");
  assert.equal(weight("--chrome", "plain-tool"), "2");
  assert.equal(weight("--postgres", "plain-tool"), "2");
  assert.equal(weight("--slots", "3", "plain-tool"), "3");
  assert.equal(weight("--slots", "1", "google-chrome"), "1", "an explicit count wins over the guess from the command name");
});

test("a bad option is a usage error (64) that starts nothing", (t) => {
  const env = cleanEnv({ FOUNDRY_HEAVY_DIR: scratch(t) });
  for (const args of [[], ["--slots", "0", "true"], ["--slots", "4", "true"], ["--slots", "x", "true"], ["--wait", "-1", "true"], ["--bogus", "true"]]) {
    const result = run(RUN_HEAVY, args, { env });
    assert.equal(result.status, 64, `${args.join(" ")}: ${result.out}`);
  }
  assert.equal(run(RUN_HEAVY, ["--help"], { env }).status, 0);
});

test("the default lock files live in /tmp under the names the spec gives", () => {
  const source = readFileSync(RUN_HEAVY, "utf8");
  assert.match(source, /LOCK_DIR="\$\{FOUNDRY_HEAVY_DIR:-\/tmp\}"/);
  assert.match(source, /foundry-heavy\.\$i\.lock/);
  assert.match(source, /SLOT_COUNT=3/);
  assert.ok(existsSync(RUN_HEAVY));
});

test("[INV-toolchain-root-20] the root's node_modules/.bin comes first on PATH, ahead of a tool installed on the host", (t) => {
  const dir = scratch(t);
  const tree = join(dir, "tree");
  const globalBin = join(dir, "global-bin");
  for (const sub of ["tools/toolchain", "node_modules/.bin"]) mkdirSync(join(tree, sub), { recursive: true });
  mkdirSync(globalBin);
  writeFileSync(join(tree, "tools/toolchain/run-heavy"), readFileSync(RUN_HEAVY));
  chmodSync(join(tree, "tools/toolchain/run-heavy"), 0o755);
  for (const [folder, who] of [[join(tree, "node_modules/.bin"), "pinned"], [globalBin, "global"]]) {
    writeFileSync(join(folder, "probe-tool"), `#!/bin/sh\necho ${who}\n`);
    chmodSync(join(folder, "probe-tool"), 0o755);
  }
  const env = cleanEnv({ FOUNDRY_HEAVY_DIR: dir, PATH: `${globalBin}:${process.env.PATH}` });
  assert.equal(run(join(tree, "tools/toolchain/run-heavy"), ["probe-tool"], { env }).stdout.trim(), "pinned");
  // A tree with no node_modules (a bare checkout before npm ci) still runs the command with the host's PATH.
  rmSync(join(tree, "node_modules"), { recursive: true });
  assert.equal(run(join(tree, "tools/toolchain/run-heavy"), ["probe-tool"], { env }).stdout.trim(), "global");
});
