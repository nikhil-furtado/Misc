import { afterEach, describe, expect, it, vi } from "vitest";
import { TestClock, defineCache, memoryCacheDriver, singleFlight, type Cache, type CacheDriver } from "../src/index";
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
    // Look-alikes of the lone-surrogate form: its "%u" marker and four hex digits per code unit keep it apart from
    // every encodeURIComponent output and from other code-unit sequences.
    const looks = defineCache<string>({ name: "looks", ttlMs: 60_000, driver: memoryCacheDriver() });
    const alikes = ["a\uD800", "0061d800", "%0061d800", "%u0061d800", "u0061d800", "%250061d800", "\u0001\u0023\uD800", "\u0012\u0003\uD800", "%u123d800", "123d800"];
    for (const key of alikes) expect(await looks.getOrLoad(key, () => Promise.resolve(`own ${key}`))).toBe(`own ${key}`);
    for (const key of alikes) expect(await looks.get(key)).toBe(`own ${key}`);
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

  it("an invalidate, clear or clearAll during a running load keeps that load's value out of the cache", async () => {
    const root = defineCache<string>({ name: "race", ttlMs: 60_000 });
    const tenant = root.forTenant("t1");
    const cases: [string, Cache<string>, () => Promise<void>][] = [
      ["invalidate", root, () => root.invalidate("k")],
      ["clear", root, () => root.clear()],
      ["clearAll", root, () => root.clearAll()],
      ["tenant invalidate", tenant, () => tenant.invalidate("k")],
      ["tenant clear", tenant, () => tenant.clear()],
      ["clearAll over a tenant", tenant, () => root.clearAll()],
    ];
    for (const [what, view, drop] of cases) {
      await root.clearAll();
      let release: (v: string) => void = () => undefined;
      const gate = new Promise<string>((r) => (release = r));
      const running = view.getOrLoad("k", () => gate);
      await tick();
      await drop();
      const after = view.getOrLoad("k", () => Promise.resolve(`new after ${what}`)); // does not join the stale load
      await tick();
      release("old value");
      expect(await running, what).toBe("old value");
      expect(await after, what).toBe(`new after ${what}`);
      expect(await view.get("k"), what).toBe(`new after ${what}`);
    }
    // Invalidating another key of the same namespace leaves the running load shared and cached.
    let loads = 0;
    let release: (v: string) => void = () => undefined;
    const gate = new Promise<string>((r) => (release = r));
    const first = tenant.getOrLoad("fresh", () => ((loads += 1), gate));
    await tick();
    await tenant.invalidate("other");
    const joined = tenant.getOrLoad("fresh", () => ((loads += 1), Promise.resolve("second load")));
    await tick();
    release("kept");
    expect([await first, await joined, loads]).toEqual(["kept", "kept", 1]);
    expect(await tenant.get("fresh")).toBe("kept");
  });

  it("[INV-core-ids-utils-21] one tenant's invalidate and clear never stop another tenant's running load from being shared or cached", async () => {
    const root = defineCache<string>({ name: "isolation", ttlMs: 60_000 });
    const a = root.forTenant("a");
    const b = root.forTenant("b");
    let loads = 0;
    let release: (v: string) => void = () => undefined;
    const gate = new Promise<string>((r) => (release = r));
    const loader = (): Promise<string> => ((loads += 1), gate);
    const calls: Promise<string>[] = [];
    for (let i = 0; i < 40; i++) {
      calls.push(b.getOrLoad("report", loader));
      // Tenant a (and the shared namespace) write their own data while b's load runs: same key name, other keys, clears.
      if (i % 4 === 0) await a.invalidate("own-key");
      if (i % 4 === 1) await a.invalidate("report");
      if (i % 4 === 2) await a.clear();
      if (i % 4 === 3) await root.invalidate("report");
      if (i === 20) await root.clear();
      await tick();
    }
    release("b's report");
    expect(await Promise.all(calls)).toEqual(Array.from({ length: 40 }, () => "b's report"));
    expect(loads).toBe(1);
    expect(await b.get("report")).toBe("b's report");
    expect(await b.getOrLoad("report", () => Promise.resolve("reloaded"))).toBe("b's report");
  });

  it("keys and versions over 256 encoded characters are stored as a bounded hash that no other key can produce", async () => {
    const stored: string[] = [];
    const inner = memoryCacheDriver();
    const driver: CacheDriver = { ...inner, set: (k, v, t) => (stored.push(k), inner.set(k, v, t)) };
    const cache = defineCache<string>({ name: "long", ttlMs: 60_000, driver, version: () => Promise.resolve("v".repeat(5000)) });
    const keys = ["x".repeat(256), "x".repeat(257), "\u00e9".repeat(86), "x".repeat(100_000), "x".repeat(99_999) + "\uD800", "x".repeat(99_999) + "\uFFFD", "a\uD800".repeat(70)];
    for (const key of keys) expect(await cache.getOrLoad(key, () => Promise.resolve(`own ${key.length}:${key.slice(-1)}`))).toBe(`own ${key.length}:${key.slice(-1)}`);
    for (const key of keys) expect(await cache.get(key)).toBe(`own ${key.length}:${key.slice(-1)}`);
    expect(stored.length).toBe(keys.length);
    for (const k of stored) expect(k.length).toBeLessThanOrEqual("long:_:".length + 66 + 1 + 256);
    // A huge key is hashed as it stands, not first expanded four- to twelve-fold by encoding.
    const huge = "x".repeat(4_000_000) + "\uD800";
    const started = performance.now();
    for (let i = 0; i < 3; i++) await cache.get(huge);
    expect(performance.now() - started).toBeLessThan(400);
    expect(stored[0]?.endsWith(":" + "x".repeat(256))).toBe(true); // at the limit: kept as is
    // The hashed form itself, used as a key, is encoded ("%" becomes "%25") and never meets the entry it names.
    for (const k of stored.slice(1)) {
      const segment = k.slice(k.lastIndexOf(":") + 1);
      expect(segment).toMatch(/^%h[0-9a-f]{64}$/);
      expect(await cache.get(segment)).toBeUndefined();
      expect(await cache.get(segment.slice(1))).toBeUndefined();
    }
  });
});

cacheDriverContract("memory", () => memoryCacheDriver({ max: 100 }));
