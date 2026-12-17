import { describe, expect, it, vi } from "vitest";
import { TestClock } from "../../core-ids-utils/src";
import {
  assertTimeZone,
  fixedClock,
  inQuietHours,
  parseZonedInput,
  startOfDayUtc,
  toZonedInputValue,
  todayIn,
  zonedParts,
  zonedTimeToUtc,
} from "../src/index";

const IN = "Asia/Kolkata";
const minutesOfDay = (at: string | Date, zone = IN): number => {
  const p = zonedParts(new Date(at), zone);
  return p.hour * 60 + p.minute;
};

describe("minutes past midnight on the zone's clock", () => {
  it("reads 06:45 in India from 01:15 UTC and 17:00 from 11:30 UTC", () => {
    expect(minutesOfDay("2026-08-22T01:15:00.000Z")).toBe(6 * 60 + 45);
    expect(minutesOfDay("2026-08-22T11:30:00.000Z")).toBe(17 * 60);
    expect(minutesOfDay(new Date("2026-08-22T01:15:00.000Z"))).toBe(405);
  });

  it("rolls over at the zone's midnight and never leaves the day", () => {
    expect(minutesOfDay("2026-08-21T18:30:00.000Z")).toBe(0);
    expect(minutesOfDay("2026-08-21T18:29:00.000Z")).toBe(23 * 60 + 59);
    for (let hour = 0; hour < 24; hour += 1) {
      const m = minutesOfDay(`2026-03-15T${String(hour).padStart(2, "0")}:00:00.000Z`);
      expect(m).toBeGreaterThanOrEqual(0);
      expect(m).toBeLessThan(24 * 60);
    }
  });

  it("returns every field with the offset at that instant", () => {
    expect(zonedParts(Date.UTC(2026, 6, 4, 16, 5, 9), "America/New_York")).toEqual({
      date: "2026-07-04", year: 2026, month: 7, day: 4, hour: 12, minute: 5, second: 9, weekday: 6, offsetMinutes: -240,
    });
    expect(zonedParts(new Date("2026-01-01T00:00:00Z"), IN).offsetMinutes).toBe(330);
    expect(() => zonedParts(new Date("garbage"), IN)).toThrow(RangeError);
    expect(() => zonedParts(Number.NaN, IN)).toThrow(RangeError);
  });
});

describe("today belongs to the tenant's zone, not the server's", () => {
  it("calls 02:00 in India today while the UTC date is still yesterday", () => {
    const lateNight = new Date("2026-03-10T20:30:00Z");
    expect(lateNight.toISOString().slice(0, 10)).toBe("2026-03-10"); // the old answer
    expect(todayIn(IN, { now: () => lateNight })).toBe("2026-03-11");
    expect(todayIn(IN, fixedClock("2026-03-11T04:30:00Z"))).toBe("2026-03-11");
    expect(todayIn(IN, fixedClock("2026-03-11T14:30:00Z"))).toBe("2026-03-11");
    expect(todayIn(IN, fixedClock("2025-12-31T19:00:00Z")).slice(0, 4)).toBe("2026");
    expect(todayIn("America/New_York", fixedClock("2026-03-11T03:00:00Z"))).toBe("2026-03-10");
  });

  it("takes the core-ids-utils TestClock and defaults to the system clock", () => {
    const clock = new TestClock(new Date("2026-10-31T18:29:00Z"));
    expect(todayIn(IN, clock)).toBe("2026-10-31");
    clock.advance(60_000);
    expect(todayIn(IN, clock)).toBe("2026-11-01"); // the month picker flips at India's midnight
    expect(todayIn(IN)).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it("a fixed clock hands out fresh Dates and refuses a time without an offset", () => {
    const clock = fixedClock("2026-03-10T20:30:00+05:30");
    clock.now().setUTCFullYear(1999);
    expect(clock.now().toISOString()).toBe("2026-03-10T15:00:00.000Z");
    expect(fixedClock(new Date(0)).now().getTime()).toBe(0);
    expect(fixedClock(86_400_000).now().toISOString()).toBe("1970-01-02T00:00:00.000Z");
    for (const bad of ["2026-03-10T20:30:00", "2026-03-10", "tomorrow", "2026-02-30T00:00:00Z"]) expect(() => fixedClock(bad), bad).toThrow(RangeError);
    expect(() => fixedClock(Number.NaN)).toThrow(RangeError);
  });
});

describe("time zone names", () => {
  it("[INV-core-time-6] an unknown, empty or missing zone throws RangeError and never falls back to UTC or the server zone", () => {
    expect(assertTimeZone("Asia/Kolkata")).toBe("Asia/Kolkata");
    expect(assertTimeZone("UTC")).toBe("UTC");
    for (const bad of ["Mars/Olympus", "", "   ", "Asia/Kolkatta", undefined, null, 330]) {
      expect(() => assertTimeZone(bad), String(bad)).toThrow(RangeError);
      expect(() => zonedParts(new Date(0), bad as string), String(bad)).toThrow(RangeError);
      expect(() => todayIn(bad as string, fixedClock("2026-01-01T00:00:00Z")), String(bad)).toThrow(RangeError);
      expect(() => zonedTimeToUtc("2026-01-01", "10:00", bad as string), String(bad)).toThrow(RangeError);
      expect(() => parseZonedInput("2026-01-01T10:00", bad as string), String(bad)).toThrow(RangeError);
    }
  });
});

describe("quiet hours", () => {
  it("[INV-core-time-4] a window that wraps midnight is quiet late at night and early in the morning, and only then", () => {
    const night = { from: "21:00", to: "07:00" };
    const at = (wall: string): Date => zonedTimeToUtc("2026-03-11", wall, IN);
    expect(inQuietHours(at("21:00"), IN, night)).toBe(true);
    expect(inQuietHours(at("23:59"), IN, night)).toBe(true);
    expect(inQuietHours(at("00:00"), IN, night)).toBe(true);
    expect(inQuietHours(at("06:59"), IN, night)).toBe(true);
    expect(inQuietHours(at("07:00"), IN, night)).toBe(false);
    expect(inQuietHours(at("12:00"), IN, night)).toBe(false);
    expect(inQuietHours(at("20:59"), IN, night)).toBe(false);
    const lunch = { from: "13:00", to: "14:00" };
    expect(inQuietHours(at("13:30"), IN, lunch)).toBe(true);
    expect(inQuietHours(at("14:00"), IN, lunch)).toBe(false);
    expect(inQuietHours(at("03:00"), IN, { from: "09:00", to: "09:00" })).toBe(false); // equal ends: none
    expect(() => inQuietHours(at("03:00"), IN, { from: "9pm", to: "07:00" })).toThrow(RangeError);
    expect(() => inQuietHours(at("03:00"), IN, { from: "24:00", to: "07:00" })).toThrow(RangeError);
  });
});

describe("form dates are wall time in the tenant's zone", () => {
  it("[INV-core-time-8] a bare datetime-local value is read in the given zone and round-trips under any server zone", () => {
    const iso = (v: string): string | null => parseZonedInput(v, IN)?.toISOString() ?? null;
    for (const zone of ["UTC", "Asia/Dubai", "America/New_York", "Asia/Kolkata"]) {
      vi.stubEnv("TZ", zone);
      expect(iso("2026-12-12T20:00"), zone).toBe("2026-12-12T14:30:00.000Z");
      expect(iso("2026-12-12T20:00:30"), zone).toBe("2026-12-12T14:30:30.000Z");
      expect(iso("2026-12-13T01:00"), zone).toBe("2026-12-12T19:30:00.000Z");
      for (const v of ["2026-12-12T20:00", "2026-03-01T00:15", "2027-01-01T23:59"]) {
        const at = parseZonedInput(v, IN);
        expect(at && toZonedInputValue(at, IN), `${v} under ${zone}`).toBe(v);
      }
      expect(toZonedInputValue(new Date("2026-12-12T15:30:00Z"), IN), zone).toBe("2026-12-12T21:00");
    }
  });

  it("an explicit Z or offset is respected, junk and impossible values are null", () => {
    const iso = (v: unknown): string | null => parseZonedInput(v, IN)?.toISOString() ?? null;
    expect(iso("2026-12-12T14:30:00.000Z")).toBe("2026-12-12T14:30:00.000Z");
    expect(iso("2026-12-12T20:00+04:00")).toBe("2026-12-12T16:00:00.000Z");
    expect(iso("2026-12-12T20:00-05:30")).toBe("2026-12-13T01:30:00.000Z");
    expect(iso(" 2026-12-12T20:00 ")).toBe("2026-12-12T14:30:00.000Z");
    expect(iso("2026-12-12T20:00:00.5Z")).toBe("2026-12-12T20:00:00.500Z");
    for (const junk of ["", "tomorrow", "2026-12-12", "2026-02-30T10:00", "2026-12-12T24:00", "2026-12-12T20:60", "2026-12-12T20:00+25:00", undefined, 5]) {
      expect(iso(junk), String(junk)).toBeNull();
    }
  });

  it("a wall time builds its instant in any zone; a malformed time throws instead of an Invalid Date", () => {
    expect(zonedTimeToUtc("2026-08-10", "10:00:00", IN).toISOString()).toBe("2026-08-10T04:30:00.000Z");
    expect(zonedTimeToUtc("2026-08-10", "10:00", "UTC").toISOString()).toBe("2026-08-10T10:00:00.000Z");
    expect(zonedTimeToUtc("0050-06-01", "00:00", "UTC").toISOString()).toBe("0050-06-01T00:00:00.000Z");
    expect(startOfDayUtc("2026-03-11", "Asia/Kathmandu").toISOString()).toBe("2026-03-10T18:15:00.000Z");
    for (const bad of ["25:00", "10", "10:00 am", "", "1:00"]) expect(() => zonedTimeToUtc("2026-08-10", bad, IN), bad).toThrow(RangeError);
    expect(() => zonedTimeToUtc("2026-08-32", "10:00", IN)).toThrow(RangeError);
  });
});
