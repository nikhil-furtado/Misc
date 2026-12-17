// A real cluster: the acceptance command, start/stop, teardown on every exit path, the watcher, the URL contract.
import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { SANDBOX_ROOT, URL_ENV, legStatus, startTime } from "../lib.mjs";
import { FOUNDRY_ROOT, START, STOP, WITH_PG, cleanEnv, eventually, needsPg, processesUsing, runNode, withPgAsync } from "./helpers.mjs";

const gate = needsPg();
/** The sandbox directory a child reported on its first stdout line. @param {string} stdout */
const firstLine = (stdout) => stdout.split("\n")[0] ?? "";

test("acceptance: with-pg -- psql \"$FOUNDRY_PG_URL\" -c 'select 1' exits 0 as root and leaves no process or directory", gate, () => {
  // Exactly the acceptance line, through bash: the outer shell expands "$FOUNDRY_PG_URL" to an empty string before
  // with-pg runs, and psql "" then reads the libpq variables with-pg sets, so the line works as written.
  const script = `cd ${JSON.stringify(FOUNDRY_ROOT)} && node tools/pg-sandbox/with-pg.mjs --id acceptance -- psql "$FOUNDRY_PG_URL" -c 'select 1'`;
  const before = new Set(existsSync(SANDBOX_ROOT) ? spawnSync("ls", [SANDBOX_ROOT], { encoding: "utf8" }).stdout.split("\n") : []);
  const out = spawnSync("bash", ["-c", script], { encoding: "utf8", env: cleanEnv(), timeout: 120000 });
  assert.equal(out.status, 0, out.stderr);
  assert.match(out.stdout, /\(1 row\)/);
  const after = spawnSync("ls", [SANDBOX_ROOT], { encoding: "utf8" }).stdout.split("\n");
  assert.deepEqual(after.filter((name) => name.startsWith("acceptance-") && !before.has(name)), [], "no directory left");
  assert.deepEqual(processesUsing(`${SANDBOX_ROOT}/acceptance-`), [], "no process left");
});

test("[INV-pg-sandbox-6] the URL alone reaches a UTF8, socket-only cluster as the postgres superuser, as a non-root server", gate, () => {
  const probe = "printf '%s\\n' \"$FOUNDRY_PG_DIR\"; env -i PATH=/usr/bin:/bin psql \"$FOUNDRY_PG_URL\" -XAtc \"select current_setting('server_encoding'), current_setting('listen_addresses'), current_user, (select usesuper from pg_user where usename = current_user), (select rolname from pg_roles where oid = (select datdba from pg_database where datname = 'postgres'))\"";
  const out = runNode(WITH_PG, ["--id", "contract", "--", "sh", "-c", probe], { env: cleanEnv() });
  assert.equal(out.status, 0, out.stderr);
  const [dir = "", row = ""] = out.stdout.trim().split("\n");
  assert.match(dir, /^\/tmp\/foundry-pg\/contract-[A-Za-z0-9]{6}$/);
  assert.deepEqual(row.split("|"), ["UTF8", "", "postgres", "t", "postgres"]);
  assert.equal(existsSync(dir), false);
});

test("[INV-pg-sandbox-1] an outer database variable never reaches the command, by name (PG*, *DATABASE_*URL/URI, POSTGRES_URL, DIRECT_URL, FOUNDRY_PG_URL) or by value", gate, () => {
  const elsewhere = "postgresql://app@192.0.2.1/main";
  const fake = `postgresql://app@${["db", "invalid"].join(".")}:5432/main`;
  const env = {
    ...cleanEnv(), PGSERVICE: "elsewhere", PGHOSTADDR: "192.0.2.1", PGPASSWORD: ["x", "y"].join(""), FOUNDRY_PG_URL: elsewhere,
    DATABASE_URL: elsewhere, ORDERS_DATABASE_URL: elsewhere, POSTGRES_URL: elsewhere, POSTGRES_URL_NON_POOLING: elsewhere, DIRECT_URL: elsewhere,
    DATABASE_PUBLIC_URL: fake, DATABASE_PRIVATE_URL: fake, SQLALCHEMY_DATABASE_URI: fake, MY_CONN: fake,
    LEGACY_DSN: "host=db.invalid port=5432 dbname=main", KEEP_ME: "redis://localhost:6379/0",
  };
  const show = "env | grep -E '^(PG|FOUNDRY_PG_URL|[A-Z_]*DATABASE_|POSTGRES_|DIRECT_URL|MY_CONN|LEGACY_DSN|KEEP_ME)' | sort; psql -XAtc 'select 7'; psql \"$DATABASE_URL\" -XAtc 'select 8'";
  const out = runNode(WITH_PG, ["--", "sh", "-c", show], { env });
  assert.equal(out.status, 0, out.stderr);
  assert.doesNotMatch(out.stdout, /PGSERVICE|PGHOSTADDR|PGPASSWORD|ORDERS_DATABASE_URL|POSTGRES_URL|DIRECT_URL|192\.0\.2\.1/);
  assert.doesNotMatch(out.stdout, /DATABASE_PUBLIC_URL|DATABASE_PRIVATE_URL|SQLALCHEMY_DATABASE_URI|MY_CONN|LEGACY_DSN|db\.invalid/);
  assert.match(out.stdout, /^KEEP_ME=redis:/m, "a variable that does not point at Postgres is kept");
  assert.match(out.stdout, /^PGHOST=\/tmp\/foundry-pg\//m, "the PG* variables with-pg sets reach the command");
  assert.match(out.stdout, /^PGPORT=\d+$/m);
  assert.match(out.stdout, /^FOUNDRY_PG_URL=postgresql:\/\/postgres@\/postgres\?host=%2Ftmp%2Ffoundry-pg%2F/m);
  assert.match(out.stdout, /^DATABASE_URL=postgresql:\/\/postgres@\/postgres\?host=%2Ftmp%2Ffoundry-pg%2F/m);
  assert.match(out.stdout, /^7$/m, "psql with no arguments reaches the sandbox");
  assert.match(out.stdout, /^8$/m, "DATABASE_URL reaches the sandbox");
});

test("[INV-pg-sandbox-8] a command's own exit 4 is reported as 1, never as the sandbox's verified-partial", gate, () => {
  const out = runNode(WITH_PG, ["--", "sh", "-c", "psql -XAtc 'select 1' >/dev/null && exit 4"], { env: cleanEnv() });
  assert.equal(out.status, 1, out.stderr);
  assert.notEqual(legStatus(out.status), "verified-partial");
  assert.match(out.stderr, /^with-pg: the command exited 4, which with-pg reserves for FND-E060/m);
  assert.doesNotMatch(out.stderr, /^FND-E060/m, "Postgres was up: no sandbox error is printed");
});

test("[INV-pg-sandbox-4] the cluster is removed after a failing command and its exit code is passed through", gate, () => {
  const out = runNode(WITH_PG, ["--", "sh", "-c", "printf '%s\\n' \"$FOUNDRY_PG_DIR\"; exit 3"], { env: cleanEnv() });
  assert.equal(out.status, 3);
  const dir = firstLine(out.stdout);
  assert.ok(dir.startsWith(`${SANDBOX_ROOT}/run-`));
  assert.equal(existsSync(dir), false);
  assert.deepEqual(processesUsing(dir), []);
});

test("[INV-pg-sandbox-4] a command killed by a signal, or interrupted with-pg, still removes the cluster", gate, async () => {
  const killed = runNode(WITH_PG, ["--", "sh", "-c", "printf '%s\\n' \"$FOUNDRY_PG_DIR\"; kill -KILL $$"], { env: cleanEnv() });
  assert.equal(killed.status, 137);
  assert.equal(existsSync(firstLine(killed.stdout)), false);

  const run = withPgAsync(["--", "sh", "-c", "printf '%s\\n' \"$FOUNDRY_PG_DIR\"; exec sleep 60"], cleanEnv());
  assert.ok(await eventually(() => run.output().includes("\n"), 30000), "the command started");
  run.child.kill("SIGTERM");
  const result = await run.done;
  const dir = firstLine(result.stdout);
  assert.equal(result.status, 128 + 15);
  assert.ok(dir.startsWith(`${SANDBOX_ROOT}/run-`), result.stderr);
  assert.equal(existsSync(dir), false);
  assert.deepEqual(processesUsing(dir), []);
});

test("[INV-pg-sandbox-5] when with-pg itself is SIGKILLed, the watcher removes the cluster within seconds", gate, async () => {
  const run = withPgAsync(["--id", "killed", "--", "sh", "-c", "printf '%s %s\\n' \"$FOUNDRY_PG_DIR\" $$; exec sleep 60"], cleanEnv());
  assert.ok(await eventually(() => run.output().includes("\n"), 30000), "the command reported its sandbox");
  const [dir = "", orphan = ""] = firstLine(run.output()).split(" ");
  assert.ok(dir.startsWith(`${SANDBOX_ROOT}/killed-`));
  run.child.kill("SIGKILL");
  await run.exited;
  try {
    // the orphaned command keeps running: the watcher must stop the server and remove the directory regardless
    assert.ok(await eventually(() => !existsSync(dir), 30000), "directory removed");
    assert.ok(await eventually(() => processesUsing(dir).length === 0, 10000), `no process left: ${processesUsing(dir).join("; ")}`);
  } finally {
    process.kill(Number(orphan), "SIGKILL"); // only the sleep this test started
    if (existsSync(dir)) runNode(STOP, [dir], { env: cleanEnv() }); // never leave a cluster behind, even when this fails
  }
});

test("start.mjs prints shell lines a script can eval, and stop.mjs removes the cluster and its watcher", gate, () => {
  const owner = spawn("sleep", ["60"], { stdio: "ignore" });
  try {
    const started = runNode(START, ["--id", "startstop", "--owner-pid", String(owner.pid)], { env: cleanEnv() });
    assert.equal(started.status, 0, started.stderr);
    const script = `${started.stdout}psql "$${URL_ENV}" -XAtc 'select 40 + 2'`;
    const used = spawnSync("bash", ["-c", script], { encoding: "utf8", env: cleanEnv() });
    assert.equal(used.stdout.trim(), "42", used.stderr);
    const dir = /FOUNDRY_PG_DIR='([^']+)'/.exec(started.stdout)?.[1] ?? "";
    const marker = JSON.parse(readFileSync(join(dir, "sandbox.json"), "utf8"));
    assert.equal(marker.owner_pid, owner.pid);
    const ownerStart = startTime(owner.pid);
    assert.ok(typeof ownerStart === "number", "the owner's start time can be read");
    assert.equal(marker.owner_start, ownerStart, "the marker records the owner's start time");
    assert.ok(Number.isSafeInteger(marker.starter_start), "the marker records the starting process's start time");
    const watcherArgs = readFileSync(`/proc/${marker.watcher_pid}/cmdline`, "utf8").split("\0").filter(Boolean);
    assert.ok(watcherArgs.at(-4)?.endsWith("reaper.mjs"), "the marker names the watcher");
    assert.deepEqual(watcherArgs.slice(-3), [dir, String(owner.pid), String(ownerStart)], "the watcher carries the owner's pid and start time");
    const stopped = runNode(STOP, [dir], { env: cleanEnv() });
    assert.equal(stopped.status, 0, stopped.stderr);
    assert.equal(existsSync(dir), false);
    assert.deepEqual(processesUsing(dir), [], "the server and the watcher are gone");
  } finally {
    owner.kill();
  }
});

test("stop.mjs --stale removes a sandbox whose owner and watcher are both gone, and keeps a live one", gate, async () => {
  const deadOwner = spawn("sleep", ["60"], { stdio: "ignore" });
  const liveOwner = spawn("sleep", ["60"], { stdio: "ignore" });
  const live = runNode(START, ["--id", "stalelive", "--owner-pid", String(liveOwner.pid), "--json"], { env: cleanEnv() });
  const dead = runNode(START, ["--id", "staledead", "--owner-pid", String(deadOwner.pid), "--json"], { env: cleanEnv() });
  const liveBox = JSON.parse(live.stdout);
  const deadBox = JSON.parse(dead.stdout);
  try {
    process.kill(deadBox.watcherPid, "SIGKILL"); // a crashed watcher: only --stale can clean up now
    deadOwner.kill("SIGKILL");
    await eventually(() => deadOwner.exitCode !== null || deadOwner.signalCode !== null, 5000);
    const out = runNode(STOP, ["--stale", "--json"], { env: cleanEnv() });
    assert.equal(out.status, 0, out.stderr);
    assert.ok(JSON.parse(out.stdout).stopped.some((/** @type {{ dir: string }} */ r) => r.dir === deadBox.dir));
    assert.equal(existsSync(deadBox.dir), false);
    assert.deepEqual(processesUsing(deadBox.dir), []);
    assert.ok(existsSync(liveBox.dir), "a sandbox whose owner is alive is kept");
  } finally {
    liveOwner.kill("SIGKILL");
    deadOwner.kill("SIGKILL");
    assert.ok(await eventually(() => !existsSync(liveBox.dir), 30000), "the live sandbox's watcher removes it once its owner goes");
  }
});
