#!/usr/bin/env node
// skills-verify-lock: verify the skills lock and the committed agent settings.
//   node tools/agent-docs/skills-verify-lock.mjs [--dir .] [--json]
// Skills: every entry is valid, pinned, has an allowlisted and verified licence, is installed, and its installed tree
// still hashes to the pin (drift or tampering fails); nothing unlocked sits in .claude/skills/; a tracked (vendored)
// tree with an unknown or non-permissive licence fails. Settings: no bypass mode, no blanket allow, no machine-local
// grant in the committed file (those go in the untracked settings.local.json), hooks reach scripts through
// $CLAUDE_PROJECT_DIR and never through an absolute path.
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { absolutePathLines, args, finding, gitTracked, main, projectDir, readIf, report } from "./_lib.mjs";
import { ALLOWED_LICENCES, entryProblems, LOCAL_SETTINGS, LOCK_FILE, readLock, SETTINGS_FILE, SKILLS_DIR, treeHash } from "./_skills.mjs";

const BLANKET_ALLOW = /^(?:\*|Bash|Bash\(\s*\*{0,2}\s*\)|Bash\(\s*:?\*\s*\)|Bash\(\*:\*\))$/;
const SCRIPT_REF = /(?:^|[\s"'=])(?:\.{0,2}\/)?[\w.-]+(?:\/[\w.-]+)+\.(?:mjs|cjs|js|ts|sh|py)\b/;

/** Findings for the committed settings file. */
export function checkSettings(dir) {
  const out = [];
  const text = readIf(join(dir, SETTINGS_FILE));
  if (gitTracked(dir, LOCAL_SETTINGS).length > 0) out.push(finding("settings.local-tracked", LOCAL_SETTINGS, 0, "the personal settings file is committed; untrack it and keep it in .gitignore"));
  if (text === null) return out;
  let s;
  try { s = JSON.parse(text); } catch { return [...out, finding("settings.invalid", SETTINGS_FILE, 0, "not valid JSON")]; }
  const p = s?.permissions ?? {};
  if (p.defaultMode === "bypassPermissions") out.push(finding("settings.bypass", SETTINGS_FILE, 0, "bypassPermissions in committed settings grants everything to everyone who clones the repository"));
  for (const rule of Array.isArray(p.allow) ? p.allow : []) {
    const r = String(rule).trim();
    if (BLANKET_ALLOW.test(r)) out.push(finding("settings.blanket-allow", SETTINGS_FILE, 0, `allow "${r.slice(0, 40)}" is blanket permission; allow read-only commands one by one`));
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
    if (!existsSync(target)) { out.push(finding("skills.not-installed", `${SKILLS_DIR}/${e.name}`, 0, `${name} is locked but not installed; run skills-install.mjs`)); continue; }
    let hash;
    try { hash = treeHash(target); } catch (err) { out.push(finding("skills.unreadable", `${SKILLS_DIR}/${e.name}`, 0, err instanceof Error ? err.message : String(err))); continue; }
    if (hash !== e.computedHash) out.push(finding("skills.hash-mismatch", `${SKILLS_DIR}/${e.name}`, 0, `${name}: the installed tree no longer matches its pin (changed after install)`));
  }
  const installed = existsSync(join(dir, SKILLS_DIR)) ? readdirSync(join(dir, SKILLS_DIR)) : [];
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
