# Changelog

## 0.1.0

Round-1 review fixes (before the first release):
- [fix] `parseMoney` accepts only well-formed Indian or international grouping: "1,50", "10,00", "1,000,00", "12,345,67" and "0,000" are refused instead of being read as 100x amounts (INV-11).
- [fix] `placeOfSupply` refuses an unknown `kind` (`invalid_kind`) and legacy state codes 25/28 as a declared state.
- [change] `PhoneResult.mobile` is now `mobileLike` (a first-digit heuristic; never gate SMS on it); "(+91) 98765 43210" is accepted.
- [fix] Tiny numbers round half-up (`number(5e-7, { decimals: 6 })` is "0.000001"); "One Paisa"; `relative` never prints "60m ago"/"24h ago"; `words`/`moneyWords` print the empty mark instead of throwing past the largest scale word.
- [change] Input and result types are exported as the type-only namespace `MoneyTypes` (`TaxRegime` moved into it); the lint rule reads template-literal keys and `globalThis.Intl`.

Initial release:

- [feat] Money core: `Money { minor: bigint, currency }` with a per-currency exponent table, `add`/`sub`/`neg`/`cmp` that refuse to mix currencies, exact `mulDivRound` and `mulRate` with explicit rounding modes (half-up away from zero by default), largest-remainder `allocate`, `sumByCurrency`, `toDecimal` and a strict `parseMoney`.
- [feat] One formatter from one config (`createFormatter`): money with lakh/crore or international grouping, compact amounts that round before choosing the unit, money by currency, amounts in words, numbers, basis-point percentages, dates, times, ranges, relative time, durations, words, ordinals and short ids; English locales from fixed tables so server and browser print the same bytes; a PDF-safe mode that prints "Rs.".
- [feat] `noRawToLocale` ESLint rule for raw `toLocale*` calls and, optionally, hand-built `Intl` formatters.
- [feat] India identifiers: GST state table, GSTIN validation with the check character and a reason, PAN, IFSC and PIN code checks; phone normalisation to E.164 with an injectable parser for other countries, masking, and `phoneMatches` for suggestions only.
- [feat] GST: place of supply (b2b, b2c, SEZ, export under a LUT), line splits that reconcile to the paisa (inclusive or exclusive, CGST/SGST or IGST), invoice totals, date-aware rates by HSN/SAC and the `TaxRegime` interface.
