// Three-way merge of one owned file with `git merge-file -p current base theirs` (no repository needed, argv only, no
// shell). The base is the app's own committed copy under .foundry/base, never Foundry's git history.
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { run } from "../../cli/src/index.mjs";

/** The environment git runs with: the caller's PATH only, no system or global config, no prompts. */
export function gitEnv(env = process.env) {
  return { PATH: env.PATH ?? process.env.PATH ?? "", GIT_CONFIG_NOSYSTEM: "1", GIT_CONFIG_GLOBAL: "/dev/null", GIT_TERMINAL_PROMPT: "0", LC_ALL: "C" };
}

/** True when a git binary answers on the PATH of env. */
export function hasGit(env) {
  return run("git", ["--version"], { env: gitEnv(env) }).status === 0;
}

/**
 * Merge texts: { text, conflicts } where conflicts is the number of conflicting hunks (0 = clean). The merged text
 * carries standard markers labelled "app", "base" and "upstream". Throws when git fails outright.
 */
export function mergeText(current, base, theirs, env) {
  const dir = mkdtempSync(join(tmpdir(), "foundry-merge-"));
  try {
    const files = [["current", current], ["base", base], ["theirs", theirs]].map(([name, text]) => {
      const path = join(dir, name);
      writeFileSync(path, text);
      return path;
    });
    const r = run("git", ["merge-file", "-p", "-L", "app", "-L", "base", "-L", "upstream", ...files], { env: gitEnv(env) });
    if (r.status < 0 || r.status > 127 || (r.status > 0 && r.error === "ENOENT")) throw new Error(`git merge-file failed (${r.error ?? r.status})`);
    return { text: r.stdout, conflicts: r.status === 0 ? 0 : conflictHunks(r.stdout).length };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

/** The conflicting hunks of a merged text: [{ line, app, upstream }] with 1-based start lines and the two sides. */
export function conflictHunks(text) {
  const out = [];
  let cur = null;
  let side = null;
  text.split("\n").forEach((line, i) => {
    if (line.startsWith("<<<<<<< ")) { cur = { line: i + 1, app: [], upstream: [] }; side = "app"; return; }
    if (!cur) return;
    if (line.startsWith("||||||| ")) { side = null; return; }
    if (line === "=======") { side = "upstream"; return; }
    if (line.startsWith(">>>>>>> ")) { out.push(cur); cur = null; side = null; return; }
    if (side) cur[side].push(line);
  });
  return out;
}

/** True when text still holds a conflict marker block. */
export const hasMarkers = (text) => /^<<<<<<< [^\n]*\n[\s\S]*?^=======\n[\s\S]*?^>>>>>>> /m.test(text);
