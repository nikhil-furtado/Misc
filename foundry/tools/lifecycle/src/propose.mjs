// Scaffold-zone files (template files and a module's files.scaffold) and theme copies. An untouched file (bytes equal
// the lock) is updated silently; an edited one is never overwritten: a proposal patch for .foundry/proposals/<owner>/
// is planned instead. `upgrade --propose` writes only these patches.
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { walk } from "../../cli/src/index.mjs";
import { globRegExp } from "../../apply/src/newapp.mjs";
import { PROPOSALS_DIR, hashOf, readRel, textOf } from "./lib.mjs";
import { unifiedDiff } from "./udiff.mjs";

const same = (a, b) => a !== null && b !== null && Buffer.compare(a, b) === 0;

/** A proposal: the patch that brings the app file from `from` (old upstream if known, else the app's copy) to `to`. */
export function proposal(owner, rel, from, to, why) {
  const a = textOf(from);
  const b = textOf(to);
  const patch = a === null || b === null ? null : unifiedDiff(a, b, { oldPath: rel });
  return { owner, rel, path: `${PROPOSALS_DIR}/${owner}/${rel}.patch`, patch: patch ?? `binary file ${rel} changed upstream; compare by hand\n`, why };
}

/**
 * Scaffold files of a module's new version: { writes, tracked: {rel: entry}, proposals, notes }. oldFiles holds the
 * old upstream copy set (for `scaffold/<path>`), so a proposal carries only the upstream change.
 */
export function planModuleScaffold(appDir, lock, id, manifest, upstream, oldFiles) {
  const writes = new Map();
  const tracked = {};
  const proposals = [];
  const notes = [];
  for (const entry of manifest.files?.scaffold ?? []) {
    if (!entry.startsWith("scaffold/") || !upstream.has(entry)) continue;
    const rel = entry.slice("scaffold/".length);
    const next = upstream.get(entry);
    const old = oldFiles.get(entry) ?? null;
    const cur = readRel(appDir, rel);
    const t = Object.hasOwn(lock.template_files, rel) ? lock.template_files[rel] : null;
    if (cur === null) {
      if (t === null) { writes.set(rel, next); tracked[rel] = { sha256: hashOf(next), zone: "scaffold" }; } else notes.push(`${rel}: deleted in the app (left deleted)`);
    } else if (t !== null && hashOf(cur) === t.sha256) {
      if (!same(cur, next)) writes.set(rel, next);
      tracked[rel] = { sha256: hashOf(next), zone: t.zone };
    } else if (!same(cur, next) && !same(old, next)) proposals.push(proposal(id, rel, old ?? cur, next, "edited scaffold file changed upstream"));
  }
  return { writes, tracked, proposals, notes };
}

/** Values the template placeholders can be filled with exactly from the app; app_name is never recoverable. */
function placeholderValues(appDir, lock, template) {
  const values = {};
  const theme = Object.hasOwn(lock.themes, template.themes?.default) ? template.themes.default : Object.keys(lock.themes).sort()[0];
  if (theme) values.default_theme = theme;
  try {
    const name = JSON.parse(readFileSync(join(appDir, "package.json"), "utf8")).name;
    if (typeof name === "string") values.app_slug = name;
  } catch { /* no package.json: app_slug stays unknown */ }
  return values;
}

/**
 * Template scaffold files of a newer template version. A file whose upstream text needs a placeholder this app cannot
 * reproduce (app_name) is proposed, never written, even when untouched.
 */
export function planTemplateScaffold(appDir, lock, tplEntry) {
  const writes = new Map();
  const tracked = {};
  const proposals = [];
  const dir = join(tplEntry.dir, "files");
  if (!existsSync(dir)) return { writes, tracked, proposals, notes: [] };
  const globs = (tplEntry.manifest.scaffold ?? []).map(globRegExp);
  const values = placeholderValues(appDir, lock, tplEntry.manifest);
  const owner = `template-${tplEntry.id}`;
  for (const rel of walk(dir)) {
    if (rel === "package.json" || rel === "CLAUDE.md" || !globs.some((g) => g.test(rel))) continue;
    let next = readFileSync(join(dir, rel));
    let exact = true;
    const text = textOf(next);
    if (text !== null && text.includes("{{")) {
      let filled = text;
      for (const key of tplEntry.manifest.placeholders ?? []) if (Object.hasOwn(values, key)) filled = filled.split(`{{${key}}}`).join(values[key]);
      exact = !(tplEntry.manifest.placeholders ?? []).some((key) => filled.includes(`{{${key}}}`));
      next = Buffer.from(filled, "utf8");
    }
    const cur = readRel(appDir, rel);
    const t = Object.hasOwn(lock.template_files, rel) ? lock.template_files[rel] : null;
    if (cur === null) {
      if (t === null && exact) { writes.set(rel, next); tracked[rel] = { sha256: hashOf(next), zone: "scaffold" }; }
      continue;
    }
    if (same(cur, next)) continue;
    if (t !== null && t.zone === "scaffold" && hashOf(cur) === t.sha256 && exact) { writes.set(rel, next); tracked[rel] = { sha256: hashOf(next), zone: "scaffold" }; } else if (t === null || t.zone === "scaffold") proposals.push(proposal(owner, rel, cur, next, exact ? "edited scaffold file changed upstream" : "upstream text uses a placeholder this app cannot fill"));
  }
  return { writes, tracked, proposals, notes: [] };
}

/** A theme copy: replaced when untouched, proposed when the app edited it. { writes, sha, proposals } (sha null = unchanged). */
export function planTheme(appDir, lock, registry, id) {
  const t = lock.themes[id];
  const pack = registry.modules.get(t.pack);
  const file = pack ? join(pack.dir, "themes", `${id}.theme.json`) : null;
  const rel = `design/themes/${id}.theme.json`;
  if (!file || !existsSync(file)) return { writes: new Map(), sha: null, proposals: [], notes: [`theme:${id}: pack ${t.pack} no longer ships it`] };
  const next = readFileSync(file);
  const cur = readRel(appDir, rel);
  if (same(cur, next) || hashOf(next) === t.sha256) return { writes: new Map(), sha: null, proposals: [], notes: [] };
  if (cur !== null && hashOf(cur) !== t.sha256) return { writes: new Map(), sha: null, proposals: [proposal(`theme-${id}`, rel, cur, next, "edited theme copy changed upstream (put adjustments in overrides.css)")], notes: [] };
  return { writes: new Map([[rel, next]]), sha: hashOf(next), proposals: [], notes: [] };
}
