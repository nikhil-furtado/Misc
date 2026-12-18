// Skills lock, licence detection, tree hashing, fetching and the settings merge shared by skills-install.mjs,
// skills-verify-lock.mjs and init.mjs. Third-party skill packs are referenced through the lock and fetched into the
// git-ignored .claude/skills/ directory; they are never committed.
import { cpSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { isAbsolute, join, posix, relative, sep } from "node:path";
import { spawnSync } from "node:child_process";
import { readIf, realInside, sha256, symlinkOnPath } from "./_lib.mjs";

export const LOCK_FILE = ".claude/skills.lock.json";
export const SKILLS_DIR = ".claude/skills";
export const SETTINGS_FILE = ".claude/settings.json";
export const LOCAL_SETTINGS = ".claude/settings.local.json";
export const IGNORE_LINES = [".claude/skills/", LOCAL_SETTINGS, ".tmp/"];
export const ALLOWED_LICENCES = ["MIT", "Apache-2.0", "BSD-2-Clause", "BSD-3-Clause", "ISC"];
export const UPSTREAM_LICENCE = "UPSTREAM-LICENSE";
const LICENCE_NAME = /^(?:LICEN[CS]E|COPYING)(?:[.-][\w.-]+)?$/i;

/** Classify a licence text as an SPDX id, or "UNKNOWN". */
export function classifyLicence(text) {
  const t = text.replace(/\s+/g, " ");
  if (/Permission is hereby granted, free of charge/i.test(t)) return "MIT";
  if (/Apache License/i.test(t) && /Version 2\.0/i.test(t)) return "Apache-2.0";
  if (/Redistribution and use in source and binary forms/i.test(t)) return /Neither the name/i.test(t) ? "BSD-3-Clause" : "BSD-2-Clause";
  if (/Permission to use, copy, modify, and\/?or distribute this software for any purpose/i.test(t)) return "ISC";
  return "UNKNOWN";
}

/** Every file of a tree, posix-relative and sorted; a symbolic link (the root included) is refused. */
export function filesOf(root) {
  if (lstatSync(root).isSymbolicLink()) throw new Error("the skill tree itself is a symbolic link");
  const out = [];
  const walk = (d) => {
    for (const e of readdirSync(d).sort()) {
      if (e === ".git") continue;
      const abs = join(d, e);
      const st = lstatSync(abs);
      if (st.isSymbolicLink()) throw new Error(`symbolic link in a skill tree: ${relative(root, abs).split(sep).join("/")}`);
      if (st.isDirectory()) walk(abs);
      else out.push(relative(root, abs).split(sep).join("/"));
    }
  };
  walk(root);
  return out.sort();
}

/** The computed hash of a skill tree: sha256 over "path\nsha256(content)\n" for every file in path order. */
export function treeHash(root) {
  return `sha256:${sha256(filesOf(root).map((f) => `${f}\n${sha256(readFileSync(join(root, f)))}\n`).join(""))}`;
}

/** True when a relative path climbs out of its base ("..", "a/../.."). */
const escapes = (rel) => {
  const n = posix.normalize(rel.split(sep).join("/").replace(/\\/g, "/"));
  return n === ".." || n.startsWith("../") || /^[A-Za-z]:/.test(n);
};

/** Validate one lock entry: a list of problems (empty when valid). */
export function entryProblems(e) {
  const p = [];
  if (!e || typeof e !== "object") return ["an entry is an object"];
  if (!/^[a-z0-9][a-z0-9._-]{0,63}$/.test(e.name ?? "")) p.push("name is lower-case letters, digits, dot, dash or underscore");
  if (!["git", "local"].includes(e.sourceType)) p.push("sourceType is git or local");
  if (typeof e.source !== "string" || e.source === "" || e.source.startsWith("-")) p.push("source is a non-empty string");
  else if (e.sourceType === "local" && isAbsolute(e.source)) p.push("a local source is repository-relative, never a machine-local path");
  else if (e.sourceType === "local" && escapes(e.source)) p.push("a local source stays inside the repository (no ..)");
  else if (e.sourceType === "git" && !/^(?:https:\/\/|ssh:\/\/|git@|file:\/\/)/.test(e.source)) p.push("a git source is an https, ssh or file URL");
  if (e.sourceType === "git" && !/^[0-9a-f]{40}$/.test(e.ref ?? "")) p.push("a git ref is a full 40-character commit id, never a branch or tag");
  if (typeof e.skillPath !== "string" || e.skillPath === "" || isAbsolute(e.skillPath) || escapes(e.skillPath)) p.push("skillPath is a relative path inside the source");
  for (const k of ["computedHash", "license"]) if (typeof (e[k] ?? "") !== "string") p.push(`${k} is a string`);
  if (typeof (e.licenseVerified ?? false) !== "boolean") p.push("licenseVerified is a boolean");
  return p;
}

/** Read the lock: {lock} or {error}. */
export function readLock(dir) {
  const text = readIf(join(dir, LOCK_FILE));
  if (text === null) return { error: "missing" };
  try {
    const lock = JSON.parse(text);
    if (lock?.version !== 1 || !Array.isArray(lock.skills)) return { error: "a lock is {version: 1, skills: [...]}" };
    return { lock };
  } catch {
    return { error: "not valid JSON" };
  }
}

/** The lock serialised deterministically: entries sorted by name, keys in a fixed order. */
export function serialiseLock(lock) {
  const keys = ["name", "source", "sourceType", "ref", "skillPath", "computedHash", "license", "licenseVerified"];
  const skills = [...lock.skills].sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0)).map((e) => Object.fromEntries(keys.map((k) => [k, e[k] ?? (k === "licenseVerified" ? false : "")])));
  return `${JSON.stringify({ version: 1, skills }, null, 2)}\n`;
}

function git(cwd, argv) {
  const r = spawnSync("git", argv, { cwd, encoding: "utf8", env: { ...process.env, GIT_TERMINAL_PROMPT: "0" } });
  if (r.status !== 0) throw new Error(`git ${argv[0]} failed: ${(r.stderr || "").trim().split("\n").pop()?.slice(0, 160) ?? ""}`);
  return r.stdout;
}

/**
 * Build the install image of one entry in a fresh temporary directory: the skill tree plus the upstream licence file
 * (as UPSTREAM-LICENSE) when the licence sits at the source root, so notices travel with the copy.
 * @returns {{image: string, licence: string, cleanup: () => void}}
 */
export function buildImage(dir, e) {
  const work = mkdtempSync(join(tmpdir(), "skills-"));
  const cleanup = () => rmSync(work, { recursive: true, force: true });
  try {
    let root;
    if (e.sourceType === "local") {
      const link = symlinkOnPath(dir, e.source);
      if (link) throw new Error(`the local source passes through a symbolic link (${link})`);
      root = join(dir, e.source);
      if (!existsSync(root) || !lstatSync(root).isDirectory()) throw new Error(`local source ${e.source} is not a directory`);
      if (!realInside(dir, root)) throw new Error(`local source ${e.source} lies outside the project`);
    } else {
      root = join(work, "src");
      git(work, ["clone", "--quiet", "--no-checkout", "--", e.source, root]);
      git(root, ["-c", "advice.detachedHead=false", "-c", "core.symlinks=true", "checkout", "--quiet", e.ref, "--"]);
    }
    const sp = posix.normalize(e.skillPath.split(sep).join("/"));
    const rel = /(?:^|\/)SKILL\.md$/i.test(sp) ? posix.dirname(sp) : sp;
    const link = symlinkOnPath(root, rel);
    if (link) throw new Error(`skillPath ${e.skillPath} passes through a symbolic link (${link})`);
    const skill = join(root, rel);
    if (!existsSync(skill) || !lstatSync(skill).isDirectory()) throw new Error(`skillPath ${e.skillPath} does not exist in the source`);
    if (!realInside(root, skill)) throw new Error(`skillPath ${e.skillPath} lies outside the source`);
    const image = join(work, "image");
    mkdirSync(image, { recursive: true });
    for (const f of filesOf(skill)) cpSync(join(skill, f), join(image, f));
    const own = readdirSync(skill).find((n) => LICENCE_NAME.test(n));
    const atRoot = own ? null : readdirSync(root).find((n) => LICENCE_NAME.test(n));
    if (atRoot && !lstatSync(join(root, atRoot)).isFile()) throw new Error(`the licence file ${atRoot} is not a regular file (a symbolic link is refused)`);
    if (atRoot) cpSync(join(root, atRoot), join(image, UPSTREAM_LICENCE));
    const file = own ? join(skill, own) : atRoot ? join(root, atRoot) : null;
    return { image, licence: file ? classifyLicence(readFileSync(file, "utf8")) : "UNKNOWN", cleanup };
  } catch (err) {
    cleanup();
    throw err;
  }
}

/** Why the installed-skills directory cannot be used (a symbolic link on the way, or not a directory), or null. */
export function skillsDirProblem(dir) {
  const link = symlinkOnPath(dir, SKILLS_DIR);
  if (link) return `${link} is a symbolic link; skills are installed only into a real directory inside the project`;
  const abs = join(dir, SKILLS_DIR);
  if (existsSync(abs) && !lstatSync(abs).isDirectory()) return `${SKILLS_DIR} exists but is not a directory`;
  return null;
}

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const isObj = (v) => v !== null && typeof v === "object" && !Array.isArray(v);

/** Merge hook groups of one event: a baseline command already present anywhere in the event is not added again. */
function mergeHookGroups(mine, base) {
  const out = [...mine];
  const have = new Set(mine.flatMap((g) => (Array.isArray(g?.hooks) ? g.hooks.map((h) => h?.command) : [])));
  for (const g of base) {
    const hooks = (g.hooks ?? []).filter((h) => !have.has(h.command));
    if (hooks.length > 0) out.push({ ...g, hooks });
    for (const h of hooks) have.add(h.command);
  }
  return out;
}

/** Merge the baseline into existing settings: existing keys and values win, arrays gain missing items, hooks never duplicate. */
export function mergeSettings(existing, baseline, path = []) {
  if (!isObj(existing) || !isObj(baseline)) return existing;
  const out = { ...existing };
  for (const [k, v] of Object.entries(baseline)) {
    if (!(k in out)) out[k] = v;
    else if (path.length === 1 && path[0] === "hooks" && Array.isArray(out[k]) && Array.isArray(v)) out[k] = mergeHookGroups(out[k], v);
    else if (Array.isArray(out[k]) && Array.isArray(v)) out[k] = [...out[k], ...v.filter((x) => !out[k].some((y) => same(x, y)))];
    else if (isObj(out[k]) && isObj(v)) out[k] = mergeSettings(out[k], v, [...path, k]);
  }
  return out;
}

/** Ensure .gitignore carries the given lines; returns the new text (unchanged when nothing is missing). */
export function withIgnoreLines(text, lines = IGNORE_LINES) {
  const have = new Set((text ?? "").split(/\r?\n/).map((l) => l.trim()));
  const missing = lines.filter((l) => !have.has(l) && !have.has(`/${l}`));
  if (missing.length === 0) return text ?? "";
  const base = text ?? "";
  return `${base}${base === "" || base.endsWith("\n") ? "" : "\n"}${missing.join("\n")}\n`;
}
