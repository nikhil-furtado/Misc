# other  (53 modules in 21 repos)

Each entry: repo / module id, scores, source paths, summary, interface, external deps, what to parameterise.

## evntx / india-locale-formatting  [experience]  reuse=5 maturity=5 coupling=low effort=S
- name: India locale formatting helpers
- paths: packages/ui/src/lib/format.ts, apps/web/src/lib/india.ts, packages/ui/test/format.test.ts
- summary: Lakh/crore grouping, compact L and Cr, amount in words, rupee-to-paise parsing, basis points, milli-unit quantities, date styles, relative time, Indian FY helpers, masked PAN and state tables.
- interface: formatINR, formatINRCompact, formatINRWords, parseINRToPaise, formatBps, formatQtyMilli, formatDate, fyOf, maskPan
- external: 
- parameterise: Make it a locale registry with en-IN as default and a currency parameter.
- evidence: 404 lines with a 212-line test file.

## cohost / inr-ist-format-utils  [experience]  reuse=4 maturity=5 coupling=low effort=S
- name: INR and IST formatting utilities
- paths: lib/format.ts, lib/dates.ts
- summary: formatInr() with Indian lakh/crore grouping (en-IN style) implemented without Intl so server and client output is byte-identical, minus sign handling and a paise option; IST helpers (istTodayUtc, formatIst, MONTH_SHORT_NAMES).
- interface: formatInr(value, { decimals? }), istTodayUtc(at?), formatIst(...), formatDateOnly(...), todayIsoInZone(tz), addDaysUtc, monthKey, MONTH_SHORT_NAMES
- external: 
- parameterise: Currency symbol, locale grouping, timezone.
- evidence: dashboard-format.test.ts, dashboard-dates.test.ts. The analytics page still defines its own formatINR with toLocaleString('en-IN').

## nitksaa / adapter-driver-pattern  [platform]  reuse=5 maturity=4 coupling=low effort=S
- name: Adapter pattern: typed interface + real driver + local twin + status()
- paths: src/lib/email/types.ts, src/lib/email/send.ts, src/lib/email/drivers/, src/lib/storage/types.ts, src/lib/storage/driver.ts, src/lib/ai/types.ts, src/lib/ai/client.ts, src/lib/enrichment/providers/types.ts, src/lib/verification/types.ts, docs/BUILD-CONVENTIONS.md
- summary: Every external service is a typed interface with a real driver and a zero-credential local driver, selected by a <X>_DRIVER env var; absent credentials produce a reported 'not configured' state surfaced on the Settings screen, never a crash. The same shape is implemented five times (email, storage, AI, enrichment, verification), so it is proven as a convention rather than a one-off.
- interface: interface XDriver { name; isConfigured(): boolean; <ops> }; facade function (e.g. send(email, class)) that returns a discriminated {ok:false,error} result instead of throwing on unconfigured/unavailable; xStatus() for the Settings page.
- external: EMAIL_DRIVER, STORAGE_DRIVER, AI_DRIVER, JOBS_DRIVER
- parameterise: Name the drivers and env vars per service; copy the local-driver idea (write .eml to ./storage/outbox, store files under LOCAL_STORAGE_DIR, canned AI responses) so dev, CI and e2e need no credentials.
- evidence: tests/unit/adapters (10 files) cover jobs queue, drivers and facades; stated as a rule in docs/BUILD-CONVENTIONS.md; five independent implementations.

## vep / ports-adapters-app-context  [platform]  reuse=5 maturity=4 coupling=low effort=S
- name: AppContext dependency injection with stub and recording adapters
- paths: apps/api/src/context.ts, apps/api/src/server.ts, apps/api/src/modules/integration/erp.ts, apps/api/src/modules/notifications/service.ts, apps/api/src/shared/gateway-client.ts, apps/api/test/helpers.ts
- summary: A single AppContext {db, bus, gateway, erp, notificationSink, clock} is passed to buildApp(ctx) and every service. Each external system is a port with a stub or recording adapter (StubErpAdapter with a down toggle, RecordingNotificationSink, StubGatewayClient, TestClock), which is what makes the 197-test suite run with no network.
- interface: AppContext type; ports AiGatewayClient, ErpAdapter, NotificationSink, EventBus, Clock
- external: 
- parameterise: Port list per app; Db is typed from PGlite (TestDb), which should become a neutral Drizzle type.
- evidence: Used by every test through makeWorld() in helpers.ts

## cohost / date-only-and-timezone-kit  [platform]  reuse=4 maturity=4 coupling=low effort=S
- name: Date-only values, IST helpers and wall-clock conversion
- paths: lib/dates.ts, lib/pricing/date-only.ts, lib/guest/date-range-rules.ts, lib/automations/timing.ts, lib/format.ts
- summary: Date-only values are UTC-midnight Dates (@db.Date); helpers for IST today, month boundaries, day start instants and zoned wall-clock to UTC conversion, plus formatInr with deterministic Indian digit grouping.
- interface: istTodayUtc, todayIsoInZone, monthStartUtc, addDaysUtc, diffDaysUtc, istDayStartInstant, formatIst, tryParseDateOnly, zonedWallClockToUtc, formatInr.
- external: 
- parameterise: DEFAULT_TIMEZONE (Asia/Kolkata) and the currency formatter.
- evidence: Tests: dashboard-dates, dashboard-format, guest-date-range, guest-wall-clock, automations-timing, cleaning-schedule.

## content-machine / brand-timezone-clock  [platform]  reuse=4 maturity=4 coupling=low effort=S
- name: Per-tenant time zone and country clock
- paths: tools/lib_zone.py, dashboard/src/lib/zone.js, dashboard/src/app/useZone.js
- summary: Everything is stored in UTC; each brand has an IANA zone and country. lib_zone converts 'this brand's 9am' to UTC and a stored instant back to words in that city. Only a country with exactly one zone gets a default (India, UK, Singapore...), otherwise the owner is asked; changing the zone does not move already scheduled posts. Offline self-test via python3 lib_zone.py.
- interface: zone conversion helpers, country-to-zones table, /zones endpoint, React useZone hook.
- external: zoneinfo, tzdata
- parameterise: Default zone; tenant key.
- evidence: Tests: test_brand_zone, test_scheduling_slots. Gotchas: before this module a '9am' post for an Indian brand went out at 14:30 IST; a phone on holiday showed another day; lib_zone has a 437-line country table.

## content-machine / cm-api-client-and-actions  [experience]  reuse=4 maturity=4 coupling=medium effort=S
- name: API client and mutation conventions
- paths: dashboard/src/api/client.js, dashboard/src/api/queries.js, dashboard/src/api/refreshKeys.js, dashboard/src/api/apiBase.js
- summary: Fetch wrapper with ApiError {status, detail} where status 0 means unreachable, 401 broadcast to listeners, X-Requested-With header on writes, plus hierarchical query keys, soft() 404-to-null, and a useAction mutation wrapper that standardises success/failure toasts, inline errors, silent mode and invalidation.
- interface: api.*, ApiError, keys, useAction, useInvalidate, inlineErrors, silent, errorText
- external: @tanstack/react-query, sonner
- parameterise: Endpoint list and key factory per app; error copy; auth redirect handler.
- evidence: client.js lines 1-120 and queries.js read; used by all pages.

## content-machine / cm-format-and-zone-lib  [experience]  reuse=4 maturity=4 coupling=low effort=S
- name: Format and time-zone helpers
- paths: dashboard/src/lib/format.js, dashboard/src/lib/zone.js, dashboard/src/app/useZone.js
- summary: Date, relative time, duration, number, percent, INR and pluralize helpers plus a wall-date time-zone approach (a Date whose local fields read as the brand's zone, converted at the edges, DST-safe) with validZone and zone abbreviations.
- interface: 
- external: 
- parameterise: Locale and currency from config instead of hardcoded 'en', 'en-US' and 'en-IN'.
- evidence: 251 and 102 lines read.

## edubuddy / format-indian-numbers-money  [experience]  reuse=4 maturity=4 coupling=low effort=S
- name: Indian number, currency and compact-scale formatters
- paths: src/lib/money.ts
- summary: Intl en-IN formatters: formatINR (whole rupees, precise option for receipts), formatINRCompact (lakh/crore with k for thousands, 3 significant-digit rules, never K/M/B), formatCount (lakh grouping), parseRupeeInput (accepts '1,23,456', '₹1234.50', returns null not NaN), plus exact splitPaise/allocateProportionally/basis-point helpers.
- interface: formatINR(paise, {precise?}); formatINRCompact(paise); formatCount(n); parseRupeeInput(str); toPaise/toRupees; splitPaise; allocateProportionally.
- external: 
- parameterise: Wrap in a createMoneyFormatter({locale, currency, compactScales}) so other locales/currencies reuse the same API; add tests for rounding edges (99,999 vs 1,00,000).
- evidence: Used by every page and every chart via ValueFormat. Header comment explains why (₹12,34,567 legible vs ₹1,234,567). splitPaise/allocateProportionally are covered by engine.test.ts; the display formatters have no tests.

## getfit / qr-encoder-zero-dep  [platform]  reuse=4 maturity=4 coupling=low effort=S
- name: Zero-dependency ISO 18004 QR encoder (SVG)
- paths: src/modules/access/qr.ts, src/modules/access/qr.test.ts
- summary: 586-line QR Code encoder emitting SVG, tested against a reference encoder.
- interface: qr.ts text -> matrix/SVG
- external: 
- parameterise: None.
- evidence: qr.test.ts compares with a reference implementation.

## getfit / ist-date-utils  [platform]  reuse=4 maturity=4 coupling=low effort=S
- name: Fixed-offset IST date and day-bucket helpers
- paths: src/lib/dates.ts, src/lib/dates.test.ts, src/modules/dashboard/ist.ts, src/modules/broadcasts/days.ts
- summary: Fixed UTC+5:30 arithmetic and minutesOfDay in the product timezone so results do not depend on the host timezone. Three overlapping implementations exist and should be merged into one.
- interface: dates.ts exports (minutesOfDay, day helpers), ist.ts, days.ts
- external: 
- parameterise: Timezone offset becomes a parameter; consolidate the three files.
- evidence: dates.test.ts; the Date.getHours() server-timezone bug (5.5 hour error) is documented.

## gmblr / intl-formatters-and-natural-language-numbers  [experience]  reuse=4 maturity=4 coupling=low effort=S
- name: Intl-based formatters (en-IN currency, venue-timezone dates, ordinals, relative days)
- paths: src/research.ts:447-526, src/research.ts:1339-1355, src/research.ts:1493-1534, src/ResearchView.tsx:90-99, src/App.tsx:85-90, src/domain.ts:49-78
- summary: Formatter set: money(paise) via Intl en-IN INR, percent (max 1 fraction digit), timestamp 'D Mon YYYY, h:mm am IST' always with the year, dayText with weekday, dayAge (today / yesterday / N days ago) using the service's clock not the phone's, ordinal(n) with 11-13 handled, inHundred(p), ofRaces(rate, n), timeText, localStart, plus exact fractional/decimal price parsing in BigInt.
- interface: pure functions with (value, timezone) signatures
- external: 
- parameterise: Collect in @foundry/format with locale/currency/timezone config; de-duplicate ordinal/money.
- evidence: research.test.ts (1,722 lines) covers these helpers; ordinal is implemented twice (ResearchView.tsx:657 and research.ts:1339).

## harness / format-library  [experience]  reuse=4 maturity=4 coupling=low effort=S
- name: Locale-aware formatting library (INR/Indian grouping, relative time)
- paths: src/lib/format.ts, tests/foundation/format.test.ts
- summary: Pure formatters: num (western/Indian grouping), money (INR with K/L/Cr compact, USD K/M/B, U+2212 minus, approx), pct, confidenceLabel, countdown, duration, relTime, dayLabel, 24-hour clock, fullDate, bytes, plural, truncate, initials.
- interface: named exports in src/lib/format.ts
- external: 
- parameterise: Replace hard-coded en-IN with a locale argument or Intl-backed config; keep Indian grouping as an option.
- evidence: tests/foundation/format.test.ts

## isw / locale-india-formatters  [experience]  reuse=4 maturity=4 coupling=low effort=S
- name: Locale formatters (INR, Lakh/Crore, IST, hydration-safe)
- paths: packages/ui/src/lib/format.ts, apps/site/src/lib/format.ts, apps/site/src/lib/phone.ts, apps/club/src/lib/phone.ts
- summary: formatMoney (minor units + ISO currency, optional compact Indian Cr/L/K or standard K/M/B/T notation) built on toFixed to avoid SSR/client mismatch, sumByCurrency and formatMoneyByCurrency that never blend currencies, formatNumber en-IN, formatPercent, formatDate/DateTime/RelativeTime in Asia/Kolkata, HIDDEN_CURRENCIES (AED shows an em dash), plus per-app phone normalisers.
- interface: formatMoney(minor,currency,{compact}), sumByCurrency, formatMoneyByCurrency, formatNumber, formatPercent, formatDate/DateTime/RelativeTime, DISPLAY_TIME_ZONE, HIDDEN_CURRENCIES, isCurrencyHidden, initials; site: toInternationalPhone, looksLikePhone; club: toE164
- external: 
- parameterise: Locale, default currency, display timezone, hidden currencies.
- evidence: Used by console, club and site; deterministic output documented in comments.

## nitksaa / state-machine-with-db-checks  [platform]  reuse=4 maturity=4 coupling=medium effort=M
- name: Pure state machine + optimistic-concurrency transition + mirrored CHECK constraints
- paths: src/lib/submissions/state-machine.ts, src/lib/submissions/transition.ts, src/lib/submissions/types.ts, src/db/migrations/0001_trigram_and_constraints.sql, tests/unit/queue/
- summary: validateTransition() is pure and returns the offending field; transition.ts applies it in one transaction with UPDATE ... WHERE state = from (optimistic concurrency), inserts the audit event and the notification row atomically; the same rules are duplicated as DB CHECK constraints (rejection needs reason, published needs URL, consent required, contact required) so a future code path cannot violate them.
- interface: TRANSITIONS table, validateTransition(from, to, ctx) -> {ok}/{ok:false, field, message}, transitionSubmission(...).
- external: 
- parameterise: Replace states and guards; the shape (pure validator + concurrent-safe UPDATE + same-transaction audit/outbox + CHECK mirror) is the reusable part. Known gap: the obituary second-reviewer rule only checks distinct id (AUDIT D29).
- evidence: tests/unit/queue (10 files), tests/unit/submissions (9 files), e2e acceptance/decisions.spec.ts.

## stridez / formatting-time-money-helpers  [experience]  reuse=4 maturity=4 coupling=medium effort=S
- name: Formatting helpers: IST time, Indian currency, ordinals, absent-value rule
- paths: src/lib/format.ts, src/lib/time.ts
- summary: IST-only 24-hour times, long, medium and short dates, relative-to-now, season labels; integer paise money with en-IN digit grouping and lakh/crore short forms; ordinals; metres and race-time formatting; form-book margin vocabulary; the absent value renders as an em dash.
- interface: formatDateLong/Medium/Short, relativeToNow, seasonLabel, formatPrizeShort, formatOrdinal, formatGoing, formatGrade.
- external: 
- parameterise: Parameterise time zone and locale; drop racing-only formatters.
- evidence: Used by every surface; D10 decision; covered by racing and shell tests.

## tcktng / formatters-en-in-ist  [experience]  reuse=4 maturity=4 coupling=medium effort=S
- name: en-IN currency and IST date formatters
- paths: src/lib/format.ts, src/lib/dates.ts
- summary: fmtPrice ('Free' for 0, 'See details' for PRICE_UNKNOWN -1, whole rupees unless paise present), fmtPriceOnwards, fmtAmount (always 2 decimals); Intl.DateTimeFormat('en-IN', {timeZone:'Asia/Kolkata'}); istDayKey, istDayOffset, publicName, istLocalInputValue, parseIstInput; times render after mount to stay hydration-safe.
- interface: fmtPrice, fmtAmount, fmtPriceOnwards, fmtDate, fmtDateFull, fmtDateTime, istDayKey, istDayOffset.
- external: 
- parameterise: locale, currency, timezone as config.
- evidence: Used app-wide; three duplicate copies elsewhere show drift risk.

## vep / institution-timezone-localdate  [platform]  reuse=4 maturity=4 coupling=low effort=S
- name: Institution-timezone local date helper
- paths: apps/api/src/shared/calendar.ts, apps/api/test/calendar.test.ts
- summary: localDate(at) via Intl.DateTimeFormat('en-CA', {timeZone: INSTITUTION_TIMEZONE}). Fixes the bug where toISOString().slice(0,10) rolled the day at 05:30 IST on a UTC host so students got yesterday's plan. The Python gateway rate limiter still uses server-local date.today().
- interface: localDate(at: Date): string (YYYY-MM-DD)
- external: env INSTITUTION_TIMEZONE
- parameterise: Per-tenant timezone instead of a process env; default value (Asia/Kolkata).
- evidence: calendar.test.ts documents the IST vs UTC failure

## web-dashboard / ttl-version-cache  [platform]  reuse=4 maturity=4 coupling=low effort=S
- name: TTL plus data-version cache
- paths: src/ttlCache.js
- summary: A 48-line bounded Map cache whose entries die by clock or by a version number; every API write bumps dataEpoch so a cached page that states a balance is never served after the write that changed it.
- interface: createTtlCache({ttlMs, max, now}) returns get(key, version), set(key, version, value), clear(), size
- external: 
- parameterise: None. Pair it with a global write counter in the HTTP layer.
- evidence: Created after twenty clients looping on the portal link pinned a core; used by the client portal.

## web-dashboard / preferences-store  [experience]  reuse=4 maturity=4 coupling=low effort=S
- name: Guarded localStorage preferences with typed, self-healing readers
- paths: dashboard/preferences.js
- summary: createPreferences(storageProvider) with enum, array, boolean, string, set, setArray, remove. Every access is try/catch guarded; typed readers delete values they cannot use so a malformed saved value falls back to the default. UMD-style, usable in Node and the browser.
- interface: createPreferences(() => localStorage) returning enum/array/boolean/string/set/setArray/remove; exposed as globalThis.DashboardPreferences
- external: 
- parameterise: Namespace keys, add JSON object and number readers, add a storage-event subscription.
- evidence: 77 lines, referenced by scripts/smoke-test.js, used by the theme, density, columns, grouping and collapsed-set persistence.

## edubuddy / ui-cn-and-text-helpers  [experience]  reuse=5 maturity=3 coupling=low effort=S
- name: cn() class merge and UI text helpers
- paths: src/lib/utils.ts
- summary: cn = twMerge(clsx()). Also pure helpers the UI leans on: clamp, percent (zero-safe), formatPercent, groupBy, sum, median, percentile (linear interpolation), initials, stableIndex, pluralize, truncate (word boundary), maskIdentifier (last four, bullet mask), formatPhone (+91 98765 43210), greetingName (strips Mr/Mrs/Dr/Shri/Smt honorifics before taking the first token).
- interface: cn(...ClassValue[]); percentile(values, p); greetingName(fullName); maskIdentifier(value, visible); formatPhone(phone); truncate(text, max).
- external: clsx ^2.1.1, tailwind-merge ^3.6.0
- parameterise: Split into cn.ts and text.ts; make formatPhone country-aware (libphonenumber) and honorific list configurable; add tests.
- evidence: cn is used by every component; greetingName used by the dashboard greeting; no unit tests (only ledger tests exist).

## mrko / format-helpers-en-in  [experience]  reuse=5 maturity=3 coupling=low effort=S
- name: Formatting and utility helpers (en-IN)
- paths: agency-os/src/lib/utils.ts, agency-os/src/lib/export.ts
- summary: cn (clsx only, no tailwind-merge), formatCurrency (Intl en-IN INR, 0 decimals), formatDate (en-IN, '3 Mar 2026'), getInitials, getRelativeTime (Today/Yesterday/N days/weeks/months ago), nextInvoiceNumber (INV-0001), plus downloadCSV and downloadJSON.
- interface: cn(...classes), formatCurrency(n), formatDate(iso), getInitials(name), getRelativeTime(iso), nextInvoiceNumber(existing), downloadCSV(rows, filename), downloadJSON(data, filename)
- external: 
- parameterise: Take locale and currency from one config object; add tailwind-merge to cn so variant overrides work; 29 + 23 direct toLocale*('en-IN') calls and 14 'en-US' calls bypass these helpers.
- evidence: Used across pages; no tests.

## picasso / ciede2000-colour-library  [platform]  reuse=3 maturity=5 coupling=low effort=S
- name: Colour science: CIEDE2000, contrast, k-means palette
- paths: src/lib/colour/ciede2000.ts, src/lib/colour/convert.ts, src/lib/colour/contrast.ts, src/lib/colour/extract.ts, src/lib/colour/kmeans.ts, src/lib/colour/prng.ts, src/lib/colour/types.ts
- summary: Pure TypeScript colour conversions, CIEDE2000 verified against the 34-pair reference table to 1e-4, WCAG contrast, and deterministic seeded k-means dominant-colour extraction.
- interface: ciede2000, deltaE2000Hex, nearestByDeltaE, hexToLab, hexToRgb, rgbToLab, labToHex and the rest of the exact sRGB/linear/XYZ/Lab conversions ...
- external: sharp ^0.33.5 (pixel measurement only)
- parameterise: None; copy as a package.
- evidence: tests/unit/gates/{ciede2000,colour,palette-gate,palette-photographic}.test.ts; 34-pair published reference table to 1e-4.

## picasso / locale-formatters  [experience]  reuse=5 maturity=3 coupling=low effort=S
- name: en-IN formatting and string utilities
- paths: src/lib/utils.ts
- summary: cn (clsx + tailwind-merge), money (INR, lakh grouping, compact, exact), number, percent, duration, relative time, date, initials, titleCase, slugify, clamp, pluralise, stableStringify and small collection helpers.
- interface: cn, formatMoney, formatMoneyExact, formatCompactMoney, formatNumber, formatPercent, formatDuration, formatRelative, formatDate, initials, titleCase, slugify, clamp, pluralise, stableStringify, groupBy, sum, mean, unique, truncate
- external: clsx ^2.1.1, tailwind-merge ^3.0.2
- parameterise: Make locale and currency configurable instead of hard-coded en-IN / INR; add tests (none exist).
- evidence: Used everywhere; no tests; stray toLocale* calls elsewhere use other locales.

## vep / fastify-api-kernel  [platform]  reuse=5 maturity=3 coupling=medium effort=M
- name: Fastify 5 API kernel: error contract, principal hook, health
- paths: apps/api/src/app.ts, apps/api/src/server.ts, apps/api/package.json, apps/api/tsconfig.json, apps/api/vitest.config.ts
- summary: buildApp(ctx) skeleton worth extracting: ZodError mapped to 400 invalid_request with issues, gateway timeout mapped to 503, other 500s logged with method/path/stack but never the body (children's data), a preHandler that resolves the principal (admin key, session cookie, dev header), requireAuth/requireAction, a health route, and boot sequence runMigrations then listen on '::' then logReadiness. Do not copy the 1,932-line route body.
- interface: buildApp(ctx): FastifyInstance; about 125 route registrations (61 under /api/erp) under /api/* plus public /verify/:credentialId; GET /api/health (shallow, no DB check)
- external: fastify, zod, tsx, env PORT, env DATABASE_URL
- parameterise: Split routes into per-module Fastify plugins; add rate limiting, CORS, helmet, request id; make error-status mapping consistent (attendance 403/400, ERP 422/404, ad hoc today); deep health check; compile instead of tsx in production.
- evidence: api.test.ts and audit-regressions.test.ts (400 vs 500 fix); runs on Railway

## cc / app-utils-formatters  [platform]  reuse=4 maturity=3 coupling=low effort=S
- name: App utilities (cn, formatters, status colors)
- paths: agencyos/src/lib/utils.ts, agencyos/src/lib/store.ts
- summary: cn (clsx + tailwind-merge), formatDate and formatCurrency via Intl en-IN/INR, getMonthName, getInitials, slugify, calculateProgress, getStatusColor (maps ~20 status strings to success/warning/error/info/neutral), plus store.ts helpers getUniqueValues and filterBySearch.
- interface: cn(...classes); formatDate(d); formatCurrency(amount, currency='INR'); getMonthName(1-12); getInitials(name); slugify(text); calculateProgress(delivered, quota); getStatusColor(status)
- external: clsx ^2.1.1, tailwind-merge ^3.4.0, class-variance-authority ^0.7.1 (installed, never imported)
- parameterise: Locale and currency from app config; status->tone map per domain
- evidence: Imported across most pages; no tests

## cohost / referral-program  [platform]  reuse=3 maturity=4 coupling=medium effort=M
- name: Refer-and-earn rules and reward processing
- paths: lib/auth/referral-rules.ts, lib/auth/referrals.ts, components/referrals, app/(dashboard)/referrals
- summary: Pure rules (464 lines): referred trial 21 days, referrer +14 days, at most 5 rewarded friends, Gmail dot/plus/googlemail alias normalisation against self-referral, reward only after email verification, once per mailbox, trial horizon clamp of 120 days, ledger built from referral_joined notifications.
- interface: decideReferralReward, processReferralReward, normalizeEmailKey, isSelfReferral, nextTrialEnd, summarizeReferrals; awardReferralIfDue, scheduleReferralHeal.
- external: 
- parameterise: Trial lengths, reward days, cap, reward currency (days of trial).
- evidence: Tests: signup-referral-rules, -cap, -durable, -payout.

## content-machine / public-share-links  [platform]  reuse=3 maturity=4 coupling=medium effort=M
- name: Token-scoped public share links (calendar, plan, report, bio) with click tracking
- paths: tools/api_links.py, tools/api_bio.py, tools/api_reports.py, tools/lib_plan.py, dashboard/src/SharedCalendar.jsx, dashboard/src/PublicBioPage.jsx, dashboard/src/PublicReportPage.jsx
- summary: No-login pages reached by an unguessable token: shared calendar, shared plan, frozen reports, and a bio link page; a tracked-link redirect counts clicks (post_links). Public path prefixes bypass the auth middleware by design.
- interface: /api/calendar/public/, /api/plan/public/, /api/bio/public/, /api/reports/public/; React routes /calendar/shared/:token, /bio/:slug, /reports/:token.
- external: env: PUBLIC_BASE_URL
- parameterise: Resource types and token table; expiry and revocation.
- evidence: Tests: test_calendar_share, test_plan_share, test_report_shares, test_bio_page, test_link_tracking, test_reshare. Gotchas: link tracking once put localhost/Railway domains into public posts, so only public https bases are accepted; share tokens are the only non-password credential.

## edubuddy / format-ist-dates-durations  [experience]  reuse=4 maturity=3 coupling=low effort=S
- name: Date, time, relative-time and duration formatters (IST, en-IN)
- paths: src/lib/datetime.ts
- summary: Module-level cached Intl.DateTimeFormat instances pinned to Asia/Kolkata: formatDate (DD/MM/YYYY), formatDateMedium, formatDayMonth, formatTime (am/pm), formatDateTime, weekday, month-year; formatMinutes (minutes-from-midnight to '8:40 am'), formatRelative ('just now', '12 min ago', 'yesterday', then absolute), formatDuration ('826ms', '1.2s', '3m 20s'), daysBetween, startOfDayIST, academicYearLabel (April-March '2026-27'), isWithinQuietHours.
- interface: formatDate/formatDateMedium/formatDateTime/formatTime/formatRelative(d, now)/formatDuration(ms)/academicYearLabel(d).
- external: 
- parameterise: Inject timezone and locale (tenant setting); add week-start and fiscal-year options; add tests; drive chart date labels from the same formatters.
- evidence: formatDateTime/formatRelative/formatDuration drive tables and badges in the screens. DD/MM/YYYY formatDate is not used by any current page (screens show '14 Aug 2026'), contradicting CLAUDE.md. No tests. Chart x-labels come from SQL to_char in the DB time zone, not from these helpers.

## isw / staff-guide-generator  [platform]  reuse=4 maturity=3 coupling=medium effort=M
- name: In-app staff guide with Playwright-refreshed screenshots
- paths: apps/web/lib/guide, apps/web/app/(dashboard)/guide, apps/web/playwright.guide.config.ts, apps/web/e2e-guide, apps/web/public/guide
- summary: Guide content as typed TypeScript modules with screenshots regenerated by a dedicated Playwright config, so documentation can be refreshed from the running app.
- interface: guide content types, screenshot task.
- external: @playwright/test
- parameterise: Guide topics as module manifests.
- evidence: staff-guide.spec.ts; known gap: some copy overpromises ('Mark sent' only changes status; 'retried automatically' only when someone runs the job).

## nitksaa / formatters-locale-utils  [experience]  reuse=4 maturity=3 coupling=low effort=S
- name: Locale-aware formatting helpers (en-IN numbers, Asia/Kolkata dates)
- paths: src/lib/utils.ts, src/components/queue/format.ts, src/components/campaigns/format.ts, src/components/coverage/format.ts, src/components/roster/format.ts
- summary: cn() (clsx + tailwind-merge), formatNumber (en-IN grouping), pct, initials, truncate, workingDaysBetween and a human-quotable reference generator (alphabet without 0/O/1/I/L, NITK-XXXX). Nine per-feature format.ts files re-implement date and number formatting and have drifted (43 en-IN vs 14 en-GB uses).
- interface: cn, formatNumber, pct, initials, truncate, workingDaysBetween, reference generator
- external: 
- parameterise: Collapse the nine format.ts into one Intl-based module with locale and time zone injected from config.
- evidence: no unit test located for utils.ts or the per-feature format.ts files; drift found by grep of toLocaleString and Intl usage (43 en-IN vs 14 en-GB)

## stridez / time-format-utils  [platform]  reuse=3 maturity=4 coupling=medium effort=S
- name: IST single-clock time helpers and generic utilities
- paths: src/lib/time.ts, src/lib/format.ts, src/lib/utils.ts, tests/foundation/format.test.ts
- summary: time.ts holds the one 24-hour Asia/Kolkata clock (istDate, addDays, daysBetween, istInstant, istTime, isToday, relativeToNow, season labels), format.ts has display formatters, and utils.ts has cn (clsx plus tailwind-merge), a mulberry32 rng, hashString and slugify. Convention: store UTC, render IST, money in integer paise, distance in integer metres, durations in integer ms.
- interface: IST; istDate; addDays; daysBetween; istInstant; istTime; formatDateLong; formatDateShort; relativeToNow; cn; rng; hashString; slugify.
- external: clsx, tailwind-merge, env: TZ (set to Asia/Kolkata in CI)
- parameterise: Generalise the timezone to a config constant; drop going and ordinal formatters that are racing-specific.
- evidence: tests/foundation/format.test.ts.

## tcktng / ist-timezone-date-utils  [platform]  reuse=3 maturity=4 coupling=low effort=S
- name: Pinned-timezone date helpers and server TZ pin
- paths: src/lib/dates.ts, src/instrumentation.ts, scripts/test-ist-input.ts, scripts/test-date-correctness.ts, scripts/run-tests.mjs
- summary: Every user-visible date in one fixed timezone: server TZ set at boot, day-key/offset/window helpers, datetime-local round-trip helpers and a test runner that repeats the date suites under UTC, Asia/Dubai and America/New_York.
- interface: dates.ts: IST='Asia/Kolkata', istDayKey, istDayOffset, endOfDay, getWeekendWindow, getTodayWindow, getMonthWindow, istLocalInputValue(d), parseIstInput(value). instrumentation.ts sets TZ=Asia/Kolkata (more: platform.md)
- external: 
- parameterise: The IANA zone constant to a config value; rename IST helpers.
- evidence: Suites test-ist-input, test-date-correctness, test-quick-list under TZ variants.

## vep / locale-format-helpers  [experience]  reuse=4 maturity=3 coupling=low effort=S
- name: Indian locale formatting helpers (INR, en-IN dates, local ISO date)
- paths: apps/web/src/components/erp-kit.tsx, apps/web/src/components/audit-trail.tsx, apps/web/src/components/maestro-live.tsx, apps/api/src/modules/erp/documents.ts
- summary: inr(n) = ₹ + Math.round(n).toLocaleString('en-IN') (lakh grouping); timestamps via toLocaleString('en-IN', {day:'2-digit', month:'short', hour, minute}); local ISO date via Intl.DateTimeFormat('en-CA'); PDF variant prints 'Rs.' because Helvetica has no rupee glyph.
- interface: inr(value); toLocaleString('en-IN', opts); new Intl.DateTimeFormat('en-CA').format(d)
- external: Intl
- parameterise: One formatters module taking locale + currency + timezone from config; the payroll month still uses toISOString (UTC).
- evidence: Timezone rationale documented (INSTITUTION_TIMEZONE); one UTC slip remains in StaffPanel.

## cc / express-ts-service-skeleton  [platform]  reuse=3 maturity=3 coupling=low effort=S
- name: Express + TypeScript service skeleton
- paths: src/app.ts, src/index.ts, src/config/index.ts, src/middleware/errorHandler.ts, src/routes/index.ts, tsconfig.json, .eslintrc.json, .prettierrc, .prettierignore, package.json
- summary: Express 4 + TS service skeleton: helmet + cors(origin from env), json/urlencoded parsing, /api router with a discovery root, GET /health, notFound + error middleware (AppError.statusCode, stack only in development), dotenv config object, graceful SIGTERM/SIGINT shutdown, strict tsconfig, ESLint + Prettier.
- interface: default export `app` (src/app.ts) kept separate from listen() in src/index.ts so supertest can import it; config {nodeEnv, port, corsOrigin}; errorHandler/notFoundHandler; AppError {statusCode?}; npm scripts dev/build/start/test/test:coverage/lint/lint:fix/format
- external: express ^4.21.0 (resolved 4.22.3), cors ^2.8.5, helmet ^7.1.0 (7.2.0), dotenv ^16.4.5, typescript ^5.4.5 (resolved 5.9.3), ts-node-dev ^2.0.0, env: NODE_ENV, PORT, CORS_ORIGIN
- parameterise: Drop the in-memory users demo (src/routes/userRoutes.ts); add request validation, auth, rate limiting, structured logger + request id; CORS_ORIGIN must not default to '*' in production; add a force-exit timer to shutdown; pin a lockfile; fix lint script quoting/tsconfig for tests
- evidence: 12 supertest tests pass (verified by running in a scratch copy); tsc build passes; no production-use evidence; no CI

## cohost / embeddable-booking-widget  [platform]  reuse=3 maturity=3 coupling=medium effort=S
- name: Embeddable booking button and iframe page
- paths: public/embed/booking-button.js, app/embed/booking, next.config.js, lib/guest/embed-form-rules.ts
- summary: A 217-line script that resolves its own origin from the script tag and opens the booking page in an iframe, plus an /embed/* route group whose headers allow framing from anywhere while the rest of the site is SAMEORIGIN.
- interface: <script src=.../embed/booking-button.js> with data attributes; the /embed/booking route group.
- external: 
- parameterise: Target route and styling.
- evidence: Tests: guest-embed-form, guest-portal-view.

## content-machine / legal-pages  [platform]  reuse=3 maturity=3 coupling=low effort=S
- name: Public privacy, terms and data-deletion pages
- paths: tools/lib_legal.py
- summary: Serves /privacy, /terms and /data-deletion, which Meta and Google app review require before OAuth apps can go live.
- interface: Three public HTML routes.
- external: env: PRIVACY_CONTACT_EMAIL, LEGAL_ENTITY_NAME
- parameterise: Entity name, contact, retention text.
- evidence: Tests: none named for it. Gotchas: content is the owner's own legal text and must be reviewed per app; docstring-level read.

## content-machine / retry-backoff  [platform]  reuse=3 maturity=3 coupling=low effort=S
- name: Retry with exponential backoff decorator
- paths: tools/lib_retry.py
- summary: retry_with_backoff(max_attempts=3, base_delay=2.0, max_delay=30.0, jitter=True) decorator; retries 429/500/502/503/504 responses and ConnectionError/TimeoutError/OSError, raises MaxRetriesExceeded with the last error.
- interface: @retry_with_backoff(...) on a function; MaxRetriesExceeded exception.
- external: lib_logger
- parameterise: Per-call retryable set; never use it around a non-idempotent send (see exactly-once-send-claim).
- evidence: Tests: none named for it. Gotchas: OSError is treated as retryable, which is broad; the publishing path deliberately avoids auto-retry after an accepted request.

## planet-group / tenant-scaffolder-cli  [platform]  reuse=3 maturity=3 coupling=high effort=S
- name: New-tenant scaffolder that writes a full starter data pack and registers it
- paths: tools/new-city.mjs, apps/dashboard/src/app/api/cities/route.ts
- summary: Creates cities/<id>/ from nothing: city.json (status preview), directory.json (emergency 112/108 plus transit placeholder), events.json [], starter draft guide, five draft registries, sources.json (AllEvents and Townscript URLs, one recurring fixture, rules), monetization.json (four sponsorship tiers at INR 3,500 / 9,000 / 15,000 / 45,000, newsletter config, two sponsor slots), registers the tenant in cities/_network/network.json and runs assets.mjs. Id is sanitised to [a-z0-9-]; refuses to overwrite. Gotchas: Everything is inline JS template literals (no template files). Defaults hard-code I…
- interface: node tools/new-city.mjs <cityId> [brandName] [domain] [region]; POST /api/cities {cityId, brandName?, domain?, region?}.
- external: node:fs, node:child_process
- parameterise: Template directory plus variables; per-vertical presets; remove hard-coded pricing and URLs.
- evidence: Used to create the six tenants. Tests: none

## vep / demo-mode-sandbox  [platform]  reuse=3 maturity=3 coupling=high effort=M
- name: DEMO_MODE seeded sandbox with readiness blocker
- paths: apps/api/src/modules/demo/seed.ts, apps/api/src/app.ts, apps/api/test/demo.test.ts
- summary: POST /api/demo/session and /api/demo/faculty-session mint real sessions for seeded adult demo identities (tutoring consent only, course and verified answers seeded, cap 500) only when DEMO_MODE=true; DEMO_MODE=true is itself a readiness blocker in production posture. 902-line seed with a hard-coded domain.
- interface: demoEnabled(), createDemoSession, createDemoFacultySession; /api/demo/*
- external: env DEMO_MODE
- parameterise: Seed data and personas; keep the gate and the readiness check as the reusable part.
- evidence: demo.test.ts

## web-dashboard / format-helpers-en-gb-inr  [experience]  reuse=3 maturity=3 coupling=medium effort=S
- name: Date, duration, number and rupee formatters
- paths: dashboard/app.js
- summary: timeAgo (just now / Nm / Nh / Nd then absolute after 30 days), formatDate ('22 Aug 2026', en-GB), shortDate, dueCopy, formatMs (ms or 2-decimal s), formatNumber (browser locale), formatPct, scoreTone, inr/inrWhole/paiseInput/rupees, formatPhone.
- interface: timeAgo(iso, absolute), formatDate(iso), dueCopy(iso), formatMs(ms), inr(paise), formatPhone(value)
- external: 
- parameterise: Single locale and currency config, one Intl-based implementation, store money as integer minor units (already the pattern).
- evidence: app.js 1052-1150 and 21927 onward; chart day formatters and formatNumber use the browser locale while others pin en-GB (inconsistent).

## cc / multi-stage-content-approval-workflow  [platform]  reuse=4 maturity=2 coupling=medium effort=M
- name: Two-stage (internal then client) approval workflow
- paths: agencyos/src/app/(dashboard)/calendar/page.tsx, docs/sops/03-content-approval-workflow.md, agencyos/prisma/schema.prisma
- summary: State machine for a calendar: DRAFT -> INTERNAL_REVIEW -> INTERNAL_APPROVED -> CLIENT_REVIEW -> CLIENT_APPROVED (+ CHANGES_REQUESTED), with approver name/date audit fields, visual progress indicator, 'Send to Client' share step, and auto-generation of design/content/schedule tasks when the client approves. Documented as SOP 03 with timeboxes (internal 24h, client 48h, revisions 24h, 2 included rounds).
- interface: CalendarApprovalStatus union; handleCalendarApproval(calendarId, 'internal'/'client'); handleSendToClient(calendar); CalendarApprovalModal
- external: 
- parameterise: Generic stage list + transition table + role-per-transition; persisted audit log (who/when/note); reminders (escalate after 48h per SOP); notifications; server-side transition guard
- evidence: SOP written in detail; UI implemented on mock state; DB model only has single-stage approvedById/approvedAt

## cc / task-management-board  [platform]  reuse=4 maturity=2 coupling=medium effort=M
- name: Task board with departments, priorities and filters
- paths: agencyos/src/app/(dashboard)/tasks/page.tsx, agencyos/src/app/api/tasks/route.ts, agencyos/src/lib/store.ts, agencyos/prisma/schema.prisma
- summary: Task model (priority LOW..URGENT, status TODO/IN_PROGRESS/REVIEW/COMPLETED/BLOCKED, department, assignee, client, due date, tags) with list/kanban views, department tabs, client/assignee/priority/search filters, attachments, edit modal, random completion micro-copy, and generateTasksFromCalendar(posts) that makes design (-3d), content review (-2d) and schedule (0d) tasks per post.
- interface: GET/POST/PATCH /api/tasks (filters status, clientId, assigneeId); generateTasksFromCalendar(posts, clientName, clientId); filterBySearch(items, query, fields); getUniqueValues(items, key)
- external: @prisma/client, lucide-react
- parameterise: Department list and default assignees from config; due-date offsets; subtasks/dependencies (PRD asks, schema lacks); real attachment storage; audit trail
- evidence: DB-backed list/create/status-drag; edit path likely broken (see crud pattern); no tests

## clinicos / growth-referral-loops  [platform]  reuse=4 maturity=2 coupling=high effort=L
- name: Referral and growth loops
- paths: backend/src/routes/referrals.js, backend/migrations/038_referrals.sql, backend/migrations/040_patient_referral_growth.sql, backend/migrations/041_doctor_colleague_growth_and_care_circles.sql
- summary: Referral invites, credit wallet, colleague free months and care circles; reward issuance is not atomic.
- interface: routes/referrals.js including POST /patient-invites/:id/reward.
- external: 
- parameterise: Generic referral code, reward rules table, transactional reward ledger.
- evidence: Reward uses pooled BEGIN/COMMIT on different connections with no double-reward guard (verified by reading).

## clinicos / reviews-and-reputation  [platform]  reuse=4 maturity=2 coupling=medium effort=M
- name: Reviews and reputation
- paths: backend/migrations/016_marketing.sql, backend/src/routes/public.js, frontend/src/pages/patient/PublicReview.jsx
- summary: clinic_reviews, public review page, tenants.reputation_config and review-request flow.
- interface: Public review submit and list routes.
- external: 
- parameterise: Review target entity, moderation, aggregation.
- evidence: Seed migrations insert fake reviews into production tenants.

## expenseflow / inr-money-date-formatters  [experience]  reuse=4 maturity=2 coupling=low effort=S
- name: Rupee money, date, clock and short-id formatters
- paths: dashboard/index.html:1115-1124, tools/notify.py:15-20
- summary: JS fmt uses toLocaleString('en-IN', {minimumFractionDigits: 2}) with a rupee prefix; tick() renders long en-IN date and 12-hour clock every second; Python _fmt_amount uses :,.2f; short ID is the last 8 characters of the UUID.
- interface: fmt(n); tick(); _fmt_amount(amount); _short_id(expense_id)
- external: 
- parameterise: Single Intl-based formatter pair (JS and Python) with locale, currency, min and max fraction digits and grouping from config; shared short-id helper.
- evidence: Measured bugs: report average prints 3 decimals (rupee 4,868.641); JS uses lakh grouping while Python uses million grouping; short ID is uppercase in the dashboard and lowercase in Telegram; Currency setting ignored; rupee sign hard-coded in at least 8 places.

## legalflow / fastapi-spa-host-skeleton  [platform]  reuse=4 maturity=2 coupling=low effort=S
- name: FastAPI app + static SPA host skeleton
- paths: main.py (app setup L19-36, serve_frontend L685-694), render.yaml (startCommand), requirements.txt
- summary: Single-file FastAPI app: CORSMiddleware, StaticFiles at /static, startup hook running init_db and makedirs('uploads'), all JSON under /api/*, and a catch-all GET that returns static/index.html (SPA fallback). Pydantic request models are declared inline. Gotchas: CORS allow_origins=['*'] combined with allow_credentials=True. The catch-all returns index.html with HTTP 200 for any unknown GET including mistyped /api paths. 695-line main.py with no routers; @app.on_event is deprecated (use lifespan); pydantic v2 deprecates .dict() used throughout.
- interface: uvicorn main:app --host 0.0.0.0 --port $PORT; mounts /static; GET /{full_path:path} SPA fallback
- external: fastapi, uvicorn[standard], python-multipart, pydantic (transitive)
- parameterise: Routers per domain; settings module; lifespan; /healthz and /readyz; CORS origin list; API-prefix 404 instead of SPA fallback; pinned lockfile.
- evidence: Runs locally on port 8000 (progress.md); deploy unverified; no tests.

## clinicos / staff-attendance-and-device-lending  [platform]  reuse=3 maturity=2 coupling=low effort=M
- name: Staff attendance and asset lending
- paths: backend/migrations/027_attendance_lending.sql, backend/src/services/attendance.js, backend/src/services/lending.js, frontend/src/hooks/useAttendance.js, frontend/src/hooks/useLending.js
- summary: Clock in/out records and asset checkout with overdue status computed on read.
- interface: attendance and lending services and routes.
- external: 
- parameterise: Generic timesheet and asset checkout.
- evidence: Scratch tests exist; service bodies only partly read.

## edubuddy / ist-datetime-kit  [platform]  reuse=3 maturity=2 coupling=low effort=S
- name: IST date and time helpers with Indian academic year
- paths: src/lib/datetime.ts
- summary: DD/MM/YYYY IST formatters, daysBetween in IST calendar days, startOfDayIST, addDays, isWithinQuietHours (wraps midnight), academicYearLabel (April to March, e.g. 2026-27), relative and duration formatters.
- interface: formatDate, formatDateMedium, formatDayMonth, formatTime, formatDateTime, formatWeekday, formatMonthYear, formatMinutes, formatRelative, daysBetween, startOfDayIST, addDays, isWithinQuietHours, academicYearLabel, formatDuration.
- external: Intl.DateTimeFormat
- parameterise: Time zone, fixed offset (IST has no DST so a constant offset is correct only there), fiscal-year start month.
- evidence: Used by pages and late-fee tests indirectly; no direct unit tests.

## edubuddy / utils-kit  [platform]  reuse=3 maturity=2 coupling=low effort=S
- name: General utilities (cn, stats, masking, phone and name helpers)
- paths: src/lib/utils.ts
- summary: cn (clsx plus tailwind-merge), clamp, percent, groupBy, sum, median, percentile, initials, stableIndex, pluralize, truncate, maskIdentifier, formatPhone (+91 grouping) and greetingName that strips honorifics.
- interface: cn, clamp, percent, formatPercent, groupBy, sum, median, percentile, initials, stableIndex, pluralize, truncate, maskIdentifier(value, visible=4), formatPhone, greetingName.
- external: clsx, tailwind-merge
- parameterise: formatPhone and the honorific list are India-specific.
- evidence: Used across pages and components; no tests.

## vep / bilingual-message-tables  [experience]  reuse=3 maturity=2 coupling=low effort=M
- name: EN/KN message tables with fallback-to-English lookup
- paths: apps/ai-gateway/gateway/cascade.py, apps/ai-gateway/gateway/guardrails.py, apps/web/src/app/pilot/page.tsx
- summary: Server messages are dict[lang] tables with _msg(table, language) falling back to en; web has SUGGESTED Record<'en'/'kn', string[]> and a language tab switch. Everything else in the UI is English only; there is no i18n library, no locale routing and no lang attribute on Kannada text.
- interface: _msg(table, language); SUGGESTED[lang]; preferred_language (server)
- external: 
- parameterise: Adopt a catalogue (ICU messages) with locale negotiation, per-node lang attributes and an Indic webfont.
- evidence: KN tests in pilot.test.ts and golden evals (platform lens).

## web-design / moon-day-ics-export  [platform]  reuse=2 maturity=3 coupling=medium effort=S
- name: Moon-day engine and ICS export
- paths: websites/mysore-yoga/app.js, websites/mysore-yoga/mysore-moon-days.html
- summary: Moon-day calculation (initMoonDayEngine) with an ICS calendar download (exportMoonDaysICS); the ICS generator is separable.
- interface: 
- external: 
- parameterise: 
- evidence: Live; no tests.

## cc / manifesto-microcopy-engine  [platform]  reuse=2 maturity=2 coupling=high effort=S
- name: Values/manifesto microcopy engine
- paths: agencyos/src/lib/manifesto.ts, agencyos/src/components/manifesto/quote-of-day.tsx
- summary: Deterministic quote-of-the-day (day-of-year modulo list), random task-completion and quality-check prompts, value-driven notification messages. Pattern is reusable (microcopy catalogue + selectors); content is the Merako manifesto.
- interface: getQuoteOfTheDay(); getCompletionMessage(); getQualityPrompt(); MANIFESTO_TAGLINE, MANIFESTO_VALUES, NOTIFICATION_PROMPTS
- external: 
- parameterise: Replace content with per-brand copy file (JSON); keep selector functions
- evidence: Used on login, sidebar, tasks completion toast
