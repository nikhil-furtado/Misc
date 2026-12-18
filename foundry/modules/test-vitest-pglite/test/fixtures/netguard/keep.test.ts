// Fixture run in a child Vitest by netguard.test.ts: a failing file keeps the temp folder it made for inspection.
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, it } from "vitest";

it("fails after making a temp folder", () => {
  writeFileSync(join(process.env["TVP_OUT"] ?? ".", "keep.txt"), mkdtempSync(join(tmpdir(), "tvp-keep-")));
  expect(1).toBe(2);
});
