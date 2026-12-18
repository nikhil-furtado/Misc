// The root ESLint configuration: typed flat config, floating and misused promises, Math.random restricted.
import assert from "node:assert/strict";
import { join } from "node:path";
import test from "node:test";
import { ESLint } from "eslint";
import { FOUNDRY_ROOT, TOOLCHAIN } from "./helpers.mjs";

const fixtures = join(TOOLCHAIN, "test", "fixtures", "lint");
const eslint = new ESLint({ cwd: FOUNDRY_ROOT, overrideConfigFile: join(FOUNDRY_ROOT, "eslint.config.mjs"), ignore: false });

async function lint(name) {
  const [result] = await eslint.lintFiles([join(fixtures, name)]);
  return result.messages.map((m) => ({ rule: m.ruleId, line: m.line, severity: m.severity, fatal: m.fatal === true, text: m.message }));
}

test("[INV-toolchain-root-14] Math.random is a lint error in every spelling the rule set covers", async () => {
  const all = await lint("random.ts");
  assert.ok(all.every((m) => m.severity === 2 && !m.fatal), JSON.stringify(all));
  // unbound-method also reports the destructured method in a .ts file; the restriction must not depend on it (.mjs has no types)
  assert.deepEqual(all.filter((m) => m.rule !== "@typescript-eslint/unbound-method").map((m) => m.rule).filter((r, i, a) => a.indexOf(r) === i).sort(), ["no-restricted-properties", "no-restricted-syntax"]);
  const messages = all.filter((m) => m.rule !== "@typescript-eslint/unbound-method");
  const lines = new Set(messages.map((m) => m.line));
  const spellings = { 1: "direct", 2: "computed", 3: "aliased", 4: "through globalThis", 5: "destructured", 7: "Math under another name", 9: "computed globalThis", 11: "computed key", 12: "destructured from globalThis.Math", 15: "Math assigned later", 18: "Math destructured from globalThis", 20: "Reflect.get", 21: "property descriptor", 22: "inside an array", 23: "inside a satisfies expression" };
  for (const [line, spelling] of Object.entries(spellings)) assert.ok(lines.has(Number(line)), `line ${line} (${spelling}) was not flagged: ${JSON.stringify(messages)}`);
  assert.ok(messages.every((m) => /node:crypto/.test(m.text)), "the message says what to use instead");
});

test("[INV-toolchain-root-15] a floating promise and a promise used as a condition or a void callback are lint errors", async () => {
  const floating = await lint("floating.ts");
  assert.deepEqual(floating.map((m) => [m.rule, m.line]), [["@typescript-eslint/no-floating-promises", 6]]);
  const misused = await lint("misused.ts");
  assert.deepEqual(misused.map((m) => [m.rule, m.line]), [["@typescript-eslint/no-misused-promises", 4], ["@typescript-eslint/no-misused-promises", 7]]);
});

test("a file that follows the rules lints clean, which proves the typed program covers the fixtures", async () => {
  assert.deepEqual(await lint("clean.ts"), []);
});

test("library code under modules/*/src may not use console, and other code may", async () => {
  const inModule = await eslint.calculateConfigForFile(join(FOUNDRY_ROOT, "modules", "demo", "src", "index.ts"));
  const elsewhere = await eslint.calculateConfigForFile(join(FOUNDRY_ROOT, "tools", "demo", "index.ts"));
  assert.equal(inModule.rules["no-console"][0], 2);
  assert.ok(!elsewhere.rules["no-console"] || elsewhere.rules["no-console"][0] === 0);
});

test("explicit any is an error and an unused variable is an error unless it starts with an underscore", async () => {
  const config = await eslint.calculateConfigForFile(join(FOUNDRY_ROOT, "modules", "demo", "src", "index.ts"));
  assert.equal(config.rules["@typescript-eslint/no-explicit-any"][0], 2);
  assert.deepEqual(config.rules["@typescript-eslint/no-unused-vars"][1], { argsIgnorePattern: "^_", varsIgnorePattern: "^_" });
});

test("the configuration lints the repository's own scripts and config files without a parse error", async () => {
  const results = await eslint.lintFiles(["eslint.config.mjs", "vitest.config.ts", "tools/toolchain/check-pins.mjs", "tools/toolchain/spike/src"]);
  const problems = results.flatMap((r) => r.messages.map((m) => `${r.filePath}:${m.line} ${m.ruleId}`));
  assert.deepEqual(problems, []);
});
