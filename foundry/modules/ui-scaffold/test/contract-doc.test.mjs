// The UI conventions document is a contract: every rule line names what enforces it, and that thing exists.
// Run with node --test (no Vitest needed): TZ=UTC node --test modules/ui-scaffold/test/contract-doc.test.mjs
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { RULES } from "../rule-packs/ui.rules.mjs";

const MODULE = fileURLToPath(new URL("..", import.meta.url));
const DOC = readFileSync(new URL("../docs/UI-CONTRACT.md", import.meta.url), "utf8");
const PATH = /(?:^|[\s(,])((?:[\w.-]+\/)+[\w.-]+\.(?:mjs|tsx|ts|css|md|json))(?![\w])(?:#([a-z0-9-]+))?/g;

/** Problems of one rule line, as sentences; empty when the line is enforced by something that exists. */
export function ruleLineProblems(line, exists = (p) => existsSync(MODULE + p)) {
  const code = /^- \*\*(U\d+)\*\*/.exec(line)?.[1] ?? "?";
  const at = line.indexOf("Enforced by:");
  if (at < 0) return [`${code} has no "Enforced by:"`];
  const by = line.slice(at + "Enforced by:".length);
  const refs = [...by.matchAll(PATH)].map((m) => ({ path: m[1], id: m[2] }));
  const manual = /\bmanual\b/.test(by);
  const out = [];
  if (refs.length === 0 && !manual) out.push(`${code} names neither an existing path nor the word manual`);
  for (const r of refs) {
    if (!exists(r.path)) out.push(`${code}: ${r.path} does not exist`);
    else if (r.id !== undefined && r.path.endsWith("ui.rules.mjs") && !RULES.some((x) => x.id === r.id)) out.push(`${code}: the pack has no rule ${r.id}`);
  }
  return out;
}

const ruleLines = DOC.split("\n").filter((l) => /^- \*\*U\d+\*\*/.test(l));

test("[INV-ui-scaffold-21] every rule line of the UI contract is enforced by an existing path or marked manual", () => {
  assert.ok(ruleLines.length >= 10, `only ${ruleLines.length} rule lines found`);
  assert.deepEqual(ruleLines.flatMap((l) => ruleLineProblems(l)), []);
  const codes = ruleLines.map((l) => /^- \*\*(U\d+)\*\*/.exec(l)?.[1]);
  assert.equal(new Set(codes).size, codes.length, "rule numbers are unique");
});

test("the document and the rule pack name the same rules", () => {
  for (const r of RULES) {
    const line = ruleLines.find((l) => l.startsWith(`- **${r.code}**`));
    assert.ok(line, `${r.code} is missing from the document`);
    assert.ok(line.includes(`ui.rules.mjs#${r.id}`), `${r.code} must be enforced by ui.rules.mjs#${r.id}`);
  }
});

test("the parser fails a line without enforcement, with a missing path, or with an unknown pack rule", () => {
  assert.deepEqual(ruleLineProblems("- **U99** Be nice. Why: it helps."), ['U99 has no "Enforced by:"']);
  assert.deepEqual(ruleLineProblems("- **U98** Rule. Enforced by: the reviewer"), ["U98 names neither an existing path nor the word manual"]);
  assert.deepEqual(ruleLineProblems("- **U97** Rule. Enforced by: test/missing.test.ts"), ["U97: test/missing.test.ts does not exist"]);
  assert.deepEqual(ruleLineProblems("- **U96** Rule. Enforced by: rule-packs/ui.rules.mjs#no-such-rule"), ["U96: the pack has no rule no-such-rule"]);
  assert.deepEqual(ruleLineProblems("- **U95** Rule. Enforced by: manual (review)"), []);
});

test("[INV-ui-scaffold-13] the editor snippet's deep-import pattern catches the alias, relative and src-rooted forms, never the barrel", () => {
  const source = /no-restricted-imports[^\n]*regex: "([^"]+)"/.exec(DOC)?.[1];
  assert.ok(source, "the ESLint snippet names a regex pattern");
  const re = new RegExp(source);
  for (const deep of ["@/components/ui/button", "../components/ui/button", "../../components/ui/dialog", "src/components/ui/card"]) assert.ok(re.test(deep), deep);
  for (const ok of ["@/components/ui", "../components/ui", "../components/ui/index", "../components/ui-kit/x", "./button"]) assert.ok(!re.test(ok), ok);
});
