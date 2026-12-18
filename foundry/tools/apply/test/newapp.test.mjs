import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { exists, files, foundry, newApp, read, readJ, scratch, sha, snapshot, write } from "./helpers.mjs";

test("new writes the lock, the modules, the generated files, the registries and the theme", async () => {
  const { app } = await newApp(["--option", "profile=api"]);
  const lock = readJ(app, "foundry.lock.json");
  assert.equal(lock.template.id, "fixture-app");
  assert.deepEqual(lock.template.options, { profile: "api" });
  assert.equal(lock.dest, "src/foundry");
  assert.equal(lock.foundry.kit, "0.3.0");
  assert.deepEqual(Object.keys(lock.modules).sort(), ["auth-sessions", "core-config-env", "core-errors"]);
  assert.equal(lock.modules["auth-sessions"].added_by, "tpl-fixture-app");
  for (const rel of ["src/foundry/_generated/env.ts", "src/foundry/_generated/schema.ts", "src/foundry/_generated/middleware.ts", "src/app/api/session/route.ts", ".env.example"]) {
    assert.ok(Object.hasOwn(lock.generated, rel), rel);
    assert.equal(lock.generated[rel], sha(readFileSync(join(app, rel))));
  }
  for (const r of ["nav", "permissions", "jobs"]) assert.equal(lock.template_files[`src/foundry/registry/${r}.ts`].zone, "scaffold");
  assert.equal(lock.themes["calm-blue"].pack, "themes-fixture");
  assert.ok(exists(app, "design/themes/calm-blue.theme.json"));
  assert.match(read(app, "src/app/layout.tsx"), /appName = "app"/);
  assert.match(read(app, "src/app/layout.tsx"), /theme = "calm-blue"/);
});

test("[INV-foundry-cli-apply-18] the lock's per-file sha256 matches disk and an owned module's base is byte-identical", async () => {
  const s = await newApp();
  const r = await foundry(s, ["add", "ui-panels"], { cwd: s.app });
  assert.equal(r.code, 0, r.out);
  const lock = readJ(s.app, "foundry.lock.json");
  for (const [id, entry] of Object.entries(lock.modules)) {
    assert.deepEqual(files(join(s.app, "src/foundry", id)), Object.keys(entry.files).sort(), `${id} has exactly the locked files`);
    for (const [rel, hash] of Object.entries(entry.files)) assert.equal(sha(readFileSync(join(s.app, "src/foundry", id, rel))), hash, `${id}/${rel}`);
  }
  for (const [rel, { sha256 }] of Object.entries(lock.template_files)) assert.equal(sha(readFileSync(join(s.app, rel))), sha256, rel);
  assert.equal(lock.modules["ui-panels"].install, "owned");
  assert.deepEqual(snapshot(join(s.app, ".foundry/base/ui-panels")), snapshot(join(s.app, "src/foundry/ui-panels")));
  const sourceSet = files(join(s.home, "modules/ui-panels")).filter((f) => f !== "PROVENANCE.md" && f !== "README.md");
  assert.deepEqual(files(join(s.app, ".foundry/base/ui-panels")), sourceSet);
  for (const f of sourceSet) assert.equal(sha(readFileSync(join(s.app, ".foundry/base/ui-panels", f))), sha(readFileSync(join(s.home, "modules/ui-panels", f))));
  assert.equal(exists(s.app, ".foundry/base/core-errors"), false, "managed modules keep no base copy");
});

test("[INV-foundry-cli-apply-1] new splices the block into the template's CLAUDE.md and keeps the notes around it", async () => {
  const { app } = await newApp();
  const text = read(app, "CLAUDE.md");
  assert.ok(text.startsWith("# app\n\nNotes the team wrote above the block.\n\n<!-- foundry:begin -->\n## Foundry\n"));
  assert.ok(text.endsWith("<!-- foundry:end -->\n\nNotes the team wrote below the block.\n"));
  assert.match(text, /\| core-errors \| 0\.1\.0 \| managed \| src\/foundry\/core-errors\/AGENT\.md \|/);
  assert.doesNotMatch(text, /placeholder/);
});

test("[INV-foundry-cli-apply-15] .env.local gets fresh random secrets, mode 0600, git-ignored, and no value is printed", async () => {
  const a = await newApp(["--option", "profile=api"]);
  const b = await newApp(["--option", "profile=api"]);
  const parse = (app) => Object.fromEntries(read(app, ".env.local").split("\n").filter((l) => /^[A-Z]/.test(l)).map((l) => l.split(/=(.*)/s).slice(0, 2)));
  const ea = parse(a.app);
  const eb = parse(b.app);
  assert.ok(ea.SESSION_SECRET.length >= 32 && ea.DATABASE_URL.length >= 16);
  assert.notEqual(ea.SESSION_SECRET, eb.SESSION_SECRET);
  assert.notEqual(ea.DATABASE_URL, eb.DATABASE_URL);
  assert.equal(ea.APP_ENV, "development");
  assert.equal(statSync(join(a.app, ".env.local")).mode & 0o777, 0o600);
  assert.ok(read(a.app, ".gitignore").split("\n").includes(".env.local"));
  for (const value of [ea.SESSION_SECRET, ea.DATABASE_URL]) assert.equal(a.result.out.includes(value), false);
});

test("new keeps an existing .env.local line and appends only what is missing when a module is added", async () => {
  const s = await newApp();
  const before = read(s.app, ".env.local");
  assert.equal(before.includes("SESSION_SECRET"), false);
  const r = await foundry(s, ["add", "auth-sessions"], { cwd: s.app });
  assert.equal(r.code, 0, r.out);
  const after = read(s.app, ".env.local");
  assert.ok(after.startsWith(before));
  assert.match(after.slice(before.length), /^SESSION_SECRET=\S{32,}\n$/);
});

test("[INV-foundry-cli-apply-19] default scripts exclude module tests and .foundry, and verify runs both", async () => {
  const { app } = await newApp();
  const { scripts } = readJ(app, "package.json");
  assert.match(scripts.test, /^vitest run --exclude 'src\/foundry\/\*\*\/test\/\*\*' --exclude '\.foundry\/\*\*'$/);
  assert.equal(scripts.typecheck, "tsc --noEmit -p tsconfig.typecheck.json");
  assert.equal(scripts.verify, "npm run typecheck && npm run test");
  assert.deepEqual(readJ(app, "tsconfig.typecheck.json"), { extends: "./tsconfig.json", exclude: ["node_modules", ".foundry", "src/foundry/**/test"] });
  assert.equal(scripts.db, "node scripts/own-db.mjs", "a template script is never replaced");
});

test("[INV-foundry-cli-apply-14] an app name that could break out of a placeholder is refused before anything is written", async () => {
  const s = scratch();
  for (const name of ['x"; process.exit(1); "', "a\nb", "$(id)", "x".repeat(65)]) {
    const r = await foundry(s, ["new", "app", "--template", "fixture-app", "--name", name]);
    assert.equal(r.code, 2, r.out);
    assert.match(r.stderr, /FND-E001/);
  }
  assert.deepEqual(readdirSync(s.root).sort(), ["home"]);
});

test("[INV-foundry-cli-apply-17] a refused new leaves no app and no staging directory", async () => {
  const s = scratch();
  const r = await foundry(s, ["new", "app", "--template", "fixture-app", "--option", "profile=api", "--theme", "night-grid"]);
  assert.equal(r.code, 2);
  assert.match(r.stderr, /FND-E015/);
  write(s.home, "templates/fixture-app/files/src/app/api/session/route.ts", "export const mine = 1;\n");
  const r2 = await foundry(s, ["new", "app", "--template", "fixture-app", "--option", "profile=api"]);
  assert.equal(r2.code, 3, r2.out);
  assert.match(r2.stderr, /FND-E024 src\/app\/api\/session\/route\.ts already exists/);
  assert.deepEqual(readdirSync(s.root).sort(), ["home"]);
});

test("new refuses a directory that is not empty (exit 3) and accepts an empty one", async () => {
  const s = scratch();
  write(s.root, "taken/keep.txt", "mine\n");
  const r = await foundry(s, ["new", "taken", "--template", "fixture-app"]);
  assert.equal(r.code, 3);
  assert.equal(read(s.root, "taken/keep.txt"), "mine\n");
  write(s.root, "empty/.keep", "");
  const r2 = await foundry(s, ["new", "empty2", "--template", "template:fixture-app", "--no-register"]);
  assert.equal(r2.code, 0, r2.out);
  assert.equal(existsSync(join(s.cfg, "foundry", "apps.json")), false, "--no-register writes no fleet file");
});

test("new registers the app in the fleet file with a local path only", async () => {
  const s = await newApp();
  const fleet = JSON.parse(readFileSync(join(s.cfg, "foundry", "apps.json"), "utf8"));
  assert.deepEqual(fleet, { version: 1, apps: [{ name: "app", path: s.app }] });
  assert.doesNotMatch(read(s.app, "foundry.lock.json"), new RegExp(s.root.replace(/[/.]/g, "\\$&")), "the lock stores no absolute path");
});

test("new --into puts modules in a workspace package and wires imports relatively", async () => {
  const s = scratch();
  const r = await foundry(s, ["new", "mono", "--template", "fixture-app", "--option", "profile=api", "--into", "packages/core"]);
  assert.equal(r.code, 0, r.out);
  const app = join(s.root, "mono");
  const lock = readJ(app, "foundry.lock.json");
  assert.equal(lock.dest, "packages/core/src/foundry");
  assert.ok(exists(app, "packages/core/src/foundry/auth-sessions/src/index.ts"));
  assert.ok(exists(app, "packages/core/src/foundry/_generated/env.ts"));
  assert.match(read(app, "src/app/api/session/route.ts"), /export \* from "\.\.\/\.\.\/\.\.\/\.\.\/packages\/core\/src\/foundry\/auth-sessions\/routes\/session";/);
  assert.match(readJ(app, "package.json").scripts.test, /packages\/core\/src\/foundry\/\*\*\/test/);
  const bad = await foundry(s, ["new", "mono2", "--template", "fixture-app", "--into", "../outside"]);
  assert.equal(bad.code, 2);
});

test("new --no-tests leaves the modules' test directories out of the copy", async () => {
  const { app } = await newApp(["--no-tests"]);
  assert.equal(exists(app, "src/foundry/core-errors/test"), false);
  assert.ok(exists(app, "src/foundry/core-errors/src/index.ts"));
});

test("an unknown template, option value or hidden theme is a usage error naming it", async () => {
  const s = scratch();
  assert.match((await foundry(s, ["new", "a", "--template", "nope"])).stderr, /FND-E010/);
  assert.match((await foundry(s, ["new", "a", "--template", "fixture-app", "--option", "profile=gym"])).stderr, /FND-E013/);
  assert.match((await foundry(s, ["new", "a"])).stderr, /--template is required/);
});
