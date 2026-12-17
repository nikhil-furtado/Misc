// `foundry verify <id|path...|--all|--changed|--app> [--strict] [--fast] [--json]`: the conformance engine.
// It discovers the static checks next to this file (checks/) and the runtime checks of module-verify-runtime
// (tools/gates-runtime/checks), runs every check of every target without stopping at the first failure, runs heavy
// checks through tools/toolchain/run-heavy in a child process, and writes one receipt per full run in .verify/.
// A runtime check that is not installed is `not-installed`, never a pass: --strict fails on it.
import { readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { pathToFileURL } from "node:url";
import { EXIT, FoundryError, describe, isFile, resolveHome, run as runProgram, usage } from "../cli/src/index.mjs";
import { GATES_DIR, allTargets, loadContext, resolveTargets } from "./lib/context.mjs";
import { normalise, resultLines, finding } from "./lib/findings.mjs";
import { clearTextCache } from "./lib/source.mjs";
import { contentHash, gitState, readReceipt, toolchain, unchanged, verifyKey, writeReceipt } from "./receipt.mjs";

export const STATIC_CHECKS = ["C01", "C02", "C03", "C04", "C05", "C06", "C11", "C12", "C13", "C14", "C17", "C19", "C23", "C24"];
export const RUNTIME_CHECKS = ["C07", "C08", "C09", "C10", "C15", "C16", "C18", "C20", "C21", "C22", "C25"];
const FAILED = new Set(["fail", "error"]);

export const spec = {
  name: "verify", usage: "verify <id|path...|--all|--changed|--app> [--strict] [--fast] [--json]",
  summary: "Run the 25 conformance checks on modules and tooling units (or, with --app, the app checks); write .verify/<id>.json receipts.",
  positionals: { min: 0, max: 200, names: ["id"] },
  flags: {
    all: { type: "boolean", doc: "every module and every built tooling unit; never stops at the first failure" },
    changed: { type: "boolean", doc: "skip targets whose receipt key is unchanged and whose last full run passed" },
    app: { type: "boolean", doc: "run the app checks in the current directory (an app with foundry.lock.json)" },
    strict: { type: "boolean", doc: "fail when a check is not installed (module-verify-runtime) or crashed" },
    fast: { type: "boolean", doc: "only the fast subset (F in FRAMEWORK-SPEC 10.1); writes no receipt" },
    check: { type: "list", doc: "only these checks, e.g. C05,C06 (debugging; writes no receipt)" },
  },
};

/** Check files: static ones next to this engine, runtime ones under <home>/tools/gates-runtime/checks. */
export async function discoverChecks(home, { runtimeDir = join(home, "tools", "gates-runtime", "checks") } = {}) {
  const found = new Map();
  for (const [group, dir, expected] of [["static", join(GATES_DIR, "checks"), STATIC_CHECKS], ["runtime", runtimeDir, RUNTIME_CHECKS]]) {
    const files = (() => { try { return readdirSync(dir).filter((f) => /^C\d\d\.mjs$/.test(f)); } catch { return []; } })();
    for (const id of new Set([...expected, ...files.map((f) => f.slice(0, 3))])) {
      const file = join(dir, `${id}.mjs`);
      if (!isFile(file)) { found.set(id, { id, group, missing: true, meta: { id, title: group === "runtime" ? "runtime check" : "static check", fast: false } }); continue; }
      // The modification time keys the import, so a long-lived process sees a check file that changed on disk.
      const mod = await import(`${pathToFileURL(file).href}?v=${statSync(file).mtimeMs}`);
      if (mod.meta?.id !== id || typeof mod.check !== "function") throw new FoundryError("FND-E090", { detail: `${relative(home, file)} does not export meta (id ${id}) and check()` });
      found.set(id, { id, group, file, mod, meta: mod.meta });
    }
  }
  return new Map([...found].sort(([a], [b]) => (a < b ? -1 : 1)));
}

const weightArgs = (heavy) => (heavy === "postgres" ? ["--postgres"] : heavy === "chrome" ? ["--chrome"] : []);

/** A heavy check runs in a child process under run-heavy; its JSON result comes back on stdout. */
function runChild(entry, subject, ctx) {
  const target = subject.type === "module" && subject.receiptDir === join(ctx.home, ".verify") ? subject.id : subject.type === "unit" ? subject.id : subject.dir;
  const governor = join(ctx.home, "tools", "toolchain", "run-heavy");
  const argv = [process.execPath, join(GATES_DIR, "lib", "child.mjs"), entry.id, target, ctx.home];
  const [cmd, ...args] = isFile(governor) ? [governor, ...weightArgs(entry.meta.heavy), "--", ...argv] : argv;
  const r = runProgram(cmd, args, { cwd: ctx.home, timeout: (entry.meta.timeoutSec ?? 900) * 1000, maxBuffer: 32 * 1024 * 1024 });
  try { return JSON.parse(String(r.stdout).trim().split("\n").pop()); } catch { return { status: "error", reason: `child exited ${r.status} without a JSON result`, findings: [] }; }
}

async function attempt(entry, subject, ctx, inProcess) {
  try {
    const raw = entry.meta.heavy && !inProcess ? runChild(entry, subject, ctx) : await entry.mod.check(subject, ctx);
    const r = normalise(raw);
    const errors = r.findings.filter((f) => f.severity === "error").length;
    let status = ["skipped", "partial", "offline", "not-applicable", "not-installed", "error"].includes(raw?.status) ? raw.status : errors > 0 ? "fail" : "pass";
    if (status === "pass" && r.scanned < (entry.meta.minScanned ?? 0)) {
      status = "fail";
      r.findings.push(finding(`${entry.id}.vacuous`, ".", 0, `scanned ${r.scanned} item(s); a check that finds nothing to check proves nothing`));
    }
    if (status === "partial" || status === "offline") status = errors > 0 ? "fail" : status;
    return { ...r, status };
  } catch (err) {
    return { findings: [], scanned: 0, status: "error", reason: `check crashed: ${err instanceof FoundryError ? describe(err).lines[0] : err?.name ?? "error"}`, notes: [] };
  }
}

/** One check on one subject: not-installed, not-applicable, or its result; a failure is retried once when the check asks. */
export async function runCheck(entry, subject, ctx, { inProcess = false, rerun = true } = {}) {
  const base = { id: entry.id, title: entry.meta.title, group: entry.group, fast: Boolean(entry.meta.fast) };
  if (entry.missing) return { ...base, status: "not-installed", reason: `${entry.group === "runtime" ? "module-verify-runtime" : "module-verify"} has no ${entry.id}`, findings: [], scanned: 0 };
  if (!subject.manifest && !["C01", "C02"].includes(entry.id)) return { ...base, status: "blocked", reason: "manifest unreadable (see C01)", findings: [], scanned: 0 };
  const applies = entry.meta.applies ? entry.meta.applies(subject, ctx) : true;
  if (applies !== true) return { ...base, status: "not-applicable", reason: String(applies), findings: [], scanned: 0 };
  const first = await attempt(entry, subject, ctx, inProcess);
  if (!rerun || !FAILED.has(first.status) || !(entry.meta.rerunOnFail ?? Boolean(entry.meta.heavy))) return { ...base, ...first };
  const second = await attempt(entry, subject, ctx, inProcess);
  return { ...base, ...(FAILED.has(second.status) ? second : { ...second, status: "pass-on-rerun", first: first.findings.length }) };
}

/** Receipt status of a full run (FRAMEWORK-SPEC 4.6). */
export function statusOf(results, manifest) {
  if (results.some((r) => FAILED.has(r.status))) return "draft";
  if (manifest?.status === "deprecated") return "deprecated";
  if (results.some((r) => ["not-installed", "partial", "blocked"].includes(r.status))) return "verified-partial";
  if (results.some((r) => r.status === "offline")) return "verified-offline";
  return "verified";
}

/** Verify one subject: every selected check, then the receipt when the run was full. */
export async function verifySubject(subject, ctx, checks, opts) {
  const selected = [...checks.values()].filter((c) => (!opts.fast || c.meta.fast) && (!opts.only || opts.only.includes(c.id)));
  const tools = toolchain(ctx);
  const hashed = (() => {
    try { const c = contentHash(ctx, subject); return { content: c, key: verifyKey(ctx, subject, c, tools) }; } catch { return { content: null, key: null }; }
  })();
  const { content, key } = hashed;
  if (opts.changed && key && unchanged(readReceipt(subject), key, opts)) {
    const prior = readReceipt(subject);
    return { id: subject.id, type: subject.type, ok: true, skipped: "unchanged", status: prior.status, checks: [] };
  }
  const results = [];
  for (const entry of selected) results.push(await runCheck(entry, subject, ctx));
  const full = !opts.fast && !opts.only;
  const failed = results.filter((r) => FAILED.has(r.status) || (opts.strict && ["not-installed", "blocked"].includes(r.status)));
  const ok = failed.length === 0;
  const status = full ? statusOf(results, subject.manifest) : null;
  const out = { id: subject.id, type: subject.type, ok, status, failed: failed.map((r) => r.id), checks: results };
  if (full) {
    const checksSummary = Object.fromEntries(results.map((r) => [r.id, { status: r.status, findings: r.findings.length, scanned: r.scanned, ...(r.reason ? { reason: r.reason } : {}) }]));
    out.receipt = relative(ctx.home, writeReceipt(subject, {
      id: subject.id, type: subject.type, status, ok, strict: Boolean(opts.strict), full: true, content_hash: content, verify_key: key,
      checks: checksSummary, flaky: results.filter((r) => r.status === "pass-on-rerun").map((r) => r.id), toolchain: tools, git: gitState(ctx.home), verified_at: new Date().toISOString(),
    }));
  }
  return out;
}

/** Text lines for one target: each check, then PASS, PASS-ON-RERUN (not a clean pass) or FAIL. */
export function targetLines(t) {
  if (t.skipped) return [`${t.id}: unchanged since its last full run (${t.status}); skipped`];
  const lines = [`${t.id} (${t.type})`];
  for (const r of t.checks) lines.push(...resultLines(r).map((l, i) => (i === 0 ? `  ${l}` : `  ${l}`)));
  const flaky = t.checks.filter((r) => r.status === "pass-on-rerun").map((r) => r.id);
  const verdict = t.ok ? (flaky.length ? `PASS-ON-RERUN (${flaky.join(", ")}): not a clean pass` : "PASS") : `FAIL (${t.failed.join(", ")})`;
  lines.push(`${t.id}: ${verdict}${t.status ? `, status ${t.status}` : ", partial run (no receipt)"}${t.receipt ? `, receipt ${t.receipt}` : ""}`);
  return lines;
}

/** Library entry: verify ids or paths with options; returns { ok, targets }. */
export async function verifyTargets(home, ids, opts = {}) {
  clearTextCache();
  const ctx = loadContext(home, opts);
  ctx.opts = opts;
  const checks = await discoverChecks(home, opts);
  const names = ids.length > 0 ? ids : opts.all || opts.changed ? allTargets(ctx) : [];
  const targets = [];
  for (const name of names) for (const subject of resolveTargets(ctx, name, opts.cwd)) targets.push(await verifySubject(subject, ctx, checks, opts));
  return { ok: targets.every((t) => t.ok), strict: Boolean(opts.strict), fast: Boolean(opts.fast), targets };
}

/** One check on one target, in this process (used by the check files' own command line and by heavy children). */
export async function runOneCheck(id, target, { home, cwd = process.cwd(), env = process.env, rerun = true } = {}) {
  const root = resolveHome({ env: home ? { ...env, FOUNDRY_HOME: home } : env });
  const ctx = loadContext(root, { env });
  const entry = (await discoverChecks(root)).get(id);
  const [subject] = resolveTargets(ctx, target, cwd);
  if (!entry) return { target: subject.id, id, status: "not-installed", reason: `no check ${id}`, findings: [], scanned: 0 };
  return { target: subject.id, ...(await runCheck(entry, subject, ctx, { inProcess: true, rerun })) };
}

/** The CLI command (dispatched by bin/foundry.mjs). */
export async function run(ctx) {
  const { flags, positionals, out } = ctx;
  if (flags.app) {
    if (positionals.length > 0 || flags.all || flags.changed) usage("--app takes no ids and cannot be combined with --all or --changed");
    const { verifyApp, appLines } = await import("./lib/app.mjs");
    const result = await verifyApp(ctx.home, { cwd: ctx.cwd, env: ctx.env, fast: flags.fast, strict: flags.strict });
    out.respond(result, appLines(result));
    if (!result.ok) out.errorLines(describe(new FoundryError("FND-E050", { module: "app", check: result.failed.join(", ") })).lines);
    return result.ok ? EXIT.ok : EXIT.verify;
  }
  if (positionals.length === 0 && !flags.all && !flags.changed) usage("name a module, a unit or a path, or pass --all, --changed or --app");
  if (flags.check) for (const c of flags.check) if (![...STATIC_CHECKS, ...RUNTIME_CHECKS].includes(c)) usage(`unknown check ${String(c).slice(0, 20)}`);
  const result = await verifyTargets(ctx.home, positionals, { ...flags, only: flags.check, cwd: ctx.cwd, env: ctx.env });
  out.respond(result, [...result.targets.flatMap(targetLines), `${result.targets.length} target(s), ${result.targets.filter((t) => !t.ok).length} failed, ${result.targets.filter((t) => t.skipped).length} unchanged`]);
  for (const t of result.targets.filter((x) => !x.ok)) out.errorLines(describe(new FoundryError("FND-E050", { module: t.id, check: t.failed.join(", ") })).lines);
  return result.ok ? EXIT.ok : EXIT.verify;
}

// `node tools/gates/verify.mjs <args>` is the same as `foundry verify <args>`.
if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  // No top-level await here: the CLI imports this very file to dispatch, which must not wait on itself.
  import("../cli/src/index.mjs").then(({ main }) => main(["verify", ...process.argv.slice(2)])).then((code) => { process.exitCode = code; });
}
