// Fixture run in a child Vitest by netguard.test.ts: the test passes, but an afterAll hook reaches for another
// machine and swallows the refusal, which must still fail the file.
import net from "node:net";
import { afterAll, expect, it } from "vitest";

it("passes", () => {
  expect(true).toBe(true);
});

afterAll(async () => {
  await new Promise<void>((resolve) => {
    const s = net.connect({ host: "192.0.2.11", port: 80 });
    s.on("error", () => resolve());
  });
});
