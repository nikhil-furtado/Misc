# Provenance: core-time

Never copied into apps (`files.exclude`).

## Sources

- cohost (primary): `lib/pricing/date-only.ts` (seam `tryParseDateOnly`: strict YYYY-MM-DD with a round-trip check; the loose-parse incident became INV-7), `lib/dates.ts` (seams `todayIsoInZone`, `istTodayUtc`, `addYearsUtc`, `diffDaysUtc`, `istDayStartInstant`: one date-only representation read with UTC getters; 29 Feb clamping), `lib/guest/date-range-rules.ts` (seams `isNightBooked`, `stayOverlapsBooked`: stays as half-open ranges of date strings, same-day turnover), `lib/automations/timing.ts` (seams `zonedWallClockToUtc`, `zoneOffsetMs`, `isoDateInZone`: wall time to instant through Intl; its single offset correction and silent UTC fallback are what INV-5 and INV-6 fix), `lib/format.ts` (read; money formatting belongs to core-money)
- edubuddy (primary): `src/lib/datetime.ts` (seams `isWithinQuietHours`, `academicYearLabel`, `startOfDayIST`, `formatRelative`: quiet hours wrapping midnight, academic year, relative labels with an injected `now`), `src/lib/utils.ts` (seams `clamp`, `percent`, `formatPercent`, `groupBy`, `sum`, `median`, `percentile`, `initials`, `pluralize`, `truncate`, `maskIdentifier`; `cn` and `formatPhone` left to other modules)
- cc (secondary): `agencyos/src/lib/utils.ts` (seams `slugify`, `calculateProgress` (zero-safe percent); `getStatusColor` left to ui-atoms), `agencyos/src/lib/store.ts` (read; no storage code at this seam, see Deviations)
- getfit (secondary): `src/lib/dates.ts` (seams `minutesOfDay`, `financialYear`: the getHours 5h30 lesson), `src/lib/dates.test.ts` (ported below), `src/modules/dashboard/ist.ts` (seams `istDay`, `shiftDay`, `dayDiff`, `istDayStart`: the second of three overlapping day helpers), `src/modules/broadcasts/days.ts` (seams `yearlyDayIn`, `isLeapYear`: 29 February kept on the 28th)
- mrko (secondary): `agency-os/src/lib/utils.ts` (seams `getRelativeTime`, `nextInvoiceNumber`: relative labels and the padded number format), `agency-os/src/lib/export.ts` (read; CSV belongs to data-csv)
- tcktng (secondary): `src/lib/dates.ts` (seams `parseIstInput`, `istLocalInputValue`, `istDayOffset`: datetime-local values as wall time in a named zone), `src/instrumentation.ts` (server TZ pinning; replaced here by passing the zone), `scripts/test-ist-input.ts` (ported below), `scripts/test-date-correctness.ts` (ported in part below), `scripts/run-tests.mjs` (the multi-zone runner that became this module's tz-matrix runner)
- vep (secondary): `apps/api/src/shared/calendar.ts` (seam `localDate`: the per-institution zone and the toISOString().slice(0, 10) note), `apps/api/test/calendar.test.ts` (ported below)
- evntx (reference): `packages/domain/money` (seams in `packages/domain/money/src/dates.ts`: `toEpochDay`, `fromEpochDay`, `addMonths`, `fyStartYear`, `fyLabel`, `fyRange`: epoch-day arithmetic and year spans with a start month; tests in `packages/domain/money/test/dates.test.ts` and `packages/domain/money/test/properties.test.ts`)
- stridez (reference): `src/lib/time.ts` (seams `istInstant`, `daysBetween`: the single-clock module shape), `src/lib/format.ts`, `src/lib/utils.ts` (seams `slugify`, `groupBy`), `tests/foundation/format.test.ts` (listed below)
- rolo: not available in this container; not cited by this unit.

## Absorbed candidates

- date-tz-kit
- core-utils

## Ledger lessons

| Ledger | Class | Where |
|---|---|---|
| L0479 | defect | INV-core-time-1 (mutation test with probe), INV-core-time-14 -> AGENT.md#gotchas |
| L0480 | defect | INV-core-time-2 (probe) |
| L0481 | defect | INV-core-time-3; `test/tz-matrix.mjs` |
| L0482 | design | INV-core-time-4 (made a tested invariant with a probe) |

Added by this build: INV-16 (browser-safe entry: no Node built-in in the run-time import closure; verify round 1), INV-5 (DST resolution, four zones), INV-6 (unknown zone throws), INV-7 (strict DateOnly, security, probe), INV-8 (datetime-local round trip), INV-9 (month clamping), INV-10 (zero-safe stats), INV-11 (storage corruption), INV-12 (code-point safe text), INV-13 (stable stringify); design INV-15 (relative label is elapsed time).

Candidate verification items: "tsc strict" -> strict tsc over the module, tests and example; "vitest run under three TZ values via test-tz.sh" -> `test/tz-matrix.mjs` (four zones) and the in-process zone switch of INV-3; "DST fixtures for 4 zones" -> `test/dst.test.ts` (New York, London, Lord Howe, India); "swapping in Date.getHours() fails at least five tests" -> `test/mutation.test.ts` (14 zone checks, at least five fail under each of five server zones) and the INV-1 probe; "unit tests for each helper incl. empty/zero inputs" -> `test/text.test.ts`; "localStorage corruption test (invalid JSON, quota error) returns defaults" -> `test/storage.test.ts` (INV-11).

## Ported tests

| Source test | Status | New test title or reason |
|---|---|---|
| getfit `src/lib/dates.test.ts` "agrees with the clock a member in India reads", "puts an evening class in the evening" | ported | "reads 06:45 in India from 01:15 UTC and 17:00 from 11:30 UTC" (and battery cases in `test/battery.ts`) |
| getfit `src/lib/dates.test.ts` "handles the instant either side of an Indian midnight", "never reports a value outside a day" | ported | "rolls over at the zone's midnight and never leaves the day" |
| getfit `src/lib/dates.test.ts` "takes a Date as readily as an ISO string" | merged | into "reads 06:45 in India from 01:15 UTC and 17:00 from 11:30 UTC" (zonedParts takes a Date or epoch ms; ISO text is parsed by the caller) |
| vep `apps/api/test/calendar.test.ts` "defaults to the college's timezone" | not portable | the module has no default zone by design (the tenant's zone is a parameter); INV-6 tests that a missing zone throws |
| vep `apps/api/test/calendar.test.ts` "calls 02:00 IST today, where UTC still calls it yesterday", "keeps ordinary daytime hours", "rolls the year at local midnight" | ported | "calls 02:00 in India today while the UTC date is still yesterday" |
| tcktng `scripts/test-ist-input.ts` (bare value as IST, seconds, past midnight, round trips) | ported | "[INV-core-time-8] a bare datetime-local value is read in the given zone and round-trips under any server zone" |
| tcktng `scripts/test-ist-input.ts` (explicit Z, explicit offset, empty and junk) | ported | "an explicit Z or offset is respected, junk and impossible values are null" |
| tcktng `scripts/test-date-correctness.ts` (Today/Tomorrow labels follow India's days; statement month picker on both sides of a month boundary) | changed | "takes the core-ids-utils TestClock or systemClock, and the clock is a required argument" (the month flips at India's midnight) and the INV-3 server-zone test |
| tcktng `scripts/test-date-correctness.ts` (tickets by holder, organiser pages, dashboard cards, countdown hydration, on-sale matrix) | not portable | page, database and ticketing behaviour of the source app, not date helpers |
| tcktng `scripts/run-tests.mjs` (time-zone variants) | changed | `test/tz-matrix.mjs` plus "the matrix runner covers UTC, India, a Gulf zone and a negative-offset DST zone" |
| evntx `packages/domain/money/test/dates.test.ts` "validates calendar dates" | changed | "[INV-core-time-7] only a real YYYY-MM-DD date parses: signs, suffixes, impossible days and non-strings are refused" |
| evntx `packages/domain/money/test/dates.test.ts` "converts to and from epoch days" | ported | "converts to and from epoch days at the known anchors" |
| evntx `packages/domain/money/test/dates.test.ts` "adds and diffs days" | ported | "adds and subtracts days over month, year and leap boundaries" |
| evntx `packages/domain/money/test/dates.test.ts` "adds months with day clamping", "month helpers" | ported | "[INV-core-time-9] adding months clamps the day to the target month and never rolls into the next" |
| evntx `packages/domain/money/test/dates.test.ts` "labels FYs with an April start by default", "supports other start months" | ported | "labels financial years with an April start by default", "takes other start months, a calendar-year label for January" |
| evntx `packages/domain/money/test/dates.test.ts` "computes ranges and short labels", "assigns FY quarters" | not portable | FY label parsing, short labels and quarters are not in this unit's interface (the year span returns from/to); core-money owns money-facing FY formats |
| evntx `packages/domain/money/test/properties.test.ts` "dates: epoch-day round trip, addDays/diffDays inverse, fyRange contains its dates" | changed | "round-trips every 37th day across four centuries and addDays inverts diffDays", "every date lies inside its own year span" (deterministic sweep instead of fast-check, which is not pinned) |
| evntx `packages/domain/money/test/format.test.ts`, `paise.test.ts`, `parse.test.ts` | not applicable | money formatting and parsing belong to core-money |
| stridez `tests/foundation/format.test.ts` | not portable | racing margins, rupee and prize formatting, weights, ordinals and counts are domain or locale formatting (core-money), not this module's interface |
| (none) | new | `test/dst.test.ts`, `test/mutation.test.ts`, `test/server-tz.test.ts`, `test/text.test.ts`, `test/storage.test.ts`, `test/usage.test.ts`, `test/client-safe.test.ts` |

## Deviations

- The localStorage acceptance item comes from the core-utils candidate, whose preferences store moved to design-theme-runtime (display-preferences). This module ships the guarded `jsonStore(storage, key, defaults, guard)` that such a store reads and writes through, and the corruption test runs against it; no source at this unit's seams had storage code (cc `agencyos/src/lib/store.ts` holds types and helpers only).
- The multi-zone runner is `test/tz-matrix.mjs` (Node, four zones: UTC, Asia/Kolkata, Asia/Dubai, America/New_York) rather than `scripts/test-tz.sh`: module scripts must be `node bin/*.mjs` and a runner under `bin/` would ship as app source. INV-3 also switches the process zone in-process across seven zones, so a plain `vitest run` already covers the bug class.
- The "ban Date.getHours/getDate/toISOString().slice(0,10) outside this kit" ESLint rule belongs to the kit ESLint config (toolchain-root / module-verify-runtime), which this unit may not write; it is recorded as design lesson INV-14 (AGENT.md Gotchas) for that owner.
- `todayIn(zone, clock)` takes the clock as a required argument (no `systemClock` default): a default needs a value import of core-ids-utils, whose entry loads `node:crypto` and breaks a browser bundle (verify round 1; INV-16). App code passes `ctx.clock`, scripts pass core-ids-utils `systemClock`.
- `jsonStore` without a guard accepts only a stored value of the defaults' JSON kind (recursively for object keys; array elements are not checked), so a wrong-kind value is never returned as T (verify round 1, folded into INV-11).
- Round-1 minor fixes: `relativeLabel` reads text only with Z or an offset (bare local text is server-zone dependent, so it is '—'); zone offsets are exact to the second internally (historic LMT offsets), `offsetMinutes` is the rounded display value; an instant outside years 0001-9999 on the zone's clock is a RangeError (and `parseZonedInput` answers null for it); `stableStringify` matches JSON.stringify for holes, boxed primitives and `toJSON(key)`; `median`/`percentile` cannot overflow to Infinity; year spans that leave 0001-9999 throw a clear RangeError and the label year is four digits; `initials` keeps a letter whose upper case is two letters ('ß').
- `Clock` and `systemClock` are not re-exported: core-ids-utils already exports them (and `TestClock`), and the public surface is capped at 40 exports. `fixedClock` is new here. `toEpochDay`, `fromEpochDay`, `isoWeekday` and `daysInMonth` stay internal for the same cap (`isoWeek` returns the weekday).
- `endOfDayUtc` returns the exclusive end (the next day's start) rather than 23:59:59.999, so a DST day and sub-millisecond timestamps are covered exactly.
- `zonedParts(...).weekday` is ISO (1 = Monday ... 7 = Sunday), not `Date.getDay`'s 0 = Sunday, to match `isoWeek`.
- `academicYear` has no default start month (schools differ: April or June); `fiscalYear` defaults to April.
- `relativeLabel(at, now)` requires `now`; past seven days it says weeks, months and years instead of printing a locale date (formatting belongs to core-money).
- `pluralize` returns the word only, as the source did; `median`/`percentile` refuse NaN and Infinity instead of sorting them.
