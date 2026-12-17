// Instants read in a named IANA zone. Every calendar field comes from Intl with an explicit timeZone, never from the
// server's local getters, so a server in UTC and a business in another zone always agree. Unknown zones throw.
// Type-only import: a value import of core-ids-utils would pull node:crypto into a browser bundle (test/client-safe).
import type { Clock } from "../../core-ids-utils/src";
import { addDays, civilDay, dateOnly, isoWeekday, parseDateOnly, toEpochDay, tryParseDateOnly, type DateOnly } from "./date-only";

/** What an instant reads as on a wall clock in a zone. weekday: 1 = Monday ... 7 = Sunday. */
export interface ZonedParts {
  readonly date: DateOnly;
  readonly year: number;
  readonly month: number;
  readonly day: number;
  readonly hour: number;
  readonly minute: number;
  readonly second: number;
  readonly weekday: number;
  /** Minutes east of UTC (330 in India, -240/-300 in New York); a historic offset with seconds is rounded here only. */
  readonly offsetMinutes: number;
}

const formatters = new Map<string, Intl.DateTimeFormat>();

function formatter(timeZone: unknown): Intl.DateTimeFormat {
  if (typeof timeZone !== "string" || timeZone.trim() === "") throw new RangeError("a time zone name is required");
  const cached = formatters.get(timeZone);
  if (cached) return cached;
  let made: Intl.DateTimeFormat;
  try {
    made = new Intl.DateTimeFormat("en-US", {
      timeZone, hourCycle: "h23", era: "short", year: "numeric", month: "numeric", day: "numeric",
      hour: "numeric", minute: "numeric", second: "numeric",
    });
  } catch {
    throw new RangeError(`unknown time zone ${JSON.stringify(timeZone.slice(0, 64))}`);
  }
  if (formatters.size >= 512) formatters.clear();
  formatters.set(timeZone, made);
  return made;
}

/** Throws RangeError unless timeZone is an IANA zone this runtime knows. Call it where a tenant's zone is saved. */
export function assertTimeZone(timeZone: unknown): string {
  formatter(timeZone);
  return timeZone as string;
}

function instantMs(at: Date | number): number {
  const t = at instanceof Date ? at.getTime() : at;
  if (typeof t !== "number" || !Number.isFinite(t)) throw new RangeError("a valid instant is required");
  return t;
}

/** [year, month, day, hour, minute, second] of an instant on the zone's wall clock; year 0 is 1 BC. */
function readParts(t: number, timeZone: string): number[] {
  return fieldsOf(formatter(timeZone).formatToParts(t));
}

function fieldsOf(parts: Intl.DateTimeFormatPart[]): number[] {
  const get = (type: string): number => Number(parts.find((p) => p.type === type)?.value);
  const bc = /^B/.test(parts.find((p) => p.type === "era")?.value ?? "");
  return [bc ? 1 - get("year") : get("year"), get("month"), get("day"), get("hour") % 24, get("minute"), get("second")];
}

const DAY_MS = 86_400_000;
const wallMs = (d: DateOnly, h: number, m: number, s: number, ms = 0): number =>
  toEpochDay(d) * DAY_MS + ((h * 60 + m) * 60 + s) * 1000 + ms;

/** The zone's wall reading of an instant and its exact offset in ms (whole seconds; never rounded). */
function reading(t: number, timeZone: string): { fields: number[]; offsetMs: number } {
  const fields = readParts(t, timeZone);
  const [y = 0, mo = 0, d = 0, h = 0, mi = 0, s = 0] = fields;
  return { fields, offsetMs: civilDay(y, mo, d) * DAY_MS + ((h * 60 + mi) * 60 + s) * 1000 - Math.floor(t / 1000) * 1000 };
}

/** Calendar fields and offset of an instant in a zone; RangeError when it reads outside years 0001-9999 there. */
export function zonedParts(at: Date | number, timeZone: string): ZonedParts {
  const t = instantMs(at);
  const { fields, offsetMs } = reading(t, timeZone);
  const [year = 0, month = 0, day = 0, hour = 0, minute = 0, second = 0] = fields;
  if (!(year >= 1 && year <= 9999)) throw new RangeError("that instant falls outside years 0001-9999 in this zone");
  const date = dateOnly(year, month, day);
  const offsetMinutes = Math.round(offsetMs / 60_000) + 0; // + 0 turns -0 into 0
  return { date, year, month, day, hour, minute, second, weekday: isoWeekday(date), offsetMinutes };
}

/** Today's date in a zone. The clock is required: ctx.clock in app code, systemClock or a TestClock/fixedClock. */
export function todayIn(timeZone: string, clock: Clock): DateOnly {
  return zonedParts(clock.now(), timeZone).date;
}

const INSTANT_TEXT = /(?:Z|[+-]\d{2}:\d{2})$/;

/** Epoch ms of ISO text that carries Z or an offset, else null (bare local text would mean the server's zone). */
export function instantFromText(value: unknown): number | null {
  if (typeof value !== "string" || !INSTANT_TEXT.test(value.trim())) return null;
  return parseZonedInput(value.trim().replace(/(\.\d{3})\d{1,6}(?=Z$|[+-]\d{2}:\d{2}$)/, "$1"), "UTC")?.getTime() ?? null;
}

/** A clock frozen at one instant; every now() is a fresh Date, so a caller mutating it cannot move the clock. Text must
 * carry Z or an offset ('2026-03-10T20:30:00Z'): a bare local time would mean the server's zone. */
export function fixedClock(at: string | Date | number): Clock {
  const t = typeof at === "string" ? instantFromText(at) : at;
  if (t === null) throw new RangeError("fixedClock needs an ISO instant with Z or an offset");
  const ms = instantMs(t);
  return { now: () => new Date(ms) };
}

const TIME_RE = /^([01]\d|2[0-3]):([0-5]\d)(?::([0-5]\d)(?:\.(\d{1,3}))?)?$/;

function clockTime(time: string): { h: number; m: number; s: number; ms: number } {
  const m = typeof time === "string" ? TIME_RE.exec(time) : null;
  if (!m) throw new RangeError("time must be HH:MM or HH:MM:SS (00:00-23:59)");
  return { h: Number(m[1]), m: Number(m[2]), s: Number(m[3] ?? 0), ms: Number((m[4] ?? "0").padEnd(3, "0")) };
}

const offsetAt = (t: number, timeZone: string): number => reading(t, timeZone).offsetMs;

/** The instant a wall-clock date and time happen in a zone. DST is resolved like Temporal's "compatible": a time
 * skipped by a spring-forward moves forward by the gap (02:30 becomes 03:30), a time repeated by a fall-back is the
 * earlier of the two instants. */
export function zonedTimeToUtc(date: DateOnly | string, time: string, timeZone: string): Date {
  const d = parseDateOnly(date);
  const c = clockTime(time);
  const naive = wallMs(d, c.h, c.m, c.s, c.ms);
  const before = offsetAt(naive - DAY_MS, timeZone);
  const after = offsetAt(naive + DAY_MS, timeZone);
  const fits = [before, after].map((o) => naive - o).filter((t) => offsetAt(t, timeZone) === naive - t);
  return new Date(fits.length > 0 ? Math.min(...fits) : naive - before);
}

/** The instant a date begins in a zone (a DST day may be 23 or 25 hours long). */
export function startOfDayUtc(date: DateOnly | string, timeZone: string): Date {
  return zonedTimeToUtc(date, "00:00", timeZone);
}

/** The EXCLUSIVE end of a date in a zone: the next day's start. Query with `at < endOfDayUtc(...)`. */
export function endOfDayUtc(date: DateOnly | string, timeZone: string): Date {
  return startOfDayUtc(addDays(parseDateOnly(date), 1), timeZone);
}

/** Is an instant inside a daily quiet window in a zone? from is inclusive, to exclusive; a window whose start is after
 * its end wraps midnight (21:00-07:00). Equal ends mean no quiet hours. */
export function inQuietHours(at: Date | number, timeZone: string, window: { from: string; to: string }): boolean {
  const { hour, minute } = zonedParts(at, timeZone);
  const now = hour * 60 + minute;
  const [from, to] = [clockTime(window.from), clockTime(window.to)].map((c) => c.h * 60 + c.m) as [number, number];
  return from <= to ? now >= from && now < to : now >= from || now < to;
}

/** 'YYYY-MM-DDTHH:mm' on the zone's wall clock: the value an <input type="datetime-local"> shows. */
export function toZonedInputValue(at: Date | number, timeZone: string): string {
  const p = zonedParts(at, timeZone);
  return `${p.date}T${String(p.hour).padStart(2, "0")}:${String(p.minute).padStart(2, "0")}`;
}

const INPUT_RE = /^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?)(Z|([+-])([01]\d|2[0-3]):([0-5]\d))?$/;

/** Parse a form date. A bare datetime-local value is wall time in timeZone (never the browser's or the server's); a
 * value with Z or an offset is taken as given. Anything else, an impossible date or time included, is null. */
export function parseZonedInput(value: unknown, timeZone: string): Date | null {
  assertTimeZone(timeZone);
  const m = typeof value === "string" ? INPUT_RE.exec(value.trim()) : null;
  const date = m ? tryParseDateOnly(m[1]) : null;
  if (!m || !date || !TIME_RE.test(m[2] ?? "")) return null;
  const time = m[2] ?? "";
  const c = clockTime(time);
  const offset = m[3] === "Z" ? 0 : (m[4] === "-" ? -1 : 1) * (Number(m[5]) * 60 + Number(m[6])) * 60_000;
  const at = m[3] === undefined ? zonedTimeToUtc(date, time, timeZone) : new Date(wallMs(date, c.h, c.m, c.s, c.ms) - offset);
  const year = readParts(at.getTime(), timeZone)[0] ?? 0; // an instant this zone shows before 0001 is no form value
  return year >= 1 && year <= 9999 ? at : null;
}
