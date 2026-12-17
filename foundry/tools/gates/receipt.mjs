// Verify receipts: .verify/<id>.json. content_hash is the hash `foundry index` computes for the module (copy set,
// requires closure, pins.json, Node major), so the catalog can show whether a module is verified at its current
// content. verify_key adds the full toolchain (Node, TypeScript, the gate code, the rule inputs) and is what
// `--changed` compares: a gate or toolchain change re-verifies everything.
import { join } from "node:path";
import { readFileSync } from "node:fs";
import { closure, copySet, isDir, isFile, readJsonIf, run, walk, writeJsonAtomic } from "../cli/src/index.mjs";
import { fileHash, sha256 } from "../cli/src/fsx.mjs";
import { GATES_DIR, planClosure } from "./lib/context.mjs";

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

/** Versions and hashes that change what verify would say even when the module did not change. */
export function toolchain(ctx) {
  const ts = readJsonIf(join(ctx.home, "node_modules", "typescript", "package.json"));
  const tools = ["gates-runtime", "scanners", "schema"].map((d) => [d, codeHash(join(ctx.home, "tools", d))]);
  return {
    node: process.versions.node, typescript: ts?.version ?? null, gates: codeHash(GATES_DIR), ...Object.fromEntries(tools),
    env_owners: sha256(fileText(join(ctx.home, "docs", "synthesis", "ENV-OWNERS.json"))),
  };
}

/** The --changed key: content hash plus toolchain plus the subject's plan record. */
export const verifyKey = (ctx, subject, content, tools) => `sha256:${sha256(JSON.stringify({ content, tools, unit: subject.unit ?? null }))}`;

/** Commit and dirty flag of the checkout, read-only (no optional locks, so git never rewrites its index). */
export function gitState(home) {
  const head = run("git", ["--no-optional-locks", "rev-parse", "HEAD"], { cwd: home, timeout: 10000 });
  if (head.status !== 0) return { sha: null, dirty: null };
  const status = run("git", ["--no-optional-locks", "status", "--porcelain", "--untracked-files=no"], { cwd: home, timeout: 20000 });
  return { sha: head.stdout.trim(), dirty: status.status !== 0 ? null : status.stdout.trim().length > 0 };
}

export const receiptPath = (subject) => join(subject.receiptDir, `${subject.id}.json`);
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
