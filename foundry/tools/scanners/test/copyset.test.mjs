// The copy set: everything an app would receive. PROVENANCE.md is the one file that may name sources; the scan
// fails closed on an empty set, an oversized file and a symbolic link.
import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, symlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { copySet, scanCopySet } from "../copy-set.mjs";
import { FOUNDRY_ROOT, runScanners, walk } from "../lib.mjs";
import { secretsScanner } from "../secrets.mjs";
import { brandScanner, scanBrand } from "../brand.mjs";
import { NAMES, UNIT, cli, drop, fakeValue, has, rules, scratchUnit, tree, withTree } from "./helpers.mjs";

const repoName = ["zq", "sample", "repo"].join("-");
const deny = { version: 1, terms: [{ term: repoName, kind: "repo", mode: "substring" }] };
const manifest = (exclude) => JSON.stringify({ id: "demo", layer: "tooling", kind: "tool", files: { exclude } });
const scan = (files, opts = {}) => withTree(files, (root) => scanCopySet(root, { denylist: deny, ...opts }));

test("[INV-guard-scanners-4] PROVENANCE.md may name sources and is excluded; the same names in src fail; a manifest that forgets to exclude it fails", async () => {
  const prov = `Sources: ${repoName} and its history.\n`;
  const ok = await scan({ "PROVENANCE.md": prov, "src/a.ts": "export const a = 1;\n" });
  assert.equal(ok.ok, true);
  assert.deepEqual(ok.findings, []);
  const leak = await scan({ "PROVENANCE.md": prov, "src/a.ts": `// ported from ${repoName}\nexport const a = 1;\n` });
  assert.equal(leak.ok, false);
  assert.deepEqual(leak.findings.map((f) => [f.rule, f.file, f.line]), [["brand.repo-name", "src/a.ts", 1]]);
  const inDocs = await scan({ "PROVENANCE.md": prov, "docs/guide.md": `Based on ${repoName}.\n`, "src/PROVENANCE.txt": prov, "src/a.ts": "export const a = 1;\n" });
  assert.ok(has(inDocs.findings, "brand.repo-name", "docs/guide.md"), "docs ship, so they are scanned");
  assert.ok(has(inDocs.findings, "brand.repo-name", "src/PROVENANCE.txt"), "only the exact name is excluded");
  const kept = await scan({ "module.json": manifest(["docs/guide.md"]), "PROVENANCE.md": prov, "src/a.ts": "export const a = 1;\n" });
  assert.deepEqual(kept.findings.map((f) => [f.rule, f.file]), [["copyset.provenance-not-excluded", "module.json"]], "a manifest that does not list PROVENANCE.md is a finding");
  const excluded = await scan({ "module.json": manifest(["PROVENANCE.md"]), "PROVENANCE.md": prov, "src/a.ts": "export const a = 1;\n" });
  assert.deepEqual(excluded.findings, []);
});

const cliCopySet = async () => {
  const fsx = join(UNIT, "..", "cli", "src", "fsx.mjs");
  return existsSync(fsx) ? (await import(pathToFileURL(fsx).href)).copySet : null;
};

test("[INV-guard-scanners-26] the copy set is exactly what add copies: exclusions match by path or basename, and a glob exclusion hides nothing and is a finding", async (t) => {
  const theirs = await cliCopySet();
  if (!theirs) { t.skip("the CLI sources are not present"); return; }
  const same = (root, m) => assert.deepEqual(copySet(root).files.map((f) => f.rel).sort(), theirs(root, m).sort(), "the scanner's set equals the CLI copySet");
  const m = { id: "demo", files: { exclude: ["PROVENANCE.md", "notes.md", "src/drop.ts"] } };
  const fixture = {
    "module.json": JSON.stringify(m), "AGENT.md": "# x\n", "PROVENANCE.md": "p\n", "docs/PROVENANCE.md": "p\n", "PINS-REQUEST.json": "{}\n", "src/PINS-REQUEST.json": "{}\n",
    "notes.md": "n\n", "docs/notes.md": "n\n", "src/drop.ts": "x\n", "lib/src/drop.ts": "x\n", "src/index.ts": "x\n", "test/a.test.ts": "x\n", ".env.example": "x\n",
    "coverage/lcov.info": "x\n", ".venv/a.py": "x\n", "node_modules/a/i.js": "x\n", "src/node_modules/b.js": "x\n", ".verify/r.txt": "x\n", ".git/config": "x\n", "src/.verify": "x\n",
  };
  await withTree(fixture, (root) => same(root, m));
  // add reads files.exclude literally, so "src/**" excludes nothing it copies: the scan must not hide src either.
  const aws = ["AKIA", "Q3EGZ7XKW2", "PLM4N5"].join("");
  const glob = { id: "demo", files: { exclude: ["PROVENANCE.md", "src/**"] } };
  const files = { "module.json": JSON.stringify(glob), "AGENT.md": "# x\n", "src/index.ts": `export const s = process.env.${NAMES.secretVar} ?? "dev-value";\nexport const r = Math.random();\nconst k = "${aws}";\n` };
  await withTree(files, async (root) => {
    same(root, glob);
    const r = scanCopySet(root, { denylist: false });
    for (const rule of ["copyset.manifest-invalid", "failopen.secret-default", "failopen.math-random", "secret.aws-access-key"]) assert.ok(has(r.findings, rule), rule);
    assert.equal(r.summary.files, 3);
    assert.equal((await cli([root, "--copy-set", "--no-denylist"])).code, 1);
  });
  for (const bad of [["*.ts"], ["fixtures/**"], ["src/{a,b}.ts"], ["src/?.ts"], ["src/"], ["./src/index.ts"], ["/src/index.ts"], ["a/../src/index.ts"], [""], [1], "PROVENANCE.md"]) {
    const r = await scan({ "module.json": JSON.stringify({ id: "demo", files: { exclude: Array.isArray(bad) ? ["PROVENANCE.md", ...bad] : bad } }), "src/index.ts": `// ${repoName}\n` });
    assert.ok(has(r.findings, "copyset.manifest-invalid", "module.json"), `exclusion ${JSON.stringify(bad)} is invalid`);
    assert.ok(has(r.findings, "brand.repo-name", "src/index.ts"), "an invalid exclusion hides nothing");
  }
  const broken = await scan({ "module.json": "{ not json", "src/a.ts": "export const a = 1;\n" });
  assert.ok(has(broken.findings, "copyset.manifest-invalid"));
});

test("[INV-guard-scanners-16] a scan that covers nothing, or cannot read a file, fails closed", async () => {
  const empty = await withTree({}, (root) => runScanners([secretsScanner], { root }));
  assert.deepEqual(rules(empty.findings), ["scan.empty"]);
  assert.equal(empty.findings[0].severity, "error");
  assert.deepEqual((await withTree({}, (root) => runScanners([secretsScanner], { root, allowEmpty: true }))).findings, []);
  assert.equal((await withTree({ "PROVENANCE.md": "x\n" }, (root) => scanCopySet(root))).ok, false, "a set holding only provenance is empty");
  const run = await withTree({}, (root) => cli([root]));
  assert.equal(run.code, 1);
  assert.equal((await withTree({}, (root) => cli([root, "--allow-empty"]))).code, 0);
  const big = await withTree({ "src/big.txt": "a".repeat(2_000_100) }, (root) => runScanners([secretsScanner], { root }));
  assert.deepEqual(rules(big.findings), ["scan.file-too-large"]);
  assert.equal((await cli(["/definitely/not/a/path"])).code, 4);
  const gone = runScanners([secretsScanner], { files: [{ rel: "src/gone.ts", abs: "/nonexistent/x", size: 10 }], skipped: [], allowEmpty: true });
  assert.deepEqual(gone.findings.map((f) => [f.rule, f.file, f.severity]), [["scan.unreadable", "src/gone.ts", "error"]], "a file that cannot be read fails");
});

test("[INV-guard-scanners-22] an entry the scan cannot read is an error, never a silent skip", () => {
  const grown = tree({ "src/a.ts": `const k = "${["AKIA", "Q3EGZ7XKW2", "PLM4N5"].join("")}";\n` });
  try {
    const r = runScanners([secretsScanner], { files: [{ rel: "src/a.ts", abs: join(grown, "src", "a.ts"), size: 3 }], skipped: [], allowEmpty: true });
    assert.deepEqual(r.findings.map((f) => [f.rule, f.severity]), [["scan.unreadable", "error"]], "a file whose size changed since the walk is never read in part");
  } finally { drop(grown); }
  const unopenable = runScanners([secretsScanner], { files: [{ rel: "src/gone.ts", abs: "/nonexistent/x", size: 10 }], skipped: [], allowEmpty: true });
  assert.deepEqual(unopenable.findings.map((f) => [f.rule, f.severity]), [["scan.unreadable", "error"]]);
  const listed = runScanners([secretsScanner], { files: [], skipped: [{ rel: "src/locked", reason: "unreadable" }], allowEmpty: true });
  assert.deepEqual(listed.findings.map((f) => [f.rule, f.file, f.severity]), [["scan.unreadable", "src/locked", "error"]]);
  assert.deepEqual(walk("/nonexistent/dir").skipped, [{ rel: ".", reason: "unreadable" }], "a directory that cannot be listed is recorded");
  const dir = runScanners([secretsScanner], { root: "/nonexistent/dir", allowEmpty: true });
  assert.deepEqual(dir.findings.map((f) => [f.rule, f.severity]), [["scan.unreadable", "error"]]);
  const root = tree({ "src/a.ts": `/* x */\u0000const k = "${fakeValue()}";\n`, "img/logo.png": "\u0000\u0001png" });
  try {
    const r = runScanners([secretsScanner], { root });
    assert.deepEqual(r.findings.map((f) => [f.rule, f.file, f.severity]), [["scan.binary-text", "src/a.ts", "error"]], "a code file that reads as binary hides its lines; a real binary does not");
  } finally { drop(root); }
});

const surveyRepo = () => {
  const survey = join(FOUNDRY_ROOT, "docs", "portfolio");
  return existsSync(survey) ? readdirSync(survey, { withFileTypes: true }).filter((e) => e.isDirectory() && !e.name.startsWith("_")).map((e) => e.name).sort((a, b) => b.length - a.length)[0] : undefined;
};

test("[INV-guard-scanners-23] a copy-set scan never runs without names: no denylist file means one built in memory, and none at all is an error", async () => {
  // Without a survey: the API ignores a caller's requireDenylist, and the documented CLI command exits 1.
  await withTree({ "PROVENANCE.md": "Sources.\n", "src/index.ts": "export const a = 1;\n" }, async (root) => {
    for (const opts of [{ denylist: null }, { denylist: null, requireDenylist: false }, { denylist: { version: 1, terms: [] }, requireDenylist: false }]) {
      const r = scanCopySet(root, opts);
      assert.deepEqual([r.ok, r.findings.map((f) => [f.rule, f.severity])], [false, [["brand.denylist-missing", "error"]]], JSON.stringify(opts));
    }
    const bare = scratchUnit();
    try {
      const run = bare.run([root, "--copy-set"]);
      assert.equal(run.code, 1, "a copy of the unit with no survey fails a copy-set scan");
      assert.match(run.stdout, /brand\.denylist-missing/);
      assert.equal(bare.run([root, "--copy-set", "--no-denylist"]).code, 0, "only the explicit opt-out passes");
      const plain = bare.run([root]);
      assert.deepEqual([plain.code, /0 errors, 1 warnings/.test(plain.stdout)], [0, true], "a tree scan without names warns");
    } finally { drop(bare.root); }
  });
  // A corrupt generated denylist is refused by every entry point, a tree scan through the API too: never read as "no names",
  // with the survey reachable (merged with it) and without one (an app reads the file alone).
  for (const survey of [true, false]) {
    const broken = scratchUnit({ survey });
    try {
      writeFileSync(join(broken.unit, "denylist.json"), "{ not json");
      const code = `import { scanBrand } from ${JSON.stringify(pathToFileURL(join(broken.unit, "brand.mjs")).href)}; try { scanBrand(process.argv[1]); console.log("scanned"); } catch (e) { console.log(e.name); }`;
      assert.equal(spawnSync(process.execPath, ["--input-type=module", "-e", code, broken.unit], { encoding: "utf8" }).stdout.trim(), "ScannerError", `survey: ${survey}`);
      assert.equal(broken.run([broken.unit]).code, 2, `the CLI refuses the same file (survey: ${survey})`);
    } finally { drop(broken.root); }
  }
  const name = surveyRepo();
  if (!name) return; // the half below needs the survey index
  const files = { "PROVENANCE.md": `Sources: ${name}.\n`, "src/index.ts": `// from ${name}\nexport const a = 1;\n` };
  await withTree(files, async (root) => {
    const api = scanCopySet(root);
    assert.equal(api.ok, false, "with no denylist given, names still fail");
    assert.deepEqual(api.findings.map((f) => [f.rule, f.file, f.line]), [["brand.repo-name", "src/index.ts", 1]]);
    const run = await cli([root, "--copy-set"]);
    assert.equal(run.code, 1, "the documented copy-set command fails on a repository name");
    assert.match(run.stdout, /brand\.repo-name/);
    assert.ok(!run.stdout.includes(name) && !run.stderr.includes(name), "the name itself is never printed");
    const none = scanCopySet(root, { denylist: null });
    assert.equal(none.ok, false);
    assert.deepEqual(none.findings.map((f) => [f.rule, f.severity]), [["brand.denylist-missing", "error"]], "a copy set with no denylist available fails");
    assert.deepEqual(scanCopySet(root, { denylist: false }).findings, [], "only an explicit opt-out scans without names");
    assert.equal((await cli([root, "--copy-set", "--no-denylist"])).code, 0);
    const built = await cli([join(root, "src"), "--scanners", "brand", "--build-denylist"]);
    assert.equal(built.code, 1, "a tree scan with a denylist built in memory finds the name");
    assert.match(built.stdout, /brand\.repo-name/);
    const tree = runScanners([brandScanner], { root, denylist: null });
    assert.deepEqual(tree.findings.map((f) => [f.rule, f.severity]), [["brand.denylist-missing", "warning"]], "a tree scan without names says so");
    // A tree scan with no denylist given resolves names like the CLI: the survey build, merged with any generated file.
    const named = [["brand.repo-name", "PROVENANCE.md"], ["brand.repo-name", "src/index.ts"]];
    assert.deepEqual(scanBrand(root).findings.map((f) => [f.rule, f.file]), named);
    assert.deepEqual(runScanners([brandScanner], { root }).findings.map((f) => [f.rule, f.file]), named);
  });
});

test("[INV-guard-scanners-24] a copy set skips exactly what add skips: build output, caches and .venv are read and reported, node_modules is reported unread", async () => {
  const key = ["AKIA", "Q3EGZ7XKW2", "PLM4N5"].join("");
  const line = (v) => `const id = "${v}";\n`;
  const files = { "src/a.ts": "export const a = 1;\n", "coverage/x.js": line(key), ".venv/lib/a.py": `ID = "${key}"\n`, "node_modules/a/index.js": line(key), "src/node_modules/b.js": line(key), ".turbo/log.txt": "ok\n", "__pycache__/m.pyc.txt": "ok\n", ".git/config": line(key), ".verify/out.js": line(key) };
  await withTree(files, async (root) => {
    const r = scanCopySet(root, { denylist: false });
    assert.equal(r.ok, false);
    const got = r.findings.map((f) => `${f.rule} ${f.file}`);
    for (const want of ["secret.aws-access-key coverage/x.js", "secret.aws-access-key .venv/lib/a.py", "hygiene.build-output coverage/x.js", "hygiene.build-output .turbo/log.txt", "hygiene.build-output __pycache__/m.pyc.txt", "copyset.dependency-dir .venv/lib/a.py", "copyset.dependency-dir node_modules", "copyset.dependency-dir src/node_modules"]) assert.ok(got.includes(want), `${want} is reported`);
    assert.ok(!got.some((g) => /\.git\/|\.verify\/|node_modules\//.test(g)), "what add never copies is never read");
    assert.equal(r.summary.files, 5);
    const plain = await cli([root, "--json", "--no-denylist"]);
    assert.equal(JSON.parse(plain.stdout).summary.skippedDirs, 8, "a tree scan counts the directories it did not enter");
    assert.match((await cli([root, "--no-denylist"])).stdout, /8 directories skipped/);
  });
});

test("[INV-guard-scanners-17] symbolic links are never followed: a link to a secret outside the tree is not read", async () => {
  const outside = tree({ "secret.env": `${["API", "TOKEN"].join("_")}=${["Zx9Qw8Er7Ty6", "Ui5Op4As3Df2"].join("")}\n` }, "guard-out-");
  const root = tree({ "src/a.ts": "export const a = 1;\n" });
  try {
    symlinkSync(join(outside, "secret.env"), join(root, "src", "linked.env"));
    mkdirSync(join(root, "real"));
    symlinkSync(outside, join(root, "real", "dir-link"));
    const plain = runScanners([secretsScanner], { root });
    assert.deepEqual(plain.findings.map((f) => [f.rule, f.severity]).sort(), [["scan.symlink", "warning"], ["scan.symlink", "warning"]], "links are reported, not read");
    assert.ok(!plain.findings.some((f) => f.rule.startsWith("secret.")));
    const set = scanCopySet(root, { denylist: false });
    assert.equal(set.ok, false, "in a copy set a link is an error");
    assert.deepEqual([...new Set(set.findings.map((f) => f.rule))], ["scan.symlink"]);
    assert.equal((await cli([root, "--copy-set"])).code, 1);
  } finally {
    drop(root);
    drop(outside);
  }
});

test("hygiene: a to-do marker with no issue id, console output in library code and committed build output are reported", async () => {
  const todo = ["TO", "DO"].join("");
  const files = {
    "src/a.ts": `// ${todo} fix this\n// ${todo}(#123) tracked\nconsole.${"log"}("x");\n`,
    "dist/out.js": "x\n",
    "build/y.js": "x\n",
    "src/deep/build/z.ts": "export const z = 1;\n",
    "tsconfig.tsbuildinfo": "{}\n",
    "scripts/run.mjs": `console.${"log"}("fine in a tool");\n`,
  };
  const lib = await scan(files, { denylist: false });
  assert.deepEqual(lib.findings.filter((f) => f.rule.startsWith("hygiene.")).map((f) => [f.rule, f.file, f.line]), [
    ["hygiene.build-output", "build/y.js", 1],
    ["hygiene.build-output", "dist/out.js", 1],
    ["hygiene.todo-no-issue", "src/a.ts", 1],
    ["hygiene.console-output", "src/a.ts", 3],
    ["hygiene.build-output", "tsconfig.tsbuildinfo", 1],
  ].sort((a, b) => (a[1] < b[1] ? -1 : a[1] > b[1] ? 1 : a[2] - b[2])));
  const tool = await scan(files, { denylist: false, kind: "tool" });
  assert.ok(!has(tool.findings, "hygiene.console-output"), "tools may print");
});

test("a content-guard config reaches the copy set", async () => {
  const rule = { id: "demo.no-wip", type: "pattern", regex: "\\bWIP\\b", message: "WIP marker present.", hint: "Remove it.", fixtures: { file: "src/x.ts", flag: ["// WIP"], clean: ["// done"] } };
  const r = await scan({ "src/a.ts": "// WIP\n" }, { denylist: false, rules: [rule] });
  assert.deepEqual(r.findings.map((f) => f.rule), ["demo.no-wip"]);
});
