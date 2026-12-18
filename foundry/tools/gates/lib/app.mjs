// `foundry verify --app`: the app-level checks run in an app (a directory holding foundry.lock.json, or below one).
// A01 lock schema, A02 drift of managed module files against their lock hashes, A03 `foundry wire --check`,
// A04 `foundry env --check` (both delegated to foundry-cli-apply in a child process; not-installed when that unit is
// absent), A05 the runtime app checks of module-verify-runtime (tools/gates-runtime/app.mjs; not-installed when absent).
// A05's contract: app.mjs exports check(appDir, {home, env}) returning the result shape of a check ({findings, scanned,
// status?, reason?}); it is judged like a check (an error finding fails it whatever status it declares, a malformed
// result or a throw is error, it has a deadline).
import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { pathToFileURL } from "node:url";
import { isFile, readJsonIf, run as runProgram } from "../../cli/src/index.mjs";
import { fileHash } from "../../cli/src/fsx.mjs";
import { validateDocument } from "../../schema/src/index.mjs";
import { finding, judge, resultLines } from "./findings.mjs";

const LOCK = "foundry.lock.json";
const failed = (r) => ["fail", "error"].includes(r.status);

/** The app directory: cwd or the nearest ancestor with a lock; null when there is none. */
export function findAppDir(cwd) {
  for (let dir = cwd; ; dir = dirname(dir)) {
    if (existsSync(join(dir, LOCK))) return dir;
    if (dirname(dir) === dir) return null;
  }
}

function lockCheck(app) {
  let lock;
  try { lock = readJsonIf(join(app, LOCK), app); } catch { return { lock: null, r: { status: "fail", findings: [finding("A01.json", LOCK, 1, "the lock is not valid JSON")] } }; }
  const v = validateDocument("lock", lock);
  return { lock: v.valid ? lock : null, r: { status: v.valid ? "pass" : "fail", scanned: 1, findings: v.errors.map((e) => finding("A01.schema", LOCK, 1, `${e.path || "/"} ${e.message}`)) } };
}

function driftCheck(app, lock) {
  const out = [];
  let scanned = 0;
  let managed = 0;
  const roots = [{ dest: lock.dest, modules: lock.modules }, ...Object.values(lock.workspaces ?? {})];
  for (const root of roots) {
    for (const [id, entry] of Object.entries(root.modules ?? {})) {
      if (entry.install !== "managed" || (lock.detached ?? []).includes(id)) continue;
      managed += 1;
      for (const [rel, hash] of Object.entries(entry.files ?? {})) {
        scanned += 1;
        // add copies a managed module to <dest>/<id>/ and nowhere else: a same-named file elsewhere proves nothing.
        const path = join(app, root.dest, id, rel);
        if (!isFile(path)) out.push(finding("A02.missing", `${root.dest}/${id}/${rel}`, 0, `a managed file of ${id} is missing`));
        else if (`sha256:${fileHash(path)}` !== hash && fileHash(path) !== hash) out.push(finding("A02.drift", `${root.dest}/${id}/${rel}`, 0, `a managed file of ${id} was edited; eject it or move the change upstream`));
      }
    }
  }
  if (managed > 0 && scanned === 0) out.push(finding("A02.vacuous", "foundry.lock.json", 0, `the lock lists ${managed} managed module(s) but no file of theirs; a drift check of nothing proves nothing`));
  return { status: out.length ? "fail" : "pass", scanned, findings: out };
}

/** A05: the runtime app checks, judged like a check; a throw, a malformed result or a hang is error. */
async function runtimeAppCheck(runtime, app, home, env, timeoutSec) {
  let timer;
  try {
    // Keyed by content, so a long-lived process sees an app.mjs that changed on disk.
    const mod = await import(`${pathToFileURL(runtime).href}?v=${fileHash(runtime)}`);
    if (typeof mod.check !== "function") return { status: "error", reason: "tools/gates-runtime/app.mjs does not export check()", findings: [], scanned: 0 };
    const late = new Promise((_, reject) => { timer = setTimeout(() => reject(new Error("deadline")), timeoutSec * 1000); });
    return judge(await Promise.race([Promise.resolve().then(() => mod.check(app, { home, env })), late]));
  } catch (err) {
    return { status: "error", reason: err?.message === "deadline" ? `timed out after ${timeoutSec}s` : `app check crashed: ${err?.name ?? "error"}`, findings: [], scanned: 0 };
  } finally { clearTimeout(timer); }
}

function delegated(home, app, command, env) {
  const r = runProgram(process.execPath, [join(home, "bin", "foundry.mjs"), command, "--check", "--json"], { cwd: app, env, timeout: 120_000 });
  if (r.status === 0) return { status: "pass", scanned: 1, findings: [] };
  if (r.status === 4 && /FND-E090/.test(r.stderr ?? "")) return { status: "not-installed", reason: `foundry ${command} is not installed (foundry-cli-apply)`, findings: [] };
  return { status: "fail", scanned: 1, findings: [finding(`A0${command === "wire" ? 3 : 4}.${command}-check`, ".", 0, `foundry ${command} --check exited ${r.status}; run it for details`)] };
}

/** Run the app checks. Returns { ok, failed: [ids], checks: [{id, title, status, findings}] }. */
export async function verifyApp(home, { cwd = process.cwd(), env = process.env, fast = false, strict = false, timeoutSec = 900 } = {}) {
  const app = findAppDir(cwd);
  if (!app) return { ok: false, failed: ["A01"], checks: [{ id: "A01", title: "Lock", status: "fail", findings: [finding("A01.no-lock", LOCK, 0, "no foundry.lock.json in this directory or above it")] }] };
  const checks = [];
  const { lock, r } = lockCheck(app);
  checks.push({ id: "A01", title: "Lock", ...r });
  checks.push({ id: "A02", title: "Managed files unchanged", ...(lock ? driftCheck(app, lock) : { status: "blocked", reason: "lock unreadable", findings: [] }) });
  checks.push({ id: "A03", title: "Generated files current", ...delegated(home, app, "wire", env) });
  checks.push({ id: "A04", title: "Env declarations current", ...delegated(home, app, "env", env) });
  const runtime = join(home, "tools", "gates-runtime", "app.mjs");
  // --fast is the fast subset: A05 is left out (as module runs leave out non-fast checks), not reported as a pass.
  if (!fast && !isFile(runtime)) checks.push({ id: "A05", title: "Runtime app checks", status: "not-installed", reason: "module-verify-runtime has no app checks", findings: [] });
  else if (!fast) checks.push({ id: "A05", title: "Runtime app checks", ...(await runtimeAppCheck(runtime, app, home, env, timeoutSec)) });
  const bad = checks.filter((c) => failed(c) || (strict && ["not-installed", "blocked", "skipped"].includes(c.status)));
  return { ok: bad.length === 0, failed: bad.map((c) => c.id), checks: checks.map((c) => ({ scanned: 0, ...c })) };
}

export const appLines = (result) => [...result.checks.flatMap(resultLines), result.ok ? "app: PASS" : `app: FAIL (${result.failed.join(", ")})`];
