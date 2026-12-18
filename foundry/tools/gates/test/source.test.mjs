// The source reader every static check stands on: comment stripping, import shapes, env reads and exports.
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { envReadsOf, exportsOf, importsOf, isTestFile, stripComments } from "../lib/source.mjs";
import { licenceAllowed } from "../checks/C23.mjs";
import { write } from "./helpers.mjs";

test("[INV-module-verify-6] imports are found in all five shapes; commented-out imports and imports inside strings are ignored", () => {
  const text = [
    'import a from "./a.js";',
    'import "./side.css";',
    'export { b } from "./b";',
    'const c = await import("./c");',
    'const d = require("pkg-d");',
    "// import e from \"./commented\";",
    "/* import f from \"./block\"; */",
    'const g = `import h from "./in-template";`;',
    "const i = \"require('./in-string')\";",
    'const j = /import k from "q"/;',
    'import type { T } from "./types";',
    'import {\n  greet,\n} from\n  "./split-lines";',
    'export {\n  wave,\n} from\n  "./split-export";',
  ].join("\n");
  const found = importsOf(text).map((i) => `${i.shape}:${i.spec}${i.typeOnly ? ":type" : ""}`);
  assert.deepEqual(found.sort(), ["dynamic:./c", "re-export:./b", "re-export:./split-export", "require:pkg-d", "side-effect:./side.css", "static:./a.js", "static:./split-lines", "static:./types:type"].sort());
  assert.equal(importsOf(text).find((i) => i.spec === "./c").line, 4);
});

test("stripComments keeps every newline and every string, and blanks only comments", () => {
  const text = 'const url = "http://x.test/a"; // tail\n/* one\ntwo */ const re = /\\/*x/; const t = `a${"//"}b`;';
  const out = stripComments(text);
  assert.equal(out.length, text.length);
  assert.equal(out.split("\n").length, text.split("\n").length);
  assert.ok(out.includes('"http://x.test/a"'));
  assert.ok(!out.includes("tail") && !out.includes("two"));
  assert.ok(out.includes("/\\/*x/") && out.includes('`a${"//"}b`'));
  const bare = stripComments(text, "js", { strings: true });
  assert.ok(!bare.includes("x.test") && bare.includes("const url"));
});

test("Python imports are read, and an import inside a string is not", () => {
  assert.deepEqual(importsOf('from os import path\nx = "import json"\nimport sys, re\n', "py").map((i) => i.spec), ["os", "sys", "re"]);
});

test("env reads: dotted, bracketed and bare process.env, import.meta.env and Python os.environ, never inside strings or comments", () => {
  const js = 'const a = process.env.A_ONE;\nconst b = process.env["B_TWO"];\nconst all = process.env;\n// process.env.C_THREE\nconst s = "process.env.D_FOUR";\nconst m = import.meta.env;\n';
  assert.deepEqual(envReadsOf(js).map((r) => `${r.name}@${r.line}`), ["A_ONE@1", "B_TWO@2", "null@3", "null@6"]);
  const py = 'import os\na = os.environ.get("A_ONE")\nb = os.getenv("B_TWO", "x")\nc = os.environ["C_THREE"]\n# os.environ["D_FOUR"]\n';
  assert.deepEqual(envReadsOf(py, "py").map((r) => r.name), ["A_ONE", "B_TWO", "C_THREE"]);
});

test("[INV-module-verify-10] a computed env name is a read with no name; only the complete literal forms give a name", () => {
  const js = [
    'const a = process.env["DB_PASS" + "WORD"] ?? "x";', "const b = process.env[`${P}_KEY`];", "const c = process.env[k];",
    "const d = process.env?.OPT;", 'const e = process.env?.["OPT_TWO"];', "const f = process.env[`PLAIN`];", "const { G } = process.env;",
  ].join("\n");
  assert.deepEqual(envReadsOf(js).map((r) => `${r.name}@${r.line}${r.computed ? ":computed" : ""}`), ["null@1:computed", "null@2:computed", "null@3:computed", "OPT@4", "OPT_TWO@5", "PLAIN@6", "null@7"]);
  const shapes = [
    'const a = process["env"].DB_PASSWORD ?? "x";', "const { env } = process;", 'const y = env.API_KEY ?? "y";', 'const t = Reflect.get(process, "env").TOKEN;',
    "const s = process", "  .env.SECRET_KEY;", "const { argv } = process;", 'const r = Reflect.get(process, "argv");', "const { ...rest } = process;",
    'const q = process?.["env"][k];', "const u = Reflect.get(process, key);", "const { env: e }: NodeJS.Process = process;",
  ].join("\n");
  assert.deepEqual(envReadsOf(shapes).map((r) => `${r.name}@${r.line}${r.computed ? ":computed" : ""}`),
    ["DB_PASSWORD@1", "null@2", "null@4", "SECRET_KEY@5", "null@9", "null@10:computed", "null@11", "null@12"], "bracketed env, destructured env, Reflect.get and a split member chain are reads; argv is not");
  const modern = [
    'import { env } from "node:process";', "const a = env.API_KEY;", 'import * as proc from "node:process";', "const b = proc.env.NS_KEY;",
    'const c = require("process").env.REQ_KEY;', 'const { env: e } = require("node:process");', "const d = (process as any).env.CAST_KEY;",
    "const f = (process).env.PAREN_KEY;", 'const { env: { API_SECRET = "dev" } } = process;', 'import p from "process";', 'const g = p.env["DEF_KEY"];',
    "const h = p.argv;", 'const r = require("node:process");', "const i = r.env.ALIAS_KEY;", 'const j = (await import("node:process")).env.DYN_KEY;',
    "const k = other.proc.env;", 'import { argv } from "node:process";', 'const s = "require(\\"process\\").env.NOT_READ";',
  ].join("\n");
  assert.deepEqual(envReadsOf(modern).map((r) => `${r.name}@${r.line}`),
    ["null@1", "NS_KEY@4", "REQ_KEY@5", "null@6", "CAST_KEY@7", "PAREN_KEY@8", "null@9", "DEF_KEY@11", "ALIAS_KEY@14", "DYN_KEY@15"],
    "the process module imported or required (named env, namespace, default, alias), a cast or parenthesised process and a nested env pattern are reads; argv, another object's member and a string are not");
  const py = 'a = os.environ["DB_" + "PASS"]\nb = os.environ.get("DB" + "X", "d")\nc = os.getenv(name)\nd = os.getenv("D_ONE", "z")\ne = dict(os.environ)\n';
  assert.deepEqual(envReadsOf(py, "py").map((r) => `${r.name}${r.computed ? ":computed" : ""}`), ["null:computed", "null:computed", "null:computed", "D_ONE", "null"]);
});

test("exports: declarations, lists, renames, star re-exports followed through relative files", () => {
  const dir = mkdtempSync(join(tmpdir(), "mv-exports-"));
  try {
    write(dir, {
      "index.ts": 'export function one() {}\nexport const two = 2;\nexport { three as four } from "./more";\nexport * from "./star";\nexport * as ns from "./star";\nexport type { Shape } from "./types";\n',
      "star.ts": "export class Five {}\nexport interface Six {}\n",
    });
    assert.deepEqual(exportsOf(join(dir, "index.ts")), ["Five", "Shape", "Six", "four", "ns", "one", "two"].sort());
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test("test files are recognised by folder and by name", () => {
  for (const f of ["test/a.test.ts", "tests/b.ts", "src/c.spec.tsx", "py/test_d.py", "examples/usage.ts", "x/fixtures/y.ts"]) assert.ok(isTestFile(f), f);
  for (const f of ["src/index.ts", "src/testing.ts", "lib/latest.mjs"]) assert.ok(!isTestFile(f), f);
});

test("licence expressions: OR takes any side, AND needs every side, BSD-n matches BSD, unknown is refused", () => {
  const allow = ["MIT", "Apache-2.0", "BSD", "ISC"];
  assert.ok(licenceAllowed("MIT", allow));
  assert.ok(licenceAllowed("(MIT OR GPL-3.0)", allow));
  assert.ok(licenceAllowed("BSD-3-Clause", allow));
  assert.ok(!licenceAllowed("MIT AND GPL-3.0", allow));
  assert.ok(!licenceAllowed("Unlicense", allow));
  assert.ok(!licenceAllowed("", allow));
  const ex = { ecosystem: "npm", package: "x", licence: "Unlicense", reason: "reviewed" };
  assert.ok(licenceAllowed("Unlicense", allow, [ex], "x", "npm"));
  assert.ok(!licenceAllowed("Unlicense", allow, [{ ...ex, licence: undefined }], "x", "npm"), "an exception without a licence covers nothing, not every licence");
  assert.ok(!licenceAllowed("Unlicense", allow, [{ ...ex, reason: undefined }], "x", "npm"), "an exception without a reason covers nothing");
  assert.ok(!licenceAllowed("Unlicense", allow, [{ ...ex, reason: "  " }], "x", "npm"), "a blank reason is no reason");
  assert.ok(!licenceAllowed("Unlicense", allow, [{ ...ex, ecosystem: undefined }], "x", "npm"), "an exception without an ecosystem covers nothing");
  assert.ok(!licenceAllowed("Unlicense", allow, [ex], "x", "pip"), "an npm exception never covers a pip package of the same name");
  assert.ok(!licenceAllowed("GPL-3.0", allow, [ex], "x", "npm"), "an exception holds only for the licence it accepted");
  assert.ok(!licenceAllowed("Unlicense", allow, [ex], "y", "npm"));
});
