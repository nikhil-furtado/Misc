// Child processes for the gate: one command, output appended to a log file, a hard timeout that kills the
// whole process group, and a result that never rejects (a command that cannot start is a result, not a throw).
import { spawn, spawnSync } from "node:child_process";
import { closeSync, openSync } from "node:fs";

/** The path of executable `name` on PATH, or null (asked through `sh -c 'command -v'`, so no env is read here). */
export function whichExecutable(name) {
  if (typeof name !== "string" || !/^[A-Za-z0-9._+-]+$/.test(name)) return null;
  const r = spawnSync("/bin/sh", ["-c", `command -v ${name}`], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
  const path = r.status === 0 ? String(r.stdout ?? "").trim() : "";
  return path.startsWith("/") ? path : null;
}

/** True when `name` is an executable on PATH. */
export function hasExecutable(name) {
  return whichExecutable(name) !== null;
}

let shPipefail = null;
/** True when `/bin/sh` takes `-o pipefail` (busybox ash, newer dash); asked once by running it. */
export function shSupportsPipefail() {
  if (shPipefail === null) shPipefail = spawnSync("/bin/sh", ["-o", "pipefail", "-c", "true"], { stdio: "ignore" }).status === 0;
  return shPipefail;
}

/**
 * How a shell string runs: bash with `-o pipefail` when bash is installed, so `suite | tee out.txt` keeps the
 * suite's exit code; else `/bin/sh -o pipefail -c` when that sh takes it; plain `/bin/sh -c` only when neither does
 * (then a runner's own failure summary still fails the attempt). `which` and `shPipefail` are seams for tests.
 */
export function shellArgv(cmd, { which = whichExecutable, shPipefail: probe = shSupportsPipefail } = {}) {
  const bash = which("bash");
  if (bash) return [bash, ["-o", "pipefail", "-c", cmd]];
  return probe() ? ["/bin/sh", ["-o", "pipefail", "-c", cmd]] : ["/bin/sh", ["-c", cmd]];
}

/** Send SIGKILL to the process group `pgid`; quiet when the group is already gone. */
function killGroup(pgid) {
  try { process.kill(-pgid, "SIGKILL"); return true; } catch { return false; }
}

/**
 * Run `cmd` (a shell string, or an argv array run without a shell) in `cwd`, appending stdout and stderr to `logFile`.
 * The command leads its own process group: a timeout kills the whole group, and once the leader exits whatever it
 * left running in the group (a background server, a forgotten `sleep &`) is killed too, so nothing leaks into the
 * next step. Resolves `{code, signal, timedOut, spawnError}`; `spawnError` is set when the command could not start.
 */
export function runCommand(cmd, { cwd, logFile, timeoutSec }) {
  return new Promise((resolve) => {
    const fd = openSync(logFile, "a");
    let settled = false;
    let timedOut = false;
    let timer = null;
    const done = (r) => {
      if (settled) return;
      settled = true;
      if (timer) clearTimeout(timer);
      try { closeSync(fd); } catch { /* already closed */ }
      resolve({ code: null, signal: null, spawnError: null, ...r, timedOut });
    };
    const [file, args] = Array.isArray(cmd) ? [cmd[0], cmd.slice(1)] : shellArgv(cmd);
    let child;
    try {
      child = spawn(file, args, { cwd, stdio: ["ignore", fd, fd], detached: true });
    } catch (e) {
      done({ spawnError: errorCode(e) });
      return;
    }
    timer = setTimeout(() => {
      timedOut = true;
      if (!killGroup(child.pid)) child.kill("SIGKILL");
    }, Math.max(1, timeoutSec) * 1000);
    child.on("error", (e) => done({ spawnError: errorCode(e) }));
    child.on("close", (code, signal) => {
      if (child.pid) killGroup(child.pid);
      done({ code, signal });
    });
  });
}

function errorCode(e) {
  return e && typeof e === "object" && "code" in e && typeof e.code === "string" ? e.code : "SPAWN_FAILED";
}
