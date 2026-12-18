// Running a module's (or a tool's) own tests and reading the result per test: Vitest for *.test.ts(x) with its JSON
// reporter, node --test for *.test.mjs (one process per file, JUnit reporter, so every result keeps its file),
// pytest for test_*.py. Every run carries the network guard (lib/no-network.mjs in NODE_OPTIONS) and reports the
// attempts it refused. Nothing is written in the tested directory: reports, caches and coverage go to the work dir.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join, relative } from "node:path";
import { walk } from "../../cli/src/index.mjs";
import { NO_NETWORK, extraNodePaths, heavy, tail, toolBin } from "./exec.mjs";
import { lcovCoverage, mergeCoverage, summaryCoverage } from "./coverage.mjs";

const SKIP = /(?:^|\/)(?:node_modules|fixtures|__pycache__)\//;

/** Test files of a directory by runner: { ts, mjs, py } (relative paths; fixtures left out; test/pg only with pg). */
export function testFiles(dir, { pg = false } = {}) {
  const all = existsSync(join(dir, "test")) ? walk(join(dir, "test")).map((f) => `test/${f}`) : [];
  const keep = all.filter((f) => !SKIP.test(f) && (pg ? f.startsWith("test/pg/") : !f.startsWith("test/pg/")));
  const pick = (re) => keep.filter((f) => re.test(f));
  return { ts: pick(/\.test\.tsx?$/), mjs: pick(/\.test\.mjs$/), py: pick(/(?:^|\/)test_[^/]*\.py$/) };
}

const xmlText = (s) => s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, "\"").replace(/&apos;/g, "'").replace(/&amp;/g, "&");

/** Test cases of a JUnit document: [{ title, fullName, status }] (describe names joined into fullName). */
export function parseJunit(xml) {
  const out = [];
  const suites = [];
  for (const m of String(xml).matchAll(/<(\/?)(testsuite|testcase)\b([^>]*?)(\/?)>/g)) {
    const [, close, tag, attrs, selfClose] = m;
    if (tag === "testsuite") { if (close) suites.pop(); else if (!selfClose) suites.push(xmlText(/\bname="([^"]*)"/.exec(attrs)?.[1] ?? "")); continue; }
    if (close) continue;
    const title = xmlText(/\bname="([^"]*)"/.exec(attrs)?.[1] ?? "");
    const end = String(xml).indexOf("</testcase>", m.index);
    const rest = selfClose || end === -1 ? "" : String(xml).slice(m.index + m[0].length, end);
    const failed = /\bfailure="/.test(attrs) || (!selfClose && /<(?:failure|error)\b/.test(rest));
    const skipped = !selfClose && /<skipped\b/.test(rest);
    out.push({ title, fullName: [...suites.filter(Boolean), title].join(" "), status: failed ? "failed" : skipped ? "skipped" : "passed" });
  }
  return out;
}

const readLines = (path) => (existsSync(path) ? readFileSync(path, "utf8").split("\n").filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return { host: "?", via: "unreadable" }; } }) : []);

function guardEnv(work, tag, tz) {
  const report = join(work, `network-${tag}.jsonl`);
  return { report, env: { TZ: tz, NODE_OPTIONS: `--require ${NO_NETWORK}`, FOUNDRY_NO_NETWORK_REPORT: report, APP_ENV: "test" } };
}

/**
 * The Vitest to run: the first installation (FOUNDRY_VERIFY_NODE_PATH, then the root) whose node_modules also holds
 * every package of `needs` (Vitest loads its coverage provider and environments from its own location). Returns the
 * argv prefix, or null when no Vitest is installed.
 */
export function vitestFor(home, needs = [], first = []) {
  const dirs = [...first, ...extraNodePaths(), join(home, "node_modules")].filter((d) => existsSync(join(d, "vitest", "vitest.mjs")));
  const best = dirs.find((d) => needs.every((n) => existsSync(join(d, n, "package.json")))) ?? (toolBin(home, "vitest") ? join(home, "node_modules") : dirs[0]);
  return best ? [process.execPath, join(best, "vitest", "vitest.mjs")] : null;
}

/** Is there a Vitest installation that also holds every package of `needs`? */
export const vitestHas = (home, needs, first = []) => [...first, ...extraNodePaths(), join(home, "node_modules")].some((d) => existsSync(join(d, "vitest", "vitest.mjs")) && needs.every((n) => existsSync(join(d, n, "package.json"))));

/** Run Vitest over `files` (relative to root). coverage: { include: [globs] } or null. */
export function runVitest(home, { root, work, files, tag = "vitest", tz = "UTC", seed = null, coverage = null, namePattern = null, environment = "node", timeoutSec = 600, env = {}, testTimeout = 20000, needs = [], own = [] }) {
  const bin = vitestFor(home, [...(coverage ? ["@vitest/coverage-v8"] : []), ...needs], own);
  if (!bin) return { ran: false, reason: "vitest is not installed at the Foundry root (npm ci)", results: [], network: [] };
  const config = join(work, `${tag}.config.mjs`);
  const out = join(work, `${tag}.json`);
  const cov = coverage ? { enabled: true, provider: "v8", include: coverage.include, exclude: ["test/**", "**/*.test.*", "**/node_modules/**"], reporter: ["json-summary"], reportsDirectory: join(work, `${tag}-coverage`) } : { enabled: false };
  const cfg = {
    root, cacheDir: join(work, "cache"), oxc: { jsx: { runtime: "automatic" } },
    test: { include: files, exclude: ["**/node_modules/**"], environment, testTimeout, hookTimeout: testTimeout, restoreMocks: true, unstubEnvs: true, unstubGlobals: true, watch: false, coverage: cov,
      ...(seed !== null ? { sequence: { shuffle: { files: true, tests: true }, seed } } : {}) },
  };
  writeFileSync(config, `export default ${JSON.stringify(cfg, null, 2)};\n`);
  const { report, env: genv } = guardEnv(work, tag, tz);
  const args = [...bin, "run", "--config", config, "--reporter=json", `--outputFile=${out}`, ...(namePattern ? ["-t", namePattern] : [])];
  const r = heavy(home, args, { cwd: root, env: { ...genv, ...env }, timeoutSec });
  const network = readLines(report);
  if (r.timedOut) return { ran: true, timedOut: true, results: [], network, reason: `vitest timed out after ${timeoutSec}s` };
  if (!existsSync(out)) return { ran: false, reason: `vitest wrote no report (exit ${r.status}): ${tail(r.stderr || r.stdout)}`, results: [], network };
  const doc = JSON.parse(readFileSync(out, "utf8"));
  const results = [];
  for (const file of doc.testResults ?? []) {
    const rel = relative(root, file.name).split("\\").join("/");
    if ((file.assertionResults ?? []).length === 0 && file.status === "failed") results.push({ file: rel, title: "(the file failed to load or run)", fullName: "(the file failed to load or run)", status: "failed", message: tail(file.message ?? "", 2) });
    for (const a of file.assertionResults ?? []) results.push({ file: rel, title: a.title, fullName: a.fullName, status: a.status === "passed" ? "passed" : a.status === "failed" ? "failed" : "skipped", ...(a.failureMessages?.length ? { message: tail(a.failureMessages[0], 1) } : {}) });
  }
  const cfile = join(work, `${tag}-coverage`, "coverage-summary.json");
  return { ran: true, results, network, exit: r.status, coverage: coverage && existsSync(cfile) ? summaryCoverage(JSON.parse(readFileSync(cfile, "utf8")), root) : null };
}

/** Run node --test, one process per file (so each result keeps its file); coverage as lcov, merged over the files. */
export function runNodeTests(home, { root, work, files, tag = "node", tz = "UTC", coverage = false, namePattern = null, timeoutSec = 600, env = {} }) {
  const results = [];
  const covs = [];
  let network = [];
  for (const [i, file] of files.entries()) {
    const xml = join(work, `${tag}-${i}.xml`);
    const lcov = join(work, `${tag}-${i}.lcov`);
    const { report, env: genv } = guardEnv(work, `${tag}-${i}`, tz);
    const args = [process.execPath, "--test", "--test-reporter=junit", `--test-reporter-destination=${xml}`,
      ...(coverage ? ["--experimental-test-coverage", "--test-reporter=lcov", `--test-reporter-destination=${lcov}`] : []),
      ...(namePattern ? [`--test-name-pattern=${namePattern}`] : []), file];
    const r = heavy(home, args, { cwd: root, env: { ...genv, ...env }, timeoutSec });
    network = network.concat(readLines(report));
    const cases = existsSync(xml) ? parseJunit(readFileSync(xml, "utf8")) : [];
    if (r.timedOut) cases.push({ title: "(the file timed out)", fullName: "(the file timed out)", status: "failed" });
    else if (r.status !== 0 && !cases.some((c) => c.status === "failed")) cases.push({ title: "(the file failed to load or run)", fullName: "(the file failed to load or run)", status: "failed", message: tail(r.stderr) });
    for (const c of cases) results.push({ file, ...c });
    if (coverage && existsSync(lcov)) covs.push(lcovCoverage(readFileSync(lcov, "utf8"), root));
  }
  return { ran: true, results, network, coverage: coverage ? mergeCoverage(covs) : null };
}

/** Run pytest over files (JUnit XML); Python has no network guard here, which the caller reports. */
export function runPytest(home, { root, work, files, tag = "py", tz = "UTC", namePattern = null, timeoutSec = 600 }) {
  const xml = join(work, `${tag}.xml`);
  const args = ["python3", "-m", "pytest", "-q", "-p", "no:cacheprovider", `--junitxml=${xml}`, ...(namePattern ? ["-k", namePattern] : []), ...files];
  const r = heavy(home, args, { cwd: root, env: { TZ: tz, PYTHONDONTWRITEBYTECODE: "1", APP_ENV: "test" }, timeoutSec });
  if (!existsSync(xml)) return { ran: false, reason: `pytest wrote no report (exit ${r.status}): ${tail(r.stderr || r.stdout)}`, results: [], network: [] };
  return { ran: true, results: parseJunit(readFileSync(xml, "utf8")).map((c) => ({ file: "test", ...c })), network: [] };
}

/**
 * Every test of dir (its test/ tree) with every runner that has files. Returns { ran, reasons, results, network,
 * coverage, kinds } where coverage merges the runners that produced one.
 */
export function runSuite(home, { root, work, tag = "suite", tz = "UTC", seed = null, coverage = null, files = null, namePattern = null, timeoutSec = 600, environment = "node", own = [] }) {
  const f = files ?? testFiles(root);
  const parts = [];
  if (f.ts.length) parts.push(runVitest(home, { root, work, files: f.ts, tag: `${tag}-v`, tz, seed, coverage, namePattern, timeoutSec, environment, own }));
  if (f.mjs.length) parts.push(runNodeTests(home, { root, work, files: seed === null ? f.mjs : shuffled(f.mjs, seed), tag: `${tag}-n`, tz, coverage: Boolean(coverage), namePattern, timeoutSec }));
  if (f.py.length) parts.push(runPytest(home, { root, work, files: f.py, tag: `${tag}-p`, tz, namePattern, timeoutSec }));
  const covs = parts.map((p) => p.coverage).filter(Boolean);
  return {
    ran: parts.length > 0 && parts.every((p) => p.ran), reasons: parts.filter((p) => !p.ran || p.timedOut).map((p) => p.reason), results: parts.flatMap((p) => p.results),
    network: parts.flatMap((p) => p.network), coverage: covs.length ? mergeCoverage(covs) : null, kinds: Object.entries(f).filter(([, v]) => v.length).map(([k]) => k), timedOut: parts.some((p) => p.timedOut),
  };
}

/** A seeded permutation (mulberry32), so a shuffled order can be replayed from its seed. */
export function shuffled(items, seed) {
  let a = seed >>> 0;
  const next = () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const out = [...items];
  for (let i = out.length - 1; i > 0; i -= 1) { const j = Math.floor(next() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; }
  return out;
}

/** Escape text for a test-name regular expression (Vitest -t, node --test-name-pattern, pytest -k gets plain text). */
export const escapeRe = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Findings-ready list of failed tests: [{ file, title }]. */
export const failures = (results) => results.filter((r) => r.status === "failed");
