#!/usr/bin/env node
// Start a throwaway Postgres 16 cluster and print how to reach it. The cluster lives until stop.mjs, or until the
// process named by --owner-pid is gone. Exit codes: 0 started, 2 usage, 4 environment (FND-E060 and a Fix: line).
import { EXIT, describeError, preflight, startSandbox, usage } from "./lib.mjs";

const HELP = `usage: node tools/pg-sandbox/start.mjs [--id <name>] [--owner-pid <pid>] [--json] | --check [--json]
Start a throwaway Postgres 16 cluster under /tmp/foundry-pg and print FOUNDRY_PG_URL and FOUNDRY_PG_DIR.

  --id <name>        short name for the run directory (a-z, 0-9, '-'; default: run)
  --owner-pid <pid>  remove the cluster as soon as this process is gone (pass $$ from a shell script)
  --check            only check that a cluster could start (binaries, user, port); start nothing
  --json             print a JSON object instead of shell lines

  eval "$(node tools/pg-sandbox/start.mjs --id my-unit --owner-pid $$)"   # sets and exports both variables
  node tools/pg-sandbox/stop.mjs "$FOUNDRY_PG_DIR"
`;

/** @param {string[]} argv */
function parse(argv) {
  /** @type {{ id?: string | undefined, ownerPid: number | null, json: boolean, check: boolean }} */
  const options = { ownerPid: null, json: false, check: false };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--help" || arg === "-h") {
      process.stdout.write(HELP);
      process.exit(EXIT.ok);
    } else if (arg === "--json") options.json = true;
    else if (arg === "--check") options.check = true;
    else if (arg === "--id" && argv[i + 1] !== undefined) options.id = argv[(i += 1)];
    else if (arg === "--owner-pid" && /^[1-9]\d*$/.test(argv[i + 1] ?? "")) options.ownerPid = Number(argv[(i += 1)]);
    else throw usage(`unknown or incomplete argument '${arg}'`, "run node tools/pg-sandbox/start.mjs --help");
  }
  return options;
}

/** @param {string} value */
const quote = (value) => `'${value.replaceAll("'", "'\\''")}'`;

try {
  const options = parse(process.argv.slice(2));
  if (options.check) {
    const host = preflight();
    const result = { available: true, bindir: host.bindir, run_as: host.runAs ? "postgres" : "current user" };
    process.stdout.write(options.json ? `${JSON.stringify(result)}\n` : `available: Postgres 16 in ${host.bindir}\n`);
  } else {
    const sandbox = startSandbox({ id: options.id, ownerPid: options.ownerPid });
    if (options.json) {
      process.stdout.write(`${JSON.stringify(sandbox)}\n`);
    } else {
      process.stdout.write(`export FOUNDRY_PG_URL=${quote(sandbox.url)}\nexport FOUNDRY_PG_DIR=${quote(sandbox.dir)}\n`);
    }
  }
} catch (error) {
  if (process.argv.includes("--check") && process.argv.includes("--json") && error instanceof Error && "exit" in error) {
    process.stdout.write(`${JSON.stringify({ available: false, reason: error.message })}\n`);
  }
  process.stderr.write(describeError(error));
  process.exitCode = error instanceof Error && "exit" in error ? Number(error.exit) : EXIT.environment;
}
