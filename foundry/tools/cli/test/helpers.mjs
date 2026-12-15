// Shared test helpers: run the CLI as a child process or in process, copy the fixture home, snapshot a directory,
// and a loopback npm registry that serves tarballs built at test time (npm cannot read a file: registry).
import { spawn, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { main } from "../src/commands.mjs";

export const CLI_DIR = join(dirname(fileURLToPath(import.meta.url)), "..");
export const FOUNDRY = join(CLI_DIR, "..", "..");
export const BIN = join(FOUNDRY, "bin", "foundry.mjs");
export const FIXTURE_HOME = join(CLI_DIR, "test", "fixtures", "home");
export const SURVEY = join(CLI_DIR, "test", "fixtures", "survey");

const cleanEnv = (extra = {}) => {
  const env = { ...process.env };
  for (const key of Object.keys(env)) if (key.startsWith("NODE_TEST") || /^(https?|no)_proxy$/i.test(key) || key === "FOUNDRY_HOME") delete env[key];
  return { ...env, ...extra };
};

/** Run bin/foundry.mjs in a child process. */
export function cli(args, { env = {}, cwd = tmpdir(), input } = {}) {
  const r = spawnSync(process.execPath, [BIN, ...args], { env: cleanEnv(env), cwd, encoding: "utf8", input, timeout: 120000 });
  return { status: r.status, stdout: r.stdout, stderr: r.stderr };
}

/** Run the CLI in this process against a Foundry home; output is captured. */
export async function inProc(args, { home = FIXTURE_HOME, env = {}, cwd = tmpdir() } = {}) {
  let stdout = "";
  let stderr = "";
  const code = await main(args, { env: { ...env, FOUNDRY_HOME: home, FOUNDRY_SURVEY_ROOT: SURVEY, ...env }, cwd, stdout: { write: (s) => { stdout += s; } }, stderr: { write: (s) => { stderr += s; } }, ownHome: FOUNDRY });
  return { code, stdout, stderr, lines: stdout.split("\n").filter((l) => l !== "") };
}

const made = [];
export const tmp = (prefix = "foundry-cli-core-") => { const d = mkdtempSync(join(tmpdir(), prefix)); made.push(d); return d; };
export function cleanup() { for (const d of made.splice(0)) rmSync(d, { recursive: true, force: true }); }
// Temporary directories are removed when the test process ends: a per-file hook would delete the directories of a file
// that is still running when every test file is loaded into one process.
process.on("exit", cleanup);

/** A writable copy of the fixture home. */
export function copyHome() {
  const dir = join(tmp(), "home");
  cpSync(FIXTURE_HOME, dir, { recursive: true });
  return dir;
}

export const write = (root, rel, text) => { const p = join(root, rel); mkdirSync(dirname(p), { recursive: true }); writeFileSync(p, typeof text === "string" ? text : `${JSON.stringify(text, null, 2)}\n`); };
export const readJ = (root, rel) => JSON.parse(readFileSync(join(root, rel), "utf8"));

/** Sorted "path sha256" lines of every file under dir: equal snapshots mean nothing was written. */
export function snapshot(dir) {
  const out = [];
  const visit = (d) => {
    for (const e of readdirSync(d, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1))) {
      const p = join(d, e.name);
      if (e.isDirectory()) { out.push(`${relative(dir, p)}/`); visit(p); } else out.push(`${relative(dir, p)} ${createHash("sha256").update(readFileSync(p)).digest("hex")}`);
    }
  };
  visit(dir);
  return out;
}

/**
 * Loopback npm registry serving { name, version, license? } packages (npm cannot read a file: registry).
 * It runs in its own process, because the CLI is started with spawnSync and would block an in-process server, and it
 * is started synchronously so a test file can create it at load time with no before/after hook. It stops when the test
 * process exits, or when that process disappears.
 */
export function startRegistry(packages) {
  const work = tmp("foundry-reg-");
  const input = join(work, "packages.json");
  writeFileSync(input, JSON.stringify(packages));
  const child = spawn(process.execPath, [join(CLI_DIR, "test", "registry-server.mjs"), input, work, String(process.pid)], { stdio: ["ignore", "ignore", "inherit"] });
  child.unref();
  process.on("exit", () => child.kill());
  const portFile = join(work, "port.txt");
  const pause = new Int32Array(new SharedArrayBuffer(4));
  for (let waited = 0; !existsSync(portFile) && waited < 20000; waited += 25) Atomics.wait(pause, 0, 0, 25);
  if (!existsSync(portFile)) throw new Error("the loopback registry did not start");
  const url = `http://127.0.0.1:${readFileSync(portFile, "utf8").trim()}/`;
  const env = { npm_config_registry: url, npm_config_cache: join(work, "cache"), npm_config_update_notifier: "false", npm_config_fund: "false", NO_PROXY: "127.0.0.1", no_proxy: "127.0.0.1" };
  const stats = () => JSON.parse(readFileSync(join(work, "stats.json"), "utf8"));
  const state = { get requests() { return stats().requests; }, get paths() { return stats().paths; } };
  return { url, env, state };
}
