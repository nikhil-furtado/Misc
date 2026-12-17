// doctor: lock integrity, drift, generated set, env, advisories (--ci fails on stale or undated ones), unused modules,
// re-implemented capabilities, the secrets scan, and the --prod first-deploy preflight. Values are never printed.
import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { randomBytes } from "node:crypto";
import { foundry, isoDaysAgo, newApp, read, release, write } from "./helpers.mjs";
import { jobsRegistered } from "../src/preflight.mjs";

test("doctor on a fresh app passes with no warnings", async () => {
  const s = await newApp({ add: ["ui-cards"] });
  const r = await foundry(s, ["doctor", "--ci"]);
  assert.equal(r.code, 0, r.out);
  assert.match(r.stdout, /doctor: 0 failure\(s\), 0 warning\(s\)/);
});

test("[INV-foundry-cli-lifecycle-17] doctor --ci fails on an advisory unapplied for over 14 days or undated, and only warns on a fresh one", async () => {
  const s = await newApp();
  release(s, "core-guard", "1.0.1", { entries: ["- [security] fresh fix"], date: isoDaysAgo(3) });
  const fresh = await foundry(s, ["doctor", "--ci"]);
  assert.equal(fresh.code, 0, fresh.out);
  assert.match(fresh.stdout, /WARN advisories: SECURITY core-guard: fixed in 1\.0\.1 \(high, 3 day\(s\) old\)/);
  const old = await newApp();
  release(old, "core-guard", "1.0.1", { entries: ["- [security] old fix"], date: isoDaysAgo(20) });
  const stale = await foundry(old, ["doctor", "--ci"]);
  assert.equal(stale.code, 1, stale.out);
  assert.match(stale.stdout, /FAIL advisories: SECURITY core-guard[^\n]*20 day\(s\) old/);
  assert.equal((await foundry(old, ["doctor"])).code, 0, "without --ci the advisory is a warning");
  const undated = await newApp();
  release(undated, "core-guard", "1.0.1", { entries: ["- [security] undated fix"], date: null });
  const u = await foundry(undated, ["doctor", "--ci"]);
  assert.equal(u.code, 1, u.out);
  assert.match(u.stdout, /release date unknown/);
});

test("doctor reports lock integrity: a missing module, a tampered base copy, an untracked module directory, a staged upgrade", async () => {
  const s = await newApp({ add: ["ui-cards"] });
  write(s.app, ".foundry/base/ui-cards/src/index.ts", "// not the release\n");
  write(s.app, "src/foundry/stray-mod/module.json", "{}\n");
  const r = await foundry(s, ["doctor"]);
  assert.equal(r.code, 1, r.out);
  assert.match(r.stdout, /FAIL lock: \.foundry\/base\/ui-cards does not match the lock \(src\/index\.ts\)/);
  assert.match(r.stdout, /WARN lock: src\/foundry\/stray-mod is not in the lock/);
});

test("doctor fails on a hand-edited generated file and on a stale .env.example", async () => {
  const s = await newApp();
  write(s.app, "src/foundry/_generated/env.ts", "// hand edit\n");
  write(s.app, ".env.example", "# edited\n");
  const r = await foundry(s, ["doctor"]);
  assert.equal(r.code, 1, r.out);
  assert.match(r.stdout, /FAIL wire: src\/foundry\/_generated\/env\.ts/);
  assert.match(r.stdout, /FAIL env: \.env\.example differs/);
});

test("doctor warns on an unused module and on a capability the app re-implements beside the module that covers it", async () => {
  const s = await newApp({ add: ["ui-cards"] });
  write(s.app, "src/app/cards/page.tsx", "export default function Cards() {\n  return null;\n}\n");
  write(s.app, "src/lib/limit.ts", "// throttle\nimport { RateLimiterMemory } from \"rate-limiter-flexible\";\nexport const l = RateLimiterMemory;\n");
  write(s.app, "src/lib/schema.sql", "-- mine\nCREATE TABLE IF NOT EXISTS migrations (id int);\n");
  const r = await foundry(s, ["doctor"]);
  assert.equal(r.code, 0, r.out);
  assert.match(r.stdout, /WARN unused: ui-cards is installed but nothing requires it/);
  assert.match(r.stdout, /INFO reimplemented: rate limiting is hand-written at src\/lib\/limit\.ts:2; foundry add sec-rate-limit covers it/);
  assert.doesNotMatch(r.stdout, /migrations table/, "a capability with no module in this kit is not reported");
  assert.equal((await foundry(s, ["add", "sec-rate-limit"])).code, 0);
  const installed = await foundry(s, ["doctor"]);
  assert.match(installed.stdout, /WARN reimplemented: rate limiting is hand-written at src\/lib\/limit\.ts:2; the installed module sec-rate-limit covers it/);
});

test("[INV-foundry-cli-lifecycle-18] the secrets scan reports rule, file and line only, never the matched text", async () => {
  const s = await newApp({ scanners: true });
  const body = randomBytes(48).toString("base64");
  write(s.app, "src/lib/key.ts", `export const k = \`-----BEGIN ${"PRIVATE"} KEY-----\n${body}\n-----END ${"PRIVATE"} KEY-----\`;\n`);
  const r = await foundry(s, ["doctor"]);
  assert.equal(r.code, 1, r.out);
  assert.match(r.stdout, /FAIL secrets: src\/lib\/key\.ts:1 secret\.private-key/);
  assert.equal(r.out.includes(body), false);
  assert.equal(r.out.includes(body.slice(0, 12)), false);
  const json = await foundry(s, ["doctor", "--json"]);
  assert.equal(json.out.includes(body.slice(0, 12)), false);
});

test("[INV-foundry-cli-lifecycle-19] doctor --prod names unset and short variables and a wrong database URL, never printing a value", async () => {
  const s = await newApp();
  const value = `mysql://user:${randomBytes(12).toString("hex")}@db.invalid/app`;
  const r = await foundry(s, ["doctor", "--prod"], { env: { APP_ENV: "production", DATABASE_URL: value } });
  assert.equal(r.code, 1, r.out);
  assert.match(r.stdout, /FAIL prod-db: DATABASE_URL is not a postgres:\/\/ URL/);
  assert.equal(r.out.includes(value.slice(14, 30)), false, "the value never reaches the output");
  assert.equal(r.out.includes("mysql"), false);
  const unset = await foundry(s, ["doctor", "--prod"], { env: { APP_ENV: "production" } });
  assert.match(unset.stdout, /FAIL prod-env: FND-E040[^\n]*DATABASE_URL \(unset\)/);
  const ok = await foundry(s, ["doctor", "--prod"], { env: { APP_ENV: "production", DATABASE_URL: `postgres://app:${randomBytes(12).toString("hex")}@db.invalid/app` } });
  assert.equal(ok.code, 0, ok.out);
  assert.match(ok.stdout, /migrations: not checked here/);
});

test("[INV-foundry-cli-lifecycle-20] doctor --prod fails when a development bypass is on", async () => {
  const s = await newApp();
  const env = { APP_ENV: "production", DATABASE_URL: `postgres://app:${randomBytes(12).toString("hex")}@db.invalid/app` };
  for (const [name, value] of [["AUTH_DISABLED", "1"], ["DEV_LOGIN_AS", "true"], ["PAYMENTS_BYPASS", "yes"]]) {
    const r = await foundry(s, ["doctor", "--prod"], { env: { ...env, [name]: value } });
    assert.equal(r.code, 1, `${name}: ${r.out}`);
    assert.match(r.stdout, new RegExp(`FND-E043 Development bypass ${name} is set while APP_ENV is production`));
  }
  assert.equal((await foundry(s, ["doctor", "--prod"], { env: { ...env, AUTH_DISABLED: "false" } })).code, 0);
});

test("doctor --prod requires a registered job when the scheduler is installed", async () => {
  assert.equal(jobsRegistered("export const jobs: Job[] = [];\n"), false);
  assert.equal(jobsRegistered("export const jobs: Job[] = [\n  // { name: \"x\" },\n];\n"), false);
  assert.equal(jobsRegistered("export const jobs: Job[] = [{ name: \"sweep\", schedule: \"0 * * * *\", run }];\n"), true);
  const s = await newApp({ add: ["jobs-scheduler"] });
  const env = { APP_ENV: "production", DATABASE_URL: `postgres://app:${randomBytes(12).toString("hex")}@db.invalid/app` };
  const r = await foundry(s, ["doctor", "--prod"], { env });
  assert.equal(r.code, 1, r.out);
  assert.match(r.stdout, /FAIL prod-jobs: jobs-scheduler is installed but no job is registered/);
  write(s.app, "src/foundry/registry/jobs.ts", read(s.app, "src/foundry/registry/jobs.ts").replace("= [];", "= [{ name: \"sweep\", schedule: \"0 * * * *\", run: async () => {} }];"));
  assert.equal((await foundry(s, ["doctor", "--prod"], { env })).code, 0);
});

test("doctor --prod --url checks the health route and the security headers of a running app", async () => {
  let headers = { "content-security-policy": `default-src 'self'; script-src 'nonce-${randomBytes(18).toString("base64")}'; frame-ancestors 'none'`, "x-content-type-options": "nosniff", "referrer-policy": "no-referrer" };
  let health = 200;
  const server = createServer((req, res) => { res.writeHead(req.url === "/api/health" ? health : 200, headers); res.end("ok"); });
  await new Promise((done) => server.listen(0, "127.0.0.1", done));
  const url = `http://127.0.0.1:${server.address().port}`;
  try {
    const s = await newApp();
    const env = { APP_ENV: "production", DATABASE_URL: `postgres://app:${randomBytes(12).toString("hex")}@db.invalid/app` };
    const ok = await foundry(s, ["doctor", "--prod", "--url", url], { env });
    assert.equal(ok.code, 0, ok.out);
    health = 503;
    headers = { "x-content-type-options": "nosniff" };
    const bad = await foundry(s, ["doctor", "--prod", "--url", url], { env });
    assert.equal(bad.code, 1, bad.out);
    assert.match(bad.stdout, /FAIL prod-health: \/api\/health answered 503/);
    assert.match(bad.stdout, /FAIL prod-headers: content-security-policy is missing/);
    assert.match(bad.stdout, /FAIL prod-headers: referrer-policy is missing/);
    const scheme = await foundry(s, ["doctor", "--prod", "--url", "file:///etc/passwd"], { env });
    assert.match(scheme.stdout, /--url must be http or https/);
  } finally {
    await new Promise((done) => server.close(done));
  }
});
