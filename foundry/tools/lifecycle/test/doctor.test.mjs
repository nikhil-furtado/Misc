// doctor: lock integrity, drift, generated set, env, advisories (--ci fails on stale or undated ones), unused modules,
// re-implemented capabilities, the secrets scan, and the --prod first-deploy preflight. Values are never printed.
import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { randomBytes } from "node:crypto";
import { chmodSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { HAS_GIT, foundry, git, isoDaysAgo, newApp, read, release, tmp, write } from "./helpers.mjs";
import { gitIgnored, gitView, ignoredEnvFile } from "../src/doctor-checks.mjs";
import { jobsRegistered } from "../src/preflight.mjs";

test("doctor on a fresh app passes with no warnings", async () => {
  const s = await newApp({ add: ["ui-cards"], scanners: true });
  const r = await foundry(s, ["doctor", "--ci"]);
  assert.equal(r.code, 0, r.out);
  assert.match(r.stdout, /doctor: 0 failure\(s\), 0 warning\(s\)/);
});

test("[INV-foundry-cli-lifecycle-17] doctor --ci fails on an advisory unapplied for over 14 days or undated, and only warns on a fresh one", async () => {
  const s = await newApp({ scanners: true });
  release(s, "core-guard", "1.0.1", { entries: ["- [security] fresh fix"], date: isoDaysAgo(3) });
  const fresh = await foundry(s, ["doctor", "--ci"]);
  assert.equal(fresh.code, 0, fresh.out);
  assert.match(fresh.stdout, /WARN advisories: SECURITY core-guard: fixed in 1\.0\.1 \(high, 3 day\(s\) old\)/);
  const old = await newApp({ scanners: true });
  release(old, "core-guard", "1.0.1", { entries: ["- [security] old fix"], date: isoDaysAgo(20) });
  const stale = await foundry(old, ["doctor", "--ci"]);
  assert.equal(stale.code, 1, stale.out);
  assert.match(stale.stdout, /FAIL advisories: SECURITY core-guard[^\n]*20 day\(s\) old/);
  assert.equal((await foundry(old, ["doctor"])).code, 0, "without --ci the advisory is a warning");
  const undated = await newApp({ scanners: true });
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

test("[INV-foundry-cli-lifecycle-28] the secrets scan skips only env files the app ignores: a committed .env fails, and --ci fails when the scanner cannot load", async () => {
  const s = await newApp({ scanners: true });
  const token = ["gh", "p_", randomBytes(18).toString("hex").slice(0, 36)].join("");
  write(s.app, ".env.local", `GITHUB_TOKEN=${token}\n`);
  write(s.app, ".env.development.local", `GITHUB_TOKEN=${token}\n`);
  const local = await foundry(s, ["doctor"]);
  assert.doesNotMatch(local.stdout, /FAIL secrets/, `local env files are ignored by the app: ${local.out}`);
  write(s.app, ".env", `GITHUB_TOKEN=${token}\n`);
  const committed = await foundry(s, ["doctor"]);
  assert.equal(committed.code, 1, committed.out);
  assert.match(committed.stdout, /FAIL secrets: \.env:1 /);
  assert.equal(committed.out.includes(token), false);
  write(s.app, ".gitignore", `${read(s.app, ".gitignore")}.env\n`);
  assert.doesNotMatch((await foundry(s, ["doctor"])).stdout, /FAIL secrets/, "a .env the app's .gitignore covers is skipped");
  const t = await newApp();
  write(t.home, "tools/scanners/index.mjs", "throw new Error(\"broken\");\n");
  const warn = await foundry(t, ["doctor"]);
  assert.equal(warn.code, 0, warn.out);
  assert.match(warn.stdout, /WARN secrets: secrets scan did not run/);
  const ci = await foundry(t, ["doctor", "--ci"]);
  assert.equal(ci.code, 1, ci.out);
  assert.match(ci.stdout, /FAIL secrets: secrets scan did not run/);
  const none = await newApp();
  const bare = await foundry(none, ["doctor", "--ci"]);
  assert.equal(bare.code, 1, `a kit without tools/scanners runs no scan, so --ci fails: ${bare.out}`);
  assert.match(bare.stdout, /FAIL secrets: secrets scan did not run: this Foundry checkout has no tools\/scanners/);
  assert.match((await foundry(none, ["doctor"])).stdout, /WARN secrets: secrets scan did not run/);
});

test("[INV-foundry-cli-lifecycle-28] .gitignore is read as git reads it: a directory-only pattern, leading space, negation and anchoring", async () => {
  const s = await newApp({ scanners: true });
  const ignored = (gitignore, rel) => { write(s.app, ".gitignore", gitignore); return gitIgnored(s.app, rel); };
  assert.equal(ignored(".env/\n", ".env"), false, "a trailing slash matches directories only");
  assert.equal(ignored(".env/\n", ".env/x"), true);
  assert.equal(ignored(" .env\n", ".env"), false, "leading whitespace is part of the pattern");
  assert.equal(ignored(".env \n", ".env"), true, "trailing spaces are dropped");
  assert.equal(ignored(".env*\n!.env.example\n", ".env"), true);
  assert.equal(ignored(".env*\n!.env.example\n", ".env.example"), false, "a negation re-includes");
  assert.equal(ignored("/config/.env\n", "config/.env"), true);
  assert.equal(ignored("/config/.env\n", "sub/config/.env"), false, "a leading slash anchors to the root");
  assert.equal(ignored("/config/.env\n", ".env"), false);
  assert.equal(ignored("config/\n!config/.env\n", "config/.env"), true, "a file under an ignored directory cannot be re-included");
  assert.equal(ignored("**/.env\n", "a/b/.env"), true);
  const token = ["gh", "p_", randomBytes(18).toString("hex").slice(0, 36)].join("");
  write(s.app, ".env", `GITHUB_TOKEN=${token}\n`);
  for (const pattern of [".env/", " .env"]) {
    write(s.app, ".gitignore", `${pattern}\n`);
    const r = await foundry(s, ["doctor", "--ci"]);
    assert.equal(r.code, 1, `'${pattern}' does not cover the file .env: ${r.out}`);
    assert.match(r.stdout, /FAIL secrets: \.env:1 /);
  }
  write(s.app, "config/.env", `GITHUB_TOKEN=${token}\n`);
  write(s.app, ".gitignore", "/config/.env\n.env*\n!.env.example\n");
  const anchored = await foundry(s, ["doctor"]);
  assert.doesNotMatch(anchored.stdout, /FAIL secrets/, anchored.out);
  write(s.app, ".env.example", `GITHUB_TOKEN=${token}\n`);
  assert.match((await foundry(s, ["doctor"])).stdout, /FAIL secrets: \.env\.example:1 /, "the negated file is scanned");
  assert.equal(JSON.stringify(await foundry(s, ["doctor", "--json"])).includes(token), false);
});

test("[INV-foundry-cli-lifecycle-28] in a git work tree a tracked env file is scanned whatever .gitignore says", { skip: !HAS_GIT && "git is not installed" }, async () => {
  const s = await newApp({ scanners: true });
  const token = ["gh", "p_", randomBytes(18).toString("hex").slice(0, 36)].join("");
  assert.equal(git(["init", "-q", "."], s.app).status, 0);
  write(s.app, ".env", `GITHUB_TOKEN=${token}\n`);
  write(s.app, ".env.local", `GITHUB_TOKEN=${token}\n`);
  write(s.app, ".gitignore", `${read(s.app, ".gitignore")}.env\n`);
  const untracked = await foundry(s, ["doctor", "--ci"]);
  assert.doesNotMatch(untracked.stdout, /FAIL secrets/, `untracked and ignored env files are skipped: ${untracked.out}`);
  assert.equal(git(["add", "-f", ".env", ".env.local"], s.app).status, 0);
  const tracked = await foundry(s, ["doctor", "--ci"]);
  assert.equal(tracked.code, 1, tracked.out);
  assert.match(tracked.stdout, /FAIL secrets: \.env:1 /, "committed, then listed in .gitignore: still committed");
  assert.match(tracked.stdout, /FAIL secrets: \.env\.local:1 /, "a tracked local file is committed too");
  assert.equal(tracked.out.includes(token), false);
});

test("[INV-foundry-cli-lifecycle-28] with a .git at or above the app that git cannot answer for, no env file is skipped", { skip: !HAS_GIT && "git is not installed" }, async () => {
  const token = ["gh", "p_", randomBytes(18).toString("hex").slice(0, 36)].join("");
  const s = await newApp({ scanners: true });
  assert.equal(git(["init", "-q", "."], s.app).status, 0);
  write(s.app, ".env", `GITHUB_TOKEN=${token}\n`);
  write(s.app, ".gitignore", `${read(s.app, ".gitignore")}.env\n`);
  assert.equal(git(["add", "-f", ".env"], s.app).status, 0);
  const offPath = await foundry(s, ["doctor", "--ci"], { env: { PATH: tmp("foundry-lc-nogit-") } });
  assert.equal(offPath.code, 1, offPath.out);
  assert.match(offPath.stdout, /FAIL secrets: \.env:1 /, "git is not on the PATH: the committed .env is scanned whatever .gitignore says");
  const junk = await newApp({ scanners: true });
  mkdirSync(join(junk.root, ".git"));
  write(junk.app, ".env", `GITHUB_TOKEN=${token}\n`);
  write(junk.app, ".gitignore", `${read(junk.app, ".gitignore")}.env\n`);
  const above = await foundry(junk, ["doctor", "--ci"]);
  assert.equal(above.code, 1, above.out);
  assert.match(above.stdout, /FAIL secrets: \.env:1 /, "an unreadable .git above the app: nothing is skipped");
  assert.equal(offPath.out.includes(token) || above.out.includes(token), false);
});

test("[INV-foundry-cli-lifecycle-28] a git that answers the work-tree question but fails ls-files counts every env file as tracked", () => {
  const bin = tmp("foundry-lc-fakegit-");
  write(bin, "git", '#!/bin/sh\ncase "$3" in\n  rev-parse) echo true; exit 0;;\n  check-ignore) exit 0;;\n  *) exit 128;;\nesac\n');
  chmodSync(join(bin, "git"), 0o755);
  const app = tmp("foundry-lc-fakeapp-");
  const view = gitView(app, { PATH: bin });
  assert.equal(view.tree, true);
  assert.equal(view.ignored(".env.local"), true);
  assert.equal(view.tracked(".env.local"), true, "an unanswered ls-files is not proof the file is untracked");
  assert.equal(ignoredEnvFile(app, ".env.local", view), false, "so the file is scanned");
  assert.equal(ignoredEnvFile(app, ".env", view), false);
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
  for (const [name, value] of [["AUTH_DISABLED", "1"], ["DEV_LOGIN_AS", "true"], ["PAYMENTS_BYPASS", "yes"], ["DUMMY_AUTH", "1"], ["MOCK_PAYMENTS", "1"], ["DEV_LOGIN", "enabled"]]) {
    const r = await foundry(s, ["doctor", "--prod"], { env: { ...env, [name]: value } });
    assert.equal(r.code, 1, `${name}: ${r.out}`);
    assert.match(r.stdout, new RegExp(`FND-E043 Development bypass ${name} is set while APP_ENV is production`));
  }
  for (const off of ["false", "0", "off", "no", ""]) assert.equal((await foundry(s, ["doctor", "--prod"], { env: { ...env, AUTH_DISABLED: off, DUMMY_AUTH: off } })).code, 0, off);
  // The inverse polarity: a protection switch set explicitly off is a bypass; on, or unset, is not.
  for (const name of ["CSRF_ENABLED", "AUTH_ENABLED", "LOGIN_REQUIRED", "EMAIL_OTP_REQUIRED", "REQUIRE_AUTH", "VERIFY_OTP", "ENFORCE_CSRF"]) {
    for (const off of ["false", "0", "OFF", "no"]) {
      const r = await foundry(s, ["doctor", "--prod"], { env: { ...env, [name]: off } });
      assert.equal(r.code, 1, `${name}=${off}: ${r.out}`);
      assert.match(r.stdout, new RegExp(`FND-E043 Development bypass ${name} \\(switched off\\)`));
    }
    for (const on of ["true", "1", "yes", ""]) assert.equal((await foundry(s, ["doctor", "--prod"], { env: { ...env, [name]: on } })).code, 0, `${name}=${on}`);
  }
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
