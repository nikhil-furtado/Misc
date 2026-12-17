// Edge cases every scanner meets in real trees: special files, odd globs, comments and quotes at the end of a file,
// bad patterns, binary files, the colour and import shapes of the content guard, and the CLI's fallbacks. Each test
// pins a branch that decides between reading and skipping, so a silent skip cannot creep in unnoticed.
import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { join } from "node:path";
import { ScannerError, blankComments, compileRules, gitState, globToRegExp, loadPatterns, runScanners, walk } from "../lib.mjs";
import { scanCopySet } from "../copy-set.mjs";
import { secretsScanner } from "../secrets.mjs";
import { piiScanner, csvShape } from "../pii.mjs";
import { BUILTINS, selfTestAll } from "../selftest.mjs";
import { VALIDATORS as BRAND } from "../brand.mjs";
import { loadRules, scanContent } from "../content-guard.mjs";
import { fnd } from "../guard.mjs";
import { UNIT, cli, drop, tree, withTree } from "./helpers.mjs";

test("a FIFO or other special file is never read and fails the scan; a missing pattern file and a bad pattern are static errors", async (t) => {
  if (spawnSync("mkfifo", ["--version"]).status !== 0) { t.skip("mkfifo is not available"); return; }
  const root = tree({ "src/a.ts": "export const a = 1;\n" });
  try {
    spawnSync("mkfifo", [join(root, "src", "pipe")]);
    assert.deepEqual(walk(root).skipped, [{ rel: "src/pipe", reason: "unreadable" }]);
    const r = runScanners([secretsScanner], { root });
    assert.deepEqual(r.findings.map((f) => [f.rule, f.file, f.severity]), [["scan.unreadable", "src/pipe", "error"]]);
  } finally { drop(root); }
  assert.throws(() => loadPatterns("no-such-pattern-file"), (e) => e instanceof ScannerError && /pattern file/.test(e.message));
  assert.throws(() => compileRules([{ id: "x.bad", regex: "(" }]), (e) => e instanceof ScannerError && e.message === "rule x.bad has an invalid pattern");
});

test("globs: ? is one character, an unclosed brace is literal, a brace lists alternatives", () => {
  assert.ok(globToRegExp("src/a?.ts").test("src/ab.ts") && !globToRegExp("src/a?.ts").test("src/a/b.ts"));
  assert.ok(globToRegExp("a{b.ts").test("x/a{b.ts"));
  assert.ok(globToRegExp("*.{ts,js}").test("a/b.js") && !globToRegExp("*.{ts,js}").test("a/b.py"));
});

test("git state: outside a repository, or with no git binary, the answer is nogit", () => {
  const root = tree({ "a.txt": "x\n" });
  const path = process.env.PATH;
  try {
    assert.equal(gitState(root, "a.txt"), "nogit");
    process.env.PATH = "";
    assert.equal(gitState(UNIT, "lib.mjs"), "nogit", "a missing git binary is not a clean answer");
  } finally { process.env.PATH = path; drop(root); }
});

test("comment blanking keeps code after unterminated regex candidates, strings and Python triple quotes", () => {
  const js = blankComments("a = /x\nb = 1; // c\nc = 'it\nd = `t\n// in template`; // e\nf = 2 /", "js");
  assert.equal(js, "a = /x\nb = 1;     \nc = 'it\nd = `t\n// in template`;     \nf = 2 /");
  assert.equal(blankComments("a = /x[/]/; // c\nb = /[/", "js"), "a = /x[/]/;     \nb = /[/", "a slash inside a class does not close a regex; one that never closes is left as code");
  const py = blankComments('s = """a # not\n# still"""\nx = 1 # c\ny = "b # c"\n# end', "py");
  assert.equal(py, 's = """a # not\n# still"""\nx = 1    \ny = "b # c"\n     ');
});

test("a binary file is never a text finding for the name, hygiene or content scanners, but its name is still checked", async () => {
  const png = "\u0000\u0001\u0002png";
  const r = await withTree({ "assets/logo.png": png, "dist/blob.bin": png, "src/a.ts": "export const a = 1;\n" }, (root) => scanCopySet(root, { denylist: { version: 1, terms: [{ term: "logo", kind: "product", mode: "token" }] }, packs: ["raw-colour"] }));
  assert.deepEqual(r.findings.map((f) => [f.rule, f.file, f.line]), [["brand.product-name", "assets/logo.png", 0], ["hygiene.build-output", "dist/blob.bin", 1]], "a listed name in the path of a binary is found at line 0, never in its bytes");
  assert.equal(r.summary.binary, 2);
});

test("pii edges: a short IBAN-shaped string, quoted headers and one-line files", async () => {
  const short = ["GB82", "WEST", "1234"].join(" ");
  const found = await withTree({ "src/a.ts": `const i = "${short}";\n` }, (root) => runScanners([piiScanner], { root }).findings);
  assert.deepEqual(found, []);
  assert.deepEqual(csvShape('"last, first",email\n1,2\n'), { cols: ["last, first", "email"], records: 1 });
  assert.deepEqual(csvShape("email,name"), { cols: ["email", "name"], records: 0 });
  assert.deepEqual(csvShape("title only"), { cols: ["title only"], records: 0 });
  const ip = (s) => BRAND.ipPublic([s, ...s.split(".")]);
  const pub = ["8", "8", "4", "4"].join("."); // built at run time so the self-scan does not see an address
  assert.deepEqual(["256.1.2.3", "10.1.2.3", pub].map(ip), [false, false, true], "an octet over 255 is not an address");
});

test("generic assignments of a constant name or of the key's own name are not secrets", async () => {
  const text = 'const c = { apiToken: "API_TOKEN_NAME", secretKey: "secretkey", password: "Zq9xLm2vPw" };\n';
  const found = await withTree({ "src/a.ts": text }, (root) => runScanners([secretsScanner], { root }).findings);
  assert.deepEqual(found.map((f) => f.rule), ["secret.generic-assignment"], "only the real-looking password is reported");
});

test("the self-test reports a rule without fixtures, a fixture it misses and a clean fixture it flags", () => {
  const [secrets] = BUILTINS;
  const def = secrets.defs.find((d) => d.id === "secret.aws-access-key");
  const fake = [{ ...secrets, defs: [{ ...def, id: "secret.none", selfTest: undefined }, { ...def, selfTest: { flag: [["no key here"]], clean: [def.selfTest.flag[0]] } }] }];
  assert.deepEqual(selfTestAll(fake).map((p) => [p.rule, p.problem]), [
    ["secret.none", "needs flag and clean fixtures"],
    ["secret.aws-access-key", "a flag fixture was not flagged"],
    ["secret.aws-access-key", "a clean fixture was flagged"],
  ]);
});

test("raw-colour skips entities, fragment links, selectors and bare numbers, and flags real literals", async () => {
  const lines = ["#ff0000;", "a&#123;", 'x href="#abc" y', "u: url(#fab);", "#abc { color: red }", "#123 is an issue", "color: #123;", "path/#fff"];
  const found = await withTree({ "src/a.css": lines.join("\n") }, (root) => scanContent(root, { packs: ["raw-colour"] }).findings);
  assert.deepEqual(found.filter((f) => f.rule === "colour.hex-literal").map((f) => f.line), [1, 7]);
});

test("content rules: shapes are validated, modes and case are honoured, every import form is checked", async () => {
  const base = { message: "m.", hint: "h.", fixtures: { flag: ["x"], clean: [] } };
  assert.throws(() => loadRules({ rules: [null] }), /must be an object/);
  assert.throws(() => loadRules({ rules: [{ ...base, id: "a.b", type: "boundary", from: ["src/**"] }] }), /boundary needs/);
  const rules = [
    { ...base, id: "names.sub", type: "denylist", strings: ["Zqco"] },
    { ...base, id: "names.word", type: "denylist", mode: "word", strings: ["zqx"] },
    { ...base, id: "names.case", type: "denylist", mode: "word", caseSensitive: true, strings: ["ZQY"] },
    { ...base, id: "layers.ui", type: "boundary", from: ["src/ui/**"], notImportFrom: ["src/db", "pkg-*", "server"] },
  ];
  const files = {
    "src/a.ts": "const a = 'zqco ltd';\nconst b = 'zqxy zqx';\nconst c = 'zqy ZQY';\n",
    "src/ui/v.ts": "import a from '../db/client';\nconst b = await import('pkg-x');\nconst c = require('server');\nimport ok from './fine';\n",
    "src/ui/m.py": "from server.core import x\nimport server.db\nimport fine\n",
  };
  const found = await withTree(files, (root) => scanContent(root, { rules }).findings);
  assert.deepEqual(found.map((f) => [f.rule, f.file, f.line]), [
    ["names.sub", "src/a.ts", 1], ["names.word", "src/a.ts", 2], ["names.case", "src/a.ts", 3],
    ["layers.ui", "src/ui/m.py", 1], ["layers.ui", "src/ui/m.py", 2],
    ["layers.ui", "src/ui/v.ts", 1], ["layers.ui", "src/ui/v.ts", 2], ["layers.ui", "src/ui/v.ts", 3],
  ]);
});

test("CLI fallbacks: a copied guard prints static FND text, conflicting denylist options are refused, guard.mjs runs directly", async () => {
  assert.equal(await fnd("FND-E001", "bad input", "Check it.", () => Promise.reject(new Error("no catalogue"))), "FND-E001 bad input.\nFix: Check it.");
  await withTree({ "src/a.ts": "export const a = 1;\n" }, async (root) => {
    const r = await cli([root, "--no-denylist", "--require-denylist"]);
    assert.equal(r.code, 2);
    assert.match(r.stderr, /cannot be combined/);
  });
  const direct = spawnSync(process.execPath, [join(UNIT, "guard.mjs"), "--help"], { encoding: "utf8" });
  assert.equal(direct.status, 0);
  assert.match(direct.stdout, /--no-denylist/);
});

test("a rule context with an unbounded wildcard run is refused, because it would cost the square of the line", () => {
  for (const context of ["token.*railway", "a.+b", "a.{2,}b"]) assert.throws(() => compileRules([{ id: "demo.ctx", regex: "x", context }]), (e) => e instanceof ScannerError && /invalid pattern/.test(e.message), context);
  assert.doesNotThrow(() => compileRules([{ id: "demo.ctx", regex: "x", context: "a.{0,40}b|\\.\\*literal" }]));
});
