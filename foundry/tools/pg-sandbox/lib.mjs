// pg-sandbox core: a throwaway Postgres 16 cluster per run, started as the postgres user (initdb refuses root), with
// its own data directory and socket directory under /tmp/foundry-pg and its own port. Zero dependencies; every call
// is synchronous so a CLI can tear down in an exit path. The cluster listens on its unix socket only.
import { spawn, spawnSync } from "node:child_process";
import {
  accessSync, chmodSync, chownSync, constants, existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, readdirSync,
  realpathSync, rmSync, writeFileSync,
} from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { isLeftOver, isPostmasterOf, isWatcherOf, startTime, waitUntilGone } from "./proc.mjs";

export { isAlive, isLeftOver, isSameProcess, startTime } from "./proc.mjs";

export const SANDBOX_ROOT = "/tmp/foundry-pg";
export const DEFAULT_BINDIR = "/usr/lib/postgresql/16/bin";
export const BINDIR_ENV = "FOUNDRY_PG_BINDIR";
export const URL_ENV = "FOUNDRY_PG_URL";
export const DIR_ENV = "FOUNDRY_PG_DIR";
export const REQUIRE_ENV = "FOUNDRY_REQUIRE_PG";
export const MARKER = "sandbox.json";
export const TOOL = "foundry-pg-sandbox";
export const EXIT = Object.freeze({ ok: 0, failed: 1, usage: 2, environment: 4 });
const MAJOR = 16;
const RUN_AS = "postgres";
const SUPERUSER = "postgres";
const ID_PATTERN = /^[a-z0-9][a-z0-9-]{0,39}$/;
const DIR_PATTERN = /^[a-z0-9][a-z0-9-]{0,39}-[A-Za-z0-9]{6}$/;
const HERE = dirname(fileURLToPath(import.meta.url));

/** A refusal with a stable code, one cause line and one Fix: line (FRAMEWORK-SPEC 5.1). Never carries a secret. */
export class SandboxError extends Error {
  /** @param {string} code @param {number} exit @param {string} detail @param {string} fix */
  constructor(code, exit, detail, fix) {
    super(detail);
    this.name = "SandboxError";
    this.code = code;
    this.exit = exit;
    this.fix = fix;
  }
}

/** @param {string} detail @param {string} fix */
export const unavailable = (detail, fix) => new SandboxError("FND-E060", EXIT.environment, detail, fix);
/** @param {string} detail @param {string} fix */
export const usage = (detail, fix) => new SandboxError("FND-E001", EXIT.usage, detail, fix);

/** The two stderr lines for an error: `FND-Exxx cause.` and `Fix: ...`. @param {unknown} error */
export function describeError(error) {
  if (error instanceof SandboxError) {
    const title = error.code === "FND-E060" ? "Postgres sandbox unavailable" : "Usage error";
    return `${error.code} ${title}: ${error.message}.\nFix: ${error.fix}\n`;
  }
  const kind = error instanceof Error ? error.name : typeof error;
  return `FND-E060 Postgres sandbox unavailable: unexpected ${kind}.\nFix: rerun; if it repeats, run node tools/pg-sandbox/stop.mjs --stale\n`;
}

/**
 * How a dependent's real-Postgres leg is recorded from with-pg's exit code: 4 means the sandbox could not run (the
 * leg is verified-partial, never a pass), 0 is a pass, anything else is a failure of the wrapped command. with-pg
 * never passes a command's own 4 through (see commandExit), so 4 is unambiguous.
 * @param {number | null} exitCode
 * @returns {"pass" | "verified-partial" | "fail"}
 */
export function legStatus(exitCode) {
  if (exitCode === EXIT.ok) return "pass";
  if (exitCode === EXIT.environment) return "verified-partial";
  return "fail";
}

/**
 * with-pg's exit code once the command has finished: the command's own code (128 + signal number when it was killed),
 * except 4, which is reserved for "the sandbox could not start and the command did not run" (FND-E060). A command
 * that exits 4 itself (pytest's code for a usage error or a missing file) is reported as 1, and so is a passing
 * command whose cluster could not be removed: neither may read as verified-partial.
 * @param {{ code: number | null, signalNumber: number, cleaned: boolean }} finished
 * @returns {{ exit: number, note: string | null }}
 */
export function commandExit({ code, signalNumber, cleaned }) {
  const own = code ?? 128 + signalNumber;
  if (own === EXIT.environment) {
    return { exit: EXIT.failed, note: `the command exited ${EXIT.environment}, which with-pg reserves for FND-E060 (sandbox unavailable); reporting ${EXIT.failed}` };
  }
  if (!cleaned && own === EXIT.ok) return { exit: EXIT.failed, note: "the command passed but its cluster could not be removed; reporting 1" };
  return { exit: own, note: null };
}

/** A short name for the run, safe in a path. @param {string | undefined} id */
export function checkId(id) {
  const value = id ?? "run";
  if (!ID_PATTERN.test(value)) throw usage(`--id must be 1 to 40 of a-z, 0-9 and '-', starting with a letter or digit`, "pass an id such as --id db-client");
  return value;
}

/** @param {string} bindir */
function postgresMajor(bindir) {
  const out = spawnSync(join(bindir, "postgres"), ["--version"], { encoding: "utf8", timeout: 10000 });
  const match = /\(PostgreSQL\) (\d+)/.exec(out.stdout ?? "");
  return match ? Number(match[1]) : null;
}

/** @param {string} name */
function idOf(name) {
  const out = spawnSync("id", [name], { encoding: "utf8" });
  const ids = out.status === 0 ? /uid=(\d+)\S* gid=(\d+)/.exec(out.stdout) : null;
  return ids ? { uid: Number(ids[1]), gid: Number(ids[2]) } : null;
}

/**
 * What a cluster needs on this machine, checked without starting anything. Throws FND-E060 (exit 4) with a Fix line.
 * @param {NodeJS.ProcessEnv} [env]
 * @returns {{ bindir: string, runAs: { uid: number, gid: number } | null }}
 */
export function preflight(env = process.env) {
  const bindir = env[BINDIR_ENV] || DEFAULT_BINDIR;
  for (const name of ["initdb", "pg_ctl", "postgres"]) {
    try {
      accessSync(join(bindir, name), constants.X_OK);
    } catch {
      throw unavailable(`the Postgres ${MAJOR} binaries are not installed (${name} is missing from ${bindir})`,
        `install the PostgreSQL ${MAJOR} server package (initdb, pg_ctl, postgres) or set ${BINDIR_ENV} to its bin directory; until then the real-Postgres leg is verified-partial`);
    }
  }
  const major = postgresMajor(bindir);
  if (major !== MAJOR) {
    throw unavailable(`${bindir} holds Postgres ${major ?? "of an unknown version"}, not ${MAJOR}`,
      `point ${BINDIR_ENV} at a PostgreSQL ${MAJOR} bin directory`);
  }
  if (process.getuid?.() !== 0) return { bindir, runAs: null };
  const runAs = idOf(RUN_AS);
  if (!runAs) throw unavailable(`running as root needs the '${RUN_AS}' system user, and it does not exist`, `create it (useradd --system ${RUN_AS}) or run as an ordinary user`);
  if (spawnSync("runuser", ["--help"], { stdio: "ignore" }).error) {
    throw unavailable("running as root needs runuser to start initdb as another user, and it is not on PATH", "install util-linux (runuser) or run as an ordinary user");
  }
  return { bindir, runAs };
}

/**
 * Why a directory may not serve as the sandbox root, or null: it must be a real directory (lstat, not a link) owned by
 * uid or root and writable by nobody else, or another user could plant or swap sandbox directories under it.
 * @param {import("node:fs").Stats} stat @param {number} uid
 */
export function rootProblem(stat, uid) {
  if (!stat.isDirectory() || stat.isSymbolicLink() || (stat.uid !== uid && stat.uid !== 0)) return "is not a directory owned by this user or root";
  if ((stat.mode & 0o022) !== 0) return `is writable by group or others (mode ${(stat.mode & 0o7777).toString(8)})`;
  return null;
}

/** The sandbox root (SANDBOX_ROOT unless a test names another): created if missing, refused when rootProblem names a problem. */
export function sandboxRoot(root = SANDBOX_ROOT) {
  mkdirSync(root, { recursive: true, mode: 0o755 });
  const problem = rootProblem(lstatSync(root), process.getuid?.() ?? 0);
  if (problem) throw unavailable(`${root} ${problem}`, `chmod 755 ${root} if it is a directory owned by this user or root, otherwise remove it; then rerun`);
  return root;
}

/** A free TCP port on the loopback: the socket file is named after it, so two runs never share a port. */
export function freePort() {
  const script = "const s=require('node:net').createServer();s.listen(0,'127.0.0.1',()=>{process.stdout.write(String(s.address().port));s.close()});s.on('error',()=>process.exit(1))";
  const out = spawnSync(process.execPath, ["-e", script], { encoding: "utf8", timeout: 10000 });
  const port = Number(out.stdout);
  if (out.status !== 0 || !Number.isInteger(port) || port <= 0) {
    throw unavailable("no free local port could be reserved", "free a local port (or stop leftover clusters with node tools/pg-sandbox/stop.mjs --stale) and rerun");
  }
  return port;
}

/**
 * Run a Postgres binary as the cluster's owner: through runuser when root, directly otherwise. The environment is
 * rebuilt, so an outer PGDATA, PGPORT or PGHOST can never steer initdb or pg_ctl.
 * @param {{ bindir: string, runAs: { uid: number, gid: number } | null }} host
 * @param {string} cwd @param {string} name @param {string[]} args
 */
function runAsOwner(host, cwd, name, args) {
  const bin = join(host.bindir, name);
  const [command, argv] = host.runAs ? ["runuser", ["-u", RUN_AS, "--", bin, ...args]] : [bin, args];
  const env = { PATH: process.env.PATH ?? "/usr/bin:/bin", LANG: "C.UTF-8", TZ: "UTC" };
  return spawnSync(command, argv, { cwd, env, encoding: "utf8", timeout: 120000, stdio: ["ignore", "pipe", "pipe"] });
}

/** @param {{ stdout?: string | null, stderr?: string | null }} out */
const tail = (out) => `${out.stdout ?? ""}${out.stderr ?? ""}`.trim().split("\n").slice(-3).join(" | ");

/** The connection URL: unix socket directory, port, user and database all in the URL, so it works with no PG* set. */
/** @param {string} dir @param {number} port */
export const urlFor = (dir, port) => `postgresql://${SUPERUSER}@/postgres?host=${encodeURIComponent(dir)}&port=${port}`;

/** @param {string} dir */
function readMarker(dir) {
  try {
    const marker = JSON.parse(readFileSync(join(dir, MARKER), "utf8"));
    return marker && marker.tool === TOOL ? marker : null;
  } catch {
    return null;
  }
}

/**
 * The guard in front of every stop and removal: the path must be a real directory directly under the sandbox root,
 * named like a sandbox run, and carry the marker this tool writes. Anything else is refused and left untouched.
 * A well-formed path that no longer exists answers marker null (already removed).
 * @param {string} input
 * @returns {{ dir: string, marker: Record<string, unknown> | null }}
 */
export function assertSandboxDir(input) {
  const dir = resolve(input);
  if (dirname(dir) !== SANDBOX_ROOT) throw usage(`${dir} is not a sandbox directory (it is not directly under ${SANDBOX_ROOT})`, "pass the FOUNDRY_PG_DIR that start.mjs printed");
  if (!DIR_PATTERN.test(basename(dir))) throw usage(`${dir} is not named like a sandbox run`, "pass the FOUNDRY_PG_DIR that start.mjs printed");
  let stat;
  try {
    stat = lstatSync(dir);
  } catch {
    return { dir, marker: null };
  }
  if (stat.isSymbolicLink() || !stat.isDirectory() || realpathSync(dir) !== dir) throw usage(`${dir} is a link or not a directory`, "remove it by hand after checking it");
  const marker = readMarker(dir);
  if (!marker) throw usage(`${dir} has no ${MARKER} written by this tool`, "remove it by hand after checking it");
  return { dir, marker };
}

/** @param {string} dataDir */
function postmasterPid(dataDir) {
  try {
    const pid = Number(readFileSync(join(dataDir, "postmaster.pid"), "utf8").split("\n")[0]);
    return Number.isInteger(pid) && pid > 0 ? pid : null;
  } catch {
    return null;
  }
}

/**
 * Stop the cluster in a sandbox directory and remove the directory. Idempotent. Throws FND-E060 when a server
 * process survives every stop mode (the directory is then kept so a later stop can retry).
 * @param {string} input
 * @param {{ bindir: string, runAs: { uid: number, gid: number } | null }} [host]
 */
export function teardown(input, host) {
  const { dir, marker } = assertSandboxDir(input);
  if (marker === null) return { dir, stopped: false };
  const data = join(dir, "data");
  const pid = postmasterPid(data);
  // postmaster.pid outlives a crashed server, and its pid may now be another process (another agent's, or another
  // sandbox's postmaster that pg_ctl as postgres could stop): signal it only while it is provably this cluster's.
  const ours = () => isPostmasterOf(pid, data);
  const running = ours();
  if (running) {
    const owner = host ?? hostForTeardown();
    for (const mode of ["fast", "immediate"]) {
      if (!ours()) break;
      runAsOwner(owner, dir, "pg_ctl", ["-D", data, "-m", mode, "-w", "-t", "20", "stop"]);
      if (waitUntilGone(ours, 5000)) break;
    }
    if (ours()) {
      try {
        process.kill(/** @type {number} */ (pid), "SIGKILL");
      } catch { /* already gone */ }
      if (!waitUntilGone(ours, 5000)) throw unavailable(`the server of ${dir} (pid ${pid}) did not stop`, `kill ${pid} and rerun stop.mjs`);
    }
  }
  rmSync(dir, { recursive: true, force: true });
  stopWatcher(marker.watcher_pid, dir);
  return { dir, stopped: running };
}

/** End the watcher of a removed sandbox. @param {unknown} pid @param {string} dir */
function stopWatcher(pid, dir) {
  if (pid === process.pid || !isWatcherOf(pid, dir)) return;
  try {
    process.kill(/** @type {number} */ (pid), "SIGTERM");
  } catch { /* already gone */ }
}

function hostForTeardown() {
  try {
    return preflight();
  } catch {
    return { bindir: process.env[BINDIR_ENV] || DEFAULT_BINDIR, runAs: process.getuid?.() === 0 ? idOf(RUN_AS) : null };
  }
}

/**
 * Start a cluster. Returns its directory, port, URL and server pid. With ownerPid, a detached watcher removes the
 * cluster as soon as that process is gone, so a killed caller leaves nothing behind.
 * @param {{ id?: string | undefined, ownerPid?: number | null, env?: NodeJS.ProcessEnv }} [options]
 */
export function startSandbox(options = {}) {
  const id = checkId(options.id);
  const host = preflight(options.env ?? process.env);
  const root = sandboxRoot();
  const port = freePort();
  const dir = mkdtempSync(join(root, `${id}-`));
  const url = urlFor(dir, port);
  const ownerPid = options.ownerPid ?? null;
  // owner and starter are recorded by pid and start time, so a reused pid is never taken for them (isLeftOver)
  const marker = {
    tool: TOOL, version: 1, id, dir, port, owner_pid: ownerPid, owner_start: startTime(ownerPid), starter_pid: process.pid,
    starter_start: startTime(process.pid), watcher_pid: /** @type {number | null} */ (null), created_at: new Date().toISOString(), url,
  };
  const writeMarker = () => writeFileSync(join(dir, MARKER), `${JSON.stringify(marker, null, 2)}\n`);
  writeMarker();
  chmodSync(dir, 0o700);
  if (host.runAs) chownSync(dir, host.runAs.uid, host.runAs.gid);
  try {
    const watcherPid = ownerPid === null ? null : spawnWatcher(dir, ownerPid, marker.owner_start);
    marker.watcher_pid = watcherPid;
    writeMarker();
    const data = join(dir, "data");
    const init = runAsOwner(host, dir, "initdb", ["-D", data, "-U", SUPERUSER, "-E", "UTF8", "--locale=C.UTF-8", "--auth=trust", "--no-sync", "--no-instructions"]);
    if (init.status !== 0) throw unavailable(`initdb failed (${tail(init)})`, "check that /tmp has free space and the C.UTF-8 locale exists, then rerun");
    const options_ = `-p ${port} -k ${dir} -c listen_addresses='' -c unix_socket_permissions=0700 -c fsync=off -c synchronous_commit=off -c full_page_writes=off -c shared_buffers=32MB`;
    const start = runAsOwner(host, dir, "pg_ctl", ["-D", data, "-l", join(dir, "postgres.log"), "-w", "-t", "60", "-s", "-o", options_, "start"]);
    const pid = postmasterPid(data);
    if (start.status !== 0 || pid === null) throw unavailable(`the server did not start (${tail(start) || "see postgres.log"})`, "check for leftover clusters with node tools/pg-sandbox/stop.mjs --stale, then rerun");
    return { id, dir, port, url, pid, ownerPid, watcherPid };
  } catch (error) {
    try {
      teardown(dir, host);
    } catch { /* the original error is the one to report */ }
    throw error;
  }
}

/** @param {string} dir @param {number} ownerPid @param {number | null} ownerStart */
function spawnWatcher(dir, ownerPid, ownerStart) {
  const args = [join(HERE, "reaper.mjs"), dir, String(ownerPid), ...(ownerStart === null ? [] : [String(ownerStart)])];
  const child = spawn(process.execPath, args, { detached: true, stdio: "ignore" });
  child.unref();
  return child.pid ?? null;
}

/**
 * What a killed or crashed run left behind (isLeftOver): marked sandboxes whose owner process is gone, or whose server
 * is not running (a crash, or start.mjs without --owner-pid and a dead server). A sandbox whose watcher is alive is left
 * to it, so --stale never races a watcher's own teardown, and one whose starting process is alive may still be starting.
 * It covers the whole shared root: every agent's leftovers, not only this caller's.
 */
export function staleDirs() {
  if (!existsSync(SANDBOX_ROOT)) return [];
  return readdirSync(SANDBOX_ROOT)
    .filter((name) => DIR_PATTERN.test(name))
    .map((name) => join(SANDBOX_ROOT, name))
    .filter((dir) => {
      const marker = readMarker(dir);
      const data = join(dir, "data");
      return marker !== null && isLeftOver(marker, dir, () => isPostmasterOf(postmasterPid(data), data));
    });
}

/**
 * Does an outer variable's name say it holds a database? PG*, DATABASE_URL/_URI, *_DATABASE_URL/_URI, DATABASE_URL_*,
 * DATABASE_*_URL, POSTGRES_*, POSTGRESQL_*, [*_]DB_URL, [*_]DIRECT_URL; case-insensitive but for PG*. Names alone never
 * close the class (every host invents one), so childEnv also judges the value (reachesADatabase). @param {string} key
 */
export function namesADatabase(key) {
  if (key.startsWith("PG")) return true;
  const upper = key.toUpperCase();
  return upper === "DATABASE_URL" || upper.endsWith("_DATABASE_URL") || upper.startsWith("DATABASE_URL_")
    || (upper.startsWith("DATABASE_") && upper.endsWith("_URL")) || upper === "DATABASE_URI" || upper.endsWith("_DATABASE_URI")
    || upper.startsWith("POSTGRES_") || upper.startsWith("POSTGRESQL_") || upper === "DB_URL" || upper.endsWith("_DB_URL")
    || upper === "DIRECT_URL" || upper.endsWith("_DIRECT_URL");
}

/**
 * Does an outer variable's value reach a Postgres database, whatever its name? A URL whose trimmed value starts with
 * postgres:// or postgresql:// (any case), or a libpq keyword conninfo: host= or hostaddr= together with dbname= or port=.
 * @param {unknown} value
 */
export function reachesADatabase(value) {
  if (typeof value !== "string") return false;
  const text = value.trim().toLowerCase();
  if (text.startsWith("postgres://") || text.startsWith("postgresql://")) return true;
  return /(?:^|\s)(?:host|hostaddr)\s*=/.test(text) && /(?:^|\s)(?:dbname|port)\s*=/.test(text);
}

/**
 * The environment for a command run against the sandbox: every outer variable whose name (namesADatabase) or value
 * (reachesADatabase) points at a database removed, so no outer URL, PGSERVICE or PGPASSWORD can redirect a client;
 * FOUNDRY_PG_URL and DATABASE_URL set to the sandbox; the libpq variables set to the sandbox, so `psql ""` reaches it
 * too; FOUNDRY_REQUIRE_PG=1 unless the caller chose a value.
 * @param {NodeJS.ProcessEnv} outer
 * @param {{ dir: string, port: number, url: string }} sandbox
 */
export function childEnv(outer, sandbox) {
  /** @type {NodeJS.ProcessEnv} */
  const env = {};
  for (const [key, value] of Object.entries(outer)) {
    if (!namesADatabase(key) && !reachesADatabase(value)) env[key] = value;
  }
  env[URL_ENV] = sandbox.url;
  env.DATABASE_URL = sandbox.url;
  env[DIR_ENV] = sandbox.dir;
  env.PGHOST = sandbox.dir;
  env.PGPORT = String(sandbox.port);
  env.PGUSER = SUPERUSER;
  env.PGDATABASE = "postgres";
  if (outer[REQUIRE_ENV] === undefined) env[REQUIRE_ENV] = "1";
  return env;
}
