import { afterEach, describe, expect, it } from "vitest";
import { clearSecrets, createRedactor, redactText, rememberSecret } from "../src/index";

// Adversarial input for every detector: each shape's prefix followed by a long run that almost matches. A pattern with
// competing quantifiers (`\s*["']?\s*`, `[A-Za-z]?[a-z]+` repeated) turns these into seconds or hours; the table must
// stay linear. Budgets are generous for a shared machine: a linear pass over these sizes takes a few milliseconds.
const N = 80_000;
const BUDGET_MS = 400;

const inputs: [string, string][] = [
  ["a label followed by a long run of spaces and no separator", `token${" ".repeat(N)}x`],
  ["many labels each followed by spaces", `${"password    ".repeat(N / 12)}`],
  ["a label, a quote and spaces", `"api_key"${" ".repeat(N)}`],
  ["a long hex run ending in a word character", `${"a".repeat(N)}g`],
  ["a long alphanumeric run without digits", "a".repeat(N)],
  ["a scheme word and prose-like hyphenated words ending in a digit", `Key ${"ab-".repeat(N / 3)}1`],
  ["Basic and slash-separated words", `Basic ${"Ab/".repeat(N / 3)}9`],
  ["URL authorities without an @", "//user:pass".repeat(N / 11)],
  ["query separators without values", "?token=&".repeat(N / 8)],
  ["a private key header with no end", `-----BEGIN ${"A ".repeat(20)}PRIVATE KEY-----${"A".repeat(N)}`],
  ["JWT-like dotted runs", `eyJ${"a".repeat(N / 2)}.${"b".repeat(N / 2)}`],
  ["bot-token-like digits", `${"1".repeat(N)}:`],
  ["email-like runs", `${"a.".repeat(N / 2)}@`],
  ["home paths", "/home/".repeat(N / 6)],
  ["prefixed tokens without digits", "sk-".repeat(N / 3)],
];

afterEach(() => clearSecrets());

describe("the ReDoS guard", () => {
  it("[INV-core-observability-7] every detector runs in linear time on adversarial input", () => {
    const r = createRedactor({ personal: true, maxStringLength: N * 4 });
    for (const [name, input] of inputs) {
      const t0 = performance.now();
      r.text(input);
      const ms = performance.now() - t0;
      expect(ms, `${name}: took ${ms.toFixed(0)} ms`).toBeLessThan(BUDGET_MS);
    }
  });

  it("[INV-core-observability-7] a full registry of learned secrets over a long line stays within budget", () => {
    for (let i = 0; i < 256; i++) rememberSecret(`learned-value-${i}-${"q".repeat(i % 40)}`);
    const t0 = performance.now();
    redactText("learned-value-".repeat(N / 14));
    expect(performance.now() - t0).toBeLessThan(BUDGET_MS * 2);
  });
});
