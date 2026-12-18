# core-money

## Use when
Any app that stores, adds, splits, rounds or prints money; prints numbers, dates and durations that must read the same on the server and in the browser; validates Indian tax identifiers, branch codes, PIN codes or phone numbers; or computes GST on an invoice. Money is `{ minor: bigint, currency }`: an integer count of minor units (paise, cents), never a float.
- If you need "show this amount", make ONE formatter from your config and pass it around: `fmt.money(m)`, `fmt.moneyCompact(m)` ("₹11.1 L", "₹1 Cr").
- If you need "split this charge", use `allocate`; for "18% of this", `mulRate(m, 1800)`; for an invoice, `placeOfSupply` then `gstInvoice`.

## Not for
- Calendar maths, time zones and "today": core-time (this module only prints dates).
- Gateways, refunds, payouts (pay-gateway), invoice numbering and storage (pay-invoice, db-numbering), React money components (ui layer, built on these functions).
- Asking the GST network whether a GSTIN is registered: an adapter's job; these validators check the shape, state and check character only.

## Install
`foundry add core-money` (adds core-errors and core-time). No env names, no tables. The supplier's GST state (and GSTIN) are app config: read them in your env module and pass `supplierState` in. For other countries' phone numbers, inject a parser (for example a wrapper around libphonenumber-js) as `parse`.

## Wire
```ts
export const fmt = createFormatter({ locale: tenant.locale, currency: tenant.currency, timeZone: tenant.timeZone });
const price = parseMoney(form.get("price"), "INR");                 // Money | null: never rounded, never guessed
if (price === null) return badRequest("Enter an amount like 1,999.50");
const rate = gstRateOn(rateSchedule, item.hsn, invoiceDate);        // invoiceDate: "YYYY-MM-DD" in India; keep rate.id
const supply = placeOfSupply({ supplierState: env.GST_SUPPLIER_STATE, kind: "b2b", customerGstin: body.gstin });
const { lines, totals } = gstInvoice(supply, [{ amount: price, rateBps: rate.rateBps, inclusive: true }]);
```
Types for writing a call: `import type { MoneyTypes } from ...` then `MoneyTypes.SupplyInput`, `GstLineInput`, `GstRateVersion`, `GstSplit`, `GstTotals`, `SupplyKind`, `TaxRegime<Supply, Line>`, `MoneyFormatOptions`, `PhoneOptions`, `PhoneParser`, `PhoneProblem`, `GstState`, `GstinCheck`, `GstinProblem`, `DateInput`, `DateStyle` (a type-only namespace; nothing runs).
Money: `type Money { minor: bigint; currency: CurrencyCode }`; `type CurrencyCode` (ISO code listed in `CURRENCY_EXPONENT`, frozen: INR 2, JPY 0, KWD 3, ...); `type MinorUnits` (safe integer or bigint); `money(minor, currency)` (AppError `invalid_amount` for 12.5 or 2^60, `unknown_currency`); `add(a, b, ...rest)`, `sub(a, b)`, `neg(a)`, `cmp(a, b) -> -1|0|1` (AppError `currency_mismatch` across currencies); `type RoundingMode` ("half-up" default, away from zero | "half-even" | "floor" | "ceil" | "trunc"); `mulDivRound(a, b, c, mode?) -> bigint` (RangeError on 0); `mulRate(m, bps, mode?)`; `allocate(m, weights) -> Money[]` (largest remainder, sums exactly); `sumByCurrency(list) -> Map<CurrencyCode, Money>`; `toDecimal(m)` ("-1234.50", for exports); `parseMoney(text, currency) -> Money | null` (grouping must be well formed: "1,23,456" or "123,456", never "1,50").

Formatter: `createFormatter(overrides?: Partial<FormatterConfig>): Formatter` (throws on a bad zone, currency or locale at creation); `DEFAULT_FORMAT_CONFIG` (en-IN, INR, Asia/Kolkata, empty "—", fractions "always", maxFractionDigits 2); `type FormatterConfig { locale, currency, timeZone, hiddenCurrencies, pdfSafe, empty, fractions, maxFractionDigits }`. `type Formatter` methods: `money(m | minor, { currency, compact, symbol, signed, fractions: "always"|"auto"|"never" })`, `moneyCompact`, `moneyByCurrency(list)` ("₹1,000.00 · $2.50"), `moneyWords(m)` ("Rupees Five Hundred and Fifty Paise Only"), `number(n, { decimals, compact })`, `percentBp(bp, { decimals, signed })`, `date(v, "short"|"medium"|"long"|"iso"|"day-month"|"month-year"|"weekday")`, `time`, `dateTime`, `dateRange(from, to)`, `relative(v, now)`, `duration(ms)`, `words(n)`, `ordinal(n)`, `shortId(id, length = 8)`. A missing, invalid, fractional or hidden value prints `config.empty`.

India: `GST_STATES` (frozen `{ code, name, short, legacy? }` rows, 01-38 and 97); `validateGstin(raw) -> { ok: true, gstin, state, kind: "regular"|"tds", pan } | { ok: false, reason: "empty"|"length"|"format"|"state"|"check_char" }`; `isValidGstin(raw)`; `stateFromGstin(raw)`; `gstinCheckChar(first14)`; `isValidPan`, `isValidIfsc`, `isValidPincode`. Phones: `normalisePhone(raw, { defaultCountry = "IN", parse? }) -> PhoneResult { valid, e164, national, country, mobileLike, reason? }`; `maskPhone(raw)` ("+91 ••••••" and the last four); `phoneMatches(phone, records, phoneOf)` (records to SUGGEST, never to merge).

GST: `placeOfSupply({ supplierState, kind: "b2b"|"b2c"|"sez"|"export", customerGstin?, customerState?, lut? }) -> PlaceOfSupply { kind, code, name, supplierState, interState, zeroRated }`; `gstSplit({ amount, rateBps, inclusive?, supply })` (taxable, cgst, sgst, igst, tax, total); `gstInvoice(supply, lines) -> { lines, totals }`; `gstRateOn(schedule, hsnOrSac, "YYYY-MM-DD")` (store the returned version id on the invoice); `indiaGst` (the GST regime behind `MoneyTypes.TaxRegime`).

Lint: `noRawToLocale` in eslint.config: `plugins: { money: { rules: { "no-raw-tolocale": noRawToLocale } } }, rules: { "money/no-raw-tolocale": ["error", { intl: true }] }`.

## Gotchas
- One formatter per app from one config object; never a page-local format helper or a raw `toLocaleString` (the lint rule reports both). Ten drifted copies is how dates ended up in three orders.
- Store money as a BIGINT of minor units plus its currency; convert to text only through `toDecimal` or the formatter. A JSON body carries minor units as a string or a safe integer, never rupees with decimals.
- Never add amounts in different currencies: keep `sumByCurrency` totals and render them with `moneyByCurrency`. `hiddenCurrencies` drops a currency from display, not from the books.
- Compact amounts round at the current unit before the next is chosen: 99,99,999.50 is "₹1 Cr", never "₹100 L"; below a lakh they print whole rupees ("₹12,300"), and lakh and crore carry one decimal.
- PDFs: make the PDF's formatter with `pdfSafe: true`; Helvetica has no rupee glyph, so it prints "Rs. 1,500.00".
- English locales come from fixed tables, so server and browser print the same bytes; another language reads its names and separators from Intl once, at creation, and may change with the ICU version.
- A date string without Z or an offset is refused (prints the empty mark): pass a DateOnly for a calendar day, an instant with an offset for a moment. `relative` needs `now` from your clock.
- `gstRateOn` takes the invoice's Indian calendar date ("2025-09-22"), never a Date: the slab changes at midnight in India. CGST gets the odd paisa; an SEZ supply is always inter-state; an export is place 96; both are zero-rated unless `lut: false`.
- A b2c customer's declared state that is not a current GST state code is refused (AppError `invalid_state`), not replaced by the supplier's state: fix the address. Legacy codes 25 and 28 are accepted only inside an older customer GSTIN, never as `supplierState` or a declared state. A `kind` outside b2b/b2c/sez/export (say "B2B" from JSON) is AppError `invalid_kind`, never treated as b2c.
- `parseMoney` reads only "." as the decimal point: "1,50" (a comma decimal) and mixed grouping ("1,000,00") are null, never Rs 150. Tell the person the format; do not retry with commas swapped.
- `PhoneResult.mobileLike` is a first-digit guess (6-9): landlines with area codes like 80, 79 or 755 pass it too. Never gate an SMS or OTP send on it; let the SMS provider or a line-type lookup decide.
- `phoneMatches` is a "this number is already on another record" hint for a person to act on. Families share numbers and numbers are recycled: never merge accounts or sign someone in on a phone match.

## Verify
```
foundry verify core-money --strict
npx tsc -p tools/toolchain/tsconfig.root.json --noEmit
TZ=Asia/Kolkata npx vitest run modules/core-money && TZ=UTC FOUNDRY_TEST_SHUFFLE=7 npx vitest run modules/core-money
TZ=America/New_York npx vitest run modules/core-money --coverage
node tools/scanners/guard.mjs modules/core-money --copy-set --layer foundation --kind lib
```
Green: every command exits 0; the SSR, lint-rule and property tests need jsdom, react, react-dom, eslint and fast-check (all pinned).
