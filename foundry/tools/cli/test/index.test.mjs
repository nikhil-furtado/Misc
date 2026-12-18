// foundry index: deterministic generated files, --check, advisories, receipts, and the catalog hook.
import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { copyHome, inProc, readJ, snapshot, write } from "./helpers.mjs";
import { advisoriesOf } from "../src/index-cmd.mjs";

const text = (home, rel) => readFileSync(join(home, rel), "utf8");

test("[INV-foundry-cli-core-18] index is deterministic: a second run writes nothing and the bytes match", async () => {
  const home = copyHome();
  const first = await inProc(["index"], { home });
  assert.equal(first.code, 0, first.stderr);
  const bytes = { registry: text(home, "registry.json"), catalog: text(home, "CATALOG.md") };
  const snap = snapshot(home);
  const second = await inProc(["index"], { home });
  assert.match(second.stdout, /0 changed/);
  assert.deepEqual(snapshot(home), snap);
  assert.equal(text(home, "registry.json"), bytes.registry);
  assert.ok(!/\d{4}-\d{2}-\d{2}T\d{2}:/.test(bytes.registry + bytes.catalog), "no timestamps in generated files");
  const other = copyHome();
  await inProc(["index"], { home: other });
  assert.equal(text(other, "registry.json"), bytes.registry, "the same sources give the same bytes in another directory");
  assert.ok(!bytes.registry.includes(home), "no absolute paths in registry.json");
  const reg = JSON.parse(bytes.registry);
  assert.deepEqual(Object.keys(reg.modules), [...Object.keys(reg.modules)].sort());
  assert.equal(reg.counts.modules, 10);
  assert.equal(reg.modules["auth-sessions"].db_prefix, "auth_");
  assert.deepEqual(reg.env.SESSION_SECRET, { owner: "auth-sessions", required: true, secret: true, min_length: 32 });
  assert.deepEqual(reg.capabilities["auth.session"].providers, ["auth-sessions", "auth-sessions-alt"]);
  assert.equal(reg.table_prefixes.auth_, "auth-sessions");
  assert.match(bytes.catalog, /^### auth \(2\)$/m);
});

test("content_hash tracks the copy set and the closure but not PROVENANCE.md or a PINS-REQUEST.json", async () => {
  const home = copyHome();
  await inProc(["index"], { home });
  const base = JSON.parse(text(home, "registry.json")).modules;
  writeFileSync(join(home, "modules/auth-sessions/PROVENANCE.md"), "# changed provenance\n");
  write(home, "modules/auth-sessions/PINS-REQUEST.json", [{ name: "x", version: "1.0.0", reason: "r" }]);
  await inProc(["index"], { home });
  assert.equal(JSON.parse(text(home, "registry.json")).modules["auth-sessions"].content_hash, base["auth-sessions"].content_hash);
  writeFileSync(join(home, "modules/core-errors/src/index.ts"), "export const changed = true;\n");
  await inProc(["index"], { home });
  const next = JSON.parse(text(home, "registry.json")).modules;
  assert.notEqual(next["core-errors"].content_hash, base["core-errors"].content_hash);
  assert.notEqual(next["auth-sessions"].content_hash, base["auth-sessions"].content_hash, "a dependent module's hash moves with its closure");
  assert.equal(next["ui-charts"].content_hash, base["ui-charts"].content_hash, "an unrelated module's hash does not");
});

test("index --check writes nothing, fails FND-E084 when stale and passes when current", async () => {
  const home = copyHome();
  const before = snapshot(home);
  const stale = await inProc(["index", "--check"], { home });
  assert.equal(stale.code, 1);
  assert.match(stale.stderr, /^FND-E084 .*registry\.json/);
  assert.deepEqual(snapshot(home), before);
  await inProc(["index"], { home });
  assert.equal((await inProc(["index", "--check"], { home })).code, 0);
  writeFileSync(join(home, "modules/pay-gateway/src/index.ts"), "export const changed = true;\n");
  assert.equal((await inProc(["index", "--check"], { home })).code, 1, "a changed module makes the index stale");
  await inProc(["index"], { home });
  writeFileSync(join(home, "CATALOG.md"), "hand edited\n");
  const hand = await inProc(["index", "--check"], { home });
  assert.equal(hand.code, 1);
  assert.match(hand.stderr, /CATALOG\.md/);
  await inProc(["index"], { home });
  assert.match(text(home, "CATALOG.md"), /^# Foundry catalog/, "index overwrites a hand edit");
});

test("index refuses invalid manifests (FND-E050) and duplicate owners (FND-E081, FND-E082) without writing", async () => {
  const home = copyHome();
  write(home, "modules/broken-one/module.json", { id: "broken-one" });
  const bad = await inProc(["index"], { home });
  assert.equal(bad.code, 1);
  assert.match(bad.stderr, /^FND-E050 .*broken-one/m);
  assert.equal(existsSync(join(home, "registry.json")), false);
  rmSync(join(home, "modules/broken-one"), { recursive: true });
  const clash = copyHome();
  const base = readJ(clash, "modules/core-config-env/module.json");
  write(clash, "modules/env-twin/module.json", { ...base, id: "env-twin", provides: ["ai.eval"], requires: [] });
  const r = await inProc(["index"], { home: clash });
  assert.equal(r.code, 1);
  assert.match(r.stderr, /^FND-E081 /m);
  assert.equal(existsSync(join(clash, "registry.json")), false);
});

test("advisoriesOf reads [security] bullets under a version heading", () => {
  const log = ["# Changelog", "", "## 0.3.0", "", "- [security:critical] Session ids were guessable.", "- [fix] Unrelated.", "", "## [0.2.1]", "- [security] Cookie flag fix.", "* [Security:Low] Header casing.", "", "## 0.1.0", "- [feat] Start."].join("\n");
  assert.deepEqual(advisoriesOf("mod-a", log), [
    { module: "mod-a", fixed_in: "0.3.0", severity: "critical", summary: "Session ids were guessable." },
    { module: "mod-a", fixed_in: "0.2.1", severity: "high", summary: "Cookie flag fix." },
    { module: "mod-a", fixed_in: "0.2.1", severity: "low", summary: "Header casing." },
  ]);
  assert.deepEqual(advisoriesOf("mod-a", "- [security] before any version heading"), []);
});

test("index writes advisories/<module>.json for security entries and removes it when they go", async () => {
  const home = copyHome();
  writeFileSync(join(home, "modules/auth-sessions/CHANGELOG.md"), "# Changelog\n\n## 0.1.1\n\n- [security:high] Reset tokens were reusable.\n\n## 0.1.0\n\n- [feat] Initial release.\n");
  await inProc(["index"], { home });
  assert.deepEqual(readJ(home, "advisories/auth-sessions.json"), [{ module: "auth-sessions", fixed_in: "0.1.1", severity: "high", summary: "Reset tokens were reusable." }]);
  assert.deepEqual(readdirSync(join(home, "advisories")), ["auth-sessions.json"]);
  writeFileSync(join(home, "modules/auth-sessions/CHANGELOG.md"), "# Changelog\n\n## 0.1.0\n\n- [feat] Initial release.\n");
  const check = await inProc(["index", "--check"], { home });
  assert.equal(check.code, 1, "an advisory that no longer has a source is stale");
  await inProc(["index"], { home });
  assert.equal(existsSync(join(home, "advisories/auth-sessions.json")), false);
});

test("verified_hash comes only from a .verify receipt whose status starts with verified and carries a sha256 content_hash", async () => {
  const home = copyHome();
  const hash = `sha256:${"a".repeat(64)}`;
  write(home, ".verify/core-errors.json", { status: "verified", content_hash: hash });
  write(home, ".verify/db-client.json", { status: "failed", content_hash: hash });
  write(home, ".verify/core-config-env.json", { status: "verified", content_hash: "not-a-hash" });
  write(home, ".verify/pay-gateway.json", { status: "verified-offline", content_hash: hash });
  await inProc(["index"], { home });
  const m = JSON.parse(text(home, "registry.json")).modules;
  assert.equal(m["core-errors"].verified_hash, hash);
  assert.equal(m["pay-gateway"].verified_hash, hash);
  assert.equal(m["db-client"].verified_hash, null);
  assert.equal(m["core-config-env"].verified_hash, null);
  assert.equal(m["sec-rate-limit"].verified_hash, null);
});

test("index runs tools/catalog/generate.mjs with --home (and --check) when it exists, and says so when it does not", async () => {
  const home = copyHome();
  const none = await inProc(["index"], { home });
  assert.match(none.stderr, /tools\/catalog\/generate\.mjs is not installed/);
  mkdirSync(join(home, "tools/catalog"), { recursive: true });
  writeFileSync(join(home, "tools/catalog/generate.mjs"), [
    'import { mkdirSync, writeFileSync } from "node:fs";', 'import { join } from "node:path";',
    'const home = process.argv[process.argv.indexOf("--home") + 1];', 'if (process.argv.includes("--check")) process.exit(0);',
    'mkdirSync(join(home, "catalog"), { recursive: true });', 'writeFileSync(join(home, "catalog", "marker.txt"), "generated\\n");',
  ].join("\n"));
  assert.equal((await inProc(["index"], { home })).code, 0);
  assert.equal(text(home, "catalog/marker.txt"), "generated\n");
  assert.equal((await inProc(["index", "--check"], { home })).code, 0);
  writeFileSync(join(home, "tools/catalog/generate.mjs"), "process.exit(1);\n");
  assert.equal((await inProc(["index", "--check"], { home })).code, 1, "a stale catalog fails the check");
  assert.equal((await inProc(["index"], { home })).code, 4, "a failing generator is an environment error");
});

test("[INV-foundry-cli-core-23] the shipped identity alias tenancy-rls -> [tenancy-rls] never collides, any other alias that equals a module id still does (FND-E083)", async () => {
  const home = copyHome();
  const stamp = await inProc(["new-module", "tenancy-rls", "--layer", "platform", "--track", "node"], { home });
  assert.equal(stamp.code, 0, stamp.stderr);
  const alias = JSON.parse(readFileSync(join(import.meta.dirname, "..", "..", "schema", "aliases.json"), "utf8")).aliases["tenancy-rls"];
  assert.deepEqual(alias.to, ["tenancy-rls"], "the test reads the real alias table: the identity alias is shipped");
  const ok = await inProc(["index", "--check"], { home });
  assert.ok(!/FND-E083/.test(ok.stderr), `identity alias flagged: ${ok.stderr}`);
  const written = await inProc(["index"], { home });
  assert.equal(written.code, 0, written.stderr);
  assert.ok(existsSync(join(home, "registry.json")), "index wrote the registry once the identity alias was allowed");
  assert.equal((await inProc(["index", "--check"], { home })).code, 0);

  const clash = copyHome();
  const target = JSON.parse(readFileSync(join(import.meta.dirname, "..", "..", "schema", "aliases.json"), "utf8")).aliases["auth-session"];
  assert.deepEqual(target.to, ["auth-sessions"], "the real table maps auth-session elsewhere");
  assert.equal((await inProc(["new-module", "auth-session", "--layer", "platform", "--track", "node"], { home: clash })).code, 0);
  const bad = await inProc(["index"], { home: clash });
  assert.equal(bad.code, 1);
  assert.match(bad.stderr, /^FND-E083 .*auth-session/m, "an alias that resolves elsewhere must not share a module id");
  assert.equal(existsSync(join(clash, "registry.json")), false, "nothing was written");
});
