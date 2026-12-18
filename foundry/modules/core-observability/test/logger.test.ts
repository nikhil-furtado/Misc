import { afterEach, describe, expect, it } from "vitest";
import {
  assertNoLeak, captureLogs, clearSecrets, createLogger, createProblemRing, createRedactor, logLevelFromEnv, logRequest, LOG_LEVELS,
  rememberSecret, requestFields, setLogSink, teeSink, type LogRecord, type Redactor,
} from "../src/index";
import { barePath } from "../src/http";

const j = (...p: string[]): string => p.join("");
const SK = j("sk-", "live-", "9f3a2b7c8d1e4f5a6b7c8d9e");
const LEARNED = j("plain ", "words passphrase");
const NOW = () => Date.UTC(2026, 0, 2, 3, 4, 5);

function memory(level?: "debug" | "info" | "warn" | "error") {
  const records: LogRecord[] = [];
  const log = createLogger({ service: "svc", sink: (r) => void records.push(r), now: NOW, ...(level ? { level } : {}) });
  return { records, log };
}

afterEach(() => {
  setLogSink(null);
  clearSecrets();
});

describe("the structured logger", () => {
  it("[INV-core-observability-1] secrets in the message, fields, nested objects and Error causes never reach the sink", () => {
    rememberSecret(LEARNED);
    const { records, log } = memory("debug");
    const cause = new Error(`socket said Bearer ${SK}`);
    log.info(`calling with ${SK}`, { headers: { authorization: `Bearer ${SK}` }, nested: { deep: [{ note: `pw ${LEARNED}` }] }, err: new Error("wrapped", { cause }) });
    log.warn("map", { m: new Map([["apiKey", "abcdefgh"]]), s: new Set([SK]) });
    log.error(`failed: ${LEARNED}`, new Error("outer", { cause }), { requestBody: { password: "hunter2-pw" } });
    log.child({ scope: "jobs", token: SK }).debug("child");
    log.info("boxed", { v: new String(LEARNED), w: [new String(SK)] }); // never one character per key
    // A shapeless password under a run-together name in either case: a lower-cased SQL column, an env-style label.
    log.info("DBPASS=plainword9 retried", { row: { pwdhash: "plainword8" } });
    expect(records).toHaveLength(6);
    assertNoLeak(records, [SK, LEARNED, "abcdefgh", "hunter2-pw", "plainword9", "plainword8"]);
    expect(records.every((r) => (r.redactions ?? 0) > 0)).toBe(true);
  });

  it("emits one flat JSON-safe record with ts, level, service and msg, and counts redactions only when there were some", () => {
    const { records, log } = memory();
    log.info("provider call failed", { provider: "prov-a", attempt: 2 });
    expect(records[0]).toEqual({ ts: "2026-01-02T03:04:05.000Z", level: "info", service: "svc", msg: "provider call failed", fields: { provider: "prov-a", attempt: 2 } });
    expect(() => JSON.stringify(records[0])).not.toThrow();
  });

  it("[INV-core-observability-9] caller fields can never overwrite ts, level, service, msg or the request id: they live under fields", () => {
    const records: LogRecord[] = [];
    const log = createLogger({ service: "svc", sink: (r) => void records.push(r), now: NOW, context: () => ({ requestId: "req-00000001" }) });
    log.info("real", { level: "error", ts: "1999", service: "evil", msg: "forged", requestId: "forged-id" });
    const r = records[0] as LogRecord;
    expect([r.level, r.ts, r.service, r.msg, r.requestId]).toEqual(["info", "2026-01-02T03:04:05.000Z", "svc", "real", "req-00000001"]);
    expect(r.fields).toMatchObject({ level: "error", service: "evil", requestId: "forged-id" });
  });

  it("[INV-core-observability-10] an arbitrary upstream error is logged by name, code and reference, never by its message", () => {
    const { records, log } = memory();
    const upstream = Object.assign(new Error("row 17: customer someone@example.test, card ending 4242"), { code: "E_UPSTREAM", reference: "ab12cd34" });
    log.error("charge failed", upstream);
    expect(records[0]?.err).toEqual({ name: "Error", code: "E_UPSTREAM", reference: "ab12cd34" });
    expect(JSON.stringify(records)).not.toContain("someone@example.test");
    const full = createLogger({ service: "svc", sink: (r) => void records.push(r), redact: createRedactor({ errors: "full", stacks: false }) });
    full.error("charge failed", upstream);
    expect(JSON.stringify(records[1]?.err)).toContain("row 17"); // the opt-in full mode keeps (redacted) messages
  });

  it("error() takes (msg, err, fields), (msg, fields) and a thrown non-error", () => {
    const { records, log } = memory();
    log.error("a", new TypeError("x"), { attempt: 1 });
    log.error("b", { attempt: 2 });
    log.error("c", "a thrown string");
    log.error("d", undefined, { attempt: 4 });
    expect(records.map((r) => [r.err, r.fields])).toEqual([
      [{ name: "TypeError" }, { attempt: 1 }],
      [undefined, { attempt: 2 }],
      ["a thrown string", undefined],
      [null, { attempt: 4 }],
    ]);
  });

  it("child loggers join scopes with a dot and merge bound fields under each call's fields", () => {
    const { records, log } = memory();
    log.child({ scope: "jobs", job: "gates.run" }).child({ scope: "worker" }).warn("failed", { attempt: 1, job: "override" });
    expect(records[0]).toMatchObject({ scope: "jobs.worker", fields: { job: "override", attempt: 1 } });
  });

  it("levels filter below the logger's level, and LOG_LEVEL is read from an env record the caller passes", () => {
    const { records, log } = memory("warn");
    log.debug("no");
    log.info("no");
    log.warn("yes");
    log.error("yes");
    expect(records.map((r) => r.level)).toEqual(["warn", "error"]);
    expect(log.isLevelEnabled("info")).toBe(false);
    expect(LOG_LEVELS).toEqual(["debug", "info", "warn", "error"]);
    expect(logLevelFromEnv({ LOG_LEVEL: " DEBUG " })).toBe("debug");
    expect(logLevelFromEnv({ LOG_LEVEL: "verbose" })).toBe("info");
    expect(logLevelFromEnv({}, "warn")).toBe("warn");
  });

  it("request context fields are stamped from the provider; an id of the wrong shape is redacted, not written as is", () => {
    const records: LogRecord[] = [];
    let ctx: { requestId?: string; actorId?: string | null; tenantId?: string | null } | undefined = { requestId: "req-00000001", actorId: "user_42", tenantId: null };
    const log = createLogger({ service: "svc", sink: (r) => void records.push(r), context: () => ctx });
    log.info("in");
    ctx = { requestId: `id with Bearer ${SK}` };
    log.info("odd");
    ctx = undefined;
    log.info("out");
    expect(records[0]).toMatchObject({ requestId: "req-00000001", actorId: "user_42" });
    expect(records[0]).not.toHaveProperty("tenantId");
    assertNoLeak(records[1], [SK]);
    expect(records[2]).not.toHaveProperty("requestId");
  });

  it("[INV-core-observability-11] logging never throws into the caller: a throwing sink, clock or context provider is contained", () => {
    const boom = () => { throw new Error("no"); };
    expect(() => createLogger({ service: "s", sink: boom }).info("x")).not.toThrow();
    expect(() => createLogger({ service: "s", sink: () => undefined, now: boom }).info("x")).not.toThrow();
    const records: LogRecord[] = [];
    createLogger({ service: "s", sink: (r) => void records.push(r), context: boom }).info("still logged");
    expect(records[0]?.msg).toBe("still logged");
  });

  it("[INV-core-observability-11] logging never throws into the caller: revoked proxies, throwing traps and getters as err, fields or bindings", () => {
    const revoked = (): object => { const p = Proxy.revocable({}, {}); p.revoke(); return p.proxy; };
    const trapProto = new Proxy({}, { getPrototypeOf: () => { throw new Error("trap"); } });
    const trapKeys = new Proxy({}, { ownKeys: () => { throw new Error("trap"); } });
    const getter = Object.defineProperty({ fine: 1 }, "boom", { enumerable: true, get() { throw new Error("getter"); } });
    const { records, log } = memory("debug");
    const child = log.child({ scope: "c", a: 1 });
    const calls: [string, () => void][] = [
      ["error with a revoked proxy", () => log.error("e1", revoked())],
      ["error with a throwing getPrototypeOf trap", () => log.error("e2", trapProto)],
      ["info with revoked fields", () => log.info("i1", revoked() as Record<string, unknown>)],
      ["child info with revoked fields", () => child.info("c1", revoked() as Record<string, unknown>)],
      ["child info with a throwing getter", () => child.info("c2", getter)],
      ["child info with throwing ownKeys", () => child.info("c3", trapKeys)],
      ["child error with a throwing getter", () => child.error("c4", getter)],
      ["child of a revoked proxy", () => log.child(revoked() as { scope?: string }).info("c5")],
      ["child of a throwing getter", () => log.child(Object.defineProperty({}, "scope", { enumerable: true, get() { throw new Error("no"); } })).info("c6")],
      ["a symbol message", () => log.info(Symbol("s") as unknown as string)],
      ["child of bindings with one throwing getter", () => log.child(Object.defineProperty({ scope: "c7", tenantRef: "t-1" }, "boom", { enumerable: true, get() { throw new Error("no"); } })).info("c7")],
    ];
    for (const [name, call] of calls) expect(call, name).not.toThrow();
    const by = (msg: string): LogRecord | undefined => records.find((r) => r.msg === msg);
    expect(by("e1")?.err).toBe("[unreadable]");
    expect(by("e2")?.err).toBe("[unreadable]");
    expect(by("i1")?.fields).toBe("[unreadable]");
    expect(by("c1")).toMatchObject({ scope: "c", fields: "[unreadable]" });
    expect(by("c2")?.fields).toEqual({ a: 1, fine: 1, boom: "[unreadable]" });
    expect(by("c3")?.fields).toBe("[unreadable]");
    expect(by("c4")).toMatchObject({ scope: "c", fields: { a: 1, fine: 1, boom: "[unreadable]" } });
    expect(by("c5")).not.toHaveProperty("scope");
    expect(by("c6")).not.toHaveProperty("scope");
    // Each bound entry is read on its own: a throwing getter costs only its entry, the scope and the rest survive.
    expect(by("c7")).toMatchObject({ scope: "c7", fields: { tenantRef: "t-1", boom: "[unreadable]" } });
    expect(records).toHaveLength(calls.length);
  });

  it("a child logger keeps an Error, an array or a '__proto__' binding passed beside its bound fields", () => {
    const { records, log } = memory("debug");
    const child = log.child({ scope: "jobs", attempt: 2 });
    child.warn("failed", Object.assign(new Error("boom"), { code: "E_RETRY" }) as unknown as Record<string, unknown>);
    child.info("list", [1, 2] as unknown as Record<string, unknown>);
    log.child(JSON.parse('{"__proto__": {"region": "r1"}, "attempt": 3}') as Record<string, unknown>).info("proto");
    expect(records[0]).toMatchObject({ scope: "jobs", fields: { attempt: 2, err: { name: "Error", code: "E_RETRY" } } });
    expect(records[1]).toMatchObject({ fields: { attempt: 2, value: [1, 2] } });
    expect(JSON.stringify(records[2]?.fields)).toBe('{"__proto__":{"region":"r1"},"attempt":3}');
  });

  it("an unknown level from a cast falls back to info, and a walk that cannot read the payload writes only the failure", () => {
    const records: LogRecord[] = [];
    const log = createLogger({ service: "s", sink: (r) => void records.push(r), level: "silent" as unknown as "info" });
    log.debug("hidden");
    log.info("shown");
    expect(records.map((r) => r.msg)).toEqual(["shown"]);
    expect(log.isLevelEnabled("trace" as unknown as "info")).toBe(false);
    const throwing = createRedactor({ detectors: [{ name: "app", pattern: /a/g, accept: () => { throw new Error("app bug"); } }] });
    const out: LogRecord[] = [];
    createLogger({ service: "s", sink: (r) => void out.push(r), redact: throwing, now: NOW }).info("a line");
    expect(out).toEqual([{ ts: "2026-01-02T03:04:05.000Z", level: "info", service: "s", msg: "[unloggable]", redactions: 1, redactionFailed: true }]);
  });

  it("a JSON line escapes DEL, C1 controls and U+2028/U+2029, and still parses to the same record", () => {
    const cap = captureLogs();
    createLogger({ service: "s" }).info("a\u007fb\u009bc\u2028d\u2029e\u001bf");
    cap.restore();
    const line = cap.lines()[0] ?? "";
    const raw = [...line].filter((c) => { const n = c.charCodeAt(0); return n === 0x1b || (n >= 0x7f && n <= 0x9f) || n === 0x2028 || n === 0x2029; });
    expect(raw).toEqual([]);
    expect(line).toContain("\\u009b");
    expect((JSON.parse(line) as LogRecord).msg).toBe("a\u007fb\u009bc\u2028d\u2029e\u001bf");
  });

  it("[INV-core-observability-12] a redactor that throws never lets the raw value through: the line says only that it was unloggable", () => {
    const records: LogRecord[] = [];
    const broken: Redactor = { ...createRedactor(), counted: () => { throw new Error("redactor bug"); } };
    createLogger({ service: "s", sink: (r) => void records.push(r), redact: broken, now: NOW }).error(`raw ${SK}`, { password: "pw-12345" });
    expect(records).toEqual([{ ts: "2026-01-02T03:04:05.000Z", level: "error", service: "s", msg: "[unloggable]", redactions: 1, redactionFailed: true }]);
  });

  it("captureLogs and setLogSink route every logger's records, and restore puts each logger's own sink back", () => {
    const own: LogRecord[] = [];
    const log = createLogger({ service: "svc", sink: (r) => void own.push(r) });
    const cap = captureLogs();
    log.info(`k ${SK}`);
    cap.restore();
    log.info("after");
    expect(cap.records).toHaveLength(1);
    expect(cap.lines()[0]).toMatch(/^\{"ts":"[^"]+","level":"info","service":"svc","msg":"k \[redacted:\d+chars\]"/);
    expect(own.map((r) => r.msg)).toEqual(["after"]);
    const seen: string[] = [];
    setLogSink((r) => void seen.push(r.msg));
    log.warn("w");
    expect(seen).toEqual(["w"]);
  });
});

describe("problem ring and tee", () => {
  it("keeps warn and error lines, counts repeats, stays bounded, and its report is redacted with personal details removed", () => {
    const ring = createProblemRing({ max: 2 });
    const seen: LogRecord[] = [];
    const log = createLogger({ service: "svc", sink: teeSink(() => { throw new Error("first sink broke"); }, ring.sink, (r) => void seen.push(r)), now: NOW });
    log.info("ignored");
    log.error("db down for someone@example.test", Object.assign(new Error("x"), { code: "ECONNREFUSED" }));
    log.error("db down for someone@example.test", Object.assign(new Error("x"), { code: "ECONNREFUSED" }));
    log.warn("slow");
    log.warn("slower");
    expect(seen).toHaveLength(5);
    expect(ring.list().map((p) => [p.msg, p.count])).toEqual([["slower", 1], ["slow", 1]]);
    ring.clear();
    log.error("db down for someone@example.test", Object.assign(new Error("x"), { code: "ECONNREFUSED" }));
    log.error("db down for someone@example.test", Object.assign(new Error("x"), { code: "ECONNREFUSED" }));
    expect(ring.list("2026-01-01T00:00:00.000Z")[0]).toMatchObject({ count: 2, err: "Error ECONNREFUSED" });
    expect(ring.list("2027-01-01T00:00:00.000Z")).toEqual([]);
    expect(ring.report()).toBe("2026-01-02T03:04:05.000Z error x2 db down for [email] (Error ECONNREFUSED)");
  });
});

describe("request lines", () => {
  it("[INV-core-observability-13] a request line carries method, route, status and duration, never a query string or fragment", () => {
    const token = j("abcdef", "123456");
    expect(requestFields({ method: "GET", path: `/reset?token=${token}#frag`, status: 200, durationMs: 12.4 })).toEqual({ method: "GET", route: "/reset", status: 200, ms: 12 });
    expect(requestFields({ method: "POST", route: "/orders/:id", path: "/orders/9?x=1", status: 201, durationMs: -3 })).toEqual({ method: "POST", route: "/orders/:id", status: 201, ms: 0 });
    expect(barePath(`https://h.test:8443/a/b?code=${token}`)).toBe("/a/b");
    expect(barePath("https://h.test")).toBe("/");
    expect(requestFields({ method: "get\n", status: 200, durationMs: 1 })).toMatchObject({ method: "OTHER", route: "[unknown]" });
    const { records, log } = memory();
    logRequest(log, { method: "GET", path: `/a?token=${token}`, status: 503, durationMs: 1 });
    logRequest(log, { method: "GET", route: "/a", status: 404, durationMs: 1 });
    logRequest(log, { method: "GET", route: "/a", status: 200, durationMs: 1 });
    expect(records.map((r) => r.level)).toEqual(["error", "warn", "info"]);
    expect(JSON.stringify(records)).not.toContain(token);
  });
});
