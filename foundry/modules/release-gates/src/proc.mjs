// Child processes for the gate: one command, output appended to a log file, a hard timeout that kills the
// whole process group, and a result that never rejects (a command that cannot start is a result, not a throw).
import { spawn, spawnSync } from "node:child_process";
import { closeSync, openSync } from "node:fs";

/** True when `name` is an executable on PATH (asked through `sh -c 'command -v'`, so no env is read here). */
export function hasExecutable(name) {
  if (typeof name !== "string" || !/^[A-Za-z0-9._+-]+$/.test(name)) return false;
  return spawnSync("/bin/sh", ["-c", `command -v ${name}`], { stdio: "ignore" }).status === 0;
}

/**
 * Run `cmd` (a shell string, or an argv array run without a shell) in `cwd`, appending stdout and stderr to `logFile`.
 * Resolves `{code, signal, timedOut, spawnError}`; `spawnError` is set when the command could not start at all.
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
    const [file, args] = Array.isArray(cmd) ? [cmd[0], cmd.slice(1)] : ["/bin/sh", ["-c", cmd]];
    let child;
    try {
      child = spawn(file, args, { cwd, stdio: ["ignore", fd, fd], detached: true });
    } catch (e) {
      done({ spawnError: errorCode(e) });
      return;
    }
    timer = setTimeout(() => {
      timedOut = true;
      try { process.kill(-child.pid, "SIGKILL"); } catch { child.kill("SIGKILL"); }
    }, Math.max(1, timeoutSec) * 1000);
    child.on("error", (e) => done({ spawnError: errorCode(e) }));
    child.on("close", (code, signal) => done({ code, signal }));
  });
}

function errorCode(e) {
  return e && typeof e === "object" && "code" in e && typeof e.code === "string" ? e.code : "SPAWN_FAILED";
}
