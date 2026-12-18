// Fixture run in a child Vitest by netguard.test.ts: a passing file that stays on this machine; the setup file
// removes the temp folder it made once the file is done.
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, it } from "vitest";

it("stays local", async () => {
  writeFileSync(join(process.env["TVP_OUT"] ?? ".", "clean.txt"), mkdtempSync(join(tmpdir(), "tvp-clean-")));
  expect(await Promise.resolve(1)).toBe(1);
});
