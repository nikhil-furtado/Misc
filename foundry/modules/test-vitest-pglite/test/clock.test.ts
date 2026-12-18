import { afterEach, describe, expect, it, vi } from "vitest";
import { daysAgo, daysFrom, floorToMinute, ManualClock, toMs } from "../src/index";

const START = "2026-03-01T09:30:00+05:30";

describe("ManualClock and relative dates", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("[INV-test-vitest-pglite-3] the clock never reads the wall clock and a day of timers fires in order without a real timer", () => {
    const wall = vi.spyOn(Date, "now").mockImplementation(() => {
      throw new Error("the wall clock was read");
    });
    const realTimer = vi.spyOn(globalThis, "setTimeout");
    const clock = new ManualClock(START);
    const fired: string[] = [];
    clock.setTimeout(() => fired.push("hour"), 3_600_000);
    clock.setTimeout(() => fired.push("minute"), 60_000);
    clock.setTimeout(() => {
      fired.push("noon");
      clock.setTimeout(() => fired.push("chained"), 1000);
    }, 9_000_000);
    const dropped = clock.setTimeout(() => fired.push("cleared"), 10);
    clock.clearTimeout(dropped);
    clock.tick(86_400_000);
    expect(fired).toEqual(["minute", "hour", "noon", "chained"]);
    expect(clock.now()).toBe(toMs(START) + 86_400_000);
    expect(clock.pending()).toBe(0);
    expect(wall).not.toHaveBeenCalled();
    expect(realTimer).not.toHaveBeenCalled();
  });

  it("[INV-test-vitest-pglite-3] a timer sees the clock at its own due time; ties fire in scheduling order; time never runs backwards", () => {
    const clock = new ManualClock(0);
    const seen: [string, number][] = [];
    clock.setTimeout(() => seen.push(["b", clock.now()]), 500);
    clock.setTimeout(() => seen.push(["a", clock.now()]), 500);
    clock.setTimeout(() => seen.push(["late", clock.now()]), 2000);
    clock.tick(1000);
    expect(seen).toEqual([["b", 500], ["a", 500]]);
    expect(clock.pending()).toBe(1);
    clock.set(5000);
    expect(seen.at(-1)).toEqual(["late", 2000]);
    expect(clock.date().toISOString()).toBe("1970-01-01T00:00:05.000Z");
    expect(() => clock.set(10)).toThrow(/backwards/);
    expect(() => clock.tick(-1)).toThrow(RangeError);
    expect(() => clock.setTimeout(() => undefined, Number.NaN)).toThrow(RangeError);
  });

  it("[INV-test-vitest-pglite-3] a timer that ticks or sets the clock itself never makes time run backwards", () => {
    const clock = new ManualClock(0);
    clock.setTimeout(() => clock.tick(1000), 10);
    clock.tick(100);
    expect(clock.now()).toBe(1010);
    clock.setTimeout(() => clock.set(5000), 10);
    clock.tick(100);
    expect(clock.now()).toBe(5000);
    clock.tick(0);
    expect(clock.now()).toBe(5000);
  });

  it("[INV-test-vitest-pglite-3] a timer rescheduling itself at 0 ms throws instead of spinning, while a long day of 1 s timers runs", () => {
    const clock = new ManualClock(0);
    let spins = 0;
    const again = (): void => {
      if (++spins < 20_000) clock.setTimeout(again, 0); // bounded, so a clock without the limit ends and fails
    };
    clock.setTimeout(again, 0);
    expect(() => clock.tick(1)).toThrow(/too many timers/);
    expect(spins).toBeLessThanOrEqual(10_001);
    const day = new ManualClock(0);
    let ticks = 0;
    const second = (): void => {
      ticks++;
      day.setTimeout(second, 1000);
    };
    day.setTimeout(second, 1000);
    day.tick(43_200_000);
    expect(ticks).toBe(43_200);
  });

  it("takes its start explicitly: an ISO string needs an offset, an invalid instant throws", () => {
    expect(() => new ManualClock("2026-03-01T09:30:00")).toThrow(/offset/);
    expect(() => new ManualClock("not a date Z")).toThrow(/valid/);
    expect(new ManualClock(new Date(42)).now()).toBe(42);
    const { now } = new ManualClock(7);
    expect(now()).toBe(7);
  });

  it("days are relative to the injected now and floorToMinute makes runs in one minute identical", () => {
    const now = toMs("2026-03-01T00:00:00Z");
    expect(daysAgo(2, now).toISOString()).toBe("2026-02-27T00:00:00.000Z");
    expect(daysFrom(1.5, now).toISOString()).toBe("2026-03-02T12:00:00.000Z");
    expect(floorToMinute("2026-03-01T10:15:59.999Z").toISOString()).toBe("2026-03-01T10:15:00.000Z");
    expect(floorToMinute(now + 59_999).getTime()).toBe(floorToMinute(now).getTime());
    expect(() => daysAgo(Number.NaN, now)).toThrow(RangeError);
  });
});
