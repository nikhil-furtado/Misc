// Zone checks shared by the server-zone test and the mutation test. Each case names a wall-clock reading that a server
// in another zone gets wrong when it uses Date.getHours/getDate; together they cover seven zones, so whatever zone
// the process runs in, swapping local getters into the module fails at least five of them.
import type * as Api from "../src/index";

export interface ZoneCase {
  readonly name: string;
  readonly run: (api: typeof Api) => void;
}

function same(actual: unknown, expected: unknown, what: string): void {
  if (JSON.stringify(actual) !== JSON.stringify(expected)) {
    throw new Error(`${what}: expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
  }
}

const wall = (api: typeof Api, at: string, zone: string): string => {
  const p = api.zonedParts(new Date(at), zone);
  return `${p.date} ${String(p.hour).padStart(2, "0")}:${String(p.minute).padStart(2, "0")}`;
};

export const ZONE_CASES: readonly ZoneCase[] = [
  { name: "06:45 in India is 01:15 UTC the same morning", run: (a) => same(wall(a, "2026-08-22T01:15:00Z", "Asia/Kolkata"), "2026-08-22 06:45", "wall") },
  { name: "an evening class at 17:00 in India is not filed at 11:30", run: (a) => same(wall(a, "2026-08-22T11:30:00Z", "Asia/Kolkata"), "2026-08-22 17:00", "wall") },
  {
    name: "either side of midnight in India",
    run: (a) => {
      same(wall(a, "2026-08-21T18:30:00Z", "Asia/Kolkata"), "2026-08-22 00:00", "18:30Z");
      same(wall(a, "2026-08-21T18:29:00Z", "Asia/Kolkata"), "2026-08-21 23:59", "18:29Z");
    },
  },
  { name: "02:00 in India is already the next day", run: (a) => same(a.todayIn("Asia/Kolkata", a.fixedClock("2026-03-10T20:30:00Z")), "2026-03-11", "today") },
  { name: "11 pm the evening before in New York", run: (a) => same(wall(a, "2026-07-01T03:00:00Z", "America/New_York"), "2026-06-30 23:00", "wall") },
  {
    name: "London is UTC in winter and an hour ahead in summer",
    run: (a) => {
      same(wall(a, "2026-01-15T00:30:00Z", "Europe/London"), "2026-01-15 00:30", "winter");
      same(wall(a, "2026-07-15T23:30:00Z", "Europe/London"), "2026-07-16 00:30", "summer");
    },
  },
  { name: "Lord Howe Island in summer is eleven hours ahead", run: (a) => same(wall(a, "2026-01-10T13:00:00Z", "Australia/Lord_Howe"), "2026-01-11 00:00", "wall") },
  { name: "a minute before midnight in UTC", run: (a) => same(wall(a, "2026-03-10T23:59:00Z", "UTC"), "2026-03-10 23:59", "wall") },
  { name: "Kathmandu's quarter-hour offset", run: (a) => same(wall(a, "2026-05-01T18:15:00Z", "Asia/Kathmandu"), "2026-05-02 00:00", "wall") },
  {
    name: "quiet hours read the zone's clock",
    run: (a) => {
      const w = { from: "21:00", to: "07:00" };
      same(a.inQuietHours(new Date("2026-03-10T20:30:00Z"), "Asia/Kolkata", w), true, "02:00 India");
      same(a.inQuietHours(new Date("2026-03-11T06:30:00Z"), "Asia/Kolkata", w), false, "12:00 India");
    },
  },
  { name: "the Indian day starts at 18:30 UTC", run: (a) => same(a.startOfDayUtc("2026-03-11", "Asia/Kolkata").toISOString(), "2026-03-10T18:30:00.000Z", "start") },
  {
    name: "a form time in India survives the edit form",
    run: (a) => {
      const at = a.parseZonedInput("2026-12-12T20:00", "Asia/Kolkata");
      same(at?.toISOString(), "2026-12-12T14:30:00.000Z", "parsed");
      same(at ? a.toZonedInputValue(at, "Asia/Kolkata") : null, "2026-12-12T20:00", "shown");
    },
  },
  { name: "the New York day after fall-back starts at 04:00 UTC", run: (a) => same(a.startOfDayUtc("2026-11-01", "America/New_York").toISOString(), "2026-11-01T04:00:00.000Z", "start") },
  { name: "01:30 on 15 March 2026 in India is a Sunday", run: (a) => same(a.zonedParts(new Date("2026-03-14T20:00:00Z"), "Asia/Kolkata").weekday, 7, "weekday") },
];

/** Names of the cases that fail against an implementation. */
export function failingCases(api: typeof Api): string[] {
  const failed: string[] = [];
  for (const c of ZONE_CASES) {
    try {
      c.run(api);
    } catch (e) {
      failed.push(`${c.name}: ${e instanceof Error ? e.message : String(e)}`);
    }
  }
  return failed;
}
