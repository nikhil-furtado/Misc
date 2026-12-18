// The unit's documents: AGENT.md shape (guards run first), the PROVENANCE.md Ported tests table, the changelog,
// and the one allow entry of the unit's own guard config.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { UNIT, readJson } from "./helpers.mjs";

const read = (name) => readFileSync(join(UNIT, name), "utf8");
const testSources = () => readdirSync(join(UNIT, "test")).filter((n) => n.endsWith(".test.mjs")).map((n) => readFileSync(join(UNIT, "test", n), "utf8")).join("\n");

test("AGENT.md is at most 90 lines with the headings Use when, Not for, Install, Wire, Gotchas, Verify in order", () => {
  const text = read("AGENT.md");
  assert.ok(text.split("\n").length - 1 <= 90, "at most 90 lines");
  const headings = text.split("\n").filter((l) => l.startsWith("## ")).map((l) => l.slice(3));
  assert.deepEqual(headings, ["Use when", "Not for", "Install", "Wire", "Gotchas", "Verify"]);
});

test("run guards first: the Verify section runs the guard before the tests, and a gotcha says so", () => {
  const text = read("AGENT.md");
  const verify = text.slice(text.indexOf("## Verify"));
  const guard = verify.indexOf("guard.mjs");
  const tests = verify.indexOf("node --test");
  assert.ok(guard >= 0 && tests > guard, "the guard command comes before the test command");
  assert.match(text.slice(text.indexOf("## Gotchas"), text.indexOf("## Verify")), /Run guards first, they are cheap/);
  assert.match(text.slice(text.indexOf("## Gotchas"), text.indexOf("## Verify")), /A scanner must prove it finds what it guards/);
});

test("PROVENANCE.md has Sources, Absorbed candidates, Ported tests and Deviations, and every ported title exists", () => {
  const text = read("PROVENANCE.md");
  const headings = text.split("\n").filter((l) => l.startsWith("## ")).map((l) => l.slice(3));
  assert.deepEqual(headings, ["Sources", "Absorbed candidates", "Ported tests", "Deviations"]);
  assert.match(text, /ci-guard-scanners/);
  const rows = text.split("\n").filter((l) => l.startsWith("| FR-"));
  assert.equal(rows.length, 11, "one row per source test");
  const sources = testSources();
  for (const row of rows) {
    const [, , status, title] = row.split("|").map((c) => c.trim());
    assert.ok(["ported", "changed", "not portable"].includes(status), row);
    const name = title.replace(/\s*\(.*$/, "").replace(/\.\s.*$/, "");
    assert.ok(sources.includes(name), `ported title exists: ${name}`);
  }
});

test("the changelog opens with 0.1.0 and the unit's guard config allows only the provenance file", () => {
  assert.match(read("CHANGELOG.md"), /^# Changelog\n\n## 0\.1\.0\n/);
  const config = readJson(join(UNIT, "guard.config.json"));
  assert.deepEqual(config.allow.map((a) => [a.rule, a.path]), [["brand.*", "PROVENANCE.md"]]);
  assert.deepEqual([config.rules, config.packs], [[], []]);
});

test("every export of index.mjs is named in the AGENT.md Wire section, and the surface stays small", async () => {
  const surface = Object.keys(await import("../index.mjs"));
  const text = read("AGENT.md");
  const wire = text.slice(text.indexOf("## Wire"), text.indexOf("## Gotchas"));
  for (const name of surface) assert.match(wire, new RegExp(`\\b${name}\\b`), `${name} is documented under Wire`);
  assert.ok(surface.length <= 40, "at most 40 exports");
});
