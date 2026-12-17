# Changelog

## 0.1.0

- [feat] Money core: `Money { minor: bigint, currency }` with a per-currency exponent table, `add`/`sub`/`neg`/`cmp` that refuse to mix currencies, exact `mulDivRound` and `mulRate` with explicit rounding modes (half-up away from zero by default), largest-remainder `allocate`, `sumByCurrency`, `toDecimal` and a strict `parseMoney`.
- [feat] One formatter from one config (`createFormatter`): money with lakh/crore or international grouping, compact amounts that round before choosing the unit, money by currency, amounts in words, numbers, basis-point percentages, dates, times, ranges, relative time, durations, words, ordinals and short ids; English locales from fixed tables so server and browser print the same bytes; a PDF-safe mode that prints "Rs.".
- [feat] `noRawToLocale` ESLint rule for raw `toLocale*` calls and, optionally, hand-built `Intl` formatters.
- [feat] India identifiers: GST state table, GSTIN validation with the check character and a reason, PAN, IFSC and PIN code checks; phone normalisation to E.164 with an injectable parser for other countries, masking, and `phoneMatches` for suggestions only.
- [feat] GST: place of supply (b2b, b2c, SEZ, export under a LUT), line splits that reconcile to the paisa (inclusive or exclusive, CGST/SGST or IGST), invoice totals, date-aware rates by HSN/SAC and the `TaxRegime` interface.
