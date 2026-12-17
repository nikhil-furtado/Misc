// Teardown and isolation on a real cluster: a stale postmaster.pid never makes teardown signal another process, the
// sandbox directory is the access control (0700, owned by the run-as user), and every start or spawn failure removes
// what it made at once, without waiting for the watcher.
import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { chmodSync, existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { MARKER, SANDBOX_ROOT, preflight, startTime } from "../lib.mjs";
import { START, STOP, TOOL_DIR, WITH_PG, cleanEnv, eventually, needsPg, processesUsing, runNode } from "./helpers.mjs";

const gate = needsPg();
const isRoot = process.getuid?.() === 0;
const unique = (/** @type {string} */ prefix) => `${prefix}-${randomBytes(3).toString("hex")}`;
/** @param {string} id */
const dirsOf = (id) => (existsSync(SANDBOX_ROOT) ? readdirSync(SANDBOX_ROOT).filter((name) => name.startsWith(`${id}-`)) : []);

/** Start a cluster with start.mjs (no owner: it lives until stopped). @param {string} id @param {number} [ownerPid] */
function startCluster(id, ownerPid) {
  const owner = ownerPid === undefined ? [] : ["--owner-pid", String(ownerPid)];
  const out = runNode(START, ["--id", id, "--json", ...owner], { env: cleanEnv() });
  assert.equal(out.status, 0, out.stderr);
  return /** @type {{ dir: string, url: string, pid: number, port: number }} */ (JSON.parse(out.stdout));
}

/** Stop a cluster's server the way its owner would, leaving the sandbox directory. @param {string} dir */
function stopServerOnly(dir) {
  const { bindir } = preflight();
  const argv = [join(bindir, "pg_ctl"), "-D", join(dir, "data"), "-m", "fast", "-w", "stop"];
  const out = isRoot ? spawnSync("runuser", ["-u", "postgres", "--", ...argv], { encoding: "utf8" }) : spawnSync(argv[0] ?? "", argv.slice(1), { encoding: "utf8" });
  assert.equal(out.status, 0, out.stderr);
}

/** Running, not a zombie: a killed process stays a zombie until its parent (here often PID 1) reaps it. @param {number} pid */
const alive = (pid) => {
  try {
    const state = /^\d+ \(.*\) (\S)/.exec(readFileSync(`/proc/${pid}/stat`, "utf8"))?.[1];
    return state !== undefined && state !== "Z" && state !== "X";
  } catch {
    return false;
  }
};

/** Does the cluster at url answer a query? @param {string} url */
const answers = (url) => spawnSync("psql", [url, "-XAtc", "select 1"], { encoding: "utf8", env: cleanEnv(), timeout: 30000 }).stdout.trim() === "1";

/** Stop a sandbox's server, then leave a postmaster.pid naming pid, as after a crash and pid reuse. @param {string} dir @param {number} pid */
function plantStalePid(dir, pid) {
  stopServerOnly(dir);
  writeFileSync(join(dir, "data", "postmaster.pid"), `${pid}\n${join(dir, "data")}\n`);
}

test("[INV-pg-sandbox-9] [INV-pg-sandbox-11] teardown never signals a process a stale postmaster.pid names: not an unrelated process, not another sandbox's live server", gate, () => {
  // an owner and its live watchers keep a parallel test's stop.mjs --stale away from the two half-dead sandboxes
  const owner = spawn("sleep", ["300"], { stdio: "ignore" });
  const unrelated = spawn("sleep", ["300"], { stdio: "ignore" });
  const boxes = [];
  try {
    const first = startCluster(unique("stalepid"), owner.pid);
    const second = startCluster(unique("stalepeer"), owner.pid);
    const peer = startCluster(unique("livepeer"));
    boxes.push(first, second, peer);
    assert.ok(answers(peer.url), "the other sandbox serves before the test");

    // the pid file survived and its pid now belongs to an unrelated process: the exe check refuses it
    plantStalePid(first.dir, Number(unrelated.pid));
    const one = runNode(STOP, [first.dir, "--json"], { env: cleanEnv() });
    assert.equal(one.status, 0, one.stderr);
    assert.equal(JSON.parse(one.stdout).stopped[0].stopped, false, "no server of this cluster was running");
    assert.equal(existsSync(first.dir), false, "the directory is removed");
    assert.ok(alive(Number(unrelated.pid)), "the unrelated process was not signalled");

    // the pid now belongs to another sandbox's live postmaster: a postgres process, owned by the same user, that
    // pg_ctl could stop; only the working-directory check tells it apart
    plantStalePid(second.dir, peer.pid);
    const two = runNode(STOP, [second.dir, "--json"], { env: cleanEnv() });
    assert.equal(two.status, 0, two.stderr);
    assert.equal(JSON.parse(two.stdout).stopped[0].stopped, false, "the other sandbox's server is not this cluster's");
    assert.equal(existsSync(second.dir), false, "the directory is removed");
    assert.ok(alive(peer.pid), "the other sandbox's postmaster was not signalled");
    assert.ok(answers(peer.url), "the other sandbox still answers select 1");
  } finally {
    unrelated.kill("SIGKILL");
    owner.kill("SIGKILL");
    for (const box of boxes) if (existsSync(box.dir)) runNode(STOP, [box.dir], { env: cleanEnv() });
  }
});

test("teardown stops the real postmaster it names and reports it", gate, () => {
  const box = startCluster(unique("realpid"));
  const out = runNode(STOP, [box.dir, "--json"], { env: cleanEnv() });
  assert.equal(out.status, 0, out.stderr);
  assert.equal(JSON.parse(out.stdout).stopped[0].stopped, true);
  assert.equal(alive(box.pid), false);
  assert.deepEqual(processesUsing(box.dir), []);
});

test("[INV-pg-sandbox-10] the sandbox directory is 0700 and owned by the run-as user, and another user cannot connect", gate, () => {
  const box = startCluster(unique("access"));
  try {
    const stat = statSync(box.dir);
    assert.equal((stat.mode & 0o777).toString(8), "700", "only the cluster's owner may reach the socket");
    const owner = isRoot ? Number(spawnSync("id", ["-u", "postgres"], { encoding: "utf8" }).stdout.trim()) : process.getuid?.();
    assert.equal(stat.uid, owner, "owned by the run-as user");
    assert.equal((statSync(join(box.dir, "postgres.log")).mode & 0o077), 0, "the server log is private");
    const socket = statSync(join(box.dir, `.s.PGSQL.${box.port}`));
    assert.ok(socket.isSocket(), "the socket is in the sandbox directory, named after the port");
    assert.equal((socket.mode & 0o777).toString(8), "700", "the socket itself is 0700 (unix_socket_permissions)");
    if (isRoot) {
      const other = spawnSync("runuser", ["-u", "nobody", "--", "env", "-i", "PATH=/usr/bin:/bin", "psql", box.url, "-XAtc", "select 1"], { encoding: "utf8", timeout: 30000 });
      assert.notEqual(other.status, 0, "another local user is refused");
      assert.doesNotMatch(other.stdout, /^1$/m);
    }
  } finally {
    runNode(STOP, [box.dir], { env: cleanEnv() });
  }
});

test("stop.mjs --stale removes an ownerless sandbox whose server is dead and keeps one whose server runs", gate, () => {
  const dead = startCluster(unique("deadsrv"));
  const live = startCluster(unique("livesrv"));
  try {
    stopServerOnly(dead.dir);
    const out = runNode(STOP, ["--stale", "--json"], { env: cleanEnv() });
    assert.equal(out.status, 0, out.stderr);
    assert.equal(existsSync(dead.dir), false, "a sandbox with no running server is stale");
    assert.ok(existsSync(live.dir), "an ownerless sandbox lives until stop.mjs while its server runs");
  } finally {
    runNode(STOP, [live.dir], { env: cleanEnv() });
    if (existsSync(dead.dir)) runNode(STOP, [dead.dir], { env: cleanEnv() });
  }
});

test("stop.mjs --stale leaves a dead owner's sandbox to its live watcher", gate, async () => {
  const owner = spawn("sleep", ["60"], { stdio: "ignore" });
  const out = runNode(START, ["--id", unique("watched"), "--owner-pid", String(owner.pid), "--json"], { env: cleanEnv() });
  assert.equal(out.status, 0, out.stderr);
  const box = JSON.parse(out.stdout);
  try {
    process.kill(box.watcherPid, "SIGSTOP"); // alive but not acting yet
    owner.kill("SIGKILL");
    await eventually(() => owner.exitCode !== null || owner.signalCode !== null, 5000);
    const stale = runNode(STOP, ["--stale"], { env: cleanEnv() });
    assert.equal(stale.status, 0, stale.stderr);
    assert.ok(existsSync(box.dir), "--stale does not race the watcher");
  } finally {
    process.kill(box.watcherPid, "SIGCONT");
    owner.kill("SIGKILL");
    assert.ok(await eventually(() => !existsSync(box.dir), 30000), "the watcher removes it once it runs again");
  }
});

test("a start whose initdb fails leaves no directory behind", gate, () => {
  const bin = mkdtempSync(join(tmpdir(), "foundry-pg-sandbox-bin-"));
  const id = unique("initfail");
  try {
    chmodSync(bin, 0o755);
    const scripts = { postgres: "echo 'postgres (PostgreSQL) 16.9'", initdb: "echo 'initdb: simulated failure' >&2; exit 1", pg_ctl: "exit 1" };
    for (const [name, body] of Object.entries(scripts)) writeFileSync(join(bin, name), `#!/bin/sh\n${body}\n`, { mode: 0o755 });
    const out = runNode(START, ["--id", id], { env: { ...cleanEnv(), FOUNDRY_PG_BINDIR: bin } });
    assert.equal(out.status, 4, out.stderr);
    assert.match(out.stderr, /^FND-E060 .*initdb failed/m);
    assert.deepEqual(dirsOf(id), [], "the failed start removed its directory");
  } finally {
    rmSync(bin, { recursive: true, force: true });
  }
});

test("with-pg removes the cluster at once when the command cannot be started", gate, () => {
  const id = unique("nocmd");
  const out = runNode(WITH_PG, ["--id", id, "--", "/nonexistent/command"], { env: cleanEnv() });
  assert.equal(out.status, 127);
  assert.match(out.stderr, /^FND-E001 .*could not be started \(ENOENT\)/m);
  assert.deepEqual(dirsOf(id), [], "removed by with-pg itself, not later by the watcher");
});

test("an outer TZ does not reach initdb: the rebuilt server environment pins the server time zone to UTC", gate, () => {
  const env = { ...cleanEnv(), TZ: "Pacific/Chatham", PGDATA: "/nonexistent/elsewhere" };
  const out = runNode(WITH_PG, ["--", "psql", "-XAtc", "show timezone"], { env });
  assert.equal(out.status, 0, out.stderr);
  assert.equal(out.stdout.trim(), "UTC");
});

test("stop.mjs --stale leaves a sandbox alone while the process starting it still runs (initdb not finished)", gate, async () => {
  const bin = mkdtempSync(join(tmpdir(), "foundry-pg-sandbox-bin-"));
  const id = unique("slowinit");
  chmodSync(bin, 0o755);
  const scripts = { postgres: "echo 'postgres (PostgreSQL) 16.9'", initdb: "sleep 6; exit 1", pg_ctl: "exit 1" };
  for (const [name, body] of Object.entries(scripts)) writeFileSync(join(bin, name), `#!/bin/sh\n${body}\n`, { mode: 0o755 });
  const starting = spawn(process.execPath, [START, "--id", id], { env: { ...cleanEnv(), FOUNDRY_PG_BINDIR: bin }, stdio: "ignore" });
  const exited = new Promise((resolve) => starting.on("exit", (code) => resolve(code)));
  try {
    const marked = () => dirsOf(id).some((name) => existsSync(join(SANDBOX_ROOT, name, MARKER)));
    assert.ok(await eventually(marked, 10000), "the start made and marked its directory");
    // no owner, no server yet: only the live starting process says it is not left over
    const stale = runNode(STOP, ["--stale", "--json"], { env: cleanEnv() });
    assert.equal(stale.status, 0, stale.stderr);
    assert.equal(dirsOf(id).length, 1, "a sandbox that is still starting is not stale");
    assert.equal(await exited, 4, "the start then fails on its own (initdb exits 1)");
    assert.deepEqual(dirsOf(id), [], "and removes its directory itself");
  } finally {
    starting.kill("SIGKILL");
    rmSync(bin, { recursive: true, force: true });
  }
});

test("a watcher whose owner pid now names another process (pid reuse) removes the cluster", gate, async () => {
  const box = startCluster(unique("reused"));
  const me = startTime(process.pid);
  assert.ok(typeof me === "number");
  // this test process is alive, but it is not the process the watcher was told about: it started later
  const watcher = spawn(process.execPath, [join(TOOL_DIR, "reaper.mjs"), box.dir, String(process.pid), String(me - 1)], { stdio: "ignore" });
  try {
    assert.ok(await eventually(() => !existsSync(box.dir), 30000), "the watcher took the live pid for a reused one and removed the cluster");
    assert.equal(alive(box.pid), false);
  } finally {
    watcher.kill("SIGKILL");
    if (existsSync(box.dir)) runNode(STOP, [box.dir], { env: cleanEnv() });
  }
});
