// Mutation probes (anti-vacuity): copy the module into a mirror, apply one lesson's probe {file, find, replace}, run
// ONLY the cited test and require it to fail. The same test must pass on the unmodified copy first (a test that
// always fails proves nothing either). The module directory itself is never written: its checksum is taken before
// and after, and a difference is reported.
import { readFileSync, writeFileSync } from "node:fs";
import { isAbsolute, join, normalize } from "node:path";
import { treeChecksum } from "./exec.mjs";
import { mirror } from "./sandbox.mjs";
import { escapeRe, runNodeTests, runPytest, runVitest } from "./tests.mjs";

/** "test/x.test.ts::[INV-a-1] title" -> { file, title }; null when the field has no "::". */
export function citedTest(lesson) {
  const text = String(lesson?.test ?? "");
  const at = text.indexOf("::");
  return at <= 0 ? null : { file: text.slice(0, at).trim(), title: text.slice(at + 2).trim() };
}

/** Is rel a plain path inside the module (no absolute path, no ..)? */
export const insideModule = (rel) => typeof rel === "string" && rel !== "" && !isAbsolute(rel) && !normalize(rel).split(/[\\/]/).includes("..");

/** Run one test file of root, optionally filtered to one title; returns the per-test results. */
export function runOne(home, { root, work, file, title = null, tag, timeoutSec }) {
  const pattern = title === null ? null : `${escapeRe(title)}$`;
  if (/\.test\.tsx?$/.test(file)) return runVitest(home, { root, work, files: [file], tag, namePattern: pattern, timeoutSec, environment: "node" });
  if (/\.test\.mjs$/.test(file)) return runNodeTests(home, { root, work, files: [file], tag, namePattern: title === null ? null : `^${escapeRe(title)}$`, timeoutSec });
  if (/\.py$/.test(file)) return runPytest(home, { root, work, files: [file], tag, namePattern: null, timeoutSec });
  return { ran: false, reason: `no runner for ${file}`, results: [], network: [] };
}

const matches = (r, title) => r.title === title || r.fullName === title || String(r.fullName).endsWith(` ${title}`);

/**
 * Apply every probe of `lessons` to a mirror of subject.dir. Returns { outcomes: [{ id, outcome, detail, file }],
 * touched } where outcome is killed (good), survived (the test is vacuous), stale (find text missing or not unique),
 * escapes (probe file outside the module), not-found (cited test absent), baseline-failed or error (no run).
 */
export function runProbes(home, subject, lessons, work, { timeoutSec = 300 } = {}) {
  const before = treeChecksum(subject.dir);
  const { root } = mirror(home, subject, work);
  const baselines = new Map();
  const outcomes = [];
  for (const [i, lesson] of lessons.entries()) {
    const cite = citedTest(lesson);
    const out = (outcome, detail) => outcomes.push({ id: lesson.id, outcome, detail, file: lesson.probe?.file ?? "." });
    if (!cite) { out("not-found", "the lesson's test field names no file::title"); continue; }
    if (!insideModule(lesson.probe.file) || !insideModule(cite.file)) { out("escapes", "the probe or its test names a path outside the module"); continue; }
    let original;
    try { original = readFileSync(join(root, lesson.probe.file), "utf8"); } catch { out("stale", `probe file ${lesson.probe.file} does not exist`); continue; }
    const count = original.split(lesson.probe.find).length - 1;
    if (count !== 1) { out("stale", `the probe's find text occurs ${count} times in ${lesson.probe.file} (exactly once required)`); continue; }
    if (!baselines.has(cite.file)) baselines.set(cite.file, runOne(home, { root, work, file: cite.file, tag: `base-${baselines.size}`, timeoutSec }));
    const base = baselines.get(cite.file);
    const seen = base.results.filter((r) => matches(r, cite.title));
    if (!base.ran) { out("error", base.reason ?? "the baseline run did not run"); continue; }
    if (seen.length === 0) { out("not-found", `no test titled as cited in ${cite.file}`); continue; }
    if (seen.some((r) => r.status !== "passed")) { out("baseline-failed", `the cited test does not pass on the unmodified module, so its failure under the probe proves nothing`); continue; }
    try {
      writeFileSync(join(root, lesson.probe.file), original.replace(lesson.probe.find, lesson.probe.replace));
      const mutant = runOne(home, { root, work, file: cite.file, title: cite.title, tag: `probe-${i}`, timeoutSec });
      if (!mutant.ran && !mutant.timedOut) out("error", mutant.reason ?? "the probe run did not run");
      else if (mutant.timedOut || mutant.results.some((r) => r.status === "failed")) out("killed", "the cited test fails under the probe");
      else out("survived", "the cited test still passes with the guard removed: it cannot fail (vacuous)");
    } finally {
      writeFileSync(join(root, lesson.probe.file), original);
    }
  }
  return { outcomes, touched: treeChecksum(subject.dir) !== before };
}
