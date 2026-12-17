#!/usr/bin/env node
// Run one command against its own throwaway Postgres 16 cluster, then remove the cluster whatever happens.
//   node tools/pg-sandbox/with-pg.mjs [--id <name>] -- <command> [args...]
// The command gets FOUNDRY_PG_URL (and libpq's PGHOST, PGPORT, PGUSER, PGDATABASE) for the sandbox and no outer PG*
// variable. Exit code: the command's own (128 + signal when it was killed); 2 usage; 4 when the sandbox could not
// start, in which case the command is NOT run, so a real-Postgres leg can never pass without Postgres.
import { spawn } from "node:child_process";
import { constants } from "node:os";
import { EXIT, childEnv, describeError, startSandbox, teardown, usage } from "./lib.mjs";

const HELP = `usage: node tools/pg-sandbox/with-pg.mjs [--id <name>] -- <command> [args...]
Start a throwaway Postgres 16 cluster, run the command with FOUNDRY_PG_URL set, then remove the cluster.
Exit: the command's code; 4 (FND-E060) when Postgres could not start, and then the command does not run.
`;

const SIGNALS = /** @type {const} */ (["SIGINT", "SIGTERM", "SIGHUP"]);

/** @param {string[]} argv */
function parse(argv) {
  /** @type {string | undefined} */
  let id;
  let i = 0;
  for (; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--") {
      i += 1;
      break;
    }
    if (arg === "--help" || arg === "-h") {
      process.stdout.write(HELP);
      process.exit(EXIT.ok);
    }
    if (arg === "--id" && argv[i + 1] !== undefined) id = argv[(i += 1)];
    else if (arg?.startsWith("-")) throw usage(`unknown argument '${arg}'`, "run node tools/pg-sandbox/with-pg.mjs --help");
    else break;
  }
  const command = argv.slice(i);
  if (command.length === 0) throw usage("no command to run", "node tools/pg-sandbox/with-pg.mjs -- psql \"$FOUNDRY_PG_URL\" -c 'select 1'  (single-quote the URL inside sh -c)");
  return { id, command };
}

/** @param {number} code */
function finish(code) {
  process.exitCode = code;
}

function main() {
  let parsed;
  let sandbox;
  try {
    parsed = parse(process.argv.slice(2));
    sandbox = startSandbox({ id: parsed.id, ownerPid: process.pid });
  } catch (error) {
    process.stderr.write(describeError(error));
    return finish(error instanceof Error && "exit" in error ? Number(error.exit) : EXIT.environment);
  }
  const box = sandbox;
  let cleaned = false;
  /** @returns {boolean} whether the cluster and its directory are gone */
  const cleanup = () => {
    if (cleaned) return true;
    cleaned = true;
    try {
      teardown(box.dir); // also ends the watcher
      return true;
    } catch (error) {
      process.stderr.write(describeError(error));
      return false;
    }
  };

  const [program = "", ...args] = parsed.command;
  const child = spawn(program, args, { stdio: "inherit", env: childEnv(process.env, box) });
  /** @type {Partial<Record<NodeJS.Signals, () => void>>} */
  const forwarders = {};
  for (const signal of SIGNALS) {
    forwarders[signal] = () => {
      if (child.exitCode === null && child.signalCode === null) child.kill(signal);
    };
    process.on(signal, forwarders[signal]);
  }
  let spawnFailed = false;
  child.on("error", (error) => {
    spawnFailed = true;
    const code = /** @type {NodeJS.ErrnoException} */ (error).code ?? "error";
    process.stderr.write(`FND-E001 Usage error: the command could not be started (${code}).\nFix: check the command name and that it is on PATH\n`);
    cleanup();
    finish(127);
  });
  child.on("exit", (code, signal) => {
    if (spawnFailed) return;
    for (const name of SIGNALS) {
      const handler = forwarders[name];
      if (handler) process.off(name, handler);
    }
    const result = code ?? 128 + (signal ? constants.signals[signal] : 0);
    const clean = cleanup();
    finish(clean || result !== 0 ? result : EXIT.environment);
  });
}

main();
