// The install engine shared by `new` and `add`: resolve the closure, plan every write (copies, scaffold files,
// package.json, generated files) and check every conflict first, then write. A refused install writes nothing.
import { existsSync, lstatSync, readFileSync } from "node:fs";
import { FoundryError, closure, fail, loadPinsAt, pinned } from "../../cli/src/index.mjs";
import { splitRef } from "../../cli/src/registry.mjs";
import { BASE_DIR, applyModuleCopy, planModuleCopy } from "./copy.mjs";
import { applyEnvLocal, envEntries, planEnvLocal } from "./env.mjs";
import { assertLockValid, findInstalled, hashOf, rootFor, roots, writeLock } from "./lock.mjs";
import { mergePackage } from "./package-merge.mjs";
import { checkTarget, inside, readShared, writeInside } from "./safe.mjs";
import { appModel, applyWire, planWire } from "./wire.mjs";

export const PACKAGE_FILE = "package.json";
const SCRIPT = /^node (bin\/[A-Za-z0-9_./-]+\.mjs)( .*)?$/;

const throwConflict = (c) => { throw new FoundryError(c.code, c.params); };

/** Conflicts between modules about to be installed and those already installed: exclusive capability, env owner, prefix. */
function crossConflicts(registry, model, dest, incoming) {
  const installed = model.roots.flatMap((r) => [...r.manifests].map(([id, m]) => ({ id, m, dest: r.dest })));
  const exclusive = new Set(Object.entries(registry.capabilities).filter(([, v]) => v.exclusive).map(([k]) => k));
  for (const { id, manifest } of incoming) {
    for (const old of installed) {
      const caps = new Set([...(old.m.provides ?? []), ...(old.m.exclusive ?? [])]);
      const ex = [...(manifest.exclusive ?? []), ...(old.m.exclusive ?? []), ...[...caps].filter((c) => exclusive.has(c))];
      const clash = [...(manifest.provides ?? []), ...(manifest.exclusive ?? [])].find((c) => caps.has(c) && ex.includes(c));
      if (clash && old.dest === dest) fail("FND-E012", { capability: clash, first: old.id, second: id, option: "(none: remove one of the two)" });
      const env = (manifest.env ?? []).find((e) => (old.m.env ?? []).some((o) => o.name === e.name));
      if (env) fail("FND-E081", { name: env.name, first: old.id, second: id });
      if (manifest.db && old.m.db?.prefix === manifest.db.prefix) fail("FND-E082", { prefix: manifest.db.prefix, first: old.id, second: id });
    }
  }
}

/** Who owns an existing package.json script: the installed module that declares it, else the app. */
function scriptOwnerOf(model) {
  const owners = new Map();
  for (const root of model.roots) for (const [id, m] of root.manifests) for (const name of Object.keys(m.scripts ?? {})) owners.set(name, `module ${id}`);
  return (name) => owners.get(name) ?? "the app's package.json";
}

/** The npm script a module command becomes: `node bin/x.mjs a` -> `node <dest>/<id>/bin/x.mjs a`. */
export function rewriteScript(dest, id, command) {
  const m = SCRIPT.exec(command);
  if (!m || /[\r\n\u2028\u2029]/.test(command)) fail("FND-E020", { detail: `a script of ${id} is not "node bin/<file>.mjs [args]"` });
  return `node ${dest}/${id}/${m[1]}${m[2] ?? ""}`;
}

/**
 * Plan installing ids (and their requires closure) into the root at dest. Throws on any conflict; writes nothing.
 * Returns everything apply needs, including the merged package.json text and the wire plan.
 */
export function planInstall({ home, registry, appDir, lock, dest, ids, noTests = false, withOptional = false, addedBy }) {
  for (const id of ids) {
    const found = findInstalled(lock, id);
    if (found) fail("FND-E022", { module: id, installed: `${found.root.dest}/${id}` });
  }
  const { order, conflicts } = closure(registry, ids, { withOptional });
  if (conflicts.length > 0) throwConflict(conflicts[0]);
  const model = appModel(appDir, lock);
  const root = rootFor(lock, dest);
  const incoming = [];
  for (const id of order) {
    const found = findInstalled(lock, id);
    if (found && found.root.dest !== root.dest) fail("FND-E022", { module: id, installed: `${found.root.dest}/${id} (one module, one install root)` });
    if (!found) incoming.push(registry.modules.get(id));
  }
  crossConflicts(registry, model, root.dest, incoming);
  const copies = incoming.map((entry) => planModuleCopy(appDir, root.dest, entry, { noTests }));
  const scaffold = planScaffold(appDir, lock, copies);
  for (const c of copies) {
    const owned = registry.modules.get(c.id).manifest.install === "owned";
    for (const f of c.files) {
      checkTarget(appDir, `${c.dir}/${f.rel}`);
      if (owned) checkTarget(appDir, `${BASE_DIR}/${c.id}/${f.rel}`);
    }
  }
  const pins = loadPinsAt(home).npm ?? {};
  const wanted = { dependencies: {}, devDependencies: {}, scripts: {} };
  for (const { id, manifest } of incoming) {
    for (const [key, table] of [["dependencies", manifest.npm], ["devDependencies", manifest.npm_dev]]) {
      for (const name of Object.keys(table ?? {})) {
        const version = pinned(pins, name);
        if (version === undefined) fail("FND-E073", { package: name, module: id });
        wanted[key][name] = version;
      }
    }
    for (const [name, command] of Object.entries(manifest.scripts ?? {})) {
      if (Object.hasOwn(wanted.scripts, name)) fail("FND-E025", { script: name, existing: `declared by ${wanted.scripts[name].owner} and by module ${id}` });
      wanted.scripts[name] = { command: rewriteScript(root.dest, id, command), owner: `module ${id}` };
    }
  }
  for (const name of Object.keys(wanted.devDependencies)) if (Object.hasOwn(wanted.dependencies, name)) delete wanted.devDependencies[name];
  const pkgBefore = readShared(appDir, PACKAGE_FILE) ?? "{}\n";
  const pkg = mergePackage(pkgBefore, wanted, { scriptOwner: scriptOwnerOf(model) });
  if (pkg.text !== pkgBefore) checkTarget(appDir, PACKAGE_FILE);
  const requester = new Map();
  for (const id of order) for (const ref of registry.modules.get(id).manifest.requires) if (!requester.has(splitRef(ref).id)) requester.set(splitRef(ref).id, id);
  const added = (id) => (ids.includes(id) ? addedBy : requester.get(id) ?? addedBy);
  const entries = new Map(copies.map((c) => {
    const { manifest } = registry.modules.get(c.id);
    return [c.id, { version: manifest.version, api: manifest.api, install: manifest.install, added_by: added(c.id), files: Object.fromEntries(c.files.map((f) => [f.rel, f.hash])) }];
  }));
  // The lock as it will be written, so the CLAUDE.md block, the generated set and the lock itself are checked now.
  const projected = structuredClone(lock);
  recordInstall(projected, root.dest, entries, scaffold);
  const extra = copies.map((c) => ({ dest: root.dest, id: c.id, manifest: registry.modules.get(c.id).manifest, files: new Set(c.files.map((f) => f.rel)) }));
  const withNew = appModel(appDir, lock, extra);
  const wire = planWire(appDir, projected, withNew, { forWrite: true, claudeLock: projected });
  for (const s of scaffold) if (wire.files.has(s.rel)) fail("FND-E024", { path: s.rel });
  projected.generated = Object.fromEntries([...wire.files].map(([rel, text]) => [rel, hashOf(text)]));
  assertLockValid(projected);
  const env = planEnvLocal(appDir, envEntries(withNew).filter((e) => entries.has(e.module)));
  return { root, order, copies, scaffold, entries, pkg, pkgChanged: pkg.text !== pkgBefore, wire, env, extra, added, incoming };
}

/**
 * Scaffold files of the incoming modules: { rel, src, hash, module, action: "write" | "keep" }. A file at the target that
 * the lock does not track, or tracks with other bytes than this module's file (a template file, another module's), is
 * the app's: FND-E024. A target tracked with exactly this file's bytes was scaffolded by an earlier add of the module
 * (then removed): it is kept as the app has it now, edited or not, and written again only when it is missing.
 */
function planScaffold(appDir, lock, copies) {
  const out = [];
  for (const c of copies) {
    for (const s of c.scaffold) {
      if (out.some((o) => o.rel === s.rel)) fail("FND-E024", { path: `${s.rel} (scaffolded by two modules)` });
      const tracked = Object.hasOwn(lock.template_files, s.rel) ? lock.template_files[s.rel] : null;
      const abs = inside(appDir, s.rel);
      const present = existsSync(abs) || isLink(abs);
      if (present && (tracked === null || tracked.zone !== "scaffold" || tracked.sha256 !== s.hash)) fail("FND-E024", { path: s.rel });
      if (!present) checkTarget(appDir, s.rel);
      out.push({ ...s, module: c.id, action: present ? "keep" : "write" });
    }
  }
  return out;
}

const isLink = (abs) => { try { return lstatSync(abs).isSymbolicLink(); } catch { return false; } };

/** Record an install in a lock (the real one, or a projected copy): module entries and scaffold files. */
function recordInstall(lock, dest, entries, scaffold) {
  const root = rootFor(lock, dest);
  for (const [id, entry] of entries) root.modules[id] = structuredClone(entry);
  for (const s of scaffold) if (s.action === "write") lock.template_files[s.rel] = { sha256: s.hash, zone: "scaffold" };
}

/**
 * Write a planned install and the lock. Every refusal was raised by planInstall, so this only writes. Returns
 * { modules, envNames, contributes, keptScaffold }.
 */
export function applyInstall({ appDir, lock, plan }) {
  for (const copy of plan.copies) {
    const { manifest } = plan.incoming.find((e) => e.id === copy.id);
    applyModuleCopy(appDir, copy, { owned: manifest.install === "owned" });
  }
  for (const s of plan.scaffold) if (s.action === "write") writeInside(appDir, s.rel, readFileSync(s.src));
  recordInstall(lock, plan.root.dest, plan.entries, plan.scaffold);
  if (plan.pkgChanged) writeInside(appDir, PACKAGE_FILE, plan.pkg.text);
  applyWire(appDir, lock, plan.wire);
  const envNames = applyEnvLocal(appDir, plan.env);
  writeLock(appDir, lock);
  const contributes = plan.incoming.flatMap(({ id, manifest }) => Object.entries(manifest.contributes ?? {}).flatMap(([registry, items]) => items.map((item) => ({ module: id, registry, item }))));
  const keptScaffold = plan.scaffold.filter((s) => s.action === "keep").map((s) => s.rel);
  return { modules: plan.copies.map((c) => c.id), envNames, contributes, keptScaffold };
}

/** Lines that tell the agent what to paste into the thin registries and what the install changed. */
export function installLines(lock, plan, result) {
  const lines = [`installed ${result.modules.length} module(s) into ${plan.root.dest}: ${result.modules.join(", ") || "(none new)"}`];
  for (const [key, names] of Object.entries(plan.pkg.added)) lines.push(`package.json ${key}: + ${names.join(", ")}`);
  for (const rel of result.keptScaffold ?? []) lines.push(`scaffold ${rel}: kept as the app has it (scaffolded by an earlier add)`);
  if (result.envNames.length > 0) lines.push(`.env.local: added ${result.envNames.join(", ")} (values not shown)`);
  for (const c of result.contributes) lines.push(`add to ${lock.dest}/registry/${c.registry}.ts (${c.module}): ${JSON.stringify(c.item)}`);
  const tables = plan.incoming.filter((e) => e.manifest.db).map((e) => e.id);
  if (tables.length > 0) lines.push(`migrations to apply: ${tables.join(", ")} (npm run db -- migrate when db-migrate is installed)`);
  lines.push(`next: read ${result.modules.map((id) => `${plan.root.dest}/${id}/AGENT.md`).slice(0, 3).join(", ") || "the AGENT.md of the modules you touch"}`);
  return lines;
}

export const installedIds = (lock) => roots(lock).flatMap((r) => Object.keys(r.modules));
