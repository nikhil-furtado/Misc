// Copy-set scanner: scans exactly what `add` would copy into an app (everything except the root PROVENANCE.md and
// the manifest's own exclusions), so provenance may name repositories and nothing else may. Adds the hygiene rules
// of C13: a to-do marker with no issue id, console output in library code, committed build output.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { COPY_SET_SKIP, compileRules, coversWholeTree, globTest, loadPatterns, makeFinding, runScanners, scanLines, summarize, walk } from "./lib.mjs";
import { secretsScanner } from "./secrets.mjs";
import { piiScanner } from "./pii.mjs";
import { brandScanner } from "./brand.mjs";
import { failopenScanner } from "./failopen.mjs";
import { contentScanner } from "./content-guard.mjs";
import { resolveDenylist } from "./build-denylist.mjs";

const P = loadPatterns("copyset");
export const RULE_DEFS = P.rules;
const DEF = Object.fromEntries(P.rules.map((r) => [r.id, r]));
const LINE_RULES = compileRules(P.rules);
const BUILD_ANYWHERE = new Set(P.buildDirsAnywhere);
const BUILD_TOP = new Set(P.buildDirsTop);
const DEPENDENCY = new Set(P.dependencyDirs);

/** The files `add` copies: everything but .git, the root PROVENANCE.md (unless the manifest forgot to exclude it) and manifest exclusions. */
export function copySet(dir) {
  const root = resolve(dir);
  const { files, skipped } = walk(root, { skip: COPY_SET_SKIP });
  const problems = [];
  let manifest = null;
  const manifestFile = files.find((f) => f.rel === "module.json");
  if (manifestFile) {
    try { manifest = JSON.parse(readFileSync(manifestFile.abs, "utf8")); } catch { problems.push(makeFinding(DEF["copyset.manifest-invalid"], "module.json", 1)); }
  }
  const raw = manifest?.files?.exclude;
  const exclude = Array.isArray(raw) ? raw.filter((g) => typeof g === "string") : [];
  if (manifest && (!Array.isArray(raw) || raw.some((g) => typeof g !== "string") || exclude.some((g) => g !== "PROVENANCE.md" && coversWholeTree(g)))) problems.push(makeFinding(DEF["copyset.manifest-invalid"], "module.json", 1));
  const provenanceKept = Boolean(manifest) && !exclude.includes("PROVENANCE.md");
  if (provenanceKept) problems.push(makeFinding(DEF["copyset.provenance-not-excluded"], "module.json", 1));
  const kept = files.filter((f) => !(f.rel === "PROVENANCE.md" && !provenanceKept) && !exclude.some((g) => g !== "PROVENANCE.md" && !coversWholeTree(g) && globTest(g, f.rel)));
  return { root, files: kept, skipped, problems, manifest, moduleId: manifest?.id, layer: manifest?.layer, kind: manifest?.kind };
}

export const hygieneScanner = {
  id: "hygiene",
  prepare: () => ({ seen: new Set() }),
  scan(file, state, opts) {
    const out = [];
    const segments = file.info.rel.split("/").slice(0, -1);
    const dep = segments.findIndex((s) => DEPENDENCY.has(s));
    const top = segments.findIndex((s, i) => BUILD_ANYWHERE.has(s) || (i === 0 && BUILD_TOP.has(s)));
    const dir = (at) => segments.slice(0, at + 1).join("/");
    const [id, key] = dep >= 0 ? ["copyset.dependency-dir", dir(dep)] : top >= 0 ? ["hygiene.build-output", dir(top)] : file.info.ext === ".tsbuildinfo" ? ["hygiene.build-output", file.info.rel] : [];
    if (key && !state.seen.has(key)) { state.seen.add(key); out.push(makeFinding(DEF[id], file.info.rel, 1)); }
    if (file.text === null) return out;
    const toolLike = opts.kind === "tool" || ["tooling", "process"].includes(opts.layer);
    const rules = LINE_RULES.filter((r) => !(r.id === "hygiene.console-output" && toolLike));
    return [...out, ...scanLines(file.text, file.info, rules)];
  },
};

/**
 * Scan a module or template directory as its copy set. Every scanner runs; findings carry rule, file and line only.
 * A denylist is required: opts.denylist, else the generated file, else one built in memory from the survey index;
 * with none, brand.denylist-missing is an error. Pass denylist: false only where no survey exists (an app).
 */
export function scanCopySet(dir, opts = {}) {
  const set = copySet(dir);
  const scanners = [secretsScanner, piiScanner, brandScanner, failopenScanner, hygieneScanner];
  const content = { rules: opts.rules ?? [], packs: opts.packs ?? [] };
  if (content.rules.length || content.packs.length) scanners.push(contentScanner(content));
  const { findings, stats } = runScanners(scanners, {
    requireDenylist: true, ...opts, denylist: resolveDenylist(opts.denylist), root: set.root, files: set.files, skipped: set.skipped, extra: set.problems,
    copySet: true, symlinkSeverity: "error", layer: opts.layer ?? set.layer, kind: opts.kind ?? set.kind, moduleId: opts.moduleId ?? set.moduleId,
  });
  const summary = summarize(findings, stats);
  return { ok: summary.errors === 0, findings, summary };
}
