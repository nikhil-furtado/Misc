// What a locale changes in the output, as data. English locales come from fixed tables, so a server and a browser with
// different ICU builds print the same bytes; any other language takes its names and separators from Intl once, when
// the formatter is created (pinned by a golden test, because ICU output changes between versions).
import type { Grouping, NumberStyle } from "./digits";

export interface LocaleProfile extends NumberStyle {
  readonly locale: string;
  readonly english: boolean;
  readonly order: "dmy" | "mdy";
  readonly hour12: boolean;
  readonly ampm: readonly [string, string];
  readonly months: readonly string[];
  readonly monthsShort: readonly string[];
  readonly weekdays: readonly string[]; // ISO order: Monday first
  readonly weekdaysShort: readonly string[];
}

const MONTHS = [
  "January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December",
];
const WEEKDAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const HOUR12_REGIONS = new Set(["IN", "US", "AU", "CA", "NZ", "PH", "PK", "AE", "SA", "BD", "LK", "NP"]);
const MDY_REGIONS = new Set(["US", "PH"]);
const UPPER_AMPM_REGIONS = new Set(["US", "CA", "PH"]);

/** "en-IN" -> { language: "en", region: "IN" }; refuses anything that is not a BCP 47 tag Intl accepts. */
export function splitLocale(locale: string): { language: string; region: string } {
  let canonical: string;
  try {
    canonical = Intl.getCanonicalLocales(locale)[0] ?? "";
  } catch {
    throw new RangeError("locale must be a BCP 47 tag such as en-IN");
  }
  const parts = canonical.split("-");
  const region = parts.slice(1).find((p) => /^[A-Z]{2}$/.test(p)) ?? "";
  return { language: (parts[0] ?? "").toLowerCase(), region };
}

function intlNames(locale: string, kind: "month" | "weekday", width: "long" | "short"): string[] {
  const fmt = new Intl.DateTimeFormat(locale, { [kind]: width, timeZone: "UTC" });
  // 2001-01-01 is a Monday, so weekdays come out in ISO order.
  return kind === "month"
    ? Array.from({ length: 12 }, (_, m) => fmt.format(Date.UTC(2001, m, 15)))
    : Array.from({ length: 7 }, (_, d) => fmt.format(Date.UTC(2001, 0, 1 + d)));
}

function intlSeparators(locale: string): { group: string; decimal: string } {
  const parts = new Intl.NumberFormat(locale, { useGrouping: true }).formatToParts(1234567.5);
  return {
    group: parts.find((p) => p.type === "group")?.value ?? ",",
    decimal: parts.find((p) => p.type === "decimal")?.value ?? ".",
  };
}

export function localeProfile(locale: string): LocaleProfile {
  const { language, region } = splitLocale(locale);
  const grouping: Grouping = region === "IN" ? "indian" : "international";
  if (language === "en") {
    const upper = UPPER_AMPM_REGIONS.has(region);
    return {
      locale, english: true, grouping, group: ",", decimal: ".",
      order: MDY_REGIONS.has(region) ? "mdy" : "dmy",
      hour12: HOUR12_REGIONS.has(region),
      ampm: upper ? ["AM", "PM"] : ["am", "pm"],
      months: MONTHS,
      monthsShort: MONTHS.map((m) => m.slice(0, 3)),
      weekdays: WEEKDAYS,
      weekdaysShort: WEEKDAYS.map((d) => d.slice(0, 3)),
    };
  }
  const { group, decimal } = intlSeparators(locale);
  return {
    locale, english: false, grouping, group, decimal, order: "dmy", hour12: false, ampm: ["am", "pm"],
    months: intlNames(locale, "month", "long"),
    monthsShort: intlNames(locale, "month", "short"),
    weekdays: intlNames(locale, "weekday", "long"),
    weekdaysShort: intlNames(locale, "weekday", "short"),
  };
}
