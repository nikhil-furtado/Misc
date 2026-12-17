// The engine: statuses, receipts, --changed, strictness, reruns, vacuity, heavy children, the CLI, and what a run
// may touch (no network, no writes outside .verify/).
import { test } from "node:test";
import assert from "node:assert/strict";
import { chmodSync, cpSync, existsSync, lstatSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, statSync, symlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { loadRegistry } from "../../cli/src/index.mjs";
import { buildRegistry } from "../../cli/src/index-cmd.mjs";
import { targetLines, verifyTargets } from "../verify.mjs";
import { DENYLIST, FOUNDRY, GATES, goodModule, makeHome, resultOf, stubRuntime, write } from "./helpers.mjs";

const opts = (extra = {}) => ({ denylist: DENYLIST, env: process.env, ...extra });
const receiptOf = (home, id) => JSON.parse(readFileSync(join(home, ".verify", `${id}.json`), "utf8"));

test("[INV-module-verify-1] a missing runtime check is not-installed: strict fails, the receipt says verified-partial", async () => {
  const { home, cleanup } = makeHome();
  try {
    goodModule(home, "test-fxgood");
    const loose = await verifyTargets(home, ["test-fxgood"], opts());
    assert.equal(loose.ok, true);
    assert.equal(resultOf(loose, "test-fxgood", "C07").status, "not-installed");
    assert.equal(receiptOf(home, "test-fxgood").status, "verified-partial");
    const strict = await verifyTargets(home, ["test-fxgood"], opts({ strict: true }));
    assert.equal(strict.ok, false);
    assert.ok(strict.targets[0].failed.includes("C07"));
    assert.equal(receiptOf(home, "test-fxgood").status, "verified-partial");
  } finally { cleanup(); }
});

test("a good module with every check present passes --strict, writes a receipt and is skipped by --changed until it changes", async () => {
  const { home, cleanup } = makeHome({ runtime: true });
  try {
    const dir = goodModule(home, "test-fxgood");
    const first = await verifyTargets(home, ["test-fxgood"], opts({ strict: true }));
    assert.equal(first.ok, true, JSON.stringify(first.targets[0].failed));
    const receipt = receiptOf(home, "test-fxgood");
    assert.equal(receipt.status, "verified");
    assert.equal(receipt.strict, true);
    const again = await verifyTargets(home, ["test-fxgood"], opts({ strict: true, changed: true }));
    assert.equal(again.targets[0].skipped, "unchanged");
    write(dir, { "src/index.ts": `${readFileSync(join(dir, "src/index.ts"), "utf8")}\nexport const EXTRA = 1;\n` });
    const changed = await verifyTargets(home, ["test-fxgood"], opts({ strict: true, changed: true }));
    assert.equal(changed.targets[0].skipped, undefined);
  } finally { cleanup(); }
});

test("[INV-module-verify-2] --changed never skips a target whose last run failed, was partial, or was less strict", async () => {
  const { home, cleanup } = makeHome({ runtime: true });
  try {
    goodModule(home, "test-fxgood");
    await verifyTargets(home, ["test-fxgood"], opts());
    const stricter = await verifyTargets(home, ["test-fxgood"], opts({ strict: true, changed: true }));
    assert.equal(stricter.targets[0].skipped, undefined, "a non-strict receipt does not satisfy a strict run");
    await verifyTargets(home, ["test-fxgood"], opts({ fast: true }));
    assert.equal(receiptOf(home, "test-fxgood").strict, true, "a --fast run writes no receipt");
    // C08 fails while a flag file outside the module exists: the module, the tools and the key stay the same.
    stubRuntime(home, { C08: 'import { existsSync } from "node:fs";\nexport function check(s, ctx) { return existsSync(`${ctx.home}/fail-now`) ? { findings: [{ rule: "C08.bad", file: ".", line: 0, message: "no", severity: "error" }], scanned: 1 } : { findings: [], scanned: 1 }; }' });
    await verifyTargets(home, ["test-fxgood"], opts({ strict: true }));
    write(home, { "fail-now": "1" });
    const failing = await verifyTargets(home, ["test-fxgood"], opts({ strict: true }));
    assert.equal(failing.ok, false);
    assert.equal(receiptOf(home, "test-fxgood").status, "draft");
    rmSync(join(home, "fail-now"));
    const retried = await verifyTargets(home, ["test-fxgood"], opts({ strict: true, changed: true }));
    assert.equal(retried.targets[0].skipped, undefined, "a failed receipt is never skipped");
    assert.equal(retried.ok, true);
  } finally { cleanup(); }
});

test("[INV-module-verify-3] one run lists every failing check of every target and never stops at the first failure", async () => {
  const { home, cleanup } = makeHome({ runtime: true });
  try {
    goodModule(home, "test-fxbroken");
    rmSync(join(home, "modules", "test-fxbroken", "CHANGELOG.md"));
    write(join(home, "modules", "test-fxbroken"), { "src/extra.ts": "export const k = process.env.FX_OTHER;\n" });
    goodModule(home, "test-fxgood");
    const r = await verifyTargets(home, ["test-fxbroken", "test-fxgood"], opts());
    assert.equal(r.targets.length, 2);
    const broken = r.targets[0];
    assert.deepEqual(broken.failed, ["C02", "C06"]);
    assert.equal(broken.checks.length, 25, "every check ran on the failing target");
    assert.equal(r.targets[1].ok, true);
  } finally { cleanup(); }
});

test("[INV-module-verify-4] a check that passes only on its rerun is pass-on-rerun, never a plain pass", async () => {
  const { home, cleanup } = makeHome({ runtime: true });
  try {
    goodModule(home, "test-fxgood");
    stubRuntime(home, { C20: [
      'import { existsSync, writeFileSync } from "node:fs";',
      'export const meta = { id: "C20", title: "flaky stub", rerunOnFail: true };',
      'export function check(s, ctx) { const f = `${ctx.home}/first-try`; if (!existsSync(f)) { writeFileSync(f, "1"); return { findings: [{ rule: "C20.flaky", file: ".", line: 0, message: "first try fails", severity: "error" }], scanned: 1 }; } return { findings: [], scanned: 1 }; }',
    ].join("\n") });
    const r = await verifyTargets(home, ["test-fxgood"], opts());
    assert.equal(resultOf(r, "test-fxgood", "C20").status, "pass-on-rerun");
    assert.deepEqual(receiptOf(home, "test-fxgood").flaky, ["C20"]);
    const text = targetLines(r.targets[0]).at(-1);
    assert.match(text, /PASS-ON-RERUN \(C20\): not a clean pass/);
  } finally { cleanup(); }
});

test("[INV-module-verify-44] a check that declares partial makes the receipt verified-partial, never verified", async () => {
  const { home, cleanup } = makeHome({ runtime: true });
  try {
    goodModule(home, "test-fxgood");
    stubRuntime(home, { C09: 'export const meta = { id: "C09", title: "partial stub" };\nexport function check() { return { status: "partial", reason: "one of two suites ran", findings: [], scanned: 1 }; }' });
    const r = await verifyTargets(home, ["test-fxgood"], opts());
    assert.equal(resultOf(r, "test-fxgood", "C09").status, "partial");
    assert.equal(r.targets[0].status, "verified-partial");
    assert.equal(receiptOf(home, "test-fxgood").status, "verified-partial");
  } finally { cleanup(); }
});

test("[INV-module-verify-45] --changed re-runs when tools/scanners changes or a survey repository's checked-out commit moves", async () => {
  const { home, cleanup } = makeHome({ runtime: true });
  try {
    goodModule(home, "test-fxgood");
    // A private copy of the scanners (the shared one is linked read-only; in a probe scratch copy FOUNDRY/tools/scanners
    // is itself a link, so dereference it), and a survey root with one repository. The edit below must never reach
    // the real scanners: refuse to go on unless the copy is a real directory of the temp home.
    rmSync(join(home, "tools", "scanners"));
    cpSync(realpathSync(join(FOUNDRY, "tools", "scanners")), join(home, "tools", "scanners"), { recursive: true, dereference: true });
    assert.equal(lstatSync(join(home, "tools", "scanners")).isSymbolicLink(), false);
    assert.equal(realpathSync(join(home, "tools", "scanners")), join(realpathSync(home), "tools", "scanners"));
    const survey = join(home, "survey");
    write(home, { "BUILD-PLAN.json": { units: [{ id: "test-tool", dest: "tools/test-tool", layer: "tooling", kind: "tool", track: "node", depends_on: [], sources: [{ repo: "Zz-Repo" }] }] } });
    write(survey, { "zz-repo/.git/HEAD": "ref: refs/heads/main\n", "zz-repo/.git/refs/heads/main": `${"a".repeat(40)}\n` });
    const env = { ...process.env, FOUNDRY_SURVEY_ROOT: survey };
    const changed = async () => (await verifyTargets(home, ["test-fxgood"], opts({ changed: true, env }))).targets[0].skipped;
    await verifyTargets(home, ["test-fxgood"], opts({ env }));
    assert.equal(await changed(), "unchanged");
    write(home, { "tools/scanners/NOTE.md": "A local note.\n" });
    assert.equal(await changed(), undefined, "a scanners edit is a toolchain change");
    assert.equal(await changed(), "unchanged");
    write(survey, { "zz-repo/.git/refs/heads/main": `${"b".repeat(40)}\n` });
    assert.equal(await changed(), undefined, "a survey repository moving to another commit re-verifies (C24 reads it)");
    assert.equal(await changed(), "unchanged");
  } finally { cleanup(); }
});

test("[INV-module-verify-46] --changed re-runs when the brand denylist C13 applies changes: a newly surveyed repository or FOUNDRY_DENYLIST_EXTRA", () => {
  const { home, cleanup } = makeHome({ runtime: true });
  const scratch = mkdtempSync(join(tmpdir(), "mv-deny-"));
  try {
    // The scanners build the denylist from the survey index next to them, once per process: copy them into the temp
    // home (a real directory, never a link to the shared copy) and run each verify in its own process, as the CLI does.
    rmSync(join(home, "tools", "scanners"));
    cpSync(realpathSync(join(FOUNDRY, "tools", "scanners")), join(home, "tools", "scanners"), { recursive: true, dereference: true });
    assert.equal(lstatSync(join(home, "tools", "scanners")).isSymbolicLink(), false);
    const names = [["van", "torel"].join(""), ["quell", "mor"].join("")];
    goodModule(home, "test-fxgood", { files: { "src/notes.ts": `// Reads ${names[0]} and ${names[1]} feeds.\nexport const NOTE = 1;\n` } });
    const survey = join(home, "docs", "portfolio");
    write(survey, { [`_index/${["secrets", "report"].join("-")}.md`]: "# Report\n\nNothing to report.\n", "_index/repos.md": "| Repo | Notes |\n|---|---|\n", "qx-first/notes.md": "# Notes\n" });
    write(scratch, { "run.mjs": `const { verifyTargets } = await import(${JSON.stringify(join(GATES, "verify.mjs"))});\nconst r = await verifyTargets(process.argv[2], ["test-fxgood"], { strict: true, changed: process.argv[3] === "changed" });\nconst t = r.targets[0];\nprocess.stdout.write(JSON.stringify({ ok: r.ok, skipped: t.skipped ?? null, c13: (t.checks.find((c) => c.id === "C13") ?? {}).findings?.map((f) => f.rule) ?? null }));\n`, "extra.txt": `client: ${names[1]}\n` });
    const base = Object.fromEntries(Object.entries(process.env).filter(([k]) => k !== "NODE_TEST_CONTEXT" && k !== "FOUNDRY_DENYLIST_EXTRA"));
    const verify = (mode, extra = {}) => {
      const r = spawnSync(process.execPath, [join(scratch, "run.mjs"), home, mode], { encoding: "utf8", cwd: scratch, env: { ...base, ...extra }, timeout: 120_000 });
      assert.equal(r.status, 0, r.stderr);
      return JSON.parse(r.stdout);
    };
    const full = verify("full");
    assert.equal(full.ok, true, JSON.stringify(full));
    assert.deepEqual(full.c13, []);
    assert.equal(verify("changed").skipped, "unchanged");
    write(survey, { [`${names[0]}/notes.md`]: "# Notes\n" });
    const after = verify("changed");
    assert.equal(after.skipped, null, "a newly surveyed repository re-verifies under --changed");
    assert.equal(after.ok, false);
    assert.ok(after.c13.includes("brand.repo-name"), JSON.stringify(after.c13));
    rmSync(join(survey, names[0]), { recursive: true });
    assert.equal(verify("changed").ok, true);
    assert.equal(verify("changed").skipped, "unchanged");
    const withExtra = verify("changed", { FOUNDRY_DENYLIST_EXTRA: join(scratch, "extra.txt") });
    assert.equal(withExtra.skipped, null, "a name added through FOUNDRY_DENYLIST_EXTRA re-verifies under --changed");
    assert.ok(withExtra.c13.includes("brand.client-name"), JSON.stringify(withExtra.c13));
  } finally { cleanup(); rmSync(scratch, { recursive: true, force: true }); }
});

test("[INV-module-verify-5] a check that scanned less than it must is a vacuous failure, not a pass", async () => {
  const { home, cleanup } = makeHome({ runtime: true });
  try {
    goodModule(home, "test-fxgood");
    stubRuntime(home, { C09: 'export const meta = { id: "C09", title: "empty stub", minScanned: 1 };\nexport function check() { return { findings: [], scanned: 0 }; }' });
    const r = await verifyTargets(home, ["test-fxgood"], opts());
    const c09 = resultOf(r, "test-fxgood", "C09");
    assert.equal(c09.status, "fail");
    assert.deepEqual(c09.findings.map((f) => f.rule), ["C09.vacuous"]);
  } finally { cleanup(); }
});

test("[INV-module-verify-12] the receipt's content hash is the one foundry index computes, so the index can record it", async () => {
  const { home, cleanup } = makeHome({ runtime: true });
  try {
    goodModule(home, "test-fxgood");
    await verifyTargets(home, ["test-fxgood"], opts());
    const reg = buildRegistry(loadRegistry(home), home);
    assert.match(receiptOf(home, "test-fxgood").content_hash, /^sha256:[0-9a-f]{64}$/);
    assert.equal(reg.modules["test-fxgood"].content_hash, receiptOf(home, "test-fxgood").content_hash);
    assert.equal(reg.modules["test-fxgood"].verified_hash, receiptOf(home, "test-fxgood").content_hash);
  } finally { cleanup(); }
});

test("[INV-module-verify-16] a receipt records the toolchain, the node version, the commit and whether the tree was dirty", async () => {
  const { home, cleanup } = makeHome({ runtime: true });
  try {
    goodModule(home, "test-fxgood");
    await verifyTargets(home, ["test-fxgood"], opts());
    const r = receiptOf(home, "test-fxgood");
    assert.equal(r.toolchain.node, process.versions.node);
    assert.ok("sha" in r.git && "dirty" in r.git);
    assert.match(r.toolchain.gates, /^[0-9a-f]{64}$/);
    assert.equal(Object.keys(r.checks).length, 25);
  } finally { cleanup(); }
});

test("[INV-module-verify-15] a heavy check runs in a child under run-heavy with its weight and a timeout; no gate file kills by name", async () => {
  const { home, cleanup } = makeHome({ runtime: true });
  try {
    goodModule(home, "test-fxgood");
    write(home, { "tools/toolchain/run-heavy": '#!/bin/sh\necho "$@" >> "$(dirname "$0")/calls.txt"\nwhile [ "$1" != "--" ]; do shift; done\nshift\nexec "$@"\n' });
    chmodSync(join(home, "tools/toolchain/run-heavy"), 0o755);
    stubRuntime(home, { C21: 'export const meta = { id: "C21", title: "heavy stub", heavy: "postgres", timeoutSec: 60 };\nexport function check() { return { findings: [], scanned: 2 }; }' });
    const r = await verifyTargets(home, ["test-fxgood"], opts());
    const c21 = resultOf(r, "test-fxgood", "C21");
    assert.equal(c21.status, "pass");
    assert.equal(c21.scanned, 2);
    const calls = readFileSync(join(home, "tools/toolchain/calls.txt"), "utf8");
    assert.match(calls, /^--postgres -- /);
    const source = readdirSync(GATES, { recursive: true }).filter((f) => /\.mjs$/.test(f) && !f.startsWith("test")).map((f) => readFileSync(join(GATES, f), "utf8")).join("\n");
    assert.doesNotMatch(source, /\bpkill\b|\bkillall\b/);
    const engine = readFileSync(join(GATES, "verify.mjs"), "utf8");
    assert.match(engine, /const sec = seconds\(entry\.meta, 900\);/);
    assert.match(engine, /timeout: sec \* 1000/);
  } finally { cleanup(); }
});

function listing(root) {
  return readdirSync(root, { recursive: true }).filter((f) => !String(f).startsWith("tools/scanners")).map((f) => `${f}:${statSync(join(root, f)).isDirectory() ? "d" : statSync(join(root, f)).size}`).sort();
}

test("[INV-module-verify-11] a run opens no network socket and writes nothing outside .verify/", () => {
  const { home, cleanup } = makeHome({ runtime: true });
  const scratch = mkdtempSync(join(tmpdir(), "mv-net-"));
  try {
    goodModule(home, "test-fxgood");
    write(scratch, {
      "no-network.mjs": [
        'import net from "node:net"; import dns from "node:dns"; import tls from "node:tls"; import { appendFileSync } from "node:fs";',
        `const log = ${JSON.stringify(join(scratch, "attempts.txt"))};`,
        'const refuse = () => { appendFileSync(log, "x\\n"); throw new Error("network refused by the test"); };',
        "net.Socket.prototype.connect = refuse; net.connect = refuse; net.createConnection = refuse; tls.connect = refuse; dns.lookup = refuse; dns.promises.lookup = refuse;",
      ].join("\n"),
      "run.mjs": `const { verifyTargets } = await import(${JSON.stringify(join(GATES, "verify.mjs"))});\nconst r = await verifyTargets(process.argv[2], ["test-fxgood"], { denylist: ${JSON.stringify(DENYLIST)}, strict: true });\nprocess.exitCode = r.ok ? 0 : 1;\n`,
    });
    const before = listing(home);
    const gatesBefore = listing(GATES);
    const r = spawnSync(process.execPath, ["--import", join(scratch, "no-network.mjs"), join(scratch, "run.mjs"), home], { encoding: "utf8", cwd: home });
    assert.equal(r.status, 0, r.stderr);
    assert.equal(existsSync(join(scratch, "attempts.txt")), false, "no socket or lookup was attempted");
    const added = listing(home).filter((l) => !before.includes(l)).map((l) => l.split(":")[0]);
    assert.deepEqual(added.filter((f) => f !== ".verify" && !f.startsWith(".verify/")), []);
    assert.ok(added.includes(".verify/test-fxgood.json"));
    assert.deepEqual(listing(GATES).filter((l) => !gatesBefore.includes(l) && !l.startsWith("test")), []);
  } finally { cleanup(); rmSync(scratch, { recursive: true, force: true }); }
});

test("the CLI verifies a fixture path, prints not-installed for absent runtime checks and exits 1 under --strict", () => {
  const { home, cleanup } = makeHome();
  try {
    goodModule(home, "test-fxgood");
    for (const dir of ["gates", "cli", "schema"]) symlinkSync(join(FOUNDRY, "tools", dir), join(home, "tools", dir));
    const r = spawnSync(process.execPath, [join(FOUNDRY, "bin", "foundry.mjs"), "verify", join(home, "modules", "test-fxgood"), "--strict", "--json"], { encoding: "utf8", env: { ...process.env, FOUNDRY_HOME: home } });
    assert.equal(r.status, 1, r.stderr);
    const out = JSON.parse(r.stdout);
    const target = out.targets[0];
    assert.equal(target.status, "verified-partial");
    assert.ok(target.checks.filter((c) => c.group === "runtime").every((c) => c.status === "not-installed"));
    assert.ok(target.checks.filter((c) => c.group === "static").every((c) => ["pass", "not-applicable", "skipped"].includes(c.status)), JSON.stringify(target.checks.filter((c) => c.status === "fail")));
    assert.match(r.stderr, /FND-E050/);
    assert.ok(existsSync(join(home, ".verify", "test-fxgood.json")));
  } finally { cleanup(); }
});
