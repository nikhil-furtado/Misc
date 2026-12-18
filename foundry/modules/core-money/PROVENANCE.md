# Provenance: core-money

Never copied into apps (`files.exclude`).

## Sources

- evntx (primary): `packages/domain/money/src/paise.ts` (integer paise, basis-point rates, half-up division), `packages/domain/money/src/format.ts` and `packages/ui/src/lib/format.ts` (integer-only money text, Indian grouping, compact Cr/L, amount in words, fixed month tables for byte-identical SSR, the em dash for missing values), `apps/web/src/lib/india.ts` (GST state table, the mod-36 GSTIN check character, PAN and IFSC shapes), `packages/ui/test/format.test.ts` (ported below).
- getfit (primary): `src/lib/money.ts` (bigint paise engine: largest-remainder `allocate`, `mulDivRound`, round-before-promote compact format), `src/lib/money.test.ts` (ported below), `src/modules/billing/money.test.ts` (cited by the money engine; ported below), `src/modules/enquiries/duplicates.ts` (a phone match is a "where to go instead" list, never a merge: INV-6), `src/modules/billing/pricing.ts` and `src/modules/billing/place-of-supply.ts` (place of supply, inclusive prices backed out to the paisa).
- edubuddy (secondary): `src/lib/money.ts` (Indian grouping edge cases, lakh/crore wording).
- gmblr (secondary): `src/research.ts`, `src/ResearchView.tsx`, `src/App.tsx`, `src/domain.ts` (percent and count display; the natural-language numbers there are not ported, see Deviations).
- isw (secondary): `packages/metrics/src/money.ts`, `apps/web/lib/currency.ts`, `packages/ui/src/lib/format.ts`, `apps/site/src/lib/format.ts` (per-currency exponent registry, `sumByCurrency`, hidden currencies, money by currency: INV-2), `apps/site/src/lib/phone.ts`, `apps/club/src/lib/phone.ts` (phone display).
- nitksaa (secondary): `src/lib/utils.ts`, `src/components/{queue,campaigns,coverage,roster}/format.ts` (date and relative-time helper set, reference), `src/lib/submissions/create.ts` (phone normalisation on public intake: the Indian prefixes and the leading 0).
- stridez (secondary): `src/lib/billing/gst.ts` (backing GST out of an inclusive price, CGST/SGST vs IGST, reconciliation, amount in words), `tests/billing/gst.test.ts` (ported below).
- harness (reference): `src/lib/format.ts`, `tests/foundation/format.test.ts` (listed below).
- mrko (reference): `agency-os/src/lib/utils.ts` (anti-example: direct `toLocale*` calls that bypass the helpers; it became `noRawToLocale`).
- rolo: not available in this container; not cited by this unit.

## Absorbed candidates

- money-core
- format-locale
- india-identifiers
- gst-tax-engine

## Ledger lessons

| Ledger | Class | Where |
|---|---|---|
| L0471 | design | INV-core-money-3 (made a tested invariant with a probe); AGENT.md#gotchas |
| L0472 | design | INV-core-money-18 -> AGENT.md#gotchas; INV-core-money-15 (the lint rule) |
| L0473 | defect | INV-core-money-2 (probe) |
| L0474 | design | INV-core-money-4 (SSR hydration test), INV-core-money-16; AGENT.md#gotchas |
| L0475 | defect | INV-core-money-5 |
| L0476 | design | INV-core-money-19 -> AGENT.md#gotchas; test "prints Rs. on a PDF, where the base fonts have no rupee glyph" |
| L0477 | defect | INV-core-money-6 (security, probe) |
| L0478 | defect | INV-core-money-7 (security, probe) |
| L0804 | design | INV-core-money-3 (golden table, property and probe) |
| L0811 | design | INV-core-money-10 (probe); AGENT.md#gotchas |

Added by this build: INV-1 (allocate sums exactly), INV-8 (phone idempotent), INV-9 (GST reconciles), INV-11 (strict typed amounts, security), INV-12 (symmetric half-up), INV-13 (integer minor units only, security), INV-14 (place of supply), INV-17 (browser-safe entry), INV-20 (design: store minor units).

Candidate verification items: "merged suite, coverage over 95 percent" -> 71+ tests in `test/`, 98.5% statements with @vitest/coverage-v8; "allocate always sums exactly; add/sub inverse" -> INV-1 and "add and sub are inverse, ..." (fast-check, seeded); "port evntx format.test.ts then add golden table" -> `test/format.test.ts`, INV-3 table; "run under TZ=UTC and TZ=America/New_York" -> INV-16 in-process plus whole-suite runs under three zones; "SSR byte-equality for 50 sample values" -> INV-4; "lint rule fixture" -> INV-15; "30 real-format GSTINs including bad check characters" -> INV-7 (30 synthetic GSTINs, see Deviations); "normalisePhone is idempotent" -> INV-8; "golden invoices intra-state, inter-state, SEZ, export" -> `test/gst.test.ts` describe "invoices" and INV-14; "tsc strict, no any" -> strict tsc over src, tests and the example.

## Ported tests

| Source test | Status | New test title or reason |
|---|---|---|
| evntx `packages/ui/test/format.test.ts` "groups the last three digits then pairs (lakh/crore)" | ported | "groups the last three digits then pairs for India, threes elsewhere" |
| evntx same file "formats paise with Indian grouping and two decimals", "is exact at the safe-integer limit (no float drift)" | ported | "prints paise as rupees with lakh grouping and both decimal places" |
| evntx same file "handles negatives and the signed option" | ported | "puts the minus before the symbol, a plus only on request, and no sign on zero" |
| evntx same file "rounds half-up to whole rupees with decimals: 0" | ported | "rounds half-up to whole rupees when fractions are never shown" |
| evntx same file "omits the symbol on request" | ported | "drops zero fractions in auto mode and omits the symbol on request" |
| evntx same file "renders an em dash for non-finite input" | ported | "renders the empty mark for a missing, fractional or unknown-currency value" |
| evntx same file "uses Cr / L / K with half-up rounding at the shown precision", "groups large crore values and keeps the sign" | ported (adapted) | "uses lakh and crore with one decimal, half-up, and groups large crore values" |
| evntx same file "promotes values that round into the next unit" | ported | "[INV-core-money-3] compact amounts round at the current unit ..." and "rounds to whole rupees half-up under a lakh ..." |
| evntx same file "parses grouped and ungrouped rupee strings" | ported | "reads typed rupee amounts with or without lakh grouping, a symbol or a sign" |
| evntx same file "rejects invalid input" | ported (adapted) | "[INV-core-money-11] more decimals than the currency has, exponents, stray commas and junk are refused, never rounded" |
| evntx same file "spells amounts in the Indian system" | ported | "spells amounts the way an Indian invoice does, lakh and crore, never million" |
| evntx same file "computes exact half-up basis points" | not portable | no ratio helper (the entry is at its 40-export cap); `mulDivRound(part, 10000, whole)` gives it and INV-12 covers its rounding |
| evntx same file "formats rates" | ported | "formats basis points as a percentage and never prints -0%" |
| evntx same file "formats milli-unit quantities" | not portable | quantities in thousandths are an app type; `number(n, { decimals: 3 })` prints them |
| evntx same file "formats counts" | ported | "formats counts and decimals in the locale's grouping, half-up on the shortest decimal text" |
| evntx same file "keeps PAN letters ... hides the digits", "shows the last four digits of a bank account" | not portable | masking identifiers is core-time `maskIdentifier`; this module validates them |
| evntx same file "formats business dates without time-zone shifts", "shows timestamps in IST" | ported | "prints a calendar date as it is, in any zone, and an instant in the formatter's zone" |
| evntx same file "formats ranges compactly" | ported | "joins a date range with one shared month and year where it can" |
| evntx same file "computes relative time against a fixed clock" | ported | "computes relative time against a clock the caller passes" |
| evntx same file "derives the financial year from the tenant start month", "counts whole days between business dates" | not portable | calendar maths is core-time (`fiscalYear`, `diffDays`) |
| getfit `src/lib/money.test.ts` "round to whole rupees half-up, like the lakh and crore forms", "mirror a negative amount exactly" | ported | "rounds to whole rupees half-up under a lakh and mirrors a negative amount" |
| getfit same file "hand an amount that rounds to a lakh to the lakh form" | ported | "[INV-core-money-3] compact amounts round at the current unit ..." (rows 9,999,949 and 9,999,950 paise) |
| getfit `src/modules/billing/money.test.ts` four proration tests (FR-20, FR-22) | not portable | proration is billing policy (pay-billing); the allocation it relies on is INV-1 |
| getfit same file "parts sum to the total for adversarial weights" | ported | "splits adversarial amounts and weights without losing a paisa" |
| getfit same file "a zero weight is allocated nothing", "allocation is deterministic across runs" | ported | "gives a zero weight nothing, breaks ties toward the lower index and is the same on every run" |
| getfit same file "rounds half up away from zero, symmetrically", "a reversal is the exact mirror of what it reverses" | ported | "[INV-core-money-12] half-up rounds half away from zero, so a reversal is the exact mirror of what it reverses" |
| getfit same file "refuses division by zero rather than producing a number" | ported | "offers the other rounding modes explicitly and refuses division by zero" |
| getfit same file "groups digits the Indian way", "marks a negative amount and an explicit positive one" | ported | "drops zero fractions in auto mode and omits the symbol on request" |
| getfit same file "renders lakh and crore for dense cells", "rounds a compact figure to the nearer tenth instead of truncating it" | ported | "uses lakh and crore with one decimal, half-up, and groups large crore values" and INV-3 |
| getfit same file "promotes to crore rather than printing a unit it never otherwise says" | ported | "[INV-core-money-3] compact amounts round at the current unit ..." |
| getfit same file "keeps exports free of grouping and symbols" | ported | "writes plain decimal text for exports, with no grouping or symbol" |
| getfit same file "CGST and SGST sum to exactly the total tax on an odd number of paise", "inter-state supply is a single IGST line" | ported | "gives the odd paisa of a halved tax to CGST so the halves still add up" |
| getfit same file "a tax-inclusive price does not move when tax is backed out of it" | ported | "[INV-core-money-9] every head reconciles to the paisa ..." |
| stridez `tests/billing/gst.test.ts` "backs the taxable value out of the Rs 1,999 tax-inclusive annual price", "... Rs 299 monthly price" | ported (adapted) | "backs the taxable value out of a 1,999 rupee tax-inclusive price" |
| stridez same file "splits intra-state into CGST and SGST, and inter-state into IGST alone", "classifies intra- and inter-state supply" | ported | "charges CGST plus SGST inside a state and one IGST line across states, the same tax either way" |
| stridez same file "reconciles for every price in the range, intra- and inter-state", "reconciles at other rates too ...", "negates a breakup for a credit note ..." | ported | "[INV-core-money-9] every head reconciles to the paisa for every price in the range, at every rate, and a credit note mirrors it" |
| stridez same file "refuses a float, a negative, or an impossible rate" | ported (adapted) | "refuses a fractional amount, another currency and an impossible rate" and INV-14 (unknown state codes) |
| stridez same file "knows the statutory state codes" | ported | "lists the GST state codes once each, legacy codes marked" |
| stridez same file "reads the state from the first two digits of a GSTIN" | ported (adapted) | "reads the state, ignores spaces and case, and accepts a tax deductor's GSTIN" and "says why a GSTIN failed" |
| stridez same file "falls back to the supplier state for an unregistered buyer with no address" | ported (adapted) | "uses the supplier's state for a walk-in buyer with no address, and a GSTIN's state over a declared one" and INV-14 |
| stridez same file "writes the plan prices the way an Indian invoice does", "uses lakh and crore, never million", "handles zero and a credit note" | ported | "spells amounts the way an Indian invoice does, lakh and crore, never million" |
| harness `tests/foundation/format.test.ts` "groupDigits: western and Indian grouping" | ported | "groups the last three digits then pairs for India, threes elsewhere" |
| harness same file "money: INR with Indian digit grouping" | ported (adapted) | "drops zero fractions in auto mode and omits the symbol on request" (amounts are minor units; no approximate marker) |
| harness same file "money: USD and compact forms" | ported (adapted) | "uses K, M, B and T outside India" and "uses lakh and crore with one decimal ..." |
| harness same file "num / pct / plural / bytes" | ported in part | "formats counts and decimals ..." and "formats basis points ..."; plural and byte sizes are not money or locale formatting |
| harness same file "duration / durationMs" | ported (adapted) | "writes durations as the largest unit and the next one when it is not zero" (one millisecond-based duration) |
| harness same file "relTime" | ported (adapted) | "computes relative time against a clock the caller passes" |
| harness same file "confidenceLabel ...", "priority labels", "countdown ...", "deadlineInfo" | not portable | product-specific labels for that app's screens |
| harness same file "dates relative to now (local calendar days)", "nightRange ...", "toMs / truncate / initials", "datetime-local conversions ..." | not portable | calendar-day labels, text helpers and datetime-local values are core-time |

## Deviations

- Compact format: one decimal for lakh and crore and whole grouped units below a lakh (no K for INR), with a space before the unit ("₹1.2 Cr", "₹12,300"). Sources differed (two decimals for crore; "₹18.4K"; no space); one rule now, pinned by INV-3.
- The minus sign is ASCII "-" before the symbol everywhere (one source used U+2212): CSV, copy and paste and screen readers read it; `parseMoney` accepts U+2212.
- CGST takes the odd paisa (allocation, ties to the first part); stridez floored CGST (15,246 / 15,247 there, 15,247 / 15,246 here). Totals are identical.
- A b2c customer's declared state that is not a GST state code is refused (`invalid_state`) instead of silently using the supplier's state, which would mis-file tax; the address is the thing to fix.
- `placeOfSupply` returns a `PlaceOfSupply` object that `gstSplit` takes, so SEZ and export (zero-rated under a LUT, place 96) are one input, not flags spread over call sites.
- A negative gross is a credit note that mirrors the invoice, not an error.
- `parseMoney` returns bigint-backed Money, so "99999999999999999" is an exact amount instead of null; more decimals than the currency has, exponents and spaces inside the digits are refused.
- The 30 GSTINs of INV-7 are synthetic and built at test time from their parts with an independently computed check character: hard rule 4 and the copy-set rules forbid writing real identifiers into the module. Every one passes; every wrong check character and single mistyped body character is caught.
- Other countries' phone numbers: no libphonenumber-js dependency; callers inject a parser (`parse`), and without one a "+country number" of 8 to 15 digits is accepted with an unknown country.
- Natural-language numbers ("about two lakh") from gmblr are not ported: no surveyed app shipped them beyond one screen; backlog.
- No `src/server.ts` or `src/next.ts`: nothing here needs framework APIs.
- The entry exports exactly 40 names (C19): `divRound`, `exponentOf` and `gstState` stay internal. The input and result types an agent needs to write a call (`SupplyInput`, `GstLineInput`, `GstRateVersion`, `GstSplit`, `PhoneOptions`, `PhoneParser`, `MoneyFormatOptions`, `TaxRegime`, ...) are one type-only namespace, `MoneyTypes` (`export * as` of `src/types.ts`), which is one name; `TaxRegime` moved into it (round-1 review: callers had to write `Parameters<typeof ...>`).
- `parseMoney` (round-1 review, INV-11): the whole part is plain digits, international threes or Indian pairs ending in a three, and a comma group never starts the amount with 0. "1,50", "10,00", "1,000,00", "12,345,67", "$1,00" and "0,000" were read as grouping (a comma decimal became a 100x amount); they are now null. Only "." is a decimal point; "1,500" for 1.500 KWD in comma-decimal style still reads as 1,500 (documented, no locale guessing).
- `PhoneResult.mobile` is renamed `mobileLike` (round-1 review): it is a first-digit heuristic that landlines with area codes 6x-8x also satisfy, so the name no longer invites gating SMS or OTP on it. "(+91) 98765 43210" (a bracketed country code) is accepted.
- `placeOfSupply` refuses a `kind` outside b2b/b2c/sez/export (`invalid_kind`) instead of treating it as b2c, and refuses the legacy state codes 25 and 28 as `supplierState` or a declared customer state; `validateGstin` still accepts them inside older GSTINs.
- Text fixes from the round-1 review: `number(5e-7, { decimals: 6 })` rounds half-up to "0.000001" (values below 1e-6 were printed as 0); "One Paisa", "One Cent", "One Penny"; `relative` rounds before choosing the unit (never "60m ago" or "24h ago"); `duration` documents that a zero second unit ends the text ("1d" for 1d 0h 5m); `words` and `moneyWords` print the empty mark past the quintillions in international words instead of throwing.
- `noRawToLocale` also reads a template-literal key with no expressions (``x[`toLocaleString`]()``) and, with `intl`, `Intl` reached through `globalThis`, `window` or `self`. Still not caught (backlog): `Number.prototype.toLocaleString.call(n)` and `const { NumberFormat } = Intl`.
