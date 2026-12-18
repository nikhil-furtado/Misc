import assert from "node:assert/strict";
import { chmodSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { applyAllow, checkDocPaths, diffEnvNames, findLocalOnlyFiles, findShadowedSource, integrityMain, runIntegrity } from "../src/index.mjs";
import { captureIo, gitRepo, schema, scratch, validate, writeTree } from "./helpers.mjs";

// Secret-shaped values are assembled at test time so no whole one is ever committed.
const KEY_ID = ["AK", "IA", "Q7XW", "R2ZT", "M4NB", "P8LC"].join("");
const LIVE_KEY = ["sk", "_live_", "4eC39HqLyjW", "DarjtT1zdp7dc"].join("");
const TOKEN_VALUE = ["Zq8", "vT2m", "Lr9x", "Wp4K", "s7Bn", "Hd3J"].join("");
const SECRETS = [KEY_ID, LIVE_KEY, TOKEN_VALUE];
const kinds = (r) => r.findings.map((f) => `${f.path}:${f.line}:${f.kind}`);

async function cli(dir, args) {
  const c = captureIo(dir);
  const code = await integrityMain(args, c.io);
  return { code, text: c.all(), json: args.includes("--json") ? JSON.parse(c.out.join("\n")) : null };
}

test("[INV-release-gates-5] a secret-shaped string in a markdown file is reported by path, line and kind; the value never appears in text or JSON output", async (t) => {
  const dir = gitRepo(t, {
    "README.md": "# App\n",
    "docs/setup.md": `# Setup\n\nAccess key ${KEY_ID} was used.\n\nPayments: ${LIVE_KEY}\n\nAPI_TOKEN=${TOKEN_VALUE}\n\nAPI_TOKEN=CHANGE_ME_long_placeholder_value\n`,
  });
  const text = await cli(dir, ["--only", "scan"]);
  const json = await cli(dir, ["--only", "scan", "--json"]);
  assert.equal(text.code, 1);
  assert.equal(json.code, 1);
  assert.deepEqual(kinds(json.json), ["docs/setup.md:3:secret:aws-access-key", "docs/setup.md:5:secret:payment-live-key", "docs/setup.md:7:secret:secret-assignment"]);
  for (const value of SECRETS) {
    assert.equal(text.text.includes(value), false, "text output leaks a value");
    assert.equal(JSON.stringify(json.json).includes(value), false, "JSON output leaks a value");
    for (const cut of [value.slice(0, 12), value.slice(-12)]) assert.equal(`${text.text}${JSON.stringify(json.json)}`.includes(cut), false, "output leaks part of a value");
  }
  assert.match(text.text, /^docs\/setup\.md:3 {2}secret:aws-access-key {2}/m);
});

test("[INV-release-gates-6] a backticked path in a doc that does not exist is a finding; existing paths, globs, URLs and prose are not", async (t) => {
  const dir = gitRepo(t, {
    "src/real.ts": "export const x = 1;\n",
    "docs/guide.md": "See `src/real.ts` and `../src/real.ts:3`.\nThe tests live in `src/missing.test.ts`.\nNot paths: `src/*.ts`, `https://host.invalid/a.md`, `kind/track`, `<id>/x.md`, `other-repo/lib/x.ts`, `npm run test`.\nGone dir: `docs/old/notes.md`\n",
  });
  const r = runIntegrity(dir, { only: ["drift"] });
  assert.deepEqual(kinds(r), ["docs/guide.md:2:missing-path", "docs/guide.md:4:missing-path"]);
  assert.deepEqual(checkDocPaths(dir, ["docs/guide.md"]).map((f) => f.line), [2, 4]);
});

test("[INV-release-gates-7] a machine-local absolute path in a committed doc or progress log is a finding", async (t) => {
  const dir = gitRepo(t, {
    "docs/PROGRESS.md": `Ran it from /home/${"devbox"}/work/app/scripts.\nOn the laptop: /Users/${"someone"}/code/app.\nWindows: C:\\Users\\${"someone"}\\app\nRelative: scripts/run.sh and ~/app and /usr/bin/env\n`,
  });
  const r = runIntegrity(dir, { only: ["scan"] });
  assert.deepEqual(kinds(r), ["docs/PROGRESS.md:1:machine-path", "docs/PROGRESS.md:2:machine-path", "docs/PROGRESS.md:3:machine-path"]);
});

test("[INV-release-gates-8] an unanchored ignore rule that shadows a source directory is found even when its files are tracked", async (t) => {
  const dir = gitRepo(t, { "src/lib/storage/index.ts": "export {};\n", "src/app.ts": "export {};\n", "src/lib/cache/keep.ts": "export {};\n" });
  // Negation row: "cache/" would shadow src/lib/cache, but "!src/lib/cache/" re-includes it, so it is not reported.
  writeFileSync(join(dir, ".gitignore"), "storage/\n/build/\n__pycache__/\ncache/\n!src/lib/cache/\n");
  writeTree(dir, { "src/lib/storage/new-file.ts": "export {};\n", "build/out.js": "1\n", "src/lib/__pycache__/x.pyc": "\n" });
  const findings = findShadowedSource(dir);
  // The tracked file is a live trap; the new file beside it is the one git skips in silence.
  assert.deepEqual(findings.map((f) => `${f.path}:${f.kind}`), ["src/lib/storage:shadowed-source", "src/lib/storage/index.ts:shadowed-source", "src/lib/storage/new-file.ts:ignored-source"]);
  assert.deepEqual(findLocalOnlyFiles(dir), [], "an ignored file is not local-only: only the shadow check sees it");
  assert.match(findings[0].hint, /\.gitignore:1 "storage\/"; anchor the rule .*"\/storage\/"/);
  const r = runIntegrity(dir, { only: ["tree"] });
  assert.equal(r.ok, false);
  assert.ok(kinds(r).includes("src/lib/storage:0:shadowed-source"));
});

test("[INV-release-gates-9] a source file that exists on disk but is not tracked is reported as local-only", async (t) => {
  const dir = gitRepo(t, { "src/a.ts": "export {};\n" }, { "src/b.ts": "export {};\n", "notes/scratch.txt": "x\n" });
  assert.deepEqual(findLocalOnlyFiles(dir).map((f) => f.path), ["src/b.ts"]);
  assert.deepEqual(kinds(runIntegrity(dir, { only: ["tree"] })), ["src/b.ts:0:local-only"]);
});

test("[INV-release-gates-10] committed artefacts (a cache directory, a diff dump, an env file) and personal data are findings", async (t) => {
  const dir = gitRepo(t, {
    "skills/tool/__pycache__/mod.cpython-313.pyc": "x\n",
    "session.diff": "--- a\n+++ b\n",
    "config/.env": "X=1\n",
    "config/.env.example": "X=\n",
    "patches/fix.patch": "--- a\n",
    "docs/inventory.md": `Owner: ${"jane.roe"}@${"mail-host"}.org, phone +91 98${"765"} 43210\nContact: someone@example.com\n`,
  });
  const r = runIntegrity(dir, { only: ["scan"] });
  assert.deepEqual(kinds(r), ["config/.env:0:artefact", "docs/inventory.md:1:pii:email", "docs/inventory.md:1:pii:phone", "session.diff:0:artefact", "skills/tool/__pycache__/mod.cpython-313.pyc:0:artefact"]);
});

test("[INV-release-gates-11] env name drift between code, .env.example, manifests and README is reported", async (t) => {
  const dir = gitRepo(t, {
    ".env.example": "DATABASE_URL=\nSTALE_SETTING=\n",
    "README.md": "Set `DATABASE_URL` and `MAIL_FROM_ADDRESS`; `NODE_ENV` is the platform's.\n",
    "src/env.ts": "export const db = process.env.DATABASE_URL;\nexport const k = process.env[\"PAYMENT_KEY\"];\nexport const n = process.env.NODE_ENV;\n",
    "src/foundry/mail/module.json": JSON.stringify({ env: [{ name: "MAIL_TRANSPORT" }] }),
    "src/mail.ts": "export const t = process.env.MAIL_TRANSPORT;\n",
    "test/env.test.ts": "process.env.TEST_ONLY_FLAG;\n",
  });
  const r = runIntegrity(dir, { only: ["drift"] });
  assert.deepEqual(kinds(r), [".env.example:2:env-unused", "README.md:1:env-doc-only", "src/env.ts:2:env-undocumented"]);
  assert.match(r.findings[2].hint, /^PAYMENT_KEY is read here/);
  assert.deepEqual(diffEnvNames(dir, { codeFiles: ["src/env.ts"], envFiles: [".env.example"] }).map((f) => f.kind), ["env-undocumented", "env-unused"]);
});

test("[INV-release-gates-12] a check that cannot run is not clean: outside a git work tree the tree check is unavailable and the CLI exits 4", async (t) => {
  const dir = scratch(t);
  writeTree(dir, { "README.md": "# Clean\n", "src/a.ts": "export {};\n" });
  const r = runIntegrity(dir);
  assert.equal(r.ok, false);
  assert.equal(r.checks.tree.status, "unavailable");
  assert.equal(r.checks.tree.reason, "not a git work tree");
  assert.equal((await cli(dir, [])).code, 4);
  assert.equal((await cli(dir, ["--only", "scan,drift"])).code, 0, "the checks that can run still run");
});

test("smoke: a clean fixture repository exits 0 and its --json output validates against schema/integrity.schema.json", async (t) => {
  const dir = gitRepo(t, {
    ".gitignore": "/node_modules/\n/.gate/\n",
    ".env.example": "DATABASE_URL=\n",
    "README.md": "# Clean app\n\nStart at `src/index.ts`; configure `DATABASE_URL`.\n",
    "docs/ARCHITECTURE.md": "One module: `src/index.ts`. Test status lives in `.gate/status.txt`.\n",
    "src/index.ts": "export const url = process.env.DATABASE_URL;\n",
  });
  const res = await cli(dir, ["--json"]);
  assert.equal(res.code, 0, res.text);
  assert.equal(res.json.ok, true);
  assert.deepEqual(validate(res.json, schema("integrity.schema.json")), []);
  assert.deepEqual(Object.keys(res.json.checks), ["tree", "scan", "drift"]);
  assert.ok(res.json.checks.tree.scanned >= 1 && res.json.checks.scan.scanned >= 2);
  const dirty = gitRepo(t, { "docs/a.md": "`docs/gone.md`\n" });
  const bad = await cli(dirty, ["--json"]);
  assert.equal(bad.code, 1);
  assert.deepEqual(validate(bad.json, schema("integrity.schema.json")), []);
});

test("allow entries need a reason, match by path, kind and line, and an unused one is itself a finding", async (t) => {
  const dir = gitRepo(t, { "docs/a.md": `/home/${"devbox"}/x\n`, "docs/b.md": "143 tests passing\n" });
  writeFileSync(join(dir, "integrity.config.json"), JSON.stringify({ allow: [{ path: "docs/a.md", kind: "machine-*", reason: "historical log kept on purpose" }, { path: "docs/zzz.md", kind: "machine-path", reason: "nothing matches this entry" }] }));
  const r = await cli(dir, ["--json"]);
  assert.deepEqual(kinds(r.json), ["docs/b.md:1:hand-typed-count", "integrity.config.json:0:unused-allow"]);
  writeFileSync(join(dir, "integrity.config.json"), JSON.stringify({ allow: [{ path: "docs/a.md" }] }));
  assert.equal((await cli(dir, [])).code, 2);
  writeFileSync(join(dir, "integrity.config.json"), JSON.stringify({ allowed: [] }));
  assert.equal((await cli(dir, [])).code, 2);
  const { kept } = applyAllow([{ check: "scan", path: "docs/a.md", line: 3, kind: "pii:email", hint: "h" }], [{ path: "docs/*.md", kind: "pii:email", line: 4, reason: "a different line entirely" }]);
  assert.equal(kept.length, 1, "a line-pinned entry does not cover another line");
});

test("extra secret patterns from config are applied and still never echoed", async (t) => {
  const internal = ["corp", "-tok-", "9f8e7d6c5b4a"].join("");
  const dir = gitRepo(t, { "docs/ops.md": `token ${internal}\n` });
  writeFileSync(join(dir, "integrity.config.json"), JSON.stringify({ secretPatterns: [{ id: "internal-token", regex: "corp-tok-[0-9a-f]{12}" }] }));
  const r = await cli(dir, ["--json"]);
  assert.deepEqual(kinds(r.json), ["docs/ops.md:1:secret:internal-token"]);
  assert.equal(r.text.includes(internal), false);
});

test("[INV-release-gates-13] --gitleaks delegates to gitleaks when installed and keeps only rule, file and line from its report", async (t) => {
  // An untracked local env file is on disk too: gitleaks must see tracked files only, so it is not a finding.
  const dir = gitRepo(t, { "docs/a.md": "# A\n" }, { "notes/local.env": "X=1\n" });
  const bin = scratch(t);
  mkdirSync(bin, { recursive: true });
  const row = (file) => JSON.stringify({ RuleID: "generic-api-key", File: `SRC/${file}`, StartLine: 1, Secret: TOKEN_VALUE, Match: `key=${TOKEN_VALUE}` });
  writeFileSync(join(bin, "gitleaks"), [
    "#!/bin/sh",
    'src=""; out=""',
    'while [ $# -gt 0 ]; do case "$1" in --source) src="$2"; shift;; --report-path) out="$2"; shift;; esac; shift; done',
    `rows='${row("docs/a.md")}'`,
    `if [ -e "$src/notes/local.env" ]; then rows="$rows,"'${row("notes/local.env")}'; fi`,
    'printf "[%s]" "$rows" | sed "s#SRC/#$src/#g" > "$out"',
    "",
  ].join("\n"));
  chmodSync(join(bin, "gitleaks"), 0o755);
  const { hasExecutable } = await import("../src/proc.mjs");
  const oldPath = process.env.PATH;
  process.env.PATH = `${bin}:${oldPath}`;
  t.after(() => { process.env.PATH = oldPath; });
  assert.equal(hasExecutable("gitleaks"), true);
  const r = await cli(dir, ["--only", "scan", "--gitleaks", "--json"]);
  assert.deepEqual(kinds(r.json), ["docs/a.md:1:secret:gitleaks.generic-api-key"]);
  assert.equal(r.text.includes(TOKEN_VALUE), false);
  process.env.PATH = "/nonexistent-dir";
  const none = runIntegrity(dir, { only: ["scan"], gitleaks: true });
  process.env.PATH = oldPath;
  assert.equal(none.checks.gitleaks.status, "unavailable");
  assert.equal(none.ok, false, "asking for gitleaks when it is absent is not a clean pass");
});
