// Shared helpers of the lifecycle commands: the app context, semver, CHANGELOG sections, the kit side of a module,
// the exclusive app lock and small file helpers. Everything here is read-only except withAppLock.
import { closeSync, existsSync, lstatSync, openSync, readFileSync, readdirSync, realpathSync, rmSync, writeSync } from "node:fs";
import { join, sep } from "node:path";
import { fail, walk } from "../../cli/src/index.mjs";
import { BASE_DIR, findApp, hashOf, readLock, roots } from "../../apply/src/index.mjs";
import { inside } from "../../apply/src/safe.mjs";

export { BASE_DIR, hashOf };
export const STAGE_DIR = ".foundry/upgrade";
export const PROPOSALS_DIR = ".foundry/proposals";
export const REPORT_FILE = "UPGRADE-REPORT.md";
/** Said beside an FND-E032 raised before any rehearsal: the catalogue's text speaks of a temporary tree. */
export const NO_TREE = "no temporary tree was made for this check, so there is none to inspect, and the app is untouched: fix the cause named above, then rerun the upgrade";
/** The exclusive app lock every mutating command takes (apply's new/add/remove/wire should take the same file). */
export const MUTEX_FILE = "foundry.lock.json.lock";

const VERSION = /^(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?$/;

export function parseVersion(text) {
  const m = VERSION.exec(String(text));
  return m ? { major: Number(m[1]), minor: Number(m[2]), patch: Number(m[3]), pre: m[4] ?? null } : null;
}

/** Semver order; a prerelease sorts before its release. Unparseable versions compare as equal (never "newer"). */
export function compareVersions(a, b) {
  const x = parseVersion(a);
  const y = parseVersion(b);
  if (!x || !y) return 0;
  for (const k of ["major", "minor", "patch"]) if (x[k] !== y[k]) return x[k] < y[k] ? -1 : 1;
  if (x.pre === y.pre) return 0;
  if (x.pre === null) return 1;
  if (y.pre === null) return -1;
  return x.pre < y.pre ? -1 : 1;
}

/** How far `to` is ahead of `from`: "major" | "minor" | "patch" | null when not ahead. */
export function behindKind(from, to) {
  if (compareVersions(to, from) <= 0) return null;
  const x = parseVersion(from);
  const y = parseVersion(to);
  if (x.major !== y.major) return "major";
  return x.minor !== y.minor ? "minor" : "patch";
}

const HEAD = /^##\s+\[?(\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?)\]?(?:.*?(\d{4}-\d{2}-\d{2}))?/;

/**
 * CHANGELOG.md as sections: [{ version, date, entries: [{ text, tags }], migration }]. A version heading may carry an
 * ISO date. A `MIGRATION:` line (bulleted or not) starts the migration block, which runs to the next heading.
 */
export function parseChangelog(text) {
  const sections = [];
  let cur = null;
  let inMigration = false;
  for (const line of String(text ?? "").split(/\r?\n/)) {
    const head = HEAD.exec(line);
    if (head) {
      cur = { version: head[1], date: head[2] ?? null, entries: [], migration: null };
      sections.push(cur);
      inMigration = false;
      continue;
    }
    if (/^#{1,2}\s/.test(line)) { cur = null; continue; }
    if (!cur || /^#/.test(line)) { inMigration = false; continue; }
    const mig = /^\s*(?:[-*]\s*)?MIGRATION:\s*(.*)$/.exec(line);
    if (mig) { inMigration = true; cur.migration = mig[1]; continue; }
    if (inMigration) { cur.migration = `${cur.migration}\n${line}`.replace(/^\n/, ""); continue; }
    if (/^\s*[-*]\s+/.test(line)) {
      const tags = [...line.matchAll(/\[([a-z]+)(?::[a-z]+)?\]/gi)].map((m) => m[1].toLowerCase());
      cur.entries.push({ text: line.replace(/^\s*[-*]\s+/, "").trim(), tags });
    }
  }
  for (const s of sections) if (s.migration !== null) s.migration = s.migration.trimEnd();
  return sections;
}

/** Sections with from < version <= to, oldest first. */
export const sectionsBetween = (sections, from, to) =>
  sections.filter((s) => compareVersions(s.version, from) > 0 && compareVersions(s.version, to) <= 0).sort((a, b) => compareVersions(a.version, b.version));

export const hasTag = (sections, tag) => sections.some((s) => s.entries.some((e) => e.tags.includes(tag)));

/** The kit side of a module: { id, dir, manifest, changelog: sections } or null when this checkout lacks it. */
export function kitModule(registry, id) {
  const entry = registry.modules.get(id);
  if (!entry) return null;
  const file = join(entry.dir, "CHANGELOG.md");
  return { ...entry, changelog: parseChangelog(existsSync(file) ? readFileSync(file, "utf8") : "") };
}

/** Every installed module with its root: [{ id, dest, key, entry }], main root first, ids sorted. */
export function installedRows(lock) {
  return roots(lock).flatMap((r) => Object.keys(r.modules).sort().map((id) => ({ id, dest: r.dest, key: r.key, entry: r.modules[id] })));
}

export function findRow(lock, id) {
  return installedRows(lock).find((r) => r.id === id) ?? null;
}

/** { appDir, lock } for the app around ctx.cwd (FND-E020 when there is none). */
export function appContext(ctx) {
  const appDir = findApp(ctx.cwd);
  return { appDir, lock: readLock(appDir) };
}

const realRoots = new Map();
/** True when abs, with every link resolved, is still inside the app (a directory link out of the app is refused). */
function staysInside(appDir, abs) {
  if (!realRoots.has(appDir)) realRoots.set(appDir, realpathSync(appDir));
  const root = realRoots.get(appDir);
  const real = realpathSync(abs);
  return real === root || real.startsWith(root + sep);
}

/** Bytes of an app-relative file, or null when it is missing, not a regular file, or reached through a link out of the app. */
export function readRel(appDir, rel) {
  const abs = inside(appDir, rel);
  try {
    return lstatSync(abs).isFile() && staysInside(appDir, abs) ? readFileSync(abs) : null;
  } catch {
    return null;
  }
}

/** Files under an app-relative directory (relative to it, sorted), [] when absent or reached through a link out of the app. */
export function filesUnder(appDir, rel) {
  const abs = inside(appDir, rel);
  try {
    return lstatSync(abs).isDirectory() && staysInside(appDir, abs) ? walk(abs) : [];
  } catch {
    return [];
  }
}

const STRICT = new TextDecoder("utf-8", { fatal: true });
/** Text of a buffer when it is UTF-8 without NUL bytes, else null (binary). */
export function textOf(buf) {
  if (buf === null || buf.includes(0)) return null;
  try {
    return STRICT.decode(buf);
  } catch {
    return null;
  }
}

/** Run fn while holding the exclusive app lock; a held lock is FND-E090 naming the holder, never waited on or stolen. */
export async function withAppLock(appDir, fn) {
  const path = join(appDir, MUTEX_FILE);
  let fd;
  try {
    fd = openSync(path, "wx", 0o644);
  } catch (err) {
    if (err.code !== "EEXIST") throw err;
    let holder = "unknown";
    try { holder = readFileSync(path, "utf8").trim().slice(0, 20); } catch { /* unreadable: keep unknown */ }
    return fail("FND-E090", { detail: `another foundry command holds ${MUTEX_FILE} (pid ${holder}); wait for it, or delete the file if that process is gone` });
  }
  try {
    writeSync(fd, `${process.pid}\n`);
    closeSync(fd);
    fd = undefined;
    return await fn();
  } finally {
    if (fd !== undefined) closeSync(fd);
    rmSync(path, { force: true });
  }
}

/** Module ids under a dest that the lock does not list (a half-finished or concurrent install). */
export function untrackedDirs(appDir, lock) {
  const out = [];
  for (const r of roots(lock)) {
    const abs = inside(appDir, r.dest);
    if (!existsSync(abs)) continue;
    for (const e of readdirSync(abs, { withFileTypes: true })) {
      if (e.isDirectory() && /^[a-z][a-z0-9-]*$/.test(e.name) && !["registry"].includes(e.name) && !Object.hasOwn(r.modules, e.name) && existsSync(join(abs, e.name, "module.json"))) out.push(`${r.dest}/${e.name}`);
    }
  }
  return out.sort();
}

/** One line of a list capped for an agent's context. */
export const capList = (items, n = 8) => (items.length > n ? `${items.slice(0, n).join(", ")} and ${items.length - n} more` : items.join(", "));
