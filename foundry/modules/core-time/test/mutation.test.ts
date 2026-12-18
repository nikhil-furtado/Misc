// The mutation check of the brief: copy the module (and the closure it imports) to a temporary folder, swap the
// zone reading for the server's local getters (Date.getHours, getDate, ...), load the copy and count failing checks.
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { afterAll, describe, expect, it, vi } from "vitest";
import * as real from "../src/index";
import { ZONE_CASES, failingCases } from "./battery";

const here = fileURLToPath(new URL(".", import.meta.url));
const FIND = "return fieldsOf(formatter(timeZone).formatToParts(t));";
const LOCAL = "const l = new Date(t); return [l.getFullYear(), l.getMonth() + 1, l.getDate(), l.getHours(), l.getMinutes(), l.getSeconds()];";
const dirs: string[] = [];

async function mutant(): Promise<typeof real> {
  const root = mkdtempSync(join(tmpdir(), "core-time-mutant-"));
  dirs.push(root);
  cpSync(join(here, "../src"), join(root, "core-time/src"), { recursive: true });
  cpSync(join(here, "../../core-ids-utils/src"), join(root, "core-ids-utils/src"), { recursive: true });
  const file = join(root, "core-time/src/zone.ts");
  const source = readFileSync(file, "utf8");
  expect(source.split(FIND)).toHaveLength(2); // the seam exists exactly once
  writeFileSync(file, source.replace(FIND, LOCAL));
  return (await import(pathToFileURL(join(root, "core-time/src/index.ts")).href)) as typeof real;
}

afterAll(() => {
  for (const d of dirs) rmSync(d, { recursive: true, force: true });
});

describe("mutation: local getters in place of the zone", () => {
  it("[INV-core-time-1] swapping in Date.getHours/getDate fails at least five zone checks under every server zone", async () => {
    const swapped = await mutant();
    expect(failingCases(real)).toEqual([]);
    for (const zone of ["UTC", "Asia/Kolkata", "America/New_York", "Europe/London", "Australia/Lord_Howe"]) {
      vi.stubEnv("TZ", zone);
      const probe = new Date("2026-07-01T12:34:00Z");
      expect(probe.getHours(), `TZ=${zone} reached the Date object`).toBe(real.zonedParts(probe, zone).hour);
      expect(failingCases(real), `real module under TZ=${zone}`).toEqual([]);
      expect(failingCases(swapped).length, `mutant under TZ=${zone}`).toBeGreaterThanOrEqual(5);
    }
    expect(ZONE_CASES.length).toBeGreaterThanOrEqual(10);
  });
});
