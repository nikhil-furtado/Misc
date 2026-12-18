// Shared test helpers: paths, CLI runners, and a process lister that only looks at the directories a test made
// (other agents may be running their own clusters on this machine at the same time).
import { spawn, spawnSync } from "node:child_process";
import { readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { preflight } from "../lib.mjs";

export const TOOL_DIR = dirname(dirname(fileURLToPath(import.meta.url)));
export const FOUNDRY_ROOT = dirname(dirname(TOOL_DIR));
export const WITH_PG = join(TOOL_DIR, "with-pg.mjs");
export const START = join(TOOL_DIR, "start.mjs");
export const STOP = join(TOOL_DIR, "stop.mjs");

/** Why a real cluster cannot run here, or null when it can. */
export function pgUnavailable() {
  try {
    preflight();
    return null;
  } catch (error) {
    return error instanceof Error ? error.message : "unknown";
  }
}

/** Options for node:test: skip with the reason when the binaries are missing (FOUNDRY_REQUIRE_PG=1 fails instead). */
export function needsPg() {
  const reason = pgUnavailable();
  if (reason && process.env.FOUNDRY_REQUIRE_PG === "1") throw new Error(`Postgres is required (FOUNDRY_REQUIRE_PG=1): ${reason}`);
  return reason ? { skip: `real Postgres leg not run (verified-partial): ${reason}` } : {};
}

/** @param {string} script @param {string[]} args @param {{ env?: NodeJS.ProcessEnv, timeout?: number }} [options] */
export function runNode(script, args, options = {}) {
  const out = spawnSync(process.execPath, [script, ...args], {
    encoding: "utf8", env: options.env ?? process.env, timeout: options.timeout ?? 120000, cwd: FOUNDRY_ROOT,
  });
  return { status: out.status, signal: out.signal, stdout: out.stdout ?? "", stderr: out.stderr ?? "" };
}

/** Run with-pg asynchronously; resolves with the exit status and output. @param {string[]} args @param {NodeJS.ProcessEnv} [env] */
export function withPgAsync(args, env = process.env) {
  const child = spawn(process.execPath, [WITH_PG, ...args], { env, cwd: FOUNDRY_ROOT, stdio: ["ignore", "pipe", "pipe"] });
  let stdout = "";
  let stderr = "";
  child.stdout.on("data", (chunk) => (stdout += chunk));
  child.stderr.on("data", (chunk) => (stderr += chunk));
  const done = new Promise((resolve) => child.on("close", (status, signal) => resolve({ status, signal, stdout, stderr })));
  const exited = new Promise((resolve) => child.on("exit", resolve));
  return {
    child,
    /** Resolves when the process has exited and its output is closed. */
    done: /** @type {Promise<{ status: number | null, signal: string | null, stdout: string, stderr: string }>} */ (done),
    /** Resolves when the process has exited, even if an orphaned grandchild still holds its output open. */
    exited,
    output: () => stdout,
  };
}

/** Processes whose command line mentions dir (servers of a cluster, its watcher). @param {string} dir */
export function processesUsing(dir) {
  const found = [];
  for (const entry of readdirSync("/proc")) {
    if (!/^\d+$/.test(entry)) continue;
    try {
      const args = readFileSync(`/proc/${entry}/cmdline`, "utf8").split("\0").join(" ");
      if (args.includes(dir)) found.push(`${entry}: ${args.trim()}`);
    } catch { /* exited while we looked */ }
  }
  return found;
}

/** Poll until check() is true or ms pass. @param {() => boolean} check @param {number} ms */
export async function eventually(check, ms) {
  const until = Date.now() + ms;
  while (Date.now() < until) {
    if (check()) return true;
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  return check();
}

/** The env of this process without any FOUNDRY_PG_* or PG* variable. */
export function cleanEnv() {
  return Object.fromEntries(Object.entries(process.env).filter(([key]) => !key.startsWith("PG") && !key.startsWith("FOUNDRY_PG")));
}
