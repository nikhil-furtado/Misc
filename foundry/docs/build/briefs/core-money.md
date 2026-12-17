# Brief: core-money

Money in minor units, locale formatting, India identifiers

| field | value |
|---|---|
| layer | foundation |
| kind | lib |
| track | node |
| tier | A |
| wave | 4 |
| cut | core |
| priority | P0 |
| effort | L |
| weight | 3.5 |
| dest | modules/core-money |
| size_budget | {"src_lines": 2500} |
| also_writes | [] |

Summary: Integer minor-unit money (bigint paise), rounding and allocation, INR/lakh-crore and ISO formatting, GSTIN/PAN/phone validators and normalisation.

## Dependencies (must already be built; read their AGENT.md or README, import only through exports)

- `core-errors` -> `modules/core-errors` (foundation/lib)
- `core-time` -> `modules/core-time` (foundation/lib)
- `foundry-schemas` -> `tools/schema` (tooling/tool)
- `toolchain-root` -> `tools/toolchain` (tooling/tool)

## Deliverables

- modules/core-money/module.json (manifest per tools/schema/module.schema.json: discover block with capabilities from the closed vocabulary, requires, env, tables, routes, lessons with invariant ids, size budget)
- modules/core-money/AGENT.md (90 lines or fewer, fixed headings: Use when, Not for, Install, Wire, Gotchas, Verify)
- modules/core-money/PROVENANCE.md (sources and absorbed candidate ids, plus a Ported tests table: every test file named in this unit's sources is listed as ported (with the new test title) or not portable (with the reason); excluded from copy-in, never copied into apps)
- modules/core-money/CHANGELOG.md ([security] and [breaking] tags drive foundry upgrade)
- modules/core-money/src/index.ts (pure public surface: no react or next imports)
- modules/core-money/src/{server,next}.ts (framework glue only where framework APIs are needed)
- modules/core-money/test/*.test.ts (vitest; test titles cite invariant ids)

## Acceptance (every item must be demonstrably true; run the commands)

- foundry verify core-money --strict exits 0 once module-verify and module-verify-runtime exist; until then (Tier A bootstrap) accept on strict tsc, the unit's own tests under TZ=Asia/Kolkata and UTC, and guard-scanners over modules/core-money. kit-conformance re-runs verify --strict on every Tier A module and sends a failing unit back to its owner
- PROVENANCE.md lists every source test file of this unit as ported or not portable with a reason (check C24); every candidate verification item below maps to a test, a manifest lesson, an AGENT.md gotcha or a recorded not-testable reason
- Run merged suite (getfit 100+ cases, evntx 53 including fast-check); coverage over 95 percent for the package.
- Property tests: allocate always sums exactly; add/sub inverse.
- tsc --noEmit strict, no any
- vitest: port evntx format.test.ts then add golden table (99,999 / 1,00,000 / 99,99,999 / 99,99,999.5 / 1,00,00,000 paise boundaries must never print 100 L)
- Run the suite under TZ=UTC and TZ=America/New_York (output must be identical)
- SSR byte-equality test: renderToString on node versus hydrate in jsdom for 50 sample values
- Lint rule fixture proves raw toLocale calls are flagged
- vitest table tests with 30 real-format GSTINs (public examples) including bad check characters
- tsc strict
- Property test: normalisePhone is idempotent
- Merge getfit and stridez suites; golden invoices for intra-state, inter-state, SEZ export.
- src line count is within the size budget for effort L

## Notes

- Absorbs candidates: money-core, format-locale, india-identifiers, gst-tax-engine.
- Interface sketches: [money-core] type Money = {minor: bigint, currency: CurrencyCode}; money(minor, cur); add, sub, neg, cmp; mulRate(m, bps, 'half-up'); mulDivRound(a, b, c); allocate(m, weights[]) -> Money[] (largest remainder, sums exactly); sumByCurrency(list) -> Map || [format-locale] createFormatter({locale:'en-IN', currency:'INR', timeZone:'Asia/Kolkata', hiddenCurrencies?:string[], pdfSafe?:boolean}) -> Formatter. Formatter.money(minor: MinorUnits, cur?, {compact?, symbol?}), moneyCompact(minor) ('1.2 Cr'), sumByCurrency(rows) -> Record<Currency,MinorUnits>, number(n), percentBp(bp), date(d,'sho… || [india-identifiers] isValidGstin(s), gstinCheckChar(first14), stateFromGstin(s) -> {code,name}, isValidPan(s), isValidIfsc(s), isValidPincode(s), normalisePhone(raw, defaultCountry='IN') -> {e164, national, valid, reason?}, maskPhone(p), GST_STATES table. || [gst-tax-engine] gstSplit({amountMinor, rateBps, inclusive, supplierState, placeOfSupply}) -> {taxable, cgst, sgst, igst, total}; placeOfSupply({supplier, customer, kind})
- Lesson L0804 [money-core]: Compact money format: truncating 11,09,042.55 printed 11L and 99,95,000 printed 100L.
- Lesson L0471 [format-locale]: Round before choosing lakh/crore unit: 9,999,950 rupees must become 1.00 Cr, not 100.0 L (getfit)
- Lesson L0472 [format-locale]: Ten near-identical format.ts copies drifted: some used en-GB dates, some en-US, some 0 decimals, some 2; one config object ends it
- Lesson L0473 [format-locale]: Never add amounts of different currencies; group by currency and render each (isw)
- Lesson L0474 [format-locale]: Intl output differs across ICU versions and between server and browser, so SSR text must come from tables not Intl (evntx)
- Lesson L0475 [format-locale]: Averages must not be shown to 3 decimals and short ids must preserve case (expenseflow formatter bugs)
- Lesson L0476 [format-locale]: Rupee glyph is missing from Helvetica in generated PDFs; use 'Rs.' there
- Lesson L0477 [india-identifiers]: Phones are not identity: never auto-merge on phone (getfit duplicates.ts, nitksaa identity scoring)
- Lesson L0478 [india-identifiers]: Validate the GSTIN check character; shape-only regexes accept typos that later fail e-invoice submission
- Lesson L0811 [gst-tax-engine]: GST slabs depend on the date; use date-only UTC-midnight values and IST helpers.
- Risk [format-locale]: Overlaps with the payments cluster money-core (arithmetic); keep this module formatting-only and import the MinorUnits type from one place
- Risk [format-locale]: Plan merger may find another cluster also proposing a locale formatter; this id is the Foundry canonical for it
- Risk [format-locale]: ui-money-display (ui-components cluster; getfit Money.tsx and evntx money.tsx) overlaps: recommend it becomes the React layer depending on format-locale for the pure functions
- Externals (pin each in pins.json, never in the unit): env GST_SUPPLIER_GSTIN, env GST_SUPPLIER_STATE, libphonenumber-js (optional)
- Split seam if it overruns: (a) money-core, format-locale; (b) india-identifiers, gst-tax-engine. (b) uses only (a)'s exported types.
- Tier A bootstrap: `foundry verify` does not exist yet when this unit is built. Accept on strict tsc, the unit's own tests (TZ=Asia/Kolkata and UTC) and guard-scanners over the unit directory; the unit is verified for real when kit-conformance re-runs `foundry verify --strict` over every Tier A module.

## Sources (read-only repositories under /home/user/<repo>; read at the seam, not whole)

- **evntx** (primary): [money-core] bps rates, milli-quantity, FY dates, typed errors. | [format-locale] Whole kit: integer-only money delegation, fixed month tables for byte-identical SSR, 212-line test file as the starting suite | [india-identifiers] GST state table, gstinCheckChar, PAN and IFSC validators with tests
  - `/home/user/evntx/packages/domain/money/src/paise.ts`  [283 lines]
  - `/home/user/evntx/packages/domain/money/src/format.ts`  [196 lines]
  - `/home/user/evntx/packages/ui/src/lib/format.ts`  [404 lines]
  - `/home/user/evntx/apps/web/src/lib/india.ts`  [158 lines]
  - `/home/user/evntx/packages/ui/test/format.test.ts`  [212 lines]
- **getfit** (primary): [money-core] bigint paise engine (462 lines): allocate, mulDivRound, formatINR. | [format-locale] Round BEFORE choosing the lakh/crore unit (CRORE/LAKH_PROMOTION_PAISE fix) so 99,99,999.5 never renders as 100.0 L | [india-identifiers] Lesson: phone match produces a ranked 'where to go instead' list, never a merge | [gst-tax-engine] Place of supply, state table, amount in words, pricing.
  - `/home/user/getfit/src/lib/money.ts`  [462 lines]
  - `/home/user/getfit/src/lib/money.test.ts`  [28 lines]
  - `/home/user/getfit/src/modules/enquiries/duplicates.ts`  [89 lines]
  - `/home/user/getfit/src/modules/billing/pricing.ts`  [392 lines]
  - `/home/user/getfit/src/modules/billing/place-of-supply.ts`  [69 lines]
- **edubuddy** (secondary): [format-locale] Indian digit grouping edge cases and durations
  - `/home/user/edubuddy/src/lib/money.ts`  [168 lines]
- **gmblr** (secondary): (research.ts :447-526) | (research.ts :1339-1355) | (research.ts :1493-1534) | (ResearchView.tsx :90-99) | (App.tsx :85-90) | (domain.ts :49-78) | [format-locale] Natural-language numbers ('about two lakh') and percent/odds formatting
  - `/home/user/gmblr/src/research.ts`  [1557 lines]
  - `/home/user/gmblr/src/ResearchView.tsx`  [1794 lines]
  - `/home/user/gmblr/src/App.tsx`  [1761 lines]
  - `/home/user/gmblr/src/domain.ts`  [83 lines]
- **isw** (secondary): [money-core] Currency registry with per-currency exponent, sumByCurrency. | [format-locale] Currency-aware money (HIDDEN_CURRENCIES, sumByCurrency, formatMoneyByCurrency) and the DISPLAY_TIME_ZONE constant
  - `/home/user/isw/packages/metrics/src/money.ts`  [41 lines]
  - `/home/user/isw/apps/web/lib/currency.ts`  [16 lines]
  - `/home/user/isw/packages/ui/src/lib/format.ts`  [189 lines]
  - `/home/user/isw/apps/site/src/lib/format.ts`  [129 lines]
  - `/home/user/isw/apps/site/src/lib/phone.ts`  [28 lines]
  - `/home/user/isw/apps/club/src/lib/phone.ts`  [20 lines]
- **nitksaa** (secondary): [format-locale] Reference only: the date and relative-time helper set | [india-identifiers] normalisePhone and reference-code generator used on public intake
  - `/home/user/nitksaa/src/lib/utils.ts`  [64 lines]
  - `/home/user/nitksaa/src/components/queue/format.ts`  [70 lines]
  - `/home/user/nitksaa/src/components/campaigns/format.ts`  [42 lines]
  - `/home/user/nitksaa/src/components/coverage/format.ts`  [212 lines]
  - `/home/user/nitksaa/src/components/roster/format.ts`  [164 lines]
  - `/home/user/nitksaa/src/lib/submissions/create.ts`  [552 lines]
- **stridez** (secondary): [gst-tax-engine] GST maths with CGST/SGST vs IGST and tests (303 lines).
  - `/home/user/stridez/src/lib/billing/gst.ts`  [303 lines]
  - `/home/user/stridez/tests/billing/gst.test.ts`  [223 lines]
- **harness** (reference): [format-locale] Reference only
  - `/home/user/harness/src/lib/format.ts`  [475 lines]
  - `/home/user/harness/tests/foundation/format.test.ts`  [220 lines]
- **mrko** (reference): [format-locale] Anti-example: 29 + 23 direct toLocale*('en-IN') and 14 'en-US' calls bypass the helpers; becomes the lint rule
  - `/home/user/mrko/agency-os/src/lib/utils.ts`  [55 lines]

## Absorbed candidates (4)

### money-core: Money core  [P0/M]

The only money handling: bigint minor units with currency, basis-point rates, half-up rounding, largest-remainder allocation, never summing across currencies, Indian and compact formatting.

**best_of_breed_reason**:
getfit's engine is the most correct and thoroughly tested (bigint, allocation, the compact-format rounding fix) and evntx adds bps, milli-quantities, FY helpers and property tests; isw adds the multi-currency registry. edubuddy's kit is a subset.

**interface**:
type Money = {minor: bigint, currency: CurrencyCode}; money(minor, cur); add, sub, neg, cmp; mulRate(m, bps, 'half-up'); mulDivRound(a, b, c); allocate(m, weights[]) -> Money[] (largest remainder, sums exactly); sumByCurrency(list) -> Map

**generalization**:
- Parameterise currency exponent (JPY 0, INR 2, KWD 3) and default locale.
- Compact format: round with mulDivRound first, then choose lakh.
- Never mix currencies: add throws on mismatch; sumByCurrency returns a map.

**verification**:
- Run merged suite (getfit 100+ cases, evntx 53 including fast-check); coverage over 95 percent for the package.
- Property tests: allocate always sums exactly; add/sub inverse.

**lessons**:
- Compact money format: truncating 11,09,042.55 printed 11L and 99,95,000 printed 100L.

### format-locale: Locale-aware formatting kit (money, numbers, dates, durations)  [P0/M]

One configurable formatter that replaces the ten drifted format.ts copies: integer-only minor-unit money (lakh/crore for en-IN, million for others), fixed month and weekday tables so server and client render byte-identical text, currency-aware sums that never blend currencies, durations, relative time, natural-language numbers and a PDF-safe mode. Pure functions, no Intl in the hot path for the default locale.

**best_of_breed_reason**:
evntx has the only formatter built as a package with a real test file (212 lines), integer-only arithmetic (no float drift on paise) and fixed month tables so SSR and hydration cannot disagree. isw adds the multi-currency discipline (never add INR to USD), getfit adds the one genuine rounding-boundary bug fix. The other eight copies (cohost, edubuddy x2, gmblr, harness, stridez, tcktng, vep, nitksaa, web-dashboard, picasso) are subsets or locale-variant forks of the same ~15 functions and add nothing but drift.

**interface**:
createFormatter({locale:'en-IN', currency:'INR', timeZone:'Asia/Kolkata', hiddenCurrencies?:string[], pdfSafe?:boolean}) -> Formatter. Formatter.money(minor: MinorUnits, cur?, {compact?, symbol?}), moneyCompact(minor) ('1.2 Cr'), sumByCurrency(rows) -> Record<Currency,MinorUnits>, number(n), percentBp(bp), date(d,'short'|'long'|'iso'), time(d), dateTime(d), relative(d, now), duration(ms), words(n), ordinal(n). type MinorUnits = number | bigint. CURRENCY_EXPONENT table (INR 2, JPY 0, KWD 3). Companion: lintRule 'no-raw-tolocale' (eslint) and DEFAULT_CONFIG override via one config module.

**generalization**:
- Replace hard-coded en-IN/INR/Asia-Kolkata with one FormatterConfig supplied by config-env or tenant settings
- Make minor units a branded type accepting number or bigint (evntx uses safe-integer paise, getfit bigint paise, isw 32-bit int) with a currency exponent table instead of a hard-coded 100
- Keep fixed month and weekday name tables for the default locale; use Intl only for non-default locales and pin ICU output with a golden test
- Add pdfSafe mode that emits 'Rs.' because Helvetica and most PDF base fonts lack the rupee glyph
- Ship an eslint rule and a one-time codemod that rewrites raw toLocaleString/toLocaleDateString calls to the formatter
- Move GSTIN/PAN/IFSC validators out to india-identifiers so this module stays locale-only

**verification**:
- tsc --noEmit strict, no any
- vitest: port evntx format.test.ts then add golden table (99,999 / 1,00,000 / 99,99,999 / 99,99,999.5 / 1,00,00,000 paise boundaries must never print 100 L)
- Run the suite under TZ=UTC and TZ=America/New_York (output must be identical)
- SSR byte-equality test: renderToString on node versus hydrate in jsdom for 50 sample values
- Lint rule fixture proves raw toLocale calls are flagged

**risks**:
- Overlaps with the payments cluster money-core (arithmetic); keep this module formatting-only and import the MinorUnits type from one place
- Plan merger may find another cluster also proposing a locale formatter; this id is the Foundry canonical for it
- ui-money-display (ui-components cluster; getfit Money.tsx and evntx money.tsx) overlaps: recommend it becomes the React layer depending on format-locale for the pure functions

**lessons**:
- Round before choosing lakh/crore unit: 9,999,950 rupees must become 1.00 Cr, not 100.0 L (getfit)
- Ten near-identical format.ts copies drifted: some used en-GB dates, some en-US, some 0 decimals, some 2; one config object ends it
- Never add amounts of different currencies; group by currency and render each (isw)
- Intl output differs across ICU versions and between server and browser, so SSR text must come from tables not Intl (evntx)
- Averages must not be shown to 3 decimals and short ids must preserve case (expenseflow formatter bugs)
- Rupee glyph is missing from Helvetica in generated PDFs; use 'Rs.' there

### india-identifiers: India identifiers and phone normalisation  [P1/S]

Pure validators and normalisers for GSTIN (with check character), PAN, IFSC, GST state-code table, pincode and mobile numbers, plus phone masking. Phones are normalised for lookup but explicitly never treated as identity.

**best_of_breed_reason**:
evntx has the only implementation that verifies the GSTIN check character rather than regex-matching shape; nitksaa adds the public-intake phone path; getfit contributes the policy that a phone number is a lookup key not an identity.

**interface**:
isValidGstin(s), gstinCheckChar(first14), stateFromGstin(s) -> {code,name}, isValidPan(s), isValidIfsc(s), isValidPincode(s), normalisePhone(raw, defaultCountry='IN') -> {e164, national, valid, reason?}, maskPhone(p), GST_STATES table.

**generalization**:
- Make default country a parameter and route non-IN numbers through libphonenumber-js (optional peer) instead of the +91-only path
- Return typed reasons ('too_short','bad_check_char') instead of booleans so forms can show a message
- Keep the module free of network calls; GSTIN existence checks belong to an adapter in the payments cluster

**verification**:
- vitest table tests with 30 real-format GSTINs (public examples) including bad check characters
- tsc strict
- Property test: normalisePhone is idempotent

**lessons**:
- Phones are not identity: never auto-merge on phone (getfit duplicates.ts, nitksaa identity scoring)
- Validate the GSTIN check character; shape-only regexes accept typos that later fail e-invoice submission

**external**: ["libphonenumber-js (optional)"]

### gst-tax-engine: India GST engine  [P1/M]

India GST: place of supply (CGST plus SGST vs IGST), state codes, GSTIN checksum, HSN or SAC, inclusive and exclusive line math, amount in words, date-aware slabs.

**best_of_breed_reason**:
getfit's modules are the most complete (place of supply, states, words, notes) and are tested.

**interface**:
gstSplit({amountMinor, rateBps, inclusive, supplierState, placeOfSupply}) -> {taxable, cgst, sgst, igst, total}; placeOfSupply({supplier, customer, kind})

**generalization**:
- Put tax rules behind a TaxRegime interface (India GST first; VAT or sales tax later).
- Supplier details from config (GST_SUPPLIER_STATE, GSTIN, name, address), never constants.

**verification**:
- Merge getfit and stridez suites; golden invoices for intra-state, inter-state, SEZ export.

**lessons**:
- GST slabs depend on the date; use date-only UTC-midnight values and IST helpers.

**external**: ["env GST_SUPPLIER_STATE", "env GST_SUPPLIER_GSTIN"]


## Ledger lessons mapped to this unit (10)

Every lesson below must end up as: a test whose title cites its invariant id (defect), a mutation probe (security severity), or a mapped place (design: AGENT.md gotcha, recipe or backlog entry). `class_hint` is a heuristic; you decide.

- L0471 [design] (format-locale): Round before choosing lakh/crore unit: 9,999,950 rupees must become 1.00 Cr, not 100.0 L (getfit)
- L0472 [design] (format-locale): Ten near-identical format.ts copies drifted: some used en-GB dates, some en-US, some 0 decimals, some 2; one config object ends it
- L0473 [defect] (format-locale): Never add amounts of different currencies; group by currency and render each (isw)
- L0474 [design] (format-locale): Intl output differs across ICU versions and between server and browser, so SSR text must come from tables not Intl (evntx)
- L0475 [defect] (format-locale): Averages must not be shown to 3 decimals and short ids must preserve case (expenseflow formatter bugs)
- L0476 [design] (format-locale): Rupee glyph is missing from Helvetica in generated PDFs; use 'Rs.' there
- L0477 [defect] (india-identifiers): Phones are not identity: never auto-merge on phone (getfit duplicates.ts, nitksaa identity scoring)
- L0478 [defect] (india-identifiers): Validate the GSTIN check character; shape-only regexes accept typos that later fail e-invoice submission
- L0804 [design] (money-core): Compact money format: truncating 11,09,042.55 printed 11L and 99,95,000 printed 100L.
- L0811 [design] (gst-tax-engine): GST slabs depend on the date; use date-only UTC-midnight values and IST helpers.

## Environment variables

Owned by this unit: none
Used (declare `uses_env`, do not own): none
