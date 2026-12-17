// `foundry eject <id>`: convert a managed module to owned. The pristine copy becomes its merge base under
// .foundry/base/<id>: an unedited app file is pristine by its lock hash; an edited one is recovered from this Foundry
// checkout only when it still ships the installed version with the same hash. From then on upgrades merge it.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { EXIT, assertId, fail, isFile, usage } from "../../cli/src/index.mjs";
import { appModel, planWire, readLock, writeLock } from "../../apply/src/index.mjs";
import { BASE_DIR, appContext, findRow, hashOf, kitModule, readRel, withAppLock } from "./lib.mjs";
import { applyChanges, preflight } from "./stage.mjs";

export const spec = {
  name: "eject",
  usage: "eject <id>",
  summary: "Convert a managed module to owned: record its pristine copy as the merge base; edit it freely afterwards",
  positionals: { min: 1, max: 1, names: ["id"] },
  flags: {},
};

function eject(ctx, appDir, id) {
  const lock = readLock(appDir);
  const row = findRow(lock, id);
  if (!row) fail("FND-E010", { name: id, nearest: "(not installed in this app)" });
  if (row.entry.install === "owned") usage(`${id} is already owned`);
  const kit = kitModule(ctx.registry, id);
  const sameVersion = kit && kit.manifest.version === row.entry.version;
  const writes = new Map();
  const lost = [];
  for (const [rel, hash] of Object.entries(row.entry.files)) {
    const app = readRel(appDir, `${row.dest}/${id}/${rel}`);
    const kitFile = sameVersion ? join(kit.dir, rel) : null;
    const kitBuf = kitFile && isFile(kitFile) ? readFileSync(kitFile) : null;
    if (app !== null && hashOf(app) === hash) writes.set(`${BASE_DIR}/${id}/${rel}`, app);
    else if (kitBuf !== null && hashOf(kitBuf) === hash) writes.set(`${BASE_DIR}/${id}/${rel}`, kitBuf);
    else lost.push(rel);
  }
  if (lost.length > 0) {
    ctx.out.log(`no pristine copy of ${lost.length} edited file(s): this Foundry ships ${id} ${kit?.manifest.version ?? "(none)"}, the app has ${row.entry.version}`);
    fail("FND-E021", { file: `${row.dest}/${id}/${lost[0]}`, module: id });
  }
  const newLock = structuredClone(lock);
  const root = row.dest === newLock.dest ? newLock.modules : Object.values(newLock.workspaces).find((w) => w.dest === row.dest).modules;
  root[id].install = "owned";
  const claude = planWire(appDir, newLock, appModel(appDir, newLock), { forWrite: true, claudeLock: newLock }).claude;
  if (claude !== null) writes.set("CLAUDE.md", Buffer.from(claude, "utf8"));
  const changes = { writes, removes: new Set() };
  preflight(appDir, changes);
  applyChanges(appDir, changes);
  writeLock(appDir, newLock);
  return [`${id} is owned now: edit it freely; foundry upgrade merges it against ${BASE_DIR}/${id} (${Object.keys(row.entry.files).length} file(s) recorded)`,
    "a @foundry-managed header in its files is informational from now on", "next: commit .foundry/base and foundry.lock.json"];
}

export async function run(ctx) {
  const id = assertId(ctx.positionals[0]);
  const { appDir } = appContext(ctx);
  const lines = await withAppLock(appDir, () => eject(ctx, appDir, id));
  ctx.out.respond({ ok: true, ejected: id }, lines);
  return EXIT.ok;
}
