// The command line: exit codes (0 clean, 1 findings, 2 usage, 4 environment), the JSON report and the help text.
import test from "node:test";
import assert from "node:assert/strict";
import { join } from "node:path";
import { NAMES, cli, cliProcess, fakeValue, withTree } from "./helpers.mjs";

const clean = { "src/a.ts": "export const a = 1;\n" };
const dirty = { "src/a.ts": `const config = { apiKey: '${fakeValue(3)}' };\n` };

test("exit codes: 0 clean, 1 findings, 2 usage, 4 missing path", async () => {
  await withTree(clean, async (root) => {
    assert.equal((await cli([root])).code, 0);
    assert.equal((await cli([root, "--bogus-flag"])).code, 2, "a mistyped option is an error, never silently ignored");
    assert.equal((await cli([])).code, 2);
    assert.equal((await cli([root, "--scanners", "nope"])).code, 2);
    assert.equal((await cli([root, "--layer"])).code, 2);
    assert.equal((await cli([join(root, "missing")])).code, 4);
  });
  await withTree(dirty, async (root) => {
    const r = await cli([root]);
    assert.equal(r.code, 1);
    assert.match(r.stdout, /^src\/a\.ts:1 {2}secret\.generic-assignment {2}/m);
    assert.match(r.stdout, /guard: 1 files scanned, 1 errors, 0 warnings/);
  });
});

test("a single file can be scanned, and a copy set must be a directory", async () => {
  await withTree(dirty, async (root) => {
    const r = await cli([join(root, "src", "a.ts"), "--json"]);
    assert.equal(r.code, 1);
    assert.deepEqual(JSON.parse(r.stdout).findings.map((f) => [f.rule, f.file, f.line]), [["secret.generic-assignment", "a.ts", 1]]);
    assert.equal((await cli([join(root, "src", "a.ts"), "--copy-set"])).code, 2);
  });
  await withTree(clean, async (root) => assert.equal((await cli([join(root, "src", "a.ts")])).code, 0));
});

test("--json reports ok, summary and findings; --strict makes warnings fail", async () => {
  const warn = { "src/a.ts": "try { return await load(); } catch (e) { return NextResponse.json([]); }\n" };
  await withTree(warn, async (root) => {
    const plain = JSON.parse((await cli([root, "--json"])).stdout);
    assert.equal(plain.ok, true);
    assert.equal(plain.summary.warnings, 1);
    assert.deepEqual(plain.summary.byRule, { "failopen.swallowed-empty": 1 });
    assert.equal((await cli([root, "--strict"])).code, 1);
  });
});

test("several paths are scanned and reported with their own prefix; --scanners narrows the run", async () => {
  await withTree(dirty, async (a) => withTree(clean, async (b) => {
    const r = await cli([a, b, "--json"]);
    assert.equal(r.code, 1);
    assert.equal(JSON.parse(r.stdout).summary.files, 2);
    assert.equal((await cli([a, "--scanners", "pii,brand"])).code, 0);
  }));
});

test("--help and the process entry point work and print no scanned content", async () => {
  const help = await cli(["--help"]);
  assert.equal(help.code, 0);
  assert.match(help.stdout, /--copy-set/);
  const proc = cliProcess(["--self-test"]);
  assert.equal(proc.code, 0);
  assert.match(proc.stdout, /every rule flags its fixtures/);
  await withTree(dirty, async (root) => {
    const r = cliProcess([root]);
    assert.equal(r.code, 1);
    assert.ok(!r.stdout.includes(fakeValue(3)) && !r.stderr.includes(fakeValue(3)));
  });
});

test("--copy-set scans what an app would receive; a --pack flag enables a rule pack", async () => {
  await withTree({ ...clean, "PROVENANCE.md": "notes\n" }, async (root) => {
    assert.equal((await cli([root, "--copy-set", "--layer", "tooling", "--kind", "tool"])).code, 0);
  });
  await withTree({ "src/a.tsx": "const c = 'rgb(1, 2, 3)';\n" }, async (root) => {
    assert.equal((await cli([root, "--pack", "raw-colour"])).code, 1);
    assert.equal((await cli([root])).code, 0);
    assert.equal((await cli([root, "--pack", "unknown-pack"])).code, 2);
  });
});

test("hyphenated value options reach the scanners: --module-id and --dev-bypass-home name the bypass home", async () => {
  const files = { "src/auth.ts": `export const off = process.env.${NAMES.bypassFlag} === "1";\n` };
  await withTree(files, async (root) => {
    const args = [root, "--scanners", "failopen", "--json"];
    assert.equal((await cli(args)).code, 1, "a bypass flag outside its home fails");
    assert.equal((await cli([...args, "--module-id", "auth-bootstrap"])).code, 0, "the default home");
    const moved = await cli([...args, "--module-id", "login-dev", "--dev-bypass-home", "login-dev"]);
    assert.equal(moved.code, 0, "a home named on the command line");
    assert.equal((await cli([...args, "--module-id", "auth-bootstrap", "--dev-bypass-home", "login-dev"])).code, 1);
  });
});
