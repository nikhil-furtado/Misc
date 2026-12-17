import { describe, expect, it, vi } from "vitest";
import { AppError, RETRY_PRESETS, backoffMs, retryPolicy, withRetry } from "../src/index";
import { sleepMs } from "../src/retry";
import type { Classification, RetryPolicyOptions } from "../src/index";

const conflict = (): Error => Object.assign(new Error("could not serialize access"), { code: "40001" });
const NOW = 1_700_000_000_000;

/** A sleep that records instead of waiting. */
function recorder(): { waits: number[]; sleep: (ms: number) => Promise<void> } {
  const waits: number[] = [];
  return { waits, sleep: (ms) => { waits.push(ms); return Promise.resolve(); } };
}

/** Deterministic xorshift32 draws in [0, 1) for property-style sweeps (no Math.random in tests either). */
function seeded(seed: number): () => number {
  let x = seed >>> 0 || 1;
  return () => {
    x ^= x << 13; x >>>= 0; x ^= x >>> 17; x ^= x << 5; x >>>= 0;
    return x / 4294967296;
  };
}

const db = retryPolicy(RETRY_PRESETS.dbSerialization);

describe("backoff schedule (deterministic with an injected draw)", () => {
  it("half jitter: grows, is split between a fixed and a random half, and is capped", () => {
    const lo = (n: number): number => backoffMs(n, RETRY_PRESETS.dbSerialization, () => 0);
    const hi = (n: number): number => backoffMs(n, RETRY_PRESETS.dbSerialization, () => 1);
    expect([1, 2, 3, 4, 5, 6, 7].map(lo)).toEqual([20, 40, 80, 160, 250, 250, 250]);
    expect([1, 2, 3, 4, 5, 6, 7].map(hi)).toEqual([40, 80, 160, 320, 500, 500, 500]);
    const draws = [0, 0.25, 0.5, 0.75, 1].map((r) => backoffMs(3, RETRY_PRESETS.dbSerialization, () => r));
    expect(new Set(draws).size).toBe(draws.length);
  });

  it("full jitter spans 0..ceiling; none is exact", () => {
    const opts = { baseMs: 100, capMs: 1_000, factor: 2, jitter: "full" } as const;
    expect([backoffMs(3, opts, () => 0), backoffMs(3, opts, () => 0.5), backoffMs(3, opts, () => 1)]).toEqual([0, 200, 400]);
    expect(backoffMs(3, { ...opts, jitter: "none" }, () => 0.9)).toBe(400);
    expect(backoffMs(2, { baseMs: 100, capMs: 1_000 }, () => 0)).toBe(100);
  });

  it("never NaN, zero-ceiling or unbounded, whatever attempt or draw it is given", () => {
    for (const bad of [0, -3, Number.NaN, Infinity, -Infinity, 1e9]) {
      const ms = backoffMs(bad, RETRY_PRESETS.dbSerialization, () => 0.5);
      expect(Number.isFinite(ms) && ms >= 20 && ms <= 500).toBe(true);
    }
    for (const badDraw of [Number.NaN, -1, 2, Infinity]) {
      const ms = backoffMs(2, RETRY_PRESETS.dbSerialization, () => badDraw);
      expect(ms >= 40 && ms <= 80).toBe(true);
    }
  });

  it("property: with no jitter the delay is monotone non-decreasing in the attempt and stops at the cap", () => {
    const draw = seeded(20_260_115);
    for (let run = 0; run < 2_000; run++) {
      const baseMs = 1 + Math.floor(draw() * 5_000);
      const opts = { baseMs, capMs: baseMs + Math.floor(draw() * 1e7), factor: 1.5 + draw() * 3.5, jitter: "none" } as const;
      let prev = 0;
      for (let n = 1; n <= 60; n++) {
        const d = backoffMs(n, opts);
        expect(d).toBeGreaterThanOrEqual(prev);
        expect(d).toBeLessThanOrEqual(opts.capMs);
        prev = d;
      }
      expect(prev).toBe(opts.capMs);
    }
  });

  it("property: every jittered delay stays inside its band for any draw", () => {
    const draw = seeded(7);
    for (let run = 0; run < 5_000; run++) {
      const n = 1 + Math.floor(draw() * 30);
      const ceiling = Math.min(500, 40 * 2 ** (n - 1));
      const ms = backoffMs(n, RETRY_PRESETS.dbSerialization, draw);
      expect(ms >= Math.floor(ceiling / 2) && ms <= ceiling && Number.isInteger(ms)).toBe(true);
    }
  });
});

describe("presets", () => {
  it("database serialization: eight tries whose waits together stay under 2.5 s", () => {
    expect(RETRY_PRESETS.dbSerialization.maxAttempts).toBe(8);
    let total = 0;
    for (let failed = 1; failed < 8; failed++) total += backoffMs(failed, RETRY_PRESETS.dbSerialization, () => 1);
    expect(total).toBeLessThanOrEqual(2_500);
  });

  it("payment debit: starts at five minutes, doubles, caps at four hours, adds up to under a day", () => {
    const min = (n: number): number => backoffMs(n, RETRY_PRESETS.paymentDebit) / 60_000;
    expect([1, 2, 3, 4, 20].map(min)).toEqual([5, 10, 20, 40, 240]);
    let total = 0;
    for (let n = 1; n <= RETRY_PRESETS.paymentDebit.maxAttempts; n++) total += min(n);
    expect(total).toBeLessThan(24 * 60);
  });

  it("webhook delivery: 2 s doubling (full jitter ceiling), ten tries; model provider: 1, 2, 4 minutes", () => {
    expect([1, 2, 3, 4].map((n) => backoffMs(n, RETRY_PRESETS.webhookDelivery, () => 1))).toEqual([2_000, 4_000, 8_000, 16_000]);
    expect(RETRY_PRESETS.webhookDelivery.maxAttempts).toBe(10);
    expect([1, 2, 3].map((n) => backoffMs(n, RETRY_PRESETS.aiProvider, () => 1))).toEqual([60_000, 120_000, 240_000]);
  });

  it("every preset builds a valid policy; nonsense options are refused", () => {
    for (const p of Object.values(RETRY_PRESETS)) expect(retryPolicy(p).maxAttempts).toBe(p.maxAttempts);
    const bad: RetryPolicyOptions[] = [
      { maxAttempts: 0, baseMs: 1, capMs: 2 }, { maxAttempts: 1.5, baseMs: 1, capMs: 2 }, { maxAttempts: 2, baseMs: 0, capMs: 2 },
      { maxAttempts: 2, baseMs: 5, capMs: 2 }, { maxAttempts: 2, baseMs: 1, capMs: Infinity }, { maxAttempts: 2, baseMs: 1, capMs: 2, factor: 0.5 },
      { maxAttempts: 2, baseMs: 1, capMs: 2, maxRetryAfterMs: Infinity }, { maxAttempts: 2, baseMs: 1, capMs: 2, maxRetryAfterMs: -1 },
      { maxAttempts: 2, baseMs: 1, capMs: 2, maxRetryAfterMs: Number.NaN },
    ];
    for (const b of bad) expect(() => retryPolicy(b)).toThrow(RangeError);
  });
});

describe("policy.next", () => {
  it("retries until maxAttempts, then is dead; retryAt is now plus the delay", () => {
    const p = retryPolicy({ maxAttempts: 3, baseMs: 100, capMs: 1_000, jitter: "none" });
    expect(p.next(1, NOW)).toEqual({ kind: "retry", delayMs: 100, retryAt: NOW + 100 });
    expect(p.next(2, NOW)).toEqual({ kind: "retry", delayMs: 200, retryAt: NOW + 200 });
    expect(p.next(3, NOW)).toEqual({ kind: "dead", reason: "exhausted" });
    expect(p.next(Number.NaN, NOW)).toEqual({ kind: "dead", reason: "exhausted" });
  });

  it("[INV-core-errors-10] a delay is never shorter than Retry-After, and a Retry-After past the limit gives up", () => {
    const p = retryPolicy({ maxAttempts: 5, baseMs: 100, capMs: 1_000, jitter: "none", maxRetryAfterMs: 60_000 });
    expect(p.next(1, NOW, { retryAfterMs: 30_000 })).toEqual({ kind: "retry", delayMs: 30_000, retryAt: NOW + 30_000 });
    expect(p.next(1, NOW, { retryAfterMs: 10 })).toMatchObject({ delayMs: 100 });
    expect(p.next(1, NOW, { retryAfterMs: 60_000 })).toEqual({ kind: "retry", delayMs: 60_000, retryAt: NOW + 60_000 }); // the limit itself still waits
    expect(p.next(1, NOW, { retryAfterMs: 60_001 })).toEqual({ kind: "dead", reason: "retry_after_too_long" });
    expect(retryPolicy({ maxAttempts: 2, baseMs: 1, capMs: 2 }).maxRetryAfterMs).toBe(900_000);
  });

  it("a non-finite or negative Retry-After hint never yields a NaN or infinite delay", () => {
    const p = retryPolicy({ maxAttempts: 5, baseMs: 100, capMs: 1_000, jitter: "none", maxRetryAfterMs: 60_000 });
    expect(p.next(1, NOW, { retryAfterMs: Infinity })).toEqual({ kind: "dead", reason: "retry_after_too_long" });
    expect(p.next(1, NOW, { retryAfterMs: Number.NaN })).toEqual({ kind: "retry", delayMs: 100, retryAt: NOW + 100 });
    expect(p.next(1, NOW, { retryAfterMs: -5_000 })).toEqual({ kind: "retry", delayMs: 100, retryAt: NOW + 100 });
  });
});

describe("sleepMs", () => {
  it("sleeps in setTimeout-sized chunks, so a wait of 2^31 ms or more is never cut to about 1 ms", async () => {
    const asked: number[] = [];
    const spy = vi.spyOn(globalThis, "setTimeout").mockImplementation(((fn: () => void, ms?: number) => { asked.push(ms ?? 0); fn(); return 0; }) as unknown as typeof setTimeout);
    try {
      await sleepMs(5_000_000_000);
      await sleepMs(0);
    } finally {
      spy.mockRestore();
    }
    expect(asked).toEqual([2_147_483_647, 2_147_483_647, 705_032_706]);
  });
});

describe("withRetry", () => {
  it("a call that succeeds the first time is not delayed or repeated", async () => {
    const { waits, sleep } = recorder();
    let calls = 0;
    expect(await withRetry(() => (++calls, Promise.resolve("ok")), db, { sleep })).toBe("ok");
    expect([calls, waits]).toEqual([1, []]);
  });

  it("a serialization failure runs again after a growing wait, and the next try sees the winner", async () => {
    const { waits, sleep } = recorder();
    const seen: number[] = [];
    const result = await withRetry(async (attempt) => {
      await Promise.resolve();
      seen.push(attempt);
      if (attempt < 3) throw conflict();
      return attempt;
    }, db, { sleep, random: () => 0 });
    expect([result, seen, waits]).toEqual([3, [1, 2, 3], [20, 40]]);
  });

  it("[INV-core-errors-5] a fatal or human failure is never retried: it reaches the caller at once, unchanged", async () => {
    for (const err of [Object.assign(new Error("unique"), { code: "23505" }), new TypeError("bug"), new AppError("validation", "x"),
      Object.assign(new Error("denied"), { status: 401 }), new AppError("misconfigured", "x")]) {
      const { waits, sleep } = recorder();
      let calls = 0;
      await expect(withRetry(() => { calls++; return Promise.reject(err); }, db, { sleep })).rejects.toBe(err);
      expect([calls, waits]).toEqual([1, []]);
    }
  });

  it("a classifier that throws makes the failure fatal: the original error reaches the caller, not the classifier's", async () => {
    const original = Object.assign(new Error("upstream reset"), { code: "ECONNRESET" });
    const { waits, sleep } = recorder();
    let calls = 0;
    const classify = (): never => { throw new Error("rule bug"); };
    await expect(withRetry(() => { calls++; return Promise.reject(original); }, db, { sleep, classify })).rejects.toBe(original);
    expect([calls, waits]).toEqual([1, []]);
  });

  it("a failure that keeps happening stops after the allowed tries with the last error, no wait after the last", async () => {
    const { waits, sleep } = recorder();
    let calls = 0;
    const last = conflict();
    await expect(withRetry(() => { calls++; return Promise.reject(calls === 8 ? last : conflict()); }, db, { sleep })).rejects.toBe(last);
    expect([calls, waits.length]).toEqual([8, 7]);
    let once = 0;
    await expect(withRetry(() => { once++; return Promise.reject(conflict()); }, retryPolicy({ ...RETRY_PRESETS.dbSerialization, maxAttempts: 1 }), { sleep })).rejects.toThrow();
    expect(once).toBe(1);
  });

  it("eight racers on one row, one committing per round, all finish within the preset; three tries were not enough", async () => {
    const { sleep } = recorder();
    const racers = (): (() => Promise<number>)[] =>
      Array.from({ length: 8 }, (_, k) => {
        let tries = 0;
        return async () => {
          await Promise.resolve();
          if (++tries <= k) throw conflict();
          return k;
        };
      });
    expect(await Promise.all(racers().map((r) => withRetry(r, db, { sleep })))).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
    const three = retryPolicy({ ...RETRY_PRESETS.dbSerialization, maxAttempts: 3 });
    const old = await Promise.allSettled(racers().map((r) => withRetry(r, three, { sleep })));
    expect(old.map((r) => r.status)).toEqual(["fulfilled", "fulfilled", "fulfilled", "rejected", "rejected", "rejected", "rejected", "rejected"]);
  });

  it("a rate limit waits for its Retry-After, reports each retry, and uses the injected clock and classifier", async () => {
    const { waits, sleep } = recorder();
    const infos: { attempt: number; delayMs: number; classification: Classification }[] = [];
    let calls = 0;
    const out = await withRetry(async () => {
      await Promise.resolve();
      if (++calls === 1) throw Object.assign(new Error("slow down"), { status: 429, headers: { "retry-after": "3" } });
      return "done";
    }, db, { sleep, now: () => NOW, onRetry: (i) => void infos.push(i) });
    expect([out, waits]).toEqual(["done", [3_000]]);
    expect(infos[0]).toMatchObject({ attempt: 1, delayMs: 3_000, classification: { kind: "rate_limited", reason: "http_429" } });
    const always = (): Classification => ({ kind: "retryable", reason: "custom" });
    let n = 0;
    await expect(withRetry(() => { n++; return Promise.reject(new TypeError("x")); }, retryPolicy({ maxAttempts: 2, baseMs: 1, capMs: 1 }), { sleep, classify: always })).rejects.toThrow("x");
    expect(n).toBe(2);
  });

  it("the real sleep is used when none is injected", async () => {
    let calls = 0;
    const fast = retryPolicy({ maxAttempts: 2, baseMs: 1, capMs: 1, jitter: "none" });
    expect(await withRetry(() => (++calls === 1 ? Promise.reject(conflict()) : Promise.resolve(calls)), fast)).toBe(2);
  });
});
