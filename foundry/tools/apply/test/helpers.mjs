// Shared test helpers: a writable copy of the fixture Foundry home (with this unit linked in, because tools/cli loads
// command providers from the home), the CLI run in process or as a child, and directory snapshots.
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { cpSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { main } from "../../cli/src/commands.mjs";

export const APPLY_DIR = realpathSync(join(dirname(fileURLToPath(import.meta.url)), ".."));
export const FOUNDRY = join(APPLY_DIR, "..", "..");
export const BIN = join(FOUNDRY, "bin", "foundry.mjs");
export const FIXTURE_HOME = join(APPLY_DIR, "test", "fixtures", "home");

const made = [];
export const tmp = (prefix = "foundry-apply-") => { const d = realpathSync(mkdtempSync(join(tmpdir(), prefix))); made.push(d); return d; };
process.on("exit", () => { for (const d of made.splice(0)) rmSync(d, { recursive: true, force: true }); });

/** A scratch area: { root, home, cfg } with a writable fixture home that links this unit's tools/apply. */
export function scratch() {
  const root = tmp();
  const home = join(root, "home");
  cpSync(FIXTURE_HOME, home, { recursive: true });
  mkdirSync(join(home, "tools"));
  symlinkSync(APPLY_DIR, join(home, "tools", "apply"));
  return { root, home, cfg: join(root, "cfg") };
}

/** Run one foundry command in this process. env replaces the process environment entirely. */
export async function foundry(s, args, { cwd = s.root, env = {} } = {}) {
  let stdout = "";
  let stderr = "";
  const code = await main(args, { env: { FOUNDRY_HOME: s.home, XDG_CONFIG_HOME: s.cfg, HOME: s.root, ...env }, cwd, ownHome: FOUNDRY,
    stdout: { write: (t) => { stdout += t; } }, stderr: { write: (t) => { stderr += t; } } });
  return { code, stdout, stderr, out: stdout + stderr };
}

/** Run bin/foundry.mjs in a child process (the real entry, real process.exitCode). */
export function cli(s, args, { cwd = s.root, env = {} } = {}) {
  const base = { PATH: process.env.PATH, FOUNDRY_HOME: s.home, XDG_CONFIG_HOME: s.cfg, HOME: s.root };
  const r = spawnSync(process.execPath, [BIN, ...args], { cwd, env: { ...base, ...env }, encoding: "utf8", timeout: 120000 });
  return { code: r.status, stdout: r.stdout, stderr: r.stderr, out: r.stdout + r.stderr };
}

/** `foundry new app` in a fresh scratch area; returns the scratch plus the app path. */
export async function newApp(args = [], name = "app") {
  const s = scratch();
  const r = await foundry(s, ["new", name, "--template", "fixture-app", ...args]);
  if (r.code !== 0) throw new Error(`new failed: ${r.out}`);
  return { ...s, app: join(s.root, name), result: r };
}

export const read = (root, rel) => readFileSync(join(root, rel), "utf8");
export const readJ = (root, rel) => JSON.parse(read(root, rel));
export const write = (root, rel, text) => { const p = join(root, rel); mkdirSync(dirname(p), { recursive: true }); writeFileSync(p, text); };
export const sha = (data) => `sha256:${createHash("sha256").update(data).digest("hex")}`;
export const exists = (root, rel) => existsSync(join(root, rel));

/** Every file under dir with its hash (and every directory): equal snapshots mean nothing was written. */
export function snapshot(dir) {
  const out = [];
  const visit = (d) => {
    for (const e of readdirSync(d, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1))) {
      const p = join(d, e.name);
      if (e.isDirectory()) { out.push(`${relative(dir, p)}/`); visit(p); } else if (lstatSync(p).isSymbolicLink()) out.push(`${relative(dir, p)} -> link`);
      else out.push(`${relative(dir, p)} ${sha(readFileSync(p))}`);
    }
  };
  visit(dir);
  return out;
}

/** Relative paths of every file under dir, sorted. */
export function files(dir) {
  return snapshot(dir).filter((l) => !l.endsWith("/")).map((l) => l.split(" ")[0]);
}
