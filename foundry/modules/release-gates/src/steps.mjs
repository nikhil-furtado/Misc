// Gate steps are data: `gate.config.json` (or `.mjs`), or the well-known package.json scripts when no config exists.
import { existsSync, readFileSync } from "node:fs";
import { dirname, isAbsolute, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

export class UsageError extends Error {}

const STEP_KEYS = new Set(["id", "cmd", "rerun", "blocking", "retry", "timeoutSec", "cwd", "needs"]);
const ID = /^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/;
const DEFAULT_SCRIPTS = ["typecheck", "lint", "test", "build"];
export const DEFAULT_TIMEOUT_SEC = 1800;
const INTEGRITY_BIN = join(dirname(fileURLToPath(import.meta.url)), "..", "bin", "integrity.mjs");

const isCmd = (c) => (typeof c === "string" && c.trim() !== "") || (Array.isArray(c) && c.length > 0 && c.every((x) => typeof x === "string") && c[0] !== "");

/** Validate raw step records; unknown keys, duplicate or unsafe ids and bad values are usage errors. */
export function normaliseSteps(raw) {
  if (!Array.isArray(raw) || raw.length === 0) throw new UsageError("steps must be a non-empty array");
  const seen = new Set();
  return raw.map((s, i) => {
    const at = `steps[${i}]`;
    if (!s || typeof s !== "object" || Array.isArray(s)) throw new UsageError(`${at} is not an object`);
    const unknown = Object.keys(s).filter((k) => !STEP_KEYS.has(k));
    if (unknown.length) throw new UsageError(`${at} has unknown keys: ${unknown.join(", ")}`);
    if (typeof s.id !== "string" || !ID.test(s.id)) throw new UsageError(`${at}.id must match ${ID}`);
    if (seen.has(s.id)) throw new UsageError(`step id "${s.id}" is used twice`);
    seen.add(s.id);
    if (!isCmd(s.cmd)) throw new UsageError(`${at}.cmd must be a command string or a non-empty argv array`);
    if (s.rerun !== undefined && !isCmd(s.rerun)) throw new UsageError(`${at}.rerun must be a command string or argv array`);
    if (s.blocking !== undefined && typeof s.blocking !== "boolean") throw new UsageError(`${at}.blocking must be true or false`);
    if (s.retry !== undefined && s.retry !== 0 && s.retry !== 1) throw new UsageError(`${at}.retry must be 0 or 1`);
    const t = s.timeoutSec ?? DEFAULT_TIMEOUT_SEC;
    if (typeof t !== "number" || !Number.isFinite(t) || t <= 0 || t > 86400) throw new UsageError(`${at}.timeoutSec must be a number of seconds from 1 to 86400`);
    if (s.cwd !== undefined && typeof s.cwd !== "string") throw new UsageError(`${at}.cwd must be a path string`);
    const needs = s.needs ?? [];
    if (!Array.isArray(needs) || !needs.every((n) => typeof n === "string" && /^[A-Za-z0-9._+-]+$/.test(n))) throw new UsageError(`${at}.needs must list executable names`);
    return { id: s.id, cmd: s.cmd, rerun: s.rerun ?? null, blocking: s.blocking !== false, retry: s.retry ?? 1, timeoutSec: t, cwd: s.cwd ?? ".", needs };
  });
}

/** Steps from package.json scripts (typecheck, lint, test, build, in that order) plus this module's integrity check. */
export function defaultSteps(root) {
  const pkgFile = join(root, "package.json");
  if (!existsSync(pkgFile)) throw new UsageError(`no gate.config.json and no package.json in ${root}`);
  let pkg;
  try { pkg = JSON.parse(readFileSync(pkgFile, "utf8")); } catch { throw new UsageError("package.json is not valid JSON"); }
  const scripts = pkg && typeof pkg.scripts === "object" && pkg.scripts ? pkg.scripts : {};
  const steps = DEFAULT_SCRIPTS.filter((n) => typeof scripts[n] === "string").map((n) => ({ id: n, cmd: ["npm", "run", "--silent", n] }));
  steps.push({ id: "integrity", cmd: [process.execPath, INTEGRITY_BIN, "--root", root] });
  return normaliseSteps(steps);
}

/** Load `{steps, outDir}` from an explicit config, gate.config.json, gate.config.mjs, or the package.json defaults. */
export async function loadGateConfig(root, configPath) {
  const candidates = configPath ? [isAbsolute(configPath) ? configPath : resolve(root, configPath)] : ["gate.config.json", "gate.config.mjs"].map((f) => join(root, f));
  const file = candidates.find((f) => existsSync(f));
  if (configPath && !file) throw new UsageError(`config file not found: ${configPath}`);
  if (!file) return { steps: defaultSteps(root), outDir: join(root, ".gate"), source: "package.json" };
  let cfg;
  if (file.endsWith(".mjs") || file.endsWith(".js")) cfg = (await import(pathToFileURL(file).href)).default;
  else {
    try { cfg = JSON.parse(readFileSync(file, "utf8")); } catch { throw new UsageError(`${file} is not valid JSON`); }
  }
  if (!cfg || typeof cfg !== "object") throw new UsageError(`${file} must export an object with steps`);
  const unknown = Object.keys(cfg).filter((k) => !["steps", "outDir", "$schema"].includes(k));
  if (unknown.length) throw new UsageError(`${file} has unknown keys: ${unknown.join(", ")}`);
  if (cfg.outDir !== undefined && typeof cfg.outDir !== "string") throw new UsageError("outDir must be a path string");
  return { steps: normaliseSteps(cfg.steps), outDir: resolve(root, cfg.outDir ?? ".gate"), source: file };
}

/** Parse "k/n" (1 <= k <= n <= 64). */
export function parseShard(text) {
  const m = /^(\d{1,2})\/(\d{1,2})$/.exec(String(text));
  const k = m ? Number(m[1]) : 0;
  const n = m ? Number(m[2]) : 0;
  if (!m || k < 1 || n < 1 || k > n || n > 64) throw new UsageError(`--shard must be k/n with 1 <= k <= n <= 64, got "${text}"`);
  return { k, n };
}

/**
 * The ids to run: `only` (unknown ids are a usage error), the k-th of n shards (steps dealt round-robin in config
 * order, so every step lands in exactly one shard), and `lastFailed` (ids that failed or could not run last time).
 */
export function selectSteps(steps, { only = null, shard = null, lastFailed = null } = {}) {
  const ids = steps.map((s) => s.id);
  if (only) {
    const unknown = only.filter((id) => !ids.includes(id));
    if (unknown.length) throw new UsageError(`unknown step ids: ${unknown.join(", ")} (known: ${ids.join(", ")})`);
  }
  return new Set(ids.filter((id, i) => (!only || only.includes(id)) && (!shard || i % shard.n === shard.k - 1) && (!lastFailed || lastFailed.has(id))));
}
