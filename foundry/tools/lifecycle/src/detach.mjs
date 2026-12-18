// `foundry detach <id>`: the app forked the module on purpose. Its id joins lock.detached: upgrade never touches it,
// while status and outdated keep showing its advisories. The files stay as they are. --undo takes it back out of the list.
import { EXIT, assertId, fail } from "../../cli/src/index.mjs";
import { readLock, writeLock } from "../../apply/src/index.mjs";
import { appContext, findRow, withAppLock } from "./lib.mjs";

export const spec = {
  name: "detach",
  usage: "detach <id> [--undo]",
  summary: "Stop upgrading a module (the app forked it); advisories are still shown",
  positionals: { min: 1, max: 1, names: ["id"] },
  flags: { undo: { type: "boolean", doc: "re-attach: upgrade may change the module again (after a fix was ported by hand)" } },
};

function detach(appDir, id, undo) {
  const lock = readLock(appDir);
  if (!findRow(lock, id)) fail("FND-E010", { name: id, nearest: "(not installed in this app)" });
  if (undo) {
    if (!lock.detached.includes(id)) return [`${id} is not detached`];
    writeLock(appDir, { ...lock, detached: lock.detached.filter((d) => d !== id) });
    return [`${id} is attached again: foundry upgrade ${id} may change it (merged, if it is owned)`, "next: commit foundry.lock.json"];
  }
  if (lock.detached.includes(id)) return [`${id} is already detached`];
  writeLock(appDir, { ...lock, detached: [...lock.detached, id] });
  return [`${id} is detached: foundry upgrade skips it; foundry status and outdated still list its advisories`, "next: commit foundry.lock.json"];
}

export async function run(ctx) {
  const id = assertId(ctx.positionals[0]);
  const { appDir } = appContext(ctx);
  const lines = await withAppLock(appDir, () => detach(appDir, id, ctx.flags.undo === true));
  ctx.out.respond({ ok: true, [ctx.flags.undo ? "attached" : "detached"]: id }, lines);
  return EXIT.ok;
}
