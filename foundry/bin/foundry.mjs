#!/usr/bin/env node
// Foundry CLI entry. Zero dependencies. Foundry home is FOUNDRY_HOME, else the checkout this file lives in; it is
// never read from an app's lock. All behaviour is in tools/cli/src; this file only wires the process to it.
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { main } from "../tools/cli/src/commands.mjs";

// A closed pipe (`foundry search x | head -1`) is a normal end of output, not an error.
for (const stream of [process.stdout, process.stderr]) {
  stream.on("error", (err) => {
    if (err.code === "EPIPE") process.exit(0);
    throw err;
  });
}

const ownHome = resolve(dirname(fileURLToPath(import.meta.url)), "..");
process.exitCode = await main(process.argv.slice(2), { ownHome });
