// `foundry help [command]`: the command list is generated from the table in commands.mjs, so HELP.txt, FOUNDRY.md
// and the section 5.1 table of the spec are compared against one source.
import { existsSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { helpFor } from "./args.mjs";
import { COMMANDS } from "./commands.mjs";
import { EXIT, fail } from "./errors.mjs";
import { OWN_HOME, resolveHome } from "./home.mjs";

export const spec = {
  name: "help", usage: "help [command]", summary: "List the commands, or print one command's usage and flags.",
  positionals: { min: 0, max: 1, names: ["command"] }, flags: {},
};

export function helpLines() {
  const width = Math.max(...COMMANDS.map((c) => c.name.length));
  const lines = ["foundry: dependency-free CLI for the Foundry application framework (Node 22, no network)", 'usage: node "$FOUNDRY_HOME/bin/foundry.mjs" <command> [args] [--json]', ""];
  for (const group of ["Find", "Apps", "Lifecycle", "Builder"]) {
    lines.push(`${group}:`, ...COMMANDS.filter((c) => c.group === group).map((c) => `  ${c.name.padEnd(width)}  ${c.summary}`), "");
  }
  lines.push("Every command takes --json. Errors print FND-Exxx, one cause line and one Fix: line on stderr (`foundry explain FND-Exxx`).", "exit codes: 0 ok, 1 verification failed, 2 usage, 3 conflict, 4 environment", "Run `foundry help <command>` for one command's flags. Module scripts (db, guard, ...) are npm scripts, not commands.");
  return lines;
}

/** Help lines for one command: its own spec when the provider is installed and exports one, else the table row. */
export async function commandHelp(cmd, home) {
  let mod = null;
  if (cmd.file) mod = await import(`./${cmd.file}.mjs`);
  else if (home && existsSync(join(home, cmd.path))) mod = await import(pathToFileURL(join(home, cmd.path)).href).catch(() => null);
  if (mod?.spec) return helpFor(mod.spec);
  return [`usage: foundry ${cmd.usage}`, cmd.summary, ...(cmd.path ? [`provided by unit ${cmd.unit} (${cmd.path})${home && existsSync(join(home, cmd.path)) ? "" : ", not installed in this checkout"}`] : [])];
}

export async function run(ctx) {
  const [name] = ctx.positionals;
  const { out } = ctx;
  if (name === undefined) {
    out.respond({ commands: COMMANDS.map(({ name: n, group, usage, summary }) => ({ name: n, group, usage, summary })) }, helpLines());
    return EXIT.ok;
  }
  const cmd = COMMANDS.find((c) => c.name === name);
  if (!cmd) fail("FND-E002", { name });
  let home;
  try { home = resolveHome({ env: ctx.env, ownHome: OWN_HOME }); } catch { home = undefined; }
  out.respond({ name: cmd.name, usage: cmd.usage, summary: cmd.summary, unit: cmd.unit ?? "foundry-cli-core" }, await commandHelp(cmd, home));
  return EXIT.ok;
}
