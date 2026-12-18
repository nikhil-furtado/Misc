// Dependency resolution (FRAMEWORK-SPEC 5.2): closure over `requires`, topological order with ties broken by id,
// conflict detection (exclusive capabilities, env owners, table prefixes) and template composition with options.
import { fail, usage } from "./errors.mjs";
import { lookup, meetsStatus, nearest, splitRef } from "./registry.mjs";

/** Closure of the given module ids: { order, conflicts: [{ code, params }] }. Missing ids throw FND-E010. */
export function closure(registry, roots, { withOptional = false } = {}) {
  const conflicts = [];
  const seen = new Set();
  const queue = [...roots];
  for (const id of roots) {
    if (!registry.modules.has(id)) lookup(registry, id);
  }
  while (queue.length > 0) {
    const id = queue.shift();
    if (seen.has(id)) continue;
    seen.add(id);
    const { manifest } = registry.modules.get(id);
    const refs = [...manifest.requires, ...(withOptional ? manifest.optional ?? [] : [])];
    for (const ref of refs.sort()) {
      const { id: dep, api } = splitRef(ref);
      const target = registry.modules.get(dep);
      if (!target) conflicts.push({ code: "FND-E011", params: { id: dep, required_by: id, wanted_api: api, found: "no such module" } });
      else if (target.manifest.api !== api) conflicts.push({ code: "FND-E011", params: { id: dep, required_by: id, wanted_api: api, found: `api ${target.manifest.api}` } });
      else queue.push(dep);
    }
  }
  const order = topo(registry, seen, conflicts);
  conflicts.push(...capabilityConflicts(registry, order), ...ownerConflicts(registry, order));
  return { order, conflicts };
}

function topo(registry, ids, conflicts) {
  const deps = new Map([...ids].map((id) => [id, new Set(registry.modules.get(id).manifest.requires.map((r) => splitRef(r).id).filter((d) => ids.has(d)))]));
  const order = [];
  const pending = new Set(ids);
  while (pending.size > 0) {
    const ready = [...pending].filter((id) => [...deps.get(id)].every((d) => !pending.has(d))).sort();
    if (ready.length === 0) {
      const stuck = [...pending].sort();
      conflicts.push({ code: "FND-E011", params: { id: stuck[0], required_by: stuck[stuck.length - 1], wanted_api: 1, found: "a requires cycle" } });
      return [...order, ...stuck];
    }
    const next = ready[0];
    order.push(next);
    pending.delete(next);
  }
  return order;
}

function capabilityConflicts(registry, order) {
  const out = [];
  const exclusive = new Set(Object.entries(registry.capabilities).filter(([, v]) => v.exclusive).map(([k]) => k));
  for (const id of order) for (const cap of registry.modules.get(id).manifest.exclusive ?? []) exclusive.add(cap);
  for (const cap of [...exclusive].sort()) {
    const providers = order.filter((id) => { const m = registry.modules.get(id).manifest; return (m.provides ?? []).includes(cap) || (m.exclusive ?? []).includes(cap); }).sort();
    for (let i = 1; i < providers.length; i += 1) out.push({ code: "FND-E012", params: { capability: cap, first: providers[0], second: providers[i], option: "(none: drop one of the two ids)" } });
  }
  return out;
}

function ownerConflicts(registry, order) {
  const out = [];
  const owners = new Map();
  const prefixes = new Map();
  for (const id of order) {
    const { env = [], db } = registry.modules.get(id).manifest;
    for (const { name } of env) owners.set(name, [...(owners.get(name) ?? []), id]);
    if (db) prefixes.set(db.prefix, [...(prefixes.get(db.prefix) ?? []), id]);
  }
  for (const [name, ids] of [...owners].sort()) if (ids.length > 1) out.push({ code: "FND-E081", params: { name, first: ids[0], second: ids[1] } });
  for (const [prefix, ids] of [...prefixes].sort()) if (ids.length > 1) out.push({ code: "FND-E082", params: { prefix, first: ids[0], second: ids[1] } });
  return out;
}

/** Template with its `extends` chain merged: { options, always, when, themes, track, version, title }. */
export function mergedTemplate(registry, entry, depth = 0) {
  const t = entry.manifest;
  if (depth > 4) fail("FND-E013", { name: `template ${t.id} extends a chain deeper than 4` });
  if (!t.extends) return { id: t.id, version: t.version, track: t.track, title: t.title, options: t.options, always: [...t.compose.always], when: [...(t.compose.when ?? [])], themes: t.themes };
  const parent = registry.templates.get(t.extends);
  if (!parent) fail("FND-E013", { name: `template ${t.id} extends unknown template ${t.extends}` });
  const base = mergedTemplate(registry, parent, depth + 1);
  return { ...base, id: t.id, version: t.version, track: t.track, title: t.title, options: { ...base.options, ...t.options }, always: [...new Set([...base.always, ...t.compose.always])], when: [...base.when, ...(t.compose.when ?? [])], themes: t.themes ?? base.themes };
}

/** Parse repeated `--option name=value` flags into an object. */
export function parseOptions(list = []) {
  const requested = Object.create(null);
  for (const item of list) {
    const eq = item.indexOf("=");
    if (eq < 1) usage(`option "${item.slice(0, 40)}" must look like name=value`);
    requested[item.slice(0, eq)] = item.slice(eq + 1);
  }
  return requested;
}

/** Apply options to a template: { ids, selected, added, removed, hidden }. Hidden values need a verified unit. */
export function composeTemplate(registry, entry, requested = {}) {
  const t = mergedTemplate(registry, entry);
  for (const [name, value] of Object.entries(requested)) {
    if (!Object.hasOwn(t.options, name)) fail("FND-E013", { name: `option ${name}` });
    if (!t.options[name].values.includes(value)) fail("FND-E013", { name: `${name}=${value}` });
  }
  const selected = Object.fromEntries(Object.entries(t.options).map(([name, def]) => [name, requested[name] ?? def.default]));
  const hidden = [];
  const added = [];
  const removed = [];
  let ids = [...t.always];
  for (const rule of t.when) {
    const [name, value] = rule.option.split("=");
    const wanted = rule.add ?? [];
    const lacking = rule.needs_status ? wanted.map((id) => ({ id, status: registry.modules.get(id)?.manifest.status ?? "not built" })).find((u) => !meetsStatus(u.status, rule.needs_status)) : undefined;
    if (lacking) hidden.push({ option: rule.option, unit: lacking.id, status: lacking.status, need: rule.needs_status });
    if (selected[name] !== value) continue;
    if (lacking) {
      if (requested[name] === value) fail("FND-E014", { option: rule.option, unit: lacking.id, status: lacking.status });
      continue;
    }
    ids = ids.filter((id) => !(rule.remove ?? []).includes(id));
    removed.push(...(rule.remove ?? []).map((id) => ({ option: rule.option, id })));
    for (const id of wanted) if (!ids.includes(id)) ids.push(id);
    added.push(...wanted.map((id) => ({ option: rule.option, id })));
  }
  const missing = ids.find((id) => !registry.modules.has(id));
  if (missing) fail("FND-E010", { name: missing, nearest: nearest(missing, registry.modules.keys()).join(", ") || "(nothing close)" });
  return { template: t, ids, selected, added, removed, hidden };
}
