# Changelog

## 0.1.0

- [feat] Calendar dates: branded `DateOnly` with strict parsing, epoch-day `addDays`/`diffDays`, clamping `addMonths`, `endOfMonth`, ISO weeks, financial and academic year spans with a start month, and half-open stay ranges (`rangesOverlap`).
- [feat] Zones: `zonedParts`, `todayIn` with an injectable clock, `fixedClock`, `zonedTimeToUtc` with DST resolution (skipped times move forward, repeated times take the earlier instant), `startOfDayUtc`/`endOfDayUtc`, quiet hours that wrap midnight, and `datetime-local` helpers that read wall time in a named zone. Unknown zones throw.
- [feat] Text and statistics: `clamp`, zero-safe `percent` and `formatPercent`, `groupBy`, `sum`, `median`, `percentile`, `initials`, `pluralize`, `truncateWords`, `maskIdentifier`, `slugify`, `stableStringify`, `relativeLabel`, `formatSequence`; `jsonStore` for storage that never throws.
- [feat] Tests run the zone checks under seven server zones in-process, `test/tz-matrix.mjs` runs the suite under four, and a mutation test proves that swapping in the server's local getters fails at least five checks.
