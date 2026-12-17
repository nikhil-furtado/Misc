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
    const load = (): Promise<string> => Promise.resolve(`v${++loads}`);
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
    const once = await Promise.all([flight("k", () => Promise.resolve(`x${++calls}`)), flight("k", () => Promise.resolve(`y${++calls}`))]);
    expect(once).toEqual(["x1", "x1"]);
    expect(await flight("k", () => Promise.resolve(`z${++calls}`))).toBe("z2"); // settled: the next call runs again
  });

  it("caches null and falsy values, never undefined, and invalidate/clear drop entries", async () => {
    const cache = defineCache<number | null>({ name: "vals", ttlMs: 60_000 });
    let loads = 0;
    expect(await cache.getOrLoad("n", () => Promise.resolve((loads++, null)))).toBeNull();
    expect(await cache.getOrLoad("n", () => Promise.resolve((loads++, 5)))).toBeNull();
    expect(await cache.getOrLoad("z", () => Promise.resolve((loads++, 0)))).toBe(0);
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
    expect(await cache.getOrLoad("k", () => Promise.resolve("fresh"))).toBe("fresh");
    expect(await cache.get("k")).toBeUndefined();
    await expect(cache.invalidate("k")).resolves.toBeUndefined();
    await expect(cache.clear()).resolves.toBeUndefined();
    expect(cache.stats()["fail-open"]).toBeGreaterThanOrEqual(4);
    expect(kinds).toContain("fail-open");
    const hanging: CacheDriver = { ...broken, get: () => new Promise<string | undefined>(() => undefined), set: () => new Promise<void>(() => undefined) };
    const slow = defineCache<string>({ name: "slow", ttlMs: 1000, driver: hanging, driverTimeoutMs: 20 });
    expect(await slow.getOrLoad("k", () => Promise.resolve("served"))).toBe("served");
    const garbage: CacheDriver = { ...broken, get: () => Promise.resolve("{not json"), set: () => Promise.resolve() };
    expect(await defineCache<string>({ name: "junk", ttlMs: 1000, driver: garbage }).getOrLoad("k", () => Promise.resolve("ok"))).toBe("ok");
    const throwingHook = defineCache<string>({ name: "hook", ttlMs: 1000, onEvent: () => { throw new Error("metrics down"); } });
    expect(await throwingHook.getOrLoad("k", () => Promise.resolve("still"))).toBe("still");
    // Keys and versions from request input may carry a lone surrogate (a JSON body can hold "\ud800").
    const text = defineCache<string>({ name: "surrogate", ttlMs: 60_000 });
    for (const key of ["a\uD800", "\uDC00b", "\uD800\uD800", "x\uDBFF\uDFFF\uDC00"]) {
      expect(await text.get(key)).toBeUndefined();
      expect(await text.getOrLoad(key, () => Promise.resolve(`v:${key}`))).toBe(`v:${key}`);
      expect(await text.get(key)).toBe(`v:${key}`);
      await expect(text.invalidate(key)).resolves.toBeUndefined();
    }
    expect(await text.getOrLoad("a\uFFFD", () => Promise.resolve("replacement char"))).toBe("replacement char"); // no collision with "a\uD800"
    expect(await text.getOrLoad("a\uD800", () => Promise.resolve("again"))).toBe("again");
    expect(await text.getOrLoad("%ud800", () => Promise.resolve("look-alike"))).toBe("look-alike");
    const odd = defineCache<string>({ name: "badversion", ttlMs: 60_000, version: () => Promise.resolve("v\uD800") });
    expect(await odd.getOrLoad("k", () => Promise.resolve("with odd version"))).toBe("with odd version");
    expect(await odd.get("k")).toBe("with odd version");
    const unprintable = { toString: (): string => { throw new Error("no text"); } };
    const badKey = defineCache<string>({ name: "badkey", ttlMs: 60_000, onEvent: (k) => kinds.push(k) });
    const before = badKey.stats()["fail-open"];
    expect(await badKey.getOrLoad(unprintable as unknown as string, () => Promise.resolve("served"))).toBe("served");
    expect(await badKey.get(unprintable as unknown as string)).toBeUndefined();
    expect(badKey.stats()["fail-open"]).toBeGreaterThan(before);
    const badVersion = defineCache<string>({ name: "badver", ttlMs: 60_000, version: () => Promise.resolve(unprintable as unknown as string) });
    expect(await badVersion.getOrLoad("k", () => Promise.resolve("fresh 1"))).toBe("fresh 1");
    expect(await badVersion.getOrLoad("k", () => Promise.resolve("fresh 2"))).toBe("fresh 2"); // nothing was cached
    const throwsAtOnce = defineCache<string>({ name: "syncthrow", ttlMs: 60_000, version: () => { throw new Error("sync"); } });
    expect(await throwsAtOnce.getOrLoad("k", () => Promise.resolve("ok"))).toBe("ok");
  });

  it("[INV-core-ids-utils-8] a new row in append-only data is seen at once through the version key, long before the TTL", async () => {
    let rows = 3;
    let loads = 0;
    const cache = defineCache<number>({ name: "report", ttlMs: 3_600_000, version: () => Promise.resolve(rows) });
    const load = (): Promise<number> => Promise.resolve((loads++, rows * 10));
    expect(await cache.getOrLoad("summary", load)).toBe(30);
    expect(await cache.getOrLoad("summary", load)).toBe(30);
    rows = 4; // an append; no timer, no explicit invalidation
    expect(await cache.getOrLoad("summary", load)).toBe(40);
    expect(loads).toBe(2);
    const failing = defineCache<number>({ name: "nov", ttlMs: 1000, version: () => Promise.reject(new Error("db down")) });
    let direct = 0;
    expect(await failing.getOrLoad("k", () => Promise.resolve(++direct))).toBe(1);
    expect(await failing.getOrLoad("k", () => Promise.resolve(++direct))).toBe(2); // unknown version: always fresh, never stale
  });

  it("[INV-core-ids-utils-9] [INV-core-ids-utils-18] keys are namespaced by tenant: one tenant never reads or clears another tenant's entry, at any key boundary", async () => {
    const driver = memoryCacheDriver();
    const cache = defineCache<string>({ name: "profile", ttlMs: 60_000, driver });
    const a = cache.forTenant("tenant-a");
    const b = cache.forTenant("tenant-b");
    expect(await a.getOrLoad("me", () => Promise.resolve("secret of a"))).toBe("secret of a");
    expect(await b.get("me")).toBeUndefined();
    expect(await b.getOrLoad("me", () => Promise.resolve("secret of b"))).toBe("secret of b");
    expect(await a.get("me")).toBe("secret of a");
    expect(await cache.get("me")).toBeUndefined();
    expect(() => cache.forTenant("a:b")).toThrow(RangeError);
    const other = defineCache<string>({ name: "profile2", ttlMs: 60_000, driver });
    expect(await other.forTenant("tenant-a").get("me")).toBeUndefined();
    // Boundaries: tenants that are prefixes of each other, keys that could stand for a separator or a tenant.
    for (const version of [undefined, (): Promise<string> => Promise.resolve("7:t.ab")]) {
      const c = defineCache<string>({ name: "edge", ttlMs: 60_000, driver: memoryCacheDriver(), ...(version ? { version } : {}) });
      const views: [string, { get(k: string): Promise<string | undefined>; getOrLoad(k: string, l: () => Promise<string>): Promise<string> }][] = [
        ["root", c], ["a", c.forTenant("a")], ["ab", c.forTenant("ab")], ["a.b", c.forTenant("a.b")], ["_", c.forTenant("_")],
      ];
      const keys = ["me", "bme", "b:me", ":me", "me:", "%3Ame", "b%3Ame", "a:me", "t.ab:-:me", "-:me", "_:me", ""];
      for (const [who, view] of views) for (const key of keys) expect(await view.getOrLoad(key, () => Promise.resolve(`${who}|${key}`))).toBe(`${who}|${key}`);
      for (const [who, view] of views) for (const key of keys) expect(await view.get(key)).toBe(`${who}|${key}`);
    }
    // A tenant view's clear() empties that tenant only; clearAll() is on the root cache alone.
    const shared = defineCache<string>({ name: "flush", ttlMs: 60_000, driver });
    const ta = shared.forTenant("a");
    const tab = shared.forTenant("ab");
    await ta.getOrLoad("me", () => Promise.resolve("a's"));
    await tab.getOrLoad("me", () => Promise.resolve("ab's"));
    await shared.getOrLoad("me", () => Promise.resolve("shared"));
    await ta.clear();
    expect(await ta.get("me")).toBeUndefined();
    expect(await tab.get("me")).toBe("ab's");
    expect(await shared.get("me")).toBe("shared");
    await shared.clear();
    expect(await tab.get("me")).toBe("ab's");
    expect("clearAll" in ta || "forTenant" in ta).toBe(false);
    await shared.clearAll();
    expect(await tab.get("me")).toBeUndefined();
    expect(await a.get("me")).toBe("secret of a"); // another cache on the same driver is untouched
  });

  it("an invalidate during a running load keeps that load's value out of the cache", async () => {
    const cache = defineCache<string>({ name: "race", ttlMs: 60_000 });
    let release: (v: string) => void = () => undefined;
    const gate = new Promise<string>((r) => (release = r));
    const running = cache.getOrLoad("k", () => gate);
    await tick();
    await cache.invalidate("k");
    const after = cache.getOrLoad("k", () => Promise.resolve("new value")); // does not join the stale load
    await tick();
    release("old value");
    expect(await running).toBe("old value");
    expect(await after).toBe("new value");
    expect(await cache.get("k")).toBe("new value");
  });
});

cacheDriverContract("memory", () => memoryCacheDriver({ max: 100 }));
