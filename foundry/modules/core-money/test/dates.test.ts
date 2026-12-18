import { describe, expect, it, vi } from "vitest";
import { createFormatter } from "../src/index";

const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;

/** Everything a page prints for a fixed set of inputs: the battery the server-zone check compares. */
function battery(): string[] {
  const india = createFormatter();
  const ny = createFormatter({ locale: "en-US", currency: "USD", timeZone: "America/New_York" });
  const london = createFormatter({ locale: "en-GB", currency: "GBP", timeZone: "Europe/London" });
  const instant = "2026-09-24T19:00:00Z"; // 00:30 on the 25th in India, 15:00 on the 24th in New York
  const out: string[] = [];
  for (const f of [india, ny, london]) {
    out.push(f.date("2026-09-24"), f.date(instant), f.time(instant), f.dateTime(instant), f.date(instant, "long"));
    out.push(f.date(Date.UTC(2026, 2, 29, 0, 30)), f.time(new Date(Date.UTC(2026, 9, 25, 0, 59))), f.dateRange("2026-12-30", "2027-01-02"));
    out.push(f.relative(Date.UTC(2026, 0, 1), Date.UTC(2026, 0, 3)), f.money(123456789));
  }
  return out;
}

describe("dates", () => {
  it("prints a calendar date as it is, in any zone, and an instant in the formatter's zone", () => {
    const f = createFormatter();
    expect(f.date("2026-09-24")).toBe("24 Sep 2026");
    expect(f.date("2026-09-24", "short")).toBe("24/09/2026");
    expect(f.date("2026-09-24", "long")).toBe("Thursday, 24 September 2026");
    expect(f.date("2026-09-24", "iso")).toBe("2026-09-24");
    expect(f.date("2026-09-24", "day-month")).toBe("24 Sep");
    expect(f.date("2026-09-24", "month-year")).toBe("Sep 2026");
    expect(f.date("2026-09-24", "weekday")).toBe("Thu, 24 Sep");
    expect(f.date("2026-09-24T19:00:00Z")).toBe("25 Sep 2026");
    expect(f.time("2026-09-24T12:30:00Z")).toBe("6:00 pm");
    expect(f.time("2026-09-24T06:30:00Z")).toBe("12:00 pm");
    expect(f.time("2026-09-24T18:30:00Z")).toBe("12:00 am");
    expect(f.dateTime("2026-09-24T12:30:00+05:30")).toBe("24 Sep 2026, 12:30 pm");
    expect(f.dateTime("2026-09-24")).toBe("24 Sep 2026");
    expect(f.time("2026-09-24")).toBe("\u2014"); // a calendar day has no time
  });

  it("follows the locale's order and clock", () => {
    const ny = createFormatter({ locale: "en-US", currency: "USD", timeZone: "America/New_York" });
    expect(ny.date("2026-09-24")).toBe("Sep 24, 2026");
    expect(ny.date("2026-09-24", "short")).toBe("09/24/2026");
    expect(ny.date("2026-09-24", "long")).toBe("Thursday, September 24, 2026");
    expect(ny.time("2026-09-24T12:30:00Z")).toBe("8:30 AM");
    const london = createFormatter({ locale: "en-GB", currency: "GBP", timeZone: "Europe/London" });
    expect(london.time("2026-09-24T12:30:00Z")).toBe("13:30");
  });

  it("refuses text without an offset, an invalid date and a year outside 0001-9999", () => {
    const f = createFormatter();
    for (const bad of ["2026-09-24T10:00", "24/09/2026", "2026-02-30", "", "soon", Number.NaN, new Date(Number.NaN), 8.64e15]) {
      expect(f.date(bad), String(bad)).toBe("\u2014");
    }
    expect(f.date(null)).toBe("\u2014");
    expect(f.dateRange("2026-01-01", "nope")).toBe("\u2014");
  });

  it("joins a date range with one shared month and year where it can", () => {
    const f = createFormatter();
    expect(f.dateRange("2026-11-12", "2026-11-14")).toBe("12\u201314 Nov 2026");
    expect(f.dateRange("2026-11-28", "2026-12-02")).toBe("28 Nov \u2013 2 Dec 2026");
    expect(f.dateRange("2026-12-30", "2027-01-02")).toBe("30 Dec 2026 \u2013 2 Jan 2027");
    expect(f.dateRange("2026-11-12", "2026-11-12")).toBe("12 Nov 2026");
    const ny = createFormatter({ locale: "en-US", currency: "USD", timeZone: "America/New_York" });
    expect(ny.dateRange("2026-11-12", "2026-11-14")).toBe("Nov 12\u201314, 2026");
    expect(ny.dateRange("2026-11-28", "2026-12-02")).toBe("Nov 28 \u2013 Dec 2, 2026");
    expect(ny.dateRange("2026-12-30", "2027-01-02")).toBe("Dec 30, 2026 \u2013 Jan 2, 2027");
  });

  it("computes relative time against a clock the caller passes", () => {
    const f = createFormatter();
    const now = Date.UTC(2026, 8, 29, 12, 0);
    expect(f.relative(now - 20_000, now)).toBe("just now");
    expect(f.relative(now + 20_000, now)).toBe("in a moment");
    expect(f.relative(now - 5 * MIN, now)).toBe("5m ago");
    expect(f.relative(now + 3 * HOUR + 10 * MIN, now)).toBe("in 3h");
    expect(f.relative(now - 2 * DAY, now)).toBe("2d ago");
    expect(f.relative(now - 40 * DAY, now)).toBe("20 Aug 2026");
    expect(f.relative("not a date", now)).toBe("\u2014");
    // Rounded at the unit before the unit is chosen: never "60m ago" or "24h ago".
    expect(f.relative(now - 59.7 * MIN, now)).toBe("1h ago");
    expect(f.relative(now + 59.5 * MIN, now)).toBe("in 1h");
    expect(f.relative(now - 59.4 * MIN, now)).toBe("59m ago");
    expect(f.relative(now - 23.6 * HOUR, now)).toBe("1d ago");
    expect(f.relative(now - 23.4 * HOUR, now)).toBe("23h ago");
  });

  it("writes durations as the largest unit and the next one when it is not zero", () => {
    const f = createFormatter();
    expect(f.duration(42_000)).toBe("42s");
    expect(f.duration(3 * MIN)).toBe("3m");
    expect(f.duration(125 * MIN)).toBe("2h 5m");
    expect(f.duration(27 * HOUR)).toBe("1d 3h");
    expect(f.duration(5 * MIN + 30_000)).toBe("5m 30s");
    expect(f.duration(0)).toBe("0s");
    expect(f.duration(-90_000)).toBe("-1m 30s");
    expect(f.duration(Number.NaN)).toBe("\u2014");
    expect(f.duration(DAY + 5 * MIN)).toBe("1d"); // 1d 0h 5m: the zero hour ends it, the minutes are cut
    expect(f.duration(HOUR + 30_000)).toBe("1h");
  });
});

describe("the server's zone", () => {
  it("[INV-core-money-16] every date, time and amount reads the same whatever zone the server runs in", () => {
    vi.stubEnv("TZ", "UTC");
    const reference = battery();
    for (const zone of ["Asia/Kolkata", "America/New_York", "Pacific/Kiritimati", "Etc/GMT+12"]) {
      vi.stubEnv("TZ", zone);
      const probe = new Date(Date.UTC(2026, 6, 1, 12, 0));
      expect(probe.getTimezoneOffset(), `TZ=${zone} reached Date`).not.toBe(0); // the switch is real
      expect(battery(), `server in ${zone}`).toEqual(reference);
    }
    expect(reference.slice(0, 5)).toEqual(["24 Sep 2026", "25 Sep 2026", "12:30 am", "25 Sep 2026, 12:30 am", "Friday, 25 September 2026"]);
  });
});

describe("a language other than English", () => {
  it("takes names and separators from Intl once, pinned here because ICU output changes between versions", () => {
    const de = createFormatter({ locale: "de-DE", currency: "EUR", timeZone: "Europe/Berlin" });
    expect(de.money(123456789)).toBe("\u20AC1.234.567,89");
    expect(de.number(1234.5, { decimals: 1 })).toBe("1.234,5");
    expect(de.date("2026-09-24", "long")).toBe("Donnerstag, 24 September 2026");
    expect(de.date("2026-09-24", "short")).toBe("24/09/2026");
    expect(de.time("2026-09-24T12:30:00Z")).toBe("14:30");
  });
});
