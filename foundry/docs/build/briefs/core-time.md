# Brief: core-time

Date-only and timezone kit with pure text/stat helpers

| field | value |
|---|---|
| layer | foundation |
| kind | lib |
| track | node |
| tier | A |
| wave | 3 |
| cut | core |
| priority | P0 |
| effort | S |
| weight | 1.5 |
| dest | modules/core-time |
| size_budget | {"src_lines": 600} |
| also_writes | [] |

Summary: Date-only values, IST/UTC conversion with injectable clock, calendar arithmetic that survives DST and server-in-UTC/market-in-IST, small pure text and statistics helpers.

## Dependencies (must already be built; read their AGENT.md or README, import only through exports)

- `core-ids-utils` -> `modules/core-ids-utils` (foundation/lib)
- `foundry-schemas` -> `tools/schema` (tooling/tool)
- `toolchain-root` -> `tools/toolchain` (tooling/tool)

## Deliverables

- modules/core-time/module.json (manifest per tools/schema/module.schema.json: discover block with capabilities from the closed vocabulary, requires, env, tables, routes, lessons with invariant ids, size budget)
- modules/core-time/AGENT.md (90 lines or fewer, fixed headings: Use when, Not for, Install, Wire, Gotchas, Verify)
- modules/core-time/PROVENANCE.md (sources and absorbed candidate ids, plus a Ported tests table: every test file named in this unit's sources is listed as ported (with the new test title) or not portable (with the reason); excluded from copy-in, never copied into apps)
- modules/core-time/CHANGELOG.md ([security] and [breaking] tags drive foundry upgrade)
- modules/core-time/src/index.ts (pure public surface: no react or next imports)
- modules/core-time/src/{server,next}.ts (framework glue only where framework APIs are needed)
- modules/core-time/test/*.test.ts (vitest; test titles cite invariant ids)

## Acceptance (every item must be demonstrably true; run the commands)

- foundry verify core-time --strict exits 0 once module-verify and module-verify-runtime exist; until then (Tier A bootstrap) accept on strict tsc, the unit's own tests under TZ=Asia/Kolkata and UTC, and guard-scanners over modules/core-time. kit-conformance re-runs verify --strict on every Tier A module and sends a failing unit back to its owner
- PROVENANCE.md lists every source test file of this unit as ported or not portable with a reason (check C24); every candidate verification item below maps to a test, a manifest lesson, an AGENT.md gotcha or a recorded not-testable reason
- tsc strict
- vitest run under three TZ values via test-tz.sh, all green
- DST fixtures for 4 zones
- Mutation check: swapping in Date.getHours() fails at least five tests
- vitest unit tests for each helper incl. empty/zero inputs
- localStorage corruption test (invalid JSON, quota error) returns defaults
- src line count is within the size budget for effort S

## Notes

- Absorbs candidates: date-tz-kit, core-utils.
- Interface sketches: [date-tz-kit] type DateOnly = string & {__brand:'DateOnly'}; parseDateOnly(s), addDays(d,n), diffDays(a,b), todayIn(tz, clock?), startOfDayUtc(d, tz), endOfDayUtc, zonedParts(instant, tz) -> {y,m,d,h,min,weekday}, isoWeek(d), fiscalYear(d,{startMonth}), academicYear(d,{startMonth}), inQuietHours(instant, tz, {from,to}), interface C… || [core-utils] clamp, percent(n,d), formatPercent, groupBy, sum, median, percentile, initials(name), pluralize(n, one, many), truncateWords, maskIdentifier(s), slugify, stableStringify, relativeLabel(iso, now), formatSequence(prefix, n, width).
- Lesson L0479 [date-tz-kit]: A server in UTC makes Date.getHours() disagree with the business by 5.5h; every day-boundary bug in getfit, vep and tcktng had this root
- Lesson L0480 [date-tz-kit]: Booking stays are dates not instants: check_out day is exclusive and must not shift with TZ (cohost)
- Lesson L0481 [date-tz-kit]: Test harness must run under non-UTC servers, otherwise CI hides the bug class (tcktng lesson 'TZ bug class')
- Lesson L0482 [date-tz-kit]: Quiet hours must handle windows that wrap midnight (edubuddy)
- Risk [date-tz-kit]: Plan merger may also receive a date helper from the foundation cluster; reconcile into one id
- Tier A bootstrap: `foundry verify` does not exist yet when this unit is built. Accept on strict tsc, the unit's own tests (TZ=Asia/Kolkata and UTC) and guard-scanners over the unit directory; the unit is verified for real when kit-conformance re-runs `foundry verify --strict` over every Tier A module.

## Sources (read-only repositories under /home/user/<repo>; read at the seam, not whole)

- **cohost** (primary): [date-tz-kit] DateOnly parsing/arithmetic and booking-stay date semantics with the deepest tests (2,229-test repo)
  - `/home/user/cohost/lib/dates.ts`  [157 lines]
  - `/home/user/cohost/lib/pricing/date-only.ts`  [39 lines]
  - `/home/user/cohost/lib/guest/date-range-rules.ts`  [150 lines]
  - `/home/user/cohost/lib/automations/timing.ts`  [594 lines]
  - `/home/user/cohost/lib/format.ts`  [45 lines]
- **edubuddy** (primary): [date-tz-kit] Academic-year helper and quiet hours wrapping midnight | [core-utils] Largest tested pure helper set (clamp, percent, groupBy, median, percentile, initials, pluralize, truncate, maskIdentifier, formatPhone) | [core-utils] cn = twMerge(clsx()) plus zero-safe percent
  - `/home/user/edubuddy/src/lib/datetime.ts`  [151 lines]
  - `/home/user/edubuddy/src/lib/utils.ts`  [119 lines]
- **cc** (secondary): [core-utils] Status-string to tone map (success/warning/error/info/neutral), slugify, calculateProgress
  - `/home/user/cc/agencyos/src/lib/utils.ts`  [93 lines]
  - `/home/user/cc/agencyos/src/lib/store.ts`  [266 lines]
- **getfit** (secondary): [date-tz-kit] Evidence for the Date.getHours server-TZ 5.5h bug; merge three overlapping impls
  - `/home/user/getfit/src/lib/dates.ts`  [134 lines]
  - `/home/user/getfit/src/lib/dates.test.ts`  [33 lines]
  - `/home/user/getfit/src/modules/dashboard/ist.ts`  [118 lines]
  - `/home/user/getfit/src/modules/broadcasts/days.ts`  [56 lines]
- **mrko** (secondary): [core-utils] getRelativeTime, nextInvoiceNumber and downloadCSV shapes (fix: cn lacked tailwind-merge)
  - `/home/user/mrko/agency-os/src/lib/utils.ts`  [55 lines]
  - `/home/user/mrko/agency-os/src/lib/export.ts`  [36 lines]
- **tcktng** (secondary): [date-tz-kit] Server TZ pinning and the multi-TZ test runner (UTC, Asia/Dubai, America/New_York)
  - `/home/user/tcktng/src/lib/dates.ts`  [121 lines]
  - `/home/user/tcktng/src/instrumentation.ts`  [61 lines]
  - `/home/user/tcktng/scripts/test-ist-input.ts`  [26 lines]
  - `/home/user/tcktng/scripts/test-date-correctness.ts`  [338 lines]
  - `/home/user/tcktng/scripts/run-tests.mjs`  [38 lines]
- **vep** (secondary): [date-tz-kit] Per-tenant zone and the toISOString().slice(0,10) bug note
  - `/home/user/vep/apps/api/src/shared/calendar.ts`  [29 lines]
  - `/home/user/vep/apps/api/test/calendar.test.ts`  [32 lines]
- **evntx** (reference): [date-tz-kit] IsoDate epoch-day arithmetic and FY helpers with startMonth
  - `/home/user/evntx/packages/domain/money`  [dir, 14 files, 1613 lines]
- **stridez** (reference): [date-tz-kit] Single 24-hour clock module shape
  - `/home/user/stridez/src/lib/time.ts`  [126 lines]
  - `/home/user/stridez/src/lib/format.ts`  [310 lines]
  - `/home/user/stridez/src/lib/utils.ts`  [68 lines]
  - `/home/user/stridez/tests/foundation/format.test.ts`  [128 lines]

## Absorbed candidates (2)

### date-tz-kit: Date-only and timezone kit  [P0/M]

Branded DateOnly type with epoch-day arithmetic, per-tenant IANA timezone helpers (todayIn, startOfDay, zoned parts), fiscal and academic year helpers, quiet-hours that wrap midnight, an injectable Clock and a test runner that executes the whole suite under several server timezones. Replaces the seven overlapping IST helpers.

**best_of_breed_reason**:
cohost treats a calendar date as its own type (not a midnight instant) and has the strongest test discipline; tcktng contributes the only test harness that proves correctness under hostile server timezones; vep adds per-tenant zone rather than hard-coded IST.

**interface**:
type DateOnly = string & {__brand:'DateOnly'}; parseDateOnly(s), addDays(d,n), diffDays(a,b), todayIn(tz, clock?), startOfDayUtc(d, tz), endOfDayUtc, zonedParts(instant, tz) -> {y,m,d,h,min,weekday}, isoWeek(d), fiscalYear(d,{startMonth}), academicYear(d,{startMonth}), inQuietHours(instant, tz, {from,to}), interface Clock {now():Date}, systemClock, fixedClock(iso). Script: scripts/test-tz.sh runs vitest under TZ=UTC, Asia/Dubai, America/New_York.

**generalization**:
- Remove the hard-coded Asia/Kolkata; tenant zone comes from caller or config-env DEFAULT_TIMEZONE
- Ban Date.getHours/getDate/toISOString().slice(0,10) outside this kit through an eslint rule
- Expose Clock injection so every domain module takes `now` as input (TestClock from ports-adapters-di)
- Fiscal and academic year start month as parameters (India April, school June)
- Add DST fixtures (US spring-forward, UK fall-back, Lord Howe half-hour shift)

**verification**:
- tsc strict
- vitest run under three TZ values via test-tz.sh, all green
- DST fixtures for 4 zones
- Mutation check: swapping in Date.getHours() fails at least five tests

**risks**:
- Plan merger may also receive a date helper from the foundation cluster; reconcile into one id

**lessons**:
- A server in UTC makes Date.getHours() disagree with the business by 5.5h; every day-boundary bug in getfit, vep and tcktng had this root
- Booking stays are dates not instants: check_out day is exclusive and must not shift with TZ (cohost)
- Test harness must run under non-UTC servers, otherwise CI hides the bug class (tcktng lesson 'TZ bug class')
- Quiet hours must handle windows that wrap midnight (edubuddy)

### core-utils: Pure text and statistics helpers  [P1/S]

Small pure helpers every screen leans on that no other cluster owns: clamp, zero-safe percent, groupBy, sum, median, percentile (linear interpolation), initials, pluralize, word-boundary truncate, maskIdentifier (last four), slugify, stableStringify, relative-time labels and sequence-number formatting. The class combiner (class-merge-cn), status tones (ui-status-tones), preference store (display-preferences) and CSV (csv-safe) live in other clusters and are deliberately not duplicated here.

**best_of_breed_reason**:
edubuddy's utils-kit and ui-cn-and-text-helpers are the same file in two repos and carry the most tested helpers (clamp, percent, groupBy, median, percentile, initials, pluralize, truncate, maskIdentifier). cc adds slugify and progress; mrko adds relative-time labels. The class combiner, tone maps and preferences were removed because other clusters own them.

**interface**:
clamp, percent(n,d), formatPercent, groupBy, sum, median, percentile, initials(name), pluralize(n, one, many), truncateWords, maskIdentifier(s), slugify, stableStringify, relativeLabel(iso, now), formatSequence(prefix, n, width).

**generalization**:
- Drop cn (use class-merge-cn), status-to-tone maps (use ui-status-tones) and the preferences store (use display-preferences)
- Move formatPhone to india-identifiers and money/date formatting to format-locale
- Take the clock as a parameter in relativeLabel so tests are deterministic
- Invoice/receipt numbering belongs to db-document-numbering; keep only the pure formatter here

**verification**:
- vitest unit tests for each helper incl. empty/zero inputs
- localStorage corruption test (invalid JSON, quota error) returns defaults
- tsc strict


## Ledger lessons mapped to this unit (4)

Every lesson below must end up as: a test whose title cites its invariant id (defect), a mutation probe (security severity), or a mapped place (design: AGENT.md gotcha, recipe or backlog entry). `class_hint` is a heuristic; you decide.

- L0479 [defect] (date-tz-kit): A server in UTC makes Date.getHours() disagree with the business by 5.5h; every day-boundary bug in getfit, vep and tcktng had this root
- L0480 [defect] (date-tz-kit): Booking stays are dates not instants: check_out day is exclusive and must not shift with TZ (cohost)
- L0481 [defect] (date-tz-kit): Test harness must run under non-UTC servers, otherwise CI hides the bug class (tcktng lesson 'TZ bug class')
- L0482 [design] (date-tz-kit): Quiet hours must handle windows that wrap midnight (edubuddy)

## Environment variables

Owned by this unit: none
Used (declare `uses_env`, do not own): none
