// Running things for the runtime checks: every heavy step (tsc, vitest, eslint, node --test, Postgres) goes through
// tools/toolchain/run-heavy with its own timeout, in a clean environment that never carries a database URL or a
// secret from the caller. Scratch trees live under <home>/.verify/sandbox/ and are removed when the check ends.
import { spawnSync } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import { existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, rmSync, symlinkSync, statSync } from "node:fs";
import { delimiter, dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { walk } from "../../cli/src/index.mjs";

export const RUNTIME_DIR = resolve(dirname(fileURLToPath(import.meta.url)), "..");
export const NO_NETWORK = join(RUNTIME_DIR, "lib", "no-network.mjs");

// Variables a child may inherit: the governor's own (so a nested job shares its parent's slots), the Postgres binary
// directory and the extra package directories. Nothing else from the caller reaches a test run.
const PASS = /^(?:FOUNDRY_HEAVY_[A-Z_]+|FOUNDRY_PG_BINDIR|FOUNDRY_VERIFY_NODE_PATH|TMPDIR|LANG|LC_ALL)$/;

/** The environment of a child: PATH with the root .bin first, HOME, the pass-through names, then `extra`. */
export function childEnv(home, extra = {}, env = process.env) {
  const out = { PATH: [join(home, "node_modules", ".bin"), env.PATH ?? "/usr/bin:/bin"].join(delimiter), HOME: env.HOME ?? "/tmp", CI: "1", NO_COLOR: "1", FORCE_COLOR: "0", VITE_CONFIG_NATIVE_IGNORE_WARNING: "true" };
  for (const [k, v] of Object.entries(env)) if (PASS.test(k) && typeof v === "string") out[k] = v;
  return { ...out, ...extra };
}

/**
 * Run argv (through run-heavy when the checkout has it) with a timeout in seconds. weight: "postgres" or "chrome"
 * takes two slots. Returns { status, stdout, stderr, timedOut, signal, error }.
 */
export function heavy(home, argv, { cwd = home, env = {}, timeoutSec = 600, weight = null, governed = true } = {}) {
  const governor = join(home, "tools", "toolchain", "run-heavy");
  const pre = governed && existsSync(governor) ? [governor, ...(weight ? [`--${weight}`] : []), "--"] : [];
  const [cmd, ...args] = [...pre, ...argv];
  const r = spawnSync(cmd, args, { cwd, env: childEnv(home, env), encoding: "utf8", timeout: timeoutSec * 1000, killSignal: "SIGKILL", maxBuffer: 64 * 1024 * 1024 });
  return { status: r.status, stdout: r.stdout ?? "", stderr: r.stderr ?? "", timedOut: r.error?.code === "ETIMEDOUT", signal: r.signal, error: r.error?.code ?? null };
}

/** A binary of the root toolchain (node_modules/.bin/<name>), or null when it is not installed. */
export const toolBin = (home, name) => { const p = join(home, "node_modules", ".bin", name); return existsSync(p) ? p : null; };

const made = new Set();
process.on("exit", () => { for (const d of made) rmSync(d, { recursive: true, force: true }); });

/** A scratch directory <home>/.verify/sandbox/<id>-<tag>-<hex>, removed by the returned cleanup (and at exit). */
export function workDir(home, id, tag) {
  const safe = String(id).replace(/[^A-Za-z0-9._-]/g, "_").slice(0, 60);
  const dir = join(home, ".verify", "sandbox", `${safe}-${tag}-${randomBytes(4).toString("hex")}`);
  mkdirSync(dir, { recursive: true });
  made.add(dir);
  return { dir, cleanup: () => { rmSync(dir, { recursive: true, force: true }); made.delete(dir); } };
}

/** Extra node_modules directories (FOUNDRY_VERIFY_NODE_PATH, path-delimited), each an existing directory. */
export const extraNodePaths = (env = process.env) => String(env.FOUNDRY_VERIFY_NODE_PATH ?? "").split(delimiter).filter((p) => p && existsSync(p) && statSync(p).isDirectory());

/**
 * Make <dir>/node_modules a directory of links to the packages of `sources` (node_modules directories, first wins,
 * scoped packages merged), so a run rooted in dir finds the module's own installs and the extra directories before
 * the root's. Returns the number of packages linked.
 */
export function overlayNodeModules(dir, sources) {
  const target = join(dir, "node_modules");
  mkdirSync(target, { recursive: true });
  let n = 0;
  const link = (from, to) => { if (!existsSync(to)) { symlinkSync(from, to); n += 1; } };
  for (const src of sources.filter((s) => existsSync(s))) {
    for (const name of readdirSync(src)) {
      if (name.startsWith(".")) continue;
      const full = join(src, name);
      if (name.startsWith("@") && statSync(full).isDirectory()) {
        mkdirSync(join(target, name), { recursive: true });
        for (const sub of readdirSync(full)) link(join(full, sub), join(target, name, sub));
      } else link(full, join(target, name));
    }
  }
  return n;
}

/** Can `name` be resolved from dir (walking up node_modules) or from the extra directories? */
export function hasPackage(dir, name, extras = extraNodePaths()) {
  for (let d = resolve(dir); ; d = dirname(d)) {
    if (existsSync(join(d, "node_modules", name, "package.json"))) return true;
    if (dirname(d) === d) break;
  }
  return extras.some((x) => existsSync(join(x, name, "package.json")));
}

/** The packages of `names` that cannot be resolved; a check is blocked (never passed) while any is missing. */
export const missingPackages = (dir, names, extras) => names.filter((n) => !hasPackage(dir, n, extras));

/** The node_modules sources for runs of a subject: its own install, then FOUNDRY_VERIFY_NODE_PATH. */
export const subjectNodeModules = (subject) => [join(subject.dir, "node_modules"), ...extraNodePaths()];

/** sha256 over every file of a directory (path and content; node_modules, .verify and .git left out). */
export function treeChecksum(dir) {
  const h = createHash("sha256");
  for (const rel of walk(dir)) {
    const full = join(dir, rel);
    h.update(`${rel}\0${lstatSync(full).isSymbolicLink() ? "link" : createHash("sha256").update(readFileSync(full)).digest("hex")}\n`);
  }
  return h.digest("hex");
}

/** A blocked result: the check could not run here; never a pass. */
export const blocked = (reason, notes = []) => ({ status: "blocked", reason, findings: [], scanned: 0, notes });

/** Last lines of a child's output, for a reason or a note (never file content beyond the tool's own message). */
export const tail = (text, n = 3) => String(text).trim().split("\n").slice(-n).join(" | ").slice(0, 300);
