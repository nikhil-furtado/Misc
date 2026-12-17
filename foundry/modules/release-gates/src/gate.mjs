// The verify-all gate: runs every selected step in order, never stops at a failure, retries a failure once,
// and writes status.json (machine) and status.txt (one line per step). A step that cannot run is never a pass.
import { closeSync, existsSync, mkdirSync, openSync, readSync, renameSync, statSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { parseTestCounts } from "./counts.mjs";
import { hasExecutable, runCommand } from "./proc.mjs";
import { UsageError } from "./steps.mjs";

export const STATUS_SCHEMA = "release-gates/status@1";
export const STEP_STATUSES = ["pass", "pass-on-rerun", "fail", "unavailable", "not-run"];
const RERUN_MARKER = "\n--- rerun of the failure ---\n";
const COUNT_WINDOW = 2 * 1024 * 1024;

/** The one definition of "this result keeps the release red": a blocking step that failed or could not run. */
export function blocksRelease(result) {
  return result.blocking === true && (result.status === "fail" || result.status === "unavailable");
}

/** FAIL when any result blocks the release, PARTIAL when some step did not run, PASS otherwise. */
export function verdictOf(results) {
  if (results.some(blocksRelease)) return "FAIL";
  if (results.some((r) => r.status === "not-run")) return "PARTIAL";
  return "PASS";
}

const why = (r, timeoutSec) =>
  r.timedOut ? `timed out after ${timeoutSec} s` : r.signal ? `killed by ${r.signal}` : `exit ${r.code}`;
/** Exit 126/127 from a shell and a spawn error mean the command itself is missing or not executable. */
const cannotRun = (r) => Boolean(r.spawnError) || (!r.timedOut && (r.code === 126 || r.code === 127));

function tailText(file, from) {
  const size = statSync(file).size;
  const start = Math.max(from, size - COUNT_WINDOW);
  const buf = Buffer.alloc(Math.max(0, size - start));
  const fd = openSync(file, "r");
  try { readSync(fd, buf, 0, buf.length, start); } finally { closeSync(fd); }
  return buf.toString("utf8");
}

async function runStep(step, { root, outDir, now }) {
  const started = now();
  const log = join(outDir, `${step.id}.log`);
  writeFileSync(log, "");
  const base = { id: step.id, blocking: step.blocking, attempts: 0, exitCode: null, reason: null, log: `${step.id}.log`, counts: null };
  const finish = (fields) => ({ ...base, ...fields, durationMs: Math.max(0, now() - started) });
  const missing = step.needs.filter((n) => !hasExecutable(n));
  if (missing.length) return finish({ status: "unavailable", reason: `not installed: ${missing.join(", ")}` });
  const cwd = resolve(root, step.cwd);
  if (!existsSync(cwd) || !statSync(cwd).isDirectory()) return finish({ status: "unavailable", reason: `working directory does not exist: ${step.cwd}` });
  const first = await runCommand(step.cmd, { cwd, logFile: log, timeoutSec: step.timeoutSec });
  if (cannotRun(first)) return finish({ status: "unavailable", attempts: 1, exitCode: first.code, reason: first.spawnError ? `command could not start (${first.spawnError})` : `command not found or not executable (exit ${first.code})` });
  if (first.code === 0 && !first.timedOut) return finish({ status: "pass", attempts: 1, exitCode: 0, counts: parseTestCounts(tailText(log, 0)) });
  if (step.retry === 0) return finish({ status: "fail", attempts: 1, exitCode: first.code, reason: why(first, step.timeoutSec), counts: parseTestCounts(tailText(log, 0)) });
  writeFileSync(log, RERUN_MARKER, { flag: "a" });
  const offset = statSync(log).size;
  const second = await runCommand(step.rerun ?? step.cmd, { cwd, logFile: log, timeoutSec: step.timeoutSec });
  const counts = parseTestCounts(tailText(log, offset));
  if (second.code === 0 && !second.timedOut) return finish({ status: "pass-on-rerun", attempts: 2, exitCode: 0, reason: `first run: ${why(first, step.timeoutSec)}`, counts });
  return finish({ status: "fail", attempts: 2, exitCode: second.code, reason: cannotRun(second) ? `rerun could not start after ${why(first, step.timeoutSec)}` : why(second, step.timeoutSec), counts });
}

const notRun = (step, reason) => ({ id: step.id, blocking: step.blocking, status: "not-run", attempts: 0, exitCode: null, reason, log: null, counts: null, durationMs: 0 });

/** Build the status document from per-step results. */
export function buildStatus(results, { selection, startedAt, durationMs }) {
  const summary = Object.fromEntries(STEP_STATUSES.map((s) => [s, results.filter((r) => r.status === s).length]));
  return {
    schema: STATUS_SCHEMA,
    verdict: verdictOf(results),
    complete: summary["not-run"] === 0,
    startedAt: new Date(startedAt).toISOString(),
    durationMs,
    selection,
    summary,
    flaky: results.filter((r) => r.status === "pass-on-rerun").map((r) => r.id),
    steps: results,
  };
}

/** status.txt: one line per step, then ALL-DONE with the verdict and the counts. */
export function formatStatusText(status) {
  const label = (r) => (r.status === "fail" ? `FAIL(${r.exitCode ?? "-"})` : r.status.toUpperCase());
  const lines = status.steps.map((r) => {
    const tail = [r.blocking ? "" : "[advisory]", r.status === "pass-on-rerun" ? "flaky: passed only on the rerun" : r.reason ?? ""].filter(Boolean).join(" ");
    return `${label(r).padEnd(16)}${r.id}${tail ? `  (${tail})` : ""}`.trimEnd();
  });
  const s = status.summary;
  lines.push(`ALL-DONE verdict=${status.verdict} pass=${s.pass} flaky=${s["pass-on-rerun"]} fail=${s.fail} unavailable=${s.unavailable} not-run=${s["not-run"]}`);
  return `${lines.join("\n")}\n`;
}

/** Write status.json and status.txt into outDir (each through a temp file and a rename). */
export function writeStatus(outDir, status) {
  mkdirSync(outDir, { recursive: true });
  for (const [name, body] of [["status.json", `${JSON.stringify(status, null, 2)}\n`], ["status.txt", formatStatusText(status)]]) {
    const tmp = join(outDir, `.${name}.tmp`);
    writeFileSync(tmp, body);
    renameSync(tmp, join(outDir, name));
  }
}

/**
 * Run the selected steps sequentially. Every selected step runs whatever happened before it; steps left out by the
 * selection are reported as not-run, so a narrowed run reads PARTIAL and never PASS.
 */
export async function runGate(steps, { root, outDir, selected, selection = {}, now = Date.now, onStep = null }) {
  mkdirSync(outDir, { recursive: true });
  const startedAt = now();
  const results = [];
  for (const step of steps) {
    const result = selected.has(step.id) ? await runStep(step, { root, outDir, now }) : notRun(step, "not selected");
    results.push(result);
    if (onStep && result.status !== "not-run") onStep(result);
  }
  const status = buildStatus(results, { selection: { only: null, shard: null, lastFailed: false, ...selection }, startedAt, durationMs: Math.max(0, now() - startedAt) });
  writeStatus(outDir, status);
  return status;
}

const RANK = { fail: 4, unavailable: 3, "pass-on-rerun": 2, pass: 1, "not-run": 0 };

/**
 * Merge shard status documents into one release verdict. For each step the worst result that actually ran wins;
 * a step no shard ran becomes unavailable (a missing shard is a gate that did not run, not a pass).
 */
export function mergeStatuses(list, { now = Date.now } = {}) {
  if (!Array.isArray(list) || list.length === 0) throw new UsageError("merge needs at least one status.json");
  const order = [];
  const best = new Map();
  for (const doc of list) {
    if (!doc || doc.schema !== STATUS_SCHEMA || !Array.isArray(doc.steps)) throw new UsageError(`not a ${STATUS_SCHEMA} document`);
    for (const r of doc.steps) {
      if (!r || typeof r.id !== "string" || !(r.status in RANK)) throw new UsageError("a step record has no id or an unknown status");
      if (!best.has(r.id)) order.push(r.id);
      const prev = best.get(r.id);
      if (!prev || RANK[r.status] > RANK[prev.status]) best.set(r.id, r);
    }
  }
  const results = order.map((id) => {
    const r = best.get(id);
    return r.status === "not-run" ? { ...r, status: "unavailable", reason: "no shard ran this step" } : r;
  });
  const startedAt = Math.min(...list.map((d) => Date.parse(d.startedAt)).filter(Number.isFinite), now());
  return buildStatus(results, { selection: { only: null, shard: null, lastFailed: false, merged: list.length }, startedAt, durationMs: list.reduce((n, d) => n + (Number(d.durationMs) || 0), 0) });
}
