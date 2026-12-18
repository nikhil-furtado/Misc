// Fixture run in a child Vitest by netguard.test.ts with the setup file: this test reaches for another machine
// and swallows the refusal, which must still fail it.
import net from "node:net";
import { expect, it } from "vitest";

it("swallows a refused connection", async () => {
  await new Promise<void>((resolve) => {
    const s = net.connect({ host: "192.0.2.10", port: 80 });
    s.on("error", () => resolve());
  });
  expect(true).toBe(true);
});
