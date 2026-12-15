// Registry loading: manifests are read straight from the checkout (no index to rebuild before searching).
// An invalid manifest is reported in `problems` and left out, never half trusted.
import { readdirSync } from "node:fs";
import { join } from "node:path";
import { loadAliases, loadCapabilities, loadSynonyms, resolveAlias, validateDocument, formatErrors } from "./contract.mjs";
import { fail } from "./errors.mjs";
import { isDir, isFile, readJson, readJsonIf, MODULE_ID } from "./fsx.mjs";

export const STATUS_OK = {
  verified: ["verified"],
  "verified-offline": ["verified", "verified-offline"],
  "verified-partial": ["verified", "verified-offline", "verified-partial"],
};
export const meetsStatus = (actual, need) => (STATUS_OK[need] ?? [need]).includes(actual);
export const splitRef = (ref) => { const at = ref.lastIndexOf("@"); return { id: ref.slice(0, at), api: Number(ref.slice(at + 1)) }; };

const subdirs = (dir) => (isDir(dir) ? readdirSync(dir, { withFileTypes: true }).filter((e) => e.isDirectory() && MODULE_ID.test(e.name)).map((e) => e.name).sort() : []);

function loadKind(home, folder, file, kind, problems) {
  const found = new Map();
  for (const id of subdirs(join(home, folder))) {
    const path = join(home, folder, id, file);
    if (!isFile(path)) continue;
    let doc;
    try {
      doc = readJson(path, home);
    } catch {
      problems.push({ id, path: `${folder}/${id}/${file}`, message: "not valid JSON" });
      continue;
    }
    const { valid, errors } = validateDocument(kind, doc);
    if (!valid) problems.push({ id, path: `${folder}/${id}/${file}`, message: formatErrors(errors)[0] ?? "schema violation" });
    else if (doc.id !== id) problems.push({ id, path: `${folder}/${id}/${file}`, message: `id "${doc.id}" differs from the directory name` });
    else found.set(id, { id, dir: join(home, folder, id), manifest: doc });
  }
  return found;
}

/** { modules: Map, templates: Map, problems, capabilities, synonyms, aliases, provides: Map<capability, ids[]> } */
export function loadRegistry(home) {
  const problems = [];
  const modules = loadKind(home, "modules", "module.json", "module", problems);
  const templates = loadKind(home, "templates", "template.json", "template", problems);
  const provides = new Map();
  for (const { id, manifest } of modules.values()) for (const cap of manifest.provides ?? []) provides.set(cap, [...(provides.get(cap) ?? []), id]);
  return { home, modules, templates, problems, provides, capabilities: loadCapabilities(), synonyms: loadSynonyms(), aliases: loadAliases() };
}

export function editDistance(a, b) {
  const row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i += 1) {
    let prev = row[0];
    row[0] = i;
    for (let j = 1; j <= b.length; j += 1) {
      const keep = row[j];
      row[j] = Math.min(row[j] + 1, row[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = keep;
    }
  }
  return row[b.length];
}

/** Up to n known names closest to the one typed: substring or prefix hits first, then edit distance. */
export function nearest(name, names, n = 3) {
  const q = String(name).toLowerCase().slice(0, 60);
  const scored = [...names].map((candidate) => {
    const sub = q.length >= 3 && (candidate.includes(q) || q.includes(candidate)) ? 0 : 1;
    return { candidate, sub, d: editDistance(q, candidate) };
  }).filter((s) => s.sub === 0 || s.d <= Math.max(3, Math.ceil(q.length / 2)));
  return scored.sort((a, b) => a.sub - b.sub || a.d - b.d || (a.candidate < b.candidate ? -1 : 1)).slice(0, n).map((s) => s.candidate);
}

/** Resolve a typed name to a module, a template (`template:<id>` or a bare template id) or an alias. Throws FND-E010. */
export function lookup(registry, name) {
  const text = String(name);
  if (text.startsWith("template:")) {
    const id = text.slice(9);
    const template = registry.templates.get(id);
    if (template) return { kind: "template", id, entry: template };
    return unknown(registry, text, [...registry.templates.keys()].map((t) => `template:${t}`));
  }
  const module = registry.modules.get(text);
  if (module) return { kind: "module", id: text, entry: module };
  if (registry.templates.has(text)) return { kind: "template", id: text, entry: registry.templates.get(text) };
  const alias = resolveAlias(text);
  if (alias) {
    const ids = alias.ids.filter((id) => registry.modules.has(id));
    if (ids.length > 0) return { kind: "alias", id: text, ids, entries: ids.map((id) => registry.modules.get(id)) };
  }
  return unknown(registry, text, [...registry.modules.keys(), ...registry.templates.keys(), ...Object.keys(registry.aliases)]);
}

function unknown(registry, name, pool) {
  const near = nearest(name, pool);
  return fail("FND-E010", { name, nearest: near.length > 0 ? near.join(", ") : "(nothing close)" });
}

/** The last verify receipt of a module, when module-verify wrote one: { status, content_hash } or null. */
export const receiptOf = (home, id) => readJsonIf(join(home, ".verify", `${id}.json`), home);

/** The pinned version of a package, own properties only (a name such as "__proto__" is never a pin). */
export const pinned = (table, name) => (Object.hasOwn(table ?? {}, name) ? table[name] : undefined);

/** pins.json of this checkout; an empty table when the file is absent so a fixture checkout still plans. */
export const loadPinsAt = (home) => readJsonIf(join(home, "pins.json"), home) ?? { npm: {}, pip: {}, pub: {} };
