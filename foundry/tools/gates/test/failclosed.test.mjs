// Fail-closed guarantees of the engine: a check that crashes, hangs, times out, exits early, returns garbage, declares
// itself skipped over its own errors, or never ran is never a pass; --changed re-runs whenever anything a check reads
// changed; --all never leaves a broken module directory out.
import { test } from "node:test";
import assert from "node:assert/strict";
import { chmodSync, mkdirSync, readFileSync, symlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { verifyTargets } from "../verify.mjs";
import { DENYLIST, FOUNDRY, GATES, PROVENANCE, goodModule, makeHome, resultOf, stubRuntime, write } from "./helpers.mjs";

const opts = (extra = {}) => ({ denylist: DENYLIST, env: process.env, ...extra });
const receiptOf = (home, id) => JSON.parse(readFileSync(join(home, ".verify", `${id}.json`), "utf8"));
const errorFinding = '{ rule: "CXX.bad", file: ".", line: 0, message: "bad", severity: "error" }';
const stub = (id, body, meta = "") => `export const meta = { id: "${id}", title: "stub ${id}"${meta} };\n${body}`;
// A child of the test runner inherits NODE_TEST_CONTEXT and would report in the runner's private format; drop it.
const childEnv = (home) => ({ ...Object.fromEntries(Object.entries(process.env).filter(([k]) => k !== "NODE_TEST_CONTEXT")), FOUNDRY_HOME: home });

test("[INV-module-verify-25] a check that throws is status error: the receipt is draft and the run is not ok, strict or not", async () => {
  const { home, cleanup } = makeHome({ runtime: true });
  try {
    goodModule(home, "test-fxgood");
    stubRuntime(home, { C08: stub("C08", 'export function check() { throw new Error("boom"); }') });
    for (const strict of [false, true]) {
      const r = await verifyTargets(home, ["test-fxgood"], opts({ strict }));
      const c08 = resultOf(r, "test-fxgood", "C08");
      assert.equal(c08.status, "error");
      assert.match(c08.reason, /check crashed/);
      assert.equal(r.ok, false);
      assert.deepEqual(r.targets[0].failed, ["C08"]);
      assert.equal(receiptOf(home, "test-fxgood").status, "draft");
    }
  } finally { cleanup(); }
});

test("[INV-module-verify-26] a heavy child that times out, exits early or prints only its own JSON is error, never that JSON", async () => {
  const { home, cleanup } = makeHome({ runtime: true });
  try {
    goodModule(home, "test-fxgood");
    write(home, { "tools/toolchain/run-heavy": '#!/bin/sh\nwhile [ "$1" != "--" ]; do shift; done\nshift\nexec "$@"\n' });
    chmodSync(join(home, "tools/toolchain/run-heavy"), 0o755);
    const print = 'process.stdout.write(JSON.stringify({ findings: [], scanned: 3 }) + "\\n");';
    const heavy = ', heavy: true, timeoutSec: 2, rerunOnFail: false';
    stubRuntime(home, {
      C21: stub("C21", `export function check() { ${print} Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 60000); return { findings: [], scanned: 3 }; }`, heavy),
      C22: stub("C22", `export function check() { ${print} process.exit(1); }`, heavy),
      C25: stub("C25", `export function check() { ${print} process.exit(0); }`, heavy),
      C20: stub("C20", "export function check() { return { findings: [], scanned: 4 }; }", heavy),
    });
    const r = await verifyTargets(home, ["test-fxgood"], opts({ strict: true }));
    const reason = (id) => `${resultOf(r, "test-fxgood", id).status}: ${resultOf(r, "test-fxgood", id).reason}`;
    assert.equal(reason("C21"), "error: timed out after 2s");
    assert.equal(reason("C22"), "error: child exited 1");
    assert.equal(reason("C25"), "error: child printed no result");
    assert.equal(resultOf(r, "test-fxgood", "C20").status, "pass", "a well-behaved heavy check still passes through its marked line");
    assert.equal(resultOf(r, "test-fxgood", "C20").scanned, 4);
    assert.equal(r.ok, false);
    assert.equal(receiptOf(home, "test-fxgood").status, "draft");
  } finally { cleanup(); }
});

test("[INV-module-verify-27] --changed re-runs after PROVENANCE.md, an excluded file or a dependency directory changes", async () => {
  const { home, cleanup } = makeHome({ runtime: true });
  try {
    const dir = goodModule(home, "test-fxgood", { over: { files: { exclude: ["PROVENANCE.md", "PINS-REQUEST.json", "NOTES.md"], scaffold: [] } }, files: { "NOTES.md": "Notes.\n" } });
    const changed = async () => (await verifyTargets(home, ["test-fxgood"], opts({ strict: true, changed: true }))).targets[0].skipped;
    await verifyTargets(home, ["test-fxgood"], opts({ strict: true }));
    assert.equal(await changed(), "unchanged");
    write(dir, { "PROVENANCE.md": "# Provenance\n" });
    assert.equal(await changed(), undefined, "a gutted PROVENANCE.md is re-verified");
    assert.equal(await changed(), undefined, "and stays red until it is fixed");
    write(dir, { "PROVENANCE.md": PROVENANCE });
    assert.equal((await verifyTargets(home, ["test-fxgood"], opts({ strict: true }))).ok, true);
    assert.equal(await changed(), "unchanged");
    write(dir, { "NOTES.md": "Other notes.\n" });
    assert.equal(await changed(), undefined, "an excluded file is still part of the key");
    assert.equal(await changed(), "unchanged");
    mkdirSync(join(dir, "node_modules"));
    assert.equal(await changed(), undefined, "a dependency directory appearing is part of the key");
  } finally { cleanup(); }
});

test("[INV-module-verify-28] --changed re-runs when an input outside the module changes: design-lint appears, CATALOG.md changes", async () => {
  const { home, cleanup } = makeHome({ runtime: true });
  try {
    goodModule(home, "test-fxgood");
    const changed = async () => (await verifyTargets(home, ["test-fxgood"], opts({ changed: true }))).targets[0].skipped;
    await verifyTargets(home, ["test-fxgood"], opts());
    assert.equal(await changed(), "unchanged");
    write(home, { "modules/design-lint/rules.json": { rules: [] } });
    assert.equal(await changed(), undefined, "design-lint landing re-verifies (C14 reads it)");
    assert.equal(await changed(), "unchanged");
    write(home, { "CATALOG.md": "# Catalog\n" });
    assert.equal(await changed(), undefined, "a catalog change re-verifies (C17 reads it)");
  } finally { cleanup(); }
});

test("[INV-module-verify-29] --changed re-runs when the toolchain changes: module-verify-runtime appearing defeats an unchanged receipt", async () => {
  const { home, cleanup } = makeHome();
  try {
    goodModule(home, "test-fxgood");
    const changed = async () => (await verifyTargets(home, ["test-fxgood"], opts({ changed: true }))).targets[0].skipped;
    await verifyTargets(home, ["test-fxgood"], opts());
    assert.equal(receiptOf(home, "test-fxgood").status, "verified-partial");
    assert.equal(await changed(), "unchanged");
    stubRuntime(home);
    assert.equal(await changed(), undefined, "installing the runtime checks re-verifies");
    assert.equal(receiptOf(home, "test-fxgood").status, "verified");
  } finally { cleanup(); }
});

test("[INV-module-verify-30] a skipped or blocked check did not run: the receipt is at most verified-partial and --strict fails", async () => {
  const { home, cleanup } = makeHome({ runtime: true });
  try {
    goodModule(home, "test-fxgood");
    stubRuntime(home, {
      C09: stub("C09", 'export function check() { return { status: "skipped", reason: "nothing to run", findings: [], scanned: 0 }; }'),
      C10: stub("C10", 'export function check() { return { status: "blocked", reason: "waiting", findings: [], scanned: 0 }; }'),
    });
    const loose = await verifyTargets(home, ["test-fxgood"], opts());
    assert.equal(loose.ok, true);
    assert.equal(receiptOf(home, "test-fxgood").status, "verified-partial");
    const strict = await verifyTargets(home, ["test-fxgood"], opts({ strict: true }));
    assert.equal(strict.ok, false);
    assert.deepEqual(strict.targets[0].failed, ["C09", "C10"]);
    goodModule(home, "test-fxpanel", { over: { layer: "ui" } });
    const ui = await verifyTargets(home, ["test-fxpanel"], opts({ strict: true }));
    assert.equal(resultOf(ui, "test-fxpanel", "C14").status, "skipped");
    assert.ok(ui.targets[0].failed.includes("C14"), "a ui module without design-lint cannot pass --strict");
  } finally { cleanup(); }
});

test("[INV-module-verify-31] an error finding wins over a status the check declares (skipped, not-applicable, partial)", async () => {
  const { home, cleanup } = makeHome({ runtime: true });
  try {
    goodModule(home, "test-fxgood");
    stubRuntime(home, Object.fromEntries([["C08", "skipped"], ["C09", "not-applicable"], ["C10", "partial"], ["C15", "offline"]].map(([id, status]) =>
      [id, stub(id, `export function check() { return { status: "${status}", findings: [${errorFinding}], scanned: 1 }; }`)])));
    const r = await verifyTargets(home, ["test-fxgood"], opts());
    for (const id of ["C08", "C09", "C10", "C15"]) {
      assert.equal(resultOf(r, "test-fxgood", id).status, "fail", id);
      assert.equal(resultOf(r, "test-fxgood", id).findings.length, 1, `${id} keeps its finding`);
    }
    assert.equal(r.ok, false);
    assert.equal(receiptOf(home, "test-fxgood").status, "draft");
  } finally { cleanup(); }
});

test("[INV-module-verify-32] a malformed result is error and a severity other than warning or info counts as an error", async () => {
  const { home, cleanup } = makeHome({ runtime: true });
  try {
    goodModule(home, "test-fxgood");
    const bodies = {
      C07: "return 42;", C08: 'return { findings: "abc", scanned: 1 };', C09: "return null;", C10: 'return { findings: [], scanned: "many" };',
      C15: 'return { status: "great", findings: [], scanned: 1 };', C16: "return { findings: [7], scanned: 1 };",
      C18: 'return { findings: [{ rule: "C18.x", file: ".", line: 0, message: "m", severity: "critical" }], scanned: 1 };',
      C20: 'return { findings: [{ rule: "C20.x", file: ".", line: 0, message: "m" }], scanned: 1 };',
      C21: 'return { findings: [{ rule: "C21.x", file: ".", line: 0, message: "m", severity: "ERROR" }], scanned: 1 };',
      C22: 'return { findings: [{ rule: "C22.x", file: ".", line: 0, message: "m", severity: "warning" }], scanned: 1 };',
    };
    stubRuntime(home, Object.fromEntries(Object.entries(bodies).map(([id, b]) => [id, stub(id, `export function check() { ${b} }`)])));
    const r = await verifyTargets(home, ["test-fxgood"], opts());
    const status = (id) => resultOf(r, "test-fxgood", id).status;
    for (const id of ["C07", "C08", "C09", "C10", "C15", "C16"]) {
      assert.equal(status(id), "error", id);
      assert.match(resultOf(r, "test-fxgood", id).reason, /^malformed result/, id);
    }
    for (const id of ["C18", "C20", "C21"]) assert.equal(status(id), "fail", id);
    assert.equal(status("C22"), "pass");
    assert.equal(r.ok, false);
  } finally { cleanup(); }
});

test("[INV-module-verify-33] a check whose promise never settles is error after its deadline, through both entry points", () => {
  const { home, cleanup } = makeHome({ runtime: true });
  try {
    goodModule(home, "test-fxgood");
    stubRuntime(home, { C08: stub("C08", "export function check() { return new Promise(() => {}); }", ", timeoutSec: 1") });
    // The CLI dispatches `verify` to <home>/tools/gates: link the real units into the temp home (read-only use).
    for (const dir of ["gates", "cli", "schema"]) symlinkSync(join(FOUNDRY, "tools", dir), join(home, "tools", dir));
    for (const entry of [[join(GATES, "verify.mjs")], [join(FOUNDRY, "bin", "foundry.mjs"), "verify"]]) {
      const r = spawnSync(process.execPath, [...entry, "test-fxgood", "--strict", "--json"], { encoding: "utf8", env: childEnv(home), timeout: 120_000 });
      assert.equal(r.status, 1, `${entry.at(-1)}: ${r.stderr}`);
      const c08 = JSON.parse(r.stdout).targets[0].checks.find((c) => c.id === "C08");
      assert.equal(`${c08.status}: ${c08.reason}`, "error: timed out after 1s");
    }
  } finally { cleanup(); }
});

test("[INV-module-verify-34] --all lists every directory under modules/ and every built plan unit, so a broken one fails instead of vanishing", async () => {
  const { home, cleanup } = makeHome({ runtime: true });
  try {
    goodModule(home, "test-fxgood");
    write(home, { "modules/test-two/src/index.ts": "export const x = 1;\n", "modules/Bad_Name/module.json": { id: "bad-name" } });
    write(home, { "BUILD-PLAN.json": { units: [{ id: "test-tool", dest: "tools/test-tool", layer: "tooling", kind: "tool", track: "node", depends_on: [], sources: [] }] }, "tools/test-tool/README.md": "# Tool\n" });
    const r = await verifyTargets(home, [], opts({ all: true, strict: true }));
    assert.deepEqual(r.targets.map((t) => t.id), ["Bad_Name", "test-fxgood", "test-two", "test-tool"]);
    const byId = Object.fromEntries(r.targets.map((t) => [t.id, t]));
    assert.equal(byId["test-two"].ok, false);
    assert.ok(byId["test-two"].failed.includes("C01"));
    assert.equal(byId.Bad_Name.ok, false);
    assert.equal(byId["test-tool"].ok, false, "a tooling unit without lessons.json is a failing target");
    assert.equal(byId["test-fxgood"].ok, true);
    assert.equal(r.ok, false);
    const changed = await verifyTargets(home, [], opts({ changed: true, strict: true }));
    assert.ok(changed.targets.some((t) => t.id === "test-two" && !t.ok), "--changed lists it too, and never skips it");
  } finally { cleanup(); }
});

test("[INV-module-verify-39] a check file that does not load, or whose applies() throws, is that check's error; the other checks still run", async () => {
  const { home, cleanup } = makeHome({ runtime: true });
  try {
    goodModule(home, "test-fxgood");
    stubRuntime(home, { C09: "export const meta = { id: \"C09\", title: \"broken\" };\nexport function check( {", C10: stub("C10", "export function check() { return { findings: [], scanned: 1 }; }", ', applies: () => { throw new Error("x"); }') });
    writeFileSync(join(home, "tools/gates-runtime/checks/C15.mjs"), 'export const meta = { id: "C99", title: "wrong id" };\nexport function check() { return { findings: [], scanned: 1 }; }\n');
    const r = await verifyTargets(home, ["test-fxgood"], opts());
    assert.equal(resultOf(r, "test-fxgood", "C09").status, "error");
    assert.match(resultOf(r, "test-fxgood", "C09").reason, /does not load/);
    assert.match(resultOf(r, "test-fxgood", "C10").reason, /applies\(\) crashed/);
    assert.match(resultOf(r, "test-fxgood", "C15").reason, /FND-E090/);
    assert.equal(resultOf(r, "test-fxgood", "C07").status, "pass");
    assert.deepEqual(r.targets[0].failed, ["C09", "C10", "C15"]);
  } finally { cleanup(); }
});

test("[INV-module-verify-37] a path target's receipt goes to .verify/paths/ and never overwrites the receipt of the module with the same id", async () => {
  const { home, cleanup } = makeHome({ runtime: true });
  try {
    goodModule(home, "test-fxgood");
    await verifyTargets(home, ["test-fxgood"], opts());
    const real = readFileSync(join(home, ".verify", "test-fxgood.json"), "utf8");
    const kit = join(home, "kit");
    write(join(kit, "test-fxgood"), { "module.json": "{ not json" });
    const r = await verifyTargets(home, [join(kit, "test-fxgood")], opts());
    assert.equal(r.ok, false);
    assert.match(r.targets[0].receipt, /^\.verify\/paths\/test-fxgood-[0-9a-f]{16}\.json$/);
    assert.equal(readFileSync(join(home, ".verify", "test-fxgood.json"), "utf8"), real, "the real module's receipt is untouched");
  } finally { cleanup(); }
});
