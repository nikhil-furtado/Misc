import { spawn } from "node:child_process";
import { request as httpRequest, createServer, type IncomingMessage, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it, vi } from "vitest";
import { runWithRequestContext } from "../../core-errors/src/server";
import { withRequestContext } from "../../core-errors/src/next";
import { captureLogs, createLogger, type LogRecord } from "../src/index";
import { createServerLogger, installProcessHandlers, requestLogMiddleware, stdoutSink, type ClosableServer, type ProcessLike } from "../src/server";
import { withRequestLog } from "../src/next";

const here = (p: string): string => fileURLToPath(new URL(p, import.meta.url));
const ctx = { requestId: "req-00000042", ip: null, userAgent: null, actorId: "user_7", tenantId: "t_1" };

function fakeProcess() {
  const listeners = new Map<string, ((...a: unknown[]) => void)[]>();
  const exits: number[] = [];
  const proc: ProcessLike = {
    on: (ev, fn) => void listeners.set(ev, [...(listeners.get(ev) ?? []), fn]),
    removeListener: (ev, fn) => void listeners.set(ev, (listeners.get(ev) ?? []).filter((f) => f !== fn)),
    exit: (code) => void exits.push(code ?? 0),
  };
  const fire = (ev: string, ...args: unknown[]) => (listeners.get(ev) ?? []).forEach((f) => f(...args));
  return { proc, exits, fire, count: (ev: string) => listeners.get(ev)?.length ?? 0 };
}

function memoryLogger() {
  const records: LogRecord[] = [];
  return { records, logger: createLogger({ service: "svc", sink: (r) => void records.push(r) }) };
}

const settle = () => new Promise((r) => setTimeout(r, 0));
// Asymmetric matchers are typed `any`; holding them as unknown keeps the assertions free of unsafe assignments.
const anyNumber: unknown = expect.any(Number);
const anyString: unknown = expect.any(String);

afterEach(() => vi.useRealTimers());

describe("server glue", () => {
  it("createServerLogger stamps requestId, actorId and tenantId of the current request context, and nothing outside one", () => {
    const cap = captureLogs();
    const log = createServerLogger({ service: "svc" });
    runWithRequestContext(ctx, () => log.info("inside"));
    log.info("outside");
    cap.restore();
    expect(cap.records[0]).toMatchObject({ requestId: "req-00000042", actorId: "user_7", tenantId: "t_1" });
    expect(cap.records[1]).not.toHaveProperty("requestId");
  });

  it("stdoutSink writes exactly one JSON line per record", () => {
    const write = vi.spyOn(process.stdout, "write").mockImplementation(() => true);
    stdoutSink({ ts: "t", level: "info", service: "s", msg: "m" });
    expect(write).toHaveBeenCalledWith('{"ts":"t","level":"info","service":"s","msg":"m"}\n');
  });

  it("[INV-core-observability-10] a fatal error is logged by name only and exits 1; exitOnFatal false only logs; uninstall removes every listener", () => {
    const { records, logger } = memoryLogger();
    const p = fakeProcess();
    const uninstall = installProcessHandlers({ logger, proc: p.proc });
    p.fire("uncaughtException", Object.assign(new RangeError("user 17 body {card: 4242}"), { code: "E_X" }));
    p.fire("unhandledRejection", "a rejected string");
    expect(p.exits).toEqual([1, 1]);
    expect(records.map((r) => [r.msg, r.err])).toEqual([["uncaught exception", { name: "RangeError", code: "E_X" }], ["unhandled rejection", "a rejected string"]]);
    uninstall();
    for (const ev of ["uncaughtException", "unhandledRejection", "SIGTERM", "SIGINT"]) expect(p.count(ev)).toBe(0);
    const q = fakeProcess();
    installProcessHandlers({ logger, proc: q.proc, exitOnFatal: false });
    q.fire("uncaughtException", new Error("x"));
    expect(q.exits).toEqual([]);
  });

  it("[INV-core-observability-11] an unhandled rejection whose reason is a revoked proxy is logged and exits 1, never throwing inside the handler", () => {
    const { records, logger } = memoryLogger();
    const p = fakeProcess();
    installProcessHandlers({ logger, proc: p.proc });
    const { proxy, revoke } = Proxy.revocable({}, {});
    revoke();
    expect(() => p.fire("unhandledRejection", proxy)).not.toThrow();
    expect(p.exits).toEqual([1]);
    expect(records.map((r) => [r.msg, r.err])).toEqual([["unhandled rejection", "[unreadable]"]]);
  });

  it("[INV-core-observability-14] SIGTERM stops accepting, waits for the server to drain, runs shutdown hooks, then exits 0", async () => {
    const { records, logger } = memoryLogger();
    const p = fakeProcess();
    let closeCb: ((err?: Error) => void) | undefined;
    let linesAtClose = -1;
    const server: ClosableServer = { close: (cb) => { linesAtClose = records.length; closeCb = cb; }, closeIdleConnections: vi.fn() };
    const hook = vi.fn();
    installProcessHandlers({ logger, proc: p.proc, server, onShutdown: [hook] });
    p.fire("SIGTERM");
    expect(linesAtClose).toBe(0); // the listener is closed before "shutdown started" is written
    await settle();
    expect(server.closeIdleConnections).toHaveBeenCalled();
    expect(p.exits).toEqual([]); // still draining
    expect(hook).not.toHaveBeenCalled();
    closeCb?.();
    await settle();
    expect(hook).toHaveBeenCalledOnce();
    expect(p.exits).toEqual([0]);
    expect(records.map((r) => r.msg)).toEqual(["shutdown started", "shutdown complete"]);
  });

  it("[INV-core-observability-14] a server that does not drain within the budget exits 1; a second signal exits 1 at once; a failing hook or close exits 1", async () => {
    vi.useFakeTimers();
    const { records, logger } = memoryLogger();
    const p = fakeProcess();
    installProcessHandlers({ logger, proc: p.proc, server: { close: () => undefined }, drainMs: 1000 });
    p.fire("SIGTERM");
    vi.advanceTimersByTime(999);
    expect(p.exits).toEqual([]);
    vi.advanceTimersByTime(1);
    expect(p.exits).toEqual([1]);
    expect(records.at(-1)?.msg).toBe("drain budget exceeded, exiting");
    p.fire("SIGINT");
    expect(p.exits).toEqual([1, 1]);
    vi.useRealTimers();
    const q = fakeProcess();
    installProcessHandlers({ logger, proc: q.proc, server: { close: (cb) => cb?.(new Error("not running")) }, onShutdown: [() => { throw new Error("pool"); }] });
    q.fire("SIGTERM");
    await settle();
    await settle();
    expect(q.exits).toEqual([1]);
  });

  it("requestLogMiddleware logs the matched route template, or the bare path, on finish; never the query", async () => {
    const { records, logger } = memoryLogger();
    const mw = requestLogMiddleware({ logger });
    const server = createServer((req: IncomingMessage, res: ServerResponse) => {
      mw(req, res, () => {
        if (req.url?.startsWith("/orders/")) Object.assign(req, { route: { path: "/:id" }, baseUrl: "/orders" });
        res.statusCode = req.url?.startsWith("/missing") ? 404 : 200;
        res.end("ok");
      });
    });
    await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
    const port = (server.address() as AddressInfo).port;
    const get = (path: string) => new Promise<void>((resolve, reject) => {
      httpRequest({ host: "127.0.0.1", port, path, agent: false }, (res) => { res.resume(); res.on("end", resolve); }).on("error", reject).end();
    });
    await get("/orders/9?token=abcdef123456");
    await get("/missing?code=xyz");
    await new Promise((r) => server.close(r));
    expect(records.map((r) => [r.level, r.fields?.["route"], r.fields?.["status"]])).toEqual([["info", "/orders/:id", 200], ["warn", "/missing", 404]]);
    expect(JSON.stringify(records)).not.toMatch(/token|code=/);
  });

  it("withRequestLog writes one request line with the route template, inside withRequestContext it carries the request id, and a throw is logged as 500 and rethrown", async () => {
    const cap = captureLogs();
    const logger = createServerLogger({ service: "svc" });
    const ok = withRequestContext(withRequestLog((_req: Request, _ctx: unknown) => new Response("hi", { status: 201 }), { logger, route: "/api/things/[id]" }), {});
    await ok(new Request("https://app.test/api/things/5?secret=x", { headers: { "x-request-id": "req-00000099" } }), {});
    const failing = withRequestLog((_req: Request, _ctx: unknown): Response => { throw new TypeError("boom"); }, { logger, route: "/api/fail" });
    await expect(failing(new Request("https://app.test/api/fail"), {})).rejects.toThrow("boom");
    cap.restore();
    expect(cap.records.map((r) => [r.requestId, r.fields])).toEqual([
      ["req-00000099", { method: "GET", route: "/api/things/[id]", status: 201, ms: anyNumber }],
      [undefined, { method: "GET", route: "/api/fail", status: 500, ms: anyNumber }],
    ]);
  });
});

/** Run the drain fixture in a child Node process (types stripped by Node itself), collecting its JSON log lines. */
function startFixture(drainMs: number, holdMs: number, hook: "ok" | "hang" = "ok") {
  const args = ["--experimental-strip-types", "--no-warnings", "--import", here("./fixtures/ts-register.mjs"), here("./fixtures/drain-server.ts"), String(drainMs), String(holdMs), hook];
  const child = spawn(process.execPath, args, { stdio: ["ignore", "pipe", "pipe"], cwd: tmpdir() });
  const lines: LogRecord[] = [];
  const waiters: [string, (r: LogRecord) => void][] = [];
  let buf = "";
  child.stdout.on("data", (chunk: Buffer) => {
    buf += chunk.toString("utf8");
    for (let i = buf.indexOf("\n"); i >= 0; i = buf.indexOf("\n")) {
      const rec = JSON.parse(buf.slice(0, i)) as LogRecord;
      buf = buf.slice(i + 1);
      lines.push(rec);
      for (const [msg, resolve] of waiters) if (rec.msg === msg) resolve(rec);
    }
  });
  const waitFor = (msg: string) => new Promise<LogRecord>((resolve) => {
    const seen = lines.find((r) => r.msg === msg);
    if (seen) resolve(seen); else waiters.push([msg, resolve]);
  });
  const exited = new Promise<number | null>((resolve) => child.on("exit", (code) => resolve(code)));
  return { child, lines, waitFor, exited };
}

function slowRequest(port: number): Promise<{ status: number; body: string } | { error: string }> {
  return new Promise((resolve) => {
    httpRequest({ host: "127.0.0.1", port, path: "/slow" }, (res) => {
      let body = "";
      res.on("data", (c: Buffer) => (body += c.toString("utf8")));
      res.on("end", () => resolve({ status: res.statusCode ?? 0, body }));
    }).on("error", (e: NodeJS.ErrnoException) => resolve({ error: e.code ?? e.name })).end();
  });
}

describe("drain smoke: a real process, a real socket, a real SIGTERM", () => {
  it("[INV-core-observability-14] SIGTERM during an in-flight request: the request completes, new connections are refused, the process exits 0", async () => {
    const f = startFixture(5000, 400);
    try {
      const port = Number((await f.waitFor("listening")).fields?.["port"]);
      const inflight = slowRequest(port);
      await f.waitFor("request received");
      const t0 = performance.now();
      f.child.kill("SIGTERM");
      await f.waitFor("shutdown started");
      const late = await slowRequest(port);
      expect(late).toEqual({ error: "ECONNREFUSED" });
      expect(await inflight).toEqual({ status: 200, body: "done" });
      expect(await f.exited).toBe(0);
      expect(performance.now() - t0).toBeLessThan(2500); // a kept-alive socket must not hold the drain for its 5 s timeout
      expect(f.lines.map((r) => r.msg)).toEqual(["listening", "request received", "shutdown started", "pool closed", "shutdown complete"]);
    } finally {
      f.child.kill("SIGKILL");
    }
  });

  it("[INV-core-observability-14] a request that outlives the drain budget: the process is forced out with exit 1", async () => {
    const f = startFixture(300, 10_000);
    try {
      const port = Number((await f.waitFor("listening")).fields?.["port"]);
      const inflight = slowRequest(port);
      await f.waitFor("request received");
      f.child.kill("SIGTERM");
      expect(await f.exited).toBe(1);
      expect(await inflight).toMatchObject({ error: anyString });
      expect(f.lines.map((r) => r.msg)).toContain("drain budget exceeded, exiting");
    } finally {
      f.child.kill("SIGKILL");
    }
  });

  it("[INV-core-observability-14] a shutdown hook that never settles (and holds no handle) cannot end the process with 0: it exits 1 at the drain budget", async () => {
    const f = startFixture(400, 10, "hang");
    try {
      await f.waitFor("listening");
      const t0 = performance.now();
      f.child.kill("SIGTERM");
      expect(await f.exited).toBe(1);
      expect(performance.now() - t0).toBeGreaterThanOrEqual(350);
      expect(f.lines.map((r) => r.msg)).toEqual(["listening", "shutdown started", "drain budget exceeded, exiting"]);
    } finally {
      f.child.kill("SIGKILL");
    }
  });
});
