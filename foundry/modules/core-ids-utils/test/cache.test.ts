import { afterEach, describe, expect, it, vi } from "vitest";
import { TestClock, defineCache, memoryCacheDriver, singleFlight, type CacheDriver } from "../src/index";
import { cacheDriverContract } from "./port-contract";

afterEach(() => {
  vi.useRealTimers();
});

const tick = (): Promise<void> => new Promise((r) => setImmediate(r));

describe("memory LRU with TTL", () => {
  it("expires an entry at its TTL (fake timers)", async () => {
    vi.useFakeTimers({ now: new Date("2026-03-01T00:00:00Z"), toFake: ["Date", "setTimeout", "clearTimeout"] });
    const cache = defineCache<string>({ name: "ttl", ttlMs: 30_000 });
    let loads = 0;
    const load = async (): Promise<string> => `v${++loads}`;
    expect(await cache.getOrLoad("k", load)).toBe("v1");
    vi.advanceTimersByTime(29_999);
    expect(await cache.getOrLoad("k", load)).toBe("v1");
    vi.advanceTimersByTime(1);
    expect(await cache.get("k")).toBeUndefined();
    expect(await cache.getOrLoad("k", load)).toBe("v2");
  });

  it("evicts the least recently used entry when full", async () => {
    const clock = new TestClock(0);
    const d = memoryCacheDriver({ max: 2, clock });
    await d.set("a", "1", 1000);
    await d.set("b", "2", 1000);
    expect(await d.get("a")).toBe("1"); // a is now the most recent
    await d.set("c", "3", 1000);
    expect(await d.get("b")).toBeUndefined();
    expect(await d.get("a")).toBe("1");
    expect(await d.get("c")).toBe("3");
    expect(() => memoryCacheDriver({ max: 0 })).toThrow(RangeError);
  });

  it("single-flight collapses concurrent loads of one key into one load", async () => {
    const cache = defineCache<number>({ name: "sf", ttlMs: 60_000 });
    let loads = 0;
    let release: (v: number) => void = () => undefined;
    const gate = new Promise<number>((r) => (release = r));
    const loader = async (): Promise<number> => {
      loads++;
      return gate;
    };
    const all = Promise.all(Array.from({ length: 25 }, () => cache.getOrLoad("hot", loader)));
    await tick();
    release(42);
    expect(await all).toEqual(Array.from({ length: 25 }, () => 42));
    expect(loads).toBe(1);
    expect(cache.stats().load).toBe(1);
    const flight = singleFlight<string>();
    let calls = 0;
    const once = await Promise.all([flight("k", async () => `x${++calls}`), flight("k", async () => `y${++calls}`)]);
    expect(once).toEqual(["x1", "x1"]);
    expect(await flight("k", async () => `z${++calls}`)).toBe("z2"); // settled: the next call runs again
  });

  it("caches null and falsy values, never undefined, and invalidate/clear drop entries", async () => {
    const cache = defineCache<number | null>({ name: "vals", ttlMs: 60_000 });
    let loads = 0;
    expect(await cache.getOrLoad("n", async () => (loads++, null))).toBeNull();
    expect(await cache.getOrLoad("n", async () => (loads++, 5))).toBeNull();
    expect(await cache.getOrLoad("z", async () => (loads++, 0))).toBe(0);
    expect(await cache.get("z")).toBe(0);
    await cache.invalidate("z");
    expect(await cache.get("z")).toBeUndefined();
    await cache.clear();
    expect(await cache.get("n")).toBeUndefined();
    expect(loads).toBe(2);
    expect(() => defineCache({ name: "bad name", ttlMs: 1 })).toThrow(RangeError);
    expect(() => defineCache({ name: "ok", ttlMs: 0 })).toThrow(RangeError);
  });
});

describe("fail-open and versioned keys", () => {
  it("[INV-core-ids-utils-7] a cache tier that throws, hangs or returns garbage is a miss: the loader's result is served", async () => {
    const broken: CacheDriver = {
      get: () => Promise.reject(new Error("ECONNREFUSED")),
      set: () => Promise.reject(new Error("ECONNREFUSED")),
      del: () => Promise.reject(new Error("ECONNREFUSED")),
      delPrefix: () => Promise.reject(new Error("ECONNREFUSED")),
    };
    const kinds: string[] = [];
    const cache = defineCache<string>({ name: "down", ttlMs: 1000, driver: broken, onEvent: (k) => kinds.push(k) });
    expect(await cache.getOrLoad("k", async () => "fresh")).toBe("fresh");
    expect(await cache.get("k")).toBeUndefined();
    await expect(cache.invalidate("k")).resolves.toBeUndefined();
    await expect(cache.clear()).resolves.toBeUndefined();
    expect(cache.stats()["fail-open"]).toBeGreaterThanOrEqual(4);
    expect(kinds).toContain("fail-open");
    const hanging: CacheDriver = { ...broken, get: () => new Promise<string | undefined>(() => undefined), set: () => new Promise<void>(() => undefined) };
    const slow = defineCache<string>({ name: "slow", ttlMs: 1000, driver: hanging, driverTimeoutMs: 20 });
    expect(await slow.getOrLoad("k", async () => "served")).toBe("served");
    const garbage: CacheDriver = { ...broken, get: async () => "{not json", set: async () => undefined };
    expect(await defineCache<string>({ name: "junk", ttlMs: 1000, driver: garbage }).getOrLoad("k", async () => "ok")).toBe("ok");
    const throwingHook = defineCache<string>({ name: "hook", ttlMs: 1000, onEvent: () => { throw new Error("metrics down"); } });
    expect(await throwingHook.getOrLoad("k", async () => "still")).toBe("still");
  });

  it("[INV-core-ids-utils-8] a new row in append-only data is seen at once through the version key, long before the TTL", async () => {
    let rows = 3;
    let loads = 0;
    const cache = defineCache<number>({ name: "report", ttlMs: 3_600_000, version: async () => rows });
    const load = async (): Promise<number> => (loads++, rows * 10);
    expect(await cache.getOrLoad("summary", load)).toBe(30);
    expect(await cache.getOrLoad("summary", load)).toBe(30);
    rows = 4; // an append; no timer, no explicit invalidation
    expect(await cache.getOrLoad("summary", load)).toBe(40);
    expect(loads).toBe(2);
    const failing = defineCache<number>({ name: "nov", ttlMs: 1000, version: () => Promise.reject(new Error("db down")) });
    let direct = 0;
    expect(await failing.getOrLoad("k", async () => ++direct)).toBe(1);
    expect(await failing.getOrLoad("k", async () => ++direct)).toBe(2); // unknown version: always fresh, never stale
  });

  it("[INV-core-ids-utils-9] keys are namespaced by tenant: one tenant never reads another tenant's entry", async () => {
    const driver = memoryCacheDriver();
    const cache = defineCache<string>({ name: "profile", ttlMs: 60_000, driver });
    const a = cache.forTenant("tenant-a");
    const b = cache.forTenant("tenant-b");
    expect(await a.getOrLoad("me", async () => "secret of a")).toBe("secret of a");
    expect(await b.get("me")).toBeUndefined();
    expect(await b.getOrLoad("me", async () => "secret of b")).toBe("secret of b");
    expect(await a.get("me")).toBe("secret of a");
    expect(await cache.get("me")).toBeUndefined();
    expect(() => cache.forTenant("a:b")).toThrow(RangeError);
    const other = defineCache<string>({ name: "profile2", ttlMs: 60_000, driver });
    expect(await other.forTenant("tenant-a").get("me")).toBeUndefined();
  });
});

cacheDriverContract("memory", () => memoryCacheDriver({ max: 100 }));
