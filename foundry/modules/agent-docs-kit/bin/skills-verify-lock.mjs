#!/usr/bin/env node
// skills-verify-lock: verify the skills lock and the committed agent settings.
//   node tools/agent-docs/skills-verify-lock.mjs [--dir .] [--json]
// Skills: every entry is valid, pinned, has an allowlisted and verified licence, is installed, and its installed tree
// still hashes to the pin (drift or tampering fails); nothing unlocked sits in .claude/skills/; a tracked (vendored)
// tree with an unknown or non-permissive licence fails; a symbolic link on the way to an installed tree fails.
// Settings: no permission mode but default or plan; no blanket allow (a wildcard, a bare write/exec/network tool, a
// shell, interpreter or wrapper prefix, an mcp wildcard), no wildcard grant of a command that can write files or reach
// the network, no machine-local grant in the committed file (those go in the untracked settings.local.json); hooks
// reach scripts through $CLAUDE_PROJECT_DIR and never through an absolute path.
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
const WRITE_ANY = new Set(["find", "sed", "awk", "gawk", "perl", "tee", "cp", "mv", "dd", "rm", "ln", "tar", "unzip", "zip", "rsync", "scp", "ssh", "curl", "wget", "chmod", "chown", "touch", "truncate", "install", "patch"]);
const WRITE_GIT = new Set(["diff", "log", "show", "format-patch", "archive", "bundle", "config", "apply", "am", "fetch", "pull", "clone", "-c", "submodule", "worktree", "checkout", "restore"]);
const WRITE_ALONE = new Set(["git", "npm", "pnpm", "yarn", "make", "docker", "kubectl"]);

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
  if (tool !== "bash") return null;
  const wild = /(?::\s*\*|\s\*|\*)$/.test(spec);
  const words = spec.replace(/(?::\s*\*|\s\*|\*)$/, "").trim().toLowerCase().split(" ").filter(Boolean);
  const [w0 = "", w1 = ""] = words.map((w) => w.split("/").pop());
  if (words.length === 0) return "blanket";
  if (WRAPPER.test(w0) || (INTERPRETER.test(w0) && (words.length === 1 || w1.startsWith("-")))) return "blanket";
  if (RUNNERS.some(([a, b]) => a === w0 && b === w1 && words.length <= 2)) return "blanket";
  if (!wild) return null;
  if (WRITE_ANY.has(w0) || (w0 === "git" && WRITE_GIT.has(w1)) || (WRITE_ALONE.has(w0) && words.length === 1)) return "write";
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
    else if (kind === "write") out.push(finding("settings.write-capable-allow", SETTINGS_FILE, 0, `allow "${r.slice(0, 40)}" is a wildcard over a command that can write files or reach the network; allow exact read-only forms only`));
    else if (absolutePathLines(r).length > 0) out.push(finding("settings.local-grant", SETTINGS_FILE, 0, "an allow rule with a machine-local path is a personal grant: move it to .claude/settings.local.json"));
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

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) await main((argv) => run(argv));
