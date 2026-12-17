// The request context shape and how it is built from inbound headers. Pure and edge-safe: the AsyncLocalStorage that
// carries it lives in `./server` (Node only), so edge middleware can import this file but not that one.
/** ip: per the trusted proxy hop count, null when unknown; userAgent: capped at USER_AGENT_MAX; actor: set by setActor. */
export interface RequestContext {
  readonly requestId: string; readonly ip: string | null; readonly userAgent: string | null; actorId: string | null; tenantId: string | null;
}

export const USER_AGENT_MAX = 400;
export const REQUEST_ID_HEADER = "x-request-id";
/** Inbound ids are accepted only in this shape; anything else is replaced, so logs cannot be forged through it. */
export const REQUEST_ID_PATTERN = /^[A-Za-z0-9._-]{8,64}$/;

/** The inbound id when it is well formed, otherwise a fresh UUID. */
export function acceptRequestId(inbound: string | null | undefined): string {
  return typeof inbound === "string" && REQUEST_ID_PATTERN.test(inbound) ? inbound : globalThis.crypto.randomUUID();
}

/** Middleware slot 10 (edge-safe): request headers carrying a well-formed x-request-id, for `NextResponse.next({ request: { headers } })`. */
export function requestIdMiddleware(request: Request): Headers {
  const headers = new Headers(request.headers);
  headers.set(REQUEST_ID_HEADER, acceptRequestId(headers.get(REQUEST_ID_HEADER)));
  return headers;
}

type NodeHeaders = Readonly<Record<string, string | readonly string[] | undefined>>;
export type HeaderSource = Headers | NodeHeaders;
function header(headers: HeaderSource, name: string): string | null {
  if (typeof (headers as Headers).get === "function") return (headers as Headers).get(name);
  const v = (headers as NodeHeaders)[name];
  return v === undefined ? null : typeof v === "string" ? v : v.join(", ");
}

const OCTET = "(?:25[0-5]|2[0-4]\\d|1\\d\\d|[1-9]?\\d)";
const IPV4 = new RegExp(`^(${OCTET}(?:\\.${OCTET}){3})(?::\\d{1,5})?$`);
/** An IPv4 dotted quad or an IPv6 address (brackets and a port stripped), else null. */
export function normalizeIp(raw: string | null | undefined): string | null {
  const v = typeof raw === "string" && raw.length <= 64 ? raw.trim() : "";
  const v4 = IPV4.exec(v)?.[1];
  if (v4 !== undefined) return v4;
  const v6 = /^\[([^\]]*)\](?::\d{1,5})?$/.exec(v)?.[1] ?? v;
  return /^[0-9A-Fa-f:.]{2,45}$/.test(v6) && v6.includes(":") && URL.canParse(`http://[${v6}]/`) ? v6 : null;
}

/**
 * The client IP behind `trustedProxyHops` proxies you run: the entry that many places from the right of
 * X-Forwarded-For (each trusted proxy appends the address it saw). With 0 hops the header is ignored and
 * `remoteAddress` is the answer. A spoofed left-most entry is never chosen.
 */
export function clientIp(forwardedFor: string | null, remoteAddress: string | null | undefined, trustedProxyHops: number): string | null {
  const hops = Number.isInteger(trustedProxyHops) && trustedProxyHops > 0 ? trustedProxyHops : 0;
  if (hops === 0 || forwardedFor === null) return normalizeIp(remoteAddress);
  const chain = forwardedFor.split(",").map((s) => s.trim()).filter((s) => s.length > 0);
  return normalizeIp(chain[chain.length - hops]);
}

/** trustedProxyHops: how many reverse proxies you run in front of the app; 0 (default) trusts no forwarding header. */
export type FromHeadersOptions = { readonly trustedProxyHops?: number; readonly remoteAddress?: string | null };

export function requestContextFromHeaders(headers: HeaderSource, opts: FromHeadersOptions = {}): RequestContext {
  const ua = header(headers, "user-agent");
  return {
    requestId: acceptRequestId(header(headers, REQUEST_ID_HEADER)),
    ip: clientIp(header(headers, "x-forwarded-for"), opts.remoteAddress, opts.trustedProxyHops ?? 0),
    userAgent: ua ? Array.from(ua).slice(0, USER_AGENT_MAX).join("") : null,
    actorId: null,
    tenantId: null,
  };
}
