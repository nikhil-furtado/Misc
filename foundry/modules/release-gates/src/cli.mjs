// Command lines for bin/gate.mjs and bin/integrity.mjs. Exit codes: 0 ok, 1 gate failed or findings,
// 2 usage error, 4 environment problem (a check could not run). Output never contains a matched secret value.
import { existsSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { mergeStatuses, runGate, writeStatus } from "./gate.mjs";
import { printable } from "./finding.mjs";
import { CHECKS, loadIntegrityConfig, runIntegrity } from "./integrity.mjs";
import { loadGateConfig, parseShard, selectSteps, UsageError } from "./steps.mjs";

const GATE_HELP = `usage: gate [--config file] [--out dir] [--only a,b] [--shard k/n] [--last-failed] [--list] [--json]
       gate merge <status.json>... [--out dir] [--json]
Runs every step, never stops at a failure, reruns a failure once, writes <out>/status.json and status.txt.
Exit 0 pass (or a partial run whose steps passed), 1 a blocking step failed or could not run, 2 usage.
Release automation must read verdict PASS in status.json: exit 0 also means PARTIAL.`;
const INTEGRITY_HELP = `usage: integrity [--root dir] [--only tree,scan,drift] [--config integrity.config.json] [--gitleaks] [--secret-fingerprints] [--json]
Exit 0 clean, 1 findings, 2 usage, 4 a check could not run. Findings name path, line and kind, never the value
(a secret's keyed fingerprint, for pinning an allow entry to it, only with --secret-fingerprints).
Secret rules read every tracked text file; docs, docsExclude and maxFileBytes scope only the doc checks.`;

/** Parse `--flag value` and `--flag` options; anything else is positional. Unknown flags are usage errors. */
export function parseArgs(argv, valued, boolean) {
  const opts = {};
  const rest = [];
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith("--")) { rest.push(a); continue; }
    const [name, inline] = a.slice(2).split(/=(.*)/s);
    if (boolean.includes(name)) opts[name] = true;
    else if (valued.includes(name)) {
      const v = inline ?? argv[++i];
      if (v === undefined || v === "") throw new UsageError(`--${name} needs a value`);
      opts[name] = v;
    } else throw new UsageError(`unknown option --${name}`);
  }
  return { opts, rest };
}

const list = (s) => s.split(",").map((x) => x.trim()).filter(Boolean);

function lastFailedIds(outDir) {
  const file = join(outDir, "status.json");
  if (!existsSync(file)) throw new UsageError(`--last-failed needs a previous ${file}`);
  const doc = JSON.parse(readFileSync(file, "utf8"));
  return new Set((doc.steps ?? []).filter((r) => r.status === "fail" || r.status === "unavailable").map((r) => r.id));
}

/** `gate` entry point. `io` is `{cwd, out(line), err(line), now?}`; resolves the exit code. */
export async function gateMain(argv, io) {
  try {
    const { opts, rest } = parseArgs(argv, ["config", "out", "only", "shard"], ["last-failed", "list", "json", "help"]);
    if (opts.help) { io.out(GATE_HELP); return 0; }
    if (rest[0] === "merge") {
      if (rest.length < 2) throw new UsageError("merge needs at least one status.json");
      const docs = rest.slice(1).map((f) => {
        try { return JSON.parse(readFileSync(resolve(io.cwd, f), "utf8")); } catch { throw new UsageError(`cannot read ${f} as JSON`); }
      });
      const status = mergeStatuses(docs, { now: io.now });
      if (opts.out) writeStatus(resolve(io.cwd, opts.out), status);
      report(status, opts.json, io);
      return status.verdict === "FAIL" ? 1 : 0;
    }
    if (rest.length) throw new UsageError(`unexpected argument: ${rest[0]}`);
    const { steps, outDir: cfgOut } = await loadGateConfig(io.cwd, opts.config);
    const outDir = opts.out ? resolve(io.cwd, opts.out) : cfgOut;
    if (opts.list) { for (const s of steps) io.out(`${s.id}${s.blocking ? "" : "  [advisory]"}`); return 0; }
    const only = opts.only ? list(opts.only) : null;
    const shard = opts.shard ? parseShard(opts.shard) : null;
    const selected = selectSteps(steps, { only, shard, lastFailed: opts["last-failed"] ? lastFailedIds(outDir) : null });
    const onStep = opts.json ? null : (r) => io.out(printable(`${r.id} -> ${r.status}${r.reason ? ` (${r.reason})` : ""}`));
    const status = await runGate(steps, { root: io.cwd, outDir, selected, now: io.now, onStep, selection: { only, shard: opts.shard ?? null, lastFailed: Boolean(opts["last-failed"]) } });
    report(status, opts.json, io);
    return status.verdict === "FAIL" ? 1 : 0;
  } catch (e) {
    if (e instanceof UsageError) { io.err(`gate: ${e.message}`); return 2; }
    io.err(`gate: ${e instanceof Error ? e.message : String(e)}`);
    return 4;
  }
}

function report(status, json, io) {
  if (json) { io.out(JSON.stringify(status, null, 2)); return; }
  const s = status.summary;
  io.out(`${status.verdict}${status.complete ? "" : " (not every step ran)"}: pass ${s.pass}, flaky ${s["pass-on-rerun"]}, fail ${s.fail}, unavailable ${s.unavailable}, not-run ${s["not-run"]}`);
  if (status.flaky.length) io.out(printable(`PASS-ON-RERUN is not a clean pass: ${status.flaky.join(", ")}`));
}

/** How the scan check's files split: doc checks, secret rules only, binary files skipped. */
const scanDetail = (c) => ("docs" in c ? ` (${c.docs} with the doc checks, ${c.excluded} outside the docs scope or over maxFileBytes with the secret rules only, ${c.binary} binary skipped${c.unread ? `, ${c.unread} unreadable` : ""})` : "");

/** `integrity` entry point; same `io` contract as gateMain. */
export async function integrityMain(argv, io) {
  try {
    const { opts, rest } = parseArgs(argv, ["root", "only", "config"], ["json", "gitleaks", "secret-fingerprints", "help"]);
    if (opts.help) { io.out(INTEGRITY_HELP); return 0; }
    if (rest.length) throw new UsageError(`unexpected argument: ${rest[0]}`);
    const only = opts.only ? list(opts.only) : CHECKS;
    const bad = only.filter((c) => !CHECKS.includes(c));
    if (bad.length || only.length === 0) throw new UsageError(`--only takes ${CHECKS.join(",")}`);
    const root = resolve(io.cwd, opts.root ?? ".");
    if (!existsSync(root)) throw new UsageError(`root does not exist: ${opts.root}`);
    const { config, file } = loadIntegrityConfig(root, opts.config);
    const result = runIntegrity(root, { only, config, configFile: file, gitleaks: Boolean(opts.gitleaks), secretFingerprints: Boolean(opts["secret-fingerprints"]) });
    if (opts.json) io.out(JSON.stringify(result, null, 2));
    else {
      // Paths, patterns and hints come from the repository being checked: escape control characters before printing.
      for (const f of result.findings) io.out(printable(`${f.path}${f.line ? `:${f.line}` : ""}  ${f.kind}  ${f.hint}${f.fingerprint ? ` (fingerprint ${f.fingerprint})` : ""}`));
      for (const [name, c] of Object.entries(result.checks)) io.out(printable(`${name}: ${c.status}${c.reason ? ` (${c.reason})` : ""}${c.note ? ` (${c.note})` : ""}, ${c.scanned} scanned${scanDetail(c)}`));
      io.out(result.ok ? "integrity: clean" : `integrity: ${result.findings.length} finding(s)${result.findings.length ? '; to accept one, add {"path", "kind", "reason"} to allow in integrity.config.json (a secret also needs its exact path and line)' : ""}`);
    }
    if (result.findings.length) return 1;
    return result.ok ? 0 : 4;
  } catch (e) {
    if (e instanceof UsageError) { io.err(`integrity: ${e.message}`); return 2; }
    io.err(`integrity: ${e instanceof Error ? e.message : String(e)}`);
    return 4;
  }
}
