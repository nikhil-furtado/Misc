import { describe, expect, it } from "vitest";
import {
  clamp,
  formatPercent,
  formatSequence,
  groupBy,
  initials,
  maskIdentifier,
  median,
  percent,
  percentile,
  pluralize,
  relativeLabel,
  slugify,
  stableStringify,
  sum,
  truncateWords,
} from "../src/index";

describe("numbers", () => {
  it("clamps into a range and refuses an inverted one", () => {
    expect(clamp(5, 0, 10)).toBe(5);
    expect(clamp(-1, 0, 10)).toBe(0);
    expect(clamp(11, 0, 10)).toBe(10);
    expect(clamp(0, 0, 0)).toBe(0);
    expect(clamp(Number.NaN, 0, 1)).toBeNaN();
    expect(() => clamp(1, 10, 0)).toThrow(RangeError);
    expect(() => clamp(1, Number.NaN, 0)).toThrow(RangeError);
  });

  it("[INV-core-time-10] percentages and statistics are never NaN on empty input or a zero total, and never print -0%", () => {
    expect(percent(1, 4)).toBe(25);
    expect(percent(0, 0)).toBe(0);
    expect(percent(5, 0)).toBe(0);
    expect(percent(Number.NaN, 10)).toBe(0);
    expect(percent(1, Number.POSITIVE_INFINITY)).toBe(0);
    expect(formatPercent(42.4)).toBe("42%");
    expect(formatPercent(12.345, 1)).toBe("12.3%");
    expect(formatPercent(-0.4)).toBe("0%");
    expect(formatPercent(-0.04, 1)).toBe("0.0%");
    expect(formatPercent(-3.6)).toBe("-4%");
    expect(formatPercent(Number.NaN)).toBe("—");
    expect(formatPercent(percent(0, 0))).toBe("0%");
    expect(() => formatPercent(1, 21)).toThrow(RangeError);
    expect(median([])).toBe(0);
    expect(percentile([], 95)).toBe(0);
    expect(sum([])).toBe(0);
    expect(() => median([1, Number.NaN, 2])).toThrow(RangeError);
    expect(() => percentile([1, Number.POSITIVE_INFINITY], 50)).toThrow(RangeError);
  });

  it("median and percentile with linear interpolation", () => {
    expect(median([3, 1, 2])).toBe(2);
    expect(median([4, 1, 3, 2])).toBe(2.5);
    expect(median([7])).toBe(7);
    const input = [5, 1, 4, 2, 3];
    expect(percentile(input, 0)).toBe(1);
    expect(percentile(input, 100)).toBe(5);
    expect(percentile(input, 50)).toBe(3);
    expect(percentile([10, 20], 95)).toBe(19.5);
    expect(percentile(input, 25)).toBe(2);
    expect(input).toEqual([5, 1, 4, 2, 3]); // the caller's array is not sorted in place
    for (const bad of [-1, 101, Number.NaN]) expect(() => percentile(input, bad)).toThrow(RangeError);
  });

  it("sums numbers or a value read from each row, and groups rows in first-seen order", () => {
    expect(sum([1, 2, 3.5])).toBe(6.5);
    const rows = [{ k: "b", n: 2 }, { k: "a", n: 1 }, { k: "b", n: 5 }];
    expect(sum(rows, (r) => r.n)).toBe(8);
    const groups = groupBy(rows, (r) => r.k);
    expect([...groups.keys()]).toEqual(["b", "a"]);
    expect(groups.get("b")?.map((r) => r.n)).toEqual([2, 5]);
    expect(groupBy([], (r: { k: string }) => r.k).size).toBe(0);
  });
});

describe("text", () => {
  it("initials from one or several words, '?' when there is no name", () => {
    expect(initials("Asha Rao")).toBe("AR");
    expect(initials("  asha   kumari   rao ")).toBe("AR");
    expect(initials("Madonna")).toBe("MA");
    expect(initials("")).toBe("?");
    expect(initials("   ")).toBe("?");
  });

  it("[INV-core-time-12] initials, truncation and masking never cut a character outside the basic plane in half", () => {
    expect(initials("𝒜lpha 𝒵eta")).toBe("𝒜𝒵");
    expect(initials("😀")).toBe("😀");
    const t = truncateWords("😀😀😀😀😀😀", 4);
    expect(t).toBe("😀😀😀…");
    expect(Array.from(t)).toHaveLength(4);
    expect(maskIdentifier("ab😀😀")).toBe("••••");
    expect(maskIdentifier("x😀😀😀😀")).toBe("•😀😀😀😀");
    expect(maskIdentifier("12345😀", 1)).toBe("•••••😀");
    const lone = /[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/;
    for (const s of [t, maskIdentifier("12345😀", 1), initials("😀x"), truncateWords("ab 😀😀😀 cd", 5)]) expect(lone.test(s)).toBe(false);
  });

  it("pluralizes on exactly one", () => {
    expect(pluralize(1, "night")).toBe("night");
    expect(pluralize(0, "night")).toBe("nights");
    expect(pluralize(2, "child", "children")).toBe("children");
  });

  it("truncates on a word boundary to at most max characters, ellipsis included", () => {
    expect(truncateWords("short", 10)).toBe("short");
    expect(truncateWords("", 3)).toBe("");
    expect(truncateWords("The quick brown fox jumps", 15)).toBe("The quick…");
    expect(truncateWords("Supercalifragilistic", 8)).toBe("Superca…");
    expect(truncateWords("ab", 1)).toBe("…");
    for (const s of ["The quick brown fox jumps over", "a b c d e f g h", "x".repeat(50)]) {
      for (let max = 1; max < 40; max += 1) expect(Array.from(truncateWords(s, max)).length).toBeLessThanOrEqual(max);
    }
    expect(() => truncateWords("abc", 0)).toThrow(RangeError);
  });

  it("masks identifiers down to the last digits", () => {
    expect(maskIdentifier("123456789012")).toBe("••••••••9012");
    expect(maskIdentifier("98765432109876543210")).toBe("••••••••3210");
    expect(maskIdentifier("1234")).toBe("••••");
    expect(maskIdentifier("12345", 0)).toBe("•••••");
    expect(maskIdentifier("")).toBe("—");
    expect(maskIdentifier(null)).toBe("—");
    expect(maskIdentifier(undefined)).toBe("—");
    expect(() => maskIdentifier("1234", -1)).toThrow(RangeError);
  });

  it("slugifies with accents folded and separators collapsed", () => {
    expect(slugify("Hello, World!")).toBe("hello-world");
    expect(slugify("  Café Déjà Vu  ")).toBe("cafe-deja-vu");
    expect(slugify("a__b--c  d")).toBe("a-b-c-d");
    expect(slugify("---")).toBe("");
    expect(slugify("")).toBe("");
    expect(slugify("नमस्ते")).toBe("");
    expect(slugify("Plan 2026/27")).toBe("plan-2026-27");
  });

  it("[INV-core-time-13] stableStringify gives equal text for equal data in any key order and refuses cycles", () => {
    const a = { b: 1, a: { d: [3, { z: 1, y: 2 }], c: "x" } };
    const b = { a: { c: "x", d: [3, { y: 2, z: 1 }] }, b: 1 };
    expect(stableStringify(a)).toBe(stableStringify(b));
    expect(stableStringify(a)).toBe('{"a":{"c":"x","d":[3,{"y":2,"z":1}]},"b":1}');
    expect(stableStringify({ u: undefined, f: () => 1, n: null })).toBe('{"n":null}');
    expect(stableStringify([undefined, Number.NaN])).toBe("[null,null]");
    expect(stableStringify(new Date("2026-01-01T00:00:00Z"))).toBe('"2026-01-01T00:00:00.000Z"');
    expect(stableStringify("x")).toBe('"x"');
    expect(stableStringify({})).toBe("{}");
    const shared = { k: 1 };
    expect(stableStringify({ x: shared, y: shared })).toBe('{"x":{"k":1},"y":{"k":1}}'); // repeated, not circular
    const loop: Record<string, unknown> = {};
    loop["self"] = loop;
    expect(() => stableStringify(loop)).toThrow(TypeError);
    expect(() => stableStringify(undefined)).toThrow(TypeError);
    expect(() => stableStringify({ n: 1n })).toThrow(TypeError);
  });

  it("relative labels against an injected now", () => {
    const now = new Date("2026-06-15T12:00:00Z");
    const ago = (ms: number): Date => new Date(now.getTime() - ms);
    expect(relativeLabel(ago(10_000), now)).toBe("just now");
    expect(relativeLabel(ago(12 * 60_000), now)).toBe("12 min ago");
    expect(relativeLabel(new Date(now.getTime() + 12 * 60_000), now)).toBe("in 12 min");
    expect(relativeLabel(ago(3 * 3_600_000), now)).toBe("3h ago");
    expect(relativeLabel(ago(30 * 3_600_000), now)).toBe("yesterday");
    expect(relativeLabel(new Date(now.getTime() + 30 * 3_600_000), now)).toBe("tomorrow");
    expect(relativeLabel(ago(4 * 86_400_000), now)).toBe("4 days ago");
    expect(relativeLabel(ago(15 * 86_400_000), now)).toBe("2 weeks ago");
    expect(relativeLabel(ago(7 * 86_400_000), now)).toBe("1 week ago");
    expect(relativeLabel(ago(95 * 86_400_000), now)).toBe("3 months ago");
    expect(relativeLabel(ago(400 * 86_400_000), now)).toBe("1 year ago");
    expect(relativeLabel("2026-06-15T11:00:00Z", now)).toBe("1h ago");
    expect(relativeLabel(now.getTime(), now)).toBe("just now");
    expect(relativeLabel("not a date", now)).toBe("—");
  });

  it("formats sequence numbers without cutting a wide number", () => {
    expect(formatSequence("INV-", 42)).toBe("INV-0042");
    expect(formatSequence("R", 0, 6)).toBe("R000000");
    expect(formatSequence("", 12345, 3)).toBe("12345");
    for (const bad of [-1, 1.5, Number.NaN]) expect(() => formatSequence("X", bad)).toThrow(RangeError);
    expect(() => formatSequence("X", 1, 0)).toThrow(RangeError);
  });
});
