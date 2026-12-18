// `foundry accept <id>`: finish an upgrade that stopped on conflicts. The staged files under .foundry/upgrade/<id>/files
// must be free of conflict markers and the app files the upgrade touches must be as they were when it was staged; then
// the staged files, the refreshed base copy, the new lock hashes, the generated set and the CLAUDE.md block are written.
// A binary conflict needs an explicit --take upstream|app. An edited overrides.css is never written, and a change to the
// cascade (overrides.css or a theme copy) passes the contrast gate first.
import { EXIT, assertId, fail, usage } from "../../cli/src/index.mjs";
import { readLock, writeLock } from "../../apply/src/index.mjs";
import { removeInside } from "../../apply/src/safe.mjs";
import { OVERRIDES_FILE, failLines, gateApp, overridesEdited } from "./contrast.mjs";
import { NO_TREE, STAGE_DIR, appContext, findRow, hashOf, readRel, textOf, withAppLock } from "./lib.mjs";
import { hasMarkers, markerLines } from "./merge.mjs";
import { applyChanges, pendingIds, preflight, readPending, stagedFiles, stageRel, writeReport } from "./stage.mjs";
import { planShared } from "./upgrade.mjs";

export const spec = {
  name: "accept",
  usage: "accept <id> [--take upstream|app]",
  summary: "Apply a staged upgrade once its conflict markers are resolved: files, base copy, lock hashes, generated files",
  positionals: { min: 1, max: 1, names: ["id"] },
  flags: { take: { type: "string", doc: "for binary conflicts only: upstream uses the staged upstream copy, app keeps the app's" } },
};

function accept(ctx, appDir, id) {
  const take = ctx.flags.take;
  if (take !== undefined && take !== "upstream" && take !== "app") usage("--take is upstream or app");
  const pending = readPending(appDir, id);
  if (!pending) usage(`no upgrade of ${id} is staged (foundry upgrade ${id} stages one when it stops on a conflict)`);
  const lock = readLock(appDir);
  const row = findRow(lock, id);
  const restage = `delete ${stageRel(id)} and run foundry upgrade ${id} again`;
  if (!row || row.entry.version !== pending.from || row.dest !== pending.dest) usage(`${id} changed since its upgrade was staged: ${restage}`);
  const staged = stagedFiles(appDir, id);
  // A conflicted file whose staged copy the developer deleted keeps the app's own version (or stays deleted).
  const keep = new Set(pending.conflicts.map((c) => c.rel).filter((rel) => !staged.has(rel)));
  for (const c of pending.conflicts) {
    const buf = staged.get(c.rel) ?? null;
    const text = textOf(buf);
    if (buf !== null && (c.binary || text === null)) {
      if (take === "app") keep.add(c.rel);
      else if (take !== "upstream") usage(`${c.rel} is a binary conflict and needs a decision: foundry accept ${id} --take upstream (the staged upstream copy) or --take app (the app's own)`);
      continue;
    }
    if (text !== null && hasMarkers(text)) {
      const marks = markerLines(text);
      if (marks.every((m) => m.marker === "=======")) ctx.out.log(`note: the only marker lines left are a bare "=======" (line ${marks.map((m) => m.line).join(", ")}); if one is a Markdown setext underline, lengthen it to eight or more "=" and run accept again`);
      fail("FND-E030", { module: id, report: `${STAGE_DIR}/${id}/files/${c.rel}:${marks[0]?.line ?? 1}` });
    }
  }
  for (const rel of [...pending.writes, ...pending.removes]) {
    const b = readRel(appDir, rel);
    if ((b === null ? null : hashOf(b)) !== pending.current[rel]) usage(`${rel} changed since the upgrade was staged: ${restage}`);
    if (pending.writes.includes(rel) && !keep.has(rel) && !staged.has(rel)) usage(`${STAGE_DIR}/${id}/files/${rel} is missing: ${restage}`);
  }
  const changes = { writes: new Map(pending.writes.filter((rel) => !keep.has(rel)).map((rel) => [rel, staged.get(rel)])), removes: new Set(pending.removes) };
  if (changes.writes.has(OVERRIDES_FILE) && overridesEdited(appDir, lock)) usage(`${OVERRIDES_FILE} is the app's own and an upgrade never rewrites it: ${restage}`);
  const newLock = structuredClone(lock);
  const root = pending.dest === newLock.dest ? newLock.modules : Object.values(newLock.workspaces).find((w) => w.dest === pending.dest).modules;
  root[id] = pending.entry;
  Object.assign(newLock.template_files, pending.template_files ?? {});
  const empty = { dependencies: {}, devDependencies: {}, scripts: {} };
  planShared(appDir, lock, newLock, [{ id, dest: pending.dest, writes: changes.writes, entry: pending.entry, pkgWanted: pending.package ?? empty }], changes);
  const themes = new Map([...changes.writes].filter(([rel]) => /^design\/themes\/[^/]+\.theme\.json$/.test(rel)).map(([rel, b]) => [rel.slice(14, -11), textOf(b)]));
  if (changes.writes.has(OVERRIDES_FILE) || themes.size > 0) {
    const failed = failLines(gateApp(appDir, newLock, themes, textOf(changes.writes.get(OVERRIDES_FILE) ?? readRel(appDir, OVERRIDES_FILE)) ?? ""));
    for (const l of failed.length > 0 ? [...failed, `note: ${NO_TREE}`] : []) ctx.out.log(l);
    if (failed.length > 0) fail("FND-E032", { module: id, check: `contrast over the final cascade: ${failed.length} pair(s) below the minimum` });
  }
  preflight(appDir, changes);
  applyChanges(appDir, changes);
  writeLock(appDir, newLock);
  removeInside(appDir, stageRel(id));
  if (pendingIds(appDir).length === 0) removeInside(appDir, STAGE_DIR);
  const report = writeReport(appDir);
  return [`accepted ${id} ${pending.from} -> ${pending.to}: ${changes.writes.size} file(s) written, ${changes.removes.size} removed, base copy and lock refreshed`,
    report ? `${report} still lists other staged upgrades` : "no upgrade is staged any more", "next: npm run verify"];
}

export async function run(ctx) {
  const id = assertId(ctx.positionals[0]);
  const { appDir } = appContext(ctx);
  const lines = await withAppLock(appDir, () => accept(ctx, appDir, id));
  ctx.out.respond({ ok: true, accepted: id }, lines);
  return EXIT.ok;
}
