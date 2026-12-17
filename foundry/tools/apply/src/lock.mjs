// foundry.lock.json: find the app, read and validate the lock, write it in canonical order, and read the manifests of
// the installed copies. The lock is the truth about what is installed; it stores relative paths only.
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fail, readJsonIf } from "../../cli/src/index.mjs";
import { formatErrors, validateDocument } from "../../cli/src/contract.mjs";
import { sha256 } from "../../cli/src/fsx.mjs";
import { destPath, inside, relPath, writeInside } from "./safe.mjs";

export const LOCK_FILE = "foundry.lock.json";
export const DEFAULT_DEST = "src/foundry";
export const hashOf = (data) => `sha256:${sha256(data)}`;

/** The app directory: cwd or the nearest ancestor holding foundry.lock.json. FND-E020 when there is none. */
export function findApp(cwd) {
  let dir = resolve(cwd);
  for (;;) {
    if (existsSync(join(dir, LOCK_FILE))) return dir;
    const up = dirname(dir);
    if (up === dir) return fail("FND-E020", { detail: `no ${LOCK_FILE} in this directory or above it` });
    dir = up;
  }
}

/** Parse and validate the lock. Any schema violation is FND-E020 with the first finding (never the content). */
export function readLock(appDir) {
  let lock;
  try {
    lock = JSON.parse(readFileSync(join(appDir, LOCK_FILE), "utf8"));
  } catch {
    return fail("FND-E020", { detail: `${LOCK_FILE} is not readable JSON` });
  }
  const { valid, errors } = validateDocument("lock", lock);
  if (!valid) fail("FND-E020", { detail: formatErrors(errors)[0] ?? "schema violation" });
  return lock;
}

const sortKeys = (obj, fn = (v) => v) => Object.fromEntries(Object.keys(obj).sort().map((k) => [k, fn(obj[k])]));
const sortModule = (m) => ({ version: m.version, api: m.api, install: m.install, added_by: m.added_by, files: sortKeys(m.files) });

/** The lock in canonical key order, so equal content is equal bytes. */
export function canonical(lock) {
  return {
    foundry: lock.foundry,
    template: { id: lock.template.id, version: lock.template.version, options: sortKeys(lock.template.options) },
    dest: lock.dest,
    themes: sortKeys(lock.themes),
    pins_hash: lock.pins_hash,
    modules: sortKeys(lock.modules, sortModule),
    template_files: sortKeys(lock.template_files),
    generated: sortKeys(lock.generated),
    detached: [...lock.detached].sort(),
    workspaces: sortKeys(lock.workspaces, (w) => ({ dest: w.dest, modules: sortKeys(w.modules, sortModule) })),
  };
}

/** Validate and write the lock. A lock this unit cannot validate is a bug, never written. */
export function writeLock(appDir, lock) {
  const doc = assertLockValid(lock);
  writeInside(appDir, LOCK_FILE, `${JSON.stringify(doc, null, 2)}\n`);
  return doc;
}

/** The canonical lock, or FND-E090 when it would not validate (planners call it on the projected lock before writing). */
export function assertLockValid(lock) {
  const doc = canonical(lock);
  const { valid, errors } = validateDocument("lock", doc);
  if (!valid) fail("FND-E090", { detail: `refusing to write an invalid lock (${formatErrors(errors)[0]})` });
  return doc;
}

/** Foundry's own version (root package.json) and the hash of pins.json, both recorded in a new lock. */
export function kitFacts(home) {
  const pkg = readJsonIf(join(home, "package.json"), home);
  const kit = typeof pkg?.version === "string" && /^\d+\.\d+\.\d+(-[0-9A-Za-z.-]+)?$/.test(pkg.version) ? pkg.version : "0.0.0";
  const pinsPath = join(home, "pins.json");
  return { kit, pins_hash: hashOf(existsSync(pinsPath) ? readFileSync(pinsPath) : "{}") };
}

export function emptyLock({ template, dest, kit, pins_hash }) {
  return { foundry: { schema: 1, kit }, template, dest, themes: {}, pins_hash, modules: {}, template_files: {}, generated: {}, detached: [], workspaces: {} };
}

/**
 * Install roots: the main root (lock.dest, lock.modules) first, then each workspace in key order.
 * Each is { key, dest, modules } where modules is the live lock object (mutations land in the lock).
 */
export function roots(lock) {
  const list = [{ key: null, dest: lock.dest, modules: lock.modules }];
  for (const key of Object.keys(lock.workspaces).sort()) list.push({ key, dest: lock.workspaces[key].dest, modules: lock.workspaces[key].modules });
  return list;
}

/** The root installing into dest, created as a workspace when it is new (key = dest). */
export function rootFor(lock, dest) {
  if (dest === undefined || dest === lock.dest) return roots(lock)[0];
  destPath(dest);
  lock.workspaces[dest] ??= { dest, modules: {} };
  return roots(lock).find((r) => r.key === dest);
}

/** Where an installed module lives: { root, entry } or null. */
export function findInstalled(lock, id) {
  for (const root of roots(lock)) if (Object.hasOwn(root.modules, id)) return { root, entry: root.modules[id] };
  return null;
}

/** The manifest of an installed copy, validated: an edited or broken copy is FND-E020, never trusted half way. */
export function installedManifest(appDir, dest, id) {
  const rel = relPath(`${dest}/${id}/module.json`, `module ${id}`);
  let doc;
  try {
    doc = JSON.parse(readFileSync(inside(appDir, rel), "utf8"));
  } catch {
    return fail("FND-E020", { detail: `${rel} is missing or not JSON; if the module was deleted, \`foundry remove ${id}\` drops it` });
  }
  const { valid, errors } = validateDocument("module", doc);
  if (!valid || doc.id !== id) fail("FND-E020", { detail: `${rel} is not a valid manifest (${valid ? "id differs" : formatErrors(errors)[0]})` });
  return doc;
}
