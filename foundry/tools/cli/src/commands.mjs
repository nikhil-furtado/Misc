// The command table (FRAMEWORK-SPEC 5.1) and dispatch. Commands of this unit live in tools/cli/src; the others are
// provided by their own units as a module exporting `run(ctx)` (and optionally `spec`) at the path named here.
// Module-local scripts (db, seo:audit, fonts, guard, ...) are npm scripts wired by `add`, never commands here.
import { existsSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { helpFor, parseArgs } from "./args.mjs";
import { EXIT, fail, usage } from "./errors.mjs";
import { resolveHome } from "./home.mjs";
import { loadRegistry } from "./registry.mjs";
import { createOutput } from "./output.mjs";

const local = (name, group, usageText, summary, file = name) => ({ name, group, usage: usageText, summary, file });
const external = (name, group, usageText, summary, unit, path) => ({ name, group, usage: usageText, summary, unit, path });
const APPLY = "tools/apply/src";
const LIFE = "tools/lifecycle/src";

export const COMMANDS = [
  local("search", "Find", 'search "<words>"', "Find a module or template by intent (12 lines at most)"),
  local("show", "Find", "show <id>", "One module: facts, closure, env, ports, AGENT.md header (80 lines at most)"),
  local("plan", "Find", "plan <id...|template:id> [--option k=v]", "Dry run of a composition: modules, env, tables, conflicts; writes nothing"),
  external("new", "Apps", "new <dir> --template T [--theme X] [--option k=v]", "Scaffold an app from a template", "foundry-cli-apply", `${APPLY}/newapp.mjs`),
  external("add", "Apps", "add <id...> [--no-tests] [--install]", "Copy modules and their closure into the app", "foundry-cli-apply", `${APPLY}/add.mjs`),
  external("remove", "Apps", "remove <id>", "Remove a module the app no longer needs", "foundry-cli-apply", `${APPLY}/remove.mjs`),
  external("wire", "Apps", "wire [--check]", "Regenerate (or verify) the five generated files", "foundry-cli-apply", `${APPLY}/wire.mjs`),
  external("env", "Apps", "env [--check|--prod]", "Check .env.example, or list what production still needs", "foundry-cli-apply", `${APPLY}/env.mjs`),
  external("tokens", "Apps", "tokens build [--theme x] [--target t]", "Build design tokens for css, tailwind, dart or json", "foundry-cli-apply", `${APPLY}/tokens-cmd.mjs`),
  external("status", "Lifecycle", "status [--ci]", "Per module: current, behind, SECURITY, modified, DRIFT", "foundry-cli-lifecycle", `${LIFE}/status.mjs`),
  external("outdated", "Lifecycle", "outdated", "Versions and CHANGELOG entries since the installed version", "foundry-cli-lifecycle", `${LIFE}/outdated.mjs`),
  external("diff", "Lifecycle", "diff <id>", "The upstream diff of a module for review", "foundry-cli-lifecycle", `${LIFE}/diff.mjs`),
  external("upgrade", "Lifecycle", "upgrade <id|--all> [--dry-run] [--major]", "Three-way upgrade of installed modules", "foundry-cli-lifecycle", `${LIFE}/upgrade.mjs`),
  external("accept", "Lifecycle", "accept <id>", "Accept a resolved merge", "foundry-cli-lifecycle", `${LIFE}/accept.mjs`),
  external("eject", "Lifecycle", "eject <id>", "Convert a managed module to owned", "foundry-cli-lifecycle", `${LIFE}/eject.mjs`),
  external("detach", "Lifecycle", "detach <id>", "Stop upgrading a module", "foundry-cli-lifecycle", `${LIFE}/detach.mjs`),
  external("backport", "Lifecycle", "backport <id>", "Emit a patch for Foundry from local edits", "foundry-cli-lifecycle", `${LIFE}/backport.mjs`),
  external("fleet", "Lifecycle", "fleet status", "One table across every registered app", "foundry-cli-lifecycle", `${LIFE}/fleet.mjs`),
  external("doctor", "Lifecycle", "doctor [--ci|--prod [--url U]]", "App diagnostics and the first-deploy preflight", "foundry-cli-lifecycle", `${LIFE}/doctor.mjs`),
  external("verify", "Lifecycle", "verify <id|--all|--changed|--app> [--strict]", "The 25 conformance checks, or the app checks", "module-verify", "tools/gates/verify.mjs"),
  external("install-skills", "Lifecycle", "install-skills [--print|--user]", "Show or write the opt-in Claude skill", "foundry-cli-lifecycle", `${LIFE}/install-skills.mjs`),
  local("brief", "Builder", "brief <unit>", "A unit's record, acceptance, verify command and sources"),
  local("build-queue", "Builder", "build-queue [--tier A|B|C]", "Units whose depends_on are all verified", "build-queue"),
  local("new-module", "Builder", "new-module <id> --layer L --track T", "Stamp the module skeleton", "new-module"),
  local("index", "Builder", "index [--check]", "Regenerate registry, catalog and advisories (integrator only)", "index-cmd"),
  local("pins", "Builder", "pins add|install|merge", "Request, install and merge package pins (merge: integrator only)"),
  local("explain", "Builder", "explain [FND-Exxx]", "The long form of an error code"),
  local("help", "Builder", "help [command]", "This list, or one command's flags"),
];

const byName = (name) => COMMANDS.find((c) => c.name === name);
export const commandNames = () => COMMANDS.map((c) => c.name);

export function checkNode(version = process.versions.node) {
  if (Number(version.split(".")[0]) < 22) fail("FND-E092", { found: version, need: "22" });
}

async function load(cmd, home) {
  if (cmd.file) return import(`./${cmd.file}.mjs`);
  const path = join(home, cmd.path);
  if (!existsSync(path)) fail("FND-E090", { detail: `${cmd.name} comes from unit ${cmd.unit} (${cmd.path}), which is not installed in this checkout` });
  return import(pathToFileURL(path).href);
}

/** Run one command line. Returns the exit code; never exits the process and never throws. */
export async function main(argv, { env = process.env, cwd = process.cwd(), stdout = process.stdout, stderr = process.stderr, ownHome } = {}) {
  const { describe } = await import("./errors.mjs");
  const errOut = createOutput({ stdout, stderr });
  try {
    checkNode();
    const [name, ...rest] = argv;
    if (name === undefined) usage("no command given");
    const cmd = name === "--help" || name === "-h" ? byName("help") : byName(name);
    if (!cmd) fail("FND-E002", { name });
    const args = cmd.name === "help" && name !== "help" ? [] : rest;
    const home = ["help", "explain"].includes(cmd.name) ? undefined : resolveHome({ env, ownHome });
    if (cmd.path && (rest.includes("--help") || rest.includes("-h"))) {
      // Help for a command of another unit works even when that unit is not installed yet.
      const { commandHelp } = await import("./help.mjs");
      createOutput({ stdout, stderr }).text(await commandHelp(cmd, home));
      return EXIT.ok;
    }
    const mod = await load(cmd, home);
    const spec = mod.spec ?? null;
    const parsed = spec ? parseArgs(args, spec) : { positionals: [], flags: Object.create(null) };
    const out = createOutput({ stdout, stderr, json: Boolean(parsed.flags.json) });
    if (parsed.flags.help && cmd.name !== "help") {
      out.text(spec ? helpFor(spec) : [`usage: foundry ${cmd.usage}`, cmd.summary]);
      return EXIT.ok;
    }
    let registry;
    const ctx = { home, cwd, env, out, args, flags: parsed.flags, positionals: parsed.positionals, command: cmd,
      get registry() { return (registry ??= loadRegistry(home)); } };
    const code = (await mod.run(ctx)) ?? EXIT.ok;
    if (registry && registry.problems.length > 0) out.log(`warning: ${registry.problems.length} manifest(s) skipped as invalid: ${registry.problems.slice(0, 5).map((p) => p.id).join(", ")} (run foundry index for details)`);
    return code;
  } catch (err) {
    const { lines, exit } = describe(err);
    errOut.errorLines(lines);
    return exit;
  }
}
