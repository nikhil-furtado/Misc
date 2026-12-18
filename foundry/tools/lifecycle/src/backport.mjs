// `foundry backport <id>`: the app's fix to a module as a patch for the Foundry repository. The diff runs from the
// pristine copy the app was installed from (.foundry/base/<id> for owned modules; the kit's copy of the same version,
// hash-checked against the lock, for managed ones) to the app's copy, with every path rewritten to modules/<id>/...
// so `git apply` accepts it at the kit root. Binary files are listed, never encoded.
import { readFileSync } from "node:fs";
import { isAbsolute, join, resolve, sep } from "node:path";
import { EXIT, assertId, fail, isFile, usage } from "../../cli/src/index.mjs";
import { checkTarget, writeInside } from "../../apply/src/safe.mjs";
import { appContext, filesUnder, findRow, hashOf, kitModule, readRel, textOf } from "./lib.mjs";
import { oldUpstream } from "./sync.mjs";
import { unifiedDiff } from "./udiff.mjs";

export const spec = {
  name: "backport",
  usage: "backport <id> [--out <file>]",
  summary: "Write the app's changes to a module as a patch `git apply` accepts at the Foundry root (paths modules/<id>/...)",
  positionals: { min: 1, max: 1, names: ["id"] },
  flags: { out: { type: "string", doc: "where to write the patch, relative to the app root (default .foundry/backport/<id>-<version>.patch)" } },
};

const SKIP = new Set(["PROVENANCE.md"]);

/** The pristine copy the app's module started from: Map<rel, Buffer>; null entries are unknown. */
function pristine(ctx, appDir, row) {
  const base = oldUpstream(appDir, row);
  if (row.entry.install === "owned") return base;
  const kit = kitModule(ctx.registry, row.id);
  for (const [rel, hash] of Object.entries(row.entry.files)) {
    if (base.has(rel)) continue;
    const file = kit && kit.manifest.version === row.entry.version ? join(kit.dir, rel) : null;
    const buf = file && isFile(file) ? readFileSync(file) : null;
    if (buf === null || hashOf(buf) !== hash) usage(`no pristine copy of ${row.dest}/${row.id}/${rel}: this Foundry ships ${row.id} ${kit?.manifest.version ?? "(none)"}, the app was installed from ${row.entry.version}; check out that version and run backport again`);
    base.set(rel, buf);
  }
  return base;
}

/** { patch, files, binary } for one module of the app. */
export function backportPatch(ctx, appDir, row) {
  const base = pristine(ctx, appDir, row);
  const dir = `${row.dest}/${row.id}`;
  const rels = [...new Set([...base.keys(), ...filesUnder(appDir, dir)])].filter((r) => !SKIP.has(r)).sort();
  const parts = [];
  const files = [];
  const binary = [];
  for (const rel of rels) {
    const before = base.get(rel) ?? null;
    const after = readRel(appDir, `${dir}/${rel}`);
    if (before !== null && after !== null && Buffer.compare(before, after) === 0) continue;
    const [a, b] = [textOf(before), textOf(after)];
    if ((before !== null && a === null) || (after !== null && b === null)) { binary.push(rel); continue; }
    parts.push(unifiedDiff(a, b, { oldPath: `modules/${row.id}/${rel}` }));
    files.push(rel);
  }
  return { patch: parts.join(""), files, binary };
}

export async function run(ctx) {
  const id = assertId(ctx.positionals[0]);
  const { appDir, lock } = appContext(ctx);
  const row = findRow(lock, id);
  if (!row) fail("FND-E010", { name: id, nearest: "(not installed in this app)" });
  const { patch, files, binary } = backportPatch(ctx, appDir, row);
  const notes = binary.map((rel) => `binary file ${rel} differs: copy it by hand (a patch carries text only)`);
  if (files.length === 0) {
    ctx.out.respond({ ok: true, module: id, files: [], binary, patch: "" }, [`${id}: the app's copy equals the ${row.entry.version} it was installed from; nothing to backport`, ...notes]);
    return EXIT.ok;
  }
  const out = ctx.flags.out ?? `.foundry/backport/${id}-${row.entry.version}.patch`;
  const abs = resolve(appDir, out);
  if (isAbsolute(out) || !abs.startsWith(appDir + sep)) usage(`--out ${out} is outside the app: give a path relative to the app root (default .foundry/backport/${id}-${row.entry.version}.patch)`);
  checkTarget(appDir, out);
  writeInside(appDir, out, patch);
  ctx.out.respond({ ok: true, module: id, from: row.entry.version, out, files, binary, patch }, [
    `${out}: ${files.length} file(s) changed against ${id} ${row.entry.version}`, ...files.map((f) => `  modules/${id}/${f}`), ...notes,
    `next: in the Foundry repository, git apply --check ${out} then git apply it, add a CHANGELOG entry and run foundry verify ${id}`,
  ]);
  return EXIT.ok;
}
