import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { FOUNDRY_ROOT, SCHEMA_DIR, assertRejected, assertValid, readJson } from "./helpers.mjs";
import { classifyExternal, externalPackages, loadExternalsMap, loadPins, pinsProblems, validateDocument } from "../src/index.mjs";

const pins = loadPins();
const map = loadExternalsMap();
const externals = readJson(join(FOUNDRY_ROOT, "docs", "synthesis", "EXTERNALS.json"));
const keys = Object.keys(externals);
const todoText = readFileSync(join(SCHEMA_DIR, "PINS-TODO.md"), "utf8");
const rawPins = readFileSync(join(FOUNDRY_ROOT, "pins.json"), "utf8");
const named = externalPackages(keys, map);
const mentionedInTodo = (name) => todoText.includes(`\`${name}\``);

test("pins.json validates against its schema and is sorted", () => {
  assertValid("pins", pins);
  assert.deepEqual(pinsProblems(pins), []);
  assert.deepEqual(Object.keys(pins), ["npm", "pip", "pub"]);
});

test("pins.json is written one key per line with sorted keys, so a diff touches one line per bump", () => {
  assert.equal(rawPins, JSON.stringify(pins, null, 2) + "\n");
  const lines = rawPins.split("\n");
  assert.ok(lines.length >= Object.values(pins).reduce((n, m) => n + Object.keys(m).length, 0));
  for (const eco of Object.keys(pins)) {
    const names = Object.keys(pins[eco]);
    assert.deepEqual(names, [...names].sort(), `${eco} keys sorted`);
  }
});

test("[INV-foundry-schemas-7] a range, tag, operator or empty value is not a valid pin", () => {
  const base = JSON.parse(rawPins);
  const bad = ["^1.2.3", "~1.2.3", ">=1.2.3", "1.x", "1.2", "latest", "next", "*", "", " 1.2.3", "1.2.3 ", "1.2.3 - 2.0.0", "v1.2.3", "1.2.3||2.0.0", "workspace:*", "file:../x", "npm:other@1.0.0", "https://example.test/x.tgz"];
  for (const value of bad) {
    for (const eco of ["npm", "pub"]) {
      const doc = structuredClone(base); doc[eco]["zzz_pin"] = value;
      assertRejected("pins", doc, { keyword: "pattern", path: `/${eco}/zzz_pin` });
    }
  }
  for (const value of ["^1.2.3", "~=1.2", ">=1.2", "==1.2.3", "1.*", "latest", "", "1.2.3,<2", "1.2.3; python_version<'4'"]) {
    const doc = structuredClone(base); doc.pip["zzz-pin"] = value;
    assertRejected("pins", doc, { keyword: "pattern", path: "/pip/zzz-pin" });
  }
  const unsorted = structuredClone(base); unsorted.npm = { zzz: "1.0.0", aaa: "1.0.0" };
  assert.equal(validateDocument("pins", unsorted).valid, false);
  const doc = structuredClone(base); doc.npm["zzz_pin"] = "1.0.0-rc.1";
  assertValid("pins", doc);
  for (const [eco, versions] of Object.entries(pins)) for (const [name, v] of Object.entries(versions)) assert.ok(!/[\^~<>=*|\s]/.test(v), `${eco} ${name}`);
});

test("pip names are normalised and npm names carry no version suffix", () => {
  for (const name of Object.keys(pins.pip)) assert.match(name, /^[a-z0-9][a-z0-9-]*$/);
  for (const name of Object.keys(pins.npm)) assert.ok(!/@[0-9^~]/.test(name.slice(1)), name);
});

test("every EXTERNALS key is classified: an environment name by rule, anything else in externals-map.json", () => {
  assert.equal(keys.length, 377);
  const unclassified = keys.filter((k) => classifyExternal(k, map) === null);
  assert.deepEqual(unclassified, []);
  const stale = Object.keys(map.entries).filter((k) => !keys.includes(k) || classifyExternal(k, { entries: {} })?.kind === "env");
  assert.deepEqual(stale, [], "entries that are not EXTERNALS keys, or that duplicate the env rule");
  for (const p of map.patterns) assert.ok(keys.some((k) => new RegExp(p.pattern, "u").test(k)), `pattern ${p.pattern} matches no EXTERNALS key`);
  for (const [k, e] of [...Object.entries(map.entries), ...map.patterns.map((p) => [p.pattern, p])]) {
    assert.ok(["pkg", "tool", "none", "todo"].includes(e.kind), k);
    if (e.kind === "pkg") assert.ok(["npm", "pip", "pub"].some((eco) => e[eco]?.length > 0), `${k} names no package`);
    if (e.kind === "todo") assert.ok(e.why.length > 10, k);
  }
  assert.ok(keys.filter((k) => classifyExternal(k, map).kind === "env").length >= 100);
});

test("[INV-foundry-schemas-16] every npm and pip package named in EXTERNALS has an exact pin or an entry in PINS-TODO.md", () => {
  assert.ok(named.npm.length >= 100 && named.pip.length >= 25, `npm ${named.npm.length} pip ${named.pip.length}`);
  for (const eco of ["npm", "pip"]) {
    for (const name of named[eco]) {
      if (Object.hasOwn(pins[eco], name)) continue;
      assert.ok(mentionedInTodo(name), `${eco} package ${name} is neither pinned nor listed in PINS-TODO.md`);
    }
  }
  for (const name of named.pub) assert.ok(Object.hasOwn(pins.pub, name) || mentionedInTodo(name), `pub package ${name}`);
});

test("a package listed as not pinned is really absent, and the unresolved list is short and explained", () => {
  const section = todoText.split("## Not pinned")[1].split("\n## ")[0];
  const listed = [...section.matchAll(/^\| (npm|pip|pub|any) \| `([^`]+)` \| (.+) \|$/gm)];
  assert.ok(listed.length >= 1 && listed.length <= 10, `listed ${listed.length}`);
  for (const [, eco, name, why] of listed) {
    if (eco !== "any") assert.ok(!Object.hasOwn(pins[eco], name), `${name} is both pinned and listed as not pinned`);
    assert.ok(why.length > 20, `${name} needs a reason`);
  }
});

test("known stack constraints hold in the pins", () => {
  const p = pins.npm;
  assert.match(p.next, /^15\.5\./);
  assert.match(p.react, /^19\./);
  assert.equal(p["react-dom"], p.react);
  assert.match(p.tailwindcss, /^4\./);
  assert.equal(p["@tailwindcss/postcss"], p.tailwindcss);
  assert.match(p.zod, /^4\./);
  assert.equal(p["@vitest/coverage-v8"], p.vitest);
  assert.equal(p["@prisma/client"], p.prisma);
  assert.equal(p["pdf-lib"], "1.17.1");
  assert.equal(pins.pip.gspread, "6.1.2");
  assert.equal(pins.pip.playwright, "1.50.0");
  assert.match(pins.pip["python-telegram-bot"], /^21\./);
  assert.equal(pins.pip["psycopg-binary"], pins.pip.psycopg);
  assert.match(pins.pip.sqlalchemy, /^2\./);
});
