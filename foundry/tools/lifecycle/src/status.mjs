// `foundry status [--ci]`: per installed module current | behind (patch|minor|major) | SECURITY | modified (owned) |
// DRIFT (managed file edited) | detached. --ci exits 1 on SECURITY or DRIFT. Reads the lock, the app and the local
// Foundry checkout only.
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { EXIT } from "../../cli/src/index.mjs";
import { formatFndError } from "../../cli/src/contract.mjs";
import { moduleDrift } from "../../apply/src/index.mjs";
import { openAdvisories } from "./advisories.mjs";
import { appContext, behindKind, filesUnder, hashOf, installedRows, kitModule, readRel, untrackedDirs } from "./lib.mjs";

export const spec = {
  name: "status",
  usage: "status [--ci]",
  summary: "Per module: current, behind (patch|minor|major), SECURITY, modified (owned), DRIFT (managed file edited)",
  positionals: { min: 0, max: 0 },
  flags: { ci: { type: "boolean", doc: "exit 1 when a module has an unapplied security advisory or a drifted managed file" } },
};

/** The state of one installed module. */
export function moduleState(home, registry, appDir, lock, row) {
  const { id, dest, entry } = row;
  const kit = kitModule(registry, id);
  const dir = `${dest}/${id}`;
  const missing = !existsSync(join(appDir, dir));
  const { edited, extra } = missing ? { edited: Object.keys(entry.files), extra: [] } : moduleDrift(appDir, dest, id, entry.files, filesUnder(appDir, dir));
  const changed = [...edited, ...extra];
  const managed = entry.install === "managed";
  const security = openAdvisories(home, id, entry.version);
  const behind = kit ? behindKind(entry.version, kit.manifest.version) : null;
  const detached = lock.detached.includes(id);
  const states = [];
  if (missing) states.push("MISSING");
  if (security.length > 0) states.push("SECURITY");
  if (managed && changed.length > 0) states.push("DRIFT");
  if (!managed && changed.length > 0) states.push("modified");
  if (detached) states.push("detached");
  if (behind) states.push(`behind (${behind})`);
  if (!kit) states.push("not in this Foundry checkout");
  if (states.length === 0) states.push("current");
  return { id, dest, version: entry.version, latest: kit?.manifest.version ?? null, install: entry.install, states, behind, detached, missing,
    security, drift: managed ? changed : [], modified: managed ? [] : changed };
}

/** Theme copies: { id, states } with modified (app edited its copy) and behind (the pack's file changed). */
export function themeStates(home, registry, appDir, lock) {
  return Object.entries(lock.themes).sort(([a], [b]) => (a < b ? -1 : 1)).map(([id, t]) => {
    const states = [];
    const app = readRel(appDir, `design/themes/${id}.theme.json`);
    if (app === null) states.push("MISSING");
    else if (hashOf(app) !== t.sha256) states.push("modified");
    const pack = registry.modules.get(t.pack);
    const file = pack ? join(pack.dir, "themes", `${id}.theme.json`) : null;
    if (file && existsSync(file) && hashOf(readFileSync(file)) !== t.sha256) states.push("behind (theme)");
    return { id, pack: t.pack, states: states.length > 0 ? states : ["current"] };
  });
}

/** Everything status prints: { modules, themes, untracked }. */
export function appStatus(home, registry, appDir, lock) {
  return {
    modules: installedRows(lock).map((row) => moduleState(home, registry, appDir, lock, row)),
    themes: themeStates(home, registry, appDir, lock),
    untracked: untrackedDirs(appDir, lock),
  };
}

/** What to do about one open advisory: regenerate a malformed file; for a detached module undo the detach (an owned one ports the fix by hand first); else upgrade. */
export function advisoryRemedy(m, a) {
  if (a.malformed) return "the Foundry checkout's advisories file is unreadable: rerun foundry index there (until then it counts as open)";
  if (m.detached && m.install === "managed") return `${m.id} is detached, so upgrade will not take the fix: foundry detach ${m.id} --undo, then foundry upgrade ${m.id} --security-only (a managed upgrade writes the release's fixed files; do not port the fix by hand, or revert such a port first, since upgrade refuses an edited managed file)`;
  if (m.detached) return `${m.id} is detached, so upgrade will not take the fix: port it by hand (foundry outdated shows the release), then foundry detach ${m.id} --undo and foundry upgrade ${m.id} --security-only to record the fixed version (the owned merge keeps your port)`;
  return `foundry upgrade ${m.id} --security-only`;
}

export function statusLines(st) {
  const width = Math.max(8, ...st.modules.map((m) => m.id.length));
  const lines = st.modules.map((m) => `${m.id.padEnd(width)}  ${m.version}${m.latest && m.latest !== m.version ? ` -> ${m.latest}` : ""}  ${m.install}  ${m.states.join(", ")}`);
  for (const m of st.modules) {
    for (const a of m.security) lines.push(`  SECURITY ${m.id}: fixed in ${a.fixed_in} (${a.severity}) ${a.summary}`, `    remedy: ${advisoryRemedy(m, a)}`);
    if (m.drift.length > 0) lines.push(`  DRIFT ${m.id}: ${m.drift.slice(0, 5).join(", ")}${m.drift.length > 5 ? ` and ${m.drift.length - 5} more` : ""} (revert, or foundry eject ${m.id})`);
  }
  for (const t of st.themes) lines.push(`theme:${t.id}  ${t.states.join(", ")}`);
  for (const d of st.untracked) lines.push(`untracked module directory ${d}: the lock does not list it (an interrupted or concurrent add?)`);
  if (lines.length === 0) lines.push("no modules installed");
  return lines;
}

export async function run(ctx) {
  const { appDir, lock } = appContext(ctx);
  const st = appStatus(ctx.home, ctx.registry, appDir, lock);
  const security = st.modules.filter((m) => m.security.length > 0).map((m) => m.id);
  const drift = st.modules.filter((m) => m.drift.length > 0).map((m) => m.id);
  ctx.out.respond({ ok: security.length + drift.length === 0, ...st }, statusLines(st));
  if (ctx.flags.ci && security.length + drift.length > 0) {
    const what = [...security.map((id) => `SECURITY ${id}`), ...drift.map((id) => `DRIFT ${id}`)].join(", ");
    ctx.out.errorLines(formatFndError("FND-E050", { module: "the app", check: `status --ci (${what})` }).lines);
    return EXIT.verify;
  }
  return EXIT.ok;
}
