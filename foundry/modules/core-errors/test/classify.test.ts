import { describe, expect, it } from "vitest";
import { AppError, DEFAULT_RULES, MissingHandlerError, classifier, classify, errorSummary, parseRetryAfter } from "../src/index";
import type { ClassifyRule, FailureKind } from "../src/index";

const NOW = Date.parse("2026-01-15T10:00:00Z");
const withCode = (code: string, message = "x"): Error => Object.assign(new Error(message), { code });
const httpErr = (status: number, headers?: Record<string, string>): unknown => ({ status, headers });

describe("classify: table of every class", () => {
  const cases: [string, unknown, FailureKind, string][] = [
    ["AppError rate_limited", new AppError("rate_limited", "x"), "rate_limited", "app_rate_limited"],
    ["AppError unavailable", new AppError("unavailable", "x"), "retryable", "app_unavailable"],
    ["AppError upstream_failed", new AppError("upstream_failed", "x"), "retryable", "app_upstream_failed"],
    ["AppError unauthenticated", new AppError("unauthenticated", "x"), "human", "app_unauthenticated"],
    ["AppError misconfigured", new AppError("misconfigured", "x"), "human", "app_misconfigured"],
    ["AppError validation", new AppError("validation", "x"), "fatal", "app_validation"],
    ["AppError conflict", new AppError("conflict", "x"), "fatal", "app_conflict"],
    ["missing handler", new MissingHandlerError("t"), "retryable", "missing_handler"],
    ["HTTP 429", httpErr(429), "rate_limited", "http_429"],
    ["HTTP 529 overloaded", httpErr(529), "rate_limited", "http_529"],
    ["HTTP 401", httpErr(401), "human", "http_401"],
    ["HTTP 403", { statusCode: 403 }, "human", "http_403"],
    ["HTTP 407", httpErr(407), "human", "http_407"],
    ["HTTP 408", httpErr(408), "retryable", "http_408"],
    ["HTTP 425", httpErr(425), "retryable", "http_425"],
    ["HTTP 500", httpErr(500), "retryable", "http_500"],
    ["HTTP 502 on response", { response: { status: 502 } }, "retryable", "http_502"],
    ["HTTP 503", httpErr(503), "retryable", "http_503"],
    ["HTTP 504", httpErr(504), "retryable", "http_504"],
    ["HTTP 501", httpErr(501), "fatal", "http_501"],
    ["HTTP 505", httpErr(505), "fatal", "http_505"],
    ["HTTP 400", httpErr(400), "fatal", "http_400"],
    ["HTTP 404", httpErr(404), "fatal", "http_404"],
    ["HTTP 422", httpErr(422), "fatal", "http_422"],
    ["serialization failure 40001", withCode("40001"), "retryable", "sqlstate_40001"],
    ["deadlock 40P01", withCode("40P01"), "retryable", "sqlstate_40P01"],
    ["lock not available 55P03", withCode("55P03"), "retryable", "sqlstate_55P03"],
    ["too many connections 53300", withCode("53300"), "retryable", "sqlstate_53300"],
    ["admin shutdown 57P01", withCode("57P01"), "retryable", "sqlstate_57P01"],
    ["connection failure 08006", withCode("08006"), "retryable", "sqlstate_08006"],
    ["unique violation 23505", withCode("23505"), "fatal", "sqlstate_23505"],
    ["check violation 23514", withCode("23514"), "fatal", "sqlstate_23514"],
    ["ORM write conflict P2034", withCode("P2034"), "retryable", "serialization_conflict"],
    ["ORM unique P2002", withCode("P2002"), "fatal", "sqlstate_P2002"],
    ["ECONNRESET", withCode("ECONNRESET"), "retryable", "ECONNRESET"],
    ["ECONNREFUSED", withCode("ECONNREFUSED"), "retryable", "ECONNREFUSED"],
    ["ETIMEDOUT", withCode("ETIMEDOUT"), "retryable", "ETIMEDOUT"],
    ["EAI_AGAIN", withCode("EAI_AGAIN"), "retryable", "EAI_AGAIN"],
    ["ENOTFOUND", withCode("ENOTFOUND"), "retryable", "ENOTFOUND"],
    ["EPIPE", withCode("EPIPE"), "retryable", "EPIPE"],
    ["fetch failed wrapping a socket error", new TypeError("fetch failed", { cause: withCode("UND_ERR_SOCKET") }), "retryable", "UND_ERR_SOCKET"],
    ["timeout signal", Object.assign(new Error("t"), { name: "TimeoutError" }), "retryable", "timeout"],
    ["caller aborted", Object.assign(new Error("a"), { name: "AbortError" }), "fatal", "aborted"],
    ["plain Error (a bug)", new Error("undefined is not a function"), "fatal", "unclassified"],
    ["TypeError (a bug)", new TypeError("x is not iterable"), "fatal", "unclassified"],
    ["a string", "boom", "fatal", "unclassified"],
    ["null", null, "fatal", "unclassified"],
  ];
  it.each(cases)("%s", (_label, err, kind, reason) => {
    expect(classify(err, NOW)).toMatchObject({ kind, reason });
  });

  it("rate limits carry Retry-After from headers (plain object or Headers) and from AppError", () => {
    expect(classify(httpErr(429, { "retry-after": "42" }), NOW)).toEqual({ kind: "rate_limited", reason: "http_429", retryAfterMs: 42_000 });
    const h = new Headers({ "Retry-After": "Thu, 15 Jan 2026 10:00:30 GMT" });
    expect(classify({ response: { status: 429, headers: h } }, NOW).retryAfterMs).toBe(30_000);
    expect(classify(httpErr(503, { "retry-after": "5" }), NOW).retryAfterMs).toBe(5_000);
    expect(classify(httpErr(502, { "retry-after": "5" }), NOW).retryAfterMs).toBeUndefined();
    expect(classify(new AppError("rate_limited", "x", { retryAfterSeconds: 1.5 }), NOW).retryAfterMs).toBe(1_500);
    expect(classify(httpErr(429, { "retry-after": "soon" }), NOW).retryAfterMs).toBeUndefined();
  });

  it("an app rule runs before the defaults, and the default for the unmatched is fatal", () => {
    const quota: ClassifyRule = (err) => (err instanceof Error && err.message === "quota used up" ? { kind: "human", reason: "quota" } : null);
    const mine = classifier([quota, ...DEFAULT_RULES]);
    expect(mine(new Error("quota used up"), NOW)).toEqual({ kind: "human", reason: "quota" });
    expect(mine(withCode("40001"), NOW).kind).toBe("retryable");
    expect(classifier([])(withCode("40001"), NOW)).toEqual({ kind: "fatal", reason: "unclassified" });
    expect(classify(withCode("40001")).kind).toBe("retryable");
  });

  it("cause chains are followed at most three levels", () => {
    const deep = (n: number): unknown => (n === 0 ? withCode("ECONNRESET") : new Error("wrap", { cause: deep(n - 1) }));
    expect(classify(deep(2), NOW).kind).toBe("retryable");
    expect(classify(deep(3), NOW).kind).toBe("fatal");
  });
});

describe("parseRetryAfter", () => {
  const rows: [string | null | undefined, number | null][] = [
    ["120", 120_000], ["0", 0], ["1.5", 1_500], [" 7 ", 7_000],
    ["Thu, 15 Jan 2026 10:01:00 GMT", 60_000], ["Thu, 15 Jan 2026 09:00:00 GMT", 0],
    ["-5", null], ["soon", null], ["", null], [null, null], [undefined, null], ["1e3", null], ["Thu, 99 Foo 2026 GMT", null],
    ["9".repeat(12), null], [`Thu, 1 ${"x".repeat(100)}`, null],
  ];
  it.each(rows)("%j -> %j ms", (value, ms) => {
    expect(parseRetryAfter(value, NOW)).toBe(ms);
  });
});

describe("errorSummary", () => {
  it("keeps the name and code and never the message", () => {
    const secret = ["comment", "about", "a", "guest"].join(" ");
    expect(errorSummary(withCode("23505", secret))).toBe("Error 23505");
    expect(errorSummary(new AppError("conflict", secret))).toBe("AppError conflict");
    expect(errorSummary(new TypeError(secret))).toBe("TypeError");
    expect([errorSummary("boom"), errorSummary(undefined)]).toEqual(["non-error value", "non-error value"]);
    expect(errorSummary(Object.assign(new Error("x"), { name: "N".repeat(500) })).length).toBe(80);
  });
});
