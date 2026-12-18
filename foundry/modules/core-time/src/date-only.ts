// Calendar dates as their own type: a 'YYYY-MM-DD' string, never a midnight instant. All arithmetic is integer
// epoch-day maths on the proleptic Gregorian calendar, so no result depends on the server's time zone or on DST.

/** A validated calendar date, 'YYYY-MM-DD' (years 0001-9999). Sorts and compares correctly as a plain string. */
export type DateOnly = string & { readonly __brand: "DateOnly" };

const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const MIN_DAY = -719162; // 0001-01-01
const MAX_DAY = 2932896; // 9999-12-31

const isLeap = (y: number): boolean => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
const pad = (n: number, w: number): string => String(n).padStart(w, "0");
const shown = (v: unknown): string => (typeof v === "string" ? JSON.stringify(v.slice(0, 40)) : typeof v);

/** Days in a month (month 1-12). */
export function daysInMonth(year: number, month: number): number {
  if (!Number.isInteger(year) || !Number.isInteger(month) || month < 1 || month > 12) {
    throw new RangeError("daysInMonth needs an integer year and a month 1-12");
  }
  if (month === 2) return isLeap(year) ? 29 : 28;
  return month === 4 || month === 6 || month === 9 || month === 11 ? 30 : 31;
}

function valid(y: number, m: number, d: number): boolean {
  return y >= 1 && y <= 9999 && m >= 1 && m <= 12 && d >= 1 && d <= daysInMonth(y, m);
}

/** Strict 'YYYY-MM-DD' or null: no signs, no extra text, no impossible dates (2026-02-31), no Date involved. */
export function tryParseDateOnly(value: unknown): DateOnly | null {
  if (typeof value !== "string") return null;
  const m = DATE_RE.exec(value);
  if (!m) return null;
  return valid(Number(m[1]), Number(m[2]), Number(m[3])) ? (value as DateOnly) : null;
}

/** Strict parse that throws RangeError; use tryParseDateOnly on untrusted input. */
export function parseDateOnly(value: unknown): DateOnly {
  const parsed = tryParseDateOnly(value);
  if (parsed === null) throw new RangeError(`invalid date ${shown(value)} (expected YYYY-MM-DD)`);
  return parsed;
}

/** Build a DateOnly from parts (month 1-12); out-of-range parts throw RangeError rather than roll over. */
export function dateOnly(year: number, month: number, day: number): DateOnly {
  if (![year, month, day].every(Number.isInteger) || !valid(year, month, day)) {
    throw new RangeError(`invalid date parts ${year}-${month}-${day}`);
  }
  return `${pad(year, 4)}-${pad(month, 2)}-${pad(day, 2)}` as DateOnly;
}

function parts(d: DateOnly): [number, number, number] {
  const p = parseDateOnly(d);
  return [Number(p.slice(0, 4)), Number(p.slice(5, 7)), Number(p.slice(8, 10))];
}

/** Days since 1970-01-01 (days_from_civil). */
export function toEpochDay(d: DateOnly): number {
  return civilDay(...parts(d));
}

/** days_from_civil for any whole year (0 = 1 BC, proleptic Gregorian), unchecked: internal to this module. */
export function civilDay(year: number, month: number, day: number): number {
  const y = month <= 2 ? year - 1 : year;
  const era = Math.floor(y / 400);
  const yoe = y - era * 400;
  const doy = Math.floor((153 * ((month + 9) % 12) + 2) / 5) + day - 1;
  return era * 146097 + yoe * 365 + Math.floor(yoe / 4) - Math.floor(yoe / 100) + doy - 719468;
}

/** Inverse of toEpochDay (civil_from_days). */
export function fromEpochDay(epochDay: number): DateOnly {
  if (!Number.isSafeInteger(epochDay) || epochDay < MIN_DAY || epochDay > MAX_DAY) {
    throw new RangeError("epoch day out of range for years 0001-9999");
  }
  const z = epochDay + 719468;
  const era = Math.floor(z / 146097);
  const doe = z - era * 146097;
  const yoe = Math.floor((doe - Math.floor(doe / 1460) + Math.floor(doe / 36524) - Math.floor(doe / 146096)) / 365);
  const doy = doe - (365 * yoe + Math.floor(yoe / 4) - Math.floor(yoe / 100));
  const mp = Math.floor((5 * doy + 2) / 153);
  const month = mp < 10 ? mp + 3 : mp - 9;
  return dateOnly(yoe + era * 400 + (month <= 2 ? 1 : 0), month, doy - Math.floor((153 * mp + 2) / 5) + 1);
}

function wholeNumber(n: number, what: string): number {
  if (!Number.isSafeInteger(n)) throw new RangeError(`${what} must be a whole number`);
  return n;
}

/** d plus n calendar days (n may be negative). */
export function addDays(d: DateOnly, n: number): DateOnly {
  return fromEpochDay(toEpochDay(d) + wholeNumber(n, "days"));
}

/** Whole days from a to b (b - a): positive when b is later. A stay's nights are diffDays(checkIn, checkOut). */
export function diffDays(a: DateOnly, b: DateOnly): number {
  return toEpochDay(b) - toEpochDay(a);
}

/** Add calendar months, clamping the day: 31 Jan + 1 = 28/29 Feb, 29 Feb + 12 = 28 Feb. Never rolls over. */
export function addMonths(d: DateOnly, n: number): DateOnly {
  const [year, month, day] = parts(d);
  const index = year * 12 + (month - 1) + wholeNumber(n, "months");
  const y = Math.floor(index / 12);
  const m = index - y * 12 + 1;
  if (y < 1 || y > 9999) throw new RangeError("addMonths left years 0001-9999");
  return dateOnly(y, m, Math.min(day, daysInMonth(y, m)));
}

/** Last day of d's month. */
export function endOfMonth(d: DateOnly): DateOnly {
  const [year, month] = parts(d);
  return dateOnly(year, month, daysInMonth(year, month));
}

/** ISO weekday of a date: 1 = Monday ... 7 = Sunday. */
export function isoWeekday(d: DateOnly): number {
  return ((((toEpochDay(d) + 3) % 7) + 7) % 7) + 1; // 1970-01-01 was a Thursday (4)
}

/** ISO 8601 week: the week-numbering year, week 1-53 and weekday 1 (Monday) - 7 (Sunday). */
export function isoWeek(d: DateOnly): { year: number; week: number; weekday: number } {
  const weekday = isoWeekday(d);
  const thursday = addDays(d, 4 - weekday);
  const year = Number(thursday.slice(0, 4));
  const week = Math.floor(diffDays(dateOnly(year, 1, 1), thursday) / 7) + 1;
  return { year, week, weekday };
}

/** A year that starts on the 1st of startMonth: its first calendar year, label ('2026-27', or '2026'), first and last day. */
export interface YearSpan {
  readonly startYear: number;
  readonly label: string;
  readonly from: DateOnly;
  readonly to: DateOnly;
}

function yearSpan(d: DateOnly, startMonth: number): YearSpan {
  if (!Number.isInteger(startMonth) || startMonth < 1 || startMonth > 12) {
    throw new RangeError("startMonth must be a whole number 1-12");
  }
  const [year, month] = parts(d);
  const startYear = month >= startMonth ? year : year - 1;
  if (startYear < 1 || (startMonth > 1 && startYear >= 9999)) throw new RangeError("that year span leaves years 0001-9999");
  const from = dateOnly(startYear, startMonth, 1);
  const label = startMonth === 1 ? pad(startYear, 4) : `${pad(startYear, 4)}-${pad((startYear + 1) % 100, 2)}`;
  return { startYear, label, from, to: endOfMonth(addMonths(from, 11)) };
}

/** Financial year containing d; startMonth defaults to 4 (April-March). */
export function fiscalYear(d: DateOnly, options: { startMonth?: number } = {}): YearSpan {
  return yearSpan(d, options.startMonth ?? 4);
}

/** Academic year containing d; the start month is the institution's and has no default. */
export function academicYear(d: DateOnly, options: { startMonth: number }): YearSpan {
  return yearSpan(d, options.startMonth);
}

/** A half-open range of nights [from, to): a stay's check-in is `from`, its check-out day `to` is not slept in. */
export interface DateRange {
  readonly from: DateOnly;
  readonly to: DateOnly;
}

/** Do two half-open ranges share a night? A stay that checks out on the day the next one checks in does not overlap
 * (same-day turnover); an empty or inverted range overlaps nothing. */
export function rangesOverlap(a: DateRange, b: DateRange): boolean {
  const [af, at, bf, bt] = [a.from, a.to, b.from, b.to].map(parseDateOnly) as [DateOnly, DateOnly, DateOnly, DateOnly];
  return af < at && bf < bt && af < bt && bf < at;
}
