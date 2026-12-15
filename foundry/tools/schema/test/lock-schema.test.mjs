import test from "node:test";
import assert from "node:assert/strict";
import { compile, loadSchema } from "../src/index.mjs";
import { DIGITS, LOWER, UPPER, allHostilePaths, assertCharacterSet, assertRejected, assertValid, assertValidLabelled, chars, charsWhere, escapingAccepted, fixture, isForbiddenPathChar, mutate, safePaths, sha } from "./helpers.mjs";

const good = fixture("lock", "saas-dashboard.lock.json");
const bad = (fn) => mutate(good, fn);

test("a lock file from the spec example validates", () => assertValid("lock", good));

test("required keys and closed shape", () => {
  for (const key of ["foundry", "template", "dest", "themes", "pins_hash", "modules", "template_files", "generated", "detached", "workspaces"]) {
    assertRejected("lock", bad((l) => { delete l[key]; }), { keyword: "required", path: "", message: key });
  }
  assertRejected("lock", bad((l) => { l.extra = 1; }), { keyword: "additionalProperties", path: "" });
  assertRejected("lock", bad((l) => { l.foundry.schema = 2; }), { keyword: "const", path: "/foundry/schema" });
  assertRejected("lock", bad((l) => { l.modules["auth-sessions"].install = "vendored"; }), { keyword: "enum", path: "/modules/auth-sessions/install" });
  assertRejected("lock", bad((l) => { l.template_files["src/app/layout.tsx"].zone = "other"; }), { keyword: "enum" });
  assertRejected("lock", bad((l) => { l.modules["auth-sessions"].api = 0; }), { keyword: "minimum", path: "/modules/auth-sessions/api" });
});

test("hashes must be sha256 with 64 lowercase hex digits", () => {
  for (const value of ["sha256:abc", "md5:" + "a".repeat(32), sha("A"), sha("g"), "a".repeat(64)]) {
    assertRejected("lock", bad((l) => { l.pins_hash = value; }), { keyword: "pattern", path: "/pins_hash" });
  }
  assertRejected("lock", bad((l) => { l.modules["auth-sessions"].files["src/index.ts"] = "sha256:1"; }), { keyword: "pattern" });
  assertValid("lock", bad((l) => { l.pins_hash = sha("0"); }));
});

// Every place a file path is a key of the lock: module files, template files, generated files, workspace module files.
const keyPlaces = {
  "module files": (l, k) => { l.modules["auth-sessions"].files[k] = sha("a"); },
  template_files: (l, k) => { l.template_files[k] = { sha256: sha("a"), zone: "scaffold" }; },
  generated: (l, k) => { l.generated[k] = sha("a"); },
  "workspace module files": (l, k) => {
    l.workspaces.api = { dest: "apps/api", modules: { "auth-sessions": structuredClone(l.modules["auth-sessions"]) } };
    l.workspaces.api.modules["auth-sessions"].files[k] = sha("a");
  },
};

test("[INV-foundry-schemas-9] lock file paths cannot traverse out of the app", () => {
  for (const [place, put] of Object.entries(keyPlaces)) {
    for (const key of allHostilePaths) {
      assertRejected("lock", bad((l) => put(l, key)), { keyword: "propertyNames", label: `${place} key ${JSON.stringify(key)}` });
    }
    for (const key of safePaths) assertValidLabelled("lock", bad((l) => put(l, key)), `${place} key ${JSON.stringify(key)}`);
  }
  // The exact character set of a key: anything but a backslash, a control character or a line terminator; a slash only between names.
  const anywhere = charsWhere((c) => !isForbiddenPathChar(c));
  const put = keyPlaces.generated;
  assertCharacterSet("lock", (c) => bad((l) => put(l, `ab${c}b`)), anywhere, "key middle");
  // A single letter before a colon is a drive prefix, so "a:b" is rejected while "ab:b" is a file name.
  assertCharacterSet("lock", (c) => bad((l) => put(l, `${c}a`)), charsWhere((c) => !isForbiddenPathChar(c) && c !== "/"), "key start");
  assertCharacterSet("lock", (c) => bad((l) => put(l, `ab${c}`)), charsWhere((c) => !isForbiddenPathChar(c) && c !== "/"), "key end");
  // Property: whatever the pattern accepts over a risky alphabet is already canonical and cannot climb out.
  const relPath = compile({ $defs: loadSchema("lock").$defs, $ref: "#/$defs/relPath" });
  const { accepted, problems } = escapingAccepted((s) => relPath(s).valid, 5);
  assert.ok(accepted > 1000, `the property check saw only ${accepted} accepted strings`);
  assert.deepEqual(problems, []);
});

test("[INV-foundry-schemas-29] a lock directory (app or workspace) cannot traverse out of the app", () => {
  const places = {
    dest: [(l, v) => { l.dest = v; }, { keyword: "pattern", path: "/dest" }],
    "workspace key": [(l, v) => { l.workspaces[v] = { dest: "x", modules: {} }; }, { keyword: "propertyNames" }],
    "workspace dest": [(l, v) => { l.workspaces.api = { dest: v, modules: {} }; }, { keyword: "pattern", path: "/workspaces/api/dest" }],
  };
  // "." is a valid directory (the app root); everything else a file key may not be is not a directory either.
  const hostile = [...allHostilePaths.filter((p) => p !== "."), "a b", "café", "src/[id]", "a:b", "..."];
  for (const [place, [put, expected]] of Object.entries(places)) {
    for (const value of hostile) assertRejected("lock", bad((l) => put(l, value)), { ...expected, label: `${place} ${JSON.stringify(value)}` });
    for (const value of [".", "apps/api", "apps/api/src/foundry", "src/foundry", "a-b/c_d.e", ".hidden/x"]) {
      assertValidLabelled("lock", bad((l) => put(l, value)), `${place} ${JSON.stringify(value)}`);
    }
  }
  // The exact character set of a directory: letters, digits and _ . - , and a slash only between names.
  const name = chars(LOWER, UPPER, DIGITS, "_.-");
  for (const [place, [put]] of Object.entries(places)) {
    assertCharacterSet("lock", (c) => bad((l) => put(l, `a${c}b`)), chars(name, "/"), `${place} middle`);
    assertCharacterSet("lock", (c) => bad((l) => put(l, `${c}a`)), name, `${place} start`);
    assertCharacterSet("lock", (c) => bad((l) => put(l, `a${c}`)), name, `${place} end`);
  }
  const destPath = compile({ $defs: loadSchema("lock").$defs, $ref: "#/$defs/destPath" });
  const { accepted, problems } = escapingAccepted((s) => destPath(s).valid, 5);
  assert.ok(accepted > 50, `the property check saw only ${accepted} accepted strings`);
  assert.deepEqual(problems, []);
});

test("the relPath pattern is one definition in every schema that has it", () => {
  const lock = loadSchema("lock").$defs.relPath.pattern;
  for (const kind of ["module", "template", "registry"]) assert.equal(loadSchema(kind).$defs.relPath.pattern, lock, `${kind} relPath differs from lock`);
});

test("detached and module ids use the id shape and are unique", () => {
  assertRejected("lock", bad((l) => { l.detached = ["Auth", "auth"]; }), { keyword: "pattern", path: "/detached/0" });
  assertRejected("lock", bad((l) => { l.detached = ["auth-sessions", "auth-sessions"]; }), { keyword: "uniqueItems", path: "/detached" });
  assertRejected("lock", bad((l) => { l.modules["Bad Id"] = l.modules["auth-sessions"]; }), { keyword: "propertyNames" });
});
