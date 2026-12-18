import test from "node:test";
import assert from "node:assert/strict";
import { checkArchitecture, globsOverlap } from "../bin/check-architecture-doc.mjs";
import { node, read, stamped, write } from "./helpers.mjs";

const errors = (findings) => findings.filter((f) => f.severity !== "warning");
const rules = (findings) => errors(findings).map((f) => f.rule);
const edit = (dir, rel, from, to) => {
  const text = read(dir, rel);
  assert.ok(text.includes(from), `fixture text not found in ${rel}: ${from.slice(0, 40)}`);
  write(dir, rel, text.replace(from, to));
};
const ROW1 = "| INV-1 | Configuration is read in one place, and a secret has no default. | `tests/config.test.ts` | aspirational |";
const decision = (fields) => `\n## D1. Built-in sign-in instead of a hosted provider\n\n${fields.map((f) => `${f}: text`).join("\n")}\n`;

test("smoke: stamp the template, fill the example invariants, run the checker and expect exit 0", (t) => {
  const dir = stamped(t, { profile: "full", packs: ["money", "integrations"] });
  assert.deepEqual(errors(checkArchitecture(dir)), []);
  write(dir, "tests/config.test.ts", 'test("[INV-1] a secret has no default", () => {});\n');
  edit(dir, "docs/ARCHITECTURE.md", ROW1, ROW1.replace("aspirational", "enforced"));
  write(dir, "docs/DECISIONS.md", `${read(dir, "docs/DECISIONS.md")}${decision(["PRD clause", "Built", "Why", "Preserved", "Lost", "Cost", "Reversal"])}`);
  const r = node("check-architecture-doc.mjs", ["--dir", dir]);
  assert.equal(r.status, 0, r.stdout);
  assert.match(read(dir, "docs/ARCHITECTURE.md"), /\| INV-MONEY-1 \|/);
});

test("[INV-agent-docs-kit-13] duplicate invariant ids fail, and an enforced invariant whose path is missing or does not mention the id fails", (t) => {
  const dup = stamped(t);
  edit(dup, "docs/ARCHITECTURE.md", "| INV-2 |", "| INV-1 |");
  assert.deepEqual(rules(checkArchitecture(dup)), ["arch.duplicate-id"]);
  const missing = stamped(t);
  edit(missing, "docs/ARCHITECTURE.md", ROW1, ROW1.replace("aspirational", "enforced"));
  assert.deepEqual(rules(checkArchitecture(missing)), ["arch.enforced-missing"]);
  write(missing, "tests/config.test.ts", 'test("reads config once", () => {});\n');
  assert.deepEqual(rules(checkArchitecture(missing)), ["arch.enforced-unmentioned"]);
  write(missing, "tests/config.test.ts", 'test("[INV-1] reads config once", () => {});\n');
  assert.deepEqual(errors(checkArchitecture(missing)), []);
  edit(missing, "docs/ARCHITECTURE.md", "`tests/config.test.ts` | enforced", "`../outside.test.ts` | enforced");
  assert.deepEqual(rules(checkArchitecture(missing)), ["arch.enforced-missing"], "a path outside the repository never counts");
});

test("[INV-agent-docs-kit-14] overlapping ownership globs of different owners fail, and overlapping migration ranges fail", (t) => {
  const dir = stamped(t, { profile: "full" });
  edit(dir, "docs/BUILD_CONTRACT.md", "| src/** | lead |", "| src/app/** | ui-agent |\n| src/**/*.ts | data-agent |\n| src/db/** | lead |");
  const f = errors(checkArchitecture(dir)).filter((x) => x.rule === "arch.ownership-overlap");
  assert.equal(f.length, 2, JSON.stringify(f));
  edit(dir, "docs/BUILD_CONTRACT.md", "| src/**/*.ts | data-agent |\n", "| lib/*.ts | data-agent |\n");
  assert.deepEqual(errors(checkArchitecture(dir)), []);
  edit(dir, "docs/BUILD_CONTRACT.md", "| lead | 1 | 99 |", "| lead | 1 | 99 |\n| ui-agent | 90 | 199 |");
  assert.deepEqual(rules(checkArchitecture(dir)), ["arch.migration-overlap"]);
});

test("globsOverlap finds a common path or proves there is none", () => {
  assert.equal(globsOverlap("src/a/**", "src/**/x.ts"), true);
  assert.equal(globsOverlap("src/*.ts", "src/*.css"), false);
  assert.equal(globsOverlap("src/app/**", "src/db/**"), false);
  assert.equal(globsOverlap("docs/*", "docs/a/b.md"), false);
  assert.equal(globsOverlap("docs/**", "docs/a/b.md"), true);
  assert.equal(globsOverlap("src/**/test/*.ts", "src/x/*.test.ts"), false);
  assert.equal(globsOverlap("src/*/index.ts", "src/ui/*"), true);
});

test("[INV-agent-docs-kit-15] a decision without its cost or reversal line fails", (t) => {
  const dir = stamped(t);
  write(dir, "docs/DECISIONS.md", `${read(dir, "docs/DECISIONS.md")}${decision(["PRD clause", "Built", "Why"])}`);
  const f = errors(checkArchitecture(dir));
  assert.deepEqual(rules(f), ["arch.decision-field", "arch.decision-field"]);
  assert.match(f[0].message, /"Cost:"/);
  assert.match(f[1].message, /"Reversal:"/);
});

test("[INV-agent-docs-kit-16] a stack version written as a range, a bare major or an empty cell fails; the stamped placeholder only warns", (t) => {
  const cases = [["^15.3.2", "arch.stack-range"], ["~5.4", "arch.stack-range"], [">=20", "arch.stack-range"], ["latest", "arch.stack-range"], ["1.x", "arch.stack-range"], ["15", "arch.stack-version"], ["", "arch.stack-version"], ["recent", "arch.stack-version"]];
  for (const [v, rule] of cases) {
    const dir = stamped(t);
    edit(dir, "docs/ARCHITECTURE.md", "| framework | (exact version) |", `| framework | ${v} |`);
    assert.deepEqual(rules(checkArchitecture(dir)), [rule], v);
  }
  const fresh = checkArchitecture(stamped(t));
  assert.ok(fresh.length > 0 && fresh.every((f) => f.rule === "arch.stack-unpinned" && f.severity === "warning"), "a fresh stamp warns that nothing is pinned yet");
  const exact = stamped(t);
  for (const v of ["15.3.2", "16.4", "v22.11.0", "5.0.0-rc.1"]) edit(exact, "docs/ARCHITECTURE.md", "| (exact version) |", `| ${v} |`);
  assert.deepEqual(errors(checkArchitecture(exact)), []);
});

test("an enforcing file must mention the invariant id as a whole id: INV-10 does not stand for INV-1", (t) => {
  const dir = stamped(t);
  edit(dir, "docs/ARCHITECTURE.md", ROW1, ROW1.replace("aspirational", "enforced"));
  write(dir, "tests/config.test.ts", 'test("[INV-10] reads config once", () => {});\n');
  assert.deepEqual(rules(checkArchitecture(dir)), ["arch.enforced-unmentioned"]);
  write(dir, "tests/config.test.ts", 'test("[INV-1] reads config once", () => {});\n');
  assert.deepEqual(errors(checkArchitecture(dir)), []);
});

test("[INV-agent-docs-kit-17] an invariant status other than enforced, manual or aspirational fails", (t) => {
  const dir = stamped(t);
  edit(dir, "docs/ARCHITECTURE.md", ROW1, ROW1.replace("aspirational", "guaranteed"));
  assert.deepEqual(rules(checkArchitecture(dir)), ["arch.status"]);
  const unowned = stamped(t);
  edit(unowned, "docs/ARCHITECTURE.md", "| code review of each new route | manual |", "|  | manual |");
  assert.deepEqual(rules(checkArchitecture(unowned)), ["arch.manual-unowned"]);
});

test("env-var names in the architecture table are unique", (t) => {
  const dir = stamped(t);
  edit(dir, "docs/ARCHITECTURE.md", "| APP_ENV | yes |", "| APP_ENV | yes | no | development | dup |\n| APP_ENV | yes |");
  assert.deepEqual(rules(checkArchitecture(dir)), ["arch.env-duplicate"]);
});
