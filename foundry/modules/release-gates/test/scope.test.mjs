// Round-three hardening: secrets are never split at a window edge, the repository's config cannot narrow the
// secret scan, personal-data allows can pin values, and the small guards around them (window sizes, globstar
// runs, pipefail without bash, the root config's real path, the tree count).
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { symlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { applyAllow, integrityMain, resolveConfig, runIntegrity, scanDocs, scanLine, UsageError } from "../src/index.mjs";
import { globToRegExp } from "../src/files.mjs";
import { shellArgv, shSupportsPipefail } from "../src/proc.mjs";
import { lineWindows, SCAN_WINDOW, WINDOW_OVERLAP } from "../src/scan.mjs";
import { captureIo, git, gitRepo, schema, scratch, validate } from "./helpers.mjs";

// Secret-shaped values are assembled at test time so no whole one is ever committed.
const KEY_ID = ["AK", "IA", "Q7XW", "R2ZT", "M4NB", "P8LC"].join("");
const range = (from, n) => Array.from({ length: n }, (_, i) => String.fromCharCode(from.charCodeAt(0) + i)).join("");
const B64 = `${range("A", 26)}${range("a", 26)}${range("0", 10)}-_`;
/** Deterministic base64url text of `n` characters. */
function b64(n, seed) {
  let x = seed;
  let s = "";
  for (let i = 0; i < n; i++) { x = (x * 1103515245 + 12345) % 2147483648; s += B64[x % 64]; }
  return s;
}
/** A JWT-shaped token of about `n` characters: long header and payload runs, as OIDC tokens have. */
const jwtOf = (n) => ["ey", "J", b64(Math.floor(n * 0.3), 7), ".", "ey", "J", b64(Math.floor(n * 0.6), 11), ".", b64(43, 13)].join("");
/** A minified one-line JSON document with `token` starting at character `at`. */
function lineWith(token, at, length = 40_000) {
  const filler = '{"key":1},'.repeat(Math.ceil(length / 10));
  return `${filler.slice(0, at - 5)}"t":"${token}"${filler}`.slice(0, Math.max(length, at + token.length + 2));
}
const kinds = (r) => r.findings.map((f) => `${f.path}:${f.line}:${f.kind}`);
async function cli(dir, args) {
  const c = captureIo(dir);
  const code = await integrityMain(args, c.io);
  return { code, text: c.all(), json: args.includes("--json") && code !== 2 ? JSON.parse(c.out.join("\n")) : null };
}
const REASON = "a long enough reason here";

test("[INV-release-gates-21] a JWT longer than the window overlap is found wherever it sits on a long line, across every window edge", () => {
  const second = SCAN_WINDOW - WINDOW_OVERLAP; // where the second window starts
  const edges = [SCAN_WINDOW, second + SCAN_WINDOW];
  for (const size of [1_570, 2_270, 6_000]) {
    const token = jwtOf(size);
    assert.ok(token.length > WINDOW_OVERLAP, "the token is longer than the overlap");
    assert.ok(scanLine(`"t":"${token}"`).includes("secret:jwt"), "found on a short line");
    for (const edge of edges) {
      for (let at = edge - token.length - 200; at <= edge + 200; at += Math.ceil((token.length + 400) / 64)) {
        assert.ok(scanLine(lineWith(token, at)).includes("secret:jwt"), `${size}-character token at ${at} (edge ${edge})`);
      }
    }
  }
});

test("[INV-release-gates-22] a repository secretPattern is read in overlapping windows, so a match across a window edge is found; a window no larger than its overlap is refused", () => {
  const custom = [{ id: "house-token", regex: "hst_[a-z0-9]{600}" }];
  const token = ["hs", "t_", "a1b2c3d4e5".repeat(60)].join("");
  for (let at = SCAN_WINDOW - token.length + 10; at < SCAN_WINDOW; at += 29) {
    const found = scanDocs("/", ["min.json"], { read: () => lineWith(token, at), extraSecretPatterns: custom }).map((f) => f.kind);
    assert.ok(found.includes("secret:house-token"), `custom token across the first edge at ${at}`);
  }
  const refused = /must be larger than its overlap/;
  for (const [size, overlap] of [[10, 10], [5, 10], [0, 0]]) assert.throws(() => lineWindows("x".repeat(100), size, overlap), refused);
  assert.throws(() => scanDocs("/", ["a.md"], { read: () => "x".repeat(5_000), extraSecretPatterns: custom, window: WINDOW_OVERLAP }), refused, "no endless loop");
  assert.deepEqual(scanDocs("/", ["a.md"], { read: () => "x".repeat(5_000), window: WINDOW_OVERLAP }), [], "built-in rules need no windows");
});

test("[INV-release-gates-23] docs, docsExclude and maxFileBytes in the repository's config cannot narrow the secret scan: every tracked text file gets the secret rules", async (t) => {
  const dir = gitRepo(t, {
    "README.md": "# R\n",
    "docs/a.md": `# A\n\nkey ${KEY_ID}\n`,
    "src/config.ts": `export const region = "x";\nconst id = "${KEY_ID}";\n`,
    "docs/nul.md": `\0 header\nkey ${KEY_ID}\n`,
    "assets/logo.png": Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0, 0, 0, 0]), Buffer.from(`key ${KEY_ID}\n`)]),
  });
  const config = (raw) => writeFileSync(join(dir, "integrity.config.json"), JSON.stringify(raw));
  const want = ["docs/a.md:3:secret:aws-access-key", "docs/nul.md:2:secret:aws-access-key", "src/config.ts:2:secret:aws-access-key"];
  for (const raw of [{ docsExclude: ["**"] }, { docs: [] }, { docs: ["nothing/**"] }, { maxFileBytes: 5, allow: [{ path: "**", kind: "large-file", reason: REASON }] }]) {
    config(raw);
    const r = await cli(dir, ["--only", "scan", "--json"]);
    assert.equal(r.code, 1, JSON.stringify(raw));
    assert.deepEqual(kinds(r.json).filter((k) => k.includes(":secret:")), want, JSON.stringify(raw));
    assert.equal(r.json.checks.scan.scanned, 4, "README, both docs and the code file are read; the png is not");
    assert.equal(r.json.checks.scan.binary, 1);
    assert.equal(r.json.checks.scan.docs + r.json.checks.scan.excluded, r.json.checks.scan.scanned);
    assert.deepEqual(validate(r.json, schema("integrity.schema.json")), []);
    assert.equal(r.text.includes(KEY_ID), false);
  }
  config({ docsExclude: ["**"] });
  assert.match((await cli(dir, ["--only", "scan"])).text, /scan: ran, 4 scanned \(0 with the doc checks, 4 outside the docs scope or over maxFileBytes with the secret rules only, 1 binary skipped\)/);
  const capped = runIntegrity(dir, { only: ["scan"], config: resolveConfig({}), secretScanCap: 20 });
  assert.ok(kinds(capped).includes("docs/a.md:0:secret:unscanned"), "a text file over the hard cap is reported, not skipped");
  const unscanned = capped.findings.find((f) => f.kind === "secret:unscanned");
  assert.equal(applyAllow([unscanned], [{ path: unscanned.path, kind: "secret:unscanned", line: 0, reason: REASON }]).kept.length, 1, "no allow entry covers it");
  assert.throws(() => resolveConfig({ allow: [{ path: "docs/a.md", kind: "secret:unscanned", line: 0, reason: REASON }] }), UsageError);
});

test("[INV-release-gates-24] a personal-data allow entry can pin the values on its line: a new value on the same line is reported again", async (t) => {
  const mail = (who) => `${who}@${"mail-host"}.org`;
  const dir = gitRepo(t, { "docs/team.md": `# Team\n\nowner ${mail("jane.roe")}\n` });
  const first = await cli(dir, ["--only", "scan", "--json"]);
  const [f] = first.json.findings;
  assert.match(f.fingerprint, /^[0-9a-f]{16}$/);
  const text = (await cli(dir, ["--only", "scan"])).text;
  assert.ok(text.includes(`(fingerprint ${f.fingerprint})`) && !text.includes("jane.roe"), "the fingerprint is printed, the value never");
  writeFileSync(join(dir, "integrity.config.json"), JSON.stringify({ allow: [{ path: "docs/team.md", kind: "pii:email", line: 3, fingerprint: f.fingerprint, reason: "the project's public contact" }] }));
  assert.equal((await cli(dir, ["--only", "scan"])).code, 0, "the pinned value is accepted");
  writeFileSync(join(dir, "docs/team.md"), `# Team\n\nowner ${mail("jane.roe")} and ${mail("john.doe")}\n`);
  git(dir, "add", "docs/team.md"); // staged too, so the pinned single-value line is gone from both copies
  const again = await cli(dir, ["--json"]);
  assert.deepEqual(kinds(again.json).filter((k) => k.startsWith("docs/")), ["docs/team.md:3:pii:email"], "a new value on the pinned line is a finding");
  assert.ok(kinds(again.json).includes("integrity.config.json:0:unused-allow"));
  for (const fingerprint of ["ABC", "0123456789abcdeg", 7]) assert.throws(() => resolveConfig({ allow: [{ path: "docs/team.md", kind: "pii:email", fingerprint, reason: REASON }] }), UsageError);
  assert.doesNotThrow(() => resolveConfig({ allow: [{ path: "docs/a.md", kind: "secret:aws-access-key", line: 3, fingerprint: f.fingerprint, reason: REASON }] }), "a secret entry may pin its value too");
});

test("runs of globstars are collapsed, so a glob of repeated ** cannot backtrack exponentially", () => {
  const deep = `${"a/".repeat(40)}y`;
  // Ascending runs, so a regression fails at the first slow size instead of hanging the suite.
  for (const k of [2, 4, 6, 8, 10, 12, 16, 24, 40]) {
    for (const glob of [`${"**/".repeat(k)}x`, "**".repeat(k), `${"*".repeat(k + 2)}/x`, `a/${"**/".repeat(k)}**`]) {
      const started = performance.now();
      globToRegExp(glob).test(deep);
      assert.ok(performance.now() - started < 50, `${k} globstars (${glob.slice(0, 12)}...) must not stall`);
    }
  }
  for (const [glob, plain] of [["**/**/x.md", "**/x.md"], ["docs/**/**", "docs/**"], ["a/***/b", "a/**/b"]]) {
    for (const path of ["x.md", "d/x.md", "docs/a/b", "a/b", "a/c/b", "b"]) assert.equal(globToRegExp(glob).test(path), globToRegExp(plain).test(path), `${glob} vs ${plain} on ${path}`);
  }
});

test("without bash a shell step still gets pipefail when /bin/sh takes it, and plain sh only when it does not", () => {
  const cmd = "false | cat";
  assert.deepEqual(shellArgv(cmd, { which: () => null, shPipefail: () => true }), ["/bin/sh", ["-o", "pipefail", "-c", cmd]]);
  assert.deepEqual(shellArgv(cmd, { which: () => null, shPipefail: () => false }), ["/bin/sh", ["-c", cmd]]);
  assert.deepEqual(shellArgv(cmd, { which: () => "/usr/bin/bash", shPipefail: () => false })[1].slice(0, 2), ["-o", "pipefail"]);
  const [file, args] = shellArgv(cmd, { which: () => null });
  const r = spawnSync(file, args, { stdio: "ignore" });
  assert.equal(r.status === 0, !shSupportsPipefail(), "the probe agrees with what this /bin/sh does with a failing pipe");
});

test("an integrity.config.json that is a symlink out of the root is refused; the tree count is the tracked files under the source directories", async (t) => {
  const outside = scratch(t);
  writeFileSync(join(outside, "c.json"), JSON.stringify({ docsExclude: ["**"] }));
  const dir = gitRepo(t, { "src/a.ts": "export {};\n", "src/b.ts": "export {};\n", "apps/web/src/c.ts": "export {};\n", "docs/x.md": "# X\n", "notes.txt": "n\n" });
  symlinkSync(join(outside, "c.json"), join(dir, "integrity.config.json"));
  const r = await cli(dir, []);
  assert.equal(r.code, 2);
  assert.match(r.text, /integrity\.config\.json resolves outside the root/);
  const tree = runIntegrity(dir, { only: ["tree"] }).checks.tree;
  assert.deepEqual([tree.status, tree.scanned], ["ran", 4], "src (2), apps/web/src (1) and docs (1); notes.txt is outside them");
  const none = runIntegrity(dir, { only: ["tree"], config: resolveConfig({ sourceDirs: ["lib"] }) }).checks.tree;
  assert.deepEqual([none.scanned, /no tracked file under lib/.test(none.note)], [0, true]);
});

test("in a code file an assigned expression (a call, a regex literal, an environment read) or a whole-value format field is not a secret; a closed literal still is", () => {
  const value = ["Zq8", "vT2m", "Lr9x", "Wp4K", "s7Bn"].join("");
  const notSecrets = [
    'SECRET_KEY = os.environ.get("SECRET_KEY")',
    "const SECRET_NAME = /(?:^|_)(?:PASS|TOKEN|KEY)$/i;",
    "  password: z.string().min(8).max(128),",
    "  apiToken: settings.integrations.primaryToken,",
    'const isSecret = kind.startsWith("secret:") || "secret:".startsWith(kind.slice(0, -1));',
    ['url = f"http://user:', "{secret_like}", '@host.invalid/x"'].join(""),
  ];
  for (const line of notSecrets) assert.deepEqual(scanLine(line, { code: true }).filter((k) => k.startsWith("secret:")), [], line);
  assert.deepEqual(scanLine(`const API_TOKEN = "${value}";`, { code: true }), ["secret:secret-assignment"]);
  assert.deepEqual(scanLine(`url = "http://user:${value}@host.invalid/x"`, { code: true }), ["secret:url-credentials"]);
});
