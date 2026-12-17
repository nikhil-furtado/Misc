// File listing for the integrity checks: git when the root is a work tree, a plain walk otherwise; and globs.
import { spawnSync } from "node:child_process";
import { lstatSync, readFileSync, readdirSync, realpathSync, statSync } from "node:fs";
import { isAbsolute, join, relative, sep } from "node:path";

const SKIP_DIRS = new Set([".git", "node_modules"]);

/** Compile a path glob (`**`, `*`, `?`, `{a,b}`) to an anchored RegExp over forward-slash paths. */
export function globToRegExp(glob) {
  let re = "";
  for (let i = 0; i < glob.length; i++) {
    const c = glob[i];
    if (c === "*" && glob[i + 1] === "*") {
      i++;
      if (glob[i + 1] === "/") { i++; re += "(?:.*/)?"; } else re += ".*";
    } else if (c === "*") re += "[^/]*";
    else if (c === "?") re += "[^/]";
    else if (c === "{") re += "(?:";
    else if (c === "}") re += ")";
    else if (c === ",") re += glob.slice(0, i).lastIndexOf("{") > glob.slice(0, i).lastIndexOf("}") ? "|" : ",";
    else re += c.replace(/[.+^$()|[\]\\]/g, "\\$&");
  }
  return new RegExp(`^${re}$`);
}

/** A matcher over a list of globs; an empty list matches nothing. */
export function matcher(globs) {
  const res = (globs ?? []).map(globToRegExp);
  return (path) => res.some((re) => re.test(path));
}

/** Run git in `root`. Resolves `{ok, status, stdout}`; `ok` is false when git is missing or exits non-zero. */
export function git(root, args, input) {
  const r = spawnSync("git", args, { cwd: root, encoding: "utf8", input, maxBuffer: 256 * 1024 * 1024 });
  if (r.error) return { ok: false, status: null, stdout: "", missing: r.error.code === "ENOENT" };
  return { ok: r.status === 0, status: r.status, stdout: r.stdout ?? "" };
}

/** Whether `root` is inside a git work tree: `{ok}` or `{ok: false, reason}`. */
export function gitState(root) {
  const r = git(root, ["rev-parse", "--is-inside-work-tree"]);
  if (r.missing) return { ok: false, reason: "git is not installed" };
  if (!r.ok || r.stdout.trim() !== "true") return { ok: false, reason: "not a git work tree" };
  return { ok: true };
}

/** NUL-separated git output as a list of paths. */
export const zList = (text) => text.split("\0").filter(Boolean);

/** Tracked files (relative to root) in a git work tree, or every file found by a walk (skipping .git and node_modules). */
export function listFiles(root, inGit) {
  if (inGit) return zList(git(root, ["ls-files", "-z", "--cached", "--", "."]).stdout).sort();
  const out = [];
  const walk = (dir) => {
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      if (e.isDirectory()) { if (!SKIP_DIRS.has(e.name)) walk(join(dir, e.name)); }
      else if (e.isFile()) out.push(relative(root, join(dir, e.name)).split(sep).join("/"));
    }
  };
  walk(root);
  return out.sort();
}

export const DEFAULT_MAX_FILE_BYTES = 2_000_000;

/** True when `rel` is a plain relative path that stays inside the root (no absolute path, no `..` segment). */
export const isInsideRel = (rel) => typeof rel === "string" && rel !== "" && !isAbsolute(rel) && !/^[A-Za-z]:/.test(rel) && !rel.split(/[\\/]/).includes("..");

/** The real path of `root/file` when it resolves inside the real root (a tracked symlink may point anywhere), else null. */
export function realInside(root, file) {
  try {
    const base = realpathSync(root);
    const real = realpathSync(join(root, file));
    return real === base || real.startsWith(`${base}${sep}`) ? real : null;
  } catch {
    return null;
  }
}

/**
 * A text file's content, or null when it is missing, a directory, resolves outside the root (a symlink), is over
 * maxBytes (the integrity config's maxFileBytes; such files are reported as large-file) or is binary (a NUL byte).
 */
export function readText(root, file, maxBytes = DEFAULT_MAX_FILE_BYTES) {
  try {
    const real = realInside(root, file);
    if (real === null) return null;
    const st = statSync(real);
    if (!st.isFile() || st.size > maxBytes) return null;
    const text = readFileSync(real, "utf8");
    return text.includes("\0") ? null : text;
  } catch {
    return null;
  }
}

/** Size of a tracked entry itself (a symlink is not followed), or null when it is gone. */
export function entrySize(root, file) {
  try { return lstatSync(join(root, file)).size; } catch { return null; }
}
