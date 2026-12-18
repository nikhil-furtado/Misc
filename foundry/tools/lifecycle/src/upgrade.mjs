// `foundry upgrade <id...|theme:<id>|template:<id>|--all>`: FRAMEWORK-SPEC section 6.3. Everything is planned first
// (managed replace, owned three-way merge against .foundry/base, scaffold proposals, themes, the generated set, the
// lock); a conflict stages the module and writes UPGRADE-REPORT.md with the app tree unchanged (exit 3); otherwise the
// change set is rehearsed in a temporary tree when the app can run `npm run verify`, then written, lock last.
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { EXIT, FoundryError, fail } from "../../cli/src/index.mjs";
import { formatErrors, validateDocument } from "../../cli/src/contract.mjs";
import { appModel, findInstalled, installedManifest, mergePackage, planWire, readLock, writeLock } from "../../apply/src/index.mjs";
import { assertLockValid } from "../../apply/src/lock.mjs";
import { checkTarget, inside, writeInside } from "../../apply/src/safe.mjs";
import { OVERRIDES_FILE, dropEditedOverrides, failLines, gateApp } from "./contrast.mjs";
import { BASE_DIR, NO_TREE, appContext, hashOf, installedRows, readRel, textOf, withAppLock } from "./lib.mjs";
import { hasGit } from "./merge.mjs";
import { planModuleScaffold, planTemplateScaffold, planTheme } from "./propose.mjs";
import { selectUpgrade } from "./select.mjs";
import { applyChanges, appTextFiles, codemodFor, pendingIds, preflight, runCodemod, stageModule, verifyInTemp, writeReport } from "./stage.mjs";
import { oldUpstream, packageWanted, planManaged, planOwned, planPins, upstreamFiles } from "./sync.mjs";

export const spec = {
  name: "upgrade",
  usage: "upgrade <id...|theme:<id>|template:<id>|--all> [--dry-run] [--propose] [--security-only] [--major] [--pins]",
  summary: "Upgrade installed modules, themes and template files: managed replaced, owned merged against .foundry/base",
  positionals: { min: 0, max: 64, names: ["id"] },
  flags: {
    all: { type: "boolean", doc: "every installed module (detached ones excepted), theme and template file" },
    "dry-run": { type: "boolean", doc: "print the plan and write nothing" },
    propose: { type: "boolean", doc: "only write patches for edited scaffold files to .foundry/proposals; change nothing else" },
    "security-only": { type: "boolean", doc: "only [security] patch releases (safe across the fleet)" },
    major: { type: "boolean", doc: "allow a new api major or a [breaking] release (runs its codemod first)" },
    pins: { type: "boolean", doc: "edit package.json versions to pins.json for packages installed modules use; never installs" },
    verify: { type: "boolean", default: true, doc: "rehearse in a temporary tree with npm run verify when node_modules exists (--no-verify skips)" },
  },
};

const MODULE_FILE = "module.json";

/** Run the release codemod over the app's text files and the module's app and base copies: { appWrites, codemod }. */
function codemodStep(ctx, appDir, lock, m) {
  const file = codemodFor(m.kit, m.from, m.to, m.row.entry.api, m.kit.manifest.api);
  if (!file) return { appWrites: new Map(), codemod: null, used: null };
  const dir = `${m.row.dest}/${m.row.id}`;
  const texts = {};
  const add = (rel) => { const t = textOf(readRel(appDir, rel)); if (t !== null) texts[rel] = t; };
  for (const rel of appTextFiles(appDir, lock)) add(rel);
  for (const rel of Object.keys(m.row.entry.files)) { add(`${dir}/${rel}`); add(`${BASE_DIR}/${m.row.id}/${rel}`); }
  const changed = runCodemod(file, texts, ctx.env, m.row.id);
  const appWrites = new Map();
  const codemod = { cur: new Map(), base: new Map() };
  for (const [rel, text] of changed) {
    if (rel.startsWith(`${dir}/`)) codemod.cur.set(rel.slice(dir.length + 1), text);
    else if (rel.startsWith(`${BASE_DIR}/${m.row.id}/`)) codemod.base.set(rel.slice(BASE_DIR.length + m.row.id.length + 2), text);
    else appWrites.set(rel, Buffer.from(text, "utf8"));
  }
  return { appWrites: dropEditedOverrides(appDir, lock, appWrites), codemod, used: file.split("/").slice(-1)[0] };
}

/** Plan one module: the change set, its new lock entry, scaffold files and package.json additions. */
function planModule(ctx, appDir, lock, m, git, pkgDoc) {
  const { row, kit } = m;
  const noTests = !Object.keys(row.entry.files).some((f) => f.startsWith("test/"));
  const upstream = upstreamFiles(kit, { noTests });
  const old = oldUpstream(appDir, row);
  const cm = m.major ? codemodStep(ctx, appDir, lock, m) : { appWrites: new Map(), codemod: null, used: null };
  const files = row.entry.install === "managed" ? planManaged(appDir, row, upstream) : planOwned(appDir, row, upstream, { env: ctx.env, git, codemod: cm.codemod });
  const scaffold = planModuleScaffold(appDir, lock, row.id, kit.manifest, upstream, old);
  let oldManifest = null;
  try { oldManifest = JSON.parse(textOf(old.get(MODULE_FILE) ?? null) ?? "null"); } catch { oldManifest = null; }
  const pkg = packageWanted(ctx.home, row, oldManifest, kit.manifest, pkgDoc);
  const releaseNotes = m.sections.flatMap((s) => [...s.entries.map((e) => `${s.version} ${e.text}`), ...(s.migration ? [`${s.version} MIGRATION: ${s.migration.replace(/\s*\n\s*/g, " ")}`] : [])]);
  return {
    id: row.id, dest: row.dest, from: m.from, to: m.to, kit, row, codemodUsed: cm.used,
    entry: { version: m.to, api: kit.manifest.api, install: row.entry.install, added_by: row.entry.added_by, files: Object.fromEntries([...upstream].map(([rel, b]) => [rel, hashOf(b)])) },
    writes: dropEditedOverrides(appDir, lock, new Map([...cm.appWrites, ...files.writes, ...scaffold.writes])), removes: files.removes, conflicts: files.conflicts,
    notes: [...files.notes, ...scaffold.notes, ...pkg.notes], proposals: scaffold.proposals, tracked: scaffold.tracked, pkgWanted: pkg.wanted, releaseNotes,
  };
}

/** The module's manifest after the upgrade (merged for owned modules), validated. */
function manifestAfter(appDir, p) {
  const rel = `${p.dest}/${p.id}/${MODULE_FILE}`;
  let doc = null;
  try { doc = JSON.parse(textOf(p.writes.get(rel) ?? readRel(appDir, rel)) ?? "null"); } catch { doc = null; }
  const { valid, errors } = doc ? validateDocument("module", doc) : { valid: false, errors: [] };
  if (!valid || doc.id !== p.id) fail("FND-E020", { detail: `${rel} after the upgrade is not a valid manifest (${formatErrors(errors)[0] ?? "unreadable"})` });
  return doc;
}

/** Add the generated set, CLAUDE.md block and package.json edits of the planned modules to the change set. */
export function planShared(appDir, lock, newLock, plans, changes) {
  const extra = plans.map((p) => ({ dest: p.dest, id: p.id, manifest: manifestAfter(appDir, p), files: new Set(Object.keys(p.entry.files)) }));
  const wire = planWire(appDir, newLock, appModel(appDir, lock, extra), { forWrite: true, claudeLock: newLock });
  for (const rel of wire.write) changes.writes.set(rel, Buffer.from(wire.files.get(rel), "utf8"));
  for (const rel of wire.stale) changes.removes.add(rel);
  newLock.generated = Object.fromEntries([...wire.files].map(([rel, text]) => [rel, hashOf(text)]));
  if (wire.claude !== null) changes.writes.set("CLAUDE.md", Buffer.from(wire.claude, "utf8"));
  const wanted = { dependencies: {}, devDependencies: {}, scripts: {} };
  for (const p of plans) for (const key of Object.keys(wanted)) Object.assign(wanted[key], p.pkgWanted[key]);
  if (Object.values(wanted).some((t) => Object.keys(t).length > 0)) {
    const before = textOf(readRel(appDir, "package.json")) ?? "{}\n";
    const merged = mergePackage(before, wanted, { scriptOwner: () => "the app's package.json" });
    if (merged.text !== before) changes.writes.set("package.json", Buffer.from(merged.text, "utf8"));
  }
}

/** Regenerate tokens for upgraded themes when design-tokens-build is installed; overrides.css is restored if touched. */
function rebuildTokens(appDir, lock, themes, env) {
  const found = findInstalled(lock, "design-tokens-build");
  const bin = found ? inside(appDir, `${found.root.dest}/design-tokens-build/bin/tokens.mjs`) : null;
  if (!bin || !existsSync(bin)) return { ok: true, lines: themes.length > 0 ? ["design-tokens-build is not installed: tokens were not regenerated (foundry tokens build after adding it)"] : [] };
  const lines = [];
  let ok = true;
  for (const id of themes) {
    const before = readRel(appDir, OVERRIDES_FILE);
    const r = spawnSync(process.execPath, [bin, "build", "--theme", id], { cwd: appDir, env: { PATH: env.PATH ?? "" }, encoding: "utf8", timeout: 300_000, shell: false });
    const after = readRel(appDir, OVERRIDES_FILE);
    if (before !== null && (after === null || Buffer.compare(before, after) !== 0)) { writeInside(appDir, OVERRIDES_FILE, before); lines.push(`${OVERRIDES_FILE} was changed by the token build and restored (it is app-owned)`); }
    if (r.status === 0) lines.push(`tokens rebuilt for theme ${id}`);
    else { ok = false; lines.push(`tokens build for theme ${id} exited ${r.status ?? r.error?.code}: run foundry tokens build --theme ${id}`); }
  }
  return { ok, lines };
}

async function upgrade(ctx, appDir) {
  const lock = readLock(appDir);
  const sel = selectUpgrade(ctx, lock, { log: (l) => ctx.out.log(l) });
  const busy = sel.modules.map((m) => m.row.id).filter((id) => pendingIds(appDir).includes(id));
  if (busy.length > 0) fail("FND-E030", { module: busy.join(", "), report: "UPGRADE-REPORT.md" });
  const git = hasGit(ctx.env);
  const pkgText = textOf(readRel(appDir, "package.json")) ?? "{}";
  let pkgDoc = {};
  try { pkgDoc = JSON.parse(pkgText); } catch { pkgDoc = {}; }
  const plans = sel.modules.map((m) => planModule(ctx, appDir, lock, m, git, pkgDoc));
  const newLock = structuredClone(lock);
  const changes = { writes: new Map(), removes: new Set() };
  const proposals = plans.flatMap((p) => p.proposals);
  const notes = [...sel.notes, ...plans.flatMap((p) => p.notes.map((n) => `${p.id}: ${n}`))];
  for (const p of plans) {
    for (const [rel, buf] of p.writes) changes.writes.set(rel, buf);
    for (const rel of p.removes) changes.removes.add(rel);
    const root = p.dest === newLock.dest ? newLock.modules : newLock.workspaces[Object.keys(newLock.workspaces).find((k) => newLock.workspaces[k].dest === p.dest)].modules;
    root[p.id] = p.entry;
    Object.assign(newLock.template_files, p.tracked);
  }
  const themeTexts = new Map();
  for (const id of sel.themes) {
    const t = planTheme(appDir, lock, ctx.registry, id);
    for (const [rel, buf] of t.writes) { changes.writes.set(rel, buf); themeTexts.set(id, buf.toString("utf8")); }
    if (t.sha) newLock.themes[id].sha256 = t.sha;
    proposals.push(...t.proposals);
    notes.push(...t.notes);
  }
  if (sel.template) {
    const t = planTemplateScaffold(appDir, lock, sel.template);
    for (const [rel, buf] of t.writes) changes.writes.set(rel, buf);
    Object.assign(newLock.template_files, t.tracked);
    proposals.push(...t.proposals);
    newLock.template.version = sel.template.manifest.version;
  }
  dropEditedOverrides(appDir, lock, changes.writes);
  const conflicted = plans.filter((p) => p.conflicts.length > 0);
  const lines = [
    ...plans.map((p) => `${p.id} ${p.from} -> ${p.to} (${p.row.entry.install}): ${p.writes.size} write(s), ${p.removes.size} removal(s)${p.conflicts.length > 0 ? `, ${p.conflicts.length} conflict(s)` : ""}${p.codemodUsed ? `, codemod ${p.codemodUsed}` : ""}`),
    ...plans.filter((p) => p.releaseNotes.some((n) => n.includes("MIGRATION:"))).flatMap((p) => p.releaseNotes.filter((n) => n.includes("MIGRATION:")).map((n) => `${p.id} ${n}`)),
    ...sel.themes.map((id) => `theme:${id}${themeTexts.has(id) ? " updated" : " unchanged"}`),
    ...(sel.template ? [`template ${lock.template.id} ${lock.template.version} -> ${sel.template.manifest.version}`] : []),
    ...proposals.map((p) => `proposal ${p.path}: ${p.why}`), ...notes, ...sel.held.map((h) => `held: ${h}`),
  ];
  if (ctx.flags.propose) {
    for (const p of proposals) checkTarget(appDir, p.path);
    for (const p of proposals) writeInside(appDir, p.path, p.patch);
    ctx.out.respond({ ok: true, proposals: proposals.map((p) => p.path) }, [`propose: ${proposals.length} patch(es) written, nothing else changed`, ...proposals.map((p) => `  ${p.path}`)]);
    return EXIT.ok;
  }
  if (ctx.flags["dry-run"]) {
    ctx.out.respond({ ok: conflicted.length === 0, dryRun: true, modules: plans.map((p) => ({ id: p.id, from: p.from, to: p.to, writes: [...p.writes.keys()], removes: [...p.removes], conflicts: p.conflicts.map((c) => c.rel) })), proposals: proposals.map((p) => p.path), held: sel.held },
      [...lines, `dry run: nothing was written${conflicted.length > 0 ? `; ${conflicted.length} module(s) would conflict` : ""}`], { cap: 80 });
    return conflicted.length > 0 ? EXIT.conflict : EXIT.ok;
  }
  if (conflicted.length > 0) {
    for (const p of conflicted) stageModule(appDir, p);
    const report = writeReport(appDir);
    ctx.out.text([...lines, ...conflicted.flatMap((p) => p.conflicts.map((c) => `conflict ${c.rel}: ${c.reason}`)), `nothing was applied; staged in .foundry/upgrade/ (see ${report})`]);
    return fail("FND-E030", { module: conflicted.map((p) => p.id).join(", "), report });
  }
  if (plans.length + themeTexts.size + (sel.template ? 1 : 0) === 0 && proposals.length === 0) {
    ctx.out.respond({ ok: true, upgraded: [], held: sel.held }, [...lines, "nothing to upgrade"]);
    return EXIT.ok;
  }
  if (plans.length > 0 || themeTexts.size > 0 || sel.template) planShared(appDir, lock, newLock, plans, changes);
  // Gate whenever the cascade can change: a selected theme, or a write to overrides.css or to a theme copy (a template
  // upgrade replacing a pristine overrides.css included), as accept does.
  const copies = [...changes.writes].filter(([rel]) => /^design\/themes\/[^/]+\.theme\.json$/.test(rel)).map(([rel, b]) => [rel.slice(14, -11), textOf(b)]);
  if (sel.themes.length > 0 || changes.writes.has(OVERRIDES_FILE) || copies.length > 0) {
    const gate = gateApp(appDir, newLock, new Map([...copies, ...themeTexts]), textOf(changes.writes.get(OVERRIDES_FILE) ?? readRel(appDir, OVERRIDES_FILE)) ?? "");
    const failed = failLines(gate);
    if (failed.length > 0) {
      for (const l of failed) ctx.out.log(l);
      fail("FND-E032", { module: sel.themes.length > 0 ? sel.themes.map((id) => `theme:${id}`).join(", ") : "the app", check: `contrast over the final cascade (theme + ${OVERRIDES_FILE}): ${failed.length} pair(s) below the minimum`, notree: NO_TREE });
    }
  }
  const lockText = `${JSON.stringify(assertLockValid(newLock), null, 2)}\n`;
  preflight(appDir, changes);
  for (const p of proposals) checkTarget(appDir, p.path);
  const label = plans.map((p) => p.id).join(", ") || "the app";
  const rehearsal = ctx.flags.verify ? verifyInTemp(appDir, { writes: new Map([...changes.writes, ["foundry.lock.json", Buffer.from(lockText)]]), removes: changes.removes }, ctx.env, label) : { ran: false, why: "--no-verify" };
  applyChanges(appDir, changes);
  for (const p of proposals) writeInside(appDir, p.path, p.patch);
  writeLock(appDir, newLock);
  const tokens = rebuildTokens(appDir, newLock, [...themeTexts.keys()], ctx.env);
  const done = [...lines, ...tokens.lines, `rehearsal: ${rehearsal.ran ? rehearsal.why : `skipped (${rehearsal.why})`}`, "next: npm run verify, then commit the app, .foundry/base and foundry.lock.json together"];
  ctx.out.respond({ ok: tokens.ok, upgraded: plans.map((p) => ({ id: p.id, from: p.from, to: p.to })), themes: [...themeTexts.keys()], proposals: proposals.map((p) => p.path), held: sel.held, rehearsal }, done, { cap: 80 });
  return tokens.ok ? EXIT.ok : EXIT.verify;
}

/** `upgrade --pins`: bring package.json versions to pins.json for packages the installed modules use; never installs. */
async function pins(ctx, appDir) {
  const lock = readLock(appDir);
  const manifests = installedRows(lock).map((r) => installedManifest(appDir, r.dest, r.id));
  const before = textOf(readRel(appDir, "package.json"));
  if (before === null) fail("FND-E090", { detail: "package.json is missing or not UTF-8" });
  const plan = planPins(ctx.home, manifests, before);
  const lines = plan.changes.map((c) => `${c.key} ${c.name}: ${c.from} -> ${c.to}`);
  if (plan.changes.length > 0 && !ctx.flags["dry-run"]) { checkTarget(appDir, "package.json"); writeInside(appDir, "package.json", plan.text); }
  ctx.out.respond({ ok: true, changes: plan.changes, written: plan.changes.length > 0 && !ctx.flags["dry-run"] },
    plan.changes.length === 0 ? ["package.json already matches pins.json"] : [...lines, ctx.flags["dry-run"] ? "dry run: package.json not written" : "package.json versions edited; run npm install yourself (foundry never does)"]);
  return EXIT.ok;
}

export async function run(ctx) {
  const { appDir } = appContext(ctx);
  if (ctx.flags.pins) {
    if (ctx.positionals.length > 0 || ctx.flags.all) fail("FND-E001", { detail: "--pins takes no module names" });
    return withAppLock(appDir, () => pins(ctx, appDir));
  }
  try {
    return await withAppLock(appDir, () => upgrade(ctx, appDir));
  } catch (err) {
    if (err instanceof FoundryError && typeof err.params.notree === "string") ctx.out.log(`note: ${err.params.notree}`);
    throw err;
  }
}

