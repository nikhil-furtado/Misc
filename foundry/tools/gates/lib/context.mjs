// Everything a check may read, loaded once per run: the plan, the modules (Foundry's own and a fixture root's),
// the rule tables of this unit, the env owner table, pins, the survey root and the optional scanners. Nothing here
// writes; a missing optional input is null, and each check says what that means for it.
import { readdirSync } from "node:fs";
import { basename, dirname, join, resolve, sep } from "node:path";
import { pathToFileURL, fileURLToPath } from "node:url";
import { fail, isDir, isFile, loadPinsAt, loadPlan, loadRegistry, nearest, readJson, readJsonIf, assertId } from "../../cli/src/index.mjs";
import { sha256 } from "../../cli/src/fsx.mjs";
import { resolveAlias } from "../../schema/src/index.mjs";

export const GATES_DIR = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const own = (file) => readJson(join(GATES_DIR, file));

/** Load the shared inputs of one verify run. surveyRoot: FOUNDRY_SURVEY_ROOT or two levels above the checkout. */
export function loadContext(home, { env = process.env } = {}) {
  const plan = isFile(join(home, "BUILD-PLAN.json")) ? loadPlan(home) : new Map();
  const registry = loadRegistry(home);
  const ctx = {
    home, plan, registry, modules: new Map(registry.modules), invalid: new Map(registry.problems.map((p) => [p.id, p])),
    rules: own("arch-rules.json"), layers: own("layers.json"), areas: own("areas.json"),
    envOwners: readJsonIf(join(home, "docs", "synthesis", "ENV-OWNERS.json"), home)?.env ?? null,
    pins: loadPinsAt(home), pinsEvidence: readJsonIf(join(home, "docs", "build", "reports", "foundry-schemas.pins-resolution.json"), home)?.evidence ?? null,
    surveyRoot: env.FOUNDRY_SURVEY_ROOT ? resolve(env.FOUNDRY_SURVEY_ROOT) : resolve(home, "..", ".."),
    scanners: undefined, candidates: undefined,
  };
  return ctx;
}

/** Modules found next to a fixture module (a directory of module directories) join the map, ahead of home's. */
function addRoot(ctx, root) {
  for (const name of readdirSync(root)) {
    const file = join(root, name, "module.json");
    if (!isFile(file)) continue;
    let manifest;
    try { manifest = readJson(file); } catch { continue; }
    if (manifest && typeof manifest === "object" && manifest.id === name) ctx.modules.set(name, { id: name, dir: join(root, name), manifest });
  }
}

function moduleSubject(ctx, dir, root) {
  const id = basename(dir);
  let manifest = null;
  let manifestError = null;
  if (!isFile(join(dir, "module.json"))) manifestError = "module.json is missing";
  else try { manifest = readJson(join(dir, "module.json")); } catch { manifestError = "module.json is not valid JSON"; }
  if (manifest !== null && (typeof manifest !== "object" || Array.isArray(manifest))) { manifest = null; manifestError = "module.json is not a JSON object"; }
  const inHome = resolve(dir) === resolve(ctx.home, "modules", id);
  // A module of this checkout keeps .verify/<id>.json; any other path (a kit fixture) gets a receipt named after its
  // path under .verify/paths/, so it can never overwrite the receipt of the real module with the same id.
  const safe = id.replace(/[^A-Za-z0-9._-]/g, "_").replace(/^\.+/, "_");
  return {
    id, type: "module", dir, root, inHome, manifest, manifestError, unit: ctx.plan.get(id) ?? null,
    layer: manifest?.layer, kind: manifest?.kind, track: manifest?.track, lessons: Array.isArray(manifest?.lessons) ? manifest.lessons : [],
    receiptDir: inHome ? join(ctx.home, ".verify") : join(ctx.home, ".verify", "paths"),
    receiptName: inHome ? `${id}.json` : `${safe}-${sha256(resolve(dir)).slice(0, 16)}.json`,
  };
}

function unitSubject(ctx, unit) {
  const dir = join(ctx.home, unit.dest);
  let lessonsDoc = null;
  let manifestError = null;
  try { lessonsDoc = readJsonIf(join(dir, "lessons.json")); } catch { manifestError = "lessons.json is not valid JSON"; }
  const lessons = Array.isArray(lessonsDoc?.lessons) ? lessonsDoc.lessons : [];
  const manifest = { id: unit.id, layer: unit.layer, kind: unit.kind, track: unit.track, requires: [], size_budget: unit.size_budget, lessons, env: [], uses_env: [] };
  return { id: unit.id, type: "unit", dir, root: null, inHome: true, manifest, manifestError, lessonsDoc, unit, layer: unit.layer, kind: unit.kind, track: unit.track, lessons, receiptDir: join(ctx.home, ".verify"), receiptName: `${unit.id}.json` };
}

/** A module id, a plan unit id (tooling, tests), an alias, or a path to a module directory (kit fixtures). */
export function resolveTargets(ctx, target, cwd = process.cwd()) {
  if (target.includes("/") || target.startsWith(".")) {
    const dir = resolve(cwd, target);
    if (!isFile(join(dir, "module.json"))) fail("FND-E010", { name: target, nearest: "a directory holding module.json" });
    const root = dirname(dir);
    addRoot(ctx, root);
    return [moduleSubject(ctx, dir, root)];
  }
  assertId(target);
  if (isFile(join(ctx.home, "modules", target, "module.json"))) return [moduleSubject(ctx, join(ctx.home, "modules", target), join(ctx.home, "modules"))];
  const unit = ctx.plan.get(target);
  if (unit && !unit.dest.startsWith("modules/") && isDir(join(ctx.home, unit.dest))) return [unitSubject(ctx, unit)];
  const alias = resolveAlias(target);
  const ids = (alias?.ids ?? []).filter((id) => isFile(join(ctx.home, "modules", id, "module.json")));
  if (ids.length > 0) return ids.flatMap((id) => resolveTargets(ctx, id, cwd));
  const pool = [...ctx.modules.keys(), ...[...ctx.plan.values()].filter((u) => isDir(join(ctx.home, u.dest))).map((u) => u.id)];
  return fail("FND-E010", { name: target, nearest: nearest(target, pool).join(", ") || "(nothing close)" });
}

/**
 * Every directory under modules/ (with a manifest or not, whatever its name: C01 fails a broken one, it is never left
 * out) and every plan unit outside modules/ whose dest directory exists (with lessons.json or not), for --all and
 * --changed.
 */
export function allSubjects(ctx) {
  const dir = join(ctx.home, "modules");
  const names = isDir(dir) ? readdirSync(dir).filter((n) => isDir(join(dir, n))).sort() : [];
  const units = [...ctx.plan.values()].filter((u) => !u.dest.startsWith("modules/") && isDir(join(ctx.home, u.dest))).sort((a, b) => (a.id < b.id ? -1 : 1));
  return [...names.map((n) => moduleSubject(ctx, join(dir, n), dir)), ...units.map((u) => unitSubject(ctx, u))];
}

/** The ids of allSubjects (kept for callers that list targets by name). */
export const allTargets = (ctx) => allSubjects(ctx).map((s) => s.id);

const splitRef = (ref) => { const at = String(ref).lastIndexOf("@"); return at === -1 ? { id: String(ref), api: null } : { id: ref.slice(0, at), api: Number(ref.slice(at + 1)) }; };
export { splitRef };

/** The requires closure of a module (itself first, then dependencies breadth-first); unknown ids are left out. */
export function moduleClosure(ctx, id) {
  const seen = [];
  const queue = [id];
  while (queue.length > 0) {
    const next = queue.shift();
    if (seen.includes(next)) continue;
    seen.push(next);
    const entry = ctx.modules.get(next);
    for (const ref of entry?.manifest?.requires ?? []) if (ctx.modules.has(splitRef(ref).id)) queue.push(splitRef(ref).id);
  }
  return seen;
}

/** The transitive depends_on of a plan unit (without the unit itself). */
export function planClosure(ctx, id) {
  const out = new Set();
  const visit = (u) => { for (const d of ctx.plan.get(u)?.depends_on ?? []) if (!out.has(d)) { out.add(d); visit(d); } };
  visit(id);
  return out;
}

/** The plan unit owning a path of the checkout: the longest dest that contains it, or an also_writes entry. */
export function unitOwning(ctx, relPath) {
  let best = null;
  for (const u of ctx.plan.values()) {
    const hits = [u.dest, ...(u.also_writes ?? [])].filter((d) => relPath === d || relPath.startsWith(`${d.replace(/\/$/, "")}/`));
    for (const d of hits) if (!best || d.length > best.len) best = { id: u.id, len: d.length };
  }
  return best?.id ?? null;
}

/** guard-scanners, loaded from this checkout at run time (it is not in this unit's plan closure); null when absent. */
export async function scannersOf(ctx) {
  if (ctx.scanners === undefined) {
    const entry = join(ctx.home, "tools", "scanners", "index.mjs");
    ctx.scanners = isFile(entry) ? await import(pathToFileURL(entry).href) : null;
  }
  return ctx.scanners;
}

/** Candidate ids of the cluster files (clusters/*.json of the synthesis); null when the synthesis is absent. */
export function candidateIds(ctx) {
  if (ctx.candidates === undefined) {
    const dir = join(ctx.home, "docs", "synthesis", "clusters");
    ctx.candidates = isDir(dir) ? new Set(readdirSync(dir).filter((f) => f.endsWith(".json")).flatMap((f) => (readJson(join(dir, f)).candidates ?? []).map((c) => c.id))) : null;
  }
  return ctx.candidates;
}

/** Survey repository names: every repo a plan unit cites. */
export const surveyRepos = (ctx) => new Set([...ctx.plan.values()].flatMap((u) => (u.sources ?? []).map((s) => s.repo)));

/** A path relative to home with forward slashes (or the absolute path when outside it). */
export const homeRel = (ctx, abs) => { const r = resolve(abs); const h = resolve(ctx.home) + sep; return r.startsWith(h) ? r.slice(h.length).split(sep).join("/") : r; };
