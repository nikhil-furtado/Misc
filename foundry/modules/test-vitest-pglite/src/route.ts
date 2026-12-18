// Call a Fetch-API route handler in-process, the way a Next route handler is called: a Request in, a Response out,
// with a cookie jar that carries Set-Cookie into the next call. No server, no port, no network.

const BASE = "http://localhost";

interface StoredCookie {
  readonly value: string;
  readonly path: string;
  readonly expires: number | null;
}

/** A minimal cookie jar for one host: name, value, path prefix and expiry (Max-Age, Expires). */
export class CookieJar {
  readonly #cookies = new Map<string, StoredCookie>();
  readonly #now: () => number;

  /** `now` decides expiry; pass the test's ManualClock.now to keep expiry deterministic. */
  constructor(opts: { now?: () => number } = {}) {
    this.#now = opts.now ?? Date.now;
  }

  set(name: string, value: string, opts: { path?: string; maxAgeSeconds?: number } = {}): void {
    if (!/^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/.test(name)) throw new Error("CookieJar.set: not a valid cookie name");
    const expires = opts.maxAgeSeconds === undefined ? null : this.#now() + opts.maxAgeSeconds * 1000;
    if (expires !== null && expires <= this.#now()) this.#cookies.delete(name);
    else this.#cookies.set(name, { value, path: opts.path ?? "/", expires });
  }

  get(name: string): string | undefined {
    const c = this.#cookies.get(name);
    if (c === undefined) return undefined;
    if (c.expires !== null && c.expires <= this.#now()) {
      this.#cookies.delete(name);
      return undefined;
    }
    return c.value;
  }

  /** The live cookies as name to value. */
  entries(): Record<string, string> {
    const out: Record<string, string> = {};
    for (const name of [...this.#cookies.keys()].sort()) {
      const v = this.get(name);
      if (v !== undefined) out[name] = v;
    }
    return out;
  }

  /** The Cookie header for a request path ("" when no cookie applies). */
  header(path = "/"): string {
    const parts: string[] = [];
    for (const name of [...this.#cookies.keys()].sort()) {
      const c = this.#cookies.get(name);
      const v = this.get(name);
      if (c === undefined || v === undefined) continue;
      if (path === c.path || path.startsWith(c.path.endsWith("/") ? c.path : `${c.path}/`)) parts.push(`${name}=${v}`);
    }
    return parts.join("; ");
  }

  /** Store every Set-Cookie of a response; Max-Age <= 0 or a past Expires deletes the cookie. */
  absorb(res: Response): void {
    for (const line of res.headers.getSetCookie()) this.#absorbLine(line);
  }

  #absorbLine(line: string): void {
    const [pair = "", ...attrs] = line.split(";");
    const eq = pair.indexOf("=");
    if (eq <= 0) return;
    const name = pair.slice(0, eq).trim();
    const value = pair.slice(eq + 1).trim();
    let path = "/";
    let maxAge: number | undefined;
    let expiresAt: number | undefined;
    for (const a of attrs) {
      const i = a.indexOf("=");
      const key = (i < 0 ? a : a.slice(0, i)).trim().toLowerCase();
      const val = i < 0 ? "" : a.slice(i + 1).trim();
      if (key === "path" && val.startsWith("/")) path = val;
      else if (key === "max-age" && /^-?\d+$/.test(val)) maxAge = Number(val);
      else if (key === "expires") {
        const t = Date.parse(val);
        if (Number.isFinite(t)) expiresAt = t;
      }
    }
    if (maxAge !== undefined) this.set(name, value, { path, maxAgeSeconds: maxAge });
    else if (expiresAt !== undefined) this.set(name, value, { path, maxAgeSeconds: (expiresAt - this.#now()) / 1000 });
    else this.set(name, value, { path });
  }
}

export type RouteHandler<C> = (req: Request, context: C) => Response | Promise<Response>;

export interface CallRouteOptions<C> {
  readonly method?: string;
  /** A path ("/api/items?x=1") or an absolute URL; paths resolve against http://localhost. */
  readonly url?: string;
  readonly headers?: Record<string, string>;
  /** A string, bytes, FormData or URLSearchParams is sent as is; any other object is sent as JSON. */
  readonly body?: unknown;
  /** A jar is read for the Cookie header and updated from Set-Cookie; a plain record is sent once. */
  readonly cookies?: CookieJar | Record<string, string>;
  /** The handler's second argument, e.g. { params: Promise.resolve({ id: "1" }) } for a dynamic Next route. */
  readonly context?: C;
  /** Turn the Request into the framework's own request type (a NextRequest) when the handler needs one. */
  readonly wrap?: (req: Request) => Request;
}

function bodyOf(body: unknown, headers: Headers): BodyInit | undefined {
  if (body === undefined || body === null) return undefined;
  if (typeof body === "string" || body instanceof Uint8Array || body instanceof FormData || body instanceof URLSearchParams || body instanceof Blob) {
    return body as BodyInit;
  }
  if (!headers.has("content-type")) headers.set("content-type", "application/json");
  return JSON.stringify(body);
}

/** Call `handler` with a Request built from `opts`; Set-Cookie lands in the jar. Redirects are returned, not followed. */
export async function callRoute<C = undefined>(handler: RouteHandler<C>, opts: CallRouteOptions<C> = {}): Promise<Response> {
  const url = new URL(opts.url ?? "/", BASE);
  const method = (opts.method ?? "GET").toUpperCase();
  const headers = new Headers(opts.headers ?? {});
  const jar = opts.cookies instanceof CookieJar ? opts.cookies : undefined;
  const cookie = jar
    ? jar.header(url.pathname)
    : Object.entries(opts.cookies ?? {})
        .map(([k, v]) => `${k}=${v}`)
        .join("; ");
  if (cookie !== "" && !headers.has("cookie")) headers.set("cookie", cookie);
  const body = bodyOf(opts.body, headers);
  if (body !== undefined && (method === "GET" || method === "HEAD")) throw new Error(`callRoute: a ${method} request cannot carry a body`);
  const plain = new Request(url, { method, headers, ...(body === undefined ? {} : { body }) });
  const req = opts.wrap ? opts.wrap(plain) : plain;
  const res = await handler(req, opts.context as C);
  if (!(res instanceof Response)) throw new TypeError("callRoute: the handler did not return a Response");
  jar?.absorb(res);
  return res;
}
