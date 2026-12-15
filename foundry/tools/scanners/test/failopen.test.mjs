// The fail-open scanner: a literal default on a secret, Math.random in platform code, a dev bypass outside its one
// home, NODE_ENV used alone, and a handler that turns an error into a 200 with an empty list.
import test from "node:test";
import assert from "node:assert/strict";
import { scanFailOpen, isSecretName } from "../failopen.mjs";
import { NAMES, has, rules, withTree } from "./helpers.mjs";

const scan = (files, opts = {}) => withTree(files, (root) => scanFailOpen(root, opts).findings);

test("[INV-guard-scanners-5] a literal default on a SECRET, PASSWORD, TOKEN, KEY or HASH name is reported", async () => {
  const { secretVar, passwordVar, tokenVar, keyVar, hashVar } = NAMES;
  const lit = "dev-value";
  const files = {
    "src/a.ts": [
      `const s = process.env.${secretVar} ?? "${lit}";`,
      `const p = process.env["${passwordVar}"] || "${lit}";`,
      `const t = process.env.${tokenVar} ? process.env.${tokenVar} : "${lit}";`,
      `const { ${keyVar} = "${lit}" } = process.env;`,
      `const h = process.env.${hashVar} ?? '${lit}';`,
      `const k = Deno.env.get("${keyVar}") ?? "${lit}";`,
      `const renamed = process.env.OTHER_NAME ?? "${lit}";`,
      "const ok = process.env.PORT ?? \"3000\";",
      `const nokey = process.env.${keyVar};`,
    ].join("\n"),
    "src/b.py": `import os\nA = os.environ.get("${tokenVar}", "${lit}")\nB = os.getenv("${secretVar}") or "${lit}"\nC = os.environ.get("MODE", "dev")\n`,
  };
  files["src/d.ts"] = [`const s = process.env.${secretVar}`, `  ? process.env.${secretVar}`, `  : "${lit}";`].join("\n");
  files["src/e.ts"] = [`findings.push(process.env.${secretVar}`, `  ? { id: "a", severity: "ok" }`, `  : { id: "b", severity: prod ? "blocker" : "warning" });`].join("\n");
  const found = await scan(files);
  assert.deepEqual(found.filter((f) => f.file === "src/d.ts" || f.file === "src/e.ts").map((f) => [f.file, f.line]), [["src/d.ts", 1]], "a formatted multi-line ternary is found, an object-literal branch is not");
  const lines = (file, rule) => found.filter((f) => f.file === file && f.rule === rule).map((f) => f.line);
  assert.deepEqual(lines("src/a.ts", "failopen.secret-default"), [1, 2, 3, 4, 5, 6]);
  assert.deepEqual(lines("src/b.py", "failopen.secret-default"), [2, 3]);
  assert.ok(!found.some((f) => f.line > 6 && f.file === "src/a.ts"), "non-secret names and plain reads are not reported");
  const empty = await scan({ "src/c.ts": `const s = process.env.${secretVar} ?? "";\n` });
  assert.deepEqual(rules(empty), ["failopen.secret-empty-default"]);
  assert.equal(empty[0].severity, "warning");
  assert.ok(isSecretName(hashVar) && isSecretName(keyVar));
  assert.ok(!isSecretName(["NEXT", "PUBLIC", "KEY"].join("_")) && !isSecretName(["GIT", "COMMIT", "HASH"].join("_")));
});

test("[INV-guard-scanners-6] Math.random in platform code is reported, comments and UI layers are not", async () => {
  const code = "export const id = () => Math.random().toString(36);\n";
  const found = await scan({ "src/id.ts": code, "src/note.ts": "// Math.random is banned here\nexport const n = 1;\n", "src/id.test.ts": code });
  assert.deepEqual(found.map((f) => [f.rule, f.file, f.line]), [["failopen.math-random", "src/id.ts", 1]]);
  assert.deepEqual(rules(await scan({ "src/id.ts": code }, { layer: "ui" })), []);
  assert.deepEqual(rules(await scan({ "src/id.ts": code }, { layer: "tooling" })), ["failopen.math-random"]);
});

test("[INV-guard-scanners-7] a dev bypass flag, fixed OTP or dummy login is reported outside auth-bootstrap only", async () => {
  const flag = NAMES.bypassFlag;
  const otp = ["const otp", " = ", "'", "123", "456", "';"].join("");
  const login = `const url = "/dev${"-"}login";`;
  const files = { "src/auth.ts": `export const off = process.env.${flag} === "1";\n${otp}\n${login}\n` };
  const outside = await scan(files);
  assert.deepEqual(rules(outside), ["failopen.bypass-flag", "failopen.fixed-otp", "failopen.dummy-login"]);
  assert.deepEqual(outside.map((f) => f.line), [1, 2, 3]);
  assert.deepEqual(rules(await scan(files, { moduleId: "auth-bootstrap" })), [], "the bootstrap module is the one home");
  assert.deepEqual(rules(await scan({ "modules/auth-bootstrap/src/x.ts": files["src/auth.ts"] })), []);
  assert.ok(has(await scan({ "modules/other/src/x.ts": files["src/auth.ts"] }), "failopen.bypass-flag"));
  assert.ok(has(await scan(files, { moduleId: "auth-core" }), "failopen.bypass-flag"));
});

test("[INV-guard-scanners-8] NODE_ENV alone is not a guard but APP_ENV and assertNotProduction are", async () => {
  const bad = "if (process.env.NODE_ENV !== 'production') { enableDevTools(); }\n";
  const good = "if (process.env.APP_ENV === 'local' && process.env.NODE_ENV !== 'production') { enableDevTools(); }\n";
  const viaHelper = "assertNotProduction();\nif (process.env.NODE_ENV === 'development') { seed(); }\n";
  assert.deepEqual(rules(await scan({ "src/a.ts": bad })), ["failopen.node-env-guard"]);
  assert.deepEqual(rules(await scan({ "src/a.ts": good })), []);
  assert.deepEqual(rules(await scan({ "src/a.ts": viaHelper })), []);
});

test("a handler that swallows an error into a 200 with an empty list is a warning, an error status is clean", async () => {
  const flag = "try { return await load(); } catch (e) { return NextResponse.json([]); }\n";
  const clean = "try { return await load(); } catch (e) { return NextResponse.json([], { status: 500 }); }\n";
  const found = await scan({ "src/a.ts": flag, "src/b.ts": clean });
  assert.deepEqual(found.map((f) => [f.rule, f.file, f.severity]), [["failopen.swallowed-empty", "src/a.ts", "warning"]]);
});

test("test files, comments and non-code files are skipped; a Python field default is reported", async () => {
  const text = `const s = process.env.${NAMES.secretVar} ?? "x1";\n`;
  const found = await scan({ "src/a.test.ts": text, "test/b.ts": text, "docs/readme.md": text, "src/c.ts": `// ${text}`, "src/d.ts": `/* ${text} */\n` });
  assert.deepEqual(found, []);
  const py = await scan({ "settings.py": `class S:\n    secret_key: str = "dev-value"\n    debug: str = "1"\n` });
  assert.deepEqual(py.map((f) => [f.rule, f.line]), [["failopen.secret-default", 2]]);
});
