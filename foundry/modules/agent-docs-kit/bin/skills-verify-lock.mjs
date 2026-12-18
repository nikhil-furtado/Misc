#!/usr/bin/env node
// skills-verify-lock: verify the skills lock and the committed agent settings.
//   node tools/agent-docs/skills-verify-lock.mjs [--dir .] [--json]
// Skills: every entry is valid, pinned, has an allowlisted and verified licence, is installed, and its installed tree
// still hashes to the pin (drift or tampering fails); nothing unlocked sits in .claude/skills/; a tracked (vendored)
// tree with an unknown or non-permissive licence fails; a symbolic link on the way to an installed tree fails.
// Settings: no permission mode but default or plan; no blanket allow (a wildcard, a bare write/exec/network tool, a
// shell, interpreter or wrapper prefix, an mcp wildcard), no wildcard grant of a listed command that can write files,
// delete or reach the network (WRITE_ANY, the WRITE_GIT subcommands after git's global options, package installs), no
// Edit/Write grant over the settings or the Stop hook, no enableAllProjectMcpServers, no additional directory outside the
// project and no machine-local grant in the committed file (those go in the untracked settings.local.json); hooks
// reach scripts through $CLAUDE_PROJECT_DIR and never through an absolute path. The lists are a deny list, not a proof.
import { existsSync, lstatSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { absolutePathLines, args, finding, gitTracked, main, projectDir, readIf, report, symlinkOnPath } from "./_lib.mjs";
import { ALLOWED_LICENCES, entryProblems, LOCAL_SETTINGS, LOCK_FILE, readLock, SETTINGS_FILE, SKILLS_DIR, skillsDirProblem, treeHash } from "./_skills.mjs";

const SCRIPT_REF = /(?:^|[\s"'=])(?:\.{0,2}\/)?[\w.-]+(?:\/[\w.-]+)+\.(?:mjs|cjs|js|ts|sh|py)\b/;
export const SAFE_MODES = ["default", "plan"];
// Tools that write, execute or reach the network (or read any file): granted without a specifier they grant everything.
const WIDE_TOOLS = new Set(["bash", "edit", "multiedit", "write", "notebookedit", "read", "grep", "glob", "webfetch", "websearch", "task", "agent"]);
// Prefixes that run arbitrary code: a shell or interpreter alone (or with an option such as -c or -e), or a wrapper with anything.
const INTERPRETER = /^(?:ba|z|k|da|fi|c|tc)?sh$|^(?:pwsh|powershell|cmd|node|nodejs|deno|bun|ruby|perl|php|lua|rscript|osascript|java|jshell|npx|bunx|tsx|ts-node|python[\d.]*|pypy[\d.]*|uvx)$/;
const WRAPPER = /^(?:env|sudo|doas|su|runuser|xargs|nohup|timeout|nice|ionice|stdbuf|time|watch|exec|eval|command|builtin|chroot|setsid|script|parallel)$/;
const RUNNERS = [["npm", "exec"], ["pnpm", "dlx"], ["pnpm", "exec"], ["yarn", "dlx"], ["uv", "run"], ["pipx", "run"], ["npm", "x"]];
// Commands that can create or overwrite files, delete, or reach the network. Granted with a trailing wildcard they are a
// write grant: any first word in WRITE_ANY (find -delete, sed -i, curl -o ...), the git subcommands in WRITE_GIT
// (diff, log and show take --output), and the package managers and git alone.
const WRITE_ANY = new Set([
  "find", "sed", "awk", "gawk", "perl", "tee", "cp", "mv", "dd", "rm", "rmdir", "ln", "mkdir", "tar", "unzip", "zip", "rsync", "scp", "ssh", "curl", "wget",
  "chmod", "chown", "touch", "truncate", "install", "patch", "sort", "split", "shred", "unlink", "kill", "pkill", "killall", "gh", "docker", "podman",
  "kubectl", "helm", "terraform", "aws", "gcloud", "az", "psql", "mysql", "mongosh", "redis-cli", "sqlite3", "nc", "ncat",
]);
const WRITE_GIT = new Set([
  "diff", "log", "show", "format-patch", "archive", "bundle", "config", "apply", "am", "fetch", "pull", "clone", "-c", "submodule", "worktree", "checkout",
  "restore", "reset", "clean", "stash", "push", "commit", "rm", "mv", "rebase", "merge", "switch", "branch", "tag", "gc", "prune", "cherry-pick", "revert",
  "update-ref", "filter-branch", "init",
]);
const WRITE_ALONE = new Set(["git", "npm", "pnpm", "yarn", "bun", "make", "pip", "pip3", "cargo", "gem", "brew", "apt", "apt-get", "composer"]);
// Package managers: these subcommands install, remove or publish code.
const PKG_WRITE = new Set(["install", "i", "ci", "add", "update", "upgrade", "uninstall", "remove", "rm", "publish", "link"]);
// git options before the subcommand; those listed take a separate value (git -C dir log).
const GIT_VALUE_OPT = new Set(["-C", "--git-dir", "--work-tree", "--namespace", "--exec-path"]);
// Self-protection: an Edit or Write grant over these lets the agent rewrite its own permissions or its Stop hook.
const GUARDED = [".claude/settings.json", ".claude/skills.lock.json", "tools/agent-docs/stop-hook.mjs"];

/** True when a permission path pattern (gitignore-like: ** any depth, * one segment) can match the path. */
const globCovers = (pattern, path) => new RegExp(`^${pattern.replace(/^\.?\/(?!\/)/, "").replace(/[.+^${}()|[\]\\]/g, "\\$&").replace(/\*\*\/?/g, "\0").replace(/\*/g, "[^/]*").replace(/\0/g, ".*")}(?:/.*)?$`).test(path);

/** The git subcommand of a git command line (words after "git"), skipping global options. */
function gitSub(words) {
  let i = 1;
  while (i < words.length && words[i].startsWith("-") && words[i] !== "-c") i += GIT_VALUE_OPT.has(words[i]) ? 2 : 1;
  return words[i] ?? "";
}

/**
 * Classify one allow rule after normalising case and whitespace: "blanket", "write" (a wildcard over a write-capable
 * command) or null when it is a narrow grant.
 */
export function classifyAllow(rule) {
  const r = String(rule).replace(/\s+/g, " ").trim();
  const m = /^([\w*-]+)\s?(?:\((.*)\))?$/s.exec(r);
  if (!m) return r === "" ? null : "blanket";
  const tool = m[1].toLowerCase();
  const spec = m[2] === undefined ? null : m[2].trim();
  if (tool.includes("*") || (tool.startsWith("mcp__") && (spec === null ? tool.split("__").length < 3 : /\*/.test(spec)))) return "blanket";
  if (spec === null || /^(?:domain:)?[\s./~*:]*$/.test(spec)) return WIDE_TOOLS.has(tool) ? "blanket" : null;
  if (["edit", "multiedit", "write", "notebookedit"].includes(tool)) return GUARDED.some((g) => globCovers(spec, g)) ? "self" : null;
  if (tool !== "bash") return null;
  const wild = /(?::\s*\*|\s\*|\*)$/.test(spec);
  // Quotes and backslashes do not change the command the shell runs: Bash("bash":*) is Bash(bash:*).
  const words = spec.replace(/(?::\s*\*|\s\*|\*)$/, "").replace(/["'\\]/g, "").trim().split(" ").filter(Boolean).map((w) => (/^-[A-Z]$/.test(w) ? w : w.toLowerCase()));
  const [w0 = "", w1 = ""] = words.map((w) => w.split("/").pop());
  if (words.length === 0) return "blanket";
  if (WRAPPER.test(w0) || (INTERPRETER.test(w0) && (words.length === 1 || w1.startsWith("-")))) return "blanket";
  if (RUNNERS.some(([a, b]) => a === w0 && b === w1 && words.length <= 2)) return "blanket";
  if (!wild) return null;
  if (WRITE_ANY.has(w0) || (w0 === "git" && WRITE_GIT.has(gitSub(words))) || (WRITE_ALONE.has(w0) && (words.length === 1 || PKG_WRITE.has(w1)))) return "write";
  return null;
}

/** Findings for the committed settings file. */
export function checkSettings(dir) {
  const out = [];
  const text = readIf(join(dir, SETTINGS_FILE));
  if (gitTracked(dir, LOCAL_SETTINGS).length > 0) out.push(finding("settings.local-tracked", LOCAL_SETTINGS, 0, "the personal settings file is committed; untrack it and keep it in .gitignore"));
  if (text === null) return out;
  let s;
  try { s = JSON.parse(text.replace(/^\uFEFF/, "")); } catch { return [...out, finding("settings.invalid", SETTINGS_FILE, 0, "not valid JSON")]; }
  const p = s?.permissions ?? {};
  for (const [where, mode] of [["permissions.defaultMode", p.defaultMode], ["defaultMode", s?.defaultMode]]) {
    if (mode === undefined || SAFE_MODES.includes(mode)) continue;
    const bypass = /bypass/i.test(String(mode));
    out.push(finding(bypass ? "settings.bypass" : "settings.default-mode", SETTINGS_FILE, 0, `${where} "${String(mode).slice(0, 30)}" in committed settings ${bypass ? "grants everything" : "approves actions"} for everyone who clones the repository; use default or plan`));
  }
  for (const rule of Array.isArray(p.allow) ? p.allow : []) {
    const r = String(rule).trim();
    const kind = classifyAllow(r);
    if (kind === "blanket") out.push(finding("settings.blanket-allow", SETTINGS_FILE, 0, `allow "${r.slice(0, 40)}" is blanket permission; allow read-only commands one by one`));
    else if (kind === "self") out.push(finding("settings.self-edit", SETTINGS_FILE, 0, `allow "${r.slice(0, 40)}" lets the agent edit its own settings or Stop hook without asking; narrow it to the app's source`));
    else if (kind === "write") out.push(finding("settings.write-capable-allow", SETTINGS_FILE, 0, `allow "${r.slice(0, 40)}" is a wildcard over a command that can write files or reach the network; allow exact read-only forms only`));
    else if (absolutePathLines(r).length > 0) out.push(finding("settings.local-grant", SETTINGS_FILE, 0, "an allow rule with a machine-local path is a personal grant: move it to .claude/settings.local.json"));
  }
  if (s?.enableAllProjectMcpServers === true) out.push(finding("settings.mcp-all", SETTINGS_FILE, 0, "enableAllProjectMcpServers approves every server a clone's .mcp.json names; approve servers one by one (enabledMcpjsonServers)"));
  for (const d of Array.isArray(p.additionalDirectories) ? p.additionalDirectories : []) {
    const v = String(d);
    if (/^(?:[/~\\]|[A-Za-z]:)|(?:^|[/\\])\.\.(?:[/\\]|$)|\$/.test(v)) out.push(finding("settings.outside-dir", SETTINGS_FILE, 0, `additionalDirectories "${v.slice(0, 40)}" reaches outside the project; personal directories go in .claude/settings.local.json`));
  }
  for (const [event, groups] of Object.entries(s?.hooks ?? {})) {
    for (const g of Array.isArray(groups) ? groups : []) for (const h of Array.isArray(g?.hooks) ? g.hooks : []) {
      const cmd = String(h?.command ?? "");
      if (absolutePathLines(cmd).length > 0) out.push(finding("settings.hook-absolute", SETTINGS_FILE, 0, `a ${event} hook names an absolute path; use "$CLAUDE_PROJECT_DIR/..."`));
      else if (SCRIPT_REF.test(cmd) && !/\$\{?CLAUDE_PROJECT_DIR\}?/.test(cmd)) out.push(finding("settings.hook-relative", SETTINGS_FILE, 0, `a ${event} hook reaches a script by a relative path; hooks run from any directory, so use "$CLAUDE_PROJECT_DIR/..."`));
    }
  }
  return out;
}

/** Findings for the skills lock and the installed trees. */
export function verifyLock(dir) {
  const out = [];
  const read = readLock(dir);
  if (read.error) return [finding(read.error === "missing" ? "skills.lock-missing" : "skills.lock-invalid", LOCK_FILE, 0, `the skills lock is ${read.error}`)];
  const names = new Set();
  for (const e of read.lock.skills) {
    const problems = entryProblems(e);
    const name = String(e?.name ?? "?").slice(0, 40);
    if (problems.length > 0) { out.push(finding("skills.entry", LOCK_FILE, 0, `${name}: ${problems.join("; ")}`)); continue; }
    if (names.has(e.name)) out.push(finding("skills.duplicate", LOCK_FILE, 0, `${name} is locked twice`));
    names.add(e.name);
    if (!ALLOWED_LICENCES.includes(e.license) || e.licenseVerified !== true) out.push(finding("skills.licence-unknown", LOCK_FILE, 0, `${name}: licence ${String(e.license || "UNKNOWN").slice(0, 40)} is not verified against the allowlist (${ALLOWED_LICENCES.join(", ")})`));
    if (!e.computedHash) { out.push(finding("skills.unpinned", LOCK_FILE, 0, `${name}: no computedHash; run skills-install.mjs to pin it`)); continue; }
    const target = join(dir, SKILLS_DIR, e.name);
    const link = symlinkOnPath(dir, `${SKILLS_DIR}/${e.name}`);
    if (link) { out.push(finding("skills.symlink", `${SKILLS_DIR}/${e.name}`, 0, `${link} is a symbolic link; an installed skill is a real directory inside the project`)); continue; }
    if (!existsSync(target)) { out.push(finding("skills.not-installed", `${SKILLS_DIR}/${e.name}`, 0, `${name} is locked but not installed; run skills-install.mjs`)); continue; }
    let hash;
    try { hash = treeHash(target); } catch (err) { out.push(finding("skills.unreadable", `${SKILLS_DIR}/${e.name}`, 0, err instanceof Error ? err.message : String(err))); continue; }
    if (hash !== e.computedHash) out.push(finding("skills.hash-mismatch", `${SKILLS_DIR}/${e.name}`, 0, `${name}: the installed tree no longer matches its pin (changed after install)`));
  }
  const problem = skillsDirProblem(dir);
  if (problem) out.push(finding("skills.symlink", SKILLS_DIR, 0, problem));
  const abs = join(dir, SKILLS_DIR);
  const installed = !problem && existsSync(abs) && lstatSync(abs).isDirectory() ? readdirSync(abs) : [];
  for (const d of installed) if (!names.has(d)) out.push(finding("skills.unlocked", `${SKILLS_DIR}/${d}`, 0, `${d.slice(0, 40)} is in ${SKILLS_DIR}/ but not in the lock`));
  const byName = new Map(read.lock.skills.map((e) => [e?.name, e]));
  const vendored = new Set(gitTracked(dir, SKILLS_DIR).map((f) => f.split("/")[2]).filter(Boolean));
  for (const v of vendored) {
    const e = byName.get(v);
    if (e && ALLOWED_LICENCES.includes(e.license) && e.licenseVerified === true) out.push(finding("skills.vendored", `${SKILLS_DIR}/${v}`, 0, `${v.slice(0, 40)} is committed; reference it through the lock instead and keep its notice`, "warning"));
    else out.push(finding("skills.vendored-unknown-licence", `${SKILLS_DIR}/${v}`, 0, `${v.slice(0, 40)} is committed with an unknown or non-permissive licence; it cannot be redistributed`));
  }
  const ignore = (readIf(join(dir, ".gitignore")) ?? "").split(/\r?\n/).map((l) => l.trim());
  for (const line of [`${SKILLS_DIR}/`, LOCAL_SETTINGS]) if (!ignore.includes(line) && !ignore.includes(`/${line}`)) out.push(finding("skills.gitignore", ".gitignore", 0, `.gitignore does not list ${line}`));
  return out;
}

export async function run(argv, out = process.stdout) {
  const a = args(argv, { dir: { type: "string" } });
  if (a.help) { out.write("node skills-verify-lock.mjs [--dir .] [--json]\n"); return 0; }
  const dir = projectDir(a.dir);
  return report("skills-verify-lock", [...verifyLock(dir), ...checkSettings(dir)], { json: a.json, out });
}

if (import.meta.url === pathToFileURL(String(process.argv[1])).href) await main((argv) => run(argv));
