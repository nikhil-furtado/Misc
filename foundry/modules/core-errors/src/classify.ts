// Failure classification: rules map a thrown value to retryable, rate_limited (with Retry-After), fatal (never retried)
// or human (sign-in, configuration). Unmatched is fatal. Extend: `classifier([mine, ...DEFAULT_RULES])`.
import { AppError, codeOf, type ErrorCode } from "./errors";
export type FailureKind = "retryable" | "rate_limited" | "fatal" | "human";
export interface Classification {
  readonly kind: FailureKind;
  /** Short machine reason ("http_503", "sqlstate_40001", "ECONNRESET"), never exception text. */
  readonly reason: string;
  readonly retryAfterMs?: number;
}
export type ClassifyRule = (err: unknown, nowMs: number) => Classification | null;

/** A queue or outbox entry whose topic has no handler; it counts as a failed attempt. */
export class MissingHandlerError extends Error {
  constructor(readonly topic: string) {
    super(`no handler registered for topic "${topic}"`);
    this.name = "MissingHandlerError";
  }
}

/** Retry-After in milliseconds: delta-seconds or an HTTP date (relative to `nowMs`). Null when unusable. */
export function parseRetryAfter(value: string | null | undefined, nowMs: number): number | null {
  const v = typeof value === "string" ? value.trim() : "";
  if (/^\d{1,9}(\.\d{1,3})?$/.test(v)) return Math.ceil(Number(v) * 1000);
  if (v.length > 64 || !/^[A-Za-z]{3}, \d/.test(v)) return null;
  const at = Date.parse(v);
  return Number.isFinite(at) ? Math.max(0, at - nowMs) : null;
}

const c = (kind: FailureKind, reason: string, retryAfterMs?: number | null): Classification =>
  retryAfterMs === undefined || retryAfterMs === null ? { kind, reason } : { kind, reason, retryAfterMs };
const APP_KIND: Readonly<Partial<Record<ErrorCode, FailureKind>>> = {
  rate_limited: "rate_limited", unavailable: "retryable", upstream_failed: "retryable", unauthenticated: "human", misconfigured: "human",
};
const appErrorRule: ClassifyRule = (err) => {
  if (err instanceof MissingHandlerError) return c("retryable", "missing_handler");
  if (!(err instanceof AppError)) return null;
  const s = err.retryAfterSeconds;
  return c(APP_KIND[err.code] ?? "fatal", `app_${err.code}`, s === undefined || !(s >= 0) ? null : Math.ceil(s * 1000));
};

function retryAfterOf(headers: unknown, nowMs: number): number | null {
  if (typeof headers !== "object" || headers === null) return null;
  const get = (headers as { get?: unknown }).get;
  const v: unknown = typeof get === "function" ? get.call(headers, "retry-after") : (headers as Record<string, unknown>)["retry-after"];
  return parseRetryAfter(typeof v === "string" ? v : null, nowMs);
}

const httpStatusRule: ClassifyRule = (err, nowMs) => {
  if (typeof err !== "object" || err === null) return null;
  const e = err as { status?: unknown; statusCode?: unknown; headers?: unknown; response?: { status?: unknown; headers?: unknown } };
  const s = e.status ?? e.statusCode ?? e.response?.status;
  if (typeof s !== "number" || !Number.isInteger(s) || s < 400 || s > 599) return null;
  const hint = (): number | null => retryAfterOf(e.headers, nowMs) ?? retryAfterOf(e.response?.headers, nowMs);
  if (s === 429 || s === 529) return c("rate_limited", `http_${s}`, hint());
  if (s === 401 || s === 403 || s === 407) return c("human", `http_${s}`);
  if (s === 408 || s === 425 || (s >= 500 && s !== 501 && s !== 505)) return c("retryable", `http_${s}`, s === 503 ? hint() : null);
  return c("fatal", `http_${s}`);
};

/** Serialization failure, deadlock, lock timeout, too many connections, shutdown, connection exceptions. */
const RETRYABLE_SQLSTATE = /^(40001|40P01|55P03|53300|57P0[123]|08[0-9A-Z]{3})$/;
const NETWORK_CODES = new Set(
  ("ECONNRESET ECONNREFUSED ECONNABORTED ETIMEDOUT EAI_AGAIN ENOTFOUND EHOSTUNREACH ENETUNREACH EPIPE " +
    "UND_ERR_CONNECT_TIMEOUT UND_ERR_HEADERS_TIMEOUT UND_ERR_BODY_TIMEOUT UND_ERR_SOCKET").split(" "),
);

/** Error codes on the value or up to two `cause` levels down (fetch wraps the socket error). */
const codeRule: ClassifyRule = (err) => {
  for (let e: unknown = err, depth = 0; typeof e === "object" && e !== null && depth < 3; depth++) {
    const code = codeOf(e);
    if (code !== undefined && NETWORK_CODES.has(code)) return c("retryable", code);
    if (code === "P2034") return c("retryable", "serialization_conflict");
    if (code !== undefined && /^[0-9A-Z]{5}$/.test(code)) return c(RETRYABLE_SQLSTATE.test(code) ? "retryable" : "fatal", `sqlstate_${code}`);
    const name = (e as { name?: unknown }).name;
    if (name === "TimeoutError") return c("retryable", "timeout");
    if (name === "AbortError") return c("fatal", "aborted");
    e = (e as { cause?: unknown }).cause;
  }
  return null;
};
export const DEFAULT_RULES: readonly ClassifyRule[] = [appErrorRule, httpStatusRule, codeRule];

/** First matching rule wins; anything unmatched is fatal (a retry would burn quota and hide the bug). */
export function classifier(rules: readonly ClassifyRule[] = DEFAULT_RULES): (err: unknown, nowMs?: number) => Classification {
  return (err, nowMs = Date.now()) => {
    for (const rule of rules) {
      const hit = rule(err, nowMs);
      if (hit) return hit;
    }
    return c("fatal", "unclassified");
  };
}

export const classify = classifier();

/** Log- and column-safe: the error's name and code, never its message (which can echo user data). */
export function errorSummary(err: unknown): string {
  try {
    if (!(err instanceof Error)) return "non-error value";
    const code = err instanceof AppError ? err.code : codeOf(err);
    return code === undefined ? String(err.name).slice(0, 80) : `${String(err.name).slice(0, 80)} ${code.slice(0, 40)}`;
  } catch { return "unreadable error"; } // a getter that throws, or a revoked proxy
}
