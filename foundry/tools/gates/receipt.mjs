// Verify receipts: .verify/<id>.json (.verify/paths/<id>-<hash>.json for a directory outside modules/). content_hash
// is the hash `foundry index` computes for the module (copy set, requires closure, pins.json, Node major), so the
// catalog can show whether a module is verified at its current content. verify_key is what `--changed` compares, and
// it covers everything a check reads: the FULL tree of the subject and of its closure (PROVENANCE.md, excluded files
// and dependency directories included, not only the copy set), every input outside the subject that a check reads
// (design-lint, CATALOG.md, the plan, the backlog, recipes, clusters, pins evidence, package files, the survey heads,
// every manifest, the brand denylist C13 applies) and the toolchain (Node, TypeScript, the gate code, the CLI, schema,
// scanners, gates-runtime).
import { join } from "node:path";
import { readFileSync, readdirSync, readlinkSync, realpathSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { closure, copySet, isDir, isFile, readJsonIf, run, walk, writeJsonAtomic } from "../cli/src/index.mjs";
import { fileHash, sha256 } from "../cli/src/fsx.mjs";
import { GATES_DIR, moduleClosure, planClosure, surveyRepos } from "./lib/context.mjs";
import { ignoredInstall } from "./lib/install.mjs";

const fileText = (path) => (isFile(path) ? readFileSync(path, "utf8") : "");
const treeHash = (dir, files) => sha256(files.map((f) => `${f}\0${fileHash(join(dir, f))}`).join("\n"));

/** The index-compatible content hash of a subject: "sha256:<64 hex>". */
export function contentHash(ctx, subject) {
  const pins = sha256(fileText(join(ctx.home, "pins.json")));
  const node = process.versions.node.split(".")[0];
  if (subject.type === "unit") {
    const unitHash = (dir) => treeHash(dir, walk(dir));
    const deps = [...planClosure(ctx, subject.id)].sort().map((id) => ctx.plan.get(id)).filter((u) => u && isDir(join(ctx.home, u.dest)));
    return `sha256:${sha256(JSON.stringify({ unit: unitHash(subject.dir), closure: deps.map((u) => [u.id, unitHash(join(ctx.home, u.dest))]), pins, node }))}`;
  }
  const registry = { ...ctx.registry, modules: ctx.modules };
  const own = (id) => { const m = ctx.modules.get(id); return treeHash(m.dir, copySet(m.dir, m.manifest)); };
  const order = closure(registry, [subject.id]).order;
  return `sha256:${sha256(JSON.stringify({ module: own(subject.id), closure: order.map((c) => [c, own(c)]), pins, node }))}`;
}

const codeHash = (dir) => (isDir(dir) ? treeHash(dir, walk(dir).filter((f) => !/(^|\/)test\//.test(f))) : "absent");

// Directories recorded by presence only: their contents are installs or caches, but whether they exist matters (C13).
const PRESENCE_ONLY = new Set(["node_modules", "__pycache__", ".pytest_cache", ".ruff_cache"]);

/**
 * Hash of every entry of a directory (files by content, links by target, cache directories by presence); not .git or
 * .verify. A node_modules also records C13's git answer (ignored and untracked, lib/install.mjs), because C13's
 * result depends on it: committing the directory or dropping its ignore rule changes the key.
 */
export function fullTreeHash(dir) {
  if (!isDir(dir)) return "absent";
  const out = [];
  const visit = (abs, rel) => {
    for (const e of readdirSync(abs, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1))) {
      if (e.name === ".git" || e.name === ".verify") continue;
      const r = rel ? `${rel}/${e.name}` : e.name;
      const full = join(abs, e.name);
      if (e.isSymbolicLink()) out.push(`${r}\0link\0${readlinkSync(full)}`);
      else if (e.isDirectory()) { if (PRESENCE_ONLY.has(e.name)) out.push(`${r}\0dir\0${ignoredInstall(dir, r) ? "install" : "kept"}`); else visit(full, r); }
      else if (e.isFile()) out.push(`${r}\0${fileHash(full)}`);
    }
  };
  visit(dir, "");
  return sha256(out.join("\n"));
}

/** The full trees of the subject and of everything in its closure (requires for a module, depends_on for a unit). */
export function subjectTree(ctx, subject) {
  const dirs = subject.type === "unit"
    ? [subject.dir, ...[...planClosure(ctx, subject.id)].sort().map((id) => ctx.plan.get(id)).filter(Boolean).map((u) => join(ctx.home, u.dest))]
    : [subject.dir, ...moduleClosure(ctx, subject.id).slice(1).map((id) => ctx.modules.get(id)?.dir).filter(Boolean)];
  return sha256(dirs.map((d) => `${d}\0${fullTreeHash(d)}`).join("\n"));
}

// Paths relative to the home, as segments (the same inputs lib/context.mjs and the checks read).
const SYNTH = ["docs", "synthesis"];
const INPUT_FILES = [["BUILD-PLAN.json"], ["CATALOG.md"], ["pins.json"], ["package.json"], ["package-lock.json"], ["node_modules", ".package-lock.json"], ["bin", "foundry.mjs"],
  [...SYNTH, "BACKLOG.json"], [...SYNTH, "ENV-OWNERS.json"], ["docs", "build", "reports", "foundry-schemas.pins-resolution.json"]];
const INPUT_DIRS = [["modules", "design-lint"], ["recipes"], [...SYNTH, "clusters"]];
const SURVEY = ["docs", "portfolio"]; // from segments, so this file never spells the survey path
const fileOrAbsent = (path) => (isFile(path) ? fileHash(path) : "absent");

/** The survey repositories as far as C24 can see them: present or not, and their checked-out commit. */
function surveyHeads(ctx) {
  const heads = [...surveyRepos(ctx)].sort().map((repo) => {
    const git = join(ctx.surveyRoot, repo.toLowerCase(), ".git");
    const head = isFile(join(git, "HEAD")) ? readFileSync(join(git, "HEAD"), "utf8").trim() : null;
    const ref = head?.startsWith("ref: ") ? fileOrAbsent(join(git, head.slice(5))) : null;
    return [repo, isDir(join(ctx.surveyRoot, repo.toLowerCase())), head, ref];
  });
  return sha256(JSON.stringify({ root: ctx.surveyRoot, heads }));
}

/** A denylist as C13 hands it to the scanners (a path, an object, false, null or none), reduced to a hash. */
function denylistHash(d) {
  if (typeof d === "string") return `file:${fileOrAbsent(d)}`;
  if (d && typeof d === "object") return `terms:${sha256(JSON.stringify(d))}`;
  return String(d);
}

/**
 * The brand denylist C13 (and the brand scan) applies. With none passed, the scanners rebuild it at verify time from
 * the survey index and FOUNDRY_DENYLIST_EXTRA (merged with the generated file): the key hashes exactly the list
 * resolveDenylist(undefined) returns, so surveying one more repository re-verifies every module under --changed.
 * Computed once per run; without that export the survey directory and the extra file are hashed instead.
 */
export async function prepareDenylistInput(ctx) {
  if (ctx.denylistKey !== undefined) return ctx.denylistKey;
  const given = ctx.opts?.denylist;
  let value;
  if (given !== undefined) value = `given:${denylistHash(given)}`;
  else {
    const scanners = join(ctx.home, "tools", "scanners");
    const entry = join(scanners, "build-denylist.mjs");
    if (!isFile(entry)) value = "scanners-absent";
    else {
      const mod = await import(pathToFileURL(entry).href);
      if (typeof mod.resolveDenylist === "function") value = `resolved:${denylistHash(mod.resolveDenylist(undefined))}`;
      else {
        const extra = process.env.FOUNDRY_DENYLIST_EXTRA;
        value = `survey:${fullTreeHash(join(realpathSync(scanners), "..", "..", ...SURVEY))}:${extra ? fileOrAbsent(extra) : "none"}`;
      }
    }
  }
  ctx.denylistKey = sha256(value);
  return ctx.denylistKey;
}
/** Hashes of every input outside the subject that a check reads; computed once per run (after prepareDenylistInput). */
export function externalInputs(ctx) {
  if (ctx.denylistKey === undefined) throw new Error("the denylist input was not prepared");
  if (ctx.keyInputs) return ctx.keyInputs;
  const modules = join(ctx.home, "modules");
  const manifests = isDir(modules) ? readdirSync(modules).sort().map((n) => [n, fileOrAbsent(join(modules, n, "module.json"))]) : [];
  ctx.keyInputs = sha256(JSON.stringify({
    files: INPUT_FILES.map((f) => [f.join("/"), fileOrAbsent(join(ctx.home, ...f))]), dirs: INPUT_DIRS.map((d) => [d.join("/"), fullTreeHash(join(ctx.home, ...d))]),
    manifests, survey: surveyHeads(ctx), denylist: ctx.denylistKey,
  }));
  return ctx.keyInputs;
}

/** Versions and hashes that change what verify would say even when the module did not change. */
export function toolchain(ctx) {
  const ts = readJsonIf(join(ctx.home, "node_modules", "typescript", "package.json"));
  const tools = ["gates-runtime", "scanners", "schema", "cli", "apply", "toolchain"].map((d) => [d, codeHash(join(ctx.home, "tools", d))]);
  return {
    node: process.versions.node, typescript: ts?.version ?? null, gates: codeHash(GATES_DIR), ...Object.fromEntries(tools),
    env_owners: sha256(fileText(join(ctx.home, "docs", "synthesis", "ENV-OWNERS.json"))),
  };
}

/** The --changed key: index content hash, full trees, external inputs, toolchain and the subject's plan record. */
export const verifyKey = (ctx, subject, content, tools) => `sha256:${sha256(JSON.stringify({ content, tree: subjectTree(ctx, subject), inputs: externalInputs(ctx), tools, unit: subject.unit ?? null }))}`;

/** Commit and dirty flag of the checkout, read-only (no optional locks, so git never rewrites its index). */
export function gitState(home) {
  const head = run("git", ["--no-optional-locks", "rev-parse", "HEAD"], { cwd: home, timeout: 10000 });
  if (head.status !== 0) return { sha: null, dirty: null };
  const status = run("git", ["--no-optional-locks", "status", "--porcelain", "--untracked-files=no"], { cwd: home, timeout: 20000 });
  return { sha: head.stdout.trim(), dirty: status.status !== 0 ? null : status.stdout.trim().length > 0 };
}

export const receiptPath = (subject) => join(subject.receiptDir, subject.receiptName ?? `${subject.id}.json`);
export const readReceipt = (subject) => { try { return readJsonIf(receiptPath(subject)); } catch { return null; } };

/**
 * --changed skips a subject only when its last receipt has the same key, came from a full run that was at least as
 * strict, and passed. A failed or partial-mode receipt is never a reason to skip: an unchanged red module stays red.
 */
export const unchanged = (receipt, key, { strict }) => Boolean(receipt) && receipt.verify_key === key && receipt.ok === true && receipt.full === true && (receipt.strict === true || !strict);

export function writeReceipt(subject, data) {
  writeJsonAtomic(receiptPath(subject), data);
  return receiptPath(subject);
}
