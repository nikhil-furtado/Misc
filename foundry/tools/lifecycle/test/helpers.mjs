// Shared test helpers: a writable copy of the fixture kit (tools/apply and this unit linked in, because tools/cli loads
// command providers from the home), an app made by the real `foundry new`, releases of a kit module at a new version,
// the CLI run in process, and directory snapshots.
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { cpSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { main } from "../../cli/src/commands.mjs";

export const LC_DIR = realpathSync(join(dirname(fileURLToPath(import.meta.url)), ".."));
export const FOUNDRY = join(LC_DIR, "..", "..");
export const FIXTURE_KIT = join(LC_DIR, "test", "fixtures", "kit");

const made = [];
export const tmp = (prefix = "foundry-lc-") => { const d = realpathSync(mkdtempSync(join(tmpdir(), prefix))); made.push(d); return d; };
process.on("exit", () => { for (const d of made.splice(0)) rmSync(d, { recursive: true, force: true }); });

/** A scratch area { root, home, cfg }: a writable kit at 1.0.0 that links tools/apply and this unit (and scanners when asked). */
export function scratch({ scanners = false } = {}) {
  const root = tmp();
  const home = join(root, "kit");
  cpSync(FIXTURE_KIT, home, { recursive: true });
  mkdirSync(join(home, "tools"));
  symlinkSync(join(FOUNDRY, "tools", "apply"), join(home, "tools", "apply"));
  symlinkSync(LC_DIR, join(home, "tools", "lifecycle"));
  if (scanners) symlinkSync(join(FOUNDRY, "tools", "scanners"), join(home, "tools", "scanners"));
  return { root, home, cfg: join(root, "cfg") };
}

/** Run one foundry command in this process. env replaces the process environment entirely (PATH kept unless given). */
export async function foundry(s, args, { cwd = s.app ?? s.root, env = {} } = {}) {
  let stdout = "";
  let stderr = "";
  const code = await main(args, { env: { PATH: process.env.PATH, FOUNDRY_HOME: s.home, XDG_CONFIG_HOME: s.cfg, HOME: s.root, ...env }, cwd, ownHome: FOUNDRY,
    stdout: { write: (t) => { stdout += t; } }, stderr: { write: (t) => { stderr += t; } } });
  return { code, stdout, stderr, out: stdout + stderr };
}

/** A fresh scratch with an app made by `foundry new app --template lc-app`; extra modules are added after. */
export async function newApp({ add = [], scanners = false } = {}) {
  const s = scratch({ scanners });
  const r = await foundry(s, ["new", "app", "--template", "lc-app"], { cwd: s.root });
  if (r.code !== 0) throw new Error(`new failed: ${r.out}`);
  s.app = join(s.root, "app");
  for (const id of add) {
    const a = await foundry(s, ["add", id]);
    if (a.code !== 0) throw new Error(`add ${id} failed: ${a.out}`);
  }
  return s;
}

export const read = (root, rel) => readFileSync(join(root, rel), "utf8");
export const readJ = (root, rel) => JSON.parse(read(root, rel));
export const write = (root, rel, text) => { const p = join(root, rel); mkdirSync(dirname(p), { recursive: true }); writeFileSync(p, text); };
export const exists = (root, rel) => existsSync(join(root, rel));
export const sha = (data) => `sha256:${createHash("sha256").update(data).digest("hex")}`;
export const isoDaysAgo = (n) => new Date(Date.now() - n * 86_400_000).toISOString().slice(0, 10);

/**
 * Release a kit module at a new version: files maps rel -> text (null deletes), entries are CHANGELOG lines
 * ("- [security] ..."), migration adds a MIGRATION: line, api bumps the api major, date dates the heading.
 */
export function release(s, id, version, { files = {}, entries = ["- [feat] change"], migration = null, api = null, date = isoDaysAgo(1), manifest = {} } = {}) {
  const dir = join(s.home, "modules", id);
  const m = JSON.parse(readFileSync(join(dir, "module.json"), "utf8"));
  Object.assign(m, manifest, { version }, api === null ? {} : { api });
  writeFileSync(join(dir, "module.json"), `${JSON.stringify(m, null, 2)}\n`);
  for (const [rel, text] of Object.entries(files)) {
    if (text === null) rmSync(join(dir, rel), { force: true });
    else write(dir, rel, text);
  }
  const head = `## ${version}${date ? ` ${date}` : ""}\n\n${entries.join("\n")}\n${migration ? `\nMIGRATION: ${migration}\n` : ""}\n`;
  const log = readFileSync(join(dir, "CHANGELOG.md"), "utf8");
  writeFileSync(join(dir, "CHANGELOG.md"), log.replace("# Changelog\n\n", `# Changelog\n\n${head}`));
}

/** Every file under dir with its hash (and every directory): equal snapshots mean nothing was written. */
export function snapshot(dir, { skip = [] } = {}) {
  const out = [];
  const visit = (d) => {
    for (const e of readdirSync(d, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1))) {
      const p = join(d, e.name);
      const rel = relative(dir, p);
      if (skip.some((x) => rel === x || rel.startsWith(`${x}/`))) continue;
      if (e.isDirectory()) { out.push(`${rel}/`); visit(p); } else if (lstatSync(p).isSymbolicLink()) out.push(`${rel} -> link`);
      else out.push(`${rel} ${sha(readFileSync(p))}`);
    }
  };
  if (existsSync(dir)) visit(dir);
  return out;
}

/** git, when the test needs it (applying a backport, the merge); null when absent. */
export function git(args, cwd) {
  const r = spawnSync("git", args, { cwd, encoding: "utf8", env: { PATH: process.env.PATH, GIT_CONFIG_NOSYSTEM: "1", GIT_CONFIG_GLOBAL: "/dev/null", HOME: cwd } });
  return r.error ? null : r;
}
export const HAS_GIT = git(["--version"], tmpdir()) !== null;
