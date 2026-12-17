// core-time: calendar dates as their own type, instants read in a named zone, and small pure text and statistics
// helpers. Pure: no framework, no environment reads, no I/O; the clock comes in as a parameter (core-ids-utils Clock).
export {
  academicYear, addDays, addMonths, dateOnly, diffDays, endOfMonth, fiscalYear, isoWeek, parseDateOnly, rangesOverlap,
  tryParseDateOnly,
} from "./date-only";
export type { DateOnly, DateRange } from "./date-only";
export {
  assertTimeZone, endOfDayUtc, fixedClock, inQuietHours, parseZonedInput, startOfDayUtc, toZonedInputValue, todayIn,
  zonedParts, zonedTimeToUtc,
} from "./zone";
export {
  clamp, formatPercent, formatSequence, groupBy, initials, maskIdentifier, median, percent, percentile, pluralize,
  relativeLabel, slugify, stableStringify, sum, truncateWords,
} from "./text";
export { jsonStore } from "./storage";
