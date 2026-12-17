// Process identity for teardown. A pid file or a marker names a pid, but pids are reused (pid_max is often 32768), so
// nothing is signalled until /proc confirms the process is the one the file meant. Linux only, like the rest of the tool.
import { spawnSync } from "node:child_process";
import { readFileSync, readlinkSync, realpathSync } from "node:fs";
import { basename } from "node:path";

/** @param {unknown} pid */
export function isAlive(pid) {
  if (typeof pid !== "number" || !Number.isInteger(pid) || pid <= 0) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return /** @type {NodeJS.ErrnoException} */ (error).code === "EPERM";
  }
}

/**
 * Is pid the postmaster of dataDir? A postmaster runs the postgres binary with the data directory as its working
 * directory. A stale postmaster.pid (crash, OOM kill, restart with /tmp kept) can name a pid that now belongs to an
 * unrelated process or to another cluster's server: that answers false, and teardown signals nothing.
 * When /proc cannot be read the answer is false too: never signal what cannot be identified.
 * @param {unknown} pid @param {string} dataDir
 */
export function isPostmasterOf(pid, dataDir) {
  if (!isAlive(pid)) return false;
  try {
    if (basename(readlinkSync(`/proc/${pid}/exe`).replace(/ \(deleted\)$/, "")) !== "postgres") return false;
    return realpathSync(`/proc/${pid}/cwd`) === realpathSync(dataDir);
  } catch {
    return false;
  }
}

/**
 * When the process started, in clock ticks since boot (/proc/<pid>/stat field 22), or null when it cannot be read.
 * A pid and its start time together name one process: a reused pid has a later start time.
 * @param {unknown} pid
 */
export function startTime(pid) {
  if (typeof pid !== "number" || !Number.isInteger(pid) || pid <= 0) return null;
  try {
    const stat = readFileSync(`/proc/${pid}/stat`, "utf8");
    // the command name (field 2) may hold spaces and parentheses: the fields after it start past the last ')'
    const value = Number(stat.slice(stat.lastIndexOf(")") + 2).split(" ")[19]);
    return Number.isSafeInteger(value) ? value : null;
  } catch {
    return null;
  }
}

/**
 * Is the process that was pid when started still running? With a recorded start time the pid must still carry it
 * (pids are reused); without one (a marker written before start times were recorded) liveness alone answers. A live
 * pid whose start time cannot be read (hidepid, a read error) answers true: what cannot be identified is kept.
 * @param {unknown} pid @param {unknown} started @param {(pid: unknown) => number | null} [readStart]
 */
export function isSameProcess(pid, started, readStart = startTime) {
  if (!isAlive(pid)) return false;
  if (typeof started !== "number") return true;
  const now = readStart(pid);
  return now === null || now === started;
}

/** Is pid the live watcher of dir? Checked by its command line, because pids are reused. @param {unknown} pid @param {string} dir */
export function isWatcherOf(pid, dir) {
  if (!isAlive(pid)) return false;
  try {
    const args = readFileSync(`/proc/${pid}/cmdline`, "utf8").split("\0");
    return args.some((arg) => arg.endsWith("reaper.mjs")) && args.includes(dir);
  } catch {
    return false;
  }
}

/** Poll until check() turns false or ms pass; answers whether it did. @param {() => boolean} check @param {number} ms */
export function waitUntilGone(check, ms) {
  const until = Date.now() + ms;
  while (check() && Date.now() < until) spawnSync("sleep", ["0.1"]);
  return !check();
}

/**
 * Is a marked sandbox left over by a killed or crashed run? Never while its watcher or the process that is starting it
 * runs (a sandbox mid-initdb has no server yet); otherwise when its owner process is gone or its server is not
 * running. Owner and starter are compared by pid and start time, so a reused pid keeps nothing alive.
 * @param {Record<string, unknown>} marker @param {string} dir @param {() => boolean} serverRunning
 */
export function isLeftOver(marker, dir, serverRunning) {
  if (isWatcherOf(marker.watcher_pid, dir) || isSameProcess(marker.starter_pid, marker.starter_start)) return false;
  const ownerGone = Number.isInteger(marker.owner_pid) && !isSameProcess(marker.owner_pid, marker.owner_start);
  return ownerGone || !serverRunning();
}
