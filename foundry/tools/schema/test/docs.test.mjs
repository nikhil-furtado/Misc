import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { FOUNDRY_ROOT, SCHEMA_DIR, readJson } from "./helpers.mjs";
import { SCHEMA_KINDS, compile, loadSchema } from "../src/index.mjs";

const text = (p) => readFileSync(p, "utf8");
const walk = (dir) => readdirSync(dir).flatMap((n) => {
  const p = join(dir, n);
  return statSync(p).isDirectory() ? walk(p) : [p];
});
const files = walk(SCHEMA_DIR);
const rel = (p) => relative(SCHEMA_DIR, p).split("\\").join("/");

test("[INV-foundry-schemas-18] CLAUDE.md is exactly the 12 builder-protocol lines of FRAMEWORK-SPEC 11.3", () => {
  const spec = text(join(FOUNDRY_ROOT, "FRAMEWORK-SPEC.md")).split("\n");
  const start = spec.findIndex((l) => l.startsWith("### 11.3 Builder protocol"));
  const end = spec.findIndex((l, i) => i > start && l.startsWith("**Exemplar-first.**"));
  assert.ok(start > 0 && end > start, "section 11.3 found");
  const protocol = spec.slice(start, end).filter((l) => /^\d+\. /.test(l));
  assert.equal(protocol.length, 12);
  protocol.forEach((l, i) => assert.ok(l.startsWith(`${i + 1}. `), `line ${i + 1} is numbered in order`));
  assert.equal(text(join(FOUNDRY_ROOT, "CLAUDE.md")), protocol.join("\n") + "\n");
});

test("every schema file parses, names itself foundry/<file>, and compiles with the validator", () => {
  const found = readdirSync(SCHEMA_DIR).filter((f) => f.endsWith(".schema.json")).sort();
  assert.deepEqual(found, SCHEMA_KINDS.map((k) => `${k}.schema.json`).sort());
  for (const f of found) {
    const schema = readJson(join(SCHEMA_DIR, f));
    assert.equal(schema.$schema, "https://json-schema.org/draft/2020-12/schema", f);
    assert.equal(schema.$id, `foundry/${f}`, f);
    assert.equal(typeof schema.$comment, "string", `${f} explains itself in $comment`);
    assert.doesNotThrow(() => compile(schema), f);
  }
  for (const kind of SCHEMA_KINDS) assert.equal(loadSchema(kind).$id, `foundry/${kind}.schema.json`);
});

test("every data file is valid JSON ending in a newline with a version and a comment", () => {
  for (const f of ["capabilities.json", "aliases.json", "synonyms.json", "errors.json", "externals-map.json", "lessons.json"]) {
    const raw = text(join(SCHEMA_DIR, f));
    assert.ok(raw.endsWith("}\n"), `${f} ends with a newline`);
    const data = JSON.parse(raw);
    assert.equal(typeof data.$comment, "string", f);
    if (f !== "lessons.json") assert.equal(data.version, 1, f);
  }
});

test("size budget: source under 2500 lines, no file of the unit over 400 lines", () => {
  const src = files.filter((p) => rel(p).startsWith("src/") && p.endsWith(".mjs"));
  const srcLines = src.reduce((n, p) => n + text(p).split("\n").length, 0);
  assert.ok(srcLines <= 2500, `src lines ${srcLines}`);
  for (const p of files.filter((f) => /\.(mjs|js|json|md)$/.test(f) && !rel(f).startsWith("test/fixtures/"))) {
    const n = text(p).split("\n").length;
    assert.ok(n <= 400, `${rel(p)} has ${n} lines`);
  }
});

test("README lists every top-level file and every top-level file it lists exists", () => {
  const readme = text(join(SCHEMA_DIR, "README.md"));
  const top = readdirSync(SCHEMA_DIR).filter((f) => statSync(join(SCHEMA_DIR, f)).isFile());
  for (const f of top) assert.ok(readme.includes(`\`${f}\``), `README does not mention ${f}`);
  const listed = [...readme.matchAll(/^\| `([^`/]+)` \|/gm)].map((m) => m[1]);
  assert.ok(listed.length >= 15);
  for (const f of listed) assert.ok(top.includes(f), `README lists ${f} which does not exist`);
  for (const heading of ["## Files", "## Using it from Node", "## The validator", "## Schema change protocol", "## Pins", "## Lessons and probes", "## Tests"]) {
    assert.ok(readme.includes(`\n${heading}\n`), heading);
  }
  assert.match(readme, /additive only/);
});

test("no module.json lives under tools/schema, and fixtures stay inside test/fixtures", () => {
  assert.deepEqual(files.filter((p) => p.endsWith("/module.json")), []);
  for (const p of files.filter((f) => f.endsWith(".json") && rel(f).includes("fixtures"))) assert.ok(rel(p).startsWith("test/fixtures/"), rel(p));
});

test("shipped files carry no absolute local path, repository name or secret-shaped string", () => {
  const targets = [...files.filter((p) => /\.(mjs|js|json|md)$/.test(p)), join(FOUNDRY_ROOT, "pins.json"), join(FOUNDRY_ROOT, "CLAUDE.md")];
  const bad = [
    ["absolute home path", new RegExp(["/(home|root|Users)", "/[A-Za-z]"].join(""))],
    ["scratch path", new RegExp(["/tmp", "/"].join(""))],
    ["private key block", new RegExp(["-----BEGIN ", "[A-Z ]*PRIVATE KEY"].join(""))],
    ["provider key", new RegExp(["\\b(sk|rk)-[A-Za-z0-9]", "{20,}"].join(""))],
    ["cloud key id", new RegExp(["\\bAK", "IA[0-9A-Z]{16}\\b"].join(""))],
    ["token", new RegExp(["\\bgh[pousr]_[A-Za-z0-9]", "{30,}"].join(""))],
  ];
  const hits = [];
  for (const p of targets) {
    const body = text(p);
    for (const [name, re] of bad) if (re.test(body)) hits.push(`${name} in ${relative(FOUNDRY_ROOT, p)}`);
  }
  assert.deepEqual(hits, []);
});
