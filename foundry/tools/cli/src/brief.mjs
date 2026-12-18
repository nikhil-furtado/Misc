// `foundry brief <unit>`: everything a builder reads before writing code, from BUILD-PLAN.json and the synthesis
// files: record, dependencies, deliverables, acceptance, the verify command, notes, sources with sizes, absorbed
// candidates, ledger lessons and env ownership. Reading only; the same shape as tools/unit_brief.py.
import { readdirSync, readFileSync, realpathSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { EXIT } from "./errors.mjs";
import { isDir, isFile, readJsonIf } from "./fsx.mjs";
import { loadPlan, unitOrFail, verifiedUnits } from "./units.mjs";

export const spec = {
  name: "brief", usage: "brief <unit>", summary: "Print a unit's record, deliverables, acceptance, verify command, sources and lessons.",
  positionals: { min: 1, max: 1, names: ["unit"] },
  flags: {},
};

const GATES = ["bin/foundry.mjs", "tools/gates", "tools/gates-runtime", "tools/scanners", "tools/toolchain", "tools/pg-sandbox", "tools/schema"];
const lineCount = (path) => { const b = readFileSync(path); let n = 0; for (const c of b) if (c === 10) n += 1; return n; };

/** Size label for a cited source path: "N lines", "dir, F files, L lines", "glob", "MISSING" or "outside". */
export function sizeOf(root, repo, rel) {
  const base = resolve(root, repo.toLowerCase());
  const clean = rel.split("(")[0].trim();
  if (/[*?[]/.test(clean)) return "glob";
  const path = resolve(base, clean);
  if (path !== base && !path.startsWith(`${base}/`)) return "outside the repository";
  try {
    const real = realpathSync(path);
    const realBase = realpathSync(base);
    if (real !== realBase && !real.startsWith(`${realBase}/`)) return "outside the repository";
    if (isFile(path)) return `${lineCount(path)} lines`;
    if (!isDir(path)) return "MISSING";
  } catch (err) { return err?.code === "ENOENT" ? "MISSING" : "unreadable"; }
  let files = 0;
  let lines = 0;
  const visit = (dir) => {
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      if (files > 3000) return;
      if (e.isDirectory() && ![".git", "node_modules", ".next", "dist"].includes(e.name)) visit(join(dir, e.name));
      else if (e.isFile()) { files += 1; try { lines += lineCount(join(dir, e.name)); } catch { /* unreadable file: skipped */ } }
    }
  };
  visit(path);
  return `dir, ${files} files, ${lines} lines`;
}

function candidates(home) {
  const found = new Map();
  const dir = join(home, "docs", "synthesis", "clusters");
  if (!isDir(dir)) return found;
  for (const file of readdirSync(dir).filter((f) => f.endsWith(".json")).sort()) {
    const doc = readJsonIf(join(dir, file), home);
    for (const c of doc?.candidates ?? []) found.set(c.id, c);
  }
  return found;
}

export function briefData(home, unit, units, surveyRoot) {
  const done = verifiedUnits(home);
  const syn = (name) => readJsonIf(join(home, "docs", "synthesis", name), home);
  const cands = candidates(home);
  const ledger = syn("LESSONS-LEDGER.json")?.lessons ?? [];
  const envs = syn("ENV-OWNERS.json")?.env ?? {};
  const present = GATES.map((g) => ({ path: g, present: isFile(join(home, g)) || isDir(join(home, g)) }));
  const tests = [...new Set((unit.acceptance ?? []).flatMap((a) => a.match(/node --test [^\s`'")]+/g) ?? []))];
  return {
    unit, verified: done.has(unit.id),
    dependencies: (unit.depends_on ?? []).map((d) => ({ id: d, dest: units.get(d)?.dest ?? "?", verified: done.has(d) })),
    sources: (unit.sources ?? []).map((s) => ({ ...s, paths: (s.paths ?? []).map((p) => ({ path: p, size: sizeOf(surveyRoot, s.repo, p) })) })),
    candidates: (unit.absorbs ?? []).map((id) => cands.get(id) ?? { id, missing: true }),
    lessons: ledger.filter((l) => l.target === unit.id),
    env: { owned: Object.keys(envs).filter((k) => envs[k].owners?.includes(unit.id)).sort(), used: Object.keys(envs).filter((k) => envs[k].users?.includes(unit.id)).sort() },
    verify: { command: `node bin/foundry.mjs verify ${unit.id} --strict`, heavy: "run it through tools/toolchain/run-heavy when that exists", tests, gates: present },
  };
}

export function briefLines(d, surveyRoot) {
  const u = d.unit;
  const L = [`# Brief: ${u.id}`, "", u.title, "", "| field | value |", "|---|---|"];
  for (const k of ["layer", "kind", "track", "tier", "wave", "cut", "priority", "effort", "weight", "dest"]) L.push(`| ${k} | ${u[k]} |`);
  L.push(`| size_budget | ${JSON.stringify(u.size_budget)} |`, `| also_writes | ${JSON.stringify(u.also_writes ?? [])} |`, `| verified | ${d.verified} |`, "", `Summary: ${u.summary}`, "");
  L.push("## Dependencies (must be verified first; import only through their exports)", "", ...(d.dependencies.length > 0 ? d.dependencies.map((x) => `- \`${x.id}\` -> \`${x.dest}\` ${x.verified ? "verified" : "NOT VERIFIED"}`) : ["- none"]));
  L.push("", "## Deliverables", "", ...(u.deliverables ?? []).map((x) => `- ${x}`));
  L.push("", "## Acceptance (every item must be demonstrably true; run the commands)", "", ...(u.acceptance ?? []).map((x) => `- ${x}`));
  L.push("", "## Verify", "", `- ${d.verify.command}  (${d.verify.heavy})`, ...d.verify.tests.map((t) => `- unit tests: ${t}`));
  L.push(`- gates present: ${d.verify.gates.filter((g) => g.present).map((g) => g.path).join(", ") || "none"}; absent: ${d.verify.gates.filter((g) => !g.present).map((g) => g.path).join(", ") || "none"}`);
  L.push("", "## Notes", "", ...(u.notes ?? []).map((x) => `- ${x}`));
  L.push("", "## Sources (read-only repositories; read at the seam, not whole)", "");
  for (const s of d.sources) L.push(`- **${s.repo}** (${s.role ?? "?"}): ${s.take ?? ""}`, ...s.paths.map((p) => `  - \`${surveyRoot}/${s.repo.toLowerCase()}/${p.path}\`  [${p.size}]`));
  L.push("", `## Absorbed candidates (${d.candidates.length})`, "");
  for (const c of d.candidates) {
    if (c.missing) { L.push(`### ${c.id}`, "(not found in the cluster files)", ""); continue; }
    L.push(`### ${c.id}: ${c.name}  [${c.priority}/${c.effort}]`, "", c.summary ?? "", "");
    for (const key of ["best_of_breed_reason", "interface", "generalization", "verification", "risks", "lessons"]) {
      const v = c[key];
      if (!v || (Array.isArray(v) && v.length === 0)) continue;
      L.push(`**${key}**:`, ...(Array.isArray(v) ? v.map((x) => `- ${typeof x === "string" ? x : JSON.stringify(x)}`) : [typeof v === "string" ? v : JSON.stringify(v)]), "");
    }
  }
  L.push(`## Ledger lessons mapped to this unit (${d.lessons.length})`, "", "Each becomes a test citing its invariant id (defect), a mutation probe (security) or a mapped place (design).", "");
  L.push(...d.lessons.map((l) => `- ${l.id} [${l.class_hint}] (${l.candidate}): ${l.text}`));
  L.push("", "## Environment variables", "", `Owned by this unit: ${d.env.owned.join(", ") || "none"}`, `Used (declare uses_env, do not own): ${d.env.used.join(", ") || "none"}`);
  return L;
}

export function run(ctx) {
  const { out, home } = ctx;
  const units = loadPlan(home);
  const unit = unitOrFail(units, ctx.positionals[0]);
  const surveyRoot = ctx.env.FOUNDRY_SURVEY_ROOT ? resolve(ctx.env.FOUNDRY_SURVEY_ROOT) : dirname(dirname(home));
  const data = briefData(home, unit, units, surveyRoot);
  out.respond({ ...data, survey_root: relative(home, surveyRoot) === "" ? "." : surveyRoot }, briefLines(data, surveyRoot));
  return EXIT.ok;
}
