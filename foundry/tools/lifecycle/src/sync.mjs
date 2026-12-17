// Per-module upgrade planning, pure apart from reads: managed modules are replaced (refused while a file drifted),
// owned modules are merged file by file against the app's own base copy (.foundry/base/<id>). Nothing is written here.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { copySet, fail, loadPinsAt, pinned } from "../../cli/src/index.mjs";
import { rewriteScript } from "../../apply/src/install.mjs";
import { mergeText, conflictHunks, wholeFileMarkers } from "./merge.mjs";
import { BASE_DIR, NO_TREE, filesUnder, hashOf, readRel, textOf } from "./lib.mjs";

const same = (a, b) => a !== null && b !== null && Buffer.compare(a, b) === 0;

/**
 * A conflict nothing could merge (no git, no base, added on both sides, deleted in the app) still forces a decision:
 * text is staged as one whole-file marker block (accept refuses until it is resolved); binary keeps the upstream bytes
 * and accept needs --take upstream|app.
 */
function unmerged(rel, reason, appText, t, appLabel = "app") {
  const up = textOf(t);
  if (appText === null || up === null) return { rel, reason: `${reason} (binary)`, staged: t, binary: true };
  const text = wholeFileMarkers(appText, up, appLabel);
  return { rel, reason, staged: Buffer.from(text, "utf8"), hunks: conflictHunks(text) };
}

/** The new upstream copy set of a kit module: Map<rel, Buffer>. */
export function upstreamFiles(kit, { noTests = false } = {}) {
  return new Map(copySet(kit.dir, kit.manifest, { noTests }).map((rel) => [rel, readFileSync(join(kit.dir, rel))]));
}

/** A released migration is never edited, renumbered or removed: FND-E032 names the first file that would be. */
export function checkMigrations(id, oldFiles, upstream) {
  for (const [rel, buf] of oldFiles) {
    if (!rel.startsWith("migrations/")) continue;
    if (!upstream.has(rel) || !same(buf, upstream.get(rel))) fail("FND-E032", { module: id, check: `released migration ${rel} was ${upstream.has(rel) ? "edited" : "removed or renamed"} upstream (migrations are append-only)`, notree: NO_TREE });
  }
}

/** The old upstream bytes of a module: the base copy (owned) or the hash-checked app copy (managed); null where unknown. */
export function oldUpstream(appDir, row) {
  const dir = `${row.dest}/${row.id}`;
  const out = new Map();
  if (row.entry.install === "owned") {
    for (const rel of filesUnder(appDir, `${BASE_DIR}/${row.id}`)) out.set(rel, readRel(appDir, `${BASE_DIR}/${row.id}/${rel}`));
    return out;
  }
  for (const [rel, hash] of Object.entries(row.entry.files)) {
    const buf = readRel(appDir, `${dir}/${rel}`);
    if (buf !== null && hashOf(buf) === hash) out.set(rel, buf);
  }
  return out;
}

/** Managed: every locked file must equal the lock (else FND-E021 naming it), then the new set replaces the old one. */
export function planManaged(appDir, row, upstream) {
  const dir = `${row.dest}/${row.id}`;
  const drifted = Object.entries(row.entry.files).filter(([rel, hash]) => { const b = readRel(appDir, `${dir}/${rel}`); return b === null || hashOf(b) !== hash; }).map(([rel]) => rel).sort();
  if (drifted.length > 0) fail("FND-E021", { file: `${dir}/${drifted[0]}${drifted.length > 1 ? ` (and ${drifted.length - 1} more)` : ""}`, module: row.id });
  const old = oldUpstream(appDir, row);
  checkMigrations(row.id, old, upstream);
  const writes = new Map();
  const removes = new Set();
  for (const [rel, buf] of upstream) if (!same(old.get(rel) ?? null, buf)) writes.set(`${dir}/${rel}`, buf);
  for (const rel of old.keys()) if (!upstream.has(rel)) removes.add(`${dir}/${rel}`);
  return { writes, removes, conflicts: [], notes: [] };
}

/**
 * Owned: the table of FRAMEWORK-SPEC 6.3 per file. codemod (optional) holds { cur, base } Maps of transformed texts
 * that replace the app and base texts in the merge. git: false makes every needed merge a conflict staged as one
 * whole-file marker block (app above, upstream below) for a hand merge.
 */
export function planOwned(appDir, row, upstream, { env, git = true, codemod = null } = {}) {
  const dir = `${row.dest}/${row.id}`;
  const base = oldUpstream(appDir, row);
  checkMigrations(row.id, base, upstream);
  const writes = new Map();
  const removes = new Set();
  const conflicts = [];
  const notes = [];
  const all = [...new Set([...Object.keys(row.entry.files), ...upstream.keys(), ...base.keys()])].sort();
  for (const rel of all) {
    const target = `${dir}/${rel}`;
    const cur = readRel(appDir, target);
    const b = base.get(rel) ?? null;
    const t = upstream.get(rel) ?? null;
    const locked = Object.hasOwn(row.entry.files, rel) ? row.entry.files[rel] : null;
    const pristine = locked !== null && cur !== null && hashOf(cur) === locked;
    if (t === null) {
      if (pristine) removes.add(target);
      else if (locked !== null && cur !== null) notes.push(`${target}: removed upstream, kept because the app edited it`);
      continue;
    }
    if (pristine || (cur === null && locked === null)) { if (!same(cur, t)) writes.set(target, t); continue; }
    if (cur === null) {
      if (!same(b, t)) conflicts.push(unmerged(target, "deleted in the app, changed upstream", "", t, "app (deleted in the app: delete this staged file to keep it deleted)"));
      else notes.push(`${target}: deleted in the app, unchanged upstream (left deleted)`);
      continue;
    }
    if (same(cur, t)) continue;
    if (locked === null) { conflicts.push(unmerged(target, "added in the app and upstream with different content", textOf(cur), t)); continue; }
    if (same(b, t)) { notes.push(`${target}: edited in the app, unchanged upstream (left alone)`); continue; }
    const texts = [codemod?.cur.get(rel) ?? textOf(cur), codemod?.base.get(rel) ?? textOf(b), textOf(t)];
    if (texts.some((x) => x === null)) { conflicts.push(unmerged(target, b === null ? "no base copy to merge against" : "changed in the app and upstream", texts[0], t)); continue; }
    if (!git) { conflicts.push(unmerged(target, "git is not on the PATH, so nothing was merged", texts[0], t)); continue; }
    const merged = mergeText(texts[0], texts[1], texts[2], env);
    if (merged.conflicts === 0) writes.set(target, Buffer.from(merged.text, "utf8"));
    else conflicts.push({ rel: target, reason: `${merged.conflicts} overlapping hunk(s)`, staged: Buffer.from(merged.text, "utf8"), hunks: conflictHunks(merged.text) });
  }
  for (const [rel, buf] of upstream) if (!same(base.get(rel) ?? null, buf)) writes.set(`${BASE_DIR}/${row.id}/${rel}`, buf);
  for (const rel of base.keys()) if (!upstream.has(rel)) removes.add(`${BASE_DIR}/${row.id}/${rel}`);
  return { writes, removes, conflicts, notes };
}

/** package.json additions a new version brings: dependencies and scripts the old manifest lacked (exact pins only). */
export function packageWanted(home, row, oldManifest, manifest, pkgDoc) {
  const pins = loadPinsAt(home).npm ?? {};
  const wanted = { dependencies: {}, devDependencies: {}, scripts: {} };
  const notes = [];
  for (const [key, field] of [["dependencies", "npm"], ["devDependencies", "npm_dev"]]) {
    for (const name of Object.keys(manifest[field] ?? {})) {
      if (Object.hasOwn(oldManifest?.[field] ?? {}, name)) continue;
      const version = pinned(pins, name);
      if (version === undefined) fail("FND-E073", { package: name, module: row.id });
      const have = pkgDoc.dependencies?.[name] ?? pkgDoc.devDependencies?.[name];
      if (have === undefined) wanted[key][name] = version;
      else if (have !== version) notes.push(`package.json ${name} is ${have}, the pin is ${version}: foundry upgrade --pins adopts pins`);
    }
  }
  for (const [name, command] of Object.entries(manifest.scripts ?? {})) {
    if (!Object.hasOwn(oldManifest?.scripts ?? {}, name)) wanted.scripts[name] = { command: rewriteScript(row.dest, row.id, command), owner: `module ${row.id}` };
  }
  return { wanted, notes };
}

/** `upgrade --pins`: the version edits that bring package.json to pins.json for packages installed modules declare. */
export function planPins(home, manifests, pkgText) {
  const pins = loadPinsAt(home).npm ?? {};
  const doc = JSON.parse(pkgText);
  const names = new Set(manifests.flatMap((m) => [...Object.keys(m.npm ?? {}), ...Object.keys(m.npm_dev ?? {})]));
  let text = pkgText;
  const changes = [];
  for (const name of [...names].sort()) {
    const want = pinned(pins, name);
    for (const key of ["dependencies", "devDependencies"]) {
      const have = doc[key]?.[name];
      if (typeof have !== "string" || want === undefined || have === want) continue;
      const member = new RegExp(`("${name.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&")}"\\s*:\\s*)"${have.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}"`);
      if (!member.test(text)) continue;
      text = text.replace(member, (_, lead) => `${lead}"${want}"`);
      changes.push({ name, key, from: have, to: want });
    }
  }
  return { text, changes };
}
