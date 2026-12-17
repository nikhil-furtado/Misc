// Fresh-clone check: would a clone of this repository contain the source that is on this disk?
// (1) no source path may match an ignore rule, even one git tracks today (the next file beside it is skipped in
// silence); (2) no source file may exist here without being tracked.
import { lstatSync, readdirSync } from "node:fs";
import { isAbsolute, join } from "node:path";
import { git, globToRegExp, matcher, zList } from "./files.mjs";
import { finding, printable } from "./finding.mjs";

/** Top-level source directories, plus the usual monorepo layouts (one-level globs). */
export const DEFAULT_SOURCE_DIRS = ["src", "app", "lib", "pages", "components", "server", "tests", "test", "scripts", "docs", "migrations", "drizzle", "prisma", ".github", "apps/*/src", "apps/*/app", "packages/*/src"];
/** Ignored entries that are expected inside source directories (caches, never source). */
export const DEFAULT_IGNORED_OK = ["**/node_modules/**", "**/__pycache__/**", "**/*.pyc", "**/.DS_Store", "**/*.tsbuildinfo", "**/.pytest_cache/**", "**/.ruff_cache/**"];

const SKIP = new Set([".git", "node_modules"]);
const isRealDir = (root, rel) => { try { return lstatSync(join(root, rel)).isDirectory(); } catch { return false; } };

/**
 * The source directories that exist under root: plain entries as they are, and entries with a one-level glob in a
 * segment (`apps/*\/src`) expanded on disk. A directory symlink is never a source directory (it may leave the root).
 */
export function expandSourceDirs(root, patterns) {
  const out = new Set();
  for (const pattern of patterns) {
    let bases = [""];
    for (const part of pattern.split("/").filter(Boolean)) {
      const next = [];
      for (const b of bases) {
        if (!/[*?{[]/.test(part)) { next.push(b ? `${b}/${part}` : part); continue; }
        const re = globToRegExp(part);
        let entries;
        try { entries = readdirSync(join(root, b || "."), { withFileTypes: true }); } catch { continue; }
        for (const e of entries) if (e.isDirectory() && !SKIP.has(e.name) && re.test(e.name)) next.push(b ? `${b}/${e.name}` : e.name);
      }
      bases = next;
    }
    for (const b of bases) if (b && isRealDir(root, b)) out.add(b);
  }
  return [...out].sort();
}
const existingDirs = expandSourceDirs;

/** Where an ignore rule lives, without the machine path of a global or repository-local exclude file. */
function ruleSource(source) {
  if (!isAbsolute(source)) return printable(source);
  return source.replace(/\\/g, "/").endsWith("/info/exclude") ? ".git/info/exclude" : "core.excludesFile";
}

/**
 * Source paths (tracked files under the source dirs, their parent directories, and ignored files on disk there)
 * that an ignore rule matches. Uses `git check-ignore --no-index`, so a tracked file still counts.
 */
export function findShadowedSource(root, { sourceDirs = DEFAULT_SOURCE_DIRS, ignoredOk = DEFAULT_IGNORED_OK } = {}) {
  const dirs = existingDirs(root, sourceDirs);
  if (dirs.length === 0) return [];
  const okIgnored = matcher(ignoredOk);
  const tracked = zList(git(root, ["ls-files", "-z", "--", ...dirs]).stdout);
  const paths = new Set(tracked);
  for (const f of tracked) {
    const parts = f.split("/");
    for (let i = 1; i < parts.length; i++) paths.add(parts.slice(0, i).join("/"));
  }
  const out = new Map();
  if (paths.size > 0) {
    const r = git(root, ["check-ignore", "--no-index", "--verbose", "-z", "--stdin"], [...paths].sort().join("\0") + "\0");
    if (r.status !== 0 && r.status !== 1) throw new Error("git check-ignore failed");
    const f = r.stdout.split("\0").slice(0, -1);
    for (let i = 0; i + 3 < f.length; i += 4) {
      const [source, line, pattern, path] = f.slice(i, i + 4);
      if (pattern.startsWith("!") || out.has(path)) continue;
      const rule = printable(pattern);
      out.set(path, finding("tree", path, 0, "shadowed-source", `matches ${ruleSource(source)}:${line} "${rule}"; anchor the rule to where it belongs (e.g. "/${rule.replace(/^\//, "")}") so it stops matching source`));
    }
  }
  const ignored = zList(git(root, ["ls-files", "-z", "--others", "--ignored", "--exclude-standard", "--directory", "--", ...dirs]).stdout);
  for (const raw of ignored) {
    const path = raw.replace(/\/$/, "");
    if (out.has(path) || okIgnored(path) || okIgnored(`${path}/`) || okIgnored(`${path}/x`)) continue;
    out.set(path, finding("tree", path, 0, "ignored-source", "exists here but an ignore rule keeps it out of every commit; a fresh clone will not have it"));
  }
  return [...out.values()].sort((a, b) => (a.path < b.path ? -1 : 1));
}

/** Files under the source dirs that are on disk, not ignored and not tracked: a fresh clone would not have them. */
export function findLocalOnlyFiles(root, { sourceDirs = DEFAULT_SOURCE_DIRS } = {}) {
  const dirs = existingDirs(root, sourceDirs);
  if (dirs.length === 0) return [];
  return zList(git(root, ["ls-files", "-z", "--others", "--exclude-standard", "--", ...dirs]).stdout)
    .sort()
    .map((path) => finding("tree", path, 0, "local-only", "on disk but not tracked; git add it, or ignore it deliberately"));
}
