// The repository integrity check: tree (fresh-clone), scan (docs and artefacts), drift (paths, env names, counts).
// Config is data (integrity.config.json); an allow entry needs a reason; a check that cannot run is reported as
// unavailable, never as clean.
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { isAbsolute, join, relative, resolve, sep } from "node:path";
import { checkDocPaths, DEFAULT_ENV_IGNORE, diffEnvNames, findHandTypedCounts } from "./drift.mjs";
import { gitState, listFiles, matcher } from "./files.mjs";
import { byLocation, finding } from "./finding.mjs";
import { hasExecutable } from "./proc.mjs";
import { DEFAULT_ARTEFACT_OK, DEFAULT_ARTEFACTS, findArtefacts, scanDocs } from "./scan.mjs";
import { UsageError } from "./steps.mjs";
import { DEFAULT_IGNORED_OK, DEFAULT_SOURCE_DIRS, findLocalOnlyFiles, findShadowedSource } from "./tree.mjs";

export const REPORT_SCHEMA = "release-gates/integrity@1";
export const CHECKS = ["tree", "scan", "drift"];
const TEXT_EXT = /\.(?:md|mdx|markdown|txt|json|ya?ml|rst|adoc)$/i;

export const DEFAULTS = {
  sourceDirs: DEFAULT_SOURCE_DIRS,
  ignoredOk: DEFAULT_IGNORED_OK,
  docs: ["*.md", "*.json", "docs/**", "**/README.md", "**/CLAUDE.md", "**/AGENTS.md", "**/PROGRESS.md"],
  docsExclude: ["package-lock.json", "**/node_modules/**", "**/*.lock"],
  envFiles: [".env.example"],
  envDocs: ["README.md"],
  envIgnore: DEFAULT_ENV_IGNORE,
  code: ["**/*.{ts,tsx,js,jsx,mjs,cjs,py}"],
  codeExclude: ["**/node_modules/**", "**/test/**", "**/tests/**", "**/__tests__/**", "**/*.{test,spec}.*", "**/fixtures/**"],
  artefacts: DEFAULT_ARTEFACTS,
  artefactOk: DEFAULT_ARTEFACT_OK,
  maxFileBytes: 2_000_000,
  secretPatterns: [],
  emailDomainsOk: [],
  counts: true,
  allow: [],
};
const LIST_KEYS = ["sourceDirs", "ignoredOk", "docs", "docsExclude", "envFiles", "envDocs", "envIgnore", "code", "codeExclude", "artefacts", "artefactOk", "emailDomainsOk"];

/** Merge a config object over the defaults; unknown keys, bad types and allow entries without a reason are usage errors. */
export function resolveConfig(raw = {}) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw new UsageError("the integrity config must be a JSON object");
  const unknown = Object.keys(raw).filter((k) => k !== "$schema" && k !== "$comment" && !(k in DEFAULTS));
  if (unknown.length) throw new UsageError(`unknown integrity config keys: ${unknown.join(", ")}`);
  for (const k of LIST_KEYS) if (k in raw && !(Array.isArray(raw[k]) && raw[k].every((x) => typeof x === "string"))) throw new UsageError(`${k} must be a list of strings`);
  if ("maxFileBytes" in raw && !(Number.isInteger(raw.maxFileBytes) && raw.maxFileBytes > 0)) throw new UsageError("maxFileBytes must be a positive integer");
  if ("counts" in raw && typeof raw.counts !== "boolean") throw new UsageError("counts must be true or false");
  for (const [i, p] of (raw.secretPatterns ?? []).entries()) {
    if (!p || typeof p.id !== "string" || !/^[a-z0-9][a-z0-9.-]*$/.test(p.id) || typeof p.regex !== "string") throw new UsageError(`secretPatterns[${i}] needs an id (lower-case) and a regex`);
    try { new RegExp(p.regex, (p.flags ?? "").replace(/[gy]/g, "")); } catch { throw new UsageError(`secretPatterns[${i}].regex does not compile`); }
  }
  for (const [i, a] of (raw.allow ?? []).entries()) {
    if (!a || typeof a.path !== "string" || typeof a.reason !== "string" || a.reason.trim().length < 8) throw new UsageError(`allow[${i}] needs a path glob and a reason of at least 8 characters`);
    if (a.kind !== undefined && typeof a.kind !== "string") throw new UsageError(`allow[${i}].kind must be a string`);
    if (a.line !== undefined && !(Number.isInteger(a.line) && a.line >= 0)) throw new UsageError(`allow[${i}].line must be a line number`);
  }
  return { ...DEFAULTS, ...raw };
}

/** Read integrity.config.json from an explicit path, or from the root when present; defaults otherwise. */
export function loadIntegrityConfig(root, configPath) {
  const file = configPath ? (isAbsolute(configPath) ? configPath : resolve(root, configPath)) : join(root, "integrity.config.json");
  if (!existsSync(file)) {
    if (configPath) throw new UsageError(`config file not found: ${configPath}`);
    return { config: resolveConfig({}), file: null };
  }
  let raw;
  try { raw = JSON.parse(readFileSync(file, "utf8")); } catch { throw new UsageError(`${file} is not valid JSON`); }
  return { config: resolveConfig(raw), file };
}

/** An allow entry matches by path glob, optional kind (exact, or a prefix ending in "*") and optional line. */
export function applyAllow(findings, allow) {
  const used = allow.map(() => false);
  const rules = allow.map((a) => ({ path: matcher([a.path]), kind: a.kind ?? null, line: a.line ?? null }));
  const kept = findings.filter((f) => {
    const i = rules.findIndex((r) => r.path(f.path) && (r.kind === null || (r.kind.endsWith("*") ? f.kind.startsWith(r.kind.slice(0, -1)) : f.kind === r.kind)) && (r.line === null || r.line === f.line));
    if (i < 0) return true;
    used[i] = true;
    return false;
  });
  return { kept, used };
}

/** Delegate to gitleaks when asked: its rule, file and line only (the report's Match and Secret fields are dropped). */
export function runGitleaks(root) {
  if (!hasExecutable("gitleaks")) return { status: "unavailable", reason: "gitleaks is not installed", findings: [] };
  const dir = mkdtempSync(join(tmpdir(), "release-gates-"));
  const report = join(dir, "report.json");
  try {
    const r = spawnSync("gitleaks", ["detect", "--source", root, "--no-git", "--no-banner", "--redact", "--exit-code", "0", "--report-format", "json", "--report-path", report], { stdio: "ignore" });
    if (r.status !== 0 || !existsSync(report)) return { status: "unavailable", reason: `gitleaks exited ${r.status}`, findings: [] };
    const rows = JSON.parse(readFileSync(report, "utf8"));
    if (!Array.isArray(rows)) return { status: "unavailable", reason: "gitleaks report is not a list", findings: [] };
    const findings = rows.map((row) => {
      const file = String(row?.File ?? "");
      const rel = isAbsolute(file) ? relative(root, file).split(sep).join("/") : file;
      const rule = String(row?.RuleID ?? "unknown").toLowerCase().replace(/[^a-z0-9._-]/g, "");
      return finding("scan", rel, Number(row?.StartLine) || 0, `secret:gitleaks.${rule}`, "gitleaks found a secret shape; remove it, rotate it, and read it from the environment");
    });
    return { status: "ran", findings };
  } catch {
    return { status: "unavailable", reason: "gitleaks report could not be read", findings: [] };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

/**
 * Run the checks over `root`. Returns `{schema, ok, root, checks: {name: {status, reason?, scanned}}, findings}`.
 * `ok` is true only when every requested check ran and no finding survived the allow list.
 */
export function runIntegrity(rootIn, { only = CHECKS, config = resolveConfig({}), configFile = null, gitleaks = false } = {}) {
  const root = resolve(rootIn);
  const state = gitState(root);
  const files = listFiles(root, state.ok);
  const docsAll = matcher(config.docs);
  const docsOut = matcher(config.docsExclude);
  const docs = files.filter((f) => docsAll(f) && !docsOut(f) && TEXT_EXT.test(f));
  const checks = {};
  let findings = [];
  if (only.includes("tree")) {
    if (!state.ok) checks.tree = { status: "unavailable", reason: state.reason, scanned: 0 };
    else {
      const opts = { sourceDirs: config.sourceDirs, ignoredOk: config.ignoredOk };
      findings.push(...findShadowedSource(root, opts), ...findLocalOnlyFiles(root, opts));
      const scanned = files.filter((f) => config.sourceDirs.some((d) => f.startsWith(`${d}/`))).length;
      checks.tree = { status: "ran", scanned, ...(scanned ? {} : { note: `no tracked file under ${config.sourceDirs.join(", ")}` }) };
    }
  }
  if (only.includes("scan")) {
    findings.push(...scanDocs(root, docs, { extraSecretPatterns: config.secretPatterns, emailDomainsOk: config.emailDomainsOk }));
    findings.push(...findArtefacts(root, files, config));
    checks.scan = { status: "ran", scanned: docs.length };
    if (gitleaks) {
      const g = runGitleaks(root);
      findings.push(...g.findings);
      checks.gitleaks = g.status === "ran" ? { status: "ran", scanned: files.length } : { status: "unavailable", reason: g.reason, scanned: 0 };
    }
  }
  if (only.includes("drift")) {
    const isCode = matcher(config.code);
    const notCode = matcher(config.codeExclude);
    const envFiles = config.envFiles.filter((f) => existsSync(join(root, f)));
    findings.push(...checkDocPaths(root, docs));
    if (envFiles.length) {
      findings.push(...diffEnvNames(root, { codeFiles: files.filter((f) => isCode(f) && !notCode(f)), envFiles, envDocs: config.envDocs.filter((f) => existsSync(join(root, f))), manifests: files.filter((f) => /(?:^|\/)module\.json$/.test(f)), ignore: config.envIgnore }));
    }
    if (config.counts) findings.push(...findHandTypedCounts(root, docs));
    checks.drift = { status: "ran", scanned: docs.length, ...(envFiles.length ? {} : { note: `env names not compared: none of ${config.envFiles.join(", ")} exists` }) };
  }
  const seen = new Set();
  findings = findings.filter((f) => { const k = `${f.check}\0${f.path}\0${f.line}\0${f.kind}`; return seen.has(k) ? false : (seen.add(k), true); });
  const { kept, used } = applyAllow(findings, config.allow);
  findings = kept;
  if (configFile && only.length === CHECKS.length) {
    const rel = relative(root, configFile).split(sep).join("/");
    config.allow.forEach((a, i) => { if (!used[i]) findings.push(finding("config", rel, 0, "unused-allow", `allow[${i}] (${a.path}) suppresses nothing; delete it so exceptions only shrink`)); });
  }
  findings.sort(byLocation);
  const ran = Object.values(checks).every((c) => c.status === "ran");
  return { schema: REPORT_SCHEMA, ok: ran && findings.length === 0, root: ".", git: state.ok, checks, findings };
}
