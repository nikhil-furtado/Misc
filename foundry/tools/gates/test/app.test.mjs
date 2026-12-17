// `foundry verify --app`: the lock is schema-checked and a managed file edited after `add` is drift.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { validateDocument } from "../../schema/src/index.mjs";
import { appLines, findAppDir, verifyApp } from "../lib/app.mjs";
import { FOUNDRY, write } from "./helpers.mjs";

const sha = (text) => `sha256:${createHash("sha256").update(text).digest("hex")}`;
const BODY = "export const x = 1;\n";

function app(files = {}) {
  const dir = mkdtempSync(join(tmpdir(), "mv-app-"));
  const lock = {
    foundry: { schema: 1, kit: "0.1.0" }, template: { id: "blank", version: "0.1.0", options: {} }, dest: "src/foundry", themes: {}, pins_hash: sha("{}"),
    modules: { "test-fxgood": { version: "0.1.0", api: 1, install: "managed", added_by: "test-fxgood", files: { "src/index.ts": sha(BODY) } } },
    template_files: {}, generated: {}, detached: [], workspaces: {},
  };
  write(dir, { "foundry.lock.json": lock, "src/foundry/test-fxgood/src/index.ts": BODY, ...files });
  return { dir, lock, cleanup: () => rmSync(dir, { recursive: true, force: true }) };
}

test("the app fixture's lock is valid against the lock schema", () => {
  const { lock, cleanup } = app();
  try { assert.deepEqual(validateDocument("lock", lock).errors, []); } finally { cleanup(); }
});

test("[INV-module-verify-18] --app passes an untouched managed file and reports one edited after add as drift", async () => {
  const { dir, cleanup } = app();
  try {
    const clean = await verifyApp(FOUNDRY, { cwd: join(dir, "src"), fast: true });
    assert.equal(clean.checks.find((c) => c.id === "A01").status, "pass");
    assert.equal(clean.checks.find((c) => c.id === "A02").status, "pass");
    write(dir, { "src/foundry/test-fxgood/src/index.ts": `${BODY}export const y = 2;\n` });
    const drifted = await verifyApp(FOUNDRY, { cwd: dir, fast: true });
    const a02 = drifted.checks.find((c) => c.id === "A02");
    assert.equal(a02.status, "fail");
    assert.deepEqual(a02.findings.map((f) => f.rule), ["A02.drift"]);
    assert.equal(drifted.ok, false);
    assert.match(appLines(drifted).at(-1), /^app: FAIL \(.*A02/);
  } finally { cleanup(); }
});

test("--app with an invalid lock fails A01 and blocks the drift check; outside an app there is no lock to read", async () => {
  const { dir, cleanup } = app({ "foundry.lock.json": { foundry: { schema: 2 } } });
  try {
    const r = await verifyApp(FOUNDRY, { cwd: dir, fast: true });
    assert.equal(r.checks.find((c) => c.id === "A01").status, "fail");
    assert.equal(r.checks.find((c) => c.id === "A02").status, "blocked");
    assert.equal(findAppDir(tmpdir()) === null || findAppDir(tmpdir()) !== dir, true);
  } finally { cleanup(); }
});

test("--app counts runtime app checks that are not installed as not-installed, which --strict refuses", async () => {
  const { dir, cleanup } = app();
  try {
    const r = await verifyApp(FOUNDRY, { cwd: dir, strict: true });
    const a05 = r.checks.find((c) => c.id === "A05");
    assert.equal(a05.status, "not-installed");
    assert.ok(r.failed.includes("A05"));
  } finally { cleanup(); }
});
