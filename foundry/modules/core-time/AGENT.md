# core-time

## Use when
Any app that stores calendar dates (bookings, due dates, attendance, plans), decides what day or hour it is for a tenant whose zone differs from the server's, schedules by wall-clock time across DST, or needs zero-safe percentages, medians and small text helpers. A calendar date is a `DateOnly` string ('YYYY-MM-DD'), never a midnight `Date`; instants are read in a named IANA zone the caller passes; the clock is injected.
- If you need "what is today for this tenant", use `todayIn(zone, clock)`; for "from when to when is that day", `startOfDayUtc` / `endOfDayUtc`.
- If you need "how many nights, do these stays clash", use `diffDays` and `rangesOverlap` on `DateOnly` values.

## Not for
- Display formatting of dates, money and phone numbers in a locale: core-money (format-locale). This module returns data, not prose, except `relativeLabel` and `formatPercent`.
- Invoice or receipt numbering with a stored counter: db-integrity; `formatSequence` only pads.
- Class merging (ui-scaffold), status tones (ui-atoms), the display-preferences store (design-theme-runtime), CSV (data-csv), recurring schedules (jobs-scheduler).

## Install
`foundry add core-time` (adds core-ids-utils). No env names, no tables. The tenant's zone comes from your config or tenant row; validate it with `assertTimeZone` when it is saved.

## Wire
```ts
const today = todayIn(tenant.timeZone, ctx.clock);                         // DateOnly, "2026-03-11"
const nights = diffDays(parseDateOnly(body.checkIn), parseDateOnly(body.checkOut));
const where = { at: { gte: startOfDayUtc(today, tenant.timeZone), lt: endOfDayUtc(today, tenant.timeZone) } };
```
Dates: `type DateOnly` (branded string); `tryParseDateOnly(value: unknown): DateOnly | null`; `parseDateOnly(value): DateOnly` (RangeError); `dateOnly(year, month 1-12, day)`; `addDays(d, n)`; `diffDays(a, b)` (b - a); `addMonths(d, n)` (clamps the day); `endOfMonth(d)`; `isoWeek(d) -> { year, week, weekday 1-7 }`; `fiscalYear(d, { startMonth = 4 }) -> { startYear, label, from, to }`; `academicYear(d, { startMonth })` (no default); `type DateRange { from, to }` (half-open); `rangesOverlap(a, b)`.

Zones: `assertTimeZone(name): string`; `zonedParts(at, zone) -> { date, year, month, day, hour, minute, second, weekday, offsetMinutes }` (RangeError outside years 0001-9999 there); `todayIn(zone, clock)` (clock required: `ctx.clock`, or `systemClock` from core-ids-utils); `fixedClock(isoWithOffset | Date | ms): Clock`; `zonedTimeToUtc(date, "HH:MM[:SS]", zone): Date`; `startOfDayUtc(date, zone)`; `endOfDayUtc(date, zone)` (exclusive); `inQuietHours(at, zone, { from: "21:00", to: "07:00" })`; `toZonedInputValue(at, zone)` ('YYYY-MM-DDTHH:mm'); `parseZonedInput(value, zone): Date | null`. `Clock`, `systemClock` and `TestClock` come from core-ids-utils.

Text and stats: `clamp(v, min, max)`; `percent(part, total)`; `formatPercent(v, digits = 0)`; `groupBy(items, key) -> Map`; `sum(numbers)` or `sum(items, value)`; `median(values)`; `percentile(values, p 0-100)`; `initials(name)`; `pluralize(n, one, many = one + "s")` (the word only); `truncateWords(text, max)`; `maskIdentifier(value, visible = 4)`; `slugify(text)`; `stableStringify(value)`; `relativeLabel(at, now)`; `formatSequence(prefix, n, width = 4)`.

Storage: `jsonStore(storage | null, key, defaults, guard?) -> { read(), write(value): boolean, clear() }`; pass `globalThis.localStorage` in the browser and `null` on the server. Without a guard a stored value must have the defaults' JSON kind (every key, same typeof, arrays as arrays).

## Gotchas
- Never call `getHours`, `getDate`, `getMonth`, `setHours(0,0,0,0)` or `toISOString().slice(0, 10)` for a calendar date or a time of day in app code: they answer in the server's zone (UTC on most hosts), 5h30 off for India. Ask this module with the tenant's zone.
- Do not copy: a fixed "+5:30" offset helper for a tenant zone, a zone lookup that falls back to UTC on an unknown name, `new Date("2026-08-10T10:00:00")` on the server (parses in the server's zone), `split('-').map(Number)` date parsing.
- A stay is `[checkIn, checkOut)`: the check-out day is not slept in, so a stay ending on the 12th and one starting on the 12th do not clash. Keep `@db.Date` columns as `DateOnly` text end to end.
- `endOfDayUtc` is the next day's start: filter with `<`, never `<=`. DST days are 23 or 25 hours (23.5 / 24.5 on Lord Howe), so never add 86,400,000 ms to an instant to get "tomorrow".
- A wall time skipped by a spring-forward moves forward (02:30 becomes 03:30); a repeated one is the earlier instant. Store reminders as date + wall time + zone and convert at send time.
- `fixedClock` refuses text without Z or an offset; `parseZonedInput` treats a bare `datetime-local` value as wall time in the zone you pass (not the browser's). Show the value back with `toZonedInputValue`, never `toISOString().slice(0, 16)`.
- `inQuietHours`: `from` inclusive, `to` exclusive, start after end wraps midnight, equal ends mean no quiet hours.
- `relativeLabel` counts elapsed time ('yesterday' is 24-48 hours ago); for a calendar "Today/Tomorrow" label use `diffDays(todayIn(zone, clock), day)`. Text without Z or an offset gives '—' (it would be read in the server's zone).
- `percent`, `median`, `percentile` and `sum` answer 0 on empty input or a zero total; `median` and `percentile` throw RangeError on NaN or Infinity instead of sorting garbage.
- `slugify` keeps only a-z0-9 after folding accents: text in another script gives '' and needs a fallback (an id).
- `maskIdentifier` shows at most 8 bullets, so the length of a long identifier is not revealed.
- `jsonStore` never throws on read; `write` returns false when the quota is full or storage is blocked. Defaults must be JSON data and are copied on every read. The default check does not look inside arrays and a `null` default accepts only null: pass a guard for array items, unions or nullable fields.
- The entry is browser-safe (no Node built-in at run time, tested): import from core-ids-utils with `import type` only in this module, or a client bundle fails on `node:crypto`.
- `zonedParts(...).offsetMinutes` is rounded for display; historic offsets with seconds (+5:21:10 before 1906) are used exactly by every conversion.
- Tests that change the server zone use `vi.stubEnv("TZ", zone)`; Node applies it at once.

## Verify
```
foundry verify core-time --strict
npx tsc -p tools/toolchain/tsconfig.root.json --noEmit
TZ=Asia/Kolkata npx vitest run modules/core-time && TZ=UTC FOUNDRY_TEST_SHUFFLE=7 npx vitest run modules/core-time
node modules/core-time/test/tz-matrix.mjs
node tools/scanners/guard.mjs modules/core-time --copy-set --layer foundation --kind lib
```
Green: every command exits 0. The matrix runs the suite under UTC, Asia/Kolkata, Asia/Dubai and America/New_York.
