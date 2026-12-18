// Shared test helpers. Fixtures that need a secret-shaped, personal or identifying string build it here at test
// time from segments; nothing in this directory commits such a string whole.
import { spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { main } from "../guard.mjs";

export const UNIT = join(dirname(fileURLToPath(import.meta.url)), "..");
export const readJson = (p) => JSON.parse(readFileSync(p, "utf8"));
export const pattern = (name) => readJson(join(UNIT, "patterns", `${name}.json`));
export const seg = (s) => (Array.isArray(s) ? s.join("") : String(s));

/** Create a temp tree from { "rel/path": content }; returns the root. Remove it with drop(). */
export function tree(files, prefix = "guard-scan-") {
  const root = mkdtempSync(join(tmpdir(), prefix));
  for (const [rel, content] of Object.entries(files)) {
    const abs = join(root, rel);
    mkdirSync(dirname(abs), { recursive: true });
    writeFileSync(abs, content);
  }
  return root;
}
export const drop = (root) => rmSync(root, { recursive: true, force: true });

/** Run fn(root) over a temp tree and always remove it. */
export async function withTree(files, fn) {
  const root = tree(files);
  try { return await fn(root); } finally { drop(root); }
}

const GENERATED = new Set(["denylist.json", "denylist.extra.txt"]);
/**
 * A scratch copy of this unit at <tmp>/tools/scanners, without any generated denylist. The read-only survey index and
 * the CLI sources are linked in only when asked, so a test can run the guard of a checkout that has no survey.
 * run(args) runs the copy's guard.mjs as a child process. Remove it with drop(root).
 */
export function scratchUnit({ survey = false, cli = false } = {}) {
  const root = mkdtempSync(join(tmpdir(), "guard-unit-"));
  const unit = join(root, "tools", "scanners");
  mkdirSync(unit, { recursive: true });
  cpSync(UNIT, unit, { recursive: true, filter: (src) => !GENERATED.has(basename(src)) });
  const link = (from, to) => { if (existsSync(from)) { mkdirSync(dirname(to), { recursive: true }); symlinkSync(realpathSync(from), to); } };
  if (survey) link(join(UNIT, "..", "..", "docs", "portfolio"), join(root, "docs", "portfolio"));
  if (cli) link(join(UNIT, "..", "cli"), join(root, "tools", "cli"));
  const run = (args, options = {}) => {
    const r = spawnSync(process.execPath, [join(unit, "guard.mjs"), ...args], { encoding: "utf8", timeout: 120_000, ...options });
    return { code: r.status, stdout: r.stdout, stderr: r.stderr };
  };
  return { root, unit, run };
}

/** Run the CLI in process with captured streams. */
export async function cli(args) {
  let stdout = "";
  let stderr = "";
  const code = await main(args, { write: (s) => { stdout += s; } }, { write: (s) => { stderr += s; } });
  return { code, stdout, stderr };
}

/** Run the CLI as a child process (exit code, stdout and stderr as a user sees them). */
export function cliProcess(args, options = {}) {
  const r = spawnSync(process.execPath, [join(UNIT, "bin", "guard.mjs"), ...args], { encoding: "utf8", timeout: 120_000, ...options });
  return { code: r.status, stdout: r.stdout, stderr: r.stderr };
}

export const rules = (findings) => findings.map((f) => f.rule);
export const has = (findings, rule, file) => findings.some((f) => f.rule === rule && (file === undefined || f.file === file));

/** Env name and literal pieces used by several tests, built from parts so no whole value is committed. */
export const NAMES = {
  secretVar: ["SESSION", "SECRET"].join("_"),
  passwordVar: ["DB", "PASSWORD"].join("_"),
  tokenVar: ["API", "TOKEN"].join("_"),
  keyVar: ["SIGNING", "KEY"].join("_"),
  hashVar: ["ADMIN", "PASSWORD", "HASH"].join("_"),
  bypassFlag: ["AUTH", "DISABLED"].join("_"),
};

/** A random-looking value, deterministic per call index, with no meaning anywhere. */
export const fakeValue = (n = 0) => ["Zx9Qw8Er7Ty6", "Ui5Op4As3Df2", String(n)].join("");
