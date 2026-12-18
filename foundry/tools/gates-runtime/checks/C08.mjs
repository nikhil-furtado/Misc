// C08 Tests and coverage floor: every test of the module passes offline (network guard on) on a mirror copy; line
// coverage of the source is at least 80 percent; every branch of each file a security invariant names (its probe
// file) is taken; every export of the module's entries is named by some test; every test file asserts something.
// Without a coverage provider the coverage leg did not run: the result is partial, never a pass.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { exportsOf, finding, stripComments } from "../../gates/index.mjs";
import { appliesToCode, checkCli, codeOf, packagesBlock, withWork } from "../lib/common.mjs";
import { coverageFindings, totalLines } from "../lib/coverage.mjs";

import { mirror } from "../lib/sandbox.mjs";
import { failures, runSuite, testFiles, vitestHas } from "../lib/tests.mjs";

export const meta = { id: "C08", title: "Tests and coverage floor", fast: false, heavy: true, timeoutSec: 1200, minScanned: 1, applies: appliesToCode };

const COVER = ["src/**", "routes/**", "lib/**", "bin/**", "checks/**", "*.mjs", "*.ts", "*.tsx"];

/** Names exported by the module's entry files that no test file mentions (word match, comments ignored). */
export function untestedExports(subject, testTexts) {
  const entries = Object.values(subject.manifest?.exports ?? {}).filter((f) => /\.(?:m?[jt]sx?)$/.test(f));
  const names = new Set(entries.flatMap((f) => exportsOf(join(subject.dir, f))));
  // Types and interfaces have no runtime value to call; the rule is about values a test can exercise.
  const src = codeOf(subject).ts.filter((f) => !/(?:^|\/)test\//.test(f)).map((f) => readFileSync(join(subject.dir, f), "utf8")).join("\n");
  const typeOnly = (n) => new RegExp(`\\bexport\\s+(?:declare\\s+)?(?:interface|type)\\s+${n.replace(/\$/g, "\\$")}\\b`).test(src);
  return [...names].filter((n) => !typeOnly(n)).filter((n) => !testTexts.some((t) => new RegExp(`(?<![\\w$])${n.replace(/\$/g, "\\$")}(?![\\w$])`).test(t))).sort();
}

/** Test files that declare tests but never assert (no expect, assert, t.assert or pytest assert). */
export function assertionless(files, texts) {
  return files.filter((f, i) => /\b(?:it|test)\s*(?:\.\w+\s*)?\(|^\s*def test_/m.test(texts[i]) && !/\b(?:expect|assert)\w*\s*[.(]|\bassert\s|\bt\.assert\b|\bexpectTypeOf\b/.test(texts[i]));
}

export async function check(subject, ctx) {
  const files = testFiles(subject.dir);
  const all = [...files.ts, ...files.mjs, ...files.py];
  if (all.length === 0) return { findings: [finding("C08.no-tests", "test", 0, "the module has no test files (test/*.test.ts, *.test.mjs or test_*.py)")], scanned: 0 };
  const block = packagesBlock(ctx, subject);
  if (block) return { status: "blocked", reason: block, findings: [], scanned: 0 };
  const texts = all.map((f) => stripComments(readFileSync(join(subject.dir, f), "utf8"), f.endsWith(".py") ? "py" : "js"));
  const findings = [];
  const notes = [];
  const own = [join(subject.dir, "node_modules")];
  const coverable = files.ts.length === 0 || vitestHas(ctx.home, ["@vitest/coverage-v8"], own);
  const run = await withWork(ctx, subject, "tests", (work) => {
    const { root } = mirror(ctx.home, subject, work);
    return runSuite(ctx.home, { root, work, files, tag: "c08", coverage: coverable ? { include: COVER } : null, timeoutSec: 900, own });
  });
  if (!run.ran) return { status: "blocked", reason: run.reasons.join("; ") || "the tests did not run", findings, scanned: 0 };
  if (run.timedOut) findings.push(finding("C08.timeout", "test", 0, "the test run timed out"));
  for (const f of failures(run.results)) findings.push(finding("C08.test-failed", f.file ?? "test", 0, `failing test: ${f.fullName ?? f.title}`));
  if (run.results.filter((r) => r.status === "passed").length === 0) findings.push(finding("C08.no-passing-test", "test", 0, "no test passed (all skipped or none collected)"));
  for (const n of run.network) findings.push(finding("C08.network", "test", 0, `a test reached for the network (${n.via} to ${n.host}); tests run offline`));
  for (const f of assertionless(all, texts)) findings.push(finding("C08.no-assertion", f, 0, "a test file that declares tests but asserts nothing"));
  if (subject.type === "module") for (const n of untestedExports(subject, texts)) findings.push(finding("C08.export-untested", "src", 0, `export ${n} is referenced by no test`));
  const security = (subject.lessons ?? []).filter((l) => l.severity === "security" && l.probe?.file).map((l) => l.probe.file);
  let status;
  if (run.coverage) {
    findings.push(...coverageFindings(run.coverage, { strictFiles: security }));
    const [c, t] = totalLines(run.coverage);
    notes.push(`line coverage ${t ? ((100 * c) / t).toFixed(1) : "0"}% over ${run.coverage.files.size} file(s)`);
  } else {
    status = "partial";
    notes.push("coverage leg not run: @vitest/coverage-v8 is not installed (foundry pins install, or FOUNDRY_VERIFY_NODE_PATH)");
  }
  notes.push(`${run.results.length} test(s) in ${all.length} file(s): ${failures(run.results).length} failed`);
  return { findings, scanned: run.results.length, notes, ...(status ? { status, reason: "coverage was not measured (no coverage provider)" } : {}) };
}

await checkCli(meta, import.meta.url);
