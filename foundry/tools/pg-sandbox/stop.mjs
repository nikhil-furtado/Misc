#!/usr/bin/env node
// Stop a cluster started by start.mjs and remove its directory, or (--stale) every sandbox whose owner process is
// gone. Only a marked sandbox directory directly under /tmp/foundry-pg is ever touched.
// Exit codes: 0 done, 2 usage or a refused path, 4 a server that would not stop.
import { DIR_ENV, EXIT, describeError, staleDirs, teardown, usage } from "./lib.mjs";

const HELP = `usage: node tools/pg-sandbox/stop.mjs [<dir>] | --stale   [--json]
Stop the cluster in <dir> (default: $FOUNDRY_PG_DIR) and remove the directory; --stale removes every sandbox whose
owner process is gone.
`;

const argv = process.argv.slice(2);
const json = argv.includes("--json");
const rest = argv.filter((arg) => arg !== "--json");
try {
  if (rest.includes("--help") || rest.includes("-h")) {
    process.stdout.write(HELP);
  } else {
    let targets;
    if (rest.length === 1 && rest[0] === "--stale") targets = staleDirs();
    else if (rest.length === 1 && !rest[0]?.startsWith("-")) targets = [rest[0] ?? ""];
    else if (rest.length === 0 && process.env[DIR_ENV]) targets = [process.env[DIR_ENV] ?? ""];
    else throw usage("name the sandbox directory, or pass --stale", "node tools/pg-sandbox/stop.mjs \"$FOUNDRY_PG_DIR\"");
    const results = targets.map((dir) => teardown(dir));
    process.stdout.write(json ? `${JSON.stringify({ stopped: results })}\n` : results.map((r) => `removed ${r.dir}\n`).join(""));
  }
} catch (error) {
  process.stderr.write(describeError(error));
  process.exitCode = error instanceof Error && "exit" in error ? Number(error.exit) : EXIT.environment;
}
