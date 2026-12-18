#!/usr/bin/env node
// stop-hook: the fast subset an agent must pass before it ends a turn. Configured in .claude/settings.json as
//   node "$CLAUDE_PROJECT_DIR/tools/agent-docs/stop-hook.mjs"
// Runs the kit's structural checks (rules file, protocol files, architecture contract, skills lock and settings; all
// in-process, milliseconds) and, when FOUNDRY_HOME is set, `foundry verify --app --fast` (lock, drift, env, token lint).
// Never the full verify: a slow hook gets switched off. Exit 0 clean; 2 blocks the stop and shows the findings to the
// agent; when the host says the agent is already continuing because of this hook, findings exit 1 (shown, not
// blocking) so the hook cannot loop forever. It fails closed: a check that crashes blocks the stop like a finding (exit
// 2, or 1 when already continuing), because the host treats any other non-zero exit as a non-blocking error.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { pathToFileURL } from "node:url";
import { isFile, main, projectDir } from "./_lib.mjs";
import { checkRulesFile } from "./check-rules-file.mjs";
import { lintProtocol } from "./protocol-lint.mjs";
import { checkArchitecture } from "./check-architecture-doc.mjs";
import { checkSettings, verifyLock } from "./skills-verify-lock.mjs";

/** The hook input from stdin ({} when there is none or it is not JSON). */
function hookInput() {
  if (process.stdin.isTTY) return {};
  try { return JSON.parse(readFileSync(0, "utf8") || "{}"); } catch { return {}; }
}

/** Run every fast check; returns {errors: string[], notes: string[]}. */
export function fastChecks(dir, env = process.env) {
  const findings = [...checkRulesFile(dir), ...lintProtocol(dir), ...checkArchitecture(dir), ...verifyLock(dir), ...checkSettings(dir)];
  const errors = findings.filter((f) => f.severity !== "warning").map((f) => `${f.file}:${f.line} ${f.rule} ${f.message}`);
  const notes = [];
  const home = env.FOUNDRY_HOME;
  const cli = home ? join(home, "bin", "foundry.mjs") : null;
  if (!cli || !isFile(cli)) notes.push("FOUNDRY_HOME is not set (or has no bin/foundry.mjs): `foundry verify --app --fast` did not run");
  else {
    const r = spawnSync(process.execPath, [cli, "verify", "--app", "--fast"], { cwd: dir, encoding: "utf8", timeout: 60_000 });
    if (r.status !== 0) errors.push(`foundry verify --app --fast failed (exit ${r.status ?? "timeout"}): ${(r.stdout + r.stderr).trim().split("\n").slice(-8).join(" | ")}`);
  }
  return { errors, notes };
}

export async function run(_argv, input = hookInput(), err = process.stderr, checks = fastChecks) {
  const again = input?.stop_hook_active === true;
  let result;
  try {
    result = checks(projectDir(undefined));
  } catch (e) {
    err.write(`The fast checks could not run (${String(e instanceof Error ? e.message : e).split("\n")[0].slice(0, 200)}); fix this before ending the turn.\n`);
    return again ? 1 : 2;
  }
  const { errors, notes } = result;
  for (const n of notes) err.write(`note: ${n}\n`);
  if (errors.length === 0) return 0;
  err.write(`The fast checks failed; fix these before ending the turn:\n${errors.map((e) => `- ${e}`).join("\n")}\n`);
  return again ? 1 : 2;
}

// Anything that escapes run (even reading the hook input) blocks rather than ending the turn unchecked.
if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) await main(async (argv) => { try { return await run(argv); } catch { return 2; } });
