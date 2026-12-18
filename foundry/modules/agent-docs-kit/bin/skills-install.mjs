#!/usr/bin/env node
// skills-install: fetch every skill pinned in .claude/skills.lock.json into the git-ignored .claude/skills/<name>/.
//   node tools/agent-docs/skills-install.mjs [--dir .] [--settings <baseline.json>] [--json]
// Idempotent: a second run changes nothing. An entry with an empty computedHash is pinned on first install; a pinned
// entry whose content hashes differently is refused (upstream changed or was tampered with). A licence outside the
// allowlist, or one that cannot be found, is refused: such a pack cannot be redistributed. Also keeps .gitignore lines,
// the licence table in .claude/README.md and, with --settings, merges a settings baseline without duplicating hooks.
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { pathToFileURL } from "node:url";
import { args, finding, main, markerBlocks, projectDir, readIf, report, UsageError } from "./_lib.mjs";
import {
  ALLOWED_LICENCES, buildImage, entryProblems, LOCK_FILE, mergeSettings, readLock, serialiseLock, SETTINGS_FILE, SKILLS_DIR,
  treeHash, withIgnoreLines,
} from "./_skills.mjs";

export const README = ".claude/README.md";
const BEGIN = "<!-- skills-licences:begin -->";
const END = "<!-- skills-licences:end -->";

/** Write a file only when its content differs; returns true when it wrote. */
function put(abs, text) {
  if (readIf(abs) === text) return false;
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

/** Install every entry; returns {findings, changed}. */
export function install(dir, { settings = null } = {}) {
  const out = [];
  const changed = [];
  const read = readLock(dir);
  if (read.error) return { findings: [finding("skills.lock-invalid", LOCK_FILE, 0, `the skills lock is ${read.error}`)], changed };
  const lock = read.lock;
  for (const e of lock.skills) {
    const problems = entryProblems(e);
    if (problems.length > 0) { out.push(finding("skills.entry", LOCK_FILE, 0, `${String(e?.name ?? "?").slice(0, 40)}: ${problems.join("; ")}`)); continue; }
    let img;
    try { img = buildImage(dir, e); } catch (err) { out.push(finding("skills.fetch", LOCK_FILE, 0, `${e.name}: ${err instanceof Error ? err.message : String(err)}`)); continue; }
    try {
      const hash = treeHash(img.image);
      if (!e.computedHash) e.computedHash = hash;
      else if (e.computedHash !== hash) { out.push(finding("skills.hash-mismatch", LOCK_FILE, 0, `${e.name}: the fetched content does not match the pinned hash; review the upstream change, then clear computedHash to re-pin`)); continue; }
      if (!e.license) e.license = img.licence;
      e.licenseVerified = img.licence === e.license && ALLOWED_LICENCES.includes(e.license);
      if (img.licence !== e.license) out.push(finding("skills.licence-mismatch", LOCK_FILE, 0, `${e.name}: the lock says ${e.license.slice(0, 40)} but the source's licence file reads ${img.licence}`));
      if (!e.licenseVerified) { out.push(finding("skills.licence-unknown", LOCK_FILE, 0, `${e.name}: licence ${e.license.slice(0, 40)} is unknown or not on the allowlist (${ALLOWED_LICENCES.join(", ")}); not installed`)); continue; }
      const target = join(dir, SKILLS_DIR, e.name);
      if (treeHashOrNull(target) !== hash) {
        rmSync(target, { recursive: true, force: true });
        cpSync(img.image, target, { recursive: true });
        changed.push(`${SKILLS_DIR}/${e.name}/`);
      }
    } finally {
      img.cleanup();
    }
  }
  if (put(join(dir, LOCK_FILE), serialiseLock(lock))) changed.push(LOCK_FILE);
  if (put(join(dir, ".gitignore"), withIgnoreLines(readIf(join(dir, ".gitignore"))))) changed.push(".gitignore");
  if (put(join(dir, README), licenceReadme(readIf(join(dir, README)), lock))) changed.push(README);
  if (settings) {
    const current = readIf(join(dir, SETTINGS_FILE));
    const merged = mergeSettings(current === null ? {} : JSON.parse(current), settings);
    if (put(join(dir, SETTINGS_FILE), `${JSON.stringify(merged, null, 2)}\n`)) changed.push(SETTINGS_FILE);
  }
  return { findings: out, changed };
}

function treeHashOrNull(target) {
  try { return treeHash(target); } catch { return null; }
}

export async function run(argv, out = process.stdout) {
  const a = args(argv, { dir: { type: "string" }, settings: { type: "string" } });
  if (a.help) { out.write("node skills-install.mjs [--dir .] [--settings <baseline.json>] [--json]\n"); return 0; }
  let settings = null;
  if (a.settings !== undefined) {
    try { settings = JSON.parse(readFileSync(a.settings, "utf8")); } catch { throw new UsageError("--settings names a readable JSON file"); }
  }
  const r = install(projectDir(a.dir), { settings });
  if (!a.json) for (const c of r.changed) out.write(`updated ${c}\n`);
  return report("skills-install", r.findings, { json: a.json, out });
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) await main((argv) => run(argv));
