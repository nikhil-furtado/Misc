// `foundry detach <id>`: the app forked the module on purpose. Its id joins lock.detached: upgrade never touches it,
// while status and outdated keep showing its advisories. The files stay as they are.
import { EXIT, assertId, fail } from "../../cli/src/index.mjs";
import { readLock, writeLock } from "../../apply/src/index.mjs";
import { appContext, findRow, withAppLock } from "./lib.mjs";

export const spec = {
  name: "detach",
  usage: "detach <id>",
  summary: "Stop upgrading a module (the app forked it); advisories are still shown",
  positionals: { min: 1, max: 1, names: ["id"] },
  flags: {},
};

function detach(appDir, id) {
  const lock = readLock(appDir);
  if (!findRow(lock, id)) fail("FND-E010", { name: id, nearest: "(not installed in this app)" });
  if (lock.detached.includes(id)) return [`${id} is already detached`];
  writeLock(appDir, { ...lock, detached: [...lock.detached, id] });
  return [`${id} is detached: foundry upgrade skips it; foundry status and outdated still list its advisories`, "next: commit foundry.lock.json"];
}

export async function run(ctx) {
  const id = assertId(ctx.positionals[0]);
  const { appDir } = appContext(ctx);
  const lines = await withAppLock(appDir, () => detach(appDir, id));
  ctx.out.respond({ ok: true, detached: id }, lines);
  return EXIT.ok;
}
