// `foundry wire [--check]`: regenerate (or verify) the five generated files and refresh the CLAUDE.md block.
// A path the lock does not list as generated is never overwritten unless it already carries the generated header;
// a stale generated file is deleted only while its bytes still match the lock.
import { existsSync, readFileSync } from "node:fs";
import { EXIT, fail } from "../../cli/src/index.mjs";
import { CLAUDE_FILE, renderBlock, spliceBlock } from "./claude-block.mjs";
import { renderAll, isGeneratedText } from "./generate.mjs";
import { findApp, hashOf, installedManifest, readLock, roots, writeLock } from "./lock.mjs";
import { inside, removeInside, writeInside } from "./safe.mjs";

export const spec = {
  name: "wire",
  usage: "wire [--check]",
  summary: "Regenerate (or verify) the five generated files: _generated/{env,schema,middleware}.ts, route stubs, .env.example",
  positionals: { min: 0, max: 0 },
  flags: { check: { type: "boolean", doc: "compare with disk and exit 3 when a generated file differs; writes nothing" } },
};

const readIf = (appDir, rel) => { const abs = inside(appDir, rel); return existsSync(abs) ? readFileSync(abs) : null; };

/**
 * The app model wire renders from: every root with its installed manifests (read from the app's own copies) and file
 * sets. `extra` adds modules about to be installed: [{ dest, id, manifest, files: Set }].
 */
export function appModel(appDir, lock, extra = []) {
  return {
    roots: roots(lock).map((root) => {
      const manifests = new Map();
      const files = new Map();
      for (const id of Object.keys(root.modules).sort()) {
        manifests.set(id, installedManifest(appDir, root.dest, id));
        files.set(id, new Set(Object.keys(root.modules[id].files)));
      }
      for (const e of extra.filter((x) => x.dest === root.dest)) {
        manifests.set(e.id, e.manifest);
        files.set(e.id, e.files);
      }
      return { dest: root.dest, manifests, files };
    }),
  };
}

/**
 * Plan a wire run without writing: { files: Map, write: [rel], stale: [rel], keep: [rel] }. A target that exists, is not in
 * lock.generated and lacks the generated header is FND-E024 (a module never overwrites an app file).
 */
export function planWire(appDir, lock, model) {
  const files = renderAll(model);
  const write = [];
  for (const [rel, text] of files) {
    const disk = readIf(appDir, rel);
    if (disk !== null && !Object.hasOwn(lock.generated, rel) && !isGeneratedText(disk.toString("utf8"))) fail("FND-E024", { path: rel });
    if (disk === null || disk.toString("utf8") !== text) write.push(rel);
  }
  const stale = [];
  const keep = [];
  for (const [rel, hash] of Object.entries(lock.generated)) {
    if (files.has(rel)) continue;
    const disk = readIf(appDir, rel);
    if (disk === null) continue;
    (hashOf(disk) === hash ? stale : keep).push(rel);
  }
  return { files, write, stale: stale.sort(), keep: keep.sort() };
}

/** Apply a planned wire: write changed files, delete unedited stale ones, record hashes, refresh CLAUDE.md. */
export function applyWire(appDir, lock, plan) {
  for (const rel of plan.write) writeInside(appDir, rel, plan.files.get(rel));
  for (const rel of plan.stale) removeInside(appDir, rel);
  lock.generated = Object.fromEntries([...plan.files].map(([rel, text]) => [rel, hashOf(text)]));
  refreshClaude(appDir, lock);
  return { written: plan.write, removed: plan.stale, kept: plan.keep };
}

/** Rewrite only the marker block of CLAUDE.md (creating the file when the app has none). */
export function refreshClaude(appDir, lock) {
  const current = readIf(appDir, CLAUDE_FILE);
  const text = current === null ? `# ${lock.template.id} app\n` : current.toString("utf8");
  const next = spliceBlock(text, renderBlock(lock));
  if (next !== text) writeInside(appDir, CLAUDE_FILE, next);
}

/** Differences between disk and what wire would write: [{ rel, why }]. */
export function checkWire(appDir, lock, plan) {
  const diffs = plan.write.map((rel) => ({ rel, why: readIf(appDir, rel) === null ? "missing" : "differs from what foundry wire generates" }));
  for (const rel of [...plan.stale, ...plan.keep]) diffs.push({ rel, why: "stale: no installed module generates it" });
  for (const rel of Object.keys(lock.generated)) if (plan.files.has(rel) && !plan.write.includes(rel) && lock.generated[rel] !== hashOf(plan.files.get(rel))) diffs.push({ rel, why: "lock hash is out of date" });
  for (const rel of plan.files.keys()) if (!Object.hasOwn(lock.generated, rel) && !plan.write.includes(rel)) diffs.push({ rel, why: "not recorded in the lock" });
  return diffs.sort((a, b) => (a.rel < b.rel ? -1 : 1));
}

export async function run(ctx) {
  const appDir = findApp(ctx.cwd);
  const lock = readLock(appDir);
  const plan = planWire(appDir, lock, appModel(appDir, lock));
  if (ctx.flags.check) {
    const diffs = checkWire(appDir, lock, plan);
    ctx.out.respond({ ok: diffs.length === 0, differences: diffs }, diffs.map((d) => `${d.rel}: ${d.why}`));
    if (diffs.length > 0) fail("FND-E021", { file: diffs[0].rel, module: "the generated set (run foundry wire)" });
    if (!ctx.out.json) ctx.out.text([`wire --check: ${plan.files.size} generated files match`]);
    return EXIT.ok;
  }
  const report = applyWire(appDir, lock, plan);
  writeLock(appDir, lock);
  ctx.out.respond({ ok: true, ...report, generated: [...plan.files.keys()] }, [
    `wire: ${plan.files.size} generated files, ${report.written.length} written, ${report.removed.length} stale removed`,
    ...report.kept.map((rel) => `kept ${rel}: it is no longer generated but was edited; delete it by hand if unused`),
  ]);
  return EXIT.ok;
}
