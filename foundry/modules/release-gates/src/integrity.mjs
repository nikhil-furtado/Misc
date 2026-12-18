// The repository integrity check: tree (fresh-clone), scan (docs and artefacts), drift (paths, env names, counts).
// Config is data (integrity.config.json, supplied by the repository being checked, so it is not trusted): an allow
// entry needs a kind and a reason, and can never cover secret findings wholesale; a check that cannot run is
// reported as unavailable, never as clean.
import { spawnSync } from "node:child_process";
import { copyFileSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, isAbsolute, join, relative, resolve, sep } from "node:path";
import { checkDocPaths, DEFAULT_ENV_IGNORE, diffEnvNames, findHandTypedCounts } from "./drift.mjs";
import { gitState, isInsideRel, listFiles, matcher, readIndex, realInside } from "./files.mjs";
import { byLocation, finding } from "./finding.mjs";
import { hasExecutable } from "./proc.mjs";
import { DEFAULT_ARTEFACT_OK, DEFAULT_ARTEFACTS, DEFAULT_FINGERPRINT_KEY, findArtefacts, scanFiles, SECRET_SCAN_CAP } from "./scan.mjs";
import { UsageError } from "./steps.mjs";
import { DEFAULT_IGNORED_OK, DEFAULT_SOURCE_DIRS, expandSourceDirs, findLocalOnlyFiles, findShadowedSource } from "./tree.mjs";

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
  fingerprintKey: null,
  counts: true,
  allow: [],
};
const LIST_KEYS = ["sourceDirs", "ignoredOk", "docs", "docsExclude", "envFiles", "envDocs", "envIgnore", "code", "codeExclude", "artefacts", "artefactOk", "emailDomainsOk"];
const PATH_KEYS = ["sourceDirs", "envFiles", "envDocs"];
const ALLOW_KEYS = new Set(["path", "kind", "line", "fingerprint", "reason"]);
const FINGERPRINT = /^[0-9a-f]{16}$/;
const KIND = /^[a-z][a-z0-9:._-]*\*?$/;
const GLOB = /[*?{}[\]]/;
const isSecretKind = (kind) => kind.startsWith("secret:");
/** True when a kind pattern ending in "*" would also match secret kinds ("s*", "secret*", "secret:*"). */
const wildcardCoversSecrets = (kind) => kind.endsWith("*") && (kind.startsWith("secret:") || "secret:".startsWith(kind.slice(0, -1)));

/** Why allow entry `a` is refused, or null. A secret is allowed only by its exact kind, exact path and line. */
function allowError(a, i) {
  const at = `allow[${i}]`;
  if (!a || typeof a !== "object" || Array.isArray(a)) return `${at} must be an object`;
  const unknown = Object.keys(a).filter((k) => !ALLOW_KEYS.has(k));
  if (unknown.length) return `${at} has unknown keys: ${unknown.join(", ")}`;
  if (typeof a.path !== "string" || a.path === "" || typeof a.reason !== "string" || a.reason.trim().length < 8) return `${at} needs a path glob and a reason of at least 8 characters`;
  if (typeof a.kind !== "string" || !KIND.test(a.kind)) return `${at} needs a kind (a finding kind such as "machine-path", or a prefix such as "pii:*"); an entry without one would silence every check`;
  if (wildcardCoversSecrets(a.kind)) return `${at}.kind "${a.kind}" would cover secret findings; allow a secret only by its exact kind, path and line`;
  if (a.line !== undefined && !(Number.isInteger(a.line) && a.line >= 0)) return `${at}.line must be a line number`;
  if (a.fingerprint !== undefined && (typeof a.fingerprint !== "string" || !FINGERPRINT.test(a.fingerprint))) return `${at}.fingerprint must be the 16 hex characters printed with the finding (a secret's with --secret-fingerprints)`;
  if (isSecretKind(a.kind) && (GLOB.test(a.path) || !isInsideRel(a.path) || !Number.isInteger(a.line) || a.line < 1)) return `${at} allows a secret kind, so it needs the exact file path (no glob) and the line`;
  return null;
}
/** Merge a config object over the defaults; unknown keys, bad types and allow entries without a reason are usage errors. */
export function resolveConfig(raw = {}) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw new UsageError("the integrity config must be a JSON object");
  const unknown = Object.keys(raw).filter((k) => k !== "$schema" && k !== "$comment" && !(k in DEFAULTS));
  if (unknown.length) throw new UsageError(`unknown integrity config keys: ${unknown.join(", ")}`);
  for (const k of LIST_KEYS) if (k in raw && !(Array.isArray(raw[k]) && raw[k].every((x) => typeof x === "string"))) throw new UsageError(`${k} must be a list of strings`);
  for (const k of PATH_KEYS) for (const p of raw[k] ?? []) if (!isInsideRel(p)) throw new UsageError(`${k} entries must be relative paths inside the root, got "${p}"`);
  if ((raw.sourceDirs ?? []).some((d) => d.includes("**"))) throw new UsageError("sourceDirs take one-level globs such as apps/*/src, not **");
  if ("maxFileBytes" in raw && !(Number.isInteger(raw.maxFileBytes) && raw.maxFileBytes > 0)) throw new UsageError("maxFileBytes must be a positive integer");
  if ("counts" in raw && typeof raw.counts !== "boolean") throw new UsageError("counts must be true or false");
  if ("fingerprintKey" in raw && raw.fingerprintKey !== null && !(typeof raw.fingerprintKey === "string" && (/^env:[A-Z_][A-Z0-9_]*$/.test(raw.fingerprintKey) || (raw.fingerprintKey.length >= 16 && !raw.fingerprintKey.startsWith("env:"))))) throw new UsageError('fingerprintKey must be "env:NAME" (a variable that holds the key) or a key of at least 16 characters');
  for (const [i, p] of (raw.secretPatterns ?? []).entries()) {
    if (!p || typeof p.id !== "string" || !/^[a-z0-9][a-z0-9.-]*$/.test(p.id) || typeof p.regex !== "string") throw new UsageError(`secretPatterns[${i}] needs an id (lower-case) and a regex`);
    try { new RegExp(p.regex, (p.flags ?? "").replace(/[gy]/g, "")); } catch { throw new UsageError(`secretPatterns[${i}].regex does not compile`); }
  }
  if ("allow" in raw && !Array.isArray(raw.allow)) throw new UsageError("allow must be a list of entries");
  for (const [i, a] of (raw.allow ?? []).entries()) {
    const error = allowError(a, i);
    if (error) throw new UsageError(error);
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
  if (!configPath && realInside(root, "integrity.config.json") === null) throw new UsageError("integrity.config.json resolves outside the root");
  let raw;
  try { raw = JSON.parse(readFileSync(file, "utf8")); } catch { throw new UsageError(`${file} is not valid JSON`); }
  return { config: resolveConfig(raw), file };
}

/**
 * An allow entry matches by path glob, kind (exact, or a prefix ending in "*"), optional line and optional value
 * fingerprint. An entry without a kind matches nothing, a secret finding is matched only by an entry naming its exact
 * kind, path and line (and its fingerprint when the entry has one), whatever the entry says (resolveConfig refuses the rest; this holds for entries passed in
 * directly too), and a file too large to scan for secrets (secret:unscanned) is never matched.
 */
export function applyAllow(findings, allow) {
  const used = allow.map(() => false);
  const rules = allow.map((a) => ({ glob: matcher([String(a?.path ?? "")]), path: a?.path, kind: typeof a?.kind === "string" ? a.kind : null, line: Number.isInteger(a?.line) ? a.line : null, fingerprint: typeof a?.fingerprint === "string" ? a.fingerprint : null }));
  const covers = (r, f) => {
    if (r.kind === null || f.kind === "secret:unscanned") return false;
    if (isSecretKind(f.kind)) return r.kind === f.kind && r.path === f.path && r.line === f.line && (r.fingerprint === null || r.fingerprint === f.fingerprint);
    const kindOk = r.kind.endsWith("*") ? f.kind.startsWith(r.kind.slice(0, -1)) : f.kind === r.kind;
    return kindOk && r.glob(f.path) && (r.line === null || r.line === f.line) && (r.fingerprint === null || r.fingerprint === f.fingerprint);
  };
  const kept = findings.filter((f) => {
    const i = rules.findIndex((r) => covers(r, f));
    if (i < 0) return true;
    used[i] = true;
    return false;
  });
  return { kept, used };
}

/**
 * Delegate to gitleaks when asked, over the tracked files only (`files`, copied into a private temporary directory,
 * so a developer's untracked .env is not a finding): its rule, file and line only (Match and Secret are dropped).
 */
export function runGitleaks(root, files = listFiles(root, gitState(root).ok)) {
  if (!hasExecutable("gitleaks")) return { status: "unavailable", reason: "gitleaks is not installed", findings: [] };
  const dir = mkdtempSync(join(tmpdir(), "release-gates-"));
  const tree = join(dir, "tree");
  const report = join(dir, "report.json");
  try {
    for (const f of files) {
      const real = realInside(root, f);
      if (real === null || !lstatSync(real).isFile()) continue;
      mkdirSync(dirname(join(tree, f)), { recursive: true });
      copyFileSync(real, join(tree, f));
    }
    mkdirSync(tree, { recursive: true });
    const r = spawnSync("gitleaks", ["detect", "--source", tree, "--no-git", "--no-banner", "--redact", "--exit-code", "0", "--report-format", "json", "--report-path", report], { stdio: "ignore" });
    if (r.status !== 0 || !existsSync(report)) return { status: "unavailable", reason: `gitleaks exited ${r.status}`, findings: [] };
    const rows = JSON.parse(readFileSync(report, "utf8"));
    if (!Array.isArray(rows)) return { status: "unavailable", reason: "gitleaks report is not a list", findings: [] };
    const findings = rows.map((row) => {
      const file = String(row?.File ?? "");
      const rel = (isAbsolute(file) ? relative(tree, file) : relative(tree, resolve(tree, file))).split(sep).join("/");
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

const withoutFingerprint = (f) => Object.fromEntries(Object.entries(f).filter(([k]) => k !== "fingerprint"));

/**
 * The key for value fingerprints: integrity.config.json's fingerprintKey, a key or "env:NAME" (read from `env`).
 * `{key, note?}`; without one the fixed default key is used, and a pinned low-entropy value can be guessed.
 */
export function fingerprintKey(setting, env = process.env) {
  if (typeof setting !== "string") return { key: DEFAULT_FINGERPRINT_KEY };
  if (!setting.startsWith("env:")) return { key: setting };
  const name = setting.slice(4);
  const v = env[name];
  return typeof v === "string" && v.length >= 16 ? { key: v } : { key: DEFAULT_FINGERPRINT_KEY, note: `fingerprintKey: ${name} is not set (or shorter than 16 characters), so fingerprints are unkeyed and keyed pins will not match` };
}

/**
 * Run the checks over `root`. Returns `{schema, ok, root, checks: {name: {status, reason?, scanned}}, findings}`.
 * `ok` is true only when every requested check ran and no finding survived the allow list. `docs`/`docsExclude`
 * scope the doc checks only: the secret rules read every tracked text file (up to `secretScanCap` bytes).
 */
export function runIntegrity(rootIn, { only = CHECKS, config = resolveConfig({}), configFile = null, gitleaks = false, secretScanCap = SECRET_SCAN_CAP, secretFingerprints = false, env = process.env } = {}) {
  const root = resolve(rootIn);
  const state = gitState(root);
  const files = listFiles(root, state.ok);
  const docsAll = matcher(config.docs);
  const docsOut = matcher(config.docsExclude);
  const isDoc = (f) => docsAll(f) && !docsOut(f) && TEXT_EXT.test(f);
  const docs = files.filter(isDoc);
  const checks = {};
  let findings = [];
  if (only.includes("tree")) {
    if (!state.ok) checks.tree = { status: "unavailable", reason: state.reason, scanned: 0 };
    else {
      const opts = { sourceDirs: config.sourceDirs, ignoredOk: config.ignoredOk };
      findings.push(...findShadowedSource(root, opts), ...findLocalOnlyFiles(root, opts));
      const dirs = expandSourceDirs(root, config.sourceDirs);
      const scanned = files.filter((f) => dirs.some((d) => f.startsWith(`${d}/`))).length;
      checks.tree = { status: "ran", scanned, ...(scanned ? {} : { note: `no tracked file under ${config.sourceDirs.join(", ")}` }) };
    }
  }
  if (only.includes("scan")) {
    const key = fingerprintKey(config.fingerprintKey, env);
    const staged = state.ok ? readIndex(root, secretScanCap) : null;
    const scan = scanFiles(root, files, { isDoc, maxBytes: config.maxFileBytes, cap: secretScanCap, staged, extraSecretPatterns: config.secretPatterns, emailDomainsOk: config.emailDomainsOk, fingerprintKey: key.key });
    findings.push(...scan.findings, ...findArtefacts(root, files, config));
    const loose = config.allow.flatMap((a, i) => (isSecretKind(a.kind) && !a.fingerprint ? [`allow[${i}]`] : []));
    const notes = [state.ok && staged === null && "the index could not be read: the working tree was scanned instead of the staged content", scan.stats.unread && `${scan.stats.unread} tracked entries have no readable content (submodules, symlinks out of the root)`, key.note, loose.length && `${loose.join(", ")} allow a secret kind without a fingerprint, so any value on that line passes; add the one --secret-fingerprints prints`].filter(Boolean);
    checks.scan = { status: "ran", ...scan.stats, ...(notes.length ? { note: notes.join("; ") } : {}) };
    if (gitleaks) {
      const g = runGitleaks(root, files);
      findings.push(...g.findings);
      checks.gitleaks = g.status === "ran" ? { status: "ran", scanned: files.length } : { status: "unavailable", reason: g.reason, scanned: 0 };
    }
  }
  if (only.includes("drift")) {
    const isCode = matcher(config.code);
    const notCode = matcher(config.codeExclude);
    const envFiles = config.envFiles.filter((f) => existsSync(join(root, f)));
    const maxBytes = config.maxFileBytes;
    findings.push(...checkDocPaths(root, docs, { maxBytes }));
    if (envFiles.length) {
      findings.push(...diffEnvNames(root, { maxBytes, codeFiles: files.filter((f) => isCode(f) && !notCode(f)), envFiles, envDocs: config.envDocs.filter((f) => existsSync(join(root, f))), manifests: files.filter((f) => /(?:^|\/)module\.json$/.test(f)), ignore: config.envIgnore }));
    }
    if (config.counts) findings.push(...findHandTypedCounts(root, docs, { maxBytes }));
    checks.drift = { status: "ran", scanned: docs.length, ...(envFiles.length ? {} : { note: `env names not compared: none of ${config.envFiles.join(", ")} exists` }) };
  }
  const seen = new Set();
  // The staged and the working copy of a file may both hold a value on one line: same place but another value is kept.
  findings = findings.filter((f) => { const k = `${f.check}\0${f.path}\0${f.line}\0${f.kind}\0${f.fingerprint ?? ""}`; return seen.has(k) ? false : (seen.add(k), true); });
  const { kept, used } = applyAllow(findings, config.allow);
  // A secret's fingerprint is used for allow entries and printed only when asked for (--secret-fingerprints).
  findings = secretFingerprints ? kept : kept.map((f) => (isSecretKind(f.kind) && "fingerprint" in f ? withoutFingerprint(f) : f));
  if (configFile && only.length === CHECKS.length) {
    const rel = relative(root, configFile).split(sep).join("/");
    config.allow.forEach((a, i) => { if (!used[i]) findings.push(finding("config", rel, 0, "unused-allow", `allow[${i}] (${a.path}, ${a.kind}) suppresses nothing; delete it so exceptions only shrink`)); });
  }
  findings.sort(byLocation);
  const ran = Object.values(checks).every((c) => c.status === "ran");
  return { schema: REPORT_SCHEMA, ok: ran && findings.length === 0, root: ".", git: state.ok, checks, findings };
}
