// Copy-in: a module's copy set goes byte for byte into <dest>/<id>/, every file is hashed into the lock, and an owned
// module also gets its pristine merge base under .foundry/base/<id>/. Nothing a module ships is rewritten.
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { copySet, fail } from "../../cli/src/index.mjs";
import { hashOf } from "./lock.mjs";
import { copyInside, inside, relPath } from "./safe.mjs";

export const BASE_DIR = ".foundry/base";

/**
 * What installing one registry module writes: { id, dest, dir, files: [{ rel, src, hash }], scaffold: [{ rel, src, hash }] }.
 * PROVENANCE.md, PINS-REQUEST.json and files.exclude never travel; --no-tests drops test/.
 */
export function planModuleCopy(appDir, dest, entry, { noTests = false } = {}) {
  const { id, manifest } = entry;
  const dir = relPath(`${dest}/${id}`, `module ${id}`);
  if (existsSync(inside(appDir, dir))) fail("FND-E024", { path: dir });
  const files = copySet(entry.dir, manifest, { noTests }).map((rel) => {
    relPath(rel, `a file of ${id}`);
    const src = join(entry.dir, rel);
    return { rel, src, hash: hashOf(readFileSync(src)) };
  });
  const scaffold = (manifest.files?.scaffold ?? []).map((path) => scaffoldTarget(entry, path));
  return { id, dest, dir, files, scaffold };
}

/** A module scaffold entry is `scaffold/<app path>`: copied once to <app path> and tracked as scaffold zone. */
function scaffoldTarget(entry, path) {
  relPath(path, `files.scaffold of ${entry.id}`);
  if (!path.startsWith("scaffold/")) fail("FND-E020", { detail: `files.scaffold of ${entry.id} must list files under scaffold/` });
  const src = join(entry.dir, path);
  if (!existsSync(src)) fail("FND-E020", { detail: `files.scaffold of ${entry.id} names a file the module lacks` });
  return { rel: relPath(path.slice("scaffold/".length), `files.scaffold of ${entry.id}`), src, hash: hashOf(readFileSync(src)) };
}

/** Write the copy (and the base for an owned module). Returns the lock entry's files map. */
export function applyModuleCopy(appDir, plan, { owned }) {
  const files = {};
  for (const f of plan.files) {
    copyInside(appDir, f.src, `${plan.dir}/${f.rel}`);
    if (owned) copyInside(appDir, f.src, `${BASE_DIR}/${plan.id}/${f.rel}`);
    files[f.rel] = f.hash;
  }
  return files;
}

/** Files of an installed module whose bytes differ from the lock, or that the lock does not know: { edited, extra }. */
export function moduleDrift(appDir, dest, id, lockFiles, onDisk) {
  const edited = [];
  for (const [rel, hash] of Object.entries(lockFiles)) {
    const abs = inside(appDir, `${dest}/${id}/${rel}`);
    if (!existsSync(abs) || hashOf(readFileSync(abs)) !== hash) edited.push(rel);
  }
  const extra = onDisk.filter((rel) => !Object.hasOwn(lockFiles, rel));
  return { edited: edited.sort(), extra };
}
