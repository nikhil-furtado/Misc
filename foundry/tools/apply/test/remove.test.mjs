import test from "node:test";
import assert from "node:assert/strict";
import { exists, foundry, newApp, read, readJ, snapshot, write } from "./helpers.mjs";

test("[INV-foundry-cli-apply-7] remove refuses with exit 3 while another installed module requires the module", async () => {
  const s = await newApp(["--option", "profile=api"]);
  const before = snapshot(s.app);
  const r = await foundry(s, ["remove", "core-errors"], { cwd: s.app });
  assert.equal(r.code, 3, r.out);
  assert.match(r.stderr, /FND-E023 Cannot remove core-errors: it is required by auth-sessions\./);
  assert.deepEqual(snapshot(s.app), before);
});

test("[INV-foundry-cli-apply-8] remove never deletes a hand-edited or hand-added file without --force", async () => {
  const s = await newApp(["--option", "profile=api"]);
  write(s.app, "src/foundry/auth-sessions/src/index.ts", "export const edited = true;\n");
  const before = snapshot(s.app);
  const r = await foundry(s, ["remove", "auth-sessions"], { cwd: s.app });
  assert.equal(r.code, 3, r.out);
  assert.match(r.stderr, /FND-E021 Managed file src\/foundry\/auth-sessions\/src\/index\.ts of auth-sessions differs/);
  assert.match(r.stdout, /src\/foundry\/auth-sessions\/src\/index\.ts \(edited\)/);
  assert.deepEqual(snapshot(s.app), before);
  write(s.app, "src/foundry/auth-sessions/src/index.ts", read(s.home, "modules/auth-sessions/src/index.ts"));
  write(s.app, "src/foundry/auth-sessions/notes.md", "mine\n");
  const extra = await foundry(s, ["remove", "auth-sessions"], { cwd: s.app });
  assert.equal(extra.code, 3);
  assert.match(extra.stdout, /notes\.md \(not installed by foundry\)/);
  assert.ok(exists(s.app, "src/foundry/auth-sessions/notes.md"));
  const forced = await foundry(s, ["remove", "auth-sessions", "--force"], { cwd: s.app });
  assert.equal(forced.code, 0, forced.out);
  assert.equal(exists(s.app, "src/foundry/auth-sessions"), false);
});

test("remove deletes the module, its lock entry, its scripts and its route stub, keeps tables and says so", async () => {
  const s = await newApp(["--option", "profile=api"]);
  const r = await foundry(s, ["remove", "auth-sessions"], { cwd: s.app });
  assert.equal(r.code, 0, r.out);
  const lock = readJ(s.app, "foundry.lock.json");
  assert.equal(Object.hasOwn(lock.modules, "auth-sessions"), false);
  assert.equal(exists(s.app, "src/foundry/auth-sessions"), false);
  assert.equal(exists(s.app, "src/app/api/session/route.ts"), false);
  assert.equal(Object.hasOwn(lock.generated, "src/app/api/session/route.ts"), false);
  assert.equal(Object.hasOwn(readJ(s.app, "package.json").scripts, "sessions:purge"), false);
  assert.match(r.stdout, /tables left in the database: auth_sessions, auth_reset_tokens; applied migrations and data are not touched/);
  assert.match(r.stdout, /dependencies no installed module uses any more \(left in package\.json\): drizzle-orm, fixture-dev-tool, postgres/);
  assert.equal(readJ(s.app, "package.json").dependencies["drizzle-orm"], "0.45.2");
  assert.doesNotMatch(read(s.app, ".env.example"), /SESSION_SECRET/);
  assert.doesNotMatch(read(s.app, "CLAUDE.md"), /auth-sessions/);
  assert.equal((await foundry(s, ["wire", "--check"], { cwd: s.app })).code, 0);
});

test("remove keeps an edited stale route stub and a script the app changed", async () => {
  const s = await newApp(["--option", "profile=api"]);
  const pkg = read(s.app, "package.json").replace("--older-than 30", "--older-than 7");
  write(s.app, "package.json", pkg);
  write(s.app, "src/app/api/session/route.ts", `${read(s.app, "src/app/api/session/route.ts")}// app edit\n`);
  const r = await foundry(s, ["remove", "auth-sessions"], { cwd: s.app });
  assert.equal(r.code, 0, r.out);
  assert.ok(exists(s.app, "src/app/api/session/route.ts"));
  assert.match(r.stdout, /kept src\/app\/api\/session\/route\.ts/);
  assert.equal(readJ(s.app, "package.json").scripts["sessions:purge"], "node src/foundry/auth-sessions/bin/purge.mjs --older-than 7");
  assert.match(r.stdout, /scripts kept \(edited since add\): sessions:purge/);
});

test("remove of an owned module also removes its base copy; an unknown id is FND-E010", async () => {
  const s = await newApp();
  assert.equal((await foundry(s, ["add", "ui-panels"], { cwd: s.app })).code, 0);
  assert.ok(exists(s.app, ".foundry/base/ui-panels/src/index.ts"));
  assert.equal((await foundry(s, ["remove", "ui-panels"], { cwd: s.app })).code, 0);
  assert.equal(exists(s.app, ".foundry/base/ui-panels"), false);
  const unknown = await foundry(s, ["remove", "ui-panels"], { cwd: s.app });
  assert.equal(unknown.code, 2);
  assert.match(unknown.stderr, /FND-E010/);
});
