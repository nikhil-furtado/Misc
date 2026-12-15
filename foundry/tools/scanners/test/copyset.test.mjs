// The copy set: everything an app would receive. PROVENANCE.md is the one file that may name sources; the scan
// fails closed on an empty set, an oversized file and a symbolic link.
import test from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, symlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { copySet, scanCopySet } from "../copy-set.mjs";
import { runScanners } from "../lib.mjs";
import { secretsScanner } from "../secrets.mjs";
import { cli, drop, has, rules, tree, withTree } from "./helpers.mjs";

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
  const inDocs = await scan({ "PROVENANCE.md": prov, "docs/guide.md": `Based on ${repoName}.\n`, "src/a.ts": "export const a = 1;\n" });
  assert.ok(has(inDocs.findings, "brand.repo-name", "docs/guide.md"), "only the root PROVENANCE.md is excluded");
  const nested = await scan({ "src/PROVENANCE.md": prov, "src/a.ts": "export const a = 1;\n" });
  assert.ok(has(nested.findings, "brand.repo-name", "src/PROVENANCE.md"));
  const kept = await scan({ "module.json": manifest(["docs/**"]), "PROVENANCE.md": prov, "src/a.ts": "export const a = 1;\n" });
  assert.ok(has(kept.findings, "copyset.provenance-not-excluded", "module.json"));
  assert.ok(has(kept.findings, "brand.repo-name", "PROVENANCE.md"), "a provenance file that would ship is scanned");
  const excluded = await scan({ "module.json": manifest(["PROVENANCE.md"]), "PROVENANCE.md": prov, "src/a.ts": "export const a = 1;\n" });
  assert.deepEqual(excluded.findings, []);
});

test("manifest exclusions remove files from the set, a catch-all or malformed exclusion is itself a finding", async () => {
  const text = `// ${repoName}\n`;
  const set = await withTree({ "module.json": manifest(["PROVENANCE.md", "notes/**"]), "notes/n.md": text, "src/a.ts": "export const a = 1;\n", "PROVENANCE.md": text }, (root) => copySet(root).files.map((f) => f.rel));
  assert.deepEqual(set, ["module.json", "src/a.ts"]);
  for (const bad of [["**"], ["**/*"], ["*"]]) {
    const r = await scan({ "module.json": manifest(["PROVENANCE.md", ...bad]), "src/a.ts": `// ${repoName}\n` });
    assert.ok(has(r.findings, "copyset.manifest-invalid", "module.json"), `catch-all exclusion ${bad} is invalid`);
    assert.ok(has(r.findings, "brand.repo-name", "src/a.ts"), "a catch-all exclusion does not hide files");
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
