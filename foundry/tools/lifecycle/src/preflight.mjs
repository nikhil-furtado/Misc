// `foundry doctor --prod`: the first-deploy preflight of FRAMEWORK-SPEC 5.7, run in the environment it checks.
// Values are read to judge them and never printed: a finding names the variable and the reason only.
import { prodReport } from "../../apply/src/env.mjs";
import { formatFndError } from "../../cli/src/contract.mjs";

const f = (level, check, text) => ({ level, check, text });
/** A bypass flag is off only when it says so explicitly (false, 0, off, no) or is empty; any other value counts as on. */
const OFF = /^(?:|0|false|no|off)$/i;
/**
 * Development bypass flags that must be off in production, by shape: any DEV_*, DUMMY_* or MOCK_* flag, anything with
 * BYPASS in its name, an AUTH, CSRF, LOGIN or OTP switch that is DISABLED, OFF or SKIP, and DISABLE_, SKIP_ or NO_
 * followed by one of those.
 */
export const BYPASS = /^(?:(?:DEV|DUMMY|MOCK)_[A-Z0-9_]+|[A-Z0-9_]*BYPASS[A-Z0-9_]*|(?:[A-Z0-9_]*_)?(?:AUTH|CSRF|LOGIN|OTP)_(?:DISABLED?|OFF|SKIP)|(?:DISABLE|SKIP|NO)_(?:AUTH|CSRF|LOGIN|OTP)[A-Z0-9_]*|ALLOW_MOCK_[A-Z0-9_]+)$/;
/**
 * Protection switches of the inverse polarity, on when they protect: an AUTH, CSRF, LOGIN or OTP switch that is
 * ENABLED or REQUIRED, and REQUIRE_, VERIFY_ or ENFORCE_ followed by one of those. Set to an explicit false, 0, off or
 * no, the protection is off: a bypass.
 */
export const GUARD = /^(?:(?:[A-Z0-9_]*_)?(?:AUTH|CSRF|LOGIN|OTP)_(?:ENABLED|REQUIRED)|(?:REQUIRE|VERIFY|ENFORCE)_(?:[A-Z0-9_]*_)?(?:AUTH|CSRF|LOGIN|OTP)(?:_[A-Z0-9_]*)?)$/;
const EXPLICIT_OFF = /^(?:0|false|no|off)$/i;
const JOB_CALL = /\b(?:defineJob|registerJob)\s*\(/;

/** True when the app-owned jobs registry (<dest>/registry/jobs.ts) lists at least one job. */
export function jobsRegistered(text) {
  const body = /export\s+const\s+jobs\b[^=]*=\s*\[([\s\S]*)\]/.exec(String(text ?? "").replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, ""));
  return body !== null && body[1].trim() !== "";
}

/** Environment checks: required variables, APP_ENV, the database URL, dev bypasses, the scheduler. */
export function prodFindings(model, env, { installed, appTexts, jobsText = null }) {
  const out = [];
  const missing = prodReport(model, env);
  if (missing.length > 0) {
    const names = missing.map((r) => `${r.name} (${r.reason})`).join(", ");
    out.push(f("fail", "prod-env", formatFndError("FND-E040", { names }).lines.join(" ")));
  }
  if (env.APP_ENV !== "production") out.push(f("warn", "prod-env", `APP_ENV is ${env.APP_ENV === undefined ? "unset" : "not production"}: run doctor --prod where the deployed app runs, or with that environment loaded`));
  const declaresDb = installed.has("db-client") || model.roots.some((r) => [...r.manifests.values()].some((m) => (m.env ?? []).some((e) => e.name === "DATABASE_URL")));
  if (declaresDb) {
    const url = env.DATABASE_URL;
    let scheme = null;
    try { scheme = url ? new URL(url).protocol : null; } catch { scheme = "unparseable"; }
    if (!url) out.push(f("fail", "prod-db", "DATABASE_URL is unset: the app would fall back to PGlite, which is for development only"));
    else if (scheme !== "postgres:" && scheme !== "postgresql:") out.push(f("fail", "prod-db", `DATABASE_URL is not a postgres:// URL (${scheme === "unparseable" ? "it does not parse" : "another scheme"})`));
    out.push(f("info", "prod-db", "migrations: not checked here (the CLI has no database driver); run npm run db -- status against production before the first deploy"));
  }
  for (const name of Object.keys(env).filter((n) => BYPASS.test(n)).sort()) {
    if (!OFF.test(String(env[name]).trim())) out.push(f("fail", "prod-bypass", formatFndError("FND-E043", { flag: name }).lines.join(" ")));
  }
  for (const name of Object.keys(env).filter((n) => GUARD.test(n) && !BYPASS.test(n)).sort()) {
    if (EXPLICIT_OFF.test(String(env[name]).trim())) out.push(f("fail", "prod-bypass", formatFndError("FND-E043", { flag: `${name} (switched off)` }).lines.join(" ")));
  }
  if (installed.has("jobs-scheduler") && !jobsRegistered(jobsText) && !appTexts.some((t) => JOB_CALL.test(t))) {
    out.push(f("fail", "prod-jobs", "jobs-scheduler is installed but no job is registered (the jobs registry is empty): the scheduler tick would run nothing"));
  }
  return out;
}

const NEEDED_HEADERS = [
  ["content-security-policy", (v) => /'nonce-[A-Za-z0-9+/=_-]{16,}'/.test(v) ? null : "has no nonce"],
  ["x-content-type-options", (v) => (/nosniff/i.test(v) ? null : "is not nosniff")],
  ["referrer-policy", () => null],
];

async function fetchWithin(url, ms) {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), ms);
  try {
    return await fetch(url, { redirect: "manual", signal: ctl.signal, headers: { "user-agent": "foundry-doctor" } });
  } finally {
    clearTimeout(timer);
  }
}

/** --url: the health route answers 200 and the home page sends the security headers. http and https only. */
export async function urlFindings(base, healthPath, { timeoutMs = 10_000, fetcher = fetchWithin } = {}) {
  let root;
  try { root = new URL(base); } catch { return [f("fail", "prod-url", "--url is not a URL")]; }
  if (root.protocol !== "https:" && root.protocol !== "http:") return [f("fail", "prod-url", "--url must be http or https")];
  if (!healthPath.startsWith("/")) return [f("fail", "prod-url", "--health must start with /")];
  const out = [];
  const health = new URL(healthPath, root);
  try {
    const r = await fetcher(health.href, timeoutMs);
    if (r.status !== 200) out.push(f("fail", "prod-health", `${health.pathname} answered ${r.status}: the health route must answer 200 only when the database is up`));
  } catch (err) {
    out.push(f("fail", "prod-health", `${health.pathname} did not answer within ${timeoutMs / 1000} s (${err.name === "AbortError" ? "timeout" : "connection failed"})`));
  }
  try {
    const r = await fetcher(root.href, timeoutMs);
    for (const [name, judge] of NEEDED_HEADERS) {
      const v = r.headers.get(name);
      const why = v === null ? "is missing" : judge(v);
      if (why) out.push(f("fail", "prod-headers", `${name} ${why} on ${root.pathname}`));
    }
    if (root.protocol === "https:" && r.headers.get("strict-transport-security") === null) out.push(f("fail", "prod-headers", `strict-transport-security is missing on ${root.pathname}`));
    if (r.headers.get("x-frame-options") === null && !/frame-ancestors/.test(r.headers.get("content-security-policy") ?? "")) out.push(f("fail", "prod-headers", "neither frame-ancestors nor x-frame-options is set"));
  } catch (err) {
    out.push(f("fail", "prod-headers", `${root.pathname} did not answer (${err.name === "AbortError" ? "timeout" : "connection failed"})`));
  }
  return out;
}
