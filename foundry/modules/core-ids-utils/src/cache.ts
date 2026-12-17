// Read-through cache: a CacheDriver port (memory LRU with TTL, or any Redis client), keys namespaced by cache name,
// tenant and data version, single-flight loads, and fail-open everywhere: a broken or slow cache tier, or a key that
// cannot be built, is a miss, never an outage.
import { systemClock, type Clock } from "./ports";

/** The cache port. Values are JSON-serialisable. A driver may throw; the cache treats that as a miss. */
export interface CacheDriver {
  get(key: string): Promise<string | undefined>;
  set(key: string, value: string, ttlMs: number): Promise<void>;
  del(key: string): Promise<void>;
  /** Removes every key that starts with the prefix. */
  delPrefix(prefix: string): Promise<void>;
}

/** In-process LRU with per-entry TTL. Correct for one node and for tests. */
export function memoryCacheDriver(options: { max?: number; clock?: Clock } = {}): CacheDriver {
  const max = options.max ?? 1000;
  const clock = options.clock ?? systemClock;
  if (!Number.isInteger(max) || max < 1) throw new RangeError("max must be a positive integer");
  const store = new Map<string, { value: string; expiresAt: number }>();
  return {
    get(key) {
      const hit = store.get(key);
      if (!hit) return Promise.resolve(undefined);
      store.delete(key);
      if (hit.expiresAt <= clock.now().getTime()) return Promise.resolve(undefined);
      store.set(key, hit); // most recently used goes to the back
      return Promise.resolve(hit.value);
    },
    set(key, value, ttlMs) {
      store.delete(key);
      while (store.size >= max) {
        const oldest = store.keys().next();
        if (oldest.done) break;
        store.delete(oldest.value);
      }
      store.set(key, { value, expiresAt: clock.now().getTime() + ttlMs });
      return Promise.resolve();
    },
    del(key) {
      store.delete(key);
      return Promise.resolve();
    },
    delPrefix(prefix) {
      for (const key of [...store.keys()]) if (key.startsWith(prefix)) store.delete(key);
      return Promise.resolve();
    },
  };
}

/** The subset of a Redis client (ioredis or node-redis legacy mode) this driver uses. */
export interface RedisLike {
  get(key: string): Promise<string | null>;
  set(key: string, value: string, mode: "PX", ttlMs: number): Promise<unknown>;
  del(...keys: string[]): Promise<number>;
  scan(cursor: string, match: "MATCH", pattern: string, count: "COUNT", n: number): Promise<[string, string[]]>;
}

/** A CacheDriver over a Redis client the app creates (`enableOfflineQueue: false, maxRetriesPerRequest: 0`, so an outage errors fast). */
export function redisCacheDriver(client: RedisLike): CacheDriver {
  const glob = (s: string): string => s.replace(/[*?[\]\\]/g, (c) => `\\${c}`);
  return {
    async get(key) {
      return (await client.get(key)) ?? undefined;
    },
    async set(key, value, ttlMs) {
      await client.set(key, value, "PX", Math.max(1, Math.ceil(ttlMs)));
    },
    async del(key) {
      await client.del(key);
    },
    async delPrefix(prefix) {
      let cursor = "0";
      do {
        const [next, keys] = await client.scan(cursor, "MATCH", `${glob(prefix)}*`, "COUNT", 200);
        if (keys.length > 0) await client.del(...keys);
        cursor = next;
      } while (cursor !== "0");
    },
  };
}

/** Collapses concurrent calls for one key into one call of `fn`; the next call after it settles runs again. */
export function singleFlight<V>(): (key: string, fn: () => Promise<V>) => Promise<V> {
  const inflight = new Map<string, Promise<V>>();
  return (key, fn) => {
    const running = inflight.get(key);
    if (running) return running;
    const p = Promise.resolve()
      .then(fn)
      .finally(() => inflight.delete(key));
    inflight.set(key, p);
    return p;
  };
}

export type CacheEventKind = "hit" | "miss" | "load" | "fail-open";

export interface CacheOptions {
  /** Namespace of every key; unique per cache. */
  name: string;
  ttlMs: number;
  /** Capacity of the default memory driver. */
  max?: number;
  /** A cheap read that changes whenever the source data changes (a row count, a change stamp). */
  version?: () => Promise<string | number>;
  driver?: CacheDriver;
  clock?: Clock;
  /** A driver call slower than this is abandoned and counted as fail-open. Default 250 ms. */
  driverTimeoutMs?: number;
  /** Metrics hook: called with the event kind and the stage (never the key or the value). */
  onEvent?: (kind: CacheEventKind, stage: "get" | "set" | "delete" | "version" | "key" | "load") => void;
}

/** One namespace of a cache: the root cache's shared one, or one tenant's (forTenant). */
export interface Cache<V> {
  get(key: string): Promise<V | undefined>;
  getOrLoad(key: string, loader: () => Promise<V>): Promise<V>;
  /** Drops the key's current-version entry; a load already running for it is not cached afterwards. */
  invalidate(key: string): Promise<void>;
  /** Drops every entry of this namespace only (all versions): a tenant view never touches another tenant. */
  clear(): Promise<void>;
  stats(): Record<CacheEventKind, number>;
}

/** What defineCache returns: the shared namespace plus the tenant views and an all-tenant clear. */
export interface RootCache<V> extends Cache<V> {
  /** The same cache with keys namespaced by tenant: a tenant view never reads or clears another tenant's entry. */
  forTenant(tenantId: string): Cache<V>;
  /** Drops every entry of this cache: every tenant and version. Only the root cache has it. */
  clearAll(): Promise<void>;
}

const PART = /^[A-Za-z0-9._-]{1,64}$/;

/**
 * A key segment that cannot throw and stays injective: encodeURIComponent (never emits ":" or "%u"), or, for text
 * with a lone surrogate (where encodeURIComponent throws), "%u" and every UTF-16 code unit as four hex digits.
 */
function keyPart(text: string): string {
  try {
    return encodeURIComponent(text);
  } catch {
    let out = "%u";
    for (let i = 0; i < text.length; i++) out += text.charCodeAt(i).toString(16).padStart(4, "0");
    return out;
  }
}

/** defineCache({ name, ttlMs, version: () => countRows() }) -> { get, getOrLoad, invalidate, clear, forTenant, clearAll }. */
export function defineCache<V>(options: CacheOptions): RootCache<V> {
  if (!PART.test(options.name)) throw new RangeError("cache name must be 1-64 letters, digits, dot, dash or underscore");
  if (!(options.ttlMs > 0)) throw new RangeError("ttlMs must be positive");
  const clock = options.clock ?? systemClock;
  const driver = options.driver ?? memoryCacheDriver({ max: options.max ?? 1000, clock });
  const timeoutMs = options.driverTimeoutMs ?? 250;
  const counts: Record<CacheEventKind, number> = { hit: 0, miss: 0, load: 0, "fail-open": 0 };
  const flight = singleFlight<V>();
  const note = (kind: CacheEventKind, stage: Parameters<NonNullable<CacheOptions["onEvent"]>>[1]): void => {
    counts[kind] += 1;
    try {
      options.onEvent?.(kind, stage);
    } catch {
      /* a metrics hook never breaks a read */
    }
  };
  /** Runs a cache-tier call; a throw or a timeout yields `fallback` and counts as fail-open. */
  const guarded = async <T>(stage: "get" | "set" | "delete" | "version", fallback: T, run: () => Promise<T>): Promise<T> => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      const timeout = new Promise<"timeout">((resolve) => {
        timer = setTimeout(() => resolve("timeout"), timeoutMs);
      });
      const r = await Promise.race([run(), timeout]);
      if (r === "timeout") throw new Error("cache tier timed out");
      return r;
    } catch {
      note("fail-open", stage);
      return fallback;
    } finally {
      if (timer !== undefined) clearTimeout(timer);
    }
  };
  /** No usable key (the version is unknown or a key could not be built): serve fresh data and cache nothing. */
  const NO_KEY = Symbol("no-key");
  const versionPart = async (): Promise<string | typeof NO_KEY> => {
    const read = options.version;
    if (!read) return "-";
    const v = await guarded<string | number | typeof NO_KEY>("version", NO_KEY, read);
    if (v === NO_KEY) return NO_KEY;
    try {
      return keyPart(String(v));
    } catch {
      note("fail-open", "version");
      return NO_KEY;
    }
  };
  // Bumped by every invalidate and clear: a load that started before one is served but not cached, and a call
  // after one never joins a load that started before it.
  let epoch = 0;

  const root = `${options.name}:`;
  // Layout name:tenant:version:key. The tenant ("_" or "t.<id>") and the encoded version hold no ":", so the key
  // is unambiguous and a tenant's entries share the prefix name:t.<id>: that its clear() removes.
  const build = (tenant: string): Cache<V> => {
    const base = `${root}${tenant}:`;
    const fullKey = async (key: string): Promise<string | typeof NO_KEY> => {
      const v = await versionPart();
      if (v === NO_KEY) return NO_KEY;
      try {
        return `${base}${v}:${keyPart(String(key))}`;
      } catch {
        note("fail-open", "key");
        return NO_KEY;
      }
    };
    const read = async (k: string): Promise<V | undefined> => {
      const raw = await guarded<string | undefined>("get", undefined, () => driver.get(k));
      if (raw === undefined) return undefined;
      try {
        return (JSON.parse(raw) as { v: V }).v;
      } catch {
        note("fail-open", "get");
        return undefined;
      }
    };
    const cache: Cache<V> = {
      async get(key) {
        const k = await fullKey(key);
        const v = k === NO_KEY ? undefined : await read(k);
        note(v === undefined ? "miss" : "hit", "get");
        return v;
      },
      async getOrLoad(key, loader) {
        const k = await fullKey(key);
        if (k === NO_KEY) {
          note("load", "load");
          return loader();
        }
        const hit = await read(k);
        if (hit !== undefined) {
          note("hit", "get");
          return hit;
        }
        note("miss", "get");
        const started = epoch;
        return flight(`${started}#${k}`, async () => {
          note("load", "load");
          const value = await loader();
          if (value !== undefined && epoch === started) {
            await guarded("set", undefined, () => driver.set(k, JSON.stringify({ v: value }), options.ttlMs));
          }
          return value;
        });
      },
      async invalidate(key) {
        // The current version's entry; entries under older versions are unreachable and age out by TTL.
        epoch++;
        const k = await fullKey(key);
        if (k !== NO_KEY) await guarded("delete", undefined, () => driver.del(k));
      },
      async clear() {
        epoch++;
        await guarded("delete", undefined, () => driver.delPrefix(base));
      },
      stats: () => ({ ...counts }),
    };
    return cache;
  };
  return {
    ...build("_"),
    forTenant(tenantId) {
      if (typeof tenantId !== "string" || !PART.test(tenantId)) throw new RangeError("tenant id must be 1-64 letters, digits, dot, dash or underscore");
      return build(`t.${tenantId}`);
    },
    async clearAll() {
      epoch++;
      await guarded("delete", undefined, () => driver.delPrefix(root));
    },
  };
}
