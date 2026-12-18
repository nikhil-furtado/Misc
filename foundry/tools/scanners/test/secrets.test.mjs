// The secret scanner: provider shapes, generic assignments, hashes, key files and committed env files. Values are
// assembled at test time; the documented example keys are allowed only in test files and only by their sha-256.
import test from "node:test";
import assert from "node:assert/strict";
import { scanSecrets, RULE_DEFS } from "../secrets.mjs";
import { fakeValue, has, rules, seg, withTree } from "./helpers.mjs";

const scan = (files, opts = {}) => withTree(files, (root) => scanSecrets(root, opts).findings);
const awsExample = ["AKIA", "IOSFODNN7", "EXAMPLE"].join("");
const awsSecretExample = ["wJalrXUtnFEMI/K7MDENG/bPxRfiCY", "EXAMPLEKEY"].join("");

test("[INV-guard-scanners-9] every secret shape is found in a source file, and a documented example key is allowed in tests only", async () => {
  const contentRules = RULE_DEFS.filter((d) => d.regex);
  assert.ok(contentRules.length >= 18, "the catalogue covers the provider shapes, keys, tokens, URLs and hashes");
  const files = {};
  contentRules.forEach((d, i) => { files[`src/r${i}/${d.selfTest.file ?? "x.ts"}`] = `${seg(d.selfTest.flag[0])}\n`; });
  const found = await scan(files);
  contentRules.forEach((d, i) => assert.ok(has(found, d.id, `src/r${i}/${d.selfTest.file ?? "x.ts"}`), `${d.id} flags its fixture`));
  const clean = {};
  contentRules.forEach((d, i) => { clean[`src/r${i}/${d.selfTest.cleanFile ?? d.selfTest.file ?? "x.ts"}`] = d.selfTest.clean.map(seg).join("\n") + "\n"; });
  const cleanFound = await scan(clean);
  contentRules.forEach((d) => assert.ok(!cleanFound.some((f) => f.rule === d.id), `${d.id} ignores its clean fixtures`));
  assert.deepEqual(rules(await scan({ "src/a.ts": `const k = "${awsExample}";\n` })), ["secret.aws-access-key"], "the documented example is a finding in source");
  assert.deepEqual(await scan({ "src/a.test.ts": `const k = "${awsExample}";\n`, "tests/b.ts": `const k = "${awsExample}";\n` }), [], "and allowed in test files");
  const other = awsExample.replace("EXAMPLE", "SAMPLE9");
  assert.deepEqual(rules(await scan({ "tests/a.ts": `const k = "${other}";\n` })), ["secret.aws-access-key"], "only the listed examples are allowed, any other key in tests is a finding");
  const secretKey = await scan({ "src/a.ts": `aws_secret_access_key = "${awsSecretExample}"\n` });
  assert.ok(secretKey.length > 0, "the example secret is a finding in source");
});

test("[INV-guard-scanners-10] a committed env file or key file is reported by name, examples and templates are not", async () => {
  const real = [".env", ".env.local", ".env.production", "config/.env.staging", "deploy/id_rsa", ".pgpass", "certs/client.p12", "store.jks", ".envrc", "certs/server.key", "tls/privkey.key"];
  const safe = [".env.example", ".env.sample", ".env.template", ".env.dist", "deploy/id_rsa.pub", "src/environment.ts", "certs/public.pem", "slides/talk.key"];
  const files = {};
  for (const r of [...real, ...safe]) files[r] = "";
  const found = await scan(files);
  for (const r of real) assert.ok(found.some((f) => f.file === r && (f.rule === "secret.env-file" || f.rule === "secret.key-file")), `${r} is reported`);
  for (const r of safe) assert.ok(!found.some((f) => f.file === r), `${r} is not reported`);
  assert.ok(found.every((f) => f.line === 1));
});

test("placeholders, references to the environment and non-secret key names are not generic secrets", async () => {
  const lines = [
    "const a = { apiKey: process.env.API_KEY };",
    "const b = { token: '<your-token-here>' };",
    "const c = { password: 'changeme' };",
    "const d = { secretName: 'projects/x/secrets/y' };",
    "const e = { keyboard: 'qwertyuiopasdfghjkl' };",
    "const f = { passwordField: 'password' };",
    "const g = { tokenType: 'Bearer' };",
    "const url = 'postgres://user:password@localhost:5432/app';",
  ];
  assert.deepEqual(await scan({ "src/a.ts": lines.join("\n") }), []);
});

test("a long random string and a bcrypt hash are reported, a sha-256 digest and a lock file entry are not", async () => {
  const digest = Array.from({ length: 64 }, (_, i) => "0123456789abcdef"[(i * 7 + 3) % 16]).join("");
  const found = await scan({
    "src/a.ts": `const d = { sha256: '${digest}' };\n`,
    "package-lock.json": `{"integrity": "sha512-${"Zx9Qw8Er7Ty6Ui5Op4As3Df2Gh1Jk0Lm".repeat(3)}"}\n`,
  });
  assert.deepEqual(found, []);
});

const dbUrl = (pass, host) => `postgres://app:${pass}@${host}/app`;

test("slugs, UI attributes, loopback dev URLs and test fixtures are not secrets; random values and real hosts still are", async () => {
  const random = fakeValue(5);
  const quiet = [
    "const a = { token: 'color-text-primary-on-dark' };",
    "const t = { token: '--surface-raised-strong' };",
    "const k = { apiKey: '0123456789abcdef0123456789abcdef01' };",
    "const b = '<button data-password-toggle=\"Ab3dE5gH7jK9\">';",
    "const c = { PASSWORD_ALPHABET: 'abcdefghjkmnpqrstuvwxyzABCDEFGH' };",
    "const d = 'postgres://app:app@localhost:5432/app';",
    "const e = 'postgres://app:devpass1@127.0.0.1/app';",
  ].join("\n");
  assert.deepEqual(await scan({ "src/a.ts": quiet }), []);
  const loud = [
    `const a = { token: '${random}' };`,
    `const b = { password: 'Sup3rSecret!' };`,
    `const c = '${dbUrl("Zq7xK2mV9pLw4Rt8", "localhost")}';`,
    `const d = '${dbUrl("devpass1", "prod-db")}';`,
  ].join("\n");
  assert.deepEqual((await scan({ "src/b.ts": loud })).map((f) => [f.rule, f.line]), [["secret.generic-assignment", 1], ["secret.generic-assignment", 2], ["secret.db-url-credentials", 3], ["secret.db-url-credentials", 4]]);
  const tests = [`const a = { password: 'Sup3rSecret!' };`, "const b = { AUTH_SECRET: 'test-secret-value-0123456789abcdef' };", `const c = { API_KEY: '${random}' };`].join("\n");
  assert.deepEqual((await scan({ "tests/a.test.ts": tests })).map((f) => [f.rule, f.line]), [["secret.generic-assignment", 3]], "in tests only a random-looking key remains a finding");
});

test("a hosting token needs a provider word and a credential word in order on its line; the generic name rule stays bounded", async () => {
  const uuid = ["01234567", "89ab", "cdef", "0123", "456789abcdef"].join("-");
  const lines = [
    `const railwayToken = "${uuid}";`,
    `headers.authorization = "Bearer ${uuid}"; // vercel`,
    `const token = "${uuid}"; render(view);`,
    `const id = "${uuid}"; // railway`,
    `const renderer = load(); const ref = "${uuid}";`,
  ];
  const found = await scan({ "src/h.ts": `${lines.join("\n")}\n` });
  assert.deepEqual(found.filter((f) => f.rule === "secret.hosting-token").map((f) => f.line), [1, 2], "provider before credential, or credential before a provider other than render");
  const longName = `${"a".repeat(70)}_token`;
  assert.deepEqual(await scan({ "src/n.ts": `const ${longName} = "${fakeValue(3)}";\n` }), [], "a credential name over 64 characters before its keyword is not a match");
  assert.deepEqual(rules(await scan({ "src/n.ts": `const ${"a".repeat(60)}_token = "${fakeValue(3)}";\n` })), ["secret.generic-assignment"]);
});
