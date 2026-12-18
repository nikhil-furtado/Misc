// Fixture run in a child Vitest by netguard.test.ts: a test that stays on this machine passes under the guard.
import { expect, it } from "vitest";

it("stays local", async () => {
  expect(await Promise.resolve(1)).toBe(1);
});
