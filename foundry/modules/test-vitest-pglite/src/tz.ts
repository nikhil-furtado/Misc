// Run the same suite under several time zones in one process. Node re-reads TZ when it is assigned, so Date's
// local-time methods follow the zone set here; the previous TZ is restored even when the suite throws.
import { currentTz, setTz } from "./env";

/** Run `suite` once per zone, in order, with TZ set; restores the previous TZ afterwards. Zones must be valid IANA names. */
export async function runWithTz(zones: readonly string[], suite: (zone: string) => void | Promise<void>): Promise<void> {
  for (const z of zones) {
    try {
      new Intl.DateTimeFormat("en", { timeZone: z });
    } catch {
      throw new RangeError(`runWithTz: ${z} is not a time zone`);
    }
  }
  const before = currentTz();
  try {
    for (const zone of zones) {
      setTz(zone);
      await suite(zone);
    }
  } finally {
    setTz(before);
  }
}
