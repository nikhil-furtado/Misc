import { describe, expect, it } from "vitest";
import { humanize, initials, nameWithCount } from "../src/index";

describe("text helpers", () => {
  it("humanize turns identifiers into sentence-case labels", () => {
    expect(humanize("partly_paid")).toBe("Partly paid");
    expect(humanize("dueSoon")).toBe("Due soon");
    expect(humanize("on-hold")).toBe("On hold");
    expect(humanize("  __many___gaps  ")).toBe("Many gaps");
    expect(humanize("")).toBe("");
  });

  it("initials takes first and last initial, two letters of one word, and ? for nothing", () => {
    expect(initials("Asha Verma")).toBe("AV");
    expect(initials("asha k verma")).toBe("AV");
    expect(initials("asha")).toBe("AS");
    expect(initials("   ")).toBe("?");
    expect(initials("\u00e9mile zola")).toBe("\u00c9Z");
  });

  it("nameWithCount writes the name as word, comma, count (U17)", () => {
    expect(nameWithCount("All", 860)).toBe("All, 860");
    expect(nameWithCount("Active", 0)).toBe("Active, 0");
    expect(nameWithCount("All", undefined)).toBeUndefined();
  });
});
