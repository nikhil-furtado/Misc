// The one type-checked usage snippet, and the offline smoke: a booking stay, a tenant's "today" and quiet hours.
import { addDays, diffDays, fixedClock, inQuietHours, parseDateOnly, rangesOverlap, startOfDayUtc, todayIn } from "../src/index";

const zone = "Asia/Kolkata"; // the tenant's zone, from the caller's config, never the server's
const clock = fixedClock("2026-03-10T20:30:00Z"); // 02:00 the next morning in India

export const today = todayIn(zone, clock); // "2026-03-11" while the UTC date is still the 10th
const checkIn = parseDateOnly("2026-03-11");
const checkOut = addDays(checkIn, 2);
export const nights = diffDays(checkIn, checkOut); // 2, on any server, across any DST change
export const clash = rangesOverlap({ from: checkIn, to: checkOut }, { from: checkOut, to: addDays(checkOut, 1) }); // false
export const dayStarts = startOfDayUtc(today, zone).toISOString(); // "2026-03-10T18:30:00.000Z"
export const quiet = inQuietHours(clock.now(), zone, { from: "21:00", to: "07:00" }); // true: 02:00 wraps midnight
