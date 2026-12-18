// `foundry diff <id>`: what an upgrade of one module would bring, as the upstream diff from the version the app has
// (its base copy, or the hash-checked app copy of a managed module) to this Foundry checkout, plus the release notes.
// Read-only; --out writes the raw patch (tabs and all) to a file in the app.
import { EXIT, assertId, fail } from "../../cli/src/index.mjs";
import { checkTarget, writeInside } from "../../apply/src/safe.mjs";
import { appContext, findRow, kitModule, sectionsBetween, textOf } from "./lib.mjs";
import { oldUpstream, upstreamFiles } from "./sync.mjs";
import { unifiedDiff } from "./udiff.mjs";

export const spec = {
  name: "diff",
  usage: "diff <id> [--out <file>]",
  summary: "The upstream changes between the installed version of a module and this Foundry's, with release notes",
  positionals: { min: 1, max: 1, names: ["id"] },
  flags: { out: { type: "string", doc: "also write the raw patch to this app-relative file" } },
};

export function upstreamDiff(appDir, row, kit) {
  const dir = `${row.dest}/${row.id}`;
  const old = oldUpstream(appDir, row);
  const upstream = upstreamFiles(kit, { noTests: !Object.keys(row.entry.files).some((f) => f.startsWith("test/")) });
  const unknown = Object.keys(row.entry.files).filter((rel) => !old.has(rel)).sort();
  const parts = [];
  const files = [];
  for (const rel of [...new Set([...old.keys(), ...upstream.keys()])].sort()) {
    const a = old.get(rel) ?? null;
    const b = upstream.get(rel) ?? null;
    if (a !== null && b !== null && Buffer.compare(a, b) === 0) continue;
    if (a === null && unknown.includes(rel)) continue;
    const [ta, tb] = [textOf(a), textOf(b)];
    files.push(rel);
    if ((a !== null && ta === null) || (b !== null && tb === null)) parts.push(`Binary file ${dir}/${rel} differs\n`);
    else parts.push(unifiedDiff(ta, tb, { oldPath: `${dir}/${rel}` }));
  }
  return { patch: parts.join(""), files, unknown };
}

export async function run(ctx) {
  const id = assertId(ctx.positionals[0]);
  const { appDir, lock } = appContext(ctx);
  const row = findRow(lock, id);
  if (!row) fail("FND-E010", { name: id, nearest: "(not installed in this app)" });
  const kit = kitModule(ctx.registry, id);
  if (!kit) fail("FND-E010", { name: id, nearest: "(this Foundry checkout does not ship it)" });
  const { patch, files, unknown } = upstreamDiff(appDir, row, kit);
  const notes = sectionsBetween(kit.changelog, row.entry.version, kit.manifest.version)
    .flatMap((s) => [...s.entries.map((e) => `${s.version}: ${e.text}`), ...(s.migration ? [`${s.version}: MIGRATION: ${s.migration}`] : [])]);
  const head = [`${id} ${row.entry.version} -> ${kit.manifest.version}: ${files.length} file(s) differ upstream`, ...notes,
    ...(unknown.length > 0 ? [`${unknown.length} edited managed file(s) have no pristine copy and are left out: ${unknown.slice(0, 5).join(", ")}`] : [])];
  if (ctx.flags.out) { checkTarget(appDir, ctx.flags.out); writeInside(appDir, ctx.flags.out, patch); head.push(`patch written to ${ctx.flags.out}`); }
  ctx.out.respond({ ok: true, module: id, from: row.entry.version, to: kit.manifest.version, files, notes, patch }, [...head, ...patch.split("\n").filter((l, i, a) => i < a.length - 1 || l !== "")], { cap: 400, more: "use --out <file> or --json for all of it" });
  return EXIT.ok;
}
