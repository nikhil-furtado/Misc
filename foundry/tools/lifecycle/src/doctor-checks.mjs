// The app diagnostics of `foundry doctor`: each check returns findings { level: fail|warn|info, check, text }.
// Pure apart from reads; no value of an environment variable or a secret ever enters a finding.
import { existsSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { appModel, checkWire, planWire } from "../../apply/src/index.mjs";
import { checkReport } from "../../apply/src/env.mjs";
import { run } from "../../cli/src/index.mjs";
import { splitRef } from "../../cli/src/registry.mjs";
import { ageDays, isStale, STALE_DAYS } from "./advisories.mjs";
import { failLines, gateApp } from "./contrast.mjs";
import { BASE_DIR, filesUnder, hashOf, readRel, textOf } from "./lib.mjs";
import { gitEnv } from "./merge.mjs";
import { SCAN_EXT, appTextFiles, pendingIds } from "./stage.mjs";
import { advisoryRemedy, appStatus } from "./status.mjs";

const f = (level, check, text) => ({ level, check, text });

/** Lock integrity: module directories, base copies equal to the lock's upstream hashes, theme copies, leftovers. */
export function lockFindings(appDir, lock, st) {
  const out = [];
  for (const m of st.modules) {
    if (m.missing) { out.push(f("fail", "lock", `${m.dest}/${m.id} is in the lock but not on disk (restore it, or foundry remove ${m.id})`)); continue; }
    if (m.install !== "owned") continue;
    const entry = (m.dest === lock.dest ? lock.modules : Object.values(lock.workspaces).find((w) => w.dest === m.dest).modules)[m.id];
    const base = new Set(filesUnder(appDir, `${BASE_DIR}/${m.id}`));
    const bad = Object.entries(entry.files).filter(([rel, hash]) => { const b = readRel(appDir, `${BASE_DIR}/${m.id}/${rel}`); return b === null || hashOf(b) !== hash; }).map(([rel]) => rel);
    const extra = [...base].filter((rel) => !Object.hasOwn(entry.files, rel));
    if (bad.length + extra.length > 0) out.push(f("fail", "lock", `${BASE_DIR}/${m.id} does not match the lock (${[...bad, ...extra].slice(0, 3).join(", ")}): upgrades merge against it, so restore it from git`));
  }
  for (const t of st.themes) if (t.states.includes("MISSING")) out.push(f("fail", "lock", `design/themes/${t.id}.theme.json is in the lock but not on disk`));
  for (const d of st.untracked) out.push(f("warn", "lock", `${d} is not in the lock (an interrupted add?): foundry add it or delete it`));
  for (const id of pendingIds(appDir)) out.push(f("warn", "lock", `an upgrade of ${id} is staged: resolve UPGRADE-REPORT.md and foundry accept ${id}`));
  return out;
}

export function driftFindings(st) {
  return st.modules.filter((m) => m.drift.length > 0).map((m) => f("fail", "drift", `DRIFT ${m.id}: ${m.drift.slice(0, 5).join(", ")}${m.drift.length > 5 ? ` and ${m.drift.length - 5} more` : ""} differ from the lock (revert them, or foundry eject ${m.id} to own it)`));
}

export function wireFindings(appDir, lock, model) {
  return checkWire(appDir, lock, planWire(appDir, lock, model)).map((d) => f("fail", "wire", `${d.rel}: ${d.why} (foundry wire regenerates it)`));
}

export const envFindings = (appDir, model) => checkReport(appDir, model).map((t) => f("fail", "env", `${t} (foundry env --check)`));

/** Behind (info), open advisories (warn; with ci a stale or undated one fails, 14 days). */
export function versionFindings(st, { ci, now }) {
  const out = [];
  for (const m of st.modules) {
    if (m.behind) out.push(f("info", "outdated", `${m.id} ${m.version} -> ${m.latest} (${m.behind})`));
    for (const a of m.security) {
      const age = ageDays(a, now);
      const stale = isStale(a, now);
      const when = age === null ? "release date unknown" : `${age} day(s) old`;
      out.push(f(ci && stale ? "fail" : "warn", "advisories", `SECURITY ${m.id}: fixed in ${a.fixed_in} (${a.severity}, ${when}${stale ? `, over ${STALE_DAYS} days or undated` : ""}): ${advisoryRemedy(m, a)}`));
    }
  }
  return out;
}

/** Modules added by hand that nothing requires and no app-owned file mentions. */
export function unusedFindings(appDir, lock, model, texts) {
  const required = new Set();
  for (const root of model.roots) for (const m of root.manifests.values()) for (const r of [...(m.requires ?? []), ...(m.optional ?? [])]) required.add(splitRef(r).id);
  const corpus = texts.join("\n");
  const out = [];
  for (const root of model.roots) {
    const rows = root.dest === lock.dest ? lock.modules : Object.values(lock.workspaces).find((w) => w.dest === root.dest).modules;
    for (const [id, entry] of Object.entries(rows)) {
      if (entry.added_by.startsWith("tpl-") || required.has(id)) continue;
      if (!new RegExp(`[/"'\`]${id}(?=[/"'\`])`).test(corpus)) out.push(f("warn", "unused", `${id} is installed but nothing requires it and no app file imports it: foundry remove ${id} if it is unused`));
    }
  }
  return out;
}

/** Hand-written versions of what a module covers: [module id, what, pattern]. Lines only, never the matched text. */
export const REIMPLEMENTED = Object.freeze([
  ["auth-sessions", "a session table", /\b(?:create\s+table\s+(?:if\s+not\s+exists\s+)?["`]?(?:\w+["`]?\.["`]?)?(?:user_|auth_)?sessions?["`]?\s*\(|pgTable\(\s*["'`](?:user_|auth_)?sessions?["'`])/i],
  ["auth-credentials", "password hashing", /(?:from\s+|require\(\s*)["'](?:bcrypt|bcryptjs|argon2|@node-rs\/argon2|@node-rs\/bcrypt)["']/],
  ["sec-rate-limit", "rate limiting", /(?:from\s+|require\(\s*)["'](?:express-rate-limit|rate-limiter-flexible|@upstash\/ratelimit)["']|\b(?:function|const|let)\s+rateLimit(?:er)?\b/],
  ["sec-headers-ssrf", "security headers", /\.(?:setHeader|set)\(\s*["']Content-Security-Policy["']/i],
  ["db-migrate", "a migrations table", /\bcreate\s+table\s+(?:if\s+not\s+exists\s+)?["`]?(?:schema_)?migrations["`]?\s*\(/i],
]);

export function reimplementedFindings(registry, installed, files) {
  const out = [];
  for (const [id, what, re] of REIMPLEMENTED) {
    const hits = [];
    for (const [rel, text] of files) {
      const lines = text.split("\n");
      for (let i = 0; i < lines.length && hits.length < 3; i++) if (lines[i].length <= 4000 && re.test(lines[i])) hits.push(`${rel}:${i + 1}`);
    }
    if (hits.length === 0) continue;
    if (installed.has(id)) out.push(f("warn", "reimplemented", `${what} is hand-written at ${hits.join(", ")}; the installed module ${id} covers it (use its exports)`));
    else if (registry.modules.has(id)) out.push(f("info", "reimplemented", `${what} is hand-written at ${hits.join(", ")}; foundry add ${id} covers it`));
  }
  return out;
}

/** One .gitignore line as { negate, dirOnly, anchored, re }, or null. Leading whitespace is part of the pattern. */
function ignoreLine(raw) {
  let line = raw.replace(/(?<!\\) +$/, "");
  if (line === "" || line.startsWith("#")) return null;
  const negate = line.startsWith("!");
  if (negate) line = line.slice(1);
  const dirOnly = line.endsWith("/");
  if (dirOnly) line = line.slice(0, -1);
  if (line === "") return null;
  let re = "";
  const glob = line.replace(/^\//, "");
  for (let i = 0; i < glob.length; i++) {
    const c = glob[i];
    const end = c === "[" ? glob.indexOf("]", i + 2) : -1;
    if (c === "\\" && i + 1 < glob.length) re += glob[++i].replace(/[.*+?^${}()|[\]\\/]/g, "\\$&");
    else if (glob.startsWith("**/", i)) { re += "(?:.*/)?"; i += 2; }
    else if (glob.startsWith("/**", i) && i + 3 === glob.length) { re += "/.*"; i += 2; }
    else if (c === "*") re += "[^/]*";
    else if (c === "?") re += "[^/]";
    else if (end > 0) { re += `[${glob.slice(i + 1, end).replace(/^!/, "^").replace(/\\/g, "\\\\")}]`; i = end; }
    else re += c.replace(/[.+^${}()|[\]\\]/g, "\\$&");
  }
  return { negate, dirOnly, anchored: line.includes("/"), re: new RegExp(`^${re}$`) };
}

/**
 * True when the app's root .gitignore ignores rel or a directory above it, as git reads it: globs and **, negation,
 * a leading or middle slash anchors, a trailing slash matches directories only, a file under an ignored directory
 * cannot be re-included. Used only when git itself cannot answer.
 */
export function gitIgnored(appDir, rel) {
  const lines = (textOf(readRel(appDir, ".gitignore")) ?? "").split(/\r?\n/).map(ignoreLine).filter((x) => x !== null);
  const state = (path, isDir) => {
    let ignored = false;
    for (const p of lines) if ((!p.dirOnly || isDir) && p.re.test(p.anchored ? path : path.split("/").pop())) ignored = !p.negate;
    return ignored;
  };
  const parts = rel.split("/");
  for (let i = 1; i < parts.length; i++) if (state(parts.slice(0, i).join("/"), true)) return true;
  return state(rel, false);
}

/**
 * What git says about the app's files: in a work tree { tree: true, tracked(rel), ignored(rel) }; outside one
 * { tree: false }; { tree: null } when a .git is at or above the app but git cannot answer (then nothing is skipped).
 */
export function gitView(appDir, env = process.env) {
  const git = (args) => run("git", ["-C", appDir, ...args], { env: gitEnv(env) });
  const r = git(["rev-parse", "--is-inside-work-tree"]);
  if (r.status === 0 && r.stdout.trim() === "true") {
    return { tree: true, tracked: (rel) => { const x = git(["ls-files", "-z", "--", rel]); return x.status !== 0 || x.stdout !== ""; }, ignored: (rel) => git(["check-ignore", "-q", "--", rel]).status === 0 };
  }
  for (let d = resolve(appDir); ; d = dirname(d)) {
    if (existsSync(join(d, ".git"))) return { tree: null };
    if (dirname(d) === d) return { tree: false };
  }
}

/**
 * An env file the scan may skip. In a git work tree: one git does not track (a tracked file is committed whatever
 * .gitignore says) that is local (.env.local, .env.*.local) or ignored. Outside git: local, or covered by .gitignore.
 */
export function ignoredEnvFile(appDir, rel, view = { tree: false }) {
  if (!/(^|\/)\.env(\.[^/]*)?$/.test(rel) || view.tree === null) return false;
  const local = /\.local$/.test(rel);
  if (view.tree) return !view.tracked(rel) && (local || view.ignored(rel));
  return local || gitIgnored(appDir, rel);
}

/** The secrets scanner over the app (tools/scanners, loaded at run time). Rule, file and line only; --ci fails without it. */
export async function secretFindings(home, appDir, { ci = false, env = process.env } = {}) {
  const entry = join(home, "tools", "scanners", "index.mjs");
  if (!existsSync(entry)) return [f(ci ? "fail" : "warn", "secrets", "secrets scan did not run: this Foundry checkout has no tools/scanners (doctor --ci fails without the scan)")];
  let scan;
  try {
    ({ scanSecrets: scan } = await import(pathToFileURL(entry).href));
    if (typeof scan !== "function") throw new TypeError("no scanSecrets export");
  } catch {
    return [f(ci ? "fail" : "warn", "secrets", "secrets scan did not run: tools/scanners failed to load (doctor --ci fails without the scan)")];
  }
  const { findings } = scan(appDir, { allowEmpty: true });
  const view = gitView(appDir, env);
  return findings.filter((x) => !ignoredEnvFile(appDir, x.file, view)).slice(0, 50)
    .map((x) => f(x.severity === "error" ? "fail" : "warn", "secrets", `${x.file}:${x.line} ${x.rule}`));
}

export function contrastFindings(appDir, lock) {
  return failLines(gateApp(appDir, lock)).map((t) => f("fail", "contrast", `${t} (theme plus ${"src/styles/foundry/overrides.css"})`));
}

/** Every app check; prod checks are added by the caller. */
export async function appFindings(ctx, appDir, lock, { ci, now = Date.now() }) {
  const st = appStatus(ctx.home, ctx.registry, appDir, lock);
  const model = appModel(appDir, lock);
  const textFiles = appTextFiles(appDir, lock, /\.(ts|tsx|mts|cts|js|jsx|mjs|cjs|sql|py|json|md)$/).map((rel) => [rel, textOf(readRel(appDir, rel))]).filter(([, t]) => t !== null);
  const installed = new Set(st.modules.map((m) => m.id));
  return [
    ...lockFindings(appDir, lock, st), ...driftFindings(st), ...wireFindings(appDir, lock, model), ...envFindings(appDir, model),
    ...versionFindings(st, { ci, now }), ...unusedFindings(appDir, lock, model, textFiles.filter(([rel]) => rel !== "CLAUDE.md").map(([, t]) => t)),
    ...reimplementedFindings(ctx.registry, installed, textFiles.filter(([rel]) => SCAN_EXT.test(rel))), ...(await secretFindings(ctx.home, appDir, { ci, env: ctx.env })), ...contrastFindings(appDir, lock),
  ];
}
