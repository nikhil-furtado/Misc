// Shape of the unit itself: zero dependencies, every import declared by node or by a relative path, size budget.
import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { CLI_DIR, FOUNDRY } from "./helpers.mjs";

const SRC = join(CLI_DIR, "src");
const sources = [
  ...readdirSync(SRC).filter((f) => f.endsWith(".mjs")).map((f) => join(SRC, f)),
  join(CLI_DIR, "templates", "tool.mjs"),
  join(FOUNDRY, "bin", "foundry.mjs"),
];
const IMPORTS = [
  /^\s*(?:import|export)\b[^\n]*?\bfrom\s+(["'])([^"']+)\1/gm,
  /^\s*import\s+(["'])([^"']+)\1/gm,
  /\bimport\(\s*(["'])([^"']+)\1\s*\)/g,
  /\brequire\(\s*(["'])([^"']+)\1\s*\)/g,
];
/** Specifiers of real import statements: text inside a template string (a stamped test skeleton) is not an import. */
const specifiers = (text) => IMPORTS.flatMap((re) => [...text.matchAll(re)].map((m) => m[2]));

test("[INV-foundry-cli-core-3] every import is a node: built-in or a relative path inside the repository: nothing relies on hoisting", () => {
  assert.ok(sources.length >= 25);
  for (const file of sources) {
    for (const spec of specifiers(readFileSync(file, "utf8"))) {
      if (spec.startsWith("node:")) continue;
      assert.ok(spec.startsWith("./") || spec.startsWith("../"), `${relative(FOUNDRY, file)} imports the bare specifier "${spec}"`);
      const target = resolve(dirname(file), spec);
      assert.ok(existsSync(target), `${relative(FOUNDRY, file)}: ${spec} does not exist`);
      assert.ok(!relative(FOUNDRY, target).startsWith(".."), `${relative(FOUNDRY, file)}: ${spec} leaves the repository`);
    }
  }
  const external = sources.flatMap((f) => specifiers(readFileSync(f, "utf8"))).filter((s) => !s.startsWith("node:") && !s.startsWith("."));
  assert.deepEqual(external, []);
  assert.equal(existsSync(join(CLI_DIR, "package.json")), false, "the unit declares no package: it has no dependency to declare");
  assert.equal(existsSync(join(CLI_DIR, "node_modules")), false);
});

test("the contract is imported from the schema unit through one file only", () => {
  const users = sources.filter((f) => /schema\/src\/index\.mjs/.test(readFileSync(f, "utf8"))).map((f) => relative(CLI_DIR, f));
  assert.deepEqual(users, ["src/contract.mjs"]);
});

test("every source file stays under 300 lines and the unit under its 2500 line budget", () => {
  let total = 0;
  for (const file of sources.filter((f) => f.startsWith(SRC))) {
    const lines = readFileSync(file, "utf8").split("\n").length - 1;
    total += lines;
    assert.ok(lines < 300, `${relative(CLI_DIR, file)} has ${lines} lines`);
  }
  assert.ok(total <= 2500, `src has ${total} lines`);
});

test("only the output helper and the entry point end the process, and the command core never does", () => {
  for (const file of sources) {
    const hits = readFileSync(file, "utf8").split("\n").filter((l) => /process\.exit\(/.test(l) && !l.trim().startsWith("//") && !l.trim().startsWith("*"));
    const name = relative(FOUNDRY, file);
    if (name === "tools/cli/src/output.mjs") assert.equal(hits.length, 1, "die() only, as an injectable default");
    else if (name === "bin/foundry.mjs") assert.ok(hits.length <= 2, "the entry point exits only for a closed pipe");
    else assert.deepEqual(hits, [], name);
  }
});

test("no source file contains a secret default or reads NODE_ENV as a guard", () => {
  for (const file of sources) {
    const text = readFileSync(file, "utf8");
    assert.ok(!/NODE_ENV/.test(text), `${relative(FOUNDRY, file)} reads NODE_ENV`);
    assert.ok(!/(password|secret|token|api[_-]?key)\s*[:=]\s*["'][^"']{6,}["']/i.test(text), `${relative(FOUNDRY, file)} has a credential-shaped literal`);
  }
});

test("shipped text carries no repository names, personal paths or hostnames", () => {
  const banned = [/\/home\/user\//, new RegExp(["planet", "group"].join("-"), "i"), /github\.com\//i, /\b[a-z0-9-]+\.(?:com|io|dev|app)\b/i, /[\w.+-]+@[\w-]+\.[a-z]{2,}/i];
  const files = [...sources, join(CLI_DIR, "HELP.txt")];
  for (const file of files) {
    const text = readFileSync(file, "utf8");
    for (const re of banned) assert.ok(!re.test(text), `${relative(FOUNDRY, file)} matches ${re}`);
  }
});
