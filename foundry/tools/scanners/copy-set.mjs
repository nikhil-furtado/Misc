// Copy-set scanner: scans exactly what `add` copies into an app (the rule of tools/cli/src/fsx.mjs copySet: every file
// but .git, node_modules and .verify, PROVENANCE.md, PINS-REQUEST.json and the manifest's exclusions, each matched as an
// exact path or a basename), so provenance may name repositories and nothing else may. Adds the hygiene rules of C13:
// a to-do marker with no issue id, console output in library code, committed build output.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { COPY_SET_SKIP, compileRules, loadPatterns, makeFinding, runScanners, scanLines, summarize, walk } from "./lib.mjs";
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

/** Files add never copies, by exact path or basename (fsx.mjs copySet adds the manifest's files.exclude to these). */
export const ALWAYS_EXCLUDED = Object.freeze(["PROVENANCE.md", "PINS-REQUEST.json"]);
/**
 * add matches an exclusion only as an exact relative path or a basename, never as a glob, so an entry with a glob
 * character (or one that is not a canonical relative path) would hide nothing from add while a glob reading of it would
 * hide files from this scan. Such an entry is copyset.manifest-invalid and excludes nothing here either.
 */
const unsafeExclude = (g) => typeof g !== "string" || g === "" || /[*?[\]{}!\\]/.test(g) || /^\/|\/$|\/\/|(?:^|\/)\.{1,2}(?:\/|$)/.test(g);

/** The files `add` copies, exactly: the rule of tools/cli/src/fsx.mjs copySet, mirrored (test/copyset.test.mjs keeps the two equal). */
export function copySet(dir) {
  const root = resolve(dir);
  const { files, skipped, skippedDirs } = walk(root, { skip: COPY_SET_SKIP });
  const problems = [];
  let manifest = null;
  const manifestFile = files.find((f) => f.rel === "module.json");
  if (manifestFile) {
    try { manifest = JSON.parse(readFileSync(manifestFile.abs, "utf8")); } catch { problems.push(makeFinding(DEF["copyset.manifest-invalid"], "module.json", 1)); }
  }
  const raw = manifest?.files?.exclude;
  const exclude = Array.isArray(raw) ? raw.filter((g) => !unsafeExclude(g)) : [];
  if (manifest && (!Array.isArray(raw) || raw.some(unsafeExclude))) problems.push(makeFinding(DEF["copyset.manifest-invalid"], "module.json", 1));
  if (manifest && !exclude.includes("PROVENANCE.md")) problems.push(makeFinding(DEF["copyset.provenance-not-excluded"], "module.json", 1));
  const out = new Set([...ALWAYS_EXCLUDED, ...exclude]);
  const base = (rel) => rel.slice(rel.lastIndexOf("/") + 1);
  const kept = files.filter((f) => !out.has(f.rel) && !out.has(base(f.rel)) && !COPY_SET_SKIP.has(base(f.rel)));
  // add drops an installed dependency directory, so its files are not part of the set; its presence is still a finding.
  for (const d of skippedDirs) if (base(d) === "node_modules") problems.push(makeFinding(DEF["copyset.dependency-dir"], d, 1));
  return { root, files: kept, skipped, skippedDirs, problems, manifest, moduleId: manifest?.id, layer: manifest?.layer, kind: manifest?.kind };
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
 * A denylist is always required: opts.denylist, else one built in memory from the survey index (merged with the
 * generated file when present), else the generated file; with none, or with one that holds no terms,
 * brand.denylist-missing is an error whatever opts.requireDenylist says. denylist: false (an app with no survey) is the one opt-out.
 */
export function scanCopySet(dir, opts = {}) {
  const set = copySet(dir);
  const scanners = [secretsScanner, piiScanner, brandScanner, failopenScanner, hygieneScanner];
  const content = { rules: opts.rules ?? [], packs: opts.packs ?? [] };
  if (content.rules.length || content.packs.length) scanners.push(contentScanner(content));
  const { findings, stats } = runScanners(scanners, {
    ...opts, requireDenylist: true, denylist: resolveDenylist(opts.denylist), root: set.root, files: set.files, skipped: set.skipped, skippedDirs: set.skippedDirs, extra: set.problems,
    copySet: true, symlinkSeverity: "error", layer: opts.layer ?? set.layer, kind: opts.kind ?? set.kind, moduleId: opts.moduleId ?? set.moduleId,
  });
  const summary = summarize(findings, stats);
  return { ok: summary.errors === 0, findings, summary };
}
