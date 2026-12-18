// Dates relative to an injected "now", so a demo dataset always looks fresh and a test always sees the same data.
// Nothing here reads the wall clock.

const DAY_MS = 86_400_000;

export type Instant = Date | number | string;

/** Milliseconds since the epoch of a Date, an epoch number or an ISO string with an explicit offset or Z. */
export function toMs(at: Instant): number {
  if (typeof at === "string" && !/(?:Z|[+-]\d{2}:?\d{2})$/i.test(at.trim())) {
    throw new RangeError("an ISO instant needs an explicit offset or Z (a bare local time depends on TZ)");
  }
  const ms = typeof at === "number" ? at : typeof at === "string" ? Date.parse(at) : at.getTime();
  if (!Number.isFinite(ms)) throw new RangeError("not a valid instant");
  return ms;
}

/** `n` whole days (24 h each) before `now`. */
export function daysAgo(n: number, now: Instant): Date {
  if (!Number.isFinite(n)) throw new RangeError("daysAgo: n must be finite");
  return new Date(toMs(now) - n * DAY_MS);
}

/** `n` whole days (24 h each) after `now`. */
export function daysFrom(n: number, now: Instant): Date {
  return daysAgo(-n, now);
}

/** The instant floored to the minute: two seed runs inside the same minute produce identical data. */
export function floorToMinute(at: Instant): Date {
  const ms = toMs(at);
  return new Date(Math.floor(ms / 60_000) * 60_000);
}
