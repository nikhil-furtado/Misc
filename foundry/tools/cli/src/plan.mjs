// `foundry plan <id...|template:id>`: the dry run of dependency resolution (FRAMEWORK-SPEC 5.2 steps 1 to 4).
// It only reads: no file is created, changed or removed, and no module code runs.
import { readdirSync } from "node:fs";
import { join } from "node:path";
import { formatFndError } from "./contract.mjs";
import { EXIT, usage } from "./errors.mjs";
import { copySet, isDir } from "./fsx.mjs";
import { loadPinsAt, lookup, pinned } from "./registry.mjs";
import { closure, composeTemplate, parseOptions } from "./resolve.mjs";

export const spec = {
  name: "plan", usage: "plan <id...|template:id> [--option k=v] [--with-optional] [--no-tests] [--full]",
  summary: "Dry run: modules, files, npm packages, env, tables, migrations, conflicts, warnings. Writes nothing (40 lines unless --full).",
  positionals: { min: 1, max: 40, names: ["id"] },
  flags: {
    option: { type: "list", doc: "template option, name=value (repeatable)" },
    "with-optional": { type: "boolean", doc: "also add `optional` modules" },
    "no-tests": { type: "boolean", doc: "leave test directories out of the file count" },
    full: { type: "boolean", doc: "print every section in full" },
  },
};

const entryName = (e) => e.name ?? e.id ?? e.key ?? e.label ?? JSON.stringify(e);

/** The plan as data. `ids` are the requested modules; the closure over `requires` is added. */
export function buildPlan(registry, ids, { withOptional = false, noTests = false } = {}) {
  const pins = loadPinsAt(registry.home);
  const { order, conflicts } = closure(registry, ids, { withOptional });
  const plan = { modules: [], files: 0, npm: [], pip: [], env: [], usesEnv: [], tables: [], migrations: [], registryLines: { nav: [], permissions: [], jobs: [] }, conflicts: conflicts.map((c) => ({ ...c, lines: formatFndError(c.code, c.params).lines })), warnings: [] };
  const npm = new Map();
  const pip = new Map();
  for (const id of order) {
    const { manifest: m, dir } = registry.modules.get(id);
    const files = copySet(dir, m, { noTests }).length;
    plan.modules.push({ id, version: m.version, api: m.api, status: m.status, layer: m.layer, files, requested: ids.includes(id) });
    plan.files += files;
    if (m.status === "draft" || m.status === "deprecated") plan.warnings.push(`${id} is ${m.status}`);
    for (const [map, names, table] of [[npm, { ...m.npm, ...m.npm_dev }, pins.npm], [pip, m.pip ?? {}, pins.pip]]) {
      for (const name of Object.keys(names)) {
        if (!map.has(name)) map.set(name, { name, version: pinned(table, name) ?? null, modules: [] });
        map.get(name).modules.push(id);
        if (pinned(table, name) === undefined && !plan.warnings.some((w) => w.startsWith(`${name} `))) plan.warnings.push(`${name} is used by ${id} but is not in pins.json (FND-E073: write a PINS-REQUEST.json)`);
      }
    }
    for (const e of m.env ?? []) plan.env.push({ name: e.name, owner: id, required: e.required, secret: e.secret, min_length: e.min_length ?? null, doc: e.doc });
    plan.usesEnv.push(...(m.uses_env ?? []).map((name) => ({ name, module: id })));
    for (const t of m.db?.tables ?? []) plan.tables.push({ name: t, module: id });
    const migDir = join(dir, m.db?.migrations ?? "migrations");
    if (m.db && isDir(migDir)) plan.migrations.push(...readdirSync(migDir).filter((f) => f.endsWith(".sql")).sort().map((file) => ({ module: id, file })));
    for (const kind of ["nav", "permissions", "jobs"]) for (const e of m.contributes?.[kind] ?? []) plan.registryLines[kind].push({ module: id, name: entryName(e) });
  }
  plan.npm = [...npm.values()].sort((a, b) => (a.name < b.name ? -1 : 1));
  plan.pip = [...pip.values()].sort((a, b) => (a.name < b.name ? -1 : 1));
  const owned = new Set(plan.env.map((e) => e.name));
  for (const u of plan.usesEnv) if (!owned.has(u.name)) plan.warnings.push(`${u.name} is used by ${u.module} but no module in this plan owns it`);
  return plan;
}

const names = (items, max = 8) => (items.length <= max ? items.join(", ") : `${items.slice(0, max).join(", ")} and ${items.length - max} more`);

export function planLines(p, head, { full }) {
  const required = p.env.filter((e) => e.required).length;
  const lines = [...head, `modules ${p.modules.length}: ${names(p.modules.map((m) => m.id), full ? 999 : 8)}`, `files ${p.files} (copy set: PROVENANCE.md never copied)`];
  lines.push(`npm +${p.npm.length}   pip +${p.pip.length}   env ${p.env.length} (${required} required in production)   tables ${p.tables.length}   migrations ${p.migrations.length}   conflicts ${p.conflicts.length === 0 ? "none" : p.conflicts.length}`);
  lines.push(`registry lines: nav ${p.registryLines.nav.length}, permissions ${p.registryLines.permissions.length}, jobs ${p.registryLines.jobs.length}`);
  for (const c of p.conflicts) lines.push(`conflict ${c.lines[0]}`);
  if (full) {
    lines.push("", "modules:", ...p.modules.map((m) => `  ${m.id} ${m.version} api ${m.api} ${m.status} ${m.layer} files ${m.files}${m.requested ? " (requested)" : ""}`));
    lines.push("npm:", ...p.npm.map((n) => `  ${n.name}@${n.version ?? "UNPINNED"}  (${n.modules.join(", ")})`));
    if (p.pip.length > 0) lines.push("pip:", ...p.pip.map((n) => `  ${n.name}==${n.version ?? "UNPINNED"}  (${n.modules.join(", ")})`));
    lines.push("env:", ...p.env.map((e) => `  ${e.name}  ${e.required ? "required" : "optional"}${e.secret ? ", secret" : ""}  ${e.owner}: ${e.doc}`));
    lines.push("tables:", ...p.tables.map((t) => `  ${t.name}  (${t.module})`), "migrations:", ...p.migrations.map((m) => `  ${m.module}/${m.file}`));
    for (const kind of ["nav", "permissions", "jobs"]) lines.push(`${kind}:`, ...p.registryLines[kind].map((r) => `  ${r.name}  (${r.module})`));
  }
  lines.push(`warnings: ${p.warnings.length === 0 ? "none" : ""}`.trimEnd(), ...p.warnings.slice(0, full ? 999 : 4).map((w) => `  ${w}`));
  if (!full && p.warnings.length > 4) lines.push(`  and ${p.warnings.length - 4} more (--full)`);
  return lines;
}

export function run(ctx) {
  const { registry, out, flags } = ctx;
  const requested = parseOptions(flags.option);
  const targets = ctx.positionals.map((n) => lookup(registry, n));
  const templates = targets.filter((t) => t.kind === "template");
  let head;
  let ids;
  let extra = {};
  let next;
  if (templates.length > 0) {
    if (targets.length > 1) usage("a template cannot be planned together with other ids");
    const composed = composeTemplate(registry, templates[0].entry, requested);
    const t = composed.template;
    ids = composed.ids;
    const profile = composed.selected.profile ? `  profile ${composed.selected.profile}` : "";
    head = [`template ${t.id} ${t.version}  track ${t.track}${profile}`, `options: ${Object.entries(composed.selected).map(([k, v]) => `${k}=${v}`).join(" ") || "none"}   added by options ${composed.added.length}, removed ${composed.removed.length}`];
    if (composed.hidden.length > 0) head.push(`hidden options: ${composed.hidden.map((h) => `${h.option} (${h.unit} is ${h.status}, needs ${h.need})`).join("; ")}`);
    extra = { template: t.id, options: composed.selected, added: composed.added, removed: composed.removed, hidden: composed.hidden };
    next = `foundry new <dir> --template ${t.id}${Object.entries(requested).map(([k, v]) => ` --option ${k}=${v}`).join("")}`;
  } else {
    if (Object.keys(requested).length > 0) usage("--option applies to templates only");
    ids = [...new Set(targets.flatMap((t) => (t.kind === "alias" ? t.ids : [t.id])))];
    head = [`plan ${names(ids, flags.full ? 999 : 8)}`];
    next = `foundry add ${ids.join(" ")}`;
  }
  const plan = buildPlan(registry, ids, { withOptional: flags["with-optional"], noTests: flags["no-tests"] });
  const lines = [...planLines(plan, head, { full: flags.full }), `next: ${next}`];
  out.respond({ ...extra, ...plan }, lines, flags.full ? {} : { cap: 40, more: "use --full or --json" });
  for (const c of plan.conflicts) out.errorLines(c.lines);
  return plan.conflicts.length === 0 ? EXIT.ok : Math.max(...plan.conflicts.map((c) => (c.code === "FND-E011" || c.code === "FND-E012" ? EXIT.conflict : EXIT.verify)));
}
