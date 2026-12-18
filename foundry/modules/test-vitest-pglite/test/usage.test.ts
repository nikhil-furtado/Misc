import { describe, expect, it } from "vitest";
import { runUsage } from "../examples/usage";

describe("usage example (offline smoke)", () => {
  it("builds, resets and closes a test database, calls a route and draws from a named stream", async () => {
    const out = await runUsage();
    expect(out.members).toBe(1);
    expect(out.afterReset).toBe(0);
    expect(out.cookie).toBe("s1");
    expect(out.firstDraw).toBe((await runUsage()).firstDraw);
  });
});
