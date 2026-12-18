// Coverage as the checks read it: per source file, [covered, total] lines and branches, from Vitest's v8 json-summary
// or from node --test lcov (several runs merged line by line). Paths are relative to the tested root; test files and
// anything outside the root are left out. The floors: 80 percent of lines over the whole module, and every branch of
// each file a security invariant names (its probe file).
import { relative, resolve, sep } from "node:path";
import { finding } from "../../gates/index.mjs";

export const LINE_FLOOR = 80;
const TESTISH = /(?:^|\/)(?:test|tests|fixtures|node_modules)\/|\.test\./;
const inRoot = (root, file) => { const rel = relative(resolve(root), resolve(root, file)).split(sep).join("/"); return rel.startsWith("..") || TESTISH.test(rel) ? null : rel; };

/** Vitest json-summary -> { files: Map(rel -> { lines: [covered, total], branches: [covered, total] }) }. */
export function summaryCoverage(doc, root) {
  const files = new Map();
  for (const [file, v] of Object.entries(doc ?? {})) {
    if (file === "total") continue;
    const rel = inRoot(root, file);
    if (rel) files.set(rel, { lines: [v.lines?.covered ?? 0, v.lines?.total ?? 0], branches: [v.branches?.covered ?? 0, v.branches?.total ?? 0] });
  }
  return { files };
}

/** An lcov document -> raw maps { raw: Map(rel -> { lines: Map(line -> hits), branches: Map(key -> taken) }) }. */
export function lcovCoverage(text, root) {
  const raw = new Map();
  let cur = null;
  for (const line of String(text).split("\n")) {
    if (line.startsWith("SF:")) { const rel = inRoot(root, line.slice(3)); cur = rel ? (raw.get(rel) ?? { lines: new Map(), branches: new Map() }) : null; if (rel) raw.set(rel, cur); }
    else if (!cur) continue;
    else if (line.startsWith("DA:")) { const [n, hits] = line.slice(3).split(","); cur.lines.set(n, Math.max(cur.lines.get(n) ?? 0, Number(hits) || 0)); }
    else if (line.startsWith("BRDA:")) { const p = line.slice(5).split(","); const key = p.slice(0, 3).join(","); const taken = p[3] === "-" ? 0 : Number(p[3]) || 0; cur.branches.set(key, Math.max(cur.branches.get(key) ?? 0, taken)); }
    else if (line === "end_of_record") cur = null;
  }
  return { raw };
}

const counts = (m) => [[...m.values()].filter((v) => v > 0).length, m.size];

/** Merge coverage results (raw lcov maps line by line, summaries by the better count) into the summary form. */
export function mergeCoverage(list) {
  const raw = new Map();
  const files = new Map();
  for (const c of list.filter(Boolean)) {
    for (const [rel, v] of c.raw ?? []) {
      const into = raw.get(rel) ?? { lines: new Map(), branches: new Map() };
      for (const [k, n] of v.lines) into.lines.set(k, Math.max(into.lines.get(k) ?? 0, n));
      for (const [k, n] of v.branches) into.branches.set(k, Math.max(into.branches.get(k) ?? 0, n));
      raw.set(rel, into);
    }
    for (const [rel, v] of c.files ?? []) {
      const prior = files.get(rel);
      files.set(rel, prior && prior.lines[0] >= v.lines[0] ? prior : v);
    }
  }
  for (const [rel, v] of raw) if (!files.has(rel)) files.set(rel, { lines: counts(v.lines), branches: counts(v.branches) });
  return { files };
}

/** Total [covered, total] lines over every file. */
export const totalLines = (cov) => [...cov.files.values()].reduce((a, v) => [a[0] + v.lines[0], a[1] + v.lines[1]], [0, 0]);
const pct = ([c, t]) => (t === 0 ? 100 : (100 * c) / t);

/**
 * Findings of the coverage floors: total lines under LINE_FLOOR percent (C08.coverage-lines); a file named by a
 * security invariant with a branch not taken, or with no coverage at all (C08.coverage-security-branches).
 */
export function coverageFindings(cov, { strictFiles = [], floor = LINE_FLOOR } = {}) {
  const out = [];
  const total = totalLines(cov);
  if (total[1] === 0) out.push(finding("C08.coverage-empty", ".", 0, "coverage measured no source line: the tests do not load the module's code"));
  else if (pct(total) < floor) out.push(finding("C08.coverage-lines", ".", 0, `line coverage ${pct(total).toFixed(1)}% is under the ${floor}% floor`));
  for (const rel of [...new Set(strictFiles)].sort()) {
    const v = cov.files.get(rel);
    if (!v) out.push(finding("C08.coverage-security-branches", rel, 0, "a file named by a security invariant has no coverage data: no test loads it"));
    else if (v.branches[0] < v.branches[1]) out.push(finding("C08.coverage-security-branches", rel, 0, `branch coverage ${v.branches[0]}/${v.branches[1]} on a file named by a security invariant (100% required)`));
  }
  return out;
}
