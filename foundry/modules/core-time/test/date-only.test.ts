import { describe, expect, it, vi } from "vitest";
import {
  academicYear,
  addDays,
  addMonths,
  dateOnly,
  diffDays,
  endOfMonth,
  fiscalYear,
  isoWeek,
  parseDateOnly,
  rangesOverlap,
  tryParseDateOnly,
  type DateOnly,
} from "../src/index";
import { daysInMonth, fromEpochDay, isoWeekday, toEpochDay } from "../src/date-only";

const d = (s: string): DateOnly => parseDateOnly(s);

describe("parsing a calendar date", () => {
  it("[INV-core-time-7] only a real YYYY-MM-DD date parses: signs, suffixes, impossible days and non-strings are refused", () => {
    for (const ok of ["2026-04-01", "2024-02-29", "2000-02-29", "0001-01-01", "9999-12-31"]) expect(tryParseDateOnly(ok)).toBe(ok);
    const bad: unknown[] = [
      "2026-02-29", "1900-02-29", "2026-02-31", "2026-04-31", "2026-13-01", "2026-00-10", "2026-01-00", "0000-01-01",
      "-2026-11-01", "+2026-11-01", "2026-12-05-x", "2026-4-1", " 2026-04-01", "2026-04-01T00:00", "", "2026-04-01\n",
      20260401, null, undefined, new Date(0), ["2026-04-01"],
    ];
    for (const v of bad) {
      expect(tryParseDateOnly(v), String(v)).toBeNull();
      expect(() => parseDateOnly(v), String(v)).toThrow(RangeError);
    }
  });

  it("an error message echoes at most a short prefix of the input", () => {
    expect(() => parseDateOnly("x".repeat(10_000))).toThrow(/^invalid date "x{40}"/);
  });

  it("builds dates from parts and refuses to roll an impossible day over", () => {
    expect(dateOnly(2026, 3, 5)).toBe("2026-03-05");
    expect(dateOnly(7, 1, 1)).toBe("0007-01-01");
    expect(() => dateOnly(2026, 2, 31)).toThrow(RangeError);
    expect(() => dateOnly(2026, 1.5, 1)).toThrow(RangeError);
    expect(() => dateOnly(10_000, 1, 1)).toThrow(RangeError);
    expect(daysInMonth(2028, 2)).toBe(29);
    expect(daysInMonth(2026, 11)).toBe(30);
    expect(() => daysInMonth(2026, 13)).toThrow(RangeError);
  });
});

describe("epoch-day arithmetic", () => {
  it("converts to and from epoch days at the known anchors", () => {
    expect(toEpochDay(d("1970-01-01"))).toBe(0);
    expect(toEpochDay(d("1970-01-02"))).toBe(1);
    expect(toEpochDay(d("1969-12-31"))).toBe(-1);
    expect(fromEpochDay(toEpochDay(d("2026-09-24")))).toBe("2026-09-24");
    expect(toEpochDay(d("2000-03-01")) - toEpochDay(d("2000-02-28"))).toBe(2);
    expect(fromEpochDay(-719162)).toBe("0001-01-01");
    expect(() => fromEpochDay(-719163)).toThrow(RangeError);
    expect(() => fromEpochDay(0.5)).toThrow(RangeError);
  });

  it("round-trips every 37th day across four centuries and addDays inverts diffDays", () => {
    for (let day = -60_000; day <= 60_000; day += 37) {
      const date = fromEpochDay(day);
      expect(toEpochDay(date)).toBe(day);
      const n = (day % 900) - 450;
      expect(diffDays(date, addDays(date, n))).toBe(n);
    }
  });

  it("adds and subtracts days over month, year and leap boundaries", () => {
    expect(addDays(d("2026-03-31"), 1)).toBe("2026-04-01");
    expect(addDays(d("2024-02-28"), 1)).toBe("2024-02-29");
    expect(addDays(d("2026-01-01"), -1)).toBe("2025-12-31");
    expect(diffDays(d("2026-04-01"), d("2026-04-11"))).toBe(10);
    expect(diffDays(d("2026-04-11"), d("2026-04-01"))).toBe(-10);
    expect(diffDays(d("2026-04-11"), d("2026-04-11"))).toBe(0);
    expect(() => addDays(d("2026-01-01"), 1.5)).toThrow(RangeError);
    expect(() => addDays("2026-02-30" as DateOnly, 1)).toThrow(RangeError);
  });

  it("[INV-core-time-9] adding months clamps the day to the target month and never rolls into the next", () => {
    expect(addMonths(d("2026-01-31"), 1)).toBe("2026-02-28");
    expect(addMonths(d("2024-01-31"), 1)).toBe("2024-02-29");
    expect(addMonths(d("2026-03-31"), -1)).toBe("2026-02-28");
    expect(addMonths(d("2026-12-15"), 1)).toBe("2027-01-15");
    expect(addMonths(d("2026-01-15"), -1)).toBe("2025-12-15");
    expect(addMonths(d("2024-02-29"), 12)).toBe("2025-02-28"); // a yearly date on 29 Feb is kept on the 28th
    expect(addMonths(d("2024-02-29"), 48)).toBe("2028-02-29");
    expect(() => addMonths(d("9999-12-01"), 1)).toThrow(RangeError);
    expect(endOfMonth(d("2026-02-10"))).toBe("2026-02-28");
    expect(endOfMonth(d("2028-02-10"))).toBe("2028-02-29");
  });

  it("ISO weeks and weekdays, including weeks that belong to the neighbouring year", () => {
    expect(isoWeekday(d("1970-01-01"))).toBe(4);
    expect(isoWeekday(d("2026-03-15"))).toBe(7);
    expect(isoWeek(d("2026-01-01"))).toEqual({ year: 2026, week: 1, weekday: 4 });
    expect(isoWeek(d("2021-01-03"))).toEqual({ year: 2020, week: 53, weekday: 7 });
    expect(isoWeek(d("2024-12-30"))).toEqual({ year: 2025, week: 1, weekday: 1 });
    expect(isoWeek(d("2026-12-31"))).toEqual({ year: 2026, week: 53, weekday: 4 });
  });
});

describe("financial and academic years", () => {
  it("labels financial years with an April start by default", () => {
    expect(fiscalYear(d("2026-04-01"))).toEqual({ startYear: 2026, label: "2026-27", from: "2026-04-01", to: "2027-03-31" });
    expect(fiscalYear(d("2027-03-31")).label).toBe("2026-27");
    expect(fiscalYear(d("2026-03-31")).label).toBe("2025-26");
    expect(fiscalYear(d("1999-06-01")).label).toBe("1999-00");
    expect(fiscalYear(d("2026-01-15")).startYear).toBe(2025);
  });

  it("takes other start months, a calendar-year label for January", () => {
    expect(fiscalYear(d("2026-05-01"), { startMonth: 1 })).toEqual({ startYear: 2026, label: "2026", from: "2026-01-01", to: "2026-12-31" });
    expect(fiscalYear(d("2026-06-30"), { startMonth: 7 }).label).toBe("2025-26");
    expect(fiscalYear(d("2026-07-01"), { startMonth: 7 }).to).toBe("2027-06-30");
    expect(academicYear(d("2026-08-15"), { startMonth: 6 }).label).toBe("2026-27");
    expect(academicYear(d("2027-02-15"), { startMonth: 4 }).label).toBe("2026-27");
    expect(academicYear(d("2026-05-31"), { startMonth: 6 })).toEqual({ startYear: 2025, label: "2025-26", from: "2025-06-01", to: "2026-05-31" });
    for (const bad of [0, 13, 4.5]) expect(() => fiscalYear(d("2026-01-01"), { startMonth: bad })).toThrow(RangeError);
    expect(() => fiscalYear(d("0001-02-01"))).toThrow(/that year span leaves years 0001-9999/);
    expect(() => fiscalYear(d("9999-05-01"))).toThrow(/that year span leaves years 0001-9999/);
    expect(fiscalYear(d("9999-03-01")).to).toBe("9999-03-31");
    expect(fiscalYear(d("9999-05-01"), { startMonth: 1 }).to).toBe("9999-12-31");
    expect(fiscalYear(d("0001-04-01")).label).toBe("0001-02");
  });

  it("every date lies inside its own year span", () => {
    for (let day = 18_000; day < 22_000; day += 11) {
      const date = fromEpochDay(day);
      for (const startMonth of [1, 4, 6, 7]) {
        const span = fiscalYear(date, { startMonth });
        expect(span.from <= date && date <= span.to).toBe(true);
        expect(fiscalYear(span.to, { startMonth }).label).toBe(span.label);
      }
    }
  });
});

describe("stays are half-open ranges of nights", () => {
  it("[INV-core-time-2] check-out is exclusive (same-day turnover is free) and night counts ignore the server zone and DST", () => {
    const stay = { from: d("2026-11-10"), to: d("2026-11-12") };
    expect(rangesOverlap(stay, { from: d("2026-11-12"), to: d("2026-11-14") })).toBe(false);
    expect(rangesOverlap(stay, { from: d("2026-11-08"), to: d("2026-11-10") })).toBe(false);
    expect(rangesOverlap(stay, { from: d("2026-11-11"), to: d("2026-11-12") })).toBe(true);
    expect(rangesOverlap(stay, { from: d("2026-11-01"), to: d("2026-11-30") })).toBe(true);
    expect(rangesOverlap(stay, { from: d("2026-11-11"), to: d("2026-11-11") })).toBe(false); // empty range
    expect(rangesOverlap(stay, { from: d("2026-11-13"), to: d("2026-11-09") })).toBe(false); // inverted range
    expect(() => rangesOverlap(stay, { from: "2026-11-31" as DateOnly, to: d("2026-12-02") })).toThrow(RangeError);
    for (const zone of ["UTC", "America/New_York", "Europe/London", "Asia/Kolkata", "Pacific/Kiritimati"]) {
      vi.stubEnv("TZ", zone);
      expect(diffDays(d("2026-03-07"), d("2026-03-09")), zone).toBe(2); // spans the US spring-forward day
      expect(diffDays(d("2026-10-24"), d("2026-10-26")), zone).toBe(2); // spans the UK fall-back day
      expect(parseDateOnly("2026-11-01"), zone).toBe("2026-11-01");
      expect(addDays(d("2026-03-08"), 1), zone).toBe("2026-03-09");
    }
  });
});
