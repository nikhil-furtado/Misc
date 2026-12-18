// File listing for the integrity checks: git when the root is a work tree, a plain walk otherwise; and globs.
import { spawnSync } from "node:child_process";
import { closeSync, lstatSync, openSync, readFileSync, readdirSync, readSync, realpathSync, statSync } from "node:fs";
import { isAbsolute, join, relative, sep } from "node:path";

const SKIP_DIRS = new Set([".git", "node_modules"]);

/**
 * Compile a path glob (`**`, `*`, `?`, `{a,b}`) to an anchored RegExp over forward-slash paths. Runs of globstars
 * (`**\/**\/`, `***`) are collapsed first: each would add an optional group that backtracks against the others.
 */
export function globToRegExp(globIn) {
  const glob = String(globIn).replace(/\*{3,}/g, "**").replace(/(?:\*\*\/)+\*\*(?=\/|$)/g, "**").replace(/\*\*\/(?:\*\*\/)+/g, "**/");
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

// Extensions and names that are text whatever their bytes say, so a NUL early in such a file cannot hide it from the
// secret rules; any other file with a NUL in its first 8000 bytes is binary (git's own test).
const TEXT_NAME = /(?:\.(?:md|mdx|markdown|txt|rst|adoc|json|jsonc|json5|ya?ml|toml|ini|cfg|conf|env|properties|xml|html?|css|scss|csv|tsv|sql|sh|bash|zsh|ps1|[cm]?[jt]sx?|py|rb|go|rs|java|kts?|php|cs|c|h|c(?:c|pp)|hpp|swift|tf|hcl|gradle|lock|log|patch|diff)|(?:^|\/)(?:\.env[^/]*|Dockerfile|Makefile|Procfile|\.npmrc|\.netrc|\.pypirc))$/i;
export const BINARY_PROBE = 8_000;
/** True when `file`'s first bytes (`head`, a Buffer) say binary: a NUL among the first BINARY_PROBE bytes of a file whose name is not text. */
export const looksBinary = (file, head) => !TEXT_NAME.test(file) && head.subarray(0, BINARY_PROBE).includes(0);

/**
 * What the secret scan reads of a tracked file: `{text, size}`, or `{skip}` with "outside" (gone, or a symlink that
 * leaves the root), "not-file", "binary" or "too-large" (a text file over `cap`).
 */
export function readForScan(root, file, cap) {
  const real = realInside(root, file);
  if (real === null) return { skip: "outside" };
  try {
    const st = statSync(real);
    if (!st.isFile()) return { skip: "not-file" };
    if (!TEXT_NAME.test(file)) {
      const head = Buffer.alloc(Math.min(BINARY_PROBE, st.size));
      const fd = openSync(real, "r");
      try { readSync(fd, head, 0, head.length, 0); } finally { closeSync(fd); }
      if (looksBinary(file, head)) return { skip: "binary" };
    }
    if (st.size > cap) return { skip: "too-large" };
    return { text: readFileSync(real, "utf8"), size: st.size };
  } catch {
    return { skip: "outside" };
  }
}

/** Run git with binary stdout; null when it fails. */
function gitBytes(root, args, input, maxBuffer) {
  const r = spawnSync("git", args, { cwd: root, input, maxBuffer });
  return r.error || r.status !== 0 ? null : r.stdout;
}

/**
 * What the index (the staged content: what the next commit holds) has for each tracked path, as an iterator of
 * `[path, versions]` in index order: each version `{text, size}` or `{skip}` ("symlink", "submodule", "binary",
 * "too-large", "unread"), one per stage (a conflicted path has several). A file deleted, hidden by sparse-checkout or
 * edited in the working tree is still read as it is staged. Blobs are read in batches of about 64 MB as the caller
 * iterates, so one batch (`batch` bytes) is held at a time. Returns null when the index cannot be listed.
 */
export function readIndex(root, cap, batch = 64 * 1024 * 1024) {
  const ls = gitBytes(root, ["ls-files", "-s", "-z", "--", "."], undefined, 256 * 1024 * 1024);
  const entries = [];
  for (const rec of ls?.toString("utf8").split("\0") ?? []) {
    const [, mode, oid, path] = /^(\d{6}) ([0-9a-f]{40,64}) \d\t(.+)$/s.exec(rec) ?? [];
    if (path) entries.push(mode === "120000" || mode === "160000" ? { path, skip: mode === "120000" ? "symlink" : "submodule" } : { path, oid });
  }
  const blobs = entries.filter((e) => e.oid);
  const check = ls && gitBytes(root, ["cat-file", "--batch-check"], blobs.map((e) => e.oid).join("\n") + "\n", 64 * 1024 * 1024);
  if (!check) return null;
  const sizes = check.toString("utf8").split("\n");
  blobs.forEach((e, i) => {
    const size = Number(/^\S+ blob (\d+)$/.exec(sizes[i] ?? "")?.[1] ?? NaN);
    if (Number.isFinite(size) && size <= cap) e.size = size;
    else e.skip = Number.isFinite(size) ? "too-large" : "unread";
  });
  return byPath(stagedVersions(root, entries, batch));
}

/** `[path, version]` for each index entry, reading the blobs of about `batch` bytes of entries at a time. */
function* stagedVersions(root, entries, batch) {
  for (let at = 0; at < entries.length;) {
    const chunk = [entries[at++]];
    let bytes = chunk[0].size ?? 0;
    while (at < entries.length && bytes + (entries[at].size ?? 0) <= batch) { bytes += entries[at].size ?? 0; chunk.push(entries[at++]); }
    const readable = chunk.filter((e) => !e.skip);
    const buf = readable.length ? gitBytes(root, ["cat-file", "--batch"], readable.map((e) => e.oid).join("\n") + "\n", bytes + readable.length * 128 + 1024) : null;
    let pos = 0;
    for (const e of chunk) {
      if (e.skip) { yield [e.path, { skip: e.skip }]; continue; }
      const start = (buf?.indexOf(10, pos) ?? -2) + 1;
      if (start <= 0) { yield [e.path, { skip: "unread" }]; continue; }
      const body = buf.subarray(start, start + e.size);
      pos = start + e.size + 1;
      yield [e.path, looksBinary(e.path, body) ? { skip: "binary" } : { text: body.toString("utf8"), size: e.size }];
    }
  }
}

/** Group consecutive `[path, version]` pairs into `[path, versions]` (the stages of one path are adjacent). */
function* byPath(pairs) {
  let path = null;
  let list = [];
  for (const [p, v] of pairs) {
    if (p !== path && list.length) { yield [path, list]; list = []; }
    path = p;
    list.push(v);
  }
  if (list.length) yield [path, list];
}

/** Size of a tracked entry itself (a symlink is not followed), or null when it is gone. */
export function entrySize(root, file) {
  try { return lstatSync(join(root, file)).size; } catch { return null; }
}
