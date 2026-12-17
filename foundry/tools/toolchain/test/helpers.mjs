// Shared helpers for the toolchain tests. FOUNDRY_ROOT is derived from this file's place, so the mutation probes can
// run the very same tests against a scratch copy of the tree.
import { spawn, spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

export const TOOLCHAIN = dirname(dirname(fileURLToPath(import.meta.url)));
export const FOUNDRY_ROOT = dirname(dirname(TOOLCHAIN));
export const RUN_HEAVY = join(TOOLCHAIN, "run-heavy");
export const BIN = join(FOUNDRY_ROOT, "node_modules", ".bin");
export const readJson = (file) => JSON.parse(readFileSync(file, "utf8"));
export const read = (file) => readFileSync(file, "utf8");

/** The environment a child sees: never inside another node:test run, and without the governor's test settings. The
 * nesting marker FOUNDRY_HEAVY_HELD stays, so a heavy job a test starts runs inside the budget of a governed test run
 * (a test that moves the lock files with FOUNDRY_HEAVY_DIR is not nested: the marker names another pool there). */
export function cleanEnv(extra = {}) {
  const env = { ...process.env };
  for (const key of Object.keys(env)) {
    if (key.startsWith("NODE_TEST") || (key.startsWith("FOUNDRY_HEAVY_") && key !== "FOUNDRY_HEAVY_HELD")) delete env[key];
  }
  return { ...env, ...extra };
}

/** Synchronous run that returns status, stdout and stderr as text. */
export function run(command, args, options = {}) {
  const result = spawnSync(command, args, { encoding: "utf8", maxBuffer: 64 << 20, cwd: FOUNDRY_ROOT, ...options, env: options.env ?? cleanEnv() });
  return { status: result.status, signal: result.signal, stdout: result.stdout ?? "", stderr: result.stderr ?? "", out: `${result.stdout ?? ""}${result.stderr ?? ""}` };
}

/** Asynchronous run (so several can overlap). Resolves with the same shape as run(). */
export function runAsync(command, args, options = {}) {
  return new Promise((resolve) => {
    const child = spawn(command, args, { cwd: FOUNDRY_ROOT, ...options, env: options.env ?? cleanEnv() });
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (chunk) => (stdout += chunk));
    child.stderr.on("data", (chunk) => (stderr += chunk));
    child.on("close", (status, signal) => resolve({ status, signal, stdout, stderr, out: stdout + stderr, pid: child.pid }));
  });
}

/** Run a tool of the root toolchain through the governor, as every builder is asked to. */
export const heavy = (command, args, options = {}) => run(RUN_HEAVY, [command, ...args], options);

export const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
