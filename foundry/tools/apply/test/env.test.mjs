import test from "node:test";
import assert from "node:assert/strict";
import { cli, foundry, newApp, read, write } from "./helpers.mjs";

const secretOf = (n) => ["v", "a", "l"].join("").repeat(n);

test("[INV-foundry-cli-apply-2] env --prod lists exactly the required variables that are unset, by name only", async () => {
  const s = await newApp(["--option", "profile=api"]);
  const planted = `${secretOf(20)}-planted`;
  const r = cli(s, ["env", "--prod"], { cwd: s.app, env: { SESSION_SECRET: planted, APP_URL: "https://example.invalid" } });
  assert.equal(r.code, 1, r.out);
  const names = r.stdout.trim().split("\n").map((l) => l.split("  ")[1]);
  assert.deepEqual(names, ["APP_ENV", "DATABASE_URL"]);
  assert.match(r.stdout, /core-config-env {2}DATABASE_URL {2}unset {2}Postgres connection string\./);
  assert.match(r.stderr, /FND-E040 Required variables are missing or still placeholders: APP_ENV, DATABASE_URL\./);
  assert.equal(r.out.includes(planted), false);
  const list = cli(s, ["env"], { cwd: s.app, env: { SESSION_SECRET: planted } });
  assert.equal(list.code, 0);
  assert.match(list.stdout, /auth-sessions {2}SESSION_SECRET {2}required secret {2}set/);
  assert.equal(list.out.includes(planted), false);
  const json = cli(s, ["env", "--prod", "--json"], { cwd: s.app, env: { SESSION_SECRET: planted } });
  assert.equal(json.out.includes(planted), false);
  assert.deepEqual(JSON.parse(json.stdout).missing.map((m) => m.name), ["APP_ENV", "DATABASE_URL"]);
});

test("[INV-foundry-cli-apply-4] env --prod fails closed: a placeholder or a short secret counts as missing", async () => {
  const s = await newApp(["--option", "profile=api"]);
  const env = { APP_ENV: "production", DATABASE_URL: "CHANGE_ME_DATABASE_URL", SESSION_SECRET: secretOf(5) };
  const r = await foundry(s, ["env", "--prod"], { cwd: s.app, env });
  assert.equal(r.code, 1, r.out);
  assert.match(r.stdout, /DATABASE_URL {2}placeholder/);
  assert.match(r.stdout, /SESSION_SECRET {2}shorter than 32/);
  assert.equal(r.out.includes(secretOf(5)), false);
  const ready = await foundry(s, ["env", "--prod"], { cwd: s.app, env: { ...env, DATABASE_URL: `postgres://db.invalid/${secretOf(4)}`, SESSION_SECRET: secretOf(12) } });
  assert.equal(ready.code, 0, ready.out);
  assert.match(ready.stdout, /every variable required in production is set/);
});

test("[INV-foundry-cli-apply-3] .env.example holds CHANGE_ME placeholders only, never a default", async () => {
  const s = await newApp(["--option", "profile=api"]);
  const text = read(s.app, ".env.example");
  const assignments = text.split("\n").filter((l) => /^[A-Z]/.test(l));
  assert.deepEqual(assignments, ["APP_ENV=CHANGE_ME_APP_ENV", "DATABASE_URL=CHANGE_ME_DATABASE_URL", "APP_URL=CHANGE_ME_APP_URL", "SESSION_SECRET=CHANGE_ME_SESSION_SECRET"]);
  assert.equal(text.includes("localhost"), false);
  assert.doesNotMatch(text, /=development/);
  assert.match(text, /# Signs the session cookie\. \(required, secret, min 32 chars\)/);
});

test("env --check passes on a fresh app and fails (exit 1) on a stale .env.example or an unowned variable", async () => {
  const s = await newApp(["--option", "profile=api"]);
  assert.equal((await foundry(s, ["env", "--check"], { cwd: s.app })).code, 0);
  write(s.app, ".env.example", `${read(s.app, ".env.example")}EXTRA=1\n`);
  const stale = await foundry(s, ["env", "--check"], { cwd: s.app });
  assert.equal(stale.code, 1);
  assert.match(stale.stderr, /FND-E042 \.env\.example is out of date/);
  assert.equal((await foundry(s, ["wire"], { cwd: s.app })).code, 0);
  assert.equal((await foundry(s, ["remove", "auth-sessions"], { cwd: s.app })).code, 0);
  assert.equal((await foundry(s, ["env", "--check"], { cwd: s.app })).code, 0);
  const both = await foundry(s, ["env", "--check", "--prod"], { cwd: s.app });
  assert.equal(both.code, 2);
});

test("env --check reports a used variable with no installed owner", async () => {
  const s = await newApp(["--option", "profile=api"]);
  assert.equal((await foundry(s, ["remove", "auth-sessions"], { cwd: s.app })).code, 0);
  assert.equal((await foundry(s, ["add", "auth-sessions"], { cwd: s.app })).code, 0);
  const path = "src/foundry/auth-sessions/module.json";
  const m = JSON.parse(read(s.app, path));
  m.uses_env = ["DATABASE_URL", "MISSING_OWNER"];
  write(s.app, path, JSON.stringify(m));
  const r = await foundry(s, ["env", "--check"], { cwd: s.app });
  assert.equal(r.code, 1);
  assert.match(r.stdout, /MISSING_OWNER used by auth-sessions has no installed owner/);
});
