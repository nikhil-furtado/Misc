// `foundry index [--check]` (integrator only): regenerate registry.json, CATALOG.md and advisories/ from the
// manifests. Deterministic: sorted keys, no timestamps, so two runs are byte-identical. With --check nothing is
// written and a stale artifact is FND-E084. Invalid manifests stop the run (FND-E050), they are never indexed.
import { readFileSync, readdirSync, rmSync } from "node:fs";
import { join } from "node:path";
import { formatFndError, validateDocument } from "./contract.mjs";
import { EXIT, fail } from "./errors.mjs";
import { copySet, fileHash, isDir, isFile, readJson, readJsonIf, run as runProgram, sha256, walk, writeFileAtomic } from "./fsx.mjs";
import { loadRegistry, receiptOf } from "./registry.mjs";
import { closure } from "./resolve.mjs";
import { verifiedUnits } from "./units.mjs";

export const spec = {
  name: "index", usage: "index [--check]", summary: "Regenerate registry.json, CATALOG.md and advisories/ (integrator only; builders never run it).",
  positionals: { min: 0 },
  flags: { check: { type: "boolean", doc: "write nothing; exit 1 with FND-E084 when a generated file is stale" } },
};

const sortKeys = (o) => Object.fromEntries(Object.entries(o).sort(([a], [b]) => (a < b ? -1 : 1)));
const uniq = (list) => [...new Set(list)].sort();
const SRC_DIRS = ["src", "routes", "bin", "foundry_kit", "lib", "css", "js"];

function sourceLines(dir) {
  return walk(dir).filter((f) => SRC_DIRS.includes(f.split("/")[0]) && !/(^|\/)test(\/|$)|\.test\./.test(f)).reduce((n, f) => n + readFileSync(join(dir, f), "utf8").split("\n").length - 1, 0);
}

function conflictsOf(registry) {
  const out = [];
  const owners = new Map();
  const prefixes = new Map();
  for (const { id, manifest: m } of registry.modules.values()) {
    for (const e of m.env ?? []) owners.set(e.name, [...(owners.get(e.name) ?? []), { id, python: m.track === "python" }]);
    if (m.db) prefixes.set(m.db.prefix, [...(prefixes.get(m.db.prefix) ?? []), id]);
  }
  for (const [name, list] of owners) {
    const same = list.filter((o) => !o.python);
    if (same.length > 1) out.push({ code: "FND-E081", params: { name, first: same[0].id, second: same[1].id } });
  }
  for (const [prefix, ids] of prefixes) if (ids.length > 1) out.push({ code: "FND-E082", params: { prefix, first: ids[0], second: ids[1] } });
  // An alias may equal a module id only when it resolves to exactly that module (the identity alias); a template id is never allowed.
  const identity = (alias, def) => Array.isArray(def?.to) && def.to.length === 1 && def.to[0] === alias;
  for (const [alias, def] of Object.entries(registry.aliases)) if ((registry.modules.has(alias) && !identity(alias, def)) || registry.templates.has(alias)) out.push({ code: "FND-E083", params: { alias } });
  return out;
}

function collectThemes(registry, home) {
  const themes = {};
  for (const { id: pack, manifest, dir } of registry.modules.values()) {
    if (manifest.kind !== "theme" || !isDir(join(dir, "themes"))) continue;
    for (const file of readdirSync(join(dir, "themes")).filter((f) => f.endsWith(".theme.json")).sort()) {
      const doc = readJson(join(dir, "themes", file), home);
      if (!validateDocument("theme", doc).valid) fail("FND-E050", { module: pack, check: `C01 themes/${file}` });
      themes[doc.id] = { id: doc.id, pack, kind: doc.kind, status: doc.status, ...(doc.reviewed === undefined ? {} : { reviewed: doc.reviewed }), modes: Object.keys(doc.modes).sort(), path: `modules/${pack}/themes/${file}`, sha256: `sha256:${fileHash(join(dir, "themes", file))}` };
    }
  }
  return sortKeys(themes);
}

function collectRecipes(home) {
  const recipes = {};
  const root = join(home, "recipes");
  if (!isDir(root)) return recipes;
  const dirs = readdirSync(root, { withFileTypes: true }).filter((e) => e.isDirectory()).flatMap((e) => [e.name, ...readdirSync(join(root, e.name), { withFileTypes: true }).filter((s) => s.isDirectory()).map((s) => `${e.name}/${s.name}`)]);
  for (const rel of dirs.sort()) {
    const file = join(root, rel, "recipe.json");
    if (!isFile(file)) continue;
    const doc = readJson(file, home);
    if (!validateDocument("recipe", doc).valid) fail("FND-E050", { module: doc.id ?? rel, check: "C01 recipe.json" });
    recipes[doc.id] = { id: doc.id, title: doc.title, summary: doc.summary, pack: doc.pack, status: doc.status, path: `recipes/${rel}`, modules: uniq(doc.compose.modules) };
  }
  return sortKeys(recipes);
}

export function buildRegistry(registry, home) {
  const pinsText = isFile(join(home, "pins.json")) ? readFileSync(join(home, "pins.json"), "utf8") : "";
  // The hash covers the copy set, the files an app receives: PROVENANCE.md and PINS-REQUEST.json never move it.
  const own = Object.fromEntries([...registry.modules].map(([id, { dir, manifest }]) => [id, sha256(copySet(dir, manifest).map((f) => `${f}\0${fileHash(join(dir, f))}`).join("\n"))]));
  const modules = {};
  for (const [id, { manifest: m, dir }] of registry.modules) {
    const hash = `sha256:${sha256(JSON.stringify({ module: own[id], closure: closure(registry, [id]).order.map((c) => [c, own[c]]), pins: sha256(pinsText), node: process.versions.node.split(".")[0] }))}`;
    const receipt = receiptOf(home, id);
    const ok = receipt && String(receipt.status).startsWith("verified") && /^sha256:[0-9a-f]{64}$/.test(receipt.content_hash ?? "");
    const arr = (v) => uniq(v ?? []);
    modules[id] = {
      id, title: m.title, summary: m.summary, version: m.version, api: m.api, layer: m.layer, kind: m.kind, track: m.track, tier: m.tier, cut: m.cut,
      install: m.install, status: m.status, area: id.split("-")[0], path: `modules/${id}`, requires: [...m.requires].sort(), optional: [...(m.optional ?? [])].sort(),
      provides: arr(m.provides), exclusive: arr(m.exclusive), keywords: arr(m.discover.keywords), capabilities: arr(m.discover.capabilities), npm: arr(Object.keys(m.npm ?? {})),
      npm_dev: arr(Object.keys(m.npm_dev ?? {})), pip: arr(Object.keys(m.pip ?? {})), env: arr((m.env ?? []).map((e) => e.name)), uses_env: arr(m.uses_env),
      db_prefix: m.db?.prefix ?? null, tables: arr(m.db?.tables), ports: arr((m.ports ?? []).map((p) => p.name)), needs: arr(m.verify?.needs), src_lines: sourceLines(dir),
      content_hash: hash, verified_hash: ok ? receipt.content_hash : null,
    };
  }
  const done = verifiedUnits(home);
  const templates = {};
  for (const [id, { manifest: t }] of registry.templates) {
    templates[id] = {
      id, title: t.title, version: t.version, track: t.track, status: done.has(`tpl-${id}`) ? "verified" : "draft", path: `templates/${id}`,
      options: Object.fromEntries(Object.entries(t.options).map(([k, v]) => [k, { values: v.values, default: v.default }])),
      compose: [...new Set([...t.compose.always, ...(t.compose.when ?? []).flatMap((r) => r.add ?? [])])], themes: [...t.themes.allowed].sort(), default_theme: t.themes.default,
    };
  }
  const capabilities = {};
  for (const [cap, def] of Object.entries(registry.capabilities)) capabilities[cap] = { default: def.default, providers: uniq(registry.provides.get(cap) ?? []), ...(def.exclusive ? { exclusive: true } : {}) };
  const env = {};
  const prefixes = {};
  for (const { id, manifest: m } of [...registry.modules.values()].sort((a, b) => (a.id < b.id ? -1 : 1))) {
    for (const e of m.env ?? []) if (!env[e.name] || (m.track !== "python" && env[e.name].python)) env[e.name] = { owner: id, required: e.required, secret: e.secret, ...(e.min_length ? { min_length: e.min_length } : {}), python: m.track === "python" };
    if (m.db) prefixes[m.db.prefix] = id;
  }
  for (const [name, e] of Object.entries(env)) {
    delete e.python;
    const users = uniq([...registry.modules.values()].filter((x) => (x.manifest.uses_env ?? []).includes(name)).map((x) => x.id));
    if (users.length > 0) e.used_by = users;
  }
  const themes = collectThemes(registry, home);
  const recipes = collectRecipes(home);
  const pkg = readJsonIf(join(home, "package.json"), home);
  return {
    registry: 1, kit: /^\d+\.\d+\.\d+/.test(pkg?.version ?? "") ? pkg.version : "0.1.0",
    counts: { modules: registry.modules.size, templates: registry.templates.size, themes: Object.keys(themes).length, recipes: Object.keys(recipes).length, capabilities: Object.keys(capabilities).length },
    modules: sortKeys(modules), templates: sortKeys(templates), themes, recipes, capabilities: sortKeys(capabilities), env: sortKeys(env), table_prefixes: sortKeys(prefixes),
  };
}

export function catalogText(reg) {
  const areas = new Map();
  for (const m of Object.values(reg.modules)) areas.set(m.area, [...(areas.get(m.area) ?? []), m]);
  const lines = ["# Foundry catalog", "", `GENERATED by \`foundry index\`; never hand-edited. ${reg.counts.modules} modules, ${reg.counts.templates} templates.`, "", "## Modules", ""];
  for (const [area, list] of [...areas].sort(([a], [b]) => (a < b ? -1 : 1))) lines.push(`### ${area} (${list.length})`, "", ...list.map((m) => `- \`${m.id}\` ${m.version} ${m.layer}/${m.kind}/${m.track} ${m.status}${m.cut === "stretch" ? " stretch" : ""}: ${m.summary}`), "");
  lines.push("## Templates", "", ...Object.values(reg.templates).map((t) => `- \`${t.id}\` ${t.version} ${t.track} ${t.status}: ${t.title}`), "");
  return `${lines.join("\n")}\n`.replace(/\n{3,}/g, "\n\n");
}

/** [security] CHANGELOG bullets under a version heading become { module, fixed_in, severity, summary }. */
export function advisoriesOf(id, changelog) {
  const found = [];
  let version = null;
  for (const line of changelog.split(/\r?\n/)) {
    const head = /^##\s+\[?(\d+\.\d+\.\d+[0-9A-Za-z.+-]*)\]?/.exec(line);
    if (head) { version = head[1]; continue; }
    const tag = /\[security(?::(low|medium|high|critical))?\]/i.exec(line);
    if (version && tag && /^\s*[-*]/.test(line)) found.push({ module: id, fixed_in: version, severity: (tag[1] ?? "high").toLowerCase(), summary: line.replace(/^\s*[-*]\s*/, "").replace(/\[[a-z:]+\]/gi, "").replace(/\s+/g, " ").trim() });
  }
  return found;
}

export function run(ctx) {
  const { home, out, flags } = ctx;
  const registry = loadRegistry(home);
  if (registry.problems.length > 0) {
    const blocks = registry.problems.map((p) => formatFndError("FND-E050", { module: p.id, check: `C01 ${p.message}` }).lines);
    for (const b of blocks) out.errorLines(b);
    return EXIT.verify;
  }
  const conflicts = conflictsOf(registry);
  if (conflicts.length > 0) {
    for (const c of conflicts) out.errorLines(formatFndError(c.code, c.params).lines);
    return EXIT.verify;
  }
  const reg = buildRegistry(registry, home);
  const targets = new Map([["registry.json", `${JSON.stringify(reg, null, 2)}\n`], ["CATALOG.md", catalogText(reg)]]);
  const advisoryDir = join(home, "advisories");
  const wanted = new Map();
  for (const id of registry.modules.keys()) {
    const file = join(home, "modules", id, "CHANGELOG.md");
    const list = isFile(file) ? advisoriesOf(id, readFileSync(file, "utf8")) : [];
    if (list.length > 0) wanted.set(`advisories/${id}.json`, `${JSON.stringify(list, null, 2)}\n`);
  }
  for (const [name, text] of wanted) targets.set(name, text);
  const existing = isDir(advisoryDir) ? readdirSync(advisoryDir).filter((f) => f.endsWith(".json")).map((f) => `advisories/${f}`) : [];
  const stale = [...targets].filter(([name, text]) => !isFile(join(home, name)) || readFileSync(join(home, name), "utf8") !== text).map(([name]) => name);
  const orphans = existing.filter((name) => !wanted.has(name));
  const hook = join(home, "tools", "catalog", "generate.mjs");
  if (flags.check) {
    if (isFile(hook) && runProgram(process.execPath, [hook, "--home", home, "--check"], { cwd: home }).status !== 0) stale.push("catalog/");
    if (stale.length + orphans.length > 0) fail("FND-E084", { detail: [...stale, ...orphans].join(", ") });
    out.respond({ stale: [], modules: reg.counts.modules }, [`index is current: ${reg.counts.modules} modules, ${reg.counts.templates} templates`]);
    return EXIT.ok;
  }
  for (const [name, text] of targets) if (stale.includes(name)) writeFileAtomic(join(home, name), text);
  for (const name of orphans) rmSync(join(home, name), { force: true });
  if (isFile(hook)) {
    const r = runProgram(process.execPath, [hook, "--home", home], { cwd: home, timeout: 600000 });
    if (r.status !== 0) fail("FND-E090", { detail: "tools/catalog/generate.mjs failed" });
  } else out.log("tools/catalog/generate.mjs is not installed: catalog/ was not generated");
  out.respond({ wrote: stale, removed: orphans, counts: reg.counts }, [`index written: ${stale.length} changed, ${targets.size - stale.length} unchanged, ${orphans.length} removed (${reg.counts.modules} modules, ${reg.counts.templates} templates)`]);
  return EXIT.ok;
}
