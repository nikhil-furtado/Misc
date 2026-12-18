#!/usr/bin/env node
// skills-install: fetch every skill pinned in .claude/skills.lock.json into the git-ignored .claude/skills/<name>/.
//   node tools/agent-docs/skills-install.mjs [--dir .] [--settings <baseline.json> | --baseline] [--json]
// Idempotent: a second run changes nothing. An entry with an empty computedHash is pinned on first install; a pinned
// entry whose content hashes differently is refused (upstream changed or was tampered with). A licence outside the
// allowlist, or one that cannot be found, is refused: such a pack cannot be redistributed. Also keeps .gitignore lines,
// the licence table in .claude/README.md and, with --settings (or --baseline: the kit's own templates/claude/settings.json),
// merges a settings baseline without duplicating hooks. Nothing is fetched from or written through a symbolic link.
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { args, finding, main, markerBlocks, projectDir, readIf, report, symlinkOnPath, UsageError } from "./_lib.mjs";
import {
  ALLOWED_LICENCES, buildImage, entryProblems, LOCK_FILE, mergeSettings, readLock, serialiseLock, SETTINGS_FILE, SKILLS_DIR,
  skillsDirProblem, treeHash, withIgnoreLines,
} from "./_skills.mjs";

export const README = ".claude/README.md";
const BEGIN = "<!-- skills-licences:begin -->";
const END = "<!-- skills-licences:end -->";

/** The kit's settings baseline, next to this script in the module copy (absent from a stamped copy). */
export const BASELINE = join(dirname(fileURLToPath(import.meta.url)), "..", "templates", "claude", "settings.json");

/** Write a file only when its content differs; returns true when it wrote. Never writes through a symbolic link. */
function put(dir, rel, text) {
  const abs = join(dir, rel);
  if (readIf(abs) === text) return false;
  if (symlinkOnPath(dir, rel)) throw new Error(`${rel} passes through a symbolic link; not written`);
  mkdirSync(dirname(abs), { recursive: true });
  writeFileSync(abs, text);
  return true;
}

/** The licence table generated from the lock, spliced between markers; text outside them is kept. */
export function licenceReadme(existing, lock) {
  const rows = [...lock.skills].sort((a, b) => (a.name < b.name ? -1 : 1)).map((e) => `| ${e.name} | ${e.sourceType}: ${e.source} | ${e.ref || "(local)"} | ${e.license || "UNKNOWN"} | ${e.licenseVerified ? "yes" : "no"} |`);
  const block = [BEGIN, "| skill | source | ref | licence | verified |", "|---|---|---|---|---|", ...(rows.length > 0 ? rows : ["| (none) | | | | |"]), END].join("\n");
  if (existing === null) return `# Agent skills\n\nSkills are pinned in \`${LOCK_FILE}\` and fetched into \`${SKILLS_DIR}/\` (git-ignored) by \`tools/agent-docs/skills-install.mjs\`. Third-party packs are referenced, never committed; each keeps its upstream licence file.\n\n${block}\n`;
  const { blocks } = markerBlocks(existing);
  const b = blocks.find((x) => x.name === "skills-licences");
  if (!b) return `${existing}${existing.endsWith("\n") ? "" : "\n"}\n${block}\n`;
  const lines = existing.split("\n");
  return [...lines.slice(0, b.begin - 1), block, ...lines.slice(b.end)].join("\n");
}

/** Install one entry (its findings go to out); returns the installed path when it changed. A fetch error throws. */
function installEntry(dir, e, out) {
  const problems = entryProblems(e);
  if (problems.length > 0) { out.push(finding("skills.entry", LOCK_FILE, 0, `${String(e?.name ?? "?").slice(0, 40)}: ${problems.join("; ")}`)); return null; }
  const img = buildImage(dir, e);
  try {
    const hash = treeHash(img.image);
    if (!e.computedHash) e.computedHash = hash;
    else if (e.computedHash !== hash) { out.push(finding("skills.hash-mismatch", LOCK_FILE, 0, `${e.name}: the fetched content does not match the pinned hash; review the upstream change, then clear computedHash to re-pin`)); return null; }
    if (!e.license) e.license = img.licence;
    e.licenseVerified = img.licence === e.license && ALLOWED_LICENCES.includes(e.license);
    if (img.licence !== e.license) out.push(finding("skills.licence-mismatch", LOCK_FILE, 0, `${e.name}: the lock says ${e.license.slice(0, 40)} but the source's licence file reads ${img.licence}`));
    if (!e.licenseVerified) { out.push(finding("skills.licence-unknown", LOCK_FILE, 0, `${e.name}: licence ${e.license.slice(0, 40)} is unknown or not on the allowlist (${ALLOWED_LICENCES.join(", ")}); not installed`)); return null; }
    const rel = `${SKILLS_DIR}/${e.name}`;
    const link = symlinkOnPath(dir, rel);
    if (link) { out.push(finding("skills.symlink", rel, 0, `${link} is a symbolic link; remove it, nothing was written`)); return null; }
    const target = join(dir, rel);
    if (treeHashOrNull(target) === hash) return null;
    rmSync(target, { recursive: true, force: true });
    cpSync(img.image, target, { recursive: true });
    return `${rel}/`;
  } finally {
    img.cleanup();
  }
}

const message = (err) => (err instanceof Error ? err.message : String(err)).split("\n")[0].slice(0, 200);

/** Install every entry; returns {findings, changed}. One entry's failure is a finding and never stops the others. */
export function install(dir, { settings = null } = {}) {
  const out = [];
  const changed = [];
  const read = readLock(dir);
  if (read.error) return { findings: [finding("skills.lock-invalid", LOCK_FILE, 0, `the skills lock is ${read.error}`)], changed };
  const blocked = skillsDirProblem(dir) ?? (symlinkOnPath(dir, LOCK_FILE) ? `${LOCK_FILE} passes through a symbolic link` : null);
  if (blocked) return { findings: [finding("skills.symlink", SKILLS_DIR, 0, `${blocked}; nothing was installed`)], changed };
  const lock = read.lock;
  for (const e of lock.skills) {
    try {
      const c = installEntry(dir, e, out);
      if (c) changed.push(c);
    } catch (err) {
      out.push(finding("skills.fetch", LOCK_FILE, 0, `${String(e?.name ?? "?").slice(0, 40)}: ${message(err)}`));
    }
  }
  const write = (rel, text) => {
    try {
      if (put(dir, rel, text)) changed.push(rel);
    } catch (err) {
      out.push(finding("skills.write", rel, 0, message(err)));
    }
  };
  write(LOCK_FILE, serialiseLock(lock));
  write(".gitignore", withIgnoreLines(readIf(join(dir, ".gitignore"))));
  write(README, licenceReadme(readIf(join(dir, README)), lock));
  if (settings) {
    const current = readIf(join(dir, SETTINGS_FILE));
    let existing;
    try { existing = current === null ? {} : JSON.parse(current.replace(/^\uFEFF/, "")); } catch { existing = undefined; }
    if (existing === undefined) out.push(finding("settings.invalid", SETTINGS_FILE, 0, "not valid JSON; the baseline was not merged and the file was left as it is"));
    else write(SETTINGS_FILE, `${JSON.stringify(mergeSettings(existing, settings), null, 2)}\n`);
  }
  return { findings: out, changed };
}

function treeHashOrNull(target) {
  try { return treeHash(target); } catch { return null; }
}

export async function run(argv, out = process.stdout) {
  const a = args(argv, { dir: { type: "string" }, settings: { type: "string" }, baseline: { type: "boolean" } });
  if (a.help) { out.write("node skills-install.mjs [--dir .] [--settings <baseline.json> | --baseline] [--json]\n"); return 0; }
  if (a.baseline && a.settings !== undefined) throw new UsageError("give --settings <file> or --baseline, not both");
  const file = a.baseline ? BASELINE : a.settings;
  let settings = null;
  if (file !== undefined) {
    try { settings = JSON.parse(readFileSync(file, "utf8")); } catch { throw new UsageError(a.baseline ? "--baseline: the kit's templates/claude/settings.json is not here (run the module copy, or pass --settings <file>)" : "--settings names a readable JSON file"); }
  }
  const r = install(projectDir(a.dir), { settings });
  if (!a.json) for (const c of r.changed) out.write(`updated ${c}\n`);
  return report("skills-install", r.findings, { json: a.json, out });
}

if (import.meta.url === pathToFileURL(String(process.argv[1])).href) await main((argv) => run(argv));
