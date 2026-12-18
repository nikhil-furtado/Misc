// Dates and times as text. A DateOnly ("2026-09-24") is a calendar day and is printed as it is, in any zone; an
// instant (a Date, epoch milliseconds, or ISO text WITH Z or an offset) is read in the formatter's zone through
// core-time. Text without an offset is refused (it would be read in the server's zone): the caller gets the empty mark.
import { isoWeek, tryParseDateOnly, zonedParts } from "../../core-time/src";
import type { LocaleProfile } from "./locale";

export type DateInput = Date | number | string;
export type DateStyle = "short" | "medium" | "long" | "iso" | "day-month" | "month-year" | "weekday";

export interface CalendarParts {
  readonly date: string;
  readonly year: number;
  readonly month: number;
  readonly day: number;
  readonly weekday: number; // 1 = Monday .. 7 = Sunday
  readonly hour: number;
  readonly minute: number;
  readonly hasTime: boolean;
}

const INSTANT_TEXT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,9})?)?(?:Z|[+-]\d{2}:?\d{2})$/i;

/** Milliseconds of an instant input, or null (invalid Date, non-finite number, text without an offset). */
export function instantOf(value: unknown): number | null {
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value.getTime();
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  if (typeof value === "string" && INSTANT_TEXT.test(value.trim())) {
    const ms = Date.parse(value.trim());
    return Number.isNaN(ms) ? null : ms;
  }
  return null;
}

export function readCalendar(value: unknown, timeZone: string): CalendarParts | null {
  if (typeof value === "string") {
    const d = tryParseDateOnly(value.trim());
    if (d) {
      const [y = 0, m = 0, day = 0] = d.split("-").map(Number);
      return { date: d, year: y, month: m, day, weekday: isoWeek(d).weekday, hour: 0, minute: 0, hasTime: false };
    }
  }
  const ms = instantOf(value);
  if (ms === null) return null;
  try {
    const p = zonedParts(ms, timeZone);
    return { date: p.date, year: p.year, month: p.month, day: p.day, weekday: p.weekday, hour: p.hour, minute: p.minute, hasTime: true };
  } catch {
    return null; // outside years 0001-9999 in this zone
  }
}

const two = (n: number): string => String(n).padStart(2, "0");

export function dateText(p: CalendarParts, style: DateStyle, lp: LocaleProfile): string {
  const mon = lp.monthsShort[p.month - 1] ?? "";
  const mdy = lp.order === "mdy";
  switch (style) {
    case "iso":
      return p.date;
    case "short":
      return mdy ? `${two(p.month)}/${two(p.day)}/${p.year}` : `${two(p.day)}/${two(p.month)}/${p.year}`;
    case "long": {
      const wd = lp.weekdays[p.weekday - 1] ?? "";
      const month = lp.months[p.month - 1] ?? "";
      return mdy ? `${wd}, ${month} ${p.day}, ${p.year}` : `${wd}, ${p.day} ${month} ${p.year}`;
    }
    case "day-month":
      return mdy ? `${mon} ${p.day}` : `${p.day} ${mon}`;
    case "month-year":
      return `${mon} ${p.year}`;
    case "weekday": {
      const wd = lp.weekdaysShort[p.weekday - 1] ?? "";
      return mdy ? `${wd}, ${mon} ${p.day}` : `${wd}, ${p.day} ${mon}`;
    }
    default:
      return mdy ? `${mon} ${p.day}, ${p.year}` : `${p.day} ${mon} ${p.year}`;
  }
}

export function timeText(p: CalendarParts, lp: LocaleProfile): string {
  if (!lp.hour12) return `${two(p.hour)}:${two(p.minute)}`;
  const h12 = p.hour % 12 === 0 ? 12 : p.hour % 12;
  return `${h12}:${two(p.minute)} ${p.hour >= 12 ? lp.ampm[1] : lp.ampm[0]}`;
}

/** "12–14 Nov 2026", "28 Nov – 2 Dec 2026", "30 Dec 2026 – 2 Jan 2027" (month first for mdy locales). */
export function rangeText(a: CalendarParts, b: CalendarParts, lp: LocaleProfile): string {
  const ma = lp.monthsShort[a.month - 1] ?? "";
  const mb = lp.monthsShort[b.month - 1] ?? "";
  if (a.date === b.date) return dateText(a, "medium", lp);
  if (lp.order === "mdy") {
    if (a.year === b.year && a.month === b.month) return `${ma} ${a.day}\u2013${b.day}, ${b.year}`;
    if (a.year === b.year) return `${ma} ${a.day} \u2013 ${mb} ${b.day}, ${b.year}`;
    return `${ma} ${a.day}, ${a.year} \u2013 ${mb} ${b.day}, ${b.year}`;
  }
  if (a.year === b.year && a.month === b.month) return `${a.day}\u2013${b.day} ${mb} ${b.year}`;
  if (a.year === b.year) return `${a.day} ${ma} \u2013 ${b.day} ${mb} ${b.year}`;
  return `${a.day} ${ma} ${a.year} \u2013 ${b.day} ${mb} ${b.year}`;
}

/**
 * "1d 4h", "2h 5m", "5m 30s", "45s", "0s": the largest unit and the one just below it, dropped when it is zero (1d 0h
 * 5m is "1d"; smaller units are cut, not rounded). The input is rounded to the second first.
 */
export function durationText(ms: number): string | null {
  if (!Number.isFinite(ms)) return null;
  let s = Math.round(Math.abs(ms) / 1000);
  const units: readonly [number, string][] = [[86_400, "d"], [3_600, "h"], [60, "m"], [1, "s"]];
  const parts: string[] = [];
  for (const [size, label] of units) {
    const n = Math.floor(s / size);
    s -= n * size;
    if (n > 0 && parts.length < 2) parts.push(`${n}${label}`);
    else if (parts.length > 0) break;
  }
  if (parts.length === 0) return "0s";
  return `${ms < 0 ? "-" : ""}${parts.join(" ")}`;
}

/** "just now", "5m ago", "3h ago", "2d ago", "in 4d"; null beyond 30 days (the caller prints the date). */
export function relativeText(ms: number, nowMs: number): string | null {
  const diff = Math.round((nowMs - ms) / 1000);
  const future = diff < 0;
  const s = Math.abs(diff);
  const fmt = (n: number, unit: string): string => (future ? `in ${n}${unit}` : `${n}${unit} ago`);
  if (s < 45) return future ? "in a moment" : "just now";
  // Round at the current unit before choosing it, so 59.5 minutes is "1h ago" and 23.6 hours "1d ago", never 60m / 24h.
  const minutes = Math.max(1, Math.round(s / 60));
  if (minutes < 60) return fmt(minutes, "m");
  const hours = Math.round(s / 3600);
  if (hours < 24) return fmt(hours, "h");
  if (s < 30 * 86_400) return fmt(Math.round(s / 86_400), "d");
  return null;
}
