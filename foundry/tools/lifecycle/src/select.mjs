// Which modules, themes and template files an upgrade takes: explicit ids or --all, minus detached modules, with the
// --security-only and --major gates and the dependencies a new version raises, in topological order (ties by id).
import { fail, nearest, usage } from "../../cli/src/index.mjs";
import { splitRef } from "../../cli/src/registry.mjs";
import { behindKind, compareVersions, findRow, hasTag, installedRows, kitModule, sectionsBetween } from "./lib.mjs";
import { releaseLines } from "./outdated.mjs";

/** A release needs --major when the api major rises or a [breaking] entry lies between the versions. */
export const needsMajor = (row, kit, sections) => kit.manifest.api > row.entry.api || hasTag(sections, "breaking");

/**
 * { modules: [{ row, kit, from, to, sections, major }], themes: [id], template: entry | null, held: [line], notes: [line] }.
 * Explicit names fail loudly (unknown, detached, needs --major); --all holds what it cannot take and says why.
 */
export function selectUpgrade(ctx, lock, { log = () => {} } = {}) {
  const { registry, flags, positionals } = ctx;
  const all = Boolean(flags.all);
  if (!all && positionals.length === 0) usage("name a module, theme:<id> or template:<id>, or pass --all");
  if (all && positionals.length > 0) usage("pass module names or --all, not both");
  const securityOnly = Boolean(flags["security-only"]);
  const held = [];
  const notes = [];
  const chosen = new Map();
  const installed = installedRows(lock).map((r) => r.id);

  const memo = new Map();
  const consider = (id, explicit) => {
    if (!memo.has(id)) { memo.set(id, true); memo.set(id, decide(id, explicit)); }
    return memo.get(id);
  };
  const decide = (id, explicit) => {
    const row = findRow(lock, id);
    if (!row) return fail("FND-E010", { name: id, nearest: nearest(id, installed).join(", ") || "(no installed module is close)" });
    if (lock.detached.includes(id)) {
      if (explicit) usage(`${id} is detached: foundry upgrade never changes it (foundry outdated still lists its advisories)`);
      return false;
    }
    const kit = kitModule(registry, id);
    if (!kit) {
      if (explicit) fail("FND-E010", { name: id, nearest: "(this Foundry checkout has no such module)" });
      held.push(`${id}: not in this Foundry checkout`);
      return false;
    }
    const from = row.entry.version;
    const to = kit.manifest.version;
    const kind = behindKind(from, to);
    if (!kind) {
      if (explicit) notes.push(`${id} ${from} is current`);
      return true;
    }
    const sections = sectionsBetween(kit.changelog, from, to);
    if (securityOnly && (kind !== "patch" || !hasTag(sections, "security"))) {
      held.push(`${id} ${from} -> ${to}: not a [security] patch release (foundry upgrade ${id} takes it)`);
      return false;
    }
    const major = needsMajor(row, kit, sections);
    if (major && !flags.major) {
      if (explicit) {
        for (const line of releaseLines({ id, from, to, kind, detached: false, api: { from: row.entry.api, to: kit.manifest.api }, sections, advisories: [] })) log(line);
        fail("FND-E031", { module: id, from, to });
      }
      held.push(`${id} ${from} -> ${to}: [breaking] or new api major; read foundry outdated, then foundry upgrade ${id} --major`);
      return false;
    }
    chosen.set(id, { row, kit, from, to, sections, major });
    for (const ref of kit.manifest.requires ?? []) {
      const { id: dep, api } = splitRef(ref);
      const depRow = findRow(lock, dep);
      if (!depRow) fail("FND-E011", { required_by: `${id} ${to}`, id: dep, wanted_api: api, found: `nothing installed (run foundry add ${dep})` });
      if (depRow.entry.api >= api) continue;
      const depKit = kitModule(registry, dep);
      if (!depKit || depKit.manifest.api < api) fail("FND-E011", { required_by: `${id} ${to}`, id: dep, wanted_api: api, found: `api ${depKit?.manifest.api ?? "none"} in this Foundry checkout` });
      if (!consider(dep, explicit) || !chosen.has(dep)) {
        chosen.delete(id);
        held.push(`${id} ${from} -> ${to}: needs ${dep} at api ${api}, which this run does not take`);
        return false;
      }
    }
    return true;
  };

  const themes = [];
  let template = null;
  const names = all ? installed : positionals;
  for (const name of names) {
    if (name.startsWith("theme:")) {
      const id = name.slice(6);
      if (!Object.hasOwn(lock.themes, id)) usage(`theme ${id} is not installed (foundry add theme:${id})`);
      themes.push(id);
    } else if (name.startsWith("template:")) {
      if (name.slice(9) !== lock.template.id) usage(`this app was made from template ${lock.template.id}`);
      template = registry.templates.get(lock.template.id) ?? null;
    } else consider(name, !all);
  }
  if (all && !securityOnly) {
    themes.push(...Object.keys(lock.themes).sort());
    template = registry.templates.get(lock.template.id) ?? null;
  }
  if (securityOnly && (themes.length > 0 || template)) { held.push("themes and template files: not security releases (run without --security-only)"); themes.length = 0; template = null; }
  if (template && compareVersions(template.manifest.version, lock.template.version) <= 0) {
    if (!all) notes.push(`template ${lock.template.id} ${lock.template.version} is current`);
    template = null;
  }
  return { modules: topo([...chosen.values()]), themes: [...new Set(themes)], template, held, notes };
}

/** Dependencies first (requires of the new versions), ties broken by id. */
function topo(items) {
  const byId = new Map(items.map((m) => [m.row.id, m]));
  const out = [];
  const seen = new Set();
  const visit = (m) => {
    if (seen.has(m.row.id)) return;
    seen.add(m.row.id);
    for (const ref of [...(m.kit.manifest.requires ?? [])].sort()) { const dep = byId.get(splitRef(ref).id); if (dep) visit(dep); }
    out.push(m);
  };
  for (const m of items.sort((a, b) => (a.row.id < b.row.id ? -1 : 1))) visit(m);
  return out;
}
