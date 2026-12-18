import { afterEach, describe, expect, it } from "vitest";
import { clearSecrets } from "../../core-observability/src/index";
import { base64Key, bool, defineEnv, envSpec, enumOf, int, isPlaceholder, secret, str } from "../src/index";
import { newProcess } from "./helpers";

afterEach(() => {
  newProcess();
  clearSecrets();
});

const spec = {
  ...envSpec,
  A_TEXT: str({ doc: "text" }),
  A_INT: int({ doc: "int" }),
  A_BOOL: bool({ doc: "bool" }),
  A_ENUM: enumOf(["one", "two"], { doc: "enum" }),
  A_KEY: base64Key({ bytes: 32, doc: "key" }),
  A_SECRET: secret({ doc: "secret" }),
} as const;

// Hostile shapes for every pattern a value meets: placeholders, URLs, base64, integers and booleans.
const SEEDS = ["change_me", "<", "${", "x", "*", "your_", "postgres://", "https://a.test/", "A".repeat(3) + "=", "9", " ", "a-", "/"];

// A long run of one pattern character, then one that breaks the match: what makes an unanchored `x+$` quadratic.
const RUNS: [string, string, string][] = [["", "=", "!"], ["A", "=", "!"], ["https://a.test", "/", "?"], ["postgres://", "=", "!"], ["<", "a", "<"], ["${", "a", "{"], ["", "x", "!"], ["", " ", "!"]];

function timeRead(n: number): number {
  const source: Record<string, string> = { APP_ENV: "production" };
  const values = [...SEEDS.map((s) => s.repeat(Math.ceil(n / s.length)).slice(0, n)), ...RUNS.map(([head, run, tail]) => head + run.repeat(n) + tail)];
  let i = 0;
  for (const name of Object.keys(spec)) if (name !== "APP_ENV") source[name] = values[i++ % values.length] ?? "";
  const t0 = performance.now();
  for (const v of values) {
    isPlaceholder(v);
    defineEnv(spec).read({ ...source, A_TEXT: v, A_SECRET: v, A_KEY: v, APP_URL: v, DATABASE_URL: v });
  }
  return performance.now() - t0;
}

// Placeholder patterns only run on values up to 512 characters, so time them there too, one hostile shape at a time: a
// pattern made super-linear would otherwise never be measured. Every value is exactly n characters.
const shapes = (n: number): string[] => [...SEEDS.map((s) => s.repeat(Math.ceil(n / s.length)).slice(0, n)), ...RUNS.map(([head, run, tail]) => (head + run.repeat(n)).slice(0, n - 1) + tail)];
function timePlaceholder(v: string): number {
  const t0 = performance.now();
  for (let rep = 0; rep < 5_000; rep++) isPlaceholder(v);
  return performance.now() - t0;
}

describe("performance guard", () => {
  it("[INV-core-config-env-14] judging values runs in linear time on hostile input at ascending sizes", () => {
    timeRead(1_000);
    const small = Math.max(timeRead(4_000), 1);
    const large = timeRead(64_000);
    // 16 times the input; quadratic work would take ~256 times as long. Allow a generous constant for noise.
    expect(large).toBeLessThan(small * 64 + 50);
    expect(timeRead(200_000)).toBeLessThan(2_000);
  });

  it("[INV-core-config-env-14] placeholder patterns run in linear time on hostile input up to their 512-character limit", () => {
    const [small, large] = [shapes(32), shapes(512)];
    large.forEach(timePlaceholder);
    small.forEach((v, i) => {
      // 16 times the input; quadratic work would take ~256 times as long.
      const base = Math.max(timePlaceholder(v), 1);
      expect(timePlaceholder(large[i] ?? ""), `shape ${i}`).toBeLessThan(base * 48 + 20);
    });
  });
});
