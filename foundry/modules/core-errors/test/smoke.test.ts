import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { AppError, bodyError, readJsonBody, type ErrorReport } from "../src/index";
import { errorMiddleware, getRequestId, requestContextMiddleware, type Next } from "../src/server";
import { errorToResponse, withRequestContext } from "../src/next";
import { runUsage } from "../examples/usage";

const SECRET = ["db", "password", "rejected", "for", "svc"].join("_");
const BAD_ID = "bad id\twith spaces";

type Handler = (req: IncomingMessage, res: ServerResponse, next: Next) => void | Promise<void>;
type ErrorHandler = (err: unknown, req: IncomingMessage, res: ServerResponse, next: Next) => void;

/** The Express calling convention in miniature: next() moves on, next(err) skips to the four-argument handler, async rejections are caught. */
function app(chain: Handler[], onError: ErrorHandler) {
  return (req: IncomingMessage, res: ServerResponse): void => {
    const run = (i: number, err?: unknown): void => {
      const fail = (e: unknown): void => onError(e, req, res, () => { res.statusCode = 500; res.end(); });
      if (err !== undefined) return fail(err);
      const h = chain[i];
      if (!h) return void res.end();
      try {
        Promise.resolve(h(req, res, (e?: unknown) => run(i + 1, e))).catch(fail);
      } catch (e) {
        fail(e);
      }
    };
    run(0);
  };
}

/** A JSON body parser that fails the way the common Express parser does (`type` on the error). */
const jsonBody = (limit: number): Handler => (req, _res, next) => {
  const chunks: Buffer[] = [];
  let size = 0;
  req.on("data", (c: Buffer) => { size += c.length; chunks.push(c); });
  req.on("end", () => {
    if (size > limit) return next(Object.assign(new Error("request entity too large"), { type: "entity.too.large" }));
    try {
      (req as IncomingMessage & { body?: unknown }).body = size ? JSON.parse(Buffer.concat(chunks).toString("utf8")) : undefined;
      next();
    } catch (e) {
      next(Object.assign(e as Error, { type: "entity.parse.failed" }));
    }
  });
};

const reports: ErrorReport[] = [];
let base = "";
const server = createServer(app(
  [
    requestContextMiddleware(),
    jsonBody(64),
    async (req, res) => {
      if (req.url === "/boom") throw new Error(`connect failed: ${SECRET}`);
      if (req.url === "/teapot") throw new AppError("conflict", `row locked by ${SECRET}`);
      await new Promise((r) => setTimeout(r, 1));
      res.setHeader("content-type", "application/json");
      res.end(JSON.stringify({ requestId: getRequestId() }));
    },
  ],
  errorMiddleware({ report: (r) => void reports.push(r) }),
));

beforeAll(async () => {
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
afterAll(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()));
});

describe("smoke: Express-style middleware over node:http", () => {
  it("a route that throws answers a reference, and the same reference reaches the log with the real error", async () => {
    const res = await fetch(`${base}/boom`, { headers: { "x-request-id": "smoke-req-0001" } });
    const text = await res.text();
    const body = JSON.parse(text) as { error: { reference: string; requestId: string; message: string } };
    expect(res.status).toBe(500);
    expect(text).not.toContain(SECRET);
    expect(body.error).toMatchObject({ requestId: "smoke-req-0001", message: "Something went wrong on our side." });
    expect(res.headers.get("x-request-id")).toBe("smoke-req-0001");
    const logged = reports.find((r) => r.reference === body.error.reference);
    expect(logged?.requestId).toBe("smoke-req-0001");
    expect(String((logged?.error as Error).message)).toContain(SECRET);
  });

  it("echoes a good x-request-id, replaces a malformed one, and handlers see the same id through ALS", async () => {
    const good = await fetch(`${base}/ok`, { headers: { "x-request-id": "smoke-req-0002" } });
    expect([good.headers.get("x-request-id"), (await good.json() as { requestId: string }).requestId]).toEqual(["smoke-req-0002", "smoke-req-0002"]);
    const bad = await fetch(`${base}/ok`, { headers: { "x-request-id": BAD_ID } });
    const echoed = bad.headers.get("x-request-id");
    expect(echoed).not.toBe(BAD_ID);
    expect(echoed).toMatch(/^[A-Za-z0-9._-]{8,64}$/);
    expect((await bad.json() as { requestId: string }).requestId).toBe(echoed);
  });

  it("a 4xx AppError shows its userMessage, never its message", async () => {
    const res = await fetch(`${base}/teapot`);
    const text = await res.text();
    expect(res.status).toBe(409);
    expect(text).not.toContain(SECRET);
  });

  it("[INV-core-errors-9] a malformed JSON body answers 400 and an oversize one 413, never 500", async () => {
    const malformed = await fetch(`${base}/ok`, { method: "POST", headers: { "content-type": "application/json" }, body: "{not json" });
    expect([malformed.status, (await malformed.json() as { error: { code: string } }).error.code]).toEqual([400, "validation"]);
    const big = await fetch(`${base}/ok`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ x: "y".repeat(500) }) });
    expect([big.status, (await big.json() as { error: { code: string } }).error.code]).toEqual([413, "payload_too_large"]);
    expect(bodyError(new Error("x"))).toBeNull();
    expect(bodyError(new AppError("conflict", "x"))).toBeNull();
    expect(bodyError(null)).toBeNull();
  });

  it("does not write a second answer once headers are sent", () => {
    let forwarded: unknown;
    const res = { statusCode: 200, headersSent: true, setHeader: () => { throw new Error("must not set"); }, end: () => { throw new Error("must not end"); } };
    errorMiddleware()(new Error("late"), { headers: {} }, res, (e) => { forwarded = e; });
    expect((forwarded as Error).message).toBe("late");
  });
});

describe("smoke: Next route handler", () => {
  const nextReports: ErrorReport[] = [];
  const GET = withRequestContext(async (req: Request) => {
    await Promise.resolve();
    if (new URL(req.url).pathname === "/boom") throw new Error(`upstream said ${SECRET}`);
    if (new URL(req.url).pathname === "/redirect") return Response.redirect("https://example.test/next", 302);
    return Response.json({ requestId: getRequestId() });
  }, { report: (r) => void nextReports.push(r) });
  const POST = withRequestContext(async (req: Request) => Response.json({ got: await readJsonBody(req, 32) }));

  it("echoes x-request-id, replaces a malformed one, and answers a throw with a logged reference", async () => {
    const ok = await GET(new Request("https://app.test/ok", { headers: { "x-request-id": "next-req-0001" } }));
    expect([ok.headers.get("x-request-id"), (await ok.json() as { requestId: string }).requestId]).toEqual(["next-req-0001", "next-req-0001"]);
    const bad = await GET(new Request("https://app.test/ok", { headers: { "x-request-id": "x" } }));
    expect(bad.headers.get("x-request-id")).toMatch(/^[0-9a-f-]{36}$/);
    const boom = await GET(new Request("https://app.test/boom"));
    const text = await boom.text();
    expect(boom.status).toBe(500);
    expect(text).not.toContain(SECRET);
    const ref = (JSON.parse(text) as { error: { reference: string } }).error.reference;
    expect(nextReports.map((r) => r.reference)).toContain(ref);
    expect(boom.headers.get("x-request-id")).toBe((JSON.parse(text) as { error: { requestId: string } }).error.requestId);
  });

  it("adds the header to an immutable redirect response too", async () => {
    const res = await GET(new Request("https://app.test/redirect", { headers: { "x-request-id": "next-req-0002" } }));
    expect([res.status, res.headers.get("location"), res.headers.get("x-request-id")]).toEqual([302, "https://example.test/next", "next-req-0002"]);
  });

  it("[INV-core-errors-9] readJsonBody: malformed is 400, over the cap is 413 (declared or streamed), good JSON parses", async () => {
    const post = (body: BodyInit, headers: Record<string, string> = {}): Promise<Response> =>
      POST(new Request("https://app.test/in", { method: "POST", body, headers, duplex: "half" } as RequestInit));
    expect((await post("{oops")).status).toBe(400);
    expect((await post("")).status).toBe(400);
    expect((await post(new Uint8Array([0xff, 0xfe]))).status).toBe(400);
    expect((await post(JSON.stringify({ a: "b".repeat(100) }))).status).toBe(413);
    expect((await post("{}", { "content-length": "999999" })).status).toBe(413);
    const stream = new ReadableStream<Uint8Array>({ start(c) { for (let i = 0; i < 10; i++) c.enqueue(new TextEncoder().encode("[1,2,3,4,5]")); c.close(); } });
    expect((await post(stream)).status).toBe(413);
    expect(await (await post(JSON.stringify({ a: 1 }))).json()).toEqual({ got: { a: 1 } });
  });

  it("errorToResponse works without a context", async () => {
    const res = errorToResponse(new AppError("not_found", "row 9 missing"));
    expect([res.status, (await res.json() as { error: { message: string } }).error.message]).toEqual([404, "We could not find that."]);
  });
});

describe("examples/usage.ts", () => {
  it("runs offline and shows the wiring end to end", async () => {
    const out = await runUsage();
    expect(out.status).toBe(500);
    expect(out.loggedReference).toBe(out.bodyReference);
    expect(out.retried).toBe("committed");
  });
});
