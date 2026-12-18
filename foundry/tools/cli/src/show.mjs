// `foundry show <id>`: one module or template in at most 80 lines: manifest facts, then the leading AGENT.md sections.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { EXIT } from "./errors.mjs";
import { closure, mergedTemplate } from "./resolve.mjs";
import { isFile } from "./fsx.mjs";
import { loadPinsAt, lookup, pinned } from "./registry.mjs";

export const spec = {
  name: "show", usage: "show <id|alias|template:id>", summary: "One module or template: facts, requires closure, env, ports, status, AGENT.md header (80 lines max).",
  positionals: { min: 1, max: 1, names: ["id"] },
  flags: { sections: { type: "number", default: 3, doc: "how many leading AGENT.md sections to print" } },
};

/** Leading `## Heading` sections of an AGENT.md: [{ heading, lines }] (body lines without blanks at the ends). */
export function agentSections(text, count) {
  const out = [];
  for (const line of text.split(/\r?\n/)) {
    if (/^##\s+/.test(line)) out.push({ heading: line.replace(/^##\s+/, "").trim(), lines: [] });
    else if (out.length > 0) out[out.length - 1].lines.push(line);
  }
  return out.slice(0, count).map((s) => ({ heading: s.heading, lines: s.lines.join("\n").trim().split("\n").filter((l, i, a) => l !== "" || a[i - 1] !== "") }));
}

const list = (items) => (items.length > 0 ? items.join(", ") : "none");

function moduleFacts(registry, entry, pins) {
  const m = entry.manifest;
  const { order } = closure(registry, [entry.id]);
  const env = (m.env ?? []).map((e) => `${e.name} (${[e.required ? "required" : "optional", e.secret ? `secret, min ${e.min_length ?? "?"}` : null].filter(Boolean).join(", ")})`);
  const npm = Object.keys({ ...m.npm, ...m.npm_dev }).sort().map((n) => `${n}@${pinned(pins.npm, n) ?? "unpinned"}`);
  const lessons = m.lessons ?? [];
  return [
    `${m.id} ${m.version} (api ${m.api})  ${m.layer}/${m.kind}/${m.track}  tier ${m.tier} ${m.cut}  ${m.install}  status ${m.status}`,
    m.title,
    m.summary,
    `requires: ${list(m.requires)} (closure ${order.length}: ${list(order)})`,
    `optional: ${list(m.optional ?? [])}`,
    `provides: ${list((m.provides ?? []).map((c) => ((m.exclusive ?? []).includes(c) ? `${c} (exclusive)` : c)))}`,
    `env owned: ${list(env)}`,
    `env used: ${list(m.uses_env ?? [])}`,
    `npm: ${list(npm)}${m.pip ? `  pip: ${list(Object.keys(m.pip))}` : ""}`,
    m.db ? `db: prefix ${m.db.prefix}  tables ${list(m.db.tables)}` : "db: none",
    `ports: ${list((m.ports ?? []).map((p) => `${p.name} [${p.adapters.join(", ")}]`))}`,
    `exports: ${list(Object.entries(m.exports).map(([k, v]) => `${k} -> ${v}`))}`,
    `lessons: ${lessons.length} (${lessons.filter((l) => l.severity === "security").length} security)  verify needs: ${list(m.verify?.needs ?? [])}`,
    `use when: ${m.discover.when_to_use}`,
    `not for: ${list(m.discover.not_for)}`,
  ];
}

function templateFacts(registry, entry) {
  const t = mergedTemplate(registry, entry);
  return [
    `template:${t.id} ${t.version}  ${t.track}  status template`,
    t.title,
    `options: ${list(Object.entries(t.options).map(([k, v]) => `${k}=${v.values.join("|")} (default ${v.default})`))}`,
    `compose always (${t.always.length}): ${list(t.always)}`,
    `compose when: ${list(t.when.map((r) => `${r.option}${r.add ? ` +${r.add.length}` : ""}${r.remove ? ` -${r.remove.length}` : ""}`))}`,
    `themes: default ${t.themes.default}; allowed ${list(t.themes.allowed)}`,
    `next: foundry plan template:${t.id}`,
  ];
}

export function run(ctx) {
  const { registry, out, flags } = ctx;
  const found = lookup(registry, ctx.positionals[0]);
  if (found.kind === "alias" && found.ids.length > 1) {
    out.respond({ alias: found.id, ids: found.ids }, [`${found.id} is a bundle alias for: ${found.ids.join(", ")}`, `next: foundry show ${found.ids[0]}`]);
    return EXIT.ok;
  }
  const entry = found.kind === "alias" ? found.entries[0] : found.entry;
  const pins = loadPinsAt(ctx.home);
  if (found.kind === "template") {
    out.respond({ kind: "template", manifest: entry.manifest }, templateFacts(registry, entry), { cap: 80 });
    return EXIT.ok;
  }
  const lines = moduleFacts(registry, entry, pins);
  const file = join(entry.dir, "AGENT.md");
  const sections = isFile(file) ? agentSections(readFileSync(file, "utf8"), flags.sections) : [];
  for (const s of sections) lines.push(`## ${s.heading}`, ...s.lines.slice(0, 12));
  lines.push(isFile(file) ? `full text: modules/${entry.id}/AGENT.md` : `no AGENT.md yet in modules/${entry.id}`);
  out.respond({ kind: "module", manifest: entry.manifest, agent: sections }, lines, { cap: 80, more: `read modules/${entry.id}/AGENT.md` });
  return EXIT.ok;
}

