import test from "node:test";
import assert from "node:assert/strict";
import { posix as nodePathPosix } from "node:path";
import { compile, loadSchema, validateDocument } from "../src/index.mjs";
import { documents } from "./maximal.mjs";
import { inventory, negations, reached, rejectedFor, replaceAt } from "./walk.mjs";
import { DIGITS, LOWER, LS, PS, UPPER, allHostilePaths, assertCharacterSet, assertRejected, assertValid, assertValidLabelled, chars, charsWhere, fixture, isForbiddenPathChar, mutate, safePaths } from "./helpers.mjs";

const good = fixture("module", "auth-sessions.json");
const bad = (fn) => mutate(good, fn);

test("the manifest example of the spec validates", () => assertValid("module", good));
test("the smallest tool manifest validates", () => assertValid("module", fixture("module", "tool-minimal.json")));

test("[INV-foundry-schemas-3] a secret env entry with a dev default is rejected", () => {
  const withDefault = ["dev", "only", "value"].join("-");
  assertRejected("module", bad((m) => { m.env[0].dev_default = withDefault; }), { keyword: "const", path: "/env/0/dev_default" });
  assertValid("module", bad((m) => { m.env.push({ name: "LOG_LEVEL", required: false, secret: false, dev_default: "info", doc: "Log level." }); }));
});

test("[INV-foundry-schemas-4] a secret env entry without min_length is rejected", () => {
  assertRejected("module", bad((m) => { delete m.env[0].min_length; }), { keyword: "required", path: "/env/0" });
});

test("[INV-foundry-schemas-31] a secret's min_length has a floor of 16, a non-secret may declare 1", () => {
  const secret = (value) => bad((m) => { m.env[0].min_length = value; });
  for (const value of [0, 1, 8, 15, -1, -16]) assertRejected("module", secret(value), { keyword: "minimum", path: "/env/0/min_length", label: String(value) });
  for (const value of [16, 17, 32, 64, 4096]) assertValidLabelled("module", secret(value), String(value));
  for (const value of [16.5, "16", null, true, [16]]) assertRejected("module", secret(value), { keyword: "type", path: "/env/0/min_length", label: JSON.stringify(value) });
  // A non-secret keeps the general rule (an integer of at least 1), and nothing makes it a secret by length alone.
  const plain = (value) => bad((m) => { m.env.push({ name: "LOG_LEVEL", required: false, secret: false, min_length: value, dev_default: "info", doc: "Log level." }); });
  for (const value of [0, -1]) assertRejected("module", plain(value), { keyword: "minimum", path: "/env/1/min_length", label: String(value) });
  for (const value of [1, 15, 16, 200]) assertValidLabelled("module", plain(value), String(value));
  assertValid("module", bad((m) => { m.env.push({ name: "LOG_LEVEL", required: false, secret: false, dev_default: "info", doc: "Log level." }); }));
  // Turning a short non-secret into a secret brings the floor with it.
  assertRejected("module", bad((m) => { m.env.push({ name: "TOKEN_X", required: true, secret: true, min_length: 1, dev_default: null, doc: "d" }); }), { keyword: "minimum", path: "/env/1/min_length" });
  // The generated registry carries the same rule for an env owner entry.
  const registry = fixture("registry", "small.registry.json");
  const owned = (patch) => mutate(registry, (r) => { r.env.SESSION_SECRET = { owner: "auth-sessions", required: true, secret: true, used_by: [], ...patch }; });
  assertValid("registry", owned({ min_length: 32 }));
  assertValid("registry", owned({ min_length: 16 }));
  for (const value of [0, 1, 15]) assertRejected("registry", owned({ min_length: value }), { keyword: "minimum", path: "/env/SESSION_SECRET/min_length", label: String(value) });
  assertRejected("registry", owned({}), { keyword: "required", path: "/env/SESSION_SECRET", message: "min_length" });
  assertValid("registry", mutate(registry, (r) => { r.env.APP_ENV.min_length = 1; }));
  assertRejected("registry", mutate(registry, (r) => { r.env.APP_ENV.min_length = 0; }), { keyword: "minimum", path: "/env/APP_ENV/min_length" });
});

test("[INV-foundry-schemas-5] a security lesson without a probe is rejected", () => {
  // The lessons array is a oneOf; the closest branch (the defect shape) must report the missing probe.
  assertRejected("module", bad((m) => { delete m.lessons[0].probe; }), { keyword: "required", path: "/lessons/0", message: "probe" });
  assertValid("module", bad((m) => { delete m.lessons[3].mapped_to; m.lessons[3] = { id: "INV-auth-sessions-4", class: "defect", severity: "ux", rule: "r", test: "test/a.test.ts::[INV-auth-sessions-4] t" }; }));
  // Every security lesson, not only the first, and a probe with nothing to find is no probe: it must name the file, the
  // text to find (at least one character) and the replacement (which may be empty, to delete a guard).
  for (const i of [0, 1, 2]) assertRejected("module", bad((m) => { delete m.lessons[i].probe; }), { keyword: "required", path: `/lessons/${i}`, message: "probe" });
  for (const key of ["file", "find", "replace"]) {
    assertRejected("module", bad((m) => { delete m.lessons[0].probe[key]; }), { keyword: "required", path: "/lessons/0/probe", message: key });
  }
  assertRejected("module", bad((m) => { m.lessons[0].probe = {}; }), { keyword: "required", path: "/lessons/0/probe", message: "file" });
  assertRejected("module", bad((m) => { m.lessons[0].probe.find = ""; }), { keyword: "minLength", path: "/lessons/0/probe/find" });
  assertRejected("module", bad((m) => { m.lessons[0].probe.file = "../x.ts"; }), { keyword: "pattern", path: "/lessons/0/probe/file" });
  assertRejected("module", bad((m) => { m.lessons[0].probe.extra = 1; }), { keyword: "additionalProperties", path: "/lessons/0/probe", message: "extra" });
  for (const key of ["file", "find", "replace"]) assertRejected("module", bad((m) => { m.lessons[0].probe[key] = 7; }), { keyword: "type", path: `/lessons/0/probe/${key}` });
  for (const value of ["probe text", null, [], 7]) assertRejected("module", bad((m) => { m.lessons[0].probe = value; }), { keyword: "type", path: "/lessons/0/probe" });
  assertValid("module", bad((m) => { m.lessons[0].probe.replace = ""; }));
  // A non-security defect lesson may carry a probe; a design lesson never does (it is closed).
  assertValid("module", bad((m) => { m.lessons[0].severity = "correctness"; delete m.lessons[0].probe; }));
  assertValid("module", bad((m) => { m.lessons[0].severity = "ux"; }));
  assertRejected("module", bad((m) => { m.lessons[3].probe = structuredClone(m.lessons[0].probe); }), { keyword: "additionalProperties", path: "/lessons/3", message: "probe" });
});

test("[INV-foundry-schemas-6] a files block that does not exclude PROVENANCE.md is rejected", () => {
  assertRejected("module", bad((m) => { m.files.exclude = []; }), { keyword: "contains", path: "/files/exclude" });
  assertRejected("module", bad((m) => { m.files.exclude = ["NOTES.md"]; }), { keyword: "contains", path: "/files/exclude" });
  assertRejected("module", bad((m) => { m.files = { scaffold: [] }; }), { keyword: "required", path: "/files" });
});

test("[INV-foundry-schemas-10] export paths cannot traverse out of the module", () => {
  const hostile = [
    "../other/src/server.ts", "src/../../x.ts", "/etc/passwd.json", "src//x.ts", "src/./x.ts", "./src/x.ts", "src\\x.ts", "C:/x.ts", "C:x.ts",
    "src/x.ts\n../../y.ts", "x\n../../../../etc/passwd.ts", "src/x.ts\n", "\nsrc/x.ts", `src/x.ts${LS}../y.ts`, "src/x\u0000.ts", "src/a b.ts", "src/x.ts;rm",
    "src/x.exe", "src/x", ".ts", "", "src/", "src/[id]/x.ts",
    // A character outside the file-name set in the middle of a name that still ends in an allowed extension.
    ...[";", "&", "|", "$", "`", "'", "\"", "*", "(", ")", "<", ">", "{", "}", "~", "!", "?", "#", "%", "=", ":", "\\", " "].map((c) => `src/a${c}b.ts`),
  ];
  for (const key of [".", "./server"]) {
    const at = `/exports/${key.replace("/", "~1")}`;
    for (const value of hostile) {
      assertRejected("module", bad((m) => { m.exports[key] = value; }), { keyword: "pattern", path: at, label: JSON.stringify(value) });
    }
    for (const value of ["src/index.ts", "src/server.ts", "src/a/b.tsx", "src/x.css", "src/x.py", "lib/x.dart", "src/x.json", "src/x.mjs", "src/x.js", "src/.hidden/x.ts"]) {
      assertValidLabelled("module", bad((m) => { m.exports[key] = value; }), JSON.stringify(value));
    }
  }
  // The exact character set: letters, digits and _ . - with slashes between names, ending in one of the extensions.
  const name = chars(LOWER, UPPER, DIGITS, "_.-");
  assertCharacterSet("module", (c) => bad((m) => { m.exports["./server"] = `src/a${c}b.ts`; }), chars(name, "/"), "export middle");
  assertCharacterSet("module", (c) => bad((m) => { m.exports["./server"] = `${c}rc/x.ts`; }), name, "export start");
  assertCharacterSet("module", (c) => bad((m) => { m.exports["./server"] = `src/x.t${c}`; }), chars("s"), "export extension");
  assertCharacterSet("module", (c) => bad((m) => { m.exports["./server"] = `src/x${c}ts`; }), chars("."), "export dot before extension");
  assertRejected("module", bad((m) => { m.exports["./secret"] = "src/x.ts"; }), { keyword: "propertyNames" });
  assertRejected("module", bad((m) => { m.exports["./server/../x"] = "src/x.ts"; }), { keyword: "propertyNames" });
});

test("[INV-foundry-schemas-23] a script value can only run a module bin file, never a shell command", () => {
  const hostile = [
    "rm -rf /", "node bin/db.mjs && rm -rf ~", "node bin/db.mjs; rm x", "node bin/db.mjs | sh", "node bin/db.mjs || id", "node bin/db.mjs $(id)",
    "node bin/db.mjs `id`", "node bin/db.mjs ${HOME}", "node bin/db.mjs $HOME", "node bin/db.mjs > /etc/x", "node bin/db.mjs < x", "node bin/db.mjs 'x'",
    "node bin/db.mjs \"x\"", "node bin/db.mjs *", "node bin/db.mjs ~", "node bin/db.mjs &", "node bin/db.mjs\nrm -rf /", "node bin/db.mjs migrate\nid",
    `node bin/db.mjs${LS}x`, "node bin/db.mjs\u0000", "node bin/db.mjs\t", "node bin/db.mjs\\", "node bin/../../evil.mjs", "node bin/db.mjs ../x",
    "node bin/db.mjs migrate ../../x", "node bin//db.mjs", "node bin/./db.mjs", "node /etc/evil.mjs", "node ./bin/db.mjs", "node bin/db.js", "FOO=1 node bin/db.mjs",
    "npx evil", "node -e 1", "node --eval=x bin/db.mjs", "node  bin/db.mjs", "node bin/db.mjs --eval=process.exit()", "node bin/", "node bin/.mjs\n",
    "node bin/db y.mjs", "node bin/a b/c.mjs", "node bin/db.mjs migrate; rm x",
    // A shell-significant character inside the arguments, at the start, in the middle and after a space.
    ...[";", "&", "|", "$", "(", ")", "`", "'", "\"", "*", "~", "<", ">", "\\", "{", "}", "!", "?", "[", "]", "#", "\n", "\r", "\t", "\u0000", LS, PS].flatMap((c) => [
      `node bin/db.mjs a${c}b`, `node bin/db.mjs ${c}`, `node bin/db.mjs a ${c}b`, `node bin/db.mjs --x=${c}`, `node bin/db${c}x.mjs`,
    ]),
  ];
  for (const value of hostile) {
    assertRejected("module", bad((m) => { m.scripts = { db: value }; }), { keyword: "pattern", path: "/scripts/db", label: JSON.stringify(value) });
  }
  for (const value of ["node bin/db.mjs", "node bin/db.mjs migrate", "node bin/db.mjs migrate --dry-run", "node bin/db/seed.mjs --env=dev,test --at=a:b@c", "node bin/a_b-c.mjs 1 2"]) {
    assertValidLabelled("module", bad((m) => { m.scripts = { db: value }; }), JSON.stringify(value));
  }
  // The exact character set: after "node bin/" file-name characters, then optionally one space and plain argument characters.
  const file = chars(LOWER, UPPER, DIGITS, "_.-");
  const arg = chars(LOWER, UPPER, DIGITS, "_./=:@, -");
  assertCharacterSet("module", (c) => bad((m) => { m.scripts = { db: `node bin/d${c}b.mjs` }; }), chars(file, "/"), "script file name");
  assertCharacterSet("module", (c) => bad((m) => { m.scripts = { db: `node bin/db.mjs a${c}b` }; }), arg, "script argument middle");
  assertCharacterSet("module", (c) => bad((m) => { m.scripts = { db: `node bin/db.mjs ${c}` }; }), arg, "script argument start");
  assertCharacterSet("module", (c) => bad((m) => { m.scripts = { db: `node bin/db.mjs${c}x` }; }), chars(" "), "after the file name");
  assertCharacterSet("module", (c) => bad((m) => { m.scripts = { db: `node${c}bin/db.mjs` }; }), chars(" "), "after node");
  for (const name of ["Db", "db;rm", "db x", "db\nx", "1db", "db$"]) {
    assertRejected("module", bad((m) => { m.scripts = { [name]: "node bin/db.mjs" }; }), { keyword: "propertyNames", label: JSON.stringify(name) });
  }
});

// Every field of a manifest that names a file, plus the template and registry fields that do.
const manifestPathFields = {
  "routes[].file": [(m, v) => { m.routes = [{ path: "/api/x", file: v, methods: ["GET"] }]; }, "/routes/0/file"],
  "middleware[].file": [(m, v) => { m.middleware = [{ slot: 10, file: v, export: "x" }]; }, "/middleware/0/file"],
  "ports[].file": [(m, v) => { m.ports[0].file = v; }, "/ports/0/file"],
  "ports[].contract_test": [(m, v) => { m.ports[0].contract_test = v; }, "/ports/0/contract_test"],
  "db.schema": [(m, v) => { m.db.schema = v; }, "/db/schema"],
  "db.migrations": [(m, v) => { m.db.migrations = v; }, "/db/migrations"],
  "verify.smoke": [(m, v) => { m.verify.smoke = v; }, "/verify/smoke"],
  "files.scaffold[]": [(m, v) => { m.files.scaffold = [v]; }, "/files/scaffold/0"],
  "files.exclude[]": [(m, v) => { m.files.exclude = ["PROVENANCE.md", v]; }, "/files/exclude/1"],
  "lessons[].probe.file": [(m, v) => { m.lessons[0].probe.file = v; }, "/lessons/0/probe/file"],
  "lessons[].test file part": [(m, v) => { m.lessons[0].test = `${v}::[INV-auth-sessions-1] stores only the token hash`; }, "/lessons/0/test"],
};

test("[INV-foundry-schemas-24] every other file path in a manifest, template or registry is a safe relative path", () => {
  for (const [field, [put, at]] of Object.entries(manifestPathFields)) {
    for (const value of allHostilePaths) {
      assertRejected("module", bad((m) => put(m, value)), { keyword: "pattern", path: at, label: `${field} ${JSON.stringify(value)}` });
    }
    for (const value of safePaths) assertValidLabelled("module", bad((m) => put(m, value)), `${field} ${JSON.stringify(value)}`);
  }
  const template = fixture("template", "saas-dashboard.json");
  const registry = fixture("registry", "small.registry.json");
  for (const value of allHostilePaths) {
    assertRejected("template", mutate(template, (t) => { t.scaffold = ["src/app/**", value]; }), { keyword: "pattern", path: "/scaffold/1", label: `template scaffold ${JSON.stringify(value)}` });
    assertRejected("registry", mutate(registry, (r) => { r.themes["fixture-plain"].path = value; }), { keyword: "pattern", path: "/themes/fixture-plain/path", label: `registry theme path ${JSON.stringify(value)}` });
  }
  for (const value of safePaths) {
    assertValidLabelled("template", mutate(template, (t) => { t.scaffold = [value]; }), `template scaffold ${JSON.stringify(value)}`);
    assertValidLabelled("registry", mutate(registry, (r) => { r.themes["fixture-plain"].path = value; }), `registry theme path ${JSON.stringify(value)}`);
  }
  // The exact character set of a path: anything but a backslash, a control character or a line terminator.
  const put = manifestPathFields["db.migrations"][0];
  assertCharacterSet("module", (c) => bad((m) => put(m, `ab${c}b`)), charsWhere((c) => !isForbiddenPathChar(c)), "path middle");
  assertCharacterSet("module", (c) => bad((m) => put(m, `${c}a`)), charsWhere((c) => !isForbiddenPathChar(c) && c !== "/"), "path start");
  // A dot-dot in a lesson title is text, not a path.
  assertValid("module", bad((m) => { m.lessons[0].test = "test/a.test.ts::[INV-auth-sessions-1] keeps .. out of names"; }));
});

test("[INV-foundry-schemas-25] a route path cannot traverse out of the app", () => {
  const hostile = [
    "", "api/x", "/../x", "/api/..", "/api/../x", "/a//b", "/a/", "/./x", "/a/.", "/a/...", "/a/.../b", "//x", "/a b", "/a\\b", "/a\nb", "/a;b", "/a?x=1",
    "/a/%2e%2e/b", "/a\u0000", `/a${LS}b`, "/a\r", "/a'b", "/a\"b", "/a{b}", "/a<b>", "C:/x",
  ];
  const put = (v) => bad((m) => { m.routes = [{ path: v, file: "routes/x.ts", methods: ["GET"] }]; });
  for (const value of hostile) assertRejected("module", put(value), { keyword: "pattern", path: "/routes/0/path", label: JSON.stringify(value) });
  for (const value of ["/", "/api/auth/login", "/api/files/[...key]", "/api/items/[id]", "/api/[[...slug]]", "/.well-known/security.txt", "/api/files/*", "/api/webhooks/:provider", "/api/v1.0/x", "/(group)/x"]) {
    assertValidLabelled("module", put(value), JSON.stringify(value));
  }
  // The exact character set: file-name characters and * : @ ( ) [ ], with a slash only between names.
  const name = chars(LOWER, UPPER, DIGITS, "_.:*@()[]-");
  assertCharacterSet("module", (c) => put(`/a${c}b`), chars(name, "/"), "route middle");
  assertCharacterSet("module", (c) => put(`/${c}a`), name, "route start");
  assertCharacterSet("module", (c) => put(`/a${c}`), name, "route end");
  assertCharacterSet("module", (c) => put(`${c}a`), chars("/"), "route first character");
  // Property: a path the schema accepts, appended to the app route directory, stays inside it and is already normal.
  const check = compile({ $defs: loadSchema("module").$defs, $ref: "#/$defs/routePath" });
  const alphabet = [".", "/", "a", "[", "]", ":", "\n", "\\", " "];
  let level = [""];
  let accepted = 0;
  const problems = [];
  for (let n = 1; n <= 5; n++) {
    level = level.flatMap((s) => alphabet.map((c) => s + c));
    for (const s of level) {
      if (!check(s).valid) continue;
      accepted++;
      const joined = `/app${s}`;
      if (s !== "/" && (!s.startsWith("/") || nodePathPosix.normalize(joined) !== joined || /(^|\/)\.\.?(\/|$)/.test(s) || /[\\\n]/.test(s))) problems.push(s);
    }
  }
  assert.ok(accepted > 100, `the property check saw only ${accepted} accepted strings`);
  assert.deepEqual(problems, []);
});

test("[INV-foundry-schemas-12] an unknown manifest key is rejected", () => {
  assertRejected("module", bad((m) => { m.sources = ["x"]; }), { keyword: "additionalProperties", path: "", message: "sources" });
  assertRejected("module", bad((m) => { m.env[0].default = "x"; }), { keyword: "additionalProperties", path: "/env/0" });
  assertRejected("module", bad((m) => { m.discover.extra = 1; }), { keyword: "additionalProperties", path: "/discover" });
  // Every closed object of the schema (the root, env entries, db, routes, middleware, ports, size_budget, both lesson
  // shapes, the probe, verify, files, discover) rejects a misspelt optional key, wherever a manifest reaches it.
  const schema = loadSchema("module");
  // The list is written out here, so deleting "additionalProperties": false from one of them cannot also shrink the expectation.
  const closed = [
    "#", "#/$defs/probe", "#/properties/db", "#/properties/discover", "#/properties/env/items", "#/properties/files",
    "#/properties/lessons/items/oneOf/0", "#/properties/lessons/items/oneOf/1", "#/properties/middleware/items",
    "#/properties/ports/items", "#/properties/routes/items", "#/properties/size_budget", "#/properties/verify",
  ];
  assert.deepEqual(inventory(schema).filter((i) => i.endsWith("::additionalProperties")).map((i) => i.split("::")[0]).sort(), [...closed].sort(), "the closed objects of the schema");
  const attacked = new Set();
  for (const doc of documents.module) {
    for (const entry of reached(schema, doc)) {
      if (entry.node.additionalProperties !== false) continue;
      const neg = negations(entry, schema).find((n) => n.keyword === "additionalProperties");
      const mutated = replaceAt(doc, entry.keys, neg.replaceWith);
      const { valid, hit } = rejectedFor(entry, neg, mutated, schema, (d) => validateDocument("module", d));
      assert.ok(hit && valid === false, `a misspelt key at ${entry.ptr} (${entry.path || "/"}) was accepted`);
      attacked.add(entry.ptr);
    }
  }
  assert.deepEqual([...attacked].sort(), [...closed].sort(), "every closed object of the schema is reached by a fixture");
});

test("a literal version in a dependency map is rejected", () => {
  assertRejected("module", bad((m) => { m.npm["drizzle-orm"] = "0.44.0"; }), { keyword: "const", path: "/npm/drizzle-orm" });
  assertRejected("module", bad((m) => { m.pip = { fastapi: "^0.115" }; }), { keyword: "const", path: "/pip/fastapi" });
});

test("a test title that does not cite an invariant id is rejected", () => {
  assertRejected("module", bad((m) => { m.lessons[0].test = "test/session.test.ts::stores only the token hash"; }), { keyword: "pattern", path: "/lessons/0/test" });
  assertRejected("module", bad((m) => { m.lessons[0].test = "[INV-auth-sessions-1] no file part"; }), { keyword: "pattern" });
});

test("required fields, enums and sizes are enforced", () => {
  for (const key of ["id", "title", "summary", "version", "api", "layer", "kind", "track", "tier", "cut", "install", "status", "requires", "exports", "size_budget", "lessons", "discover"]) {
    assertRejected("module", bad((m) => { delete m[key]; }), { keyword: "required", path: "", message: key });
  }
  assertRejected("module", bad((m) => { m.summary = "x".repeat(141); }), { keyword: "maxLength", path: "/summary" });
  assertRejected("module", bad((m) => { m.version = "1.0"; }), { keyword: "pattern", path: "/version" });
  assertRejected("module", bad((m) => { m.layer = "app"; }), { keyword: "enum", path: "/layer" });
  assertRejected("module", bad((m) => { m.size_budget.src_lines = 3000; }), { keyword: "enum" });
  assertRejected("module", bad((m) => { m.requires = ["core-errors"]; }), { keyword: "pattern", path: "/requires/0" });
  assertRejected("module", bad((m) => { m.requires = ["core-errors@1", "core-errors@1"]; }), { keyword: "uniqueItems", path: "/requires" });
  assertRejected("module", bad((m) => { m.id = "Auth_Sessions"; }), { keyword: "pattern", path: "/id" });
  assertRejected("module", bad((m) => { m.env[0].name = "session_secret"; }), { keyword: "pattern", path: "/env/0/name" });
  assertRejected("module", bad((m) => { m.db.prefix = "auth"; }), { keyword: "pattern", path: "/db/prefix" });
  assertRejected("module", bad((m) => { m.middleware = [{ slot: 15, file: "src/m.ts", export: "x" }]; }), { keyword: "enum", path: "/middleware/0/slot" });
  assertRejected("module", bad((m) => { m.ports[0].adapters = []; }), { keyword: "minItems", path: "/ports/0/adapters" });
  assertRejected("module", bad((m) => { m.verify.needs = ["docker"]; }), { keyword: "enum", path: "/verify/needs/0" });
  assertRejected("module", bad((m) => { m.contributes = { routes: [] }; }), { keyword: "propertyNames", path: "/contributes" });
});

test("design lessons carry a mapped place and cannot be security severity", () => {
  assertRejected("module", bad((m) => { m.lessons[3].severity = "security"; }), { keyword: "enum" });
  assertRejected("module", bad((m) => { delete m.lessons[3].mapped_to; }), { keyword: "required", message: "mapped_to" });
});
