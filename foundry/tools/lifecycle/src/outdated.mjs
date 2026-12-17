// `foundry outdated`: installed version, Foundry's version and the CHANGELOG entries in between, with [security] and
// [breaking] flagged and the MIGRATION block of a breaking release. Detached modules are listed with their advisories.
import { EXIT } from "../../cli/src/index.mjs";
import { openAdvisories } from "./advisories.mjs";
import { appContext, behindKind, installedRows, kitModule, sectionsBetween } from "./lib.mjs";

export const spec = {
  name: "outdated",
  usage: "outdated",
  summary: "Versions and CHANGELOG entries since the installed version, [security] and [breaking] flagged",
  positionals: { min: 0, max: 0 },
  flags: {},
};

/** [{ id, from, to, kind, detached, api: {from, to}, sections, advisories }] for every module behind or with an advisory. */
export function outdatedList(home, registry, lock) {
  const out = [];
  for (const row of installedRows(lock)) {
    const kit = kitModule(registry, row.id);
    const advisories = openAdvisories(home, row.id, row.entry.version);
    const kind = kit ? behindKind(row.entry.version, kit.manifest.version) : null;
    if (!kind && advisories.length === 0) continue;
    out.push({ id: row.id, from: row.entry.version, to: kit?.manifest.version ?? null, kind, detached: lock.detached.includes(row.id),
      api: { from: row.entry.api, to: kit?.manifest.api ?? null }, sections: kit && kind ? sectionsBetween(kit.changelog, row.entry.version, kit.manifest.version) : [], advisories });
  }
  return out;
}

/** Text lines for one outdated module (shared with upgrade's breaking notice). */
export function releaseLines(item) {
  const lines = [`${item.id}  ${item.from} -> ${item.to ?? "?"}  ${item.kind ?? "advisory"}${item.detached ? "  detached (not upgraded)" : ""}${item.api.to && item.api.to > item.api.from ? `  api ${item.api.from} -> ${item.api.to}` : ""}`];
  for (const s of item.sections) {
    for (const e of s.entries) lines.push(`  ${s.version}${e.tags.includes("security") ? " SECURITY" : ""}${e.tags.includes("breaking") ? " BREAKING" : ""}  ${e.text}`);
    if (s.migration) lines.push(`  ${s.version} MIGRATION: ${s.migration.split("\n").map((l) => l.trim()).filter(Boolean).join(" / ")}`);
  }
  if (item.sections.length === 0) for (const a of item.advisories) lines.push(`  advisory fixed in ${a.fixed_in} (${a.severity}): ${a.summary}`);
  return lines;
}

export async function run(ctx) {
  const { lock } = appContext(ctx);
  const list = outdatedList(ctx.home, ctx.registry, lock);
  const lines = list.length === 0 ? ["every installed module is current"] : list.flatMap(releaseLines);
  if (list.length > 0) lines.push("next: foundry diff <id> to review, foundry upgrade <id> (or --all --security-only)");
  ctx.out.respond({ ok: true, outdated: list }, lines, { cap: 60 });
  return EXIT.ok;
}
