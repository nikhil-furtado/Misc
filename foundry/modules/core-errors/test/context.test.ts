import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { AppError, REQUEST_ID_HEADER, requestContextFromHeaders, type RequestContext } from "../src/index";
import { REQUEST_ID_PATTERN, USER_AGENT_MAX, acceptRequestId, clientIp } from "../src/context";
import { currentRequestContext, getRequestId, requireRequestContext, runWithRequestContext, setActor } from "../src/server";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const ctx = (requestId: string): RequestContext => ({ requestId, ip: null, userAgent: null, actorId: null, tenantId: null });
const tick = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 1));

describe("request id", () => {
  it("[INV-core-errors-3] an inbound x-request-id is kept only when it matches the strict pattern; anything else is replaced", () => {
    for (const ok of ["abcd1234", "req-2026.01_15-xyz", "A".repeat(64)]) expect(acceptRequestId(ok)).toBe(ok);
    const bad = ["short", "", "A".repeat(65), "has space 123", "line\nbreak-123", "inject\r\nset-cookie: x", "../../etc/passwd",
      "<script>alert(1)</script>", "abc:defgh123", "ünïcødé-123", null, undefined];
    for (const b of bad) {
      const id = acceptRequestId(b);
      expect(id).not.toBe(b);
      expect(id).toMatch(UUID);
      expect(REQUEST_ID_PATTERN.test(id)).toBe(true);
    }
    expect(acceptRequestId(null)).not.toBe(acceptRequestId(null));
  });

  it("reads the header from Web Headers and from a Node header record (array values joined)", () => {
    expect(requestContextFromHeaders(new Headers({ "X-Request-ID": "abcd-1234" })).requestId).toBe("abcd-1234");
    expect(requestContextFromHeaders({ [REQUEST_ID_HEADER]: "abcd-1234" }).requestId).toBe("abcd-1234");
    expect(requestContextFromHeaders({ [REQUEST_ID_HEADER]: ["abcd-1234", "zzzz-9999"] }).requestId).toMatch(UUID);
    expect(requestContextFromHeaders({}).requestId).toMatch(UUID);
  });
});

describe("client ip and user agent", () => {
  it("[INV-core-errors-4] the client IP comes from X-Forwarded-For only behind trusted hops, counted from the right; a spoofed left-most entry is never chosen", () => {
    const xff = "198.51.100.66, 203.0.113.7, 10.0.0.2";
    expect(clientIp(xff, "10.0.0.1", 0)).toBe("10.0.0.1");
    expect(clientIp(xff, "10.0.0.1", 1)).toBe("10.0.0.2");
    expect(clientIp(xff, "10.0.0.1", 2)).toBe("203.0.113.7");
    expect(clientIp("198.51.100.66, 203.0.113.7", "10.0.0.1", 1)).toBe("203.0.113.7");
    expect(clientIp("203.0.113.7", "10.0.0.1", 3)).toBeNull();
    expect(clientIp("198.51.100.66, not-an-ip", "10.0.0.1", 1)).toBeNull();
    expect(clientIp(null, "10.0.0.1", 1)).toBe("10.0.0.1");
    expect([clientIp(xff, undefined, 0), clientIp(null, "bogus value", 0), clientIp(xff, "::1", -2), clientIp(xff, "::1", 1.5)]).toEqual([null, null, "::1", "::1"]);
    const headers = new Headers({ "x-forwarded-for": xff });
    expect(requestContextFromHeaders(headers, { remoteAddress: "10.0.0.1" }).ip).toBe("10.0.0.1");
    expect(requestContextFromHeaders(headers, { trustedProxyHops: 2, remoteAddress: "10.0.0.1" }).ip).toBe("203.0.113.7");
  });

  it("[INV-core-errors-11] the user agent is capped at 400 characters without splitting a surrogate pair", () => {
    const ua = "😀".repeat(500);
    const got = requestContextFromHeaders({ "user-agent": ua }).userAgent ?? "";
    expect(Array.from(got)).toHaveLength(USER_AGENT_MAX);
    expect(got).not.toMatch(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/);
    expect(requestContextFromHeaders({ "user-agent": "Mozilla/5.0 Test" }).userAgent).toBe("Mozilla/5.0 Test");
    expect(requestContextFromHeaders({}).userAgent).toBeNull();
  });
});

describe("AsyncLocalStorage context (Node runtime)", () => {
  it("[INV-core-errors-8] nested async functions and Promise.all branches see the same context; concurrent requests never leak", async () => {
    const inner = async (): Promise<string | undefined> => {
      await tick();
      return (async () => { await tick(); return getRequestId(); })();
    };
    const request = (id: string) => runWithRequestContext(ctx(id), async () => {
      const branches = await Promise.all([inner(), inner(), (async () => { await tick(); return currentRequestContext()?.requestId; })()]);
      await new Promise<void>((resolve) => setImmediate(resolve));
      return { branches, after: getRequestId() };
    });
    const [a, b] = await Promise.all([request("req-aaaa-1111"), request("req-bbbb-2222")]);
    expect(a).toEqual({ branches: ["req-aaaa-1111", "req-aaaa-1111", "req-aaaa-1111"], after: "req-aaaa-1111" });
    expect(b).toEqual({ branches: ["req-bbbb-2222", "req-bbbb-2222", "req-bbbb-2222"], after: "req-bbbb-2222" });
    expect(currentRequestContext()).toBeUndefined();
  });

  it("setActor after authentication is visible to later code in the request (audit writers read it, not the headers)", async () => {
    const audit = (): Pick<RequestContext, "actorId" | "tenantId" | "requestId"> => {
      const c = requireRequestContext();
      return { actorId: c.actorId, tenantId: c.tenantId, requestId: c.requestId };
    };
    const row = await runWithRequestContext(ctx("req-audit-01"), async () => {
      await tick();
      setActor("user-1", "tenant-1");
      return Promise.all([Promise.resolve(audit()), (async () => { await tick(); return audit(); })()]);
    });
    expect(row).toEqual([{ actorId: "user-1", tenantId: "tenant-1", requestId: "req-audit-01" }, { actorId: "user-1", tenantId: "tenant-1", requestId: "req-audit-01" }]);
    expect(runWithRequestContext(ctx("req-audit-02"), () => { setActor("user-2"); return requireRequestContext().tenantId; })).toBeNull();
  });

  it("outside a request: current is undefined, require throws an internal AppError, setActor refuses", () => {
    expect([currentRequestContext(), getRequestId()]).toEqual([undefined, undefined]);
    expect(() => requireRequestContext()).toThrow(AppError);
    expect(() => setActor("x")).toThrow(/outside a request context/);
  });
});

describe("edge safety", () => {
  it("[INV-core-errors-7] the main entry and everything it imports load no node: module, so edge code may import it; ALS lives only in ./server", () => {
    const src = join(dirname(fileURLToPath(import.meta.url)), "..", "src");
    const seen = new Set<string>();
    const visit = (file: string): void => {
      if (seen.has(file)) return;
      seen.add(file);
      const text = readFileSync(join(src, file), "utf8");
      expect(text).not.toMatch(/from\s+["']node:|require\(["']node:|new AsyncLocalStorage|async_hooks/);
      for (const m of text.matchAll(/from\s+["']\.\/([\w-]+)["']/g)) visit(`${m[1]}.ts`);
    };
    visit("index.ts");
    expect([...seen].sort()).toEqual(["classify.ts", "context.ts", "errors.ts", "http.ts", "index.ts", "retry.ts"]);
    expect(readFileSync(join(src, "server.ts"), "utf8")).toMatch(/from "node:async_hooks"/);
  });
});
