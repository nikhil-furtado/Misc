import { describe, expect, it } from "vitest";
import { MODULE_ID } from "../src/index";

describe("core-ids-utils", () => {
  it("exports its module id", () => {
    expect(MODULE_ID).toBe("core-ids-utils");
  });
});
