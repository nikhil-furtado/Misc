import assert from "node:assert/strict";
import { test } from "node:test";
import { parseTestCounts, stripAnsi } from "../src/index.mjs";

const c = (passed, failed, skipped, total, framework) => ({ passed, failed, skipped, total, framework });

test("counts from a jest summary line", () => {
  const out = "PASS src/a.test.ts\nFAIL src/b.test.ts\nTest Suites: 1 failed, 11 passed, 12 total\nTests:       1 failed, 2 skipped, 140 passed, 143 total\nTime: 4.2 s";
  assert.deepEqual(parseTestCounts(out), c(140, 1, 2, 143, "jest"));
});

test("counts from a vitest summary, colour codes and all", () => {
  const out = "\u001b[32m ✓ \u001b[39msrc/a.test.ts (4)\n Test Files  1 failed | 5 passed (6)\n      Tests  2 failed | 141 passed (143)\n   Start at  10:00:00";
  assert.deepEqual(parseTestCounts(out), c(141, 2, 0, 143, "vitest"));
  assert.deepEqual(parseTestCounts(" Tests  143 passed (143)"), c(143, 0, 0, 143, "vitest"));
});

test("counts from mocha's passing, pending and failing lines", () => {
  assert.deepEqual(parseTestCounts("  ✓ works\n\n  141 passing (2s)\n  1 pending\n  2 failing\n"), c(141, 2, 1, 144, "mocha"));
});

test("counts from node:test with the TAP and the spec reporter", () => {
  const tap = "TAP version 13\nok 1 - a\n# tests 143\n# suites 5\n# pass 141\n# fail 2\n# cancelled 0\n# skipped 0\n# todo 0";
  assert.deepEqual(parseTestCounts(tap), c(141, 2, 0, 143, "node:test"));
  const spec = "▶ suite\n  ✔ a (1ms)\nℹ tests 10\nℹ suites 2\nℹ pass 10\nℹ fail 0\nℹ skipped 0";
  assert.deepEqual(parseTestCounts(spec), c(10, 0, 0, 10, "node:test"));
});

test("counts from plain TAP and tape output, SKIP lines counted as skipped", () => {
  assert.deepEqual(parseTestCounts("TAP version 13\nok 1 a\nnot ok 2 b\n1..2\n# pass  1\n# fail  1"), c(1, 1, 0, 2, "tap"));
  assert.deepEqual(parseTestCounts("TAP version 13\nok 1 - a\nok 2 - b # SKIP later\nnot ok 3 - c\n1..3"), c(1, 1, 1, 3, "tap"));
});

test("counts from pytest full and quiet summaries; errors count as failures", () => {
  assert.deepEqual(parseTestCounts("=========== 141 passed, 2 failed, 1 skipped in 1.23s ==========="), c(141, 2, 1, 144, "pytest"));
  assert.deepEqual(parseTestCounts("5 passed in 0.12s"), c(5, 0, 0, 5, "pytest"));
  assert.deepEqual(parseTestCounts("==== 3 failed, 10 passed, 1 error, 2 warnings in 3.40s ===="), c(10, 4, 0, 14, "pytest"));
});

test("generic phrasing is counted and output with no summary gives null", () => {
  assert.deepEqual(parseTestCounts("All 143 tests passed."), c(143, 0, 0, 143, "generic"));
  assert.deepEqual(parseTestCounts("141/143 tests passed"), c(141, 2, 0, 143, "generic"));
  assert.equal(parseTestCounts("compiled successfully"), null);
  assert.equal(parseTestCounts(""), null);
  assert.equal(parseTestCounts(undefined), null);
});

test("stripAnsi removes colour and OSC sequences and leaves text", () => {
  assert.equal(stripAnsi("\u001b[31mred\u001b[0m"), "red");
  assert.equal(stripAnsi("\u001b]8;;link\u0007label\u001b]8;;\u0007"), "label");
});

test("counts come from the runner's LAST summary: a test's own '# pass 999' output and an earlier suite do not win", () => {
  const tap = "TAP version 13\n# Subtest: prints\n# pass 999\n# fail 0\nok 1 - prints\n1..1\n# tests 3\n# suites 0\n# pass 1\n# fail 2\n";
  assert.deepEqual(parseTestCounts(tap), c(1, 2, 0, 3, "node:test"));
  const twoSuites = "Tests:       10 passed, 10 total\nTime: 1 s\nTests:       2 failed, 5 passed, 7 total\n";
  assert.deepEqual(parseTestCounts(twoSuites), c(5, 2, 0, 7, "jest"));
  assert.deepEqual(parseTestCounts("====\n1 passed in 0.1s\n====\n3 failed, 1 passed in 0.2s\n"), c(1, 3, 0, 4, "pytest"));
});
