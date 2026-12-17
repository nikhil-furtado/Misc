// Backoff maths, retry policies with named presets, `withRetry` for in-process calls and `settleAttempt` for queue and
// outbox rows. Time, sleep and randomness are injectable; defaults are the real clock and the CSPRNG.
import { MissingHandlerError, classify as defaultClassify, errorSummary, type Classification } from "./classify";

export interface RetryPolicyOptions {
  readonly maxAttempts: number; // total tries, the first included; required, there is no global default
  readonly baseMs: number;
  readonly capMs: number;
  readonly factor?: number; // growth per failed attempt, default 2
  readonly jitter?: "none" | "full" | "half"; // full: 0..ceiling; half (default): ceiling/2..ceiling, never near zero
  readonly maxRetryAfterMs?: number; // a longer Retry-After gives up instead of waiting; default 15 minutes, finite
}
export type RetryStep =
  | { readonly kind: "retry"; readonly delayMs: number; readonly retryAt: number }
  | { readonly kind: "dead"; readonly reason: "exhausted" | "retry_after_too_long" };
export interface RetryPolicy extends RetryPolicyOptions {
  /** After the `failedAttempt`-th try failed (1 = the first): wait, or give up. */
  next(failedAttempt: number, nowMs: number, opts?: { random?: () => number; retryAfterMs?: number }): RetryStep;
}

const cryptoRandom = (): number => (globalThis.crypto.getRandomValues(new Uint32Array(1))[0] ?? 0) / 4294967296;

/** Delay after the `failedAttempt`-th failure; bad attempts (NaN, 0, negative) and draws outside [0,1] are clamped. */
export function backoffMs(
  failedAttempt: number,
  opts: Pick<RetryPolicyOptions, "baseMs" | "capMs" | "factor" | "jitter">,
  random: () => number = cryptoRandom,
): number {
  const n = Number.isFinite(failedAttempt) && failedAttempt >= 1 ? Math.floor(failedAttempt) : 1;
  const ceiling = Math.min(opts.capMs, opts.baseMs * (opts.factor ?? 2) ** Math.min(n - 1, 1000));
  const jitter = opts.jitter ?? "half";
  if (jitter === "none") return Math.round(ceiling);
  const r = random();
  const draw = Number.isFinite(r) ? Math.min(1, Math.max(0, r)) : 0.5;
  return Math.round(jitter === "full" ? draw * ceiling : ceiling / 2 + (draw * ceiling) / 2);
}

export function retryPolicy(opts: RetryPolicyOptions): RetryPolicy {
  const { maxAttempts, baseMs, capMs, factor = 2 } = opts;
  if (!Number.isInteger(maxAttempts) || maxAttempts < 1) throw new RangeError("maxAttempts must be an integer of at least 1");
  if (!(baseMs > 0 && capMs >= baseMs && Number.isFinite(capMs))) throw new RangeError("need 0 < baseMs <= capMs < Infinity");
  if (!(factor >= 1 && Number.isFinite(factor))) throw new RangeError("factor must be a finite number of at least 1");
  const maxRetryAfterMs = opts.maxRetryAfterMs ?? 15 * 60_000;
  if (!(maxRetryAfterMs >= 0 && Number.isFinite(maxRetryAfterMs))) throw new RangeError("maxRetryAfterMs must be a finite number of at least 0");
  return {
    ...opts,
    maxRetryAfterMs,
    next(failedAttempt, nowMs, o = {}) {
      if (!(failedAttempt < maxAttempts)) return { kind: "dead", reason: "exhausted" };
      if (o.retryAfterMs !== undefined && o.retryAfterMs > maxRetryAfterMs) return { kind: "dead", reason: "retry_after_too_long" };
      const hint = o.retryAfterMs !== undefined && o.retryAfterMs >= 0 ? o.retryAfterMs : undefined; // NaN or negative: no hint
      const delayMs = Math.max(backoffMs(failedAttempt, opts, o.random), hint ?? 0);
      return { kind: "retry", delayMs, retryAt: nowMs + delayMs };
    },
  };
}

/** Named presets; each states its own attempts. Spread one and override rather than trusting a default. */
export const RETRY_PRESETS = {
  dbSerialization: { maxAttempts: 8, baseMs: 40, factor: 2, capMs: 500, jitter: "half" }, // N racers need N rounds
  webhookDelivery: { maxAttempts: 10, baseMs: 2_000, factor: 2, capMs: 3_600_000, jitter: "full" }, // 2 s, 4 s, 8 s ...
  paymentDebit: { maxAttempts: 6, baseMs: 300_000, factor: 2, capMs: 14_400_000, jitter: "none" }, // under a day in all
  aiProvider: { maxAttempts: 3, baseMs: 60_000, factor: 2, capMs: 240_000, jitter: "half", maxRetryAfterMs: 3_600_000 },
} as const satisfies Record<string, RetryPolicyOptions>;

export interface RetryRuntime {
  readonly sleep?: (ms: number) => Promise<void>; readonly random?: () => number; readonly now?: () => number;
  readonly classify?: (err: unknown, nowMs?: number) => Classification;
  readonly onRetry?: (info: { attempt: number; delayMs: number; classification: Classification }) => void;
}
/** setTimeout turns a delay of 2^31 ms or more into ~1 ms, so long waits sleep in chunks. */
export async function sleepMs(ms: number): Promise<void> {
  for (let left = ms; left > 0; left -= 2_147_483_647) await new Promise<void>((resolve) => setTimeout(resolve, Math.min(left, 2_147_483_647)));
}

/** A classifier that throws makes the failure fatal ("classifier_failed"): the original error is never lost or left unsettled. */
const CLASSIFIER_FAILED: Classification = { kind: "fatal", reason: "classifier_failed" };
function classifyOf(rt: RetryRuntime, err: unknown, nowMs: number): Classification {
  try { return (rt.classify ?? defaultClassify)(err, nowMs); } catch { return CLASSIFIER_FAILED; }
}
function nextStep(policy: RetryPolicy, attempt: number, nowMs: number, rt: RetryRuntime, cls: Classification): RetryStep {
  const o = { ...(rt.random ? { random: rt.random } : {}), ...(cls.retryAfterMs === undefined ? {} : { retryAfterMs: cls.retryAfterMs }) };
  return policy.next(attempt, nowMs, o);
}

/** Retry `fn` while failures are retryable or rate_limited and the policy allows; others reach the caller unchanged. */
export async function withRetry<T>(fn: (attempt: number) => Promise<T>, policy: RetryPolicy, rt: RetryRuntime = {}): Promise<T> {
  const now = rt.now ?? Date.now;
  for (let attempt = 1; ; attempt++) {
    try {
      return await fn(attempt);
    } catch (err) {
      const cls = classifyOf(rt, err, now());
      if (cls.kind === "fatal" || cls.kind === "human") throw err;
      const step = nextStep(policy, attempt, now(), rt, cls);
      if (step.kind === "dead") throw err;
      rt.onRetry?.({ attempt, delayMs: step.delayMs, classification: cls });
      await (rt.sleep ?? sleepMs)(step.delayMs);
    }
  }
}

export type Settlement =
  | { readonly status: "done"; readonly attempts: number }
  | { readonly status: "retry"; readonly attempts: number; readonly retryAt: number; readonly delayMs: number; readonly error: string }
  | { readonly status: "dead"; readonly attempts: number; readonly reason: "fatal" | "human" | "classifier_failed" | "exhausted" | "retry_after_too_long"; readonly error: string };

/**
 * One attempt of a queue or outbox entry. A topic with no handler is a failed attempt (backs off, dies after
 * `maxAttempts`), never a row left pending forever. `error` is a name and code, never exception text.
 */
export async function settleAttempt<P>(
  handlers: Readonly<Record<string, ((payload: P) => Promise<void>) | undefined>>,
  entry: { readonly topic: string; readonly payload: P; readonly attemptsMade: number },
  policy: RetryPolicy,
  rt: RetryRuntime = {},
): Promise<Settlement> {
  const attempts = entry.attemptsMade + 1;
  const now = (rt.now ?? Date.now)();
  try {
    const handler = Object.hasOwn(handlers, entry.topic) ? handlers[entry.topic] : undefined;
    if (!handler) throw new MissingHandlerError(entry.topic);
    await handler(entry.payload);
    return { status: "done", attempts };
  } catch (err) {
    const error = errorSummary(err);
    const cls = classifyOf(rt, err, now);
    if (cls.kind === "fatal" || cls.kind === "human") return { status: "dead", attempts, reason: cls === CLASSIFIER_FAILED ? "classifier_failed" : cls.kind, error };
    const step = nextStep(policy, attempts, now, rt, cls);
    if (step.kind === "dead") return { status: "dead", attempts, reason: step.reason, error };
    return { status: "retry", attempts, retryAt: step.retryAt, delayMs: step.delayMs, error };
  }
}
