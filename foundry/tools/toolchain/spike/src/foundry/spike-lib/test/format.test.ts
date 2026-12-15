import { describe as suite, expect, it } from "vitest";
import { clamp, describe, percent } from "../src/index";
import { percent as direct } from "../src/format";
import { firstOf } from "../src/nested";

suite("spike-lib extension-less imports", () => {
  it("resolves a file, a directory index and a sibling module without extensions", () => {
    expect(direct(1, 4)).toBe("25%");
    expect(percent(5, 4)).toBe("100%");
    expect(firstOf([] as readonly string[])).toBeUndefined();
    expect(describe(["a", "b", "c"])).toBe("a and 2 more");
    expect(describe([])).toBe("empty");
  });

  it("keeps the sibling module's own behaviour through the re-export", () => {
    expect(clamp(-3, 0, 10)).toEqual({ value: 0, clamped: true });
    expect(() => clamp(1, 5, 2)).toThrow(RangeError);
  });

  it("treats an array index as possibly undefined (noUncheckedIndexedAccess)", () => {
    const items: string[] = [];
    const first: string | undefined = items[0];
    expect(first).toBeUndefined();
  });
});
