// pins add / install / merge against a loopback npm registry (npm cannot read a file: registry) and a recording fake npm.
import test from "node:test";
import assert from "node:assert/strict";
import { chmodSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { delimiter, join } from "node:path";
import { cli, copyHome, readJ, snapshot, startRegistry, tmp, write } from "./helpers.mjs";
import { licenseAllowed } from "../src/pins-merge.mjs";
import { validPin } from "../src/pins-requests.mjs";

const PACKAGES = [
  { name: "drizzle-orm", version: "0.45.2", license: "Apache-2.0" }, { name: "drizzle-orm", version: "0.46.0", license: "Apache-2.0" },
  { name: "postgres", version: "3.4.5", license: "Unlicense" }, { name: "postgres", version: "3.5.0", license: "Unlicense" },
  { name: "left-pad-fixture", version: "1.0.0", license: "MIT" }, { name: "left-pad-fixture", version: "2.0.0", license: "MIT" },
  { name: "copyleft-fixture", version: "1.0.0", license: "GPL-3.0-only" }, { name: "nolicense-fixture", version: "1.0.0" },
  { name: "dual-fixture", version: "1.0.0", license: "(MIT OR GPL-3.0-only)" }, { name: "other-fixture", version: "3.1.4", license: "ISC" },
];
const registry = startRegistry(PACKAGES);

const pins = (home, args, extra = {}) => cli(["pins", ...args], { cwd: home, ...extra, env: { FOUNDRY_HOME: home, ...registry.env, ...extra.env } });
const request = (home, id, list) => write(home, `modules/${id}/PINS-REQUEST.json`, list);
const versionOf = (dir, name) => JSON.parse(readFileSync(join(dir, "node_modules", name, "package.json"), "utf8")).version;
const names = (stderr) => [...stderr.matchAll(/^FND-E\d+ .*$/gm)].map((m) => m[0]);

test("licenseAllowed accepts MIT, Apache-2.0, BSD, ISC and OFL and nothing else", () => {
  for (const ok of ["MIT", "Apache-2.0", "BSD-3-Clause", "BSD-2-Clause", "ISC", "OFL-1.1", "(MIT OR Apache-2.0)", "MIT OR GPL-3.0-only", "MIT AND ISC"]) assert.equal(licenseAllowed(ok), true, ok);
  for (const no of ["GPL-3.0-only", "AGPL-3.0", "UNKNOWN", "", "UNLICENSED", "SEE LICENSE IN LICENSE", "MIT AND GPL-3.0-only", "MIT-evil", "Unlicense", "CC-BY-4.0", undefined, null, 5]) assert.equal(licenseAllowed(no), false, String(no));
});

test("validPin accepts only exact versions of valid package names", () => {
  assert.equal(validPin("npm", "drizzle-orm", "0.45.2"), true);
  assert.equal(validPin("npm", "@scope/pkg", "1.2.3-beta.1"), true);
  for (const v of ["^1.0.0", "~1.0.0", ">=1", "1.x", "*", "latest", "", "1.0.0 || 2.0.0", "git+https://example.invalid/x.git", "file:../x", "1.0.0; id", "$(id)", "--registry=http://x"]) assert.equal(validPin("npm", "pkg", v), false, v);
  for (const n of ["", "../x", "A B", "--flag", "pkg name", "x;y", "-x"]) assert.equal(validPin("npm", n, "1.0.0"), false, n);
  assert.doesNotThrow(() => validPin("npm", "__proto__", "1.0.0"), "a name such as __proto__ is judged by the schema, never assigned onto an object");
  assert.equal(validPin("gem", "pkg", "1.0.0"), false);
});

test("pins add writes an array request, replaces a repeat of the same package and refuses ranges", () => {
  const home = copyHome();
  const r = pins(home, ["add", "left-pad-fixture@1.0.0", "--reason", "pad strings", "--module", "auth-sessions"]);
  assert.equal(r.status, 0, r.stderr);
  assert.deepEqual(readJ(home, "modules/auth-sessions/PINS-REQUEST.json"), [{ name: "left-pad-fixture", version: "1.0.0", reason: "pad strings" }]);
  assert.equal(pins(home, ["add", "left-pad-fixture@2.0.0", "--reason", "newer", "--module", "auth-sessions"]).status, 0);
  assert.deepEqual(readJ(home, "modules/auth-sessions/PINS-REQUEST.json").map((x) => x.version), ["2.0.0"]);
  const spoof = pins(home, ["add", "other-fixture@3.1.4", "--reason", "x", "--module", "auth-sessions", "--license", "ISC"]);
  assert.equal(spoof.status, 2, "--license is refused for npm: merge reads the registry's licence and never trusts a declared one");
  assert.match(spoof.stderr, /^FND-E001 .*--license/m);
  assert.equal(readJ(home, "modules/auth-sessions/PINS-REQUEST.json").length, 1, "the refused request wrote nothing");
  assert.equal(pins(home, ["add", "pip-fixture@1.2.3", "--ecosystem", "pip", "--reason", "x", "--module", "auth-sessions", "--license", "MIT"]).status, 0);
  assert.deepEqual(readJ(home, "modules/auth-sessions/PINS-REQUEST.json").map((x) => [x.name, x.ecosystem, x.license]), [["left-pad-fixture", undefined, undefined], ["pip-fixture", "pip", "MIT"]]);
  const range = pins(home, ["add", "left-pad-fixture@^1.0.0", "--reason", "x", "--module", "auth-sessions"]);
  assert.equal(range.status, 2);
  assert.match(range.stderr, /^FND-E070 /);
  assert.equal(pins(home, ["add", "left-pad-fixture@1.0.0", "--module", "auth-sessions"]).status, 2, "--reason is required");
  assert.equal(pins(home, ["add", "left-pad-fixture@1.0.0", "--reason", "x"]).status, 2, "a module is required outside a module directory");
  assert.equal(pins(home, ["add", "left-pad-fixture@1.0.0", "--reason", "x", "--module", "no-such"]).status, 2);
  const noop = pins(home, ["add", "postgres@3.4.5", "--reason", "x", "--module", "auth-sessions"]);
  assert.match(noop.stdout, /already in pins\.json/);
  const inside = cli(["pins", "add", "dual-fixture@1.0.0", "--reason", "from inside"], { cwd: join(home, "modules", "db-client"), env: { FOUNDRY_HOME: home } });
  assert.equal(inside.status, 0, inside.stderr);
  assert.equal(readJ(home, "modules/db-client/PINS-REQUEST.json")[0].name, "dual-fixture");
});

test("[INV-foundry-cli-core-4] pins install puts exactly the pinned versions in modules/<id>/node_modules and leaves the root alone", () => {
  const home = copyHome();
  mkdirSync(join(home, "node_modules", "marker"), { recursive: true });
  writeFileSync(join(home, "node_modules", "marker", "keep.txt"), "x");
  writeFileSync(join(home, "package-lock.json"), `${JSON.stringify({ name: "fixture-foundry-root", lockfileVersion: 3, requires: true, packages: {} }, null, 2)}\n`);
  const rootBefore = snapshot(home).filter((l) => /^(node_modules|package-lock\.json|package\.json|pins\.json)/.test(l));
  const blocked = pins(home, ["install", "auth-sessions"]);
  assert.equal(blocked.status, 1, "left-pad-fixture is not pinned");
  assert.match(blocked.stderr, /^FND-E073 /);
  assert.equal(existsSync(join(home, "modules/auth-sessions/node_modules")), false, "nothing is installed when a package is unpinned");
  request(home, "auth-sessions", [{ name: "left-pad-fixture", version: "1.0.0", reason: "test" }]);
  const r = pins(home, ["install", "auth-sessions"]);
  assert.equal(r.status, 0, r.stderr);
  const dir = join(home, "modules/auth-sessions");
  assert.equal(versionOf(dir, "drizzle-orm"), "0.45.2", "the pinned version, not the registry's latest 0.46.0");
  assert.equal(versionOf(dir, "postgres"), "3.4.5", "not 3.5.0");
  assert.equal(versionOf(dir, "left-pad-fixture"), "1.0.0", "a request version is used when pins.json has none");
  assert.deepEqual(snapshot(home).filter((l) => /^(node_modules|package-lock\.json|package\.json|pins\.json)/.test(l)), rootBefore, "root node_modules, package-lock.json, package.json and pins.json are byte-identical");
  assert.equal(existsSync(join(dir, "package-lock.json")), false, "no per-module lockfile");
  assert.equal(existsSync(join(dir, "package.json")), false, "no per-module package.json");
  const again = registry.state.requests;
  const second = pins(home, ["install", "auth-sessions"]);
  assert.equal(second.status, 0, second.stderr);
  assert.match(second.stdout, /up to date \(3 packages\)/);
  assert.equal(registry.state.requests, again, "a second run is a no-op that does not touch the registry");
  assert.deepEqual(JSON.parse(pins(home, ["install", "auth-sessions", "--json"]).stdout).installed, []);
});

test("pins install of a module without npm packages is a clean no-op and an unknown module is FND-E010", () => {
  const home = copyHome();
  const r = pins(home, ["install", "core-errors"]);
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /up to date \(0 packages\)/);
  assert.equal(existsSync(join(home, "modules/core-errors/node_modules")), false);
  assert.equal(pins(home, ["install", "no-such"]).status, 2);
  assert.equal(pins(home, ["install", "../core-errors"]).status, 2);
});

const FAKE_NPM = `#!/usr/bin/env node
const fs = require("node:fs");
const path = require("node:path");
fs.appendFileSync(process.env.FAKE_NPM_LOG, JSON.stringify(process.argv.slice(2)) + "\\n");
const prefix = process.argv[process.argv.indexOf("--prefix") + 1];
for (const spec of process.argv.slice(process.argv.indexOf("--") + 1)) {
  const at = spec.lastIndexOf("@");
  const dir = path.join(prefix, "node_modules", spec.slice(0, at));
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, "package.json"), JSON.stringify({ name: spec.slice(0, at), version: spec.slice(at + 1) }));
}
`;
function fakeNpm() {
  const bin = tmp("fake-npm-");
  const log = join(bin, "calls.log");
  writeFileSync(log, "");
  writeFileSync(join(bin, "npm"), FAKE_NPM);
  chmodSync(join(bin, "npm"), 0o755);
  const calls = () => readFileSync(log, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l));
  return { env: { PATH: `${bin}${delimiter}${process.env.PATH}`, FAKE_NPM_LOG: log }, calls, bin };
}

test("pins install runs npm with an argv array and no shell, with the exact flags", () => {
  const home = copyHome();
  const fake = fakeNpm();
  request(home, "auth-sessions", [{ name: "left-pad-fixture", version: "1.0.0", reason: "test" }]);
  const r = pins(home, ["install", "auth-sessions"], { env: fake.env });
  assert.equal(r.status, 0, r.stderr);
  const [argv, ...rest] = fake.calls();
  assert.equal(rest.length, 0);
  assert.deepEqual(argv, ["install", "--no-save", "--no-package-lock", "--ignore-scripts", "--no-audit", "--no-fund", "--prefix", join(home, "modules/auth-sessions"), "--", "drizzle-orm@0.45.2", "left-pad-fixture@1.0.0", "postgres@3.4.5"]);
});

test("[INV-foundry-cli-core-9] a hostile or ranged name or version never reaches npm and never runs a shell", () => {
  const home = copyHome();
  const fake = fakeNpm();
  const canary = join(tmp(), "canary");
  const hostile = ["^1.0.0", "~1.0.0", "latest", "*", "1.0.0 && touch " + canary, `$(touch ${canary})`, `1.0.0; touch ${canary}`, "--registry=http://127.0.0.1:1", "git+https://127.0.0.1/x.git", "file:../../x", "1.0.0\n--foo", ""];
  for (const version of hostile) {
    request(home, "auth-sessions", [{ name: "left-pad-fixture", version, reason: "x" }, { name: "postgres", version: "3.4.5", reason: "x" }]);
    const r = pins(home, ["install", "auth-sessions"], { env: fake.env });
    assert.equal(r.status, 2, `${JSON.stringify(version)}: ${r.stderr}`);
    assert.match(r.stderr, /^FND-E070 /);
    const add = pins(home, ["add", `left-pad-fixture@${version}`, "--reason", "x", "--module", "auth-sessions"], { env: fake.env });
    assert.notEqual(add.status, 0, JSON.stringify(version));
  }
  const badName = ["--foo", "x y", "a;b", "$(id)", "../x", "UPPER space"];
  for (const name of badName) assert.notEqual(pins(home, ["add", `${name}@1.0.0`, "--reason", "x", "--module", "auth-sessions"], { env: fake.env }).status, 0, name);
  assert.deepEqual(fake.calls(), [], "npm was never started");
  assert.equal(existsSync(canary), false, "no shell evaluated the text");
});

test("pins merge on an empty tree says there is nothing to merge", () => {
  const home = copyHome();
  const r = pins(home, ["merge"]);
  assert.equal(r.status, 0);
  assert.match(r.stdout, /nothing to merge/);
});

test("[INV-foundry-cli-core-17] pins merge refuses ranges, bad and unknown licences and conflicting versions, listing each by name, and writes nothing", () => {
  const home = copyHome();
  request(home, "auth-sessions", [
    { name: "left-pad-fixture", version: "^1.0.0", reason: "range" },
    { name: "copyleft-fixture", version: "1.0.0", reason: "copyleft" },
    { name: "nolicense-fixture", version: "1.0.0", reason: "unknown licence" },
    { name: "other-fixture", version: "3.1.4", reason: "fine", license: "ISC" },
  ]);
  request(home, "db-client", [{ name: "other-fixture", version: "3.1.5", reason: "conflict", license: "ISC" }, { name: "dual-fixture", version: "1.0.0", reason: "dual licence" }]);
  const before = snapshot(home);
  const r = pins(home, ["merge"]);
  assert.notEqual(r.status, 0);
  const out = r.stderr;
  assert.match(out, /^FND-E070 .*left-pad-fixture/m, "the range is named");
  assert.match(out, /^FND-E071 .*copyleft-fixture@1\.0\.0.*GPL-3\.0-only/m, "the licence is named");
  assert.match(out, /^FND-E071 .*nolicense-fixture@1\.0\.0.*UNKNOWN/m, "an unknown licence is refused");
  assert.match(out, /^FND-E072 .*other-fixture.*3\.1\.4 \(auth-sessions\) vs 3\.1\.5 \(db-client\)/m, "both versions and their modules are named");
  assert.ok(!/dual-fixture/.test(out), "an OR expression with an allowed alternative passes");
  assert.equal(names(out).length, 4);
  assert.equal((out.match(/^Fix: /gm) ?? []).length, 4, "each refusal has its own Fix line");
  assert.deepEqual(snapshot(home), before, "all-or-nothing: pins.json, package.json, the lockfile and the request files are untouched");
  const json = JSON.parse(pins(home, ["merge", "--json"]).stdout);
  assert.deepEqual(json.problems.map((p) => p.package).sort(), ["copyleft-fixture", "left-pad-fixture", "nolicense-fixture", "other-fixture"]);
  assert.deepEqual(json.merged, []);
});

test("[INV-foundry-cli-core-24] pins merge judges the registry's licence for an npm package: a declared licence never overrides it, and --license is refused for npm", () => {
  // Every request is written by hand (as a hand-edited PINS-REQUEST.json would be), so the flag guard is not what is under test.
  const merge = (requests, extra = ["--dry-run"]) => {
    const home = copyHome();
    for (const [id, list] of Object.entries(requests)) request(home, id, list);
    const before = snapshot(home);
    const r = pins(home, ["merge", ...extra]);
    assert.deepEqual(snapshot(home), before, "a refusal or a dry run writes nothing");
    return r;
  };
  const one = (entry) => merge({ "auth-sessions": [{ reason: "x", ...entry }] });

  const spoof = one({ name: "copyleft-fixture", version: "1.0.0", license: "MIT" });
  assert.equal(spoof.status, 1, spoof.stdout + spoof.stderr);
  assert.match(spoof.stderr, /^FND-E071 copyleft-fixture@1\.0\.0 is licensed GPL-3\.0-only, which is not on the allowlist/m, "the registry's licence is judged, not the declared MIT");
  assert.ok(!/would be merged/.test(spoof.stdout));
  const unlicensed = one({ name: "nolicense-fixture", version: "1.0.0", license: "MIT" });
  assert.equal(unlicensed.status, 1, "a declared MIT does not rescue a package the registry shows no licence for");
  assert.match(unlicensed.stderr, /^FND-E071 nolicense-fixture@1\.0\.0 is licensed UNKNOWN/m);
  const clash = one({ name: "other-fixture", version: "3.1.4", license: "MIT" });
  assert.equal(clash.status, 1, "an allowed declared value that disagrees with the registry is refused too");
  assert.match(clash.stderr, /^FND-E071 other-fixture@3\.1\.4 .*ISC in the registry but MIT in the request/m);
  const twoDeclared = merge({ "auth-sessions": [{ name: "other-fixture", version: "3.1.4", reason: "x", license: "ISC" }], "db-client": [{ name: "other-fixture", version: "3.1.4", reason: "x", license: "MIT" }] });
  assert.equal(twoDeclared.status, 1);
  assert.match(twoDeclared.stderr, /^FND-E071 .*requests declare different licences/m);

  for (const entry of [{ name: "other-fixture", version: "3.1.4", license: "ISC" }, { name: "other-fixture", version: "3.1.4" }, { name: "dual-fixture", version: "1.0.0", license: "MIT OR GPL-3.0-only" }]) {
    const ok = one(entry);
    assert.equal(ok.status, 0, `${JSON.stringify(entry)}: ${ok.stderr}`);
    assert.match(ok.stdout, /dry run: 1 packages would be merged/);
    assert.ok(ok.stdout.includes(`${entry.name}@${entry.version}`), ok.stdout);
    assert.ok(!/note:/.test(ok.stdout), "a registry-judged licence needs no note");
  }

  // The registry cannot answer (the package is unknown to it): the declared value is the fallback and is reported as such.
  const fallback = one({ name: "ghost-fixture", version: "1.0.0", license: "MIT" });
  assert.equal(fallback.status, 0, fallback.stderr);
  assert.match(fallback.stdout, /note: licence of ghost-fixture@1\.0\.0 is as declared in the request: the registry lookup failed/);
  assert.equal(one({ name: "ghost-fixture", version: "1.0.0", license: "GPL-3.0-only" }).status, 1, "the fallback value is still judged against the allowlist");
  const blind = one({ name: "ghost-fixture", version: "1.0.0" });
  assert.equal(blind.status, 4, "no registry answer and no declared licence: nothing can be judged");
  assert.match(blind.stderr, /^FND-E090 .*could not look up the licence of ghost-fixture@1\.0\.0/m);

  // pip and pub have no registry lookup here: the declared value is judged and merge says it is unverified.
  const pip = one({ name: "pip-fixture", version: "1.2.3", ecosystem: "pip", license: "MIT" });
  assert.equal(pip.status, 0, pip.stderr);
  assert.match(pip.stdout, /note: licence of pip-fixture@1\.2\.3 \(pip\) is as declared in the request: no registry lookup exists for pip/);
  assert.equal(one({ name: "pip-fixture", version: "1.2.3", ecosystem: "pip" }).status, 1, "a pip request that declares nothing has an unknown licence");
  assert.equal(one({ name: "pip-fixture", version: "1.2.3", ecosystem: "pip", license: "GPL-3.0-only" }).status, 1);

  // The flag is refused for npm, so a builder cannot even write the spoof through the command.
  const home = copyHome();
  const flag = pins(home, ["add", "copyleft-fixture@1.0.0", "--reason", "x", "--module", "auth-sessions", "--license", "MIT"]);
  assert.equal(flag.status, 2, flag.stdout);
  assert.equal(existsSync(join(home, "modules/auth-sessions/PINS-REQUEST.json")), false, "the refused flag wrote no request");
});

test("each pins merge refusal alone has its own exit code: range 2, licence 1, conflict 3", () => {
  const run = (list, extra = []) => { const home = copyHome(); for (const [id, reqs] of Object.entries(list)) request(home, id, reqs); return pins(home, ["merge", ...extra]); };
  assert.equal(run({ "auth-sessions": [{ name: "other-fixture", version: "~3.1.4", reason: "x", license: "ISC" }] }).status, 2);
  assert.equal(run({ "auth-sessions": [{ name: "copyleft-fixture", version: "1.0.0", reason: "x" }] }).status, 1);
  assert.equal(run({ "auth-sessions": [{ name: "other-fixture", version: "3.1.4", reason: "x", license: "ISC" }], "db-client": [{ name: "other-fixture", version: "3.1.5", reason: "x", license: "ISC" }] }).status, 3);
  assert.equal(run({ "auth-sessions": [{ name: "drizzle-orm", version: "0.46.0", reason: "bump" }] }).status, 3, "a change to an existing pin needs --allow-bump");
});

test("pins merge writes pins.json sorted, the root package.json and the lockfile, then removes the request files", () => {
  const home = copyHome();
  request(home, "auth-sessions", [{ name: "left-pad-fixture", version: "1.0.0", reason: "pad" }, { name: "dual-fixture", version: "1.0.0", reason: "dual" }]);
  request(home, "db-client", [{ name: "other-fixture", version: "3.1.4", reason: "x", license: "ISC" }]);
  const dry = pins(home, ["merge", "--dry-run"]);
  assert.equal(dry.status, 0, dry.stderr);
  assert.match(dry.stdout, /dry run: 3 packages would be merged/);
  assert.equal(existsSync(join(home, "package-lock.json")), false, "--dry-run writes nothing");
  const r = pins(home, ["merge"]);
  assert.equal(r.status, 0, r.stderr);
  const doc = readJ(home, "pins.json");
  assert.deepEqual(Object.keys(doc.npm), ["dual-fixture", "drizzle-orm", "left-pad-fixture", "other-fixture", "postgres"].sort());
  assert.equal(doc.npm["left-pad-fixture"], "1.0.0");
  const pkg = readJ(home, "package.json");
  assert.deepEqual(Object.keys(pkg.devDependencies), ["dual-fixture", "left-pad-fixture", "other-fixture", "postgres"].sort());
  assert.equal(pkg.devDependencies["other-fixture"], "3.1.4");
  assert.ok(existsSync(join(home, "package-lock.json")), "the lockfile is written in the same step");
  assert.equal(existsSync(join(home, "modules/auth-sessions/PINS-REQUEST.json")), false);
  assert.equal(existsSync(join(home, "modules/db-client/PINS-REQUEST.json")), false);
  assert.match(readFileSync(join(home, "pins.json"), "utf8"), /^\{\n {2}"npm": \{\n {4}"drizzle-orm": "0\.45\.2",\n/, "one key per line");
  assert.equal(pins(home, ["merge"]).stdout.includes("nothing to merge"), true, "a second merge has nothing to do");
});

test("[INV-foundry-cli-core-22] a lockfile failure rolls back pins.json and package.json and keeps the requests", () => {
  const home = copyHome();
  request(home, "auth-sessions", [{ name: "not-in-registry", version: "1.0.0", reason: "x", license: "MIT" }]);
  const before = snapshot(home);
  const r = pins(home, ["merge"]);
  assert.equal(r.status, 4, r.stderr);
  assert.match(r.stderr, /^FND-E090 /);
  assert.deepEqual(snapshot(home), before, "every file is back to its previous bytes");
  assert.equal(JSON.parse(readFileSync(join(home, "modules/auth-sessions/PINS-REQUEST.json"), "utf8"))[0].name, "not-in-registry");
});

test("pins merge accepts a bump of an existing pin only with --allow-bump", () => {
  const home = copyHome();
  request(home, "auth-sessions", [{ name: "drizzle-orm", version: "0.46.0", reason: "bump" }]);
  assert.equal(pins(home, ["merge"]).status, 3);
  const r = pins(home, ["merge", "--allow-bump"]);
  assert.equal(r.status, 0, r.stderr);
  assert.equal(readJ(home, "pins.json").npm["drizzle-orm"], "0.46.0");
  assert.equal(readJ(home, "package.json").devDependencies["drizzle-orm"], "0.46.0");
});

test("pins with a missing or unknown subcommand is a usage error", () => {
  const home = copyHome();
  for (const args of [[], ["bogus"], ["merge", "extra"], ["add"], ["install"]]) assert.equal(pins(home, args).status, 2, args.join(" "));
});

test("[INV-foundry-cli-core-15] pins install and pins add take module ids only: a path never leaves modules/", () => {
  const home = copyHome();
  const outside = join(home, "..", "elsewhere");
  mkdirSync(outside, { recursive: true });
  writeFileSync(join(outside, "module.json"), JSON.stringify({ id: "elsewhere", npm: { postgres: "pin" } }));
  const fake = fakeNpm();
  for (const id of ["../../elsewhere", "../elsewhere", "..", ".", "/tmp", "a/b", "Core-Errors"]) {
    const install = pins(home, ["install", id], { env: fake.env });
    assert.equal(install.status, 2, `install ${id}: ${install.stderr}`);
    const add = pins(home, ["add", "postgres@3.4.6", "--reason", "x", "--module", id], { env: fake.env });
    assert.equal(add.status, 2, `add ${id}: ${add.stderr}`);
  }
  assert.equal(existsSync(join(outside, "node_modules")), false, "nothing was installed outside modules/");
  assert.equal(existsSync(join(outside, "PINS-REQUEST.json")), false, "no request file was written outside modules/");
  assert.deepEqual(fake.calls(), [], "npm never started");
});
