// The fail-open scanner: a literal default on a secret, Math.random in platform code, a dev bypass outside its one
// home, NODE_ENV used alone, and a handler that turns an error into a 200 with an empty list.
import test from "node:test";
import assert from "node:assert/strict";
import { scanFailOpen, isSecretName } from "../failopen.mjs";
import { lexCode } from "../lib.mjs";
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
  // A cast in parentheses, an optional call before the default, and an upper-case settings field are defaults too.
  const shaped = { "src/v.ts": `const a = (process.env.${secretVar} as string) ?? "${lit}";
const b = process.env.${tokenVar}?.trim() ?? "${lit}";
`, "src/v.py": `class S:
    ${"SECRET" + "_KEY"}: str = "${lit}"
` };
  assert.deepEqual((await scan(shaped)).map((f) => [f.rule, f.file, f.line]), [["src/v.py", 2], ["src/v.ts", 1], ["src/v.ts", 2]].map(([f, l]) => ["failopen.secret-default", f, l]));
  // A schema default on a secret key, and a default given in a second statement, are defaults too.
  const later = [`export const env = z.object({ ${secretVar}: z.string().min(1).default("${lit}"), PORT: z.string().default("3000") });`, `let s = process.env.${tokenVar};`, `s ||= "${lit}";`, `let k = process.env.${keyVar};`, `if (!k) k = "${lit}";`, "let p = process.env.PORT;", 'p ||= "3000";'];
  assert.deepEqual((await scan({ "src/z.ts": `${later.join("\n")}\n` })).map((f) => [f.rule, f.line]), [1, 2, 4].map((l) => ["failopen.secret-default", l]));
  // A setting about a secret, a data-structure key, a working directory and an ordinary word are not secrets.
  for (const n of ["PWD", "SALT_ROUNDS", "PASSWORD_MIN_LENGTH", "HASH_ALGORITHM", "TOKEN_URL", "CACHE_KEY", "SORT_KEY", "PRIMARY_KEY", "STRIPE_PUBLISHABLE_KEY", "MONKEY", "WHISKEY", "HOCKEY_TEAM"]) assert.equal(isSecretName(n), false, n);
  for (const n of ["SESSION_SECRET", "APIKEY", "JWTSECRET", "DBPASSWORD", "SIGNING_KEY", "PASSWORD_HASH", "ACCESS_TOKEN"]) assert.equal(isSecretName(n), true, n);
  // Code the comment lexer once read as a comment: a nested template, a regex after ")", a Python f-string with a nested quote.
  const read = `process.env.${secretVar} ?? "${lit}"`;
  const lexed = {
    "src/t.ts": `export const u = \`\${secure ? \`https://\` : ""}\${host}\`; export const s = ${read};\n`,
    "src/g.ts": `export const g = \`\${all ? \`\${dir}/*.ts\` : dir}\`;\nexport const s = ${read};\n/* a note */\n`,
    "src/r.ts": `if (ok) /a\\/*b/.test(s);\nexport const s = ${read}; /* a note */\n`,
    "src/f.py": `x = f"{opts["#"]}"; KEY = os.environ.get("${secretVar}", "${lit}")\n`,
  };
  assert.deepEqual((await scan(lexed)).map((f) => [f.rule, f.file, f.line]), [["src/f.py", 1], ["src/g.ts", 2], ["src/r.ts", 2], ["src/t.ts", 1]].map(([f, l]) => ["failopen.secret-default", f, l]));
  // A shell or compose default on a secret fails too; ${NAME:?}, an empty default, a reference and a comment do not.
  const compose = `services:\n  app:\n    environment:\n      ${secretVar}: \${${secretVar}:-${lit}}\n      PORT: \${PORT:-3000}\n      ${tokenVar}: \${${tokenVar}:?set it}\n      ${keyVar}: \${${keyVar}:-}\n`;
  const sh = `export ${secretVar}="\${${secretVar}:-${lit}}"\n# export ${tokenVar}=\${${tokenVar}:-${lit}}\nexport ${keyVar}=\${${keyVar}:-\${OLD_${keyVar}}}\n${tokenVar}=\${${tokenVar}='${lit}'}\nprintf '#%s' x; export ${passwordVar}=\${${passwordVar}:-${lit}}\n`;
  // A Dockerfile ARG or ENV with a literal value on a secret bakes it into the image; a bare ARG, a reference, a placeholder do not.
  const docker = [`ARG ${secretVar}=${lit}`, `ENV ${tokenVar} "${lit}"`, `ARG ${keyVar}`, `ENV ${passwordVar}="\${${passwordVar}}"`, "ENV PORT=3000", `env ${keyVar}=change-me`, `# ARG ${hashVar}=${lit}`].join("\n");
  const shell = await scan({ "deploy/compose.yml": compose, "start.sh": sh, "Dockerfile": `ENV ${secretVar}=\${${secretVar}-${lit}}\n`, "deploy/app.dockerfile": `${docker}\n`, "src/a.test.sh": sh });
  assert.deepEqual(shell.map((f) => [f.rule, f.file, f.line]), [["Dockerfile", 1], ["deploy/app.dockerfile", 1], ["deploy/app.dockerfile", 2], ["deploy/compose.yml", 4], ["start.sh", 1], ["start.sh", 4], ["start.sh", 5]].map(([f, l]) => ["failopen.secret-default", f, l]));
});

test("[INV-guard-scanners-6] Math.random in platform code is reported, comments and UI layers are not", async () => {
  const code = "export const id = () => Math.random().toString(36);\n";
  const found = await scan({ "src/id.ts": code, "src/note.ts": "// Math.random is banned here\nexport const n = 1;\n", "src/id.test.ts": code });
  assert.deepEqual(found.map((f) => [f.rule, f.file, f.line]), [["failopen.math-random", "src/id.ts", 1]]);
  assert.deepEqual(rules(await scan({ "src/id.ts": code }, { layer: "ui" })), []);
  assert.deepEqual(rules(await scan({ "src/id.ts": code }, { layer: "tooling" })), ["failopen.math-random"]);
  // A reference that is called later, and Python's random module, are the same predictable source.
  assert.deepEqual(rules(await scan({ "src/r.ts": "const rnd = Math.random;\nexport const id = () => rnd();\n" })), ["failopen.math-random"]);
  assert.deepEqual((await scan({ "src/c.py": "import random\ncode = random.randint(100000, 999999)\nnum = secrets.randbelow(10)\nx = random.uniform(0, 1)\nfrom random import randint\n" })).map((f) => [f.rule, f.line]), [2, 4, 5].map((l) => ["failopen.math-random", l]));
  // A trigger the comment lexer once misread does not hide a later call.
  const after = { "src/t.ts": 'export const u = `${secure ? `https://` : ""}`; export const id = Math.random();\n', "src/g.ts": "export const g = `${all ? `${dir}/*.ts` : dir}`;\nexport const id = Math.random();\n", "src/r.ts": "if (ok) /a\\/*b/.test(s);\nexport const id = Math.random(); /* c */\n", "src/f.py": 'x = f"{opts["#"]}"; code = random.randint(1, 9)\n' };
  assert.deepEqual((await scan(after)).map((f) => [f.file, f.line]), [["src/f.py", 1], ["src/g.ts", 2], ["src/r.ts", 2], ["src/t.ts", 1]]);
  // Text in a plain string only names the call; a call inside a template expression is a call.
  const named = 'export const MSG = "Math.random is not allowed here";\nexport const t = `id-${Math.random()}`;\nexport const q = \'Math["random"]\' + Math["random"]();\n';
  assert.deepEqual((await scan({ "src/m.ts": named, "src/m.py": 'MSG = "random.randint(1, 2) is banned"\n"""random.random() in a docstring"""\n' })).map((f) => [f.file, f.line]), [["src/m.ts", 2], ["src/m.ts", 3]]);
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
  // A trigger the comment lexer once misread does not hide a later flag; a flag read through a string key is still a read.
  const after = {
    "src/t.ts": `export const u = \`\${secure ? \`https://\` : ""}\`; if (process.env.${flag}) next();\n`,
    "src/g.ts": `export const g = \`\${all ? \`\${dir}/*.ts\` : dir}\`;\nif (process.env.${flag}) next();\n`,
    "src/r.ts": `if (ok) /a\\/*b/.test(s);\nif (process.env.${flag}) next(); /* c */\n`,
    "src/f.py": `x = f"{opts["#"]}"; off = os.environ.get("${flag}")\n`,
    "src/s.ts": `export const off = process.env["${flag}"];\n`,
  };
  assert.deepEqual((await scan(after)).map((f) => [f.rule, f.file, f.line]), [["src/f.py", 1], ["src/g.ts", 2], ["src/r.ts", 2], ["src/s.ts", 1], ["src/t.ts", 1]].map(([f, l]) => ["failopen.bypass-flag", f, l]));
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

test("[INV-guard-scanners-31] the comment lexer never reads code as a comment: template nesting, a regex after ), f-string braces", async () => {
  const blank = (text, kind = "js") => lexCode(text, kind).text;
  const marks = (text, kind = "js") => [...lexCode(text, kind).mask].join("");
  // Template literals keep a stack: `${` enters code with its own braces and strings; the matching `}` returns.
  assert.equal(blank("a = `${b ? `https://` : \"\"}`; c(); // d"), "a = `${b ? `https://` : \"\"}`; c();     ");
  assert.equal(blank("a = `${ {x: 1}.x }//`; b(); /* c */"), "a = `${ {x: 1}.x }//`; b();        ");
  assert.equal(blank("a = `\\`${b /* c */}` // d"), "a = `\\`${b        }`     ");
  assert.equal(blank("a = `${dir}/*.ts`;\nb();\n/* c */"), "a = `${dir}/*.ts`;\nb();\n       ");
  // A `/` after `)` may open a regex: both readings run and only what both call a comment is blanked.
  assert.equal(blank("if (ok) /a\\/*b/.test(s); c(); /* d */"), "if (ok) /a\\/*b/.test(s); c();        ");
  assert.equal(blank("x = (a + b) / 2; // avg"), "x = (a + b) / 2;       ", "a division followed by a comment keeps one reading");
  assert.equal(blank("x = (a) / 2 + (b) / 3; // c"), "x = (a) / 2 + (b) / 3;     ");
  assert.equal(blank("i++ /a\\/\\/b/g.test(s); c();"), "i++ /a\\/\\/b/g.test(s); c();", "++ is ambiguous too");
  assert.equal(blank("x = y\n/* c */ /re/.test(z) // d"), "x = y\n        /re/.test(z)     ", "a keyword or operand decides alone");
  assert.equal(blank("return /a\\/\\/b/.test(s); // c"), "return /a\\/\\/b/.test(s);     ");
  assert.equal(blank("const u = <a>https://x</a>; const s = 1;"), "const u = <a>https://x</a>; const s = 1;", "a URL in markup text opens no comment");
  // A block comment must close, and one that spans lines must start its line.
  assert.equal(blank("a(); /* open\nb();"), "a(); /* open\nb();");
  assert.equal(blank("a(); /* x\nb(); */\n  /* y\n z */ c();"), "a(); /* x\nb(); */\n      \n      c();");
  // Python f-strings: nested same-type quotes (3.12), format specs, doubled braces, `#` inside a field.
  assert.equal(blank('x = f"{o["#"]}"; y = 1 # c', "py"), 'x = f"{o["#"]}"; y = 1    ');
  assert.equal(blank("x = f'{v:#x} {w:'^{n}}' # c\ny = rf\"{{#}}\\\\\" # d", "py"), "x = f'{v:#x} {w:'^{n}}'    \ny = rf\"{{#}}\\\\\"    ");
  assert.equal(blank('x = rf"\\{o["#"]}"; y = rf"\\"#" # c', "py"), 'x = rf"\\{o["#"]}"; y = rf"\\"#"    ', "in a raw f-string a backslash escapes only a quote or a backslash");
  assert.equal(blank("x = t'''{a[1:2]\n# no}''' # c\ny = F'{(1, {2: 3})[1]}' # d\nz = f'open # c\nw = 1 # e", "py"), "x = t'''{a[1:2]\n# no}'''    \ny = F'{(1, {2: 3})[1]}'    \nz = f'open # c\nw = 1    ");
  assert.equal(blank("x = abf'#' # c\ny = b'''a\\''' # d'''", "py"), "x = abf'#'    \ny = b'''a\\''' # d'''");
  // Plain strings that close are marked, so a rule can ignore text that only names a call; others are not.
  assert.equal(marks("a('x', \"y\\\"z\", 'open"), "00222002222220000000");
  assert.equal(marks("s = '''a''' + 'b", "py"), "0000222222200000");
  // Too many readings, or nesting deeper than any real code, stop all blanking from there on (fail closed).
  assert.equal(lexCode("(a) /x/.y; // c", "js", { maxReadings: 1 }).text, "(a) /x/.y; // c");
  assert.equal(blank(`${"`${".repeat(40)}// c\n`), `${"`${".repeat(40)}// c\n`);
  // Through the scanner: a secret default after each trigger is reported.
  const secret = `process.env.${NAMES.secretVar} ?? "dev-value"`;
  const found = await scan({ "src/a.ts": `export const u = \`\${secure ? \`https://\` : ""}\`; export const s = ${secret};\n`, "src/b.py": `x = f"{o["#"]}"; KEY = os.environ.get("${NAMES.secretVar}", "dev")\n` });
  assert.deepEqual(found.map((f) => [f.rule, f.file]), [["failopen.secret-default", "src/a.ts"], ["failopen.secret-default", "src/b.py"]]);
  // Each mechanism the rule names, pinned by an input that hides the secret default when that mechanism is removed:
  // agree.ts: only the regex reading of `(a) / b ... '/:id'` sees a `//` comment, so the readings must agree to blank;
  // depth.ts: the `}` of an object literal inside `${...}` must not end the field, or the nested `//` template is a comment;
  // keyword.ts: after `return` a `/` opens a regex, so its quote opens no string that pairs into a `"//"` comment;
  // unclosed.ts, m.vue: a `/*` (template text in a .vue file) that never closes blanks nothing after it.
  const mechanisms = await scan({
    "src/agree.ts": `const p = (a) / b + '/:id' + '//' + x; export const s = ${secret};\n`,
    "src/depth.ts": `const u = \`\${ {a: 1}.a + \`//\` }\`; export const s = ${secret};\n`,
    "src/keyword.ts": `function f(t) { return /"/.test(t) ? "//" : t; } export const s = ${secret};\n`,
    "src/unclosed.ts": `const a = 1;\n/* never closed\nexport const s = ${secret};\n`,
    "src/m.vue": `<template>\n  <p>\n/*.ts files are scanned\n  </p>\n</template>\n<script setup lang="ts">\nconst s = ${secret};\n</script>\n`,
  });
  assert.deepEqual(mechanisms.map((f) => [f.rule, f.file, f.line]), [
    ["failopen.secret-default", "src/agree.ts", 1], ["failopen.secret-default", "src/depth.ts", 1], ["failopen.secret-default", "src/keyword.ts", 1],
    ["failopen.secret-default", "src/m.vue", 7], ["failopen.secret-default", "src/unclosed.ts", 3],
  ]);
  // The whole divide-or-regex trigger set, one input per trigger: `)`, `]`, `}`, `!`, `++`, `--` and a closed template.
  // Read as an operator, the `/` after each opens a regex whose quote pairs into a "//" comment that hides the default.
  const triggers = ["(a)", "a[0]", "{valueOf: () => 4}", "a!", "i++", "i--", "`8`"];
  const set = Object.fromEntries(triggers.map((t, k) => [`src/t${k}.ts`, `let i = 1; const z = ${t} / 2 + '/' + '//' + b; export const s = ${secret};\n`]));
  assert.deepEqual((await scan(set)).map((f) => [f.rule, f.file, f.line]), triggers.map((_, k) => ["failopen.secret-default", `src/t${k}.ts`, 1]));
  // A regex after `default` or `extends` is a regex: its quote opens no string that pairs into a comment.
  const keywords = { "src/d.ts": `export default /"/.test(t) ? "//" : t; export const s = ${secret};\n`, "src/e.ts": `class A extends /"/.constructor { m() { return "//"; } } export const s = ${secret};\n` };
  assert.deepEqual((await scan(keywords)).map((f) => [f.file, f.line]), [["src/d.ts", 1], ["src/e.ts", 1]]);
  // A line comment ends at every line terminator: a lone CR (JS and Python), and U+2028 and U+2029 in JS.
  const crlf = await scan({
    "src/cr.ts": `// header\rif (process.env.${NAMES.bypassFlag}) next();\rconst x = Math.random();\rexport const s = ${secret};\r`,
    "src/cr.py": `# header\r${"SECRET" + "_KEY"} = os.environ.get("${NAMES.secretVar}", "insecure-dev")\r`,
    "src/ls.ts": `// note\u2028export const s = ${secret};\n`, "src/ps.ts": `// note\u2029export const s = ${secret};\n`,
  });
  assert.deepEqual(crlf.map((f) => [f.rule, f.file, f.line]), [["failopen.secret-default", "src/cr.py", 2], ["failopen.bypass-flag", "src/cr.ts", 2], ["failopen.math-random", "src/cr.ts", 3], ["failopen.secret-default", "src/cr.ts", 4], ["failopen.secret-default", "src/ls.ts", 1], ["failopen.secret-default", "src/ps.ts", 1]]);
  assert.equal(blank("a(); // b\u2028c(); // d\r\ne();"), "a();     \u2028c();      \ne();", "a comment ends before U+2028 and before the LF of a CRLF");
  // In markup only <script> bodies and an Astro fence are code: a template `/*` never pairs with a later script `*/`.
  const markup = await scan({
    "src/two.vue": `<template>\n  <p>\n    /*.ts files are scanned\n  </p>\n</template>\n<script setup lang="ts">\nconst s = ${secret};\nconst h = "<script>"; const u = "//"; const v = ${secret};\n/* helper */\n// const t = ${secret};\n</script>\n`,
    "src/page.astro": `---\nconst s = ${secret};\n// const t = ${secret};\n---\n/* a\r<p>{${secret}}</p>\r*/\r<script>/* c */ const u = ${secret};</script>\n`,
    "src/after.svelte": `<script>\nlet a = 1;\n</script>\n/*.svelte files\n<p>{${secret}}</p>\n<p>*/</p>\n`,
    "src/rule.vue": `<template>\n---\n/* a\n<p>{{ ${secret} }}</p>\n*/\n</template>\n`,
  });
  assert.deepEqual(markup.map((f) => [f.file, f.line]), [["src/after.svelte", 5], ["src/page.astro", 2], ["src/page.astro", 6], ["src/page.astro", 8], ["src/rule.vue", 4], ["src/two.vue", 7], ["src/two.vue", 8]]);
});
