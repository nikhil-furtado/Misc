// Watcher started detached by startSandbox: when the owner process is gone (finished, crashed or SIGKILLed), stop the
// cluster and remove its directory. Exits on its own once the directory is gone. Usage: reaper.mjs <dir> <owner-pid>
import { existsSync } from "node:fs";
import { isAlive, teardown } from "./lib.mjs";

const [dir, ownerText] = process.argv.slice(2);
const owner = Number(ownerText);
if (!dir || !Number.isInteger(owner) || owner <= 0) process.exit(2);

process.on("SIGTERM", () => process.exit(0));
const timer = setInterval(() => {
  if (!existsSync(dir)) {
    clearInterval(timer);
    return;
  }
  if (isAlive(owner)) return;
  clearInterval(timer);
  try {
    teardown(dir);
  } catch {
    process.exitCode = 4; // nobody reads this output; stop.mjs --stale finds what is left
  }
}, 400);
