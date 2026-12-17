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
  assert.equal(empty[0].severity, "error", "an empty secret signs anything: it fails like any literal default");
  assert.ok(isSecretName(hashVar) && isSecretName(keyVar));
  assert.ok(!isSecretName(["NEXT", "PUBLIC", "KEY"].join("_")) && !isSecretName(["GIT", "COMMIT", "HASH"].join("_")));
  // Names written without an underscore, and a default through an upper-case constant, are defaults too.
  const joined = ["API" + "KEY", "JWT" + "SECRET", "DB" + "PASSWORD"];
  const glued = joined.map((n) => `const v = process.env.${n} ?? "${lit}";`);
  glued.push(`const c = process.env.${secretVar} || DEFAULT_${"SECRET"};`, `const d = process.env.${secretVar} ?? process.env.OTHER_${"SECRET"};`);
  glued.push(`const e = process.env.${"GIT" + "HASH"} ?? "${lit}";`, `const f = process.env.NEXT_${"PUBLIC" + "KEY"} ?? "${lit}";`);
  assert.deepEqual((await scan({ "src/g.ts": glued.join("\n") })).map((f) => [f.rule, f.line]), [1, 2, 3, 4].map((l) => ["failopen.secret-default", l]));
  // Python keyword defaults and a pydantic Field default on a secret field are defaults too.
  const py = [`A = os.environ.get("${tokenVar}", default="${lit}")`, "class S:", `    secret_key: str = Field(default="${lit}")`, `    api_token: SecretStr = Field("${lit}")`, `    mode: str = Field(default="${lit}")`].join("\n");
  assert.deepEqual((await scan({ "src/s.py": `${py}\n` })).map((f) => [f.rule, f.line]), [1, 3, 4].map((l) => ["failopen.secret-default", l]));
  // A schema default on a secret key, and a default given in a second statement, are defaults too.
  const later = [`export const env = z.object({ ${secretVar}: z.string().min(1).default("${lit}"), PORT: z.string().default("3000") });`, `let s = process.env.${tokenVar};`, `s ||= "${lit}";`, `let k = process.env.${keyVar};`, `if (!k) k = "${lit}";`, "let p = process.env.PORT;", 'p ||= "3000";'];
  assert.deepEqual((await scan({ "src/z.ts": `${later.join("\n")}\n` })).map((f) => [f.rule, f.line]), [1, 2, 4].map((l) => ["failopen.secret-default", l]));
  // A setting about a secret, a data-structure key, a working directory and an ordinary word are not secrets.
  for (const n of ["PWD", "SALT_ROUNDS", "PASSWORD_MIN_LENGTH", "HASH_ALGORITHM", "TOKEN_URL", "CACHE_KEY", "SORT_KEY", "PRIMARY_KEY", "STRIPE_PUBLISHABLE_KEY", "MONKEY", "WHISKEY", "HOCKEY_TEAM"]) assert.equal(isSecretName(n), false, n);
  for (const n of ["SESSION_SECRET", "APIKEY", "JWTSECRET", "DBPASSWORD", "SIGNING_KEY", "PASSWORD_HASH", "ACCESS_TOKEN"]) assert.equal(isSecretName(n), true, n);
});

test("[INV-guard-scanners-6] Math.random in platform code is reported, comments and UI layers are not", async () => {
  const code = "export const id = () => Math.random().toString(36);\n";
  const found = await scan({ "src/id.ts": code, "src/note.ts": "// Math.random is banned here\nexport const n = 1;\n", "src/id.test.ts": code });
  assert.deepEqual(found.map((f) => [f.rule, f.file, f.line]), [["failopen.math-random", "src/id.ts", 1]]);
  assert.deepEqual(rules(await scan({ "src/id.ts": code }, { layer: "ui" })), []);
  assert.deepEqual(rules(await scan({ "src/id.ts": code }, { layer: "tooling" })), ["failopen.math-random"]);
  // A reference that is called later, and Python's random module, are the same predictable source.
  assert.deepEqual(rules(await scan({ "src/r.ts": "const rnd = Math.random;\nexport const id = () => rnd();\n" })), ["failopen.math-random"]);
  assert.deepEqual((await scan({ "src/c.py": "import random\ncode = random.randint(100000, 999999)\nnum = secrets.randbelow(10)\n" })).map((f) => [f.rule, f.line]), [["failopen.math-random", 2]]);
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
  assert.ok(has(await scan({ "src/auth-bootstrap/x.ts": files["src/auth.ts"] }), "failopen.bypass-flag"), "a directory of that name elsewhere is not the home");
  const spellings = [`if (process.env.${flag.toLowerCase()}) next();`, 'if (code === "000000") ok();', "if (otp == 123456) ok();", "const otpExpiryMs = 300000;", 'if (err.code === "23505") dup();'];
  assert.deepEqual((await scan({ "src/s.ts": spellings.join("\n") })).map((f) => [f.rule, f.line]), [["failopen.bypass-flag", 1], ["failopen.fixed-otp", 2], ["failopen.fixed-otp", 3]]);
  // In an app the module lives at src/foundry/<id>/ and its merge base at .foundry/base/<id>/: both are the home.
  assert.deepEqual(rules(await scan({ "src/foundry/auth-bootstrap/src/x.ts": files["src/auth.ts"], ".foundry/base/auth-bootstrap/src/x.ts": files["src/auth.ts"] })), []);
  assert.ok(has(await scan({ "src/foundry/other/src/x.ts": files["src/auth.ts"] }), "failopen.bypass-flag"));
});

test("[INV-guard-scanners-8] NODE_ENV alone is not a guard but APP_ENV and assertNotProduction are", async () => {
  const bad = "if (process.env.NODE_ENV !== 'production') { enableDevTools(); }\n";
  const good = "if (process.env.APP_ENV === 'local' && process.env.NODE_ENV !== 'production') { enableDevTools(); }\n";
  const viaHelper = "assertNotProduction();\nif (process.env.NODE_ENV === 'development') { seed(); }\n";
  assert.deepEqual(rules(await scan({ "src/a.ts": bad })), ["failopen.node-env-guard"]);
  assert.deepEqual(rules(await scan({ "src/a.ts": good })), []);
  assert.deepEqual(rules(await scan({ "src/a.ts": viaHelper })), []);
  // The variable a NODE_ENV comparison is assigned to is not context; a flag counts only where APP_ENV defines it.
  const flagFromNodeEnv = 'export const isProduction = process.env.NODE_ENV === "production"; if (!isProduction) allowAll();\n';
  const flagFromAppEnv = 'const isProduction = process.env.APP_ENV === "production";\nexport const p = isProduction || process.env.NODE_ENV === "production";\n';
  assert.deepEqual(rules(await scan({ "src/a.ts": flagFromNodeEnv })), ["failopen.node-env-guard"]);
  assert.deepEqual(rules(await scan({ "src/a.ts": 'export const isProd = process.env.NODE_ENV === "production";\n' })), ["failopen.node-env-guard"]);
  assert.deepEqual(rules(await scan({ "src/a.ts": flagFromAppEnv })), []);
  // A flag defined from APP_ENV and later reassigned from NODE_ENV: the reassignment guards nothing.
  const reassigned = 'let isProduction = process.env.APP_ENV === "production";\nload();\nload();\nload();\nload();\nisProduction = process.env.NODE_ENV === "production";\n';
  assert.deepEqual((await scan({ "src/a.ts": reassigned })).map((f) => [f.rule, f.line]), [["failopen.node-env-guard", 6]]);
  // Bracket, switch and includes spellings are comparisons too.
  const forms = ['if (process.env["NODE_ENV"] !== "production") open();', "switch (process.env.NODE_ENV) { default: open(); }", '["development", "test"].includes(process.env.NODE_ENV) && open();', 'if ("test" === process.env["NODE_ENV"]) open();'];
  assert.deepEqual((await scan({ "src/f.ts": forms.join("\n\n\n\n") })).map((f) => f.line), [1, 5, 9, 13]);
});

test("a handler that swallows an error into a 200 with an empty list is a warning, an error status is clean", async () => {
  const flag = "try { return await load(); } catch (e) { return NextResponse.json([]); }\n";
  const clean = "try { return await load(); } catch (e) { return NextResponse.json([], { status: 500 }); }\n";
  const found = await scan({ "src/a.ts": flag, "src/b.ts": clean });
  assert.deepEqual(found.map((f) => [f.rule, f.file, f.severity]), [["failopen.swallowed-empty", "src/a.ts", "warning"]]);
});

test("a regex literal does not open a comment, Math.random has no hiding spelling, runtime fixtures and component files are code", async () => {
  const secret = `const s = process.env.${NAMES.secretVar} ?? "dev-value";`;
  assert.deepEqual((await scan({ "src/a.ts": `const r = /[/*]/;\n${secret}\nconst q = a / b; // c\n` })).map((f) => [f.rule, f.line]), [["failopen.secret-default", 2]]);
  assert.deepEqual((await scan({ "src/a.ts": `export const t = (z) => /x\\/y/.test(z) && ${secret.slice(6)}\n` })).map((f) => f.rule), ["failopen.secret-default"]);
  // Slashes inside a character class do not end the literal, so "//" there opens no comment.
  assert.deepEqual((await scan({ "src/a.ts": `const r = /[///]/.test(p) ? 1 : 0; ${secret}\n` })).map((f) => f.rule), ["failopen.secret-default"]);
  assert.deepEqual((await scan({ "src/a.ts": `const r = /\\/\\//.test(p); ${secret}\n` })).map((f) => f.rule), ["failopen.secret-default"], "an escaped slash does not end it either");
  const forms = ["const { random } = Math;", "const x = Math?.random();", "const y = Math[\"random\"]();", "const z = rng.random();"];
  assert.deepEqual((await scan({ "src/r.ts": forms.join("\n") })).map((f) => f.line), [1, 2, 3]);
  const code = "export const id = () => Math.random();\n";
  const runtime = await scan({ "src/fixtures/config.ts": code, "src/test/setup.ts": code, "a.vue": code, "b.svelte": code, "c.astro": code, "test/helpers.ts": code, "src/__tests__/x.ts": code });
  assert.deepEqual(runtime.map((f) => f.file), ["a.vue", "b.svelte", "c.astro", "src/fixtures/config.ts", "src/test/setup.ts"]);
});

test("test files, comments and non-code files are skipped; a Python field default is reported", async () => {
  const text = `const s = process.env.${NAMES.secretVar} ?? "x1";\n`;
  const found = await scan({ "src/a.test.ts": text, "test/b.ts": text, "docs/readme.md": text, "src/c.ts": `// ${text}`, "src/d.ts": `/* ${text} */\n` });
  assert.deepEqual(found, []);
  const py = await scan({ "settings.py": `class S:\n    secret_key: str = "dev-value"\n    debug: str = "1"\n` });
  assert.deepEqual(py.map((f) => [f.rule, f.line]), [["failopen.secret-default", 2]]);
});
