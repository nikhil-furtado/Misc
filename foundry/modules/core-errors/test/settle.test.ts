import { describe, expect, it } from "vitest";
import { AppError, RETRY_PRESETS, retryPolicy, settleAttempt } from "../src/index";
import type { Settlement } from "../src/index";

const NOW = 1_700_000_000_000;
const policy = retryPolicy({ maxAttempts: 4, baseMs: 2_000, factor: 2, capMs: 60_000, jitter: "none" });
type Row = { topic: string; payload: { n: number }; attemptsMade: number };

/** A tiny in-memory outbox driven only by settleAttempt, the way a worker pass would use it. */
async function drain(rows: Row[], handlers: Record<string, ((p: { n: number }) => Promise<void>) | undefined>, passes: number) {
  const states: Settlement[][] = rows.map(() => []);
  for (let pass = 0; pass < passes; pass++) {
    for (const [i, row] of rows.entries()) {
      const last = states[i]!.at(-1);
      if (last && last.status !== "retry") continue;
      const s = await settleAttempt(handlers, row, policy, { now: () => NOW });
      states[i]!.push(s);
      row.attemptsMade = s.attempts;
    }
  }
  return states;
}

describe("settleAttempt (queue and outbox rows)", () => {
  it("delivers through the topic's handler", async () => {
    const seen: number[] = [];
    const s = await settleAttempt({ ping: (p: { n: number }) => { seen.push(p.n); return Promise.resolve(); } }, { topic: "ping", payload: { n: 7 }, attemptsMade: 0 }, policy);
    expect([s, seen]).toEqual([{ status: "done", attempts: 1 }, [7]]);
  });

  it("[INV-core-errors-6] a topic with no handler is a failed attempt that backs off and dies after maxAttempts, never an eternal pending row", async () => {
    const rows: Row[] = [{ topic: "orphan", payload: { n: 1 }, attemptsMade: 0 }];
    const [trail] = await drain(rows, {}, 10);
    expect(trail!.map((s) => s.status)).toEqual(["retry", "retry", "retry", "dead"]);
    expect(trail!.map((s) => s.attempts)).toEqual([1, 2, 3, 4]);
    expect(trail!.slice(0, 3).map((s) => (s.status === "retry" ? s.delayMs : -1))).toEqual([2_000, 4_000, 8_000]);
    expect(trail!.at(-1)).toEqual({ status: "dead", attempts: 4, reason: "exhausted", error: "MissingHandlerError" });
  });

  it("a handler that ships later still delivers the backlog", async () => {
    const handlers: Record<string, ((p: { n: number }) => Promise<void>) | undefined> = {};
    const first = await settleAttempt(handlers, { topic: "late", payload: { n: 1 }, attemptsMade: 0 }, policy, { now: () => NOW });
    expect(first).toMatchObject({ status: "retry", attempts: 1, retryAt: NOW + 2_000 });
    handlers["late"] = () => Promise.resolve();
    expect(await settleAttempt(handlers, { topic: "late", payload: { n: 1 }, attemptsMade: 1 }, policy)).toEqual({ status: "done", attempts: 2 });
  });

  it("an inherited property name is not a handler", async () => {
    const s = await settleAttempt({}, { topic: "toString", payload: { n: 1 }, attemptsMade: 0 }, policy);
    expect(s).toMatchObject({ status: "retry", error: "MissingHandlerError" });
  });

  it("[INV-core-errors-5] a fatal failure is dead at once, a human one is parked for a person; neither is retried", async () => {
    const fatal = await settleAttempt({ t: () => Promise.reject(new AppError("validation", "bad payload for a named person")) }, { topic: "t", payload: { n: 1 }, attemptsMade: 0 }, policy);
    expect(fatal).toEqual({ status: "dead", attempts: 1, reason: "fatal", error: "AppError validation" });
    const human = await settleAttempt({ t: () => Promise.reject(Object.assign(new Error("denied"), { status: 401 })) }, { topic: "t", payload: { n: 1 }, attemptsMade: 2 }, policy);
    expect(human).toEqual({ status: "dead", attempts: 3, reason: "human", error: "Error" });
  });

  it("a rate limit waits for Retry-After; one past the policy's limit gives up", async () => {
    const limited = (seconds: string) => () => Promise.reject(Object.assign(new Error("slow"), { status: 429, headers: { "retry-after": seconds } }));
    const wait = await settleAttempt({ t: limited("30") }, { topic: "t", payload: { n: 1 }, attemptsMade: 0 }, policy, { now: () => NOW });
    expect(wait).toMatchObject({ status: "retry", delayMs: 30_000, retryAt: NOW + 30_000 });
    const tooLong = await settleAttempt({ t: limited("86400") }, { topic: "t", payload: { n: 1 }, attemptsMade: 0 }, policy);
    expect(tooLong).toMatchObject({ status: "dead", reason: "retry_after_too_long" });
  });

  it("a classifier that throws settles the row dead with reason classifier_failed, never an unsettled rejection", async () => {
    const row = { topic: "t", payload: { n: 1 }, attemptsMade: 1 };
    const reset = (): Promise<void> => Promise.reject(Object.assign(new Error("reset"), { code: "ECONNRESET" }));
    const s = await settleAttempt({ t: reset }, row, policy, { classify: () => { throw new Error("rule bug"); } });
    expect(s).toEqual({ status: "dead", attempts: 2, reason: "classifier_failed", error: "Error ECONNRESET" });
    // A hostile error whose getters throw, through the default rules: still a settlement.
    const hostile = Object.defineProperties(new Error("x"), { code: { get: () => { throw new Error("getter"); } }, status: { get: () => { throw new Error("getter"); } } });
    expect(await settleAttempt({ t: () => Promise.reject(hostile) }, row, policy)).toEqual({ status: "dead", attempts: 2, reason: "classifier_failed", error: "unreadable error" });
  });

  it("stored error text is a name and code, never the exception message", async () => {
    const secret = ["guest", "note", "text"].join(" ");
    const s = await settleAttempt(
      { t: () => Promise.reject(Object.assign(new Error(secret), { code: "ECONNRESET" })) },
      { topic: "t", payload: { n: 1 }, attemptsMade: 0 },
      retryPolicy(RETRY_PRESETS.webhookDelivery),
      { random: () => 1 },
    );
    expect(s).toMatchObject({ status: "retry", error: "Error ECONNRESET", delayMs: 2_000 });
    expect(JSON.stringify(s)).not.toContain(secret);
  });
});
