// DST fixtures for four zones: US spring-forward and fall-back (New York), UK fall-back and spring-forward (London),
// a half-hour shift (Lord Howe Island) and a zone without DST at a half-hour offset (India).
import { describe, expect, it } from "vitest";
import { endOfDayUtc, startOfDayUtc, zonedParts, zonedTimeToUtc } from "../src/index";

const iso = (date: string, time: string, zone: string): string => zonedTimeToUtc(date, time, zone).toISOString();
const hoursIn = (date: string, zone: string): number =>
  (endOfDayUtc(date, zone).getTime() - startOfDayUtc(date, zone).getTime()) / 3_600_000;

describe("DST fixtures", () => {
  it("[INV-core-time-5] a skipped wall time moves forward by the gap and a repeated one is the earlier instant, in four zones", () => {
    // New York, 8 March 2026: 02:00 EST jumps to 03:00 EDT.
    expect(iso("2026-03-08", "01:59", "America/New_York")).toBe("2026-03-08T06:59:00.000Z");
    expect(iso("2026-03-08", "02:30", "America/New_York")).toBe("2026-03-08T07:30:00.000Z"); // reads 03:30 EDT
    expect(iso("2026-03-08", "03:00", "America/New_York")).toBe("2026-03-08T07:00:00.000Z");
    // New York, 1 November 2026: 02:00 EDT falls back to 01:00 EST; 01:30 happens twice.
    expect(iso("2026-11-01", "01:30", "America/New_York")).toBe("2026-11-01T05:30:00.000Z");
    expect(iso("2026-11-01", "02:00", "America/New_York")).toBe("2026-11-01T07:00:00.000Z");
    // London, 25 October 2026: 02:00 BST falls back to 01:00 GMT; 29 March 2026: 01:00 GMT jumps to 02:00 BST.
    expect(iso("2026-10-25", "01:30", "Europe/London")).toBe("2026-10-25T00:30:00.000Z");
    expect(iso("2026-03-29", "01:30", "Europe/London")).toBe("2026-03-29T01:30:00.000Z"); // reads 02:30 BST
    // Lord Howe, 4 October 2026: 02:00 (+10:30) jumps to 02:30 (+11); 5 April 2026: 02:00 (+11) falls back to 01:30.
    expect(iso("2026-10-04", "02:15", "Australia/Lord_Howe")).toBe("2026-10-03T15:45:00.000Z"); // reads 02:45
    expect(iso("2026-04-05", "01:45", "Australia/Lord_Howe")).toBe("2026-04-04T14:45:00.000Z"); // first of two 01:45s
    expect(iso("2026-04-05", "02:00", "Australia/Lord_Howe")).toBe("2026-04-04T15:30:00.000Z");
    // India: no DST, so every wall time is exactly 5h30 ahead, all year.
    expect(iso("2026-03-08", "02:30", "Asia/Kolkata")).toBe("2026-03-07T21:00:00.000Z");
    expect(iso("2026-11-01", "01:30", "Asia/Kolkata")).toBe("2026-10-31T20:00:00.000Z");
  });

  it("days around a change are 23, 23.5, 24.5 or 25 hours long and stay contiguous", () => {
    expect(hoursIn("2026-03-08", "America/New_York")).toBe(23);
    expect(hoursIn("2026-11-01", "America/New_York")).toBe(25);
    expect(hoursIn("2026-03-29", "Europe/London")).toBe(23);
    expect(hoursIn("2026-10-25", "Europe/London")).toBe(25);
    expect(hoursIn("2026-10-04", "Australia/Lord_Howe")).toBe(23.5);
    expect(hoursIn("2026-04-05", "Australia/Lord_Howe")).toBe(24.5);
    expect(hoursIn("2026-03-08", "Asia/Kolkata")).toBe(24);
    expect(endOfDayUtc("2026-03-07", "America/New_York").getTime()).toBe(startOfDayUtc("2026-03-08", "America/New_York").getTime());
    expect(startOfDayUtc("2026-11-01", "America/New_York").toISOString()).toBe("2026-11-01T04:00:00.000Z");
  });

  it("offsets on either side of each change", () => {
    const off = (at: string, zone: string): number => zonedParts(new Date(at), zone).offsetMinutes;
    expect([off("2026-03-08T06:59:00Z", "America/New_York"), off("2026-03-08T07:00:00Z", "America/New_York")]).toEqual([-300, -240]);
    expect([off("2026-10-25T00:59:00Z", "Europe/London"), off("2026-10-25T01:00:00Z", "Europe/London")]).toEqual([60, 0]);
    expect([off("2026-10-03T15:29:00Z", "Australia/Lord_Howe"), off("2026-10-03T15:30:00Z", "Australia/Lord_Howe")]).toEqual([630, 660]);
    expect(off("2026-07-01T00:00:00Z", "Asia/Kolkata")).toBe(330);
  });
});
