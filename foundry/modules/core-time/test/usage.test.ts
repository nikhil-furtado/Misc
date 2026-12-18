import { describe, expect, it } from "vitest";
import * as usage from "../examples/usage";

describe("examples/usage.ts", () => {
  it("runs offline and shows the documented answers", () => {
    expect(usage).toMatchObject({ today: "2026-03-11", nights: 2, clash: false, dayStarts: "2026-03-10T18:30:00.000Z", quiet: true });
  });
});
