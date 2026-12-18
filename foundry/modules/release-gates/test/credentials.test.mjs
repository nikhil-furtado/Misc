// Round-four hardening: the code-shape exception holds only in program source, credential names in any case, the
// staged content is scanned as well as the working tree, secret allow entries pin their value, fingerprints are keyed
// and order-free, and binary detection reads the whole probe.
import assert from "node:assert/strict";
import { rmSync, symlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { integrityMain, resolveConfig, runIntegrity, scanFiles, scanLine, UsageError } from "../src/index.mjs";
import { fingerprintKey } from "../src/integrity.mjs";
import { readIndex } from "../src/files.mjs";
import { credentialName, fingerprintOf, lineFindings } from "../src/scan.mjs";
import { captureIo, git, gitRepo, scratch, writeTree } from "./helpers.mjs";

// Credential-shaped values are assembled at test time so no whole one is ever committed.
const PAREN = ["Zq8", "vT2", "(m", "Lr9x", "Wp4K", "s7Bn", "!h"].join("");
const BRACE = ["Zq8", "vT2", "{x", "y}m", "Lr9x", "Wp4K", "s7Bn"].join("");
const WORDS = ["orbit", "cactus", "velvet", "harbor", "plume"].join("-");
const PLAIN = ["Zq8", "vT2m", "Lr9x", "Wp4K", "s7Bn", "Hd3J"].join("");
const OTHER = ["Kp2", "wQ7n", "Xc4v", "Bm8L", "r3Td", "Gy6F"].join("");
const KEY_ID = ["AK", "IA", "Q7XW", "R2ZT", "M4NB", "P8LC"].join("");
const BANG_PAREN = ["Zq8", "!vT2", "(m", "Lr9x", "Wp4K", "s7Bn"].join("");
const IDENT = ["Zq8", "vT2m", "_Lr9x", "Wp4K", "s7Bn"].join("");
const VALUES = [PAREN, BRACE, WORDS, PLAIN, OTHER, KEY_ID, BANG_PAREN, IDENT];
const REASON = "a long enough reason here";
const kinds = (r) => r.findings.map((f) => `${f.path}:${f.line}:${f.kind}`);
const secrets = (r) => kinds(r).filter((k) => k.includes(":secret:"));
const scan = (dir, config = {}, opts = {}) => runIntegrity(dir, { only: ["scan"], config: resolveConfig(config), ...opts });
async function cli(dir, args) {
  const c = captureIo(dir);
  const code = await integrityMain(args, c.io);
  return { code, text: c.all(), json: args.includes("--json") && code !== 2 ? JSON.parse(c.out.join("\n")) : null };
}
const noValue = (text) => VALUES.every((v) => !text.includes(v) && !text.includes(v.slice(0, 10)));

test("[INV-release-gates-25] the code-shape exception is for program source only: a value with ( or {xy} and a word passphrase are found in .md, .yml and .env.example, and as a closed literal in code", (t) => {
  const assignments = [`DB_PASSWORD=${PAREN}`, `DB_PASSWORD=${BRACE}`, `db_password: ${WORDS}`];
  const files = {};
  for (const [i, line] of assignments.entries()) {
    files[`docs/setup${i}.md`] = `# Setup\n\n${line}\n`;
    files[`config/app${i}.yml`] = `db:\n  ${line.replace("=", ": ")}\n`;
    files[`env${i}/.env.example`] = `${line}\n`;
  }
  files["src/literal.ts"] = `export const DB_PASSWORD = "${PAREN}";\nexport const API_TOKEN = '${BRACE}';\nexport const dbPassword = \`${WORDS}\`;\n`;
  files["src/expr.ts"] = ['export const SECRET_KEY = readEnv("SECRET_KEY");', "export const TOKEN_RE = /^(?:[A-Za-z0-9]{20,})$/u;", "export const apiToken = settings.integrations.primaryToken;", "export const password = z.string().min(8).max(128);", 'export const DB_PASSWORD_TEMPLATE = "{database_password}";', ""].join("\n");
  files["src/comment.ts"] = [`// API_KEY=${PLAIN}`, `// API_KEY=${BANG_PAREN}`, `// SECRET_TOKEN=${IDENT}`, 'export const apiToken = request.headers["x-api-token-value"];', ""].join("\n");
  files["tools/expr.py"] = ['SECRET_KEY = os.environ.get("SECRET_KEY")', ["url = f\"postgres", "://app:", "{db_password}", '@db.invalid/app"'].join(""), ""].join("\n");
  const dir = gitRepo(t, files);
  const r = scan(dir);
  const want = [];
  for (let i = 0; i < 3; i++) want.push(`config/app${i}.yml:2:secret:secret-assignment`, `docs/setup${i}.md:3:secret:secret-assignment`, `env${i}/.env.example:1:secret:secret-assignment`);
  want.push("src/literal.ts:1:secret:secret-assignment", "src/literal.ts:2:secret:secret-assignment", "src/literal.ts:3:secret:secret-assignment");
  want.push("src/comment.ts:1:secret:secret-assignment", "src/comment.ts:2:secret:secret-assignment", "src/comment.ts:3:secret:secret-assignment");
  assert.deepEqual(secrets(r), want.sort(), "every credential is found; the expressions in code are not");
  assert.ok(noValue(JSON.stringify(r)));
  // The same expressions are values outside code: a call or a placeholder-looking value in a doc is reported.
  assert.deepEqual(scanLine("SECRET_KEY: readEnvironmentValue(SECRET_KEY)"), ["secret:secret-assignment"]);
  assert.deepEqual(scanLine(["url: postgres://app:", "{database_password}", "@db.invalid/app"].join("")), ["secret:url-credentials"], "a brace pair hides nothing outside code");
  assert.deepEqual(scanLine(`  token = "${BRACE}"`, { code: true }), ["secret:secret-assignment"], "a {name} inside a literal is not a format field");
});

test("[INV-release-gates-26] credential names match in any case and quoted, so YAML and JSON keys are read; plurals, environment references and redaction markers are not values", () => {
  for (const line of [`password: ${PLAIN}`, `client_secret: ${PLAIN}`, `"API_KEY": "${PLAIN}"`, `  'apiKey': '${PLAIN}',`, `spring.datasource.password=${PLAIN}`, `JWTSECRET=${PLAIN}`, `"signing-key": "${PLAIN}"`, `password: ${PLAIN.match(/.{4}/g).join(".")}`, `password: ${WORDS.replaceAll("-", ".")}`, `DB_PASS=${PLAIN}`, `smtp.pass: ${PLAIN}`, `GPG_PASSPHRASE=${PLAIN}`, `SECRETKEY=${PLAIN}`, `tokensecret: ${PLAIN}`]) {
    assert.deepEqual(scanLine(line), ["secret:secret-assignment"], line.replace(PLAIN, "<value>"));
  }
  for (const line of ["tokens: TsTokenGroup<ColourScale>", "secrets: STRIPE_SECRET_KEY_LIVE", "token: process.env.GITHUB_TOKEN_FOR_CI", "api_key: [redacted:32chars]", `TOKENS_MODULE: ${WORDS}`]) {
    assert.deepEqual(scanLine(line), [], line);
  }
  assert.deepEqual(["API_KEY", "apiKey", "client_secret", "db.password", "JWTSECRET", "accessToken", "signing-key", "DB_PASS", "mailPass", "GPG_PASSPHRASE", "SECRETKEY", "tokenValue", "PASSWORDHASH"].map(credentialName), Array(13).fill(true));
  assert.deepEqual(["tokens", "SECRETS", "TOKENS_MODULE", "keyboard", "monkey", "PWD", "passwords", "SECRETS_MANAGER", "bypass", "passport", "compass", "DB_PWD"].map(credentialName), Array(12).fill(false));
});

test("[INV-release-gates-27] the staged content is scanned: a key deleted or edited away in the working tree is still found, and so is one only in the working tree", (t) => {
  const dir = gitRepo(t, { "docs/a.md": `key ${KEY_ID}\n`, "docs/b.md": `key ${KEY_ID}\n`, "docs/c.md": "# C\n", "src/d.ts": "export {};\n" });
  rmSync(join(dir, "docs/a.md"));
  writeFileSync(join(dir, "docs/b.md"), "key removed\n");
  writeFileSync(join(dir, "docs/c.md"), `# C\n\nAPI_TOKEN=${PLAIN}\n`);
  git(dir, "update-index", "--skip-worktree", "src/d.ts");
  writeFileSync(join(dir, "src/d.ts"), `export const API_TOKEN = "${OTHER}";\n`);
  const r = scan(dir);
  assert.deepEqual(secrets(r), ["docs/a.md:1:secret:aws-access-key", "docs/b.md:1:secret:aws-access-key", "docs/c.md:3:secret:secret-assignment", "src/d.ts:1:secret:secret-assignment"]);
  assert.deepEqual([r.checks.scan.scanned, r.checks.scan.unread], [4, 0], "a file gone from the working tree is read from the index");
  const staged = readIndex(dir, 1024, 1);
  assert.equal(typeof staged.next, "function", "the index is an iterator read batch by batch, not a map of every blob");
  assert.deepEqual([...staged].map(([p, v]) => `${p}:${v.map((x) => x.text?.length ?? x.skip).join()}`), ["docs/a.md:25", "docs/b.md:25", "docs/c.md:4", "src/d.ts:11"], "one-byte batches read every blob");
  git(dir, "add", "-A");
  git(dir, "rm", "-q", "--cached", "docs/c.md");
  assert.deepEqual(secrets(scan(dir)).filter((k) => k.startsWith("docs/c.md")), [], "an untracked file is not scanned");
});

test("a tracked symlink that leaves the root is counted as unreadable and named in a note, never silently clean", (t) => {
  const outside = scratch(t);
  writeTree(outside, { "notes.md": `key ${KEY_ID}\n` });
  const dir = gitRepo(t, { "docs/a.md": "# A\n" });
  symlinkSync(join(outside, "notes.md"), join(dir, "docs/link.md"));
  git(dir, "add", "-A");
  const r = scan(dir);
  assert.equal(r.checks.scan.unread, 1);
  assert.match(r.checks.scan.note, /1 tracked entries have no readable content/);
  assert.deepEqual(secrets(r), [], "the target outside the root is never read");
});

test("[INV-release-gates-28] a secret allow entry may pin its value: another value on the line, or one added beside it, is reported; the fingerprint is printed only when asked for", async (t) => {
  const dir = gitRepo(t, { "test/fixture.test.ts": `const sample = { API_TOKEN: "${PLAIN}" };\n` });
  const plain = await cli(dir, ["--only", "scan", "--json"]);
  assert.equal(plain.json.findings[0].fingerprint, undefined, "no fingerprint on a secret finding by default");
  const shown = await cli(dir, ["--only", "scan", "--json", "--secret-fingerprints"]);
  const { fingerprint } = shown.json.findings[0];
  assert.match(fingerprint, /^[0-9a-f]{16}$/);
  assert.ok(noValue(JSON.stringify(shown.json)) && noValue((await cli(dir, ["--only", "scan", "--secret-fingerprints"])).text));
  const entry = { path: "test/fixture.test.ts", kind: "secret:secret-assignment", line: 1, fingerprint, reason: REASON };
  writeFileSync(join(dir, "integrity.config.json"), JSON.stringify({ allow: [entry] }));
  assert.equal((await cli(dir, ["--only", "scan"])).code, 0, "the reviewed value is accepted");
  writeFileSync(join(dir, "test/fixture.test.ts"), `const sample = { API_TOKEN: "${OTHER}" };\n`);
  assert.equal((await cli(dir, ["--only", "scan"])).code, 1, "a replacement on the pinned line is reported");
  writeFileSync(join(dir, "test/fixture.test.ts"), `const sample = { API_TOKEN: "${PLAIN}", SECRET_KEY: "${OTHER}" };\n`);
  git(dir, "add", "-A");
  assert.equal((await cli(dir, ["--only", "scan"])).code, 1, "a second value beside the pinned one is reported");
  assert.throws(() => resolveConfig({ allow: [{ ...entry, fingerprint: "XYZ" }] }), UsageError);
  const loose = { ...entry, fingerprint: undefined };
  assert.match(scan(dir, { allow: [loose] }).checks.scan.note, /allow\[0\] allow a secret kind without a fingerprint/, "an entry that covers any value is named");
});

test("[INV-release-gates-29] fingerprints are keyed and order-free: the key changes them, values in any order give the same one, and a missing key variable is a note", (t) => {
  assert.equal(fingerprintOf(["value-b", "value-a"]), fingerprintOf(["value-a", "value-b"]), "order does not matter");
  assert.notEqual(fingerprintOf(["value-a"], "key-one-of-16-chars"), fingerprintOf(["value-a"], "key-two-of-16-chars"));
  const phone = ["+44 20", "7946", "0958"].join(" ");
  const dir = gitRepo(t, { "docs/a.md": `call ${phone} or ${["+44 20", "7946", "0123"].join(" ")}\n`, "docs/b.md": `call ${["+44 20", "7946", "0123"].join(" ")} or ${phone}\n` });
  const fp = (config, env) => scan(dir, config, { env }).findings.map((f) => f.fingerprint);
  const [a, b] = fp({});
  assert.equal(a, b, "the same two numbers in another order on another line pin alike");
  const keyed = fp({ fingerprintKey: "env:INTEGRITY_KEY" }, { INTEGRITY_KEY: "a-key-held-by-the-ci-secrets" });
  assert.notEqual(keyed[0], a, "a key changes the fingerprint");
  assert.deepEqual(fp({ fingerprintKey: "a-key-held-by-the-ci-secrets" }), keyed, "a key in the config or in a variable is the same key");
  const missing = scan(dir, { fingerprintKey: "env:INTEGRITY_KEY" }, { env: {} });
  assert.match(missing.checks.scan.note, /INTEGRITY_KEY is not set/);
  assert.deepEqual(fingerprintKey("env:INTEGRITY_KEY", { INTEGRITY_KEY: "short" }).note !== undefined, true);
  for (const bad of ["short", "env:lower", 7, "env:"]) assert.throws(() => resolveConfig({ fingerprintKey: bad }), UsageError);
});

test("a NUL anywhere in the first 8000 bytes of a file with an unknown extension marks it binary, past byte 16 too", (t) => {
  const dir = scratch(t);
  const late = Buffer.concat([Buffer.from(`${"a".repeat(100)}`), Buffer.from([0]), Buffer.from(`\nkey ${KEY_ID}\n`)]);
  writeFileSync(join(dir, "blob.dat"), late);
  writeFileSync(join(dir, "late.md"), late);
  const s = scanFiles(dir, ["blob.dat", "late.md"]);
  assert.deepEqual([s.stats.binary, s.stats.scanned], [1, 1], "the unknown extension is binary, the markdown file is text whatever its bytes");
  assert.deepEqual(s.findings.map((f) => `${f.path}:${f.kind}`), ["late.md:secret:aws-access-key"]);
  const repo = gitRepo(t, { "blob.dat": late, "late.md": late });
  rmSync(join(repo, "blob.dat"));
  rmSync(join(repo, "late.md"));
  assert.deepEqual([scan(repo).checks.scan.binary, secrets(scan(repo))], [1, ["late.md:2:secret:aws-access-key"]], "the index content gets the same test");
});

// A value from 91 printable characters (no < > $, which build placeholders): quotes, backticks, commas and semicolons.
function charsetValues(count, seed = 7) {
  const chars = Array.from({ length: 94 }, (_, i) => String.fromCharCode(33 + i)).filter((c) => !"<>$".includes(c));
  const alnum = chars.filter((c) => /[A-Za-z0-9]/.test(c));
  const next = () => (seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31;
  return Array.from({ length: count }, () => alnum[Math.floor(next() * alnum.length)] + Array.from({ length: 19 }, () => chars[Math.floor(next() * chars.length)]).join(""));
}

test("[INV-release-gates-30] a credential value holds any character: a literal up to its own quote, an unquoted value up to a space, and in code a literal closed later on the line or longer than 512 characters is reported", (t) => {
  const values = charsetValues(300);
  const missed = (line, code = false, env = false) => values.filter((v) => scanLine(line(v), { code, env }).length === 0).length;
  assert.equal(missed((v) => `DB_PASSWORD=${v}`, false, true), 0, ".env, unquoted");
  assert.equal(missed((v) => `  password: "${v.replaceAll('"', "'")}"`), 0, "YAML, double-quoted");
  assert.equal(missed((v) => `const apiKey = '${v.replaceAll("'", '"')}';`, true), 0, "a JS literal");
  assert.equal(missed((v) => `TOKEN=${v},`, false, true), 0);
  const fp = (line) => lineFindings(line, { env: true })[0]?.fingerprint;
  assert.ok(values.every((v) => /[,;]$/.test(v) || fp(`TOKEN=${v},`) === fp(`TOKEN=${v}`)), "a trailing comma is punctuation, not part of the value");
  const unquoted = values.filter((v) => !/["'`]/.test(v));
  assert.ok(unquoted.length > 100 && unquoted.every((v) => scanLine(`token: ${v}`).length > 0), "in a doc an unquoted value holds commas and semicolons");
  const dir0 = gitRepo(t, { "deploy/.env.production.example": `DB_PASSWORD=${values[0]}\n`, "conf/app.properties": `db.password=${values[1]}\n` });
  assert.equal(secrets(scan(dir0)).length, 2, "env-style files are read as such");
  const long = `${PLAIN}${OTHER}`.repeat(14);
  const spaced = `${PLAIN.slice(0, 17)} ${OTHER}`;
  for (const ext of ["js", "ts", "py"]) {
    for (const value of [`"${long}"`, `"${spaced}"`, `'${PLAIN}"${OTHER}'`]) assert.deepEqual(scanLine(`apiKey = ${value}`, { code: true }), ["secret:secret-assignment"], `${ext}: ${value.length} characters`);
  }
  assert.deepEqual(scanLine('const apiKey = "short-prefix/".concat(settings.keySuffixValue);', { code: true }), [], "a short literal's tail is still an expression");
  assert.deepEqual(scanLine(`const apiKey = "${long}`, { code: true }), ["secret:secret-assignment"], "an over-long literal not closed on its line is reported");
  assert.deepEqual(scanLine("- auth.password: hash_password(plain) -> str ; verify_password(p, h) -> bool"), [], "an interface sketch is not a value");
  assert.deepEqual(scanLine(`DB_PASSWORD: ${PAREN}`), ["secret:secret-assignment"], "without the arrow a call shape in a doc is still a value");
  const dir = gitRepo(t, { "src/long.ts": `export const apiKey = "${long}";\n` });
  assert.ok(noValue(JSON.stringify(scan(dir))) && secrets(scan(dir)).length === 1);
});
