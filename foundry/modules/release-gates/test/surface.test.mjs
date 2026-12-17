import assert from "node:assert/strict";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import {
  buildStatus, CHECKS, defaultSteps, DEFAULTS, findArtefacts, findHandTypedCounts, formatStatusText, loadGateConfig, loadIntegrityConfig,
  REPORT_SCHEMA, resolveConfig, runGitleaks, scanDocs, SECRET_RULES, STATUS_SCHEMA, STEP_STATUSES, UsageError, writeStatus,
} from "../src/index.mjs";
import { NODE, schema, scratch, validate, writeTree } from "./helpers.mjs";

// One sample per built-in rule, assembled at test time from pieces so no whole secret shape is committed.
const SAMPLES = {
  "private-key": ["-----BEGIN RSA PRIV", "ATE KEY-----"],
  "aws-access-key": ["AKIA", "Z3K9QW7XR2TM4NBP"],
  "github-token": ["ghp", "_", "a1B2c3D4e5F6g7H8i9J0k1L2m3N4o5P6q7R8"],
  "slack-token": ["xox", "b-", "1234567890-abcdefghij"],
  "payment-live-key": ["rzp", "_live_", "Ab12Cd34Ef56Gh"],
  "google-api-key": ["AIza", "SyA1b2C3d4E5f6G7h8I9j0K1l2M3n4O5p6Q"],
  "llm-api-key": ["sk-", "ant-", "a1B2c3D4e5F6g7H8i9J0k1L2m3N4o5P6"],
  jwt: ["eyJhbGciOiJIUzI1NiJ9", ".", "eyJzdWIiOiIxMjM0NTY3ODkwIn0", ".", "dozjgNryP4J3jVmNHl0w5N"],
  "chat-bot-token": ["123456789", ":AA", "Hk3mP9qR2sT5vW8yZ1bC4dF7gJ0kL3nQ6"],
  "url-credentials": ["postgres://app:", "Xq9vLm2Rt8Kw", "@db.internal:5432/app"],
  "secret-assignment": ["SESSION_SECRET=", "q8Vm2Lr9xWp4Ks7BnHd3"],
};

test("every built-in secret rule flags its sample and ignores a placeholder; ids are unique", () => {
  assert.deepEqual(SECRET_RULES.map((r) => r.id).sort(), Object.keys(SAMPLES).sort());
  const files = { "a.md": Object.values(SAMPLES).map((p) => p.join("")).join("\n") };
  const found = scanDocs("/", ["a.md"], { read: (f) => files[f] ?? null });
  assert.deepEqual(found.map((f) => f.kind).filter((k) => k.startsWith("secret:")), Object.keys(SAMPLES).map((id) => `secret:${id}`));
  const clean = ["SESSION_SECRET=CHANGE_ME_session_secret_value", "postgres://user:password@localhost/db", "API_TOKEN=${API_TOKEN_FROM_ENV_VAR}", "PASSWORD=aaaaaaaaaaaaaaaaaaaa"].join("\n");
  assert.deepEqual(scanDocs("/", ["b.md"], { read: () => clean }), []);
});

test("truncated-log markers in a pasted log are findings", () => {
  const text = "ok\n[... 4,096 bytes truncated]\n(output truncated)\nfine line\n";
  assert.deepEqual(scanDocs("/", ["log.md"], { read: () => text }).map((f) => `${f.line}:${f.kind}`), ["2:truncated-log", "3:truncated-log"]);
});

test("status document helpers agree with the published schema and write both files", (t) => {
  const s = schema("status.schema.json");
  assert.equal(STATUS_SCHEMA, s.properties.schema.const);
  assert.deepEqual(STEP_STATUSES, s.properties.steps.items.properties.status.enum);
  assert.equal(REPORT_SCHEMA, schema("integrity.schema.json").properties.schema.const);
  const results = [
    { id: "a", blocking: true, status: "pass", attempts: 1, exitCode: 0, reason: null, log: "a.log", counts: null, firstCounts: null, rerunCounts: null, rerunCommand: false, durationMs: 3 },
    { id: "b", blocking: false, status: "fail", attempts: 2, exitCode: 2, reason: "exit 2", log: "b.log", counts: null, firstCounts: null, rerunCounts: null, rerunCommand: false, durationMs: 4 },
  ];
  const status = buildStatus(results, { selection: { only: null, shard: null, lastFailed: false }, startedAt: 0, durationMs: 7 });
  assert.deepEqual(validate(status, s), []);
  assert.equal(status.verdict, "PASS", "an advisory failure does not fail the release");
  assert.equal(formatStatusText(status), "PASS            a\nFAIL(2)         b  ([advisory] exit 2)\nALL-DONE verdict=PASS pass=1 flaky=0 fail=1 unavailable=0 not-run=0\n");
  const dir = scratch(t);
  writeStatus(join(dir, "out"), status);
  assert.ok(existsSync(join(dir, "out", "status.json")) && existsSync(join(dir, "out", "status.txt")));
});

test("loadGateConfig reads an .mjs config; defaultSteps keeps only known scripts and refuses a missing package.json", async (t) => {
  const dir = scratch(t);
  writeFileSync(join(dir, "gate.config.mjs"), `export default { outDir: "out", steps: [{ id: "one", cmd: ${JSON.stringify([NODE, "-e", "0"])} }] };\n`);
  const cfg = await loadGateConfig(dir);
  assert.deepEqual(cfg.steps.map((s) => s.id), ["one"]);
  assert.equal(cfg.outDir, join(dir, "out"));
  writeTree(dir, { "package.json": JSON.stringify({ scripts: { build: "x", typecheck: "y", dev: "z" } }) });
  assert.deepEqual(defaultSteps(dir).map((s) => s.id), ["typecheck", "build", "integrity"]);
  const empty = scratch(t);
  assert.throws(() => defaultSteps(empty), UsageError);
  writeFileSync(join(empty, "gate.config.json"), JSON.stringify({ steps: [], extra: 1 }));
  await assert.rejects(loadGateConfig(empty), /unknown keys: extra/);
});

test("integrity config: defaults are complete, bad values are usage errors, a missing named file is refused", (t) => {
  assert.deepEqual(CHECKS, ["tree", "scan", "drift"]);
  assert.deepEqual(Object.keys(resolveConfig({})).sort(), Object.keys(DEFAULTS).sort());
  assert.throws(() => resolveConfig({ secretPatterns: [{ id: "x", regex: "(" }] }), /does not compile/);
  assert.throws(() => resolveConfig({ docs: "docs/**" }), /list of strings/);
  assert.throws(() => resolveConfig({ maxFileBytes: -1 }), /positive integer/);
  const dir = scratch(t);
  assert.equal(loadIntegrityConfig(dir).file, null);
  assert.throws(() => loadIntegrityConfig(dir, "nope.json"), /not found/);
});

test("artefacts: oversized tracked files are flagged; patches/ and .env.example are allowed", (t) => {
  const dir = scratch(t);
  writeTree(dir, { "big.json": "x".repeat(300), "small.json": "{}", "patches/pkg.patch": "-", ".env.example": "A=" });
  assert.deepEqual(findArtefacts(dir, ["big.json", "small.json", "patches/pkg.patch", ".env.example"], { maxFileBytes: 100 }).map((f) => `${f.path}:${f.kind}`), ["big.json:large-file"]);
});

test("hand-typed pass counts are flagged unless the line points at the generated status file", () => {
  const text = ["We have 143 tests passing.", "12/12 checks green", "See .gate/status.txt: 143 tests passing", "There are 25 modules.", "3 e2e tests pass"].join("\n");
  assert.deepEqual(findHandTypedCounts("/", ["d.md"], { read: () => text }).map((f) => f.line), [1, 2, 5]);
});

test("runGitleaks reports unavailable, with a reason, when gitleaks is not on PATH", (t) => {
  const dir = scratch(t);
  const old = process.env.PATH;
  process.env.PATH = join(dir, "empty-bin");
  t.after(() => { process.env.PATH = old; });
  const r = runGitleaks(dir);
  process.env.PATH = old;
  assert.deepEqual(r, { status: "unavailable", reason: "gitleaks is not installed", findings: [] });
  assert.ok(readFileSync(join(import.meta.dirname, "..", "AGENT.md"), "utf8").includes("--gitleaks"));
});
