// Writing an upgrade: the change set ({ writes: Map<rel, Buffer>, removes: Set<rel> }) is preflighted, optionally
// rehearsed in a temporary copy of the app (npm run verify), then written. A conflicted module is staged under
// .foundry/upgrade/<id>/ with UPGRADE-REPORT.md beside it, and the app tree is left as it was.
import { spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, statSync, symlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { fail, readJsonIf, run, walk } from "../../cli/src/index.mjs";
import { npmCommand } from "../../cli/src/fsx.mjs";
import { LOCK_FILE, roots } from "../../apply/src/index.mjs";
import { checkTarget, inside, removeInside, writeInside } from "../../apply/src/safe.mjs";
import { NO_TREE, REPORT_FILE, STAGE_DIR, filesUnder, hashOf, readRel } from "./lib.mjs";

const CODEMOD_RUNNER = join(dirname(fileURLToPath(import.meta.url)), "codemod-run.mjs");
const TEXT_EXT = /\.(ts|tsx|mts|cts|js|jsx|mjs|cjs|css|scss|html|md|mdx|json)$/;
/** What doctor reads for re-implemented capabilities: the code files plus SQL. */
export const SCAN_EXT = /\.(ts|tsx|mts|cts|js|jsx|mjs|cjs|sql|py)$/;

/** Every refusal a write could raise (a link, a path outside the app), raised before the first write. */
export function preflight(appDir, changes) {
  for (const rel of changes.writes.keys()) checkTarget(appDir, rel);
  for (const rel of changes.removes) checkTarget(appDir, rel, { remove: true });
}

export function applyChanges(root, changes) {
  for (const [rel, buf] of changes.writes) writeInside(root, rel, buf);
  for (const rel of changes.removes) removeInside(root, rel);
}

/** Rehearse in a temporary tree: { ran, why }. A failing `npm run verify` is FND-E032 and keeps the tree for inspection. */
export function verifyInTemp(appDir, changes, env, label) {
  const pkg = readJsonIf(join(appDir, "package.json"));
  if (typeof pkg?.scripts?.verify !== "string") return { ran: false, why: "package.json has no verify script" };
  if (!existsSync(join(appDir, "node_modules"))) return { ran: false, why: "node_modules is absent (run npm install, then npm run verify)" };
  const tmp = mkdtempSync(join(tmpdir(), "foundry-upgrade-"));
  const skip = new Set([join(appDir, "node_modules"), join(appDir, ".git")]);
  cpSync(appDir, tmp, { recursive: true, filter: (src) => !skip.has(src) });
  symlinkSync(join(appDir, "node_modules"), join(tmp, "node_modules"), "dir");
  applyChanges(tmp, changes);
  const [cmd, pre] = npmCommand();
  const r = run(cmd, [...pre, "run", "verify"], { cwd: tmp, env, timeout: 900_000 });
  if (r.status !== 0) fail("FND-E032", { module: label, check: `npm run verify (exit ${r.status}); the temporary tree is kept at ${tmp}` });
  rmSync(tmp, { recursive: true, force: true });
  return { ran: true, why: "npm run verify passed in a temporary tree" };
}

/** App-owned text files a codemod may rewrite: outside every module directory, .foundry, the generated set and the lock. */
export function appTextFiles(appDir, lock, ext = TEXT_EXT) {
  const dests = roots(lock).map((r) => `${r.dest}/`);
  return walk(appDir).filter((rel) => ext.test(rel) && !rel.startsWith(".foundry/") && rel !== LOCK_FILE && rel !== REPORT_FILE
    && !Object.hasOwn(lock.generated, rel) && !dests.some((d) => rel.startsWith(d)) && statSync(join(appDir, rel)).size <= 1_048_576).slice(0, 5000);
}

/** The codemod a release ships for this step: codemods/<from>-to-<to>.mjs by version, else by api major; or null. */
export function codemodFor(kit, from, to, apiFrom, apiTo) {
  for (const name of [`${from}-to-${to}.mjs`, `${apiFrom}-to-${apiTo}.mjs`]) if (existsSync(join(kit.dir, "codemods", name))) return join(kit.dir, "codemods", name);
  return null;
}

/** Relative paths of the symbolic links under dir (a link would let the codemod read outside it). */
function linksUnder(dir, rel = "") {
  const out = [];
  for (const e of readdirSync(join(dir, rel), { withFileTypes: true })) {
    const r = rel === "" ? e.name : `${rel}/${e.name}`;
    if (e.isSymbolicLink()) out.push(r);
    else if (e.isDirectory()) out.push(...linksUnder(dir, r));
  }
  return out;
}

/**
 * Run a codemod in a child process over { path: text }; returns the changed texts. The child runs under Node's
 * permission model: it may read only the runner and the module's own directory (a module directory holding a
 * symbolic link is refused, since the permission model follows links), and it may not write, spawn a process or
 * start a worker, so it can only return text. The permission model has no network control: a codemod can reach the
 * network (review a release's codemod like any code). A hang is ended with SIGKILL after timeoutMs. Failure: FND-E032.
 */
export function runCodemod(file, files, env, label, { readDir = dirname(dirname(file)), timeoutMs = 120_000 } = {}) {
  const name = `codemod ${file.split("/").slice(-1)[0]}`;
  const links = linksUnder(realpathSync(readDir));
  if (links.length > 0) fail("FND-E032", { module: label, check: `${name}: the module directory contains a symbolic link (${links.slice(0, 3).join(", ")}), which the codemod could read through`, notree: NO_TREE });
  const args = ["--permission", `--allow-fs-read=${realpathSync(CODEMOD_RUNNER)}`, `--allow-fs-read=${realpathSync(readDir)}`, CODEMOD_RUNNER, file];
  const r = spawnSync(process.execPath, args, { input: JSON.stringify({ files }), encoding: "utf8", timeout: timeoutMs, killSignal: "SIGKILL", maxBuffer: 256 * 1024 * 1024, env: { PATH: env.PATH ?? "" }, shell: false });
  let out = null;
  try { out = r.status === 0 ? JSON.parse(r.stdout) : null; } catch { out = null; }
  if (!out || typeof out.changed !== "object") fail("FND-E032", { module: label, check: `${name} (exit ${r.status ?? r.signal ?? r.error?.code ?? "?"})`, notree: NO_TREE });
  return new Map(Object.entries(out.changed).filter(([path]) => Object.hasOwn(files, path)));
}

const pendingFile = (id) => `${STAGE_DIR}/${id}/pending.json`;

/** Stage a conflicted module plan. The staged files are the planned bytes; a conflicted file carries the markers. */
export function stageModule(appDir, plan) {
  const dir = `${STAGE_DIR}/${plan.id}`;
  removeInside(appDir, dir);
  const writes = new Map([...plan.writes, ...plan.conflicts.filter((c) => c.staged).map((c) => [c.rel, c.staged])]);
  const current = {};
  for (const rel of [...writes.keys(), ...plan.removes]) { const b = readRel(appDir, rel); current[rel] = b === null ? null : hashOf(b); }
  for (const [rel, buf] of writes) writeInside(appDir, `${dir}/files/${rel}`, buf);
  const doc = { module: plan.id, dest: plan.dest, from: plan.from, to: plan.to, entry: plan.entry, writes: [...writes.keys()].sort(), removes: [...plan.removes].sort(),
    conflicts: plan.conflicts.map((c) => ({ rel: c.rel, reason: c.reason, binary: c.binary === true, hunks: (c.hunks ?? []).map((h) => ({ line: h.line, app: h.app.slice(0, 2).join(" ").slice(0, 120), upstream: h.upstream.slice(0, 2).join(" ").slice(0, 120) })) })),
    current, template_files: plan.tracked ?? {}, package: plan.pkgWanted ?? null, notes: plan.releaseNotes ?? [] };
  writeInside(appDir, pendingFile(plan.id), `${JSON.stringify(doc, null, 2)}\n`);
}

export function pendingIds(appDir) {
  const abs = inside(appDir, STAGE_DIR);
  return existsSync(abs) ? readdirSync(abs).filter((d) => existsSync(join(abs, d, "pending.json"))).sort() : [];
}

export function readPending(appDir, id) {
  try {
    return JSON.parse(readFileSync(inside(appDir, pendingFile(id)), "utf8"));
  } catch {
    return null;
  }
}

/** Staged bytes of a pending module: Map<rel, Buffer>. */
export function stagedFiles(appDir, id) {
  const dir = `${STAGE_DIR}/${id}/files`;
  return new Map(filesUnder(appDir, dir).map((rel) => [rel, readRel(appDir, `${dir}/${rel}`)]));
}

/** Rewrite UPGRADE-REPORT.md from every pending module, or delete it when nothing is pending. */
export function writeReport(appDir) {
  const ids = pendingIds(appDir);
  if (ids.length === 0) { if (existsSync(inside(appDir, REPORT_FILE))) removeInside(appDir, REPORT_FILE); return null; }
  const lines = ["# Upgrade report", "", "GENERATED by `foundry upgrade`; `foundry accept <id>` removes a module from it. Nothing listed here was applied to the app.", ""];
  for (const id of ids) {
    const p = readPending(appDir, id);
    if (!p) continue;
    lines.push(`## ${id} ${p.from} -> ${p.to}: ${p.conflicts.length} file(s) need a decision`, "");
    if (p.notes.length > 0) lines.push("Release notes:", ...p.notes.map((n) => `- ${n}`), "");
    for (const c of p.conflicts) {
      const where = `\`${STAGE_DIR}/${id}/files/${c.rel}\``;
      lines.push(`### ${c.rel}`, "", c.binary ? `${c.reason}. Choose: \`foundry accept ${id} --take upstream\` uses the staged upstream copy ${where}, \`--take app\` keeps the app's.`
        : `${c.reason}. Resolve it in ${where} (remove every marker; delete the staged file to keep the app's own), then run \`foundry accept ${id}\`.`);
      for (const h of c.hunks ?? []) lines.push(`- hunk at line ${h.line}: app \`${h.app}\` / upstream \`${h.upstream}\``);
      lines.push("");
    }
  }
  writeInside(appDir, REPORT_FILE, `${lines.join("\n").trimEnd()}\n`);
  return REPORT_FILE;
}

export const stageRel = (id) => `${STAGE_DIR}/${id}`;
export const relFrom = (root, abs) => relative(root, abs).split("\\").join("/");
