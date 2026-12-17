// `foundry remove <id>`: refuse while another installed module requires it (exit 3); refuse while any of its files was
// edited or added by hand unless --force; then delete the module directory, its base copy, its lock entry and the npm
// scripts it wrote, and regenerate. Tables, data, migrations and package dependencies are left alone, and it says so.
import { existsSync, readFileSync } from "node:fs";
import { EXIT, fail, walk } from "../../cli/src/index.mjs";
import { splitRef } from "../../cli/src/registry.mjs";
import { BASE_DIR, moduleDrift } from "./copy.mjs";
import { rewriteScript, PACKAGE_FILE, installedIds } from "./install.mjs";
import { findApp, findInstalled, installedManifest, readLock, roots, writeLock } from "./lock.mjs";
import { parsePackage, removeMembers } from "./package-merge.mjs";
import { inside, removeInside, writeInside } from "./safe.mjs";
import { appModel, applyWire, planWire } from "./wire.mjs";

export const spec = {
  name: "remove",
  usage: "remove <id> [--force]",
  summary: "Remove a module no other installed module requires; tables, data and migrations stay",
  positionals: { min: 1, max: 1, names: ["id"] },
  flags: { force: { type: "boolean", doc: "also delete files of the module that were edited or added by hand" } },
};

/** Installed modules (same root) whose requires name id: they block the removal. */
export function dependentsOf(appDir, root, id) {
  return Object.keys(root.modules).filter((other) => other !== id)
    .filter((other) => installedManifest(appDir, root.dest, other).requires.some((ref) => splitRef(ref).id === id)).sort();
}

export async function run(ctx) {
  const appDir = findApp(ctx.cwd);
  const lock = readLock(appDir);
  const id = ctx.positionals[0];
  const found = findInstalled(lock, id);
  if (!found) fail("FND-E010", { name: id, nearest: installedIds(lock).sort().slice(0, 5).join(", ") || "(nothing installed)" });
  const { root, entry } = found;
  const dependents = dependentsOf(appDir, root, id);
  if (dependents.length > 0) fail("FND-E023", { module: id, dependents: dependents.join(", ") });
  const manifest = installedManifest(appDir, root.dest, id);
  const dir = `${root.dest}/${id}`;
  const drift = moduleDrift(appDir, root.dest, id, entry.files, existsSync(inside(appDir, dir)) ? walk(inside(appDir, dir)) : []);
  const handEdited = [...drift.edited.map((f) => `${f} (edited)`), ...drift.extra.map((f) => `${f} (not installed by foundry)`)];
  if (handEdited.length > 0 && !ctx.flags.force) {
    ctx.out.text(handEdited.map((f) => `${dir}/${f}`));
    fail("FND-E021", { file: `${dir}/${handEdited[0].replace(/ \(.*\)$/, "")}`, module: id });
  }

  // Plan the package.json edit and the regeneration before deleting anything.
  const pkgPath = inside(appDir, PACKAGE_FILE);
  const pkgText = existsSync(pkgPath) ? readFileSync(pkgPath, "utf8") : null;
  const scripts = pkgText === null ? {} : parsePackage(pkgText).scripts ?? {};
  const ours = Object.entries(manifest.scripts ?? {}).filter(([name, cmd]) => scripts[name] === rewriteScript(root.dest, id, cmd)).map(([name]) => name);
  const kept = Object.keys(manifest.scripts ?? {}).filter((name) => Object.hasOwn(scripts, name) && !ours.includes(name));
  delete root.modules[id];
  const plan = planWire(appDir, lock, appModel(appDir, lock));

  removeInside(appDir, dir);
  removeInside(appDir, `${BASE_DIR}/${id}`);
  if (pkgText !== null && ours.length > 0) writeInside(appDir, PACKAGE_FILE, removeMembers(pkgText, "scripts", ours));
  if (root.key !== null && Object.keys(root.modules).length === 0) delete lock.workspaces[root.key];
  const report = applyWire(appDir, lock, plan);
  writeLock(appDir, lock);

  const stillUsed = new Set(roots(lock).flatMap((r) => Object.keys(r.modules).flatMap((other) => {
    const m = installedManifest(appDir, r.dest, other);
    return [...Object.keys(m.npm ?? {}), ...Object.keys(m.npm_dev ?? {})];
  })));
  const unused = [...Object.keys(manifest.npm ?? {}), ...Object.keys(manifest.npm_dev ?? {})].filter((p) => !stillUsed.has(p)).sort();
  const lines = [`removed ${id} from ${root.dest}${handEdited.length > 0 ? ` (--force: ${handEdited.length} hand-edited file(s) deleted)` : ""}`];
  if (ours.length > 0) lines.push(`package.json scripts removed: ${ours.join(", ")}`);
  if (kept.length > 0) lines.push(`package.json scripts kept (edited since add): ${kept.join(", ")}`);
  if (manifest.db) lines.push(`tables left in the database: ${manifest.db.tables.join(", ") || "(none)"}; applied migrations and data are not touched`);
  if (unused.length > 0) lines.push(`dependencies no installed module uses any more (left in package.json): ${unused.join(", ")}`);
  for (const rel of report.kept) lines.push(`kept ${rel}: it is no longer generated but was edited; delete it by hand if unused`);
  ctx.out.respond({ ok: true, removed: id, scripts_removed: ours, tables_kept: manifest.db?.tables ?? [], unused_dependencies: unused, generated_kept: report.kept }, lines);
  return EXIT.ok;
}
