#!/usr/bin/env node
// stop-hook: the fast subset an agent must pass before it ends a turn. Configured in .claude/settings.json as
//   node "$CLAUDE_PROJECT_DIR/tools/agent-docs/stop-hook.mjs"
// Runs the kit's structural checks (rules file, protocol files, architecture contract, skills lock and settings; all
// in-process, milliseconds) and, when FOUNDRY_HOME is set, `foundry verify --app --fast` (lock, drift, env, token lint).
// Never the full verify: a slow hook gets switched off. Exit 0 clean; 2 blocks the stop and shows the findings to the
// agent; when the host says the agent is already continuing because of this hook, findings exit 1 (shown, not
// blocking) so the hook cannot loop forever. It fails closed: a check that crashes, or a stamped check that is missing
// or does not load (an edited _lib.mjs beside a newer check), blocks the stop like a finding (exit 2, or 1 when already
// continuing), because the host treats any other non-zero exit as a non-blocking error. That is why this file imports
// only node: modules statically and loads the checks with import() inside the guard.
import { existsSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { pathToFileURL } from "node:url";

/** The stamped checks: [file beside this one, exported function]. */
export const CHECKS = [
  ["check-rules-file.mjs", "checkRulesFile"], ["protocol-lint.mjs", "lintProtocol"], ["check-architecture-doc.mjs", "checkArchitecture"],
  ["skills-verify-lock.mjs", "verifyLock"], ["skills-verify-lock.mjs", "checkSettings"],
];

/** Load every check function; throws (caught by run) when a file is missing, fails to link or lacks its export. */
export async function loadChecks(base = new URL(".", import.meta.url)) {
  const fns = [];
  for (const [file, name] of CHECKS) {
    const mod = await import(new URL(file, base).href);
    if (typeof mod[name] !== "function") throw new Error(`${file} does not export ${name}`);
    fns.push(mod[name]);
  }
  return fns;
}

/** The hook input from stdin ({} when there is none or it is not JSON). */
export function hookInput(read = () => readFileSync(0, "utf8"), tty = process.stdin.isTTY) {
  if (tty) return {};
  try { return JSON.parse(read() || "{}"); } catch { return {}; }
}

/** Run every fast check; resolves to {errors: string[], notes: string[]}. */
export async function fastChecks(dir, env = process.env, load = loadChecks, timeout = 60_000) {
  const findings = (await load()).flatMap((check) => check(dir));
  const errors = findings.filter((f) => f.severity !== "warning").map((f) => `${f.file}:${f.line} ${f.rule} ${f.message}`);
  const notes = [];
  const home = env.FOUNDRY_HOME;
  const cli = home ? join(home, "bin", "foundry.mjs") : null;
  if (!cli || !existsSync(cli) || !statSync(cli).isFile()) notes.push("FOUNDRY_HOME is not set (or has no bin/foundry.mjs): `foundry verify --app --fast` did not run");
  else {
    const r = spawnSync(process.execPath, [cli, "verify", "--app", "--fast"], { cwd: dir, encoding: "utf8", timeout });
    if (r.status !== 0) errors.push(`foundry verify --app --fast failed (exit ${r.status ?? "timeout"}): ${(r.stdout + r.stderr).trim().split("\n").slice(-8).join(" | ")}`);
  }
  return { errors, notes };
}

export async function run(_argv, input = {}, err = process.stderr, checks = fastChecks) {
  const again = input?.stop_hook_active === true;
  let result;
  try {
    result = await checks(process.env.CLAUDE_PROJECT_DIR ?? process.cwd());
  } catch (e) {
    err.write(`The fast checks could not run (${String(e instanceof Error ? e.message : e).split("\n")[0].slice(0, 200)}); fix this before ending the turn (run init again, or restore tools/agent-docs/ from the kit).\n`);
    return again ? 1 : 2;
  }
  const { errors, notes } = result;
  for (const n of notes) err.write(`note: ${n}\n`);
  if (errors.length === 0) return 0;
  err.write(`The fast checks failed; fix these before ending the turn:\n${errors.map((e) => `- ${e}`).join("\n")}\n`);
  return again ? 1 : 2;
}

/** Anything that escapes run (even reading the hook input) blocks rather than ending the turn unchecked. */
export async function guarded(argv, read = hookInput, err = process.stderr, checks = fastChecks) {
  try { return await run(argv, read(), err, checks); } catch { return 2; }
}

if (import.meta.url === pathToFileURL(String(process.argv[1])).href) process.exitCode = await guarded(process.argv.slice(2));
