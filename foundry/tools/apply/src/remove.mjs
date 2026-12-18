// `foundry remove <id>`: refuse while another installed module requires it (exit 3); refuse while any of its files was
// edited or added by hand unless --force; then delete the module directory, its base copy, its lock entry and the npm
// scripts it wrote, and regenerate. Every refusal is found before the first write; a module whose directory is already
// gone is dropped from the lock, so an interrupted remove can be finished. Tables, data, migrations and package
// dependencies are left alone, and it says so.
import { existsSync } from "node:fs";
import { EXIT, FoundryError, fail, walk } from "../../cli/src/index.mjs";
import { splitRef } from "../../cli/src/registry.mjs";
import { BASE_DIR, moduleDrift } from "./copy.mjs";
import { rewriteScript, PACKAGE_FILE, installedIds } from "./install.mjs";
import { assertLockValid, findApp, findInstalled, installedManifest, readLock, roots, writeLock } from "./lock.mjs";
import { parsePackage, removeMembers } from "./package-merge.mjs";
import { checkTarget, inside, readShared, removeInside, writeInside } from "./safe.mjs";
import { appModel, applyWire, planWire } from "./wire.mjs";

export const spec = {
  name: "remove",
  usage: "remove <id> [--force]",
  summary: "Remove a module no other installed module requires; tables, data and migrations stay",
  positionals: { min: 1, max: 1, names: ["id"] },
  flags: { force: { type: "boolean", doc: "also delete files of the module that were edited or added by hand" } },
};

/** Installed modules (same root) whose requires name id: they block the removal. */
export function dependentsOf(appDir, root, id, read = (other) => installedManifest(appDir, root.dest, other)) {
  return Object.keys(root.modules).filter((other) => other !== id).filter((other) => read(other).requires.some((ref) => splitRef(ref).id === id)).sort();
}

/**
 * The manifest of an installed module for remove: the app's copy when it is readable and valid; otherwise (the copy is
 * gone, half removed, or being removed with --force) the registry's manifest of the same version; otherwise nothing
 * is known and no script or table is claimed.
 */
function manifestForRemove(ctx, appDir, root, id) {
  try {
    return installedManifest(appDir, root.dest, id);
  } catch (err) {
    if (!(err instanceof FoundryError)) throw err;
  }
  const known = ctx.registry.modules.get(id);
  return known && known.manifest.version === root.modules[id].version ? known.manifest : { id, requires: [] };
}

export async function run(ctx) {
  const appDir = findApp(ctx.cwd);
  const lock = readLock(appDir);
  const id = ctx.positionals[0];
  const found = findInstalled(lock, id);
  if (!found) fail("FND-E010", { name: id, nearest: installedIds(lock).sort().slice(0, 5).join(", ") || "(nothing installed)" });
  const { root, entry } = found;
  const dependents = dependentsOf(appDir, root, id, (other) => manifestForRemove(ctx, appDir, root, other));
  if (dependents.length > 0) fail("FND-E023", { module: id, dependents: dependents.join(", ") });
  const dir = `${root.dest}/${id}`;
  // A module whose directory is already gone (an interrupted remove, or a hand deletion) is dropped from the lock.
  const gone = !existsSync(inside(appDir, dir));
  const drift = gone ? { edited: [], extra: [] } : moduleDrift(appDir, root.dest, id, entry.files, walk(inside(appDir, dir)));
  const handEdited = [...drift.edited.map((f) => `${f} (edited)`), ...drift.extra.map((f) => `${f} (not installed by foundry)`)];
  if (handEdited.length > 0 && !ctx.flags.force) {
    ctx.out.text(handEdited.map((f) => `${dir}/${f}`));
    fail("FND-E021", { file: `${dir}/${handEdited[0].replace(/ \(.*\)$/, "")}`, module: id });
  }
  const manifest = manifestForRemove(ctx, appDir, root, id);

  // Plan everything (package.json edit, regeneration, CLAUDE.md block, every target) before the first write.
  const pkgText = readShared(appDir, PACKAGE_FILE);
  const scripts = pkgText === null ? {} : parsePackage(pkgText).scripts ?? {};
  const ours = Object.entries(manifest.scripts ?? {}).filter(([name, cmd]) => scripts[name] === rewriteScript(root.dest, id, cmd)).map(([name]) => name);
  const kept = Object.keys(manifest.scripts ?? {}).filter((name) => Object.hasOwn(scripts, name) && !ours.includes(name));
  const pkgNext = pkgText !== null && ours.length > 0 ? removeMembers(pkgText, "scripts", ours) : null;
  delete root.modules[id];
  if (root.key !== null && Object.keys(root.modules).length === 0) delete lock.workspaces[root.key];
  const plan = planWire(appDir, lock, appModel(appDir, lock), { forWrite: true });
  checkTarget(appDir, dir, { remove: true });
  checkTarget(appDir, `${BASE_DIR}/${id}`, { remove: true });
  if (pkgNext !== null) checkTarget(appDir, PACKAGE_FILE);
  assertLockValid(lock);

  removeInside(appDir, dir);
  removeInside(appDir, `${BASE_DIR}/${id}`);
  if (pkgNext !== null) writeInside(appDir, PACKAGE_FILE, pkgNext);
  const report = applyWire(appDir, lock, plan);
  writeLock(appDir, lock);

  const stillUsed = new Set(roots(lock).flatMap((r) => Object.keys(r.modules).flatMap((other) => {
    const m = installedManifest(appDir, r.dest, other);
    return [...Object.keys(m.npm ?? {}), ...Object.keys(m.npm_dev ?? {})];
  })));
  const unused = [...Object.keys(manifest.npm ?? {}), ...Object.keys(manifest.npm_dev ?? {})].filter((p) => !stillUsed.has(p)).sort();
  const lines = [`removed ${id} from ${root.dest}${handEdited.length > 0 ? ` (--force: ${handEdited.length} hand-edited file(s) deleted)` : ""}`];
  if (gone) lines.push(`${dir} was already gone: the module was dropped from the lock and the generated files were regenerated`);
  if (ours.length > 0) lines.push(`package.json scripts removed: ${ours.join(", ")}`);
  if (kept.length > 0) lines.push(`package.json scripts kept (edited since add): ${kept.join(", ")}`);
  if (manifest.db) lines.push(`tables left in the database: ${manifest.db.tables.join(", ") || "(none)"}; applied migrations and data are not touched`);
  if (unused.length > 0) lines.push(`dependencies no installed module uses any more (left in package.json): ${unused.join(", ")}`);
  for (const rel of report.kept) lines.push(`kept ${rel}: it is no longer generated but was edited; delete it by hand if unused`);
  ctx.out.respond({ ok: true, removed: id, scripts_removed: ours, tables_kept: manifest.db?.tables ?? [], unused_dependencies: unused, generated_kept: report.kept }, lines);
  return EXIT.ok;
}
