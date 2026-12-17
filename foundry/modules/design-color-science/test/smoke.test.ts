import { describe, expect, it } from "vitest";
import { runExample } from "../examples/usage";

describe("usage example", () => {
  it("derives a theme from a brand colour with every pair passing, offline and deterministic", () => {
    const r = runExample();
    expect(r.ok).toBe(true);
    expect(r.warnings).toEqual([]);
    expect(r.tokens).not.toBeNull();
    expect(r.bodyOnCard).toMatch(/^\d+\.\d:1 AAA$/);
    expect(runExample()).toEqual(r);
  });

  it("falls back to its default brand when handed something that is not a hex colour", () => {
    expect(runExample("red;} body{display:none").ok).toBe(true);
  });
});
