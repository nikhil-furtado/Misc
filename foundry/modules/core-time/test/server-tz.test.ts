// The bug class only shows on a server whose zone differs from the business's, so these checks change the process
// zone (Node applies a TZ assignment at once) and also run as a whole under several zones through test/tz-matrix.mjs.
import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import * as api from "../src/index";
import { ZONE_CASES, failingCases } from "./battery";

const SERVER_ZONES = ["UTC", "Asia/Kolkata", "Asia/Dubai", "America/New_York", "Europe/London", "Pacific/Kiritimati", "Pacific/Pago_Pago"];

describe("server zone independence", () => {
  it("[INV-core-time-3] every zone check gives the same answer whatever zone the server runs in, and the zone switch is real", () => {
    const seen = new Set<number>();
    for (const zone of SERVER_ZONES) {
      vi.stubEnv("TZ", zone);
      const probe = new Date("2026-01-15T12:00:00Z");
      seen.add(probe.getTimezoneOffset());
      expect(0 - probe.getTimezoneOffset(), `TZ=${zone} reached the Date object`).toBe(api.zonedParts(probe, zone).offsetMinutes);
      expect(failingCases(api), `server in ${zone}`).toEqual([]);
    }
    expect(seen.size).toBeGreaterThanOrEqual(6); // the loop really moved the server across offsets
    expect(ZONE_CASES.length).toBeGreaterThanOrEqual(10);
  });

  it("the matrix runner covers UTC, India, a Gulf zone and a negative-offset DST zone", () => {
    const runner = readFileSync(new URL("./tz-matrix.mjs", import.meta.url), "utf8");
    for (const zone of ["UTC", "Asia/Kolkata", "Asia/Dubai", "America/New_York"]) expect(runner).toContain(`"${zone}"`);
  });
});
