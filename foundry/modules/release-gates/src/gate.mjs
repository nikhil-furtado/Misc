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

const reportedFailures = (r) => (r.counts && r.counts.failed > 0 ? r.counts.failed : 0);
/**
 * An attempt fails when it timed out, was killed, exited non-zero, or exited 0 while its runner's own summary
 * reported failures (a `suite | tee out.txt` without pipefail, a wrapper that swallows the code).
 */
const attemptFailed = (r) => r.timedOut || r.code !== 0 || reportedFailures(r) > 0;
const why = (r, timeoutSec) =>
  r.timedOut ? `timed out after ${timeoutSec} s`
    : r.signal ? `killed by ${r.signal}`
      : r.code === 0 && reportedFailures(r) > 0 ? `exit 0 but the runner reported ${reportedFailures(r)} failure(s)`
        : `exit ${r.code}`;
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

/** Run one attempt, appending to the step log; its counts come from this attempt's part of the log only. */
async function attempt(cmd, { cwd, log, timeoutSec }) {
  const from = statSync(log).size;
  const r = await runCommand(cmd, { cwd, logFile: log, timeoutSec });
  return { ...r, counts: parseTestCounts(tailText(log, from)) };
}

async function runStep(step, { root, outDir, now }) {
  const started = now();
  const log = join(outDir, `${step.id}.log`);
  writeFileSync(log, "");
  const base = { id: step.id, blocking: step.blocking, attempts: 0, exitCode: null, reason: null, log: `${step.id}.log`, counts: null, firstCounts: null, rerunCounts: null, rerunCommand: false };
  const finish = (fields) => ({ ...base, ...fields, durationMs: Math.max(0, now() - started) });
  const missing = step.needs.filter((n) => !hasExecutable(n));
  if (missing.length) return finish({ status: "unavailable", reason: `not installed: ${missing.join(", ")}` });
  const cwd = resolve(root, step.cwd);
  if (!existsSync(cwd) || !statSync(cwd).isDirectory()) return finish({ status: "unavailable", reason: `working directory does not exist: ${step.cwd}` });
  const ctx = { cwd, log, timeoutSec: step.timeoutSec };
  const first = await attempt(step.cmd, ctx);
  if (cannotRun(first)) return finish({ status: "unavailable", attempts: 1, exitCode: first.code, reason: first.spawnError ? `command could not start (${first.spawnError})` : `command not found or not executable (exit ${first.code})` });
  const once = { attempts: 1, exitCode: first.code, counts: first.counts, firstCounts: first.counts };
  if (!attemptFailed(first)) return finish({ status: "pass", ...once });
  if (step.retry === 0) return finish({ status: "fail", ...once, reason: why(first, step.timeoutSec) });
  writeFileSync(log, RERUN_MARKER, { flag: "a" });
  const second = await attempt(step.rerun ?? step.cmd, ctx);
  const twice = { attempts: 2, exitCode: second.code, counts: second.counts, firstCounts: first.counts, rerunCounts: second.counts, rerunCommand: step.rerun !== null };
  if (!cannotRun(second) && !attemptFailed(second)) return finish({ status: "pass-on-rerun", ...twice, reason: `first run: ${why(first, step.timeoutSec)}` });
  return finish({ status: "fail", ...twice, reason: cannotRun(second) ? `rerun could not start after ${why(first, step.timeoutSec)}` : why(second, step.timeoutSec) });
}

const notRun = (step, reason) => ({ id: step.id, blocking: step.blocking, status: "not-run", attempts: 0, exitCode: null, reason, log: null, counts: null, firstCounts: null, rerunCounts: null, rerunCommand: false, durationMs: 0 });

/** Build the status document from per-step results. */
export function buildStatus(results, { selection, startedAt, durationMs }) {
  const unknown = results.find((r) => !STEP_STATUSES.includes(r?.status));
  if (unknown) throw new Error(`step ${String(unknown?.id)} has an unknown status`);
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
    const flaky = `flaky: passed only on the rerun${r.rerunCommand ? " of the narrower rerun command" : ""}`;
    const tail = [r.blocking ? "" : "[advisory]", r.status === "pass-on-rerun" ? flaky : r.reason ?? ""].filter(Boolean).join(" ");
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

const RANK = new Map([["fail", 4], ["unavailable", 3], ["pass-on-rerun", 2], ["pass", 1], ["not-run", 0]]);
const STEP_ID = /^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/;
const COUNT_KEYS = ["passed", "failed", "skipped", "total", "framework"];
const RECORD_KEYS = ["id", "blocking", "status", "attempts", "exitCode", "reason", "log", "counts", "firstCounts", "rerunCounts", "rerunCommand", "durationMs"];
const isPlain = (v) => v !== null && typeof v === "object" && !Array.isArray(v) && Object.getPrototypeOf(v) === Object.prototype;
const isCount = (n) => Number.isInteger(n) && n >= 0;
const isCounts = (c) => c === null || (isPlain(c) && Object.keys(c).length === COUNT_KEYS.length && COUNT_KEYS.every((k) => Object.hasOwn(c, k)) && ["passed", "failed", "skipped", "total"].every((k) => isCount(c[k])) && typeof c.framework === "string");
const nullOr = (v, test) => v === null || test(v);
/** What a run writes for each status: a pass ran once and exited 0, a flaky pass ran twice and the rerun exited 0. */
const ATTEMPT_SHAPE = {
  pass: { attempts: [1, 1], exit: 0 },
  "pass-on-rerun": { attempts: [2, 2], exit: 0 },
  fail: { attempts: [1, 2] },
  unavailable: { attempts: [0, 1] },
  "not-run": { attempts: [0, 0], exit: null },
};

/**
 * Why a step record from a shard file is not a valid status@1 step (own keys only, a known status, the types of
 * schema/status.schema.json, attempts and exit code that a run of that status writes, and no pass that its own
 * counts contradict), or null when it is valid.
 */
export function stepRecordError(r) {
  if (!isPlain(r)) return "a step record is not an object";
  const extra = Object.keys(r).filter((k) => !RECORD_KEYS.includes(k));
  if (extra.length) return `a step record has unknown keys: ${extra.join(", ")}`;
  const missing = RECORD_KEYS.filter((k) => !Object.hasOwn(r, k));
  if (missing.length) return `a step record lacks: ${missing.join(", ")}`;
  if (typeof r.id !== "string" || !STEP_ID.test(r.id)) return "a step record has no valid id";
  if (typeof r.status !== "string" || !STEP_STATUSES.includes(r.status)) return `step ${r.id} has an unknown status`;
  if (typeof r.blocking !== "boolean" || typeof r.rerunCommand !== "boolean") return `step ${r.id}: blocking and rerunCommand must be true or false`;
  if (!Number.isInteger(r.attempts) || r.attempts < 0 || r.attempts > 2 || !isCount(r.durationMs)) return `step ${r.id}: attempts or durationMs out of range`;
  if (!nullOr(r.exitCode, Number.isInteger) || !nullOr(r.reason, (v) => typeof v === "string") || !nullOr(r.log, (v) => typeof v === "string")) return `step ${r.id}: exitCode, reason or log has the wrong type`;
  if (![r.counts, r.firstCounts, r.rerunCounts].every(isCounts)) return `step ${r.id}: counts are malformed`;
  if ((r.status === "pass" || r.status === "pass-on-rerun") && r.counts && r.counts.failed > 0) return `step ${r.id} reads ${r.status} but its counts report failures`;
  const shape = ATTEMPT_SHAPE[r.status];
  if (r.attempts < shape.attempts[0] || r.attempts > shape.attempts[1] || (shape.exit !== undefined && r.exitCode !== shape.exit)) return `step ${r.id} reads ${r.status} with ${r.attempts} attempt(s) and exit ${r.exitCode ?? "-"}, which no run produces`;
  return null;
}

/**
 * Merge shard status documents into one release verdict. Every record is validated first (a garbled or forged
 * record is a usage error, never a silent pass). For each step the worst result that actually ran wins; a step no
 * shard ran, or one that some shard files do not list at all, becomes unavailable.
 */
export function mergeStatuses(list, { now = Date.now } = {}) {
  if (!Array.isArray(list) || list.length === 0) throw new UsageError("merge needs at least one status.json");
  const order = [];
  const best = new Map();
  const listedBy = new Map();
  for (const [n, doc] of list.entries()) {
    if (!isPlain(doc) || doc.schema !== STATUS_SCHEMA || !Array.isArray(doc.steps)) throw new UsageError(`status file ${n + 1} is not a ${STATUS_SCHEMA} document`);
    if (doc.steps.length === 0) throw new UsageError(`status file ${n + 1} lists no steps`);
    const ids = new Set();
    for (const r of doc.steps) {
      const error = stepRecordError(r);
      if (error) throw new UsageError(`status file ${n + 1}: ${error}`);
      if (ids.has(r.id)) throw new UsageError(`status file ${n + 1} lists step ${r.id} twice`);
      ids.add(r.id);
      listedBy.set(r.id, (listedBy.get(r.id) ?? 0) + 1);
      const prev = best.get(r.id);
      if (!prev) order.push(r.id);
      if (!prev || RANK.get(r.status) > RANK.get(prev.status)) best.set(r.id, { ...r, blocking: r.blocking || Boolean(prev?.blocking) });
      else if (r.blocking && !prev.blocking) best.set(r.id, { ...prev, blocking: true });
    }
  }
  const results = order.map((id) => {
    const r = best.get(id);
    const listed = listedBy.get(id);
    if (r.status === "fail") return r;
    if (listed < list.length) return { ...r, status: "unavailable", reason: `listed by ${listed} of ${list.length} status files; the shards ran different step lists` };
    return r.status === "not-run" ? { ...r, status: "unavailable", reason: "no shard ran this step" } : r;
  });
  const startedAt = Math.min(...list.map((d) => Date.parse(d.startedAt)).filter(Number.isFinite), now());
  return buildStatus(results, { selection: { only: null, shard: null, lastFailed: false, merged: list.length }, startedAt, durationMs: list.reduce((n, d) => n + (Number.isInteger(d.durationMs) && d.durationMs > 0 ? d.durationMs : 0), 0) });
}
