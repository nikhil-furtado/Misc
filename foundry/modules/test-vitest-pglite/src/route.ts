// Call a Fetch-API route handler in-process, the way a Next route handler is called: a Request in, a Response out,
// with a cookie jar that carries Set-Cookie into the next call. No server, no port, no network.

const BASE = "http://localhost";

interface StoredCookie {
  readonly name: string;
  readonly value: string;
  readonly path: string;
  readonly expires: number | null;
}

/** RFC 6265 5.1.4: the request path up to its last "/", or "/". */
function defaultPath(requestPath: string): string {
  const last = requestPath.lastIndexOf("/");
  return requestPath.startsWith("/") && last > 0 ? requestPath.slice(0, last) : "/";
}

const matches = (path: string, cookiePath: string): boolean =>
  path === cookiePath || path.startsWith(cookiePath.endsWith("/") ? cookiePath : `${cookiePath}/`);

/** A minimal cookie jar for one host: cookies keyed by name and path (as a browser keeps them), with expiry. */
export class CookieJar {
  readonly #cookies = new Map<string, StoredCookie>();
  readonly #now: () => number;

  /** `now` decides expiry; pass the test's ManualClock.now to keep expiry deterministic. */
  constructor(opts: { now?: () => number } = {}) {
    this.#now = opts.now ?? Date.now;
  }

  /** Store (or with maxAgeSeconds <= 0 remove) the cookie `name` for `path` (default "/"). */
  set(name: string, value: string, opts: { path?: string; maxAgeSeconds?: number } = {}): void {
    if (!/^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/.test(name)) throw new Error("CookieJar.set: not a valid cookie name");
    const path = opts.path ?? "/";
    const expires = opts.maxAgeSeconds === undefined ? null : this.#now() + opts.maxAgeSeconds * 1000;
    if (expires !== null && expires <= this.#now()) this.#cookies.delete(`${path}\u0000${name}`);
    else this.#cookies.set(`${path}\u0000${name}`, { name, value, path, expires });
  }

  /** The live cookies that apply to `path` (every path when omitted), longest path first, then by name. */
  #live(path?: string): StoredCookie[] {
    const now = this.#now();
    for (const [k, c] of this.#cookies) if (c.expires !== null && c.expires <= now) this.#cookies.delete(k);
    return [...this.#cookies.values()]
      .filter((c) => path === undefined || matches(path, c.path))
      .sort((a, b) => b.path.length - a.path.length || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
  }

  /** The value a request to `path` would carry for `name` (any path when omitted; the most specific wins). */
  get(name: string, path?: string): string | undefined {
    return this.#live(path).find((c) => c.name === name)?.value;
  }

  /** The live cookies as name to value (the most specific path wins). */
  entries(): Record<string, string> {
    const out: Record<string, string> = {};
    for (const c of this.#live().reverse()) out[c.name] = c.value;
    return Object.fromEntries(Object.entries(out).sort(([a], [b]) => (a < b ? -1 : 1)));
  }

  /** The Cookie header for a request path ("" when no cookie applies). */
  header(path = "/"): string {
    return this.#live(path).map((c) => `${c.name}=${c.value}`).join("; ");
  }

  /** Store every Set-Cookie of a response to `requestPath`; Max-Age <= 0 or a past Expires deletes the cookie. */
  absorb(res: Response, requestPath = "/"): void {
    for (const line of res.headers.getSetCookie()) this.#absorbLine(line, requestPath);
  }

  #absorbLine(line: string, requestPath: string): void {
    const [pair = "", ...attrs] = line.split(";");
    const eq = pair.indexOf("=");
    if (eq <= 0) return;
    const name = pair.slice(0, eq).trim();
    const value = pair.slice(eq + 1).trim();
    let path = defaultPath(requestPath);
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
    const seconds = maxAge ?? (expiresAt === undefined ? undefined : (expiresAt - this.#now()) / 1000);
    this.set(name, value, { path, ...(seconds === undefined ? {} : { maxAgeSeconds: seconds }) });
  }
}

export type RouteHandler<C> = (req: Request, context: C) => Response | Promise<Response>;

export interface CallRouteOptions<C> {
  readonly method?: string;
  readonly url?: string; // a path ("/api/items?x=1", against http://localhost) or an absolute URL
  readonly headers?: Record<string, string>;
  readonly body?: unknown; // a string, bytes, FormData or URLSearchParams as is; any other object as JSON
  readonly cookies?: CookieJar | Record<string, string>; // a jar is read and updated; a plain record is sent once
  readonly context?: C; // the handler's second argument, e.g. { params: Promise.resolve({ id: "1" }) }
  readonly wrap?: (req: Request) => Request; // into the framework's own request type (a NextRequest)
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
  const cookie = jar ? jar.header(url.pathname) : Object.entries(opts.cookies ?? {}).map(([k, v]) => `${k}=${v}`).join("; ");
  if (cookie !== "" && !headers.has("cookie")) headers.set("cookie", cookie);
  const body = bodyOf(opts.body, headers);
  if (body !== undefined && (method === "GET" || method === "HEAD")) throw new Error(`callRoute: a ${method} request cannot carry a body`);
  const plain = new Request(url, { method, headers, ...(body === undefined ? {} : { body }) });
  const req = opts.wrap ? opts.wrap(plain) : plain;
  const res = await handler(req, opts.context as C);
  if (!(res instanceof Response)) throw new TypeError("callRoute: the handler did not return a Response");
  jar?.absorb(res, url.pathname);
  return res;
}
