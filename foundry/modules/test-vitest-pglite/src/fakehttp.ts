// A fake HTTP service on 127.0.0.1 (never any other address) for code that must make a real HTTP call: point the
// code's base URL at `fake.url`, answer from route handlers, and assert on the recorded requests.
import http from "node:http";
import type { AddressInfo } from "node:net";

export interface RecordedRequest {
  readonly method: string;
  readonly path: string;
  readonly headers: Readonly<Record<string, string>>;
  readonly body: string;
}

/** A handler returns a Response, or any other value, which is sent as JSON with status 200. */
export type FakeRoute = (req: Request) => unknown;

export interface FakeHttp {
  /** http://127.0.0.1:<port>, no trailing slash. */
  readonly url: string;
  readonly requests: readonly RecordedRequest[];
  close(): Promise<void>;
}

const MAX_BODY = 1 << 20;

/**
 * Start a server with routes keyed "METHOD /path" or "/path" (any method); the query string is not part of the key.
 * An unknown route answers 404 and is still recorded. A body over 1 MiB answers 413.
 */
export async function startFakeHttp(routes: Readonly<Record<string, FakeRoute>>): Promise<FakeHttp> {
  for (const key of Object.keys(routes)) if (!/^(?:[A-Z]+ )?\/\S*$/.test(key)) throw new Error(`startFakeHttp: a route key is "METHOD /path" or "/path"`);
  const requests: RecordedRequest[] = [];
  const server = http.createServer((req, res) => {
    const chunks: Buffer[] = [];
    let size = 0;
    req.on("data", (c: Buffer) => {
      size += c.length;
      if (size <= MAX_BODY) chunks.push(c);
    });
    req.on("end", () => {
      void (async () => {
        if (size > MAX_BODY) {
          res.writeHead(413).end();
          return;
        }
        const method = req.method ?? "GET";
        const url = new URL(req.url ?? "/", "http://127.0.0.1");
        const headers: Record<string, string> = {};
        for (const [k, v] of Object.entries(req.headers)) if (v !== undefined) headers[k] = Array.isArray(v) ? v.join(", ") : v;
        const body = Buffer.concat(chunks).toString("utf8");
        requests.push({ method, path: url.pathname + url.search, headers, body });
        const route = routes[`${method} ${url.pathname}`] ?? routes[url.pathname];
        if (route === undefined) {
          res.writeHead(404, { "content-type": "text/plain" }).end("no fake route");
          return;
        }
        try {
          const request = new Request(url, { method, headers, ...(body === "" || method === "GET" || method === "HEAD" ? {} : { body }) });
          const out = await route(request);
          const response = out instanceof Response ? out : Response.json(out ?? null);
          const h: Record<string, string> = {};
          response.headers.forEach((v, k) => (h[k] = v));
          res.writeHead(response.status, h).end(Buffer.from(await response.arrayBuffer()));
        } catch {
          res.writeHead(500, { "content-type": "text/plain" }).end("fake route threw");
        }
      })();
    });
  });
  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => resolve());
  });
  const { port } = server.address() as AddressInfo;
  return {
    url: `http://127.0.0.1:${port}`,
    requests,
    close: () =>
      new Promise<void>((resolve, reject) => {
        server.closeAllConnections();
        server.close((e) => (e ? reject(e) : resolve()));
      }),
  };
}
