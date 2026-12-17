// The install engine shared by `new` and `add`: resolve the closure, plan every write (copies, scaffold files,
// package.json, generated files) and check every conflict first, then write. A refused install writes nothing.
import { existsSync, readFileSync } from "node:fs";
import { FoundryError, closure, fail, loadPinsAt, pinned } from "../../cli/src/index.mjs";
import { splitRef } from "../../cli/src/registry.mjs";
import { applyModuleCopy, planModuleCopy } from "./copy.mjs";
import { ensureEnvLocal, envEntries } from "./env.mjs";
import { findInstalled, hashOf, rootFor, roots, writeLock } from "./lock.mjs";
import { mergePackage } from "./package-merge.mjs";
import { inside, writeInside } from "./safe.mjs";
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
  const scaffold = copies.flatMap((c) => c.scaffold.map((s) => ({ ...s, module: c.id })));
  for (const s of scaffold) {
    if (existsSync(inside(appDir, s.rel)) || Object.hasOwn(lock.template_files, s.rel)) fail("FND-E024", { path: s.rel });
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
  const pkgPath = inside(appDir, PACKAGE_FILE);
  const pkgBefore = existsSync(pkgPath) ? readFileSync(pkgPath, "utf8") : "{}\n";
  const pkg = mergePackage(pkgBefore, wanted, { scriptOwner: scriptOwnerOf(model) });
  const extra = copies.map((c) => ({ dest: root.dest, id: c.id, manifest: registry.modules.get(c.id).manifest, files: new Set(c.files.map((f) => f.rel)) }));
  const after = { ...lock, modules: { ...lock.modules } };
  const wire = planWire(appDir, after, appModel(appDir, lock, extra));
  for (const s of scaffold) if (wire.files.has(s.rel)) fail("FND-E024", { path: s.rel });
  const requester = new Map();
  for (const id of order) for (const ref of registry.modules.get(id).manifest.requires) if (!requester.has(splitRef(ref).id)) requester.set(splitRef(ref).id, id);
  const added = (id) => (ids.includes(id) ? addedBy : requester.get(id) ?? addedBy);
  return { root, order, copies, scaffold, pkg, pkgChanged: pkg.text !== pkgBefore, wire, extra, added, incoming };
}

/** Write a planned install and the lock. Returns { modules, envNames, contributes }. */
export function applyInstall({ appDir, lock, plan }) {
  for (const copy of plan.copies) {
    const { manifest } = plan.incoming.find((e) => e.id === copy.id);
    const files = applyModuleCopy(appDir, copy, { owned: manifest.install === "owned" });
    plan.root.modules[copy.id] = { version: manifest.version, api: manifest.api, install: manifest.install, added_by: plan.added(copy.id), files };
  }
  for (const s of plan.scaffold) {
    writeInside(appDir, s.rel, readFileSync(s.src));
    lock.template_files[s.rel] = { sha256: hashOf(readFileSync(s.src)), zone: "scaffold" };
  }
  if (plan.pkgChanged) writeInside(appDir, PACKAGE_FILE, plan.pkg.text);
  applyWire(appDir, lock, plan.wire);
  const model = appModel(appDir, lock);
  const envNames = ensureEnvLocal(appDir, envEntries(model).filter((e) => plan.copies.some((c) => c.id === e.module)));
  writeLock(appDir, lock);
  const contributes = plan.incoming.flatMap(({ id, manifest }) => Object.entries(manifest.contributes ?? {}).flatMap(([registry, items]) => items.map((item) => ({ module: id, registry, item }))));
  return { modules: plan.copies.map((c) => c.id), envNames, contributes };
}

/** Lines that tell the agent what to paste into the thin registries and what the install changed. */
export function installLines(lock, plan, result) {
  const lines = [`installed ${result.modules.length} module(s) into ${plan.root.dest}: ${result.modules.join(", ") || "(none new)"}`];
  for (const [key, names] of Object.entries(plan.pkg.added)) lines.push(`package.json ${key}: + ${names.join(", ")}`);
  if (result.envNames.length > 0) lines.push(`.env.local: added ${result.envNames.join(", ")} (values not shown)`);
  for (const c of result.contributes) lines.push(`add to ${lock.dest}/registry/${c.registry}.ts (${c.module}): ${JSON.stringify(c.item)}`);
  const tables = plan.incoming.filter((e) => e.manifest.db).map((e) => e.id);
  if (tables.length > 0) lines.push(`migrations to apply: ${tables.join(", ")} (npm run db -- migrate when db-migrate is installed)`);
  lines.push(`next: read ${result.modules.map((id) => `${plan.root.dest}/${id}/AGENT.md`).slice(0, 3).join(", ") || "the AGENT.md of the modules you touch"}`);
  return lines;
}

export const installedIds = (lock) => roots(lock).flatMap((r) => Object.keys(r.modules));
