#!/usr/bin/env node
// Template for a repo-local operational tool built on the shared conventions (tools/cli/CONVENTIONS.md):
// first positional names the target, flags are validated from a spec, data goes to stdout, the log goes to stderr,
// and the exit code says what happened (0 ok, 1 failure, 2 usage). Copy this file, rename it, replace `work`.
import { helpFor, parseArgs } from "../src/args.mjs";
import { describe } from "../src/errors.mjs";
import { assertId } from "../src/fsx.mjs";
import { makeLog } from "../src/output.mjs";

const spec = {
  name: "tool", usage: "tool <target> [--json]", summary: "Template tool: check one target and report.",
  positionals: { min: 1, max: 1, names: ["target"] }, flags: {},
};
const log = makeLog("tool");

/** Replace this with the real work; return the data to print. */
function work(target) {
  log.info(`checking ${target}`);
  return { target, ok: true };
}

try {
  const { positionals, flags } = parseArgs(process.argv.slice(2), spec);
  if (flags.help) {
    process.stdout.write(`${helpFor(spec).join("\n")}\n`);
  } else {
    const data = work(assertId(positionals[0], "target"));
    process.stdout.write(flags.json ? `${JSON.stringify(data)}\n` : `${data.target}: ok\n`);
  }
} catch (err) {
  const { lines, exit } = describe(err);
  process.stderr.write(`${lines.join("\n")}\n`);
  process.exitCode = exit;
}
