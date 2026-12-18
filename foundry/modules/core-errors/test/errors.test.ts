import { describe, expect, it } from "vitest";
import { AppError, defineAppErrors, errorResponse, isAppError, mapPgError, toAppError, type ErrorCode, type ErrorReport } from "../src/index";
import { DEFAULT_USER_MESSAGE, ERROR_STATUS, codeOf, fromZodError } from "../src/errors";
import { newReference } from "../src/http";

// A secret-shaped marker built at test time: if it ever reaches a body, the test fails.
const MARK = ["internal", "detail", String(7 * 6), "path", "/srv/app"].join("-");

const EXPECTED: Record<ErrorCode, number> = {
  validation: 400, unauthenticated: 401, forbidden: 403, not_found: 404, conflict: 409, precondition_failed: 412,
  payload_too_large: 413, unprocessable: 422, rate_limited: 429, internal: 500, misconfigured: 500, upstream_failed: 502,
  unavailable: 503,
};
const CODES = Object.keys(EXPECTED) as ErrorCode[];

describe("error taxonomy", () => {
  it.each(CODES)("code %s maps to its HTTP status", (code) => {
    expect(new AppError(code, "x").status).toBe(EXPECTED[code]);
    expect(ERROR_STATUS[code]).toBe(EXPECTED[code]);
    expect(errorResponse(new AppError(code, "x"), { reference: "abcd0123" }).status).toBe(EXPECTED[code]);
  });

  it("closed set: exactly the thirteen codes, each with a default sentence", () => {
    expect(CODES).toHaveLength(13);
    expect(Object.keys(ERROR_STATUS).sort()).toEqual([...CODES].sort());
    expect(Object.keys(DEFAULT_USER_MESSAGE).sort()).toEqual([...CODES].sort());
  });

  it("an explicit status in range wins; a nonsense status falls back to the code's", () => {
    expect(new AppError("conflict", "x", { status: 410 }).status).toBe(410);
    for (const bad of [200, 99, 600, 4.5, Number.NaN]) expect(new AppError("conflict", "x", { status: bad }).status).toBe(409);
  });

  it("keeps the cause, the reason and the details on the error", () => {
    const cause = new Error("root");
    const e = new AppError("validation", "x", { cause, reason: "r", details: { field: "email" } });
    expect(e.cause).toBe(cause);
    expect([e.reason, e.details, e.name, isAppError(e), isAppError(cause)]).toEqual(["r", { field: "email" }, "AppError", true, false]);
  });
});

describe("safe HTTP mapping", () => {
  it("[INV-core-errors-1] AppError.message never appears in a response body, for every code", () => {
    for (const code of CODES) {
      const out = errorResponse(new AppError(code, `failed for ${MARK}`), { requestId: "req-12345678" });
      expect(JSON.stringify(out.body)).not.toContain(MARK);
      expect(out.body.error.message).toBe(DEFAULT_USER_MESSAGE[code]);
      expect(out.body.error.reference).toMatch(/^[0-9a-f]{8}$/);
    }
  });

  it("[INV-core-errors-2] a 5xx or unknown throwable answers a generic sentence and a reference; the message reaches only the log", () => {
    const reports: ErrorReport[] = [];
    const report = (r: ErrorReport): void => void reports.push(r);
    const thrown: unknown[] = [new Error(MARK), new TypeError(`cannot read ${MARK}`), MARK, { message: MARK }, null,
      new AppError("internal", MARK, { details: { path: MARK } }), new AppError("unavailable", MARK, { details: { host: MARK } })];
    for (const err of thrown) {
      const out = errorResponse(err, { report });
      expect(JSON.stringify(out.body)).not.toContain(MARK);
      expect(out.status).toBeGreaterThanOrEqual(500);
      expect(out.body.error.details).toBeUndefined();
      expect(["Something went wrong on our side.", DEFAULT_USER_MESSAGE.unavailable]).toContain(out.body.error.message);
      expect(reports.at(-1)?.reference).toBe(out.reference);
      expect(reports.at(-1)?.error).toBe(err);
    }
    expect(reports).toHaveLength(thrown.length);
  });

  it("a deliberate userMessage is shown (also on a 5xx) and 4xx details are kept", () => {
    const out = errorResponse(new AppError("unavailable", "store file damaged", { userMessage: "Billing is paused. Try later." }));
    expect(out.body.error.message).toBe("Billing is paused. Try later.");
    const v = errorResponse(new AppError("validation", "bad", { details: { field: "email" } }));
    expect(v.body.error.details).toEqual({ field: "email" });
  });

  it("echoes the request id, sets Retry-After, no-store and JSON content type", () => {
    const out = errorResponse(new AppError("rate_limited", "x", { retryAfterSeconds: 2.2 }), { requestId: "abc-12345", reference: "0badf00d" });
    expect(out.headers).toMatchObject({ "x-request-id": "abc-12345", "retry-after": "3", "cache-control": "no-store" });
    expect(out.headers["content-type"]).toMatch(/^application\/json/);
    expect(out.body.error).toMatchObject({ requestId: "abc-12345", reference: "0badf00d", code: "rate_limited" });
    expect(errorResponse(new AppError("rate_limited", "x", { retryAfterSeconds: -1 })).headers["retry-after"]).toBeUndefined();
  });

  it("Retry-After is whole delta-seconds of at least one, at most a year, never exponent notation", () => {
    const header = (s: number): string | undefined => errorResponse(new AppError("rate_limited", "x", { retryAfterSeconds: s })).headers["retry-after"];
    expect([0, 0.2, 7.6, 60, 1e21, Number.MAX_VALUE, Infinity, Number.NaN].map(header)).toEqual(["1", "1", "8", "60", "31536000", "31536000", undefined, undefined]);
  });

  it("a log sink that throws does not break the answer", () => {
    const out = errorResponse(new Error("x"), { report: () => { throw new Error("sink down"); } });
    expect(out.status).toBe(500);
  });

  it("references are 8 hex characters and differ between calls", () => {
    const refs = new Set(Array.from({ length: 50 }, () => newReference()));
    expect(refs.size).toBeGreaterThan(45);
    for (const r of refs) expect(r).toMatch(/^[0-9a-f]{8}$/);
  });
});

describe("conversions", () => {
  it("toAppError keeps an AppError and wraps anything else as internal with the cause", () => {
    const e = new AppError("conflict", "x");
    expect(toAppError(e)).toBe(e);
    const raw = new RangeError("boom");
    const w = toAppError(raw);
    expect([w.code, w.status, w.cause]).toEqual(["internal", 500, raw]);
    expect(toAppError(42).message).toBe("non-error value thrown");
  });

  it("defineAppErrors adds app reasons on top of the closed codes", () => {
    const errors = defineAppErrors({
      entitlement_required: { code: "forbidden", userMessage: "This needs a paid plan." },
      gone: { code: "not_found", status: 410 },
    });
    const e = errors.entitlement_required("plan check failed for account 9");
    expect([e.code, e.status, e.reason, e.userMessage]).toEqual(["forbidden", 403, "entitlement_required", "This needs a paid plan."]);
    expect(errors.gone("x").status).toBe(410);
    expect(errorResponse(e).body.error.reason).toBe("entitlement_required");
    expect(JSON.stringify(errorResponse(e).body)).not.toContain("account 9");
  });

  it("mapPgError maps the four SQLSTATEs it knows and nothing else", () => {
    const pg = (code: string): unknown => Object.assign(new Error(`duplicate key value ${MARK}`), { code });
    expect(mapPgError(pg("23505"))?.code).toBe("conflict");
    expect(mapPgError(pg("23503"))?.code).toBe("conflict");
    expect(mapPgError(pg("22P02"))?.code).toBe("validation");
    expect(mapPgError(pg("23514"))?.status).toBe(422);
    expect([mapPgError(pg("40001")), mapPgError(new Error("x")), mapPgError(null)]).toEqual([null, null, null]);
    expect(JSON.stringify(errorResponse(mapPgError(pg("23505"))).body)).not.toContain(MARK);
  });

  it("a Zod-shaped error becomes validation with paths and codes, never issue messages", () => {
    const zod = { name: "ZodError", issues: [{ path: ["user", "email"], code: "invalid_string", message: MARK }, { path: [0], code: 7 }, "junk"] };
    const e = fromZodError(zod);
    expect(e?.details).toEqual({ fields: [{ path: "user.email", code: "invalid_string" }, { path: "0", code: "invalid" }, { path: "", code: "invalid" }] });
    const out = errorResponse(zod);
    expect([out.status, out.body.error.code]).toEqual([400, "validation"]);
    expect(JSON.stringify(out.body)).not.toContain(MARK);
    expect([fromZodError({ name: "ZodError" }), fromZodError(new Error("x"))]).toEqual([null, null]);
    const many = { name: "ZodError", issues: Array.from({ length: 60 }, (_, i) => ({ path: [`key${i}`], code: "custom" })) };
    const fields = (fromZodError(many)?.details as { fields: { path: string }[] }).fields;
    expect([fields.length, fields[0]?.path, fields[49]?.path]).toEqual([50, "key0", "key49"]); // client-chosen keys stay bounded in a 4xx body
  });

  it("codeOf reads only string codes", () => {
    expect([codeOf({ code: "23505" }), codeOf({ code: 5 }), codeOf("x"), codeOf(null)]).toEqual(["23505", undefined, undefined, undefined]);
  });
});
