// The public entry (src/index.mjs) and AGENT.md agree: what other units import is what a reader of AGENT.md can learn.
// C03 wants every export named under Wire with a one-line signature, C19 caps a source entry at 40 exports.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { CLI_DIR } from "./helpers.mjs";
import * as entry from "../src/index.mjs";

const MAX_EXPORTS = 40;
const text = readFileSync(join(CLI_DIR, "AGENT.md"), "utf8");
const lines = text.split("\n");
const names = Object.keys(entry);

/** Lines of one `## <heading>` section, up to the next `## `. */
function section(heading) {
  const start = lines.indexOf(`## ${heading}`);
  assert.ok(start >= 0, `AGENT.md has "## ${heading}"`);
  const end = lines.findIndex((l, i) => i > start && l.startsWith("## "));
  return lines.slice(start + 1, end < 0 ? lines.length : end);
}

/** The signature lines of Wire: every non-blank line inside a code fence that is not a `foundry ...` shell example. */
function signatures() {
  const found = [];
  let inFence = false;
  for (const line of section("Wire")) {
    if (line.startsWith("```")) { inFence = !inFence; continue; }
    if (inFence && line.trim() !== "" && !line.startsWith("foundry ")) found.push(line);
  }
  return found;
}

const nameOf = (line) => /^(?:class\s+)?([A-Za-z_$][\w$]*)/.exec(line)?.[1];

test("[INV-foundry-cli-core-25] every export of src/index.mjs has a one-line signature under Wire in AGENT.md, and the entry stays within 40 exports", () => {
  assert.ok(names.length > 0 && names.length <= MAX_EXPORTS, `src/index.mjs exports ${names.length} names (cap ${MAX_EXPORTS})`);
  const sigs = signatures();
  const documented = new Map(sigs.map((line) => [nameOf(line), line]));
  assert.equal(documented.size, sigs.length, "a name is documented once");
  const missing = names.filter((name) => !documented.has(name));
  assert.deepEqual(missing, [], `exports with no signature line under Wire: ${missing.join(", ")}`);
  const stale = [...documented.keys()].filter((name) => !names.includes(name));
  assert.deepEqual(stale, [], `Wire documents names the entry does not export: ${stale.join(", ")}`);
  for (const name of names) {
    const line = documented.get(name);
    assert.ok(line.length > name.length + 12, `${name}: the line says what it takes or does`);
    if (/^\w+\(/.test(line)) assert.equal(typeof entry[name], "function", `${name} is written as a call and is a function`);
    if (/^class\s/.test(line)) assert.match(String(entry[name]), /^class\s/, `${name} is written as a class and is one`);
  }
  assert.match(text, new RegExp(`\\b${names.length} exports\\b`), "the export count AGENT.md states is the real one");
});

test("the signature lines are plain one-liners: no wrapped signature and no line over 160 characters", () => {
  for (const line of signatures()) {
    assert.ok(nameOf(line) !== undefined, `a signature line starts with an export name: ${line.slice(0, 40)}`);
    assert.ok(line.length <= 160, `${nameOf(line)}: ${line.length} characters`);
  }
});

test("AGENT.md keeps the fixed headings in order and stays within 90 lines (C03)", () => {
  assert.deepEqual(lines.filter((l) => l.startsWith("## ")), ["## Use when", "## Not for", "## Install", "## Wire", "## Gotchas", "## Verify"]);
  assert.ok(lines.length <= 90, `AGENT.md is ${lines.length} lines`);
});

test("every name an app-side unit is told to deep-import exists in its own src file", () => {
  const sentence = /Rarer helpers \(([^)]+)\)/.exec(text)?.[1] ?? "";
  const deep = [...sentence.matchAll(/`(\w+)`/g)].map((m) => m[1]);
  assert.ok(deep.length >= 5, "AGENT.md names the rarer helpers");
  const sources = ["args", "output", "errors", "home", "registry", "resolve", "units", "plan", "fsx", "commands"].map((f) => readFileSync(join(CLI_DIR, "src", `${f}.mjs`), "utf8")).join("\n");
  for (const name of deep) {
    assert.ok(!names.includes(name), `${name} is deep-imported, so it is not also in the entry`);
    assert.match(sources, new RegExp(`export (?:const|function|class) ${name}\\b`), `${name} is exported by a src file`);
  }
});
