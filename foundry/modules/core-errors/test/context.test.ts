import { readFileSync } from "node:fs";
import { builtinModules } from "node:module";
import { dirname, join, posix } from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";
import { describe, expect, it } from "vitest";
import { AppError, REQUEST_ID_HEADER, requestContextFromHeaders, requestIdMiddleware, type RequestContext } from "../src/index";
import { REQUEST_ID_PATTERN, USER_AGENT_MAX, acceptRequestId, clientIp, normalizeIp } from "../src/context";
import { currentRequestContext, getRequestId, requestContextMiddleware, requireRequestContext, runWithRequestContext, setActor } from "../src/server";
import { withRequestContext, type WithRequestContextOptions } from "../src/next";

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
  it("[INV-core-errors-4] [INV-core-errors-14] [INV-core-errors-15] the client IP comes from X-Forwarded-For only behind trusted hops, counted from the right; a spoofed left-most entry is never chosen, in both adapters too", async () => {
    const xff = "198.51.100.66, 203.0.113.7, 10.0.0.2";
    expect(clientIp(xff, "10.0.0.1", 0)).toBe("10.0.0.1");
    expect(clientIp(xff, "10.0.0.1", 1)).toBe("10.0.0.2");
    expect(clientIp(xff, "10.0.0.1", 2)).toBe("203.0.113.7");
    expect(clientIp("198.51.100.66, 203.0.113.7", "10.0.0.1", 1)).toBe("203.0.113.7");
    expect(clientIp("203.0.113.7", "10.0.0.1", 3)).toBeNull();
    expect(clientIp("198.51.100.66, not-an-ip", "10.0.0.1", 1)).toBeNull();
    expect(clientIp(null, "10.0.0.1", 1)).toBe("10.0.0.1");
    expect([clientIp(xff, undefined, 0), clientIp(null, "bogus value", 0), clientIp(xff, "::1", -2), clientIp(xff, "::1", 1.5)]).toEqual([null, null, "::1", "::1"]);
    expect([clientIp("198.51.100.66, 203.0.113.7:5555", null, 1), clientIp("192.0.2.1.5.6", null, 1), clientIp("[2001:db8::7]:443", null, 1)]).toEqual(["203.0.113.7", null, "2001:db8::7"]);
    const headers = new Headers({ "x-forwarded-for": xff });
    expect(requestContextFromHeaders(headers, { remoteAddress: "10.0.0.1" }).ip).toBe("10.0.0.1");
    expect(requestContextFromHeaders(headers, { trustedProxyHops: 2, remoteAddress: "10.0.0.1" }).ip).toBe("203.0.113.7");
    // The adapters apps wire: with no hops configured the header is ignored (the socket address, or null in a route handler).
    const viaExpress = (opts: { trustedProxyHops?: number } | undefined, forwarded: string, socket: { remoteAddress?: string } | null = { remoteAddress: "10.0.0.1" }) => {
      let ip: string | null | undefined = "next() not called";
      const res = { statusCode: 200, headersSent: false, setHeader: () => undefined, end: () => undefined };
      requestContextMiddleware(opts)({ headers: { "x-forwarded-for": forwarded }, socket }, res, () => { ip = currentRequestContext()?.ip; });
      return ip;
    };
    expect([viaExpress(undefined, "198.51.100.66"), viaExpress({ trustedProxyHops: 1 }, "198.51.100.66"), viaExpress({ trustedProxyHops: 0 }, "198.51.100.66"),
      viaExpress({ trustedProxyHops: 1 }, "198.51.100.66, 203.0.113.7"), viaExpress(undefined, "198.51.100.66", null)]).toEqual(["10.0.0.1", "198.51.100.66", "10.0.0.1", "203.0.113.7", null]);
    const viaNext = async (opts: WithRequestContextOptions | undefined, forwarded: string): Promise<unknown> => {
      const route = withRequestContext(() => Response.json({ ip: currentRequestContext() === undefined ? "no context" : currentRequestContext()?.ip }), opts);
      return ((await (await route(new Request("https://app.test/", { headers: { "x-forwarded-for": forwarded } }))).json()) as { ip: unknown }).ip;
    };
    expect([await viaNext(undefined, "198.51.100.66"), await viaNext({ trustedProxyHops: 1 }, "198.51.100.66"), await viaNext({ trustedProxyHops: 0 }, "198.51.100.66"),
      await viaNext({ trustedProxyHops: 1 }, "198.51.100.66, 203.0.113.7")]).toEqual([null, "198.51.100.66", null, "203.0.113.7"]);
  });

  it("an address is an IPv4 dotted quad or an IPv6 address, with brackets and a port stripped; anything else is null", () => {
    const rows: [string | null | undefined, string | null][] = [
      ["203.0.113.7", "203.0.113.7"], [" 203.0.113.7:8080 ", "203.0.113.7"], ["0.0.0.0", "0.0.0.0"], ["255.255.255.255", "255.255.255.255"],
      ["::1", "::1"], ["2001:db8::1", "2001:db8::1"], ["[2001:db8::1]", "2001:db8::1"], ["[2001:db8::1]:8443", "2001:db8::1"], ["::ffff:192.0.2.1", "::ffff:192.0.2.1"],
      ["192.0.2.1.5.6", null], ["256.0.2.1", null], ["192.0.02.1", null], ["192.0.2", null], ["192.0.2.1:", null], ["192.0.2.1:123456", null],
      ["2001:db8::1:80:1:2:3:4:5", null], ["1:2:3:4:5:6:7:8:9", null], ["[::1", null], ["fe80::1%eth0", null], [":::", null], ["abc", null],
      ["example.test", null], ["", null], [null, null], [undefined, null], ["1".repeat(70), null],
    ];
    for (const [raw, want] of rows) expect([raw, normalizeIp(raw)]).toEqual([raw, want]);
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

/** Every import form, as the TypeScript scanner reads them: static (incl. type and re-export), bare side effect, dynamic import() and require(). */
const specifiers = (text: string): string[] => ts.preProcessFile(text, true, true).importedFiles.map((f) => f.fileName);
/** Node globals that reach a builtin without an import (the edge runtime has none of them). */
const NODE_GLOBALS = /\b(?:Buffer|getBuiltinModule|__dirname|__filename)\b/g;
const isBuiltin = (spec: string): boolean => spec.startsWith("node:") || builtinModules.includes(spec);
const MODULE_DIR = join(dirname(fileURLToPath(import.meta.url)), "..");

/** Builtins reached from `entry` (a path under the module directory), following every relative specifier. */
function builtinsInClosure(entry: string, read: (file: string) => string = (f) => readFileSync(join(MODULE_DIR, f), "utf8")): { seen: string[]; builtins: string[] } {
  const seen = new Set<string>();
  const builtins: string[] = [];
  const visit = (file: string): void => {
    if (seen.has(file)) return;
    seen.add(file);
    const text = read(file);
    if (/new AsyncLocalStorage|async_hooks/.test(text)) builtins.push(`${file}: AsyncLocalStorage`);
    for (const g of new Set(text.match(NODE_GLOBALS))) builtins.push(`${file}: ${g}`);
    for (const spec of specifiers(text)) {
      if (isBuiltin(spec)) builtins.push(`${file}: ${spec}`);
      else if (spec.startsWith(".")) visit(posix.join(posix.dirname(file), spec).replace(/(\.ts)?$/, ".ts"));
    }
  };
  visit(entry);
  return { seen: [...seen].sort(), builtins };
}

describe("edge safety", () => {
  it("[INV-core-errors-7] the main entry and everything it imports load no node: module, so edge code may import it; ALS lives only in ./server", () => {
    const main = builtinsInClosure("src/index.ts");
    expect(main.builtins).toEqual([]);
    expect(main.seen).toEqual(["src/classify.ts", "src/context.ts", "src/errors.ts", "src/http.ts", "src/index.ts", "src/retry.ts"]);
    expect(builtinsInClosure("src/server.ts").builtins).toEqual(["src/server.ts: AsyncLocalStorage", "src/server.ts: node:async_hooks"]);
    // The scan itself: every import form and unprefixed builtin names are caught, and side-effect imports are followed.
    const files: Record<string, string> = {
      "a.ts": 'import "./b";\nexport * from "./c";\nconst lazy = () => import("./d");',
      "b.ts": 'import "crypto";\nexport { x } from "./e";', "c.ts": "import {\n  readFile,\n} from 'fs/promises';", "d.ts": 'await import( "node:net" ); require("os");',
      "e.ts": 'import{randomUUID}from"crypto";\nconst f = () => import(`node:fs`);\nexport const x = Buffer.from("a");',
      "f.ts": 'const c = process.getBuiltinModule("node:crypto"); const here = [__dirname, __filename];',
    };
    expect(builtinsInClosure("a.ts", (f) => files[f] ?? "").builtins).toEqual(["b.ts: crypto", "e.ts: Buffer", "e.ts: crypto", "e.ts: node:fs", "c.ts: fs/promises", "d.ts: node:net", "d.ts: os"]);
    expect(builtinsInClosure("f.ts", (f) => files[f] ?? "").builtins).toEqual(["f.ts: getBuiltinModule", "f.ts: __dirname", "f.ts: __filename"]);
    expect(specifiers('import { randomUUID } from "crypto"; import type { X } from "node:http";')).toEqual(["crypto", "node:http"]);
  });

  it("[INV-core-errors-7] middleware slot 10 is an edge-safe export: its file's import closure loads no Node builtin", () => {
    const manifest = JSON.parse(readFileSync(join(MODULE_DIR, "module.json"), "utf8")) as { middleware?: { slot: number; file: string; export: string }[] };
    const entries = manifest.middleware ?? [];
    expect(entries.map((m) => m.slot)).toEqual([10]);
    for (const m of entries) {
      expect(builtinsInClosure(m.file).builtins).toEqual([]);
      expect(readFileSync(join(MODULE_DIR, m.file), "utf8")).toMatch(new RegExp(`export function ${m.export}\\(request: Request\\)`));
    }
  });

  it("requestIdMiddleware keeps a good x-request-id, replaces a bad one, and leaves other headers alone", () => {
    const keep = requestIdMiddleware(new Request("https://app.test/", { headers: { "x-request-id": "edge-req-0001", cookie: "a=b" } }));
    expect([keep.get(REQUEST_ID_HEADER), keep.get("cookie")]).toEqual(["edge-req-0001", "a=b"]);
    for (const bad of [undefined, "x", "bad id <script>"]) {
      const h = requestIdMiddleware(new Request("https://app.test/", bad === undefined ? {} : { headers: { "x-request-id": bad } }));
      expect(h.get(REQUEST_ID_HEADER)).toMatch(UUID);
    }
  });
});
