/**
 * The request context shape and how it is built from inbound headers. Pure and edge-safe: the AsyncLocalStorage
 * that carries it lives in `./server` (Node only), so edge middleware can import this file but not that one.
 */
export interface RequestContext {
  readonly requestId: string;
  readonly ip: string | null; // per the trusted proxy hop count; null when it cannot be known
  readonly userAgent: string | null; // capped at USER_AGENT_MAX characters
  actorId: string | null; // set after authentication resolves (setActor in ./server)
  tenantId: string | null;
}

export const USER_AGENT_MAX = 400;
export const REQUEST_ID_HEADER = "x-request-id";
/** Inbound ids are accepted only in this shape; anything else is replaced, so logs cannot be forged through it. */
export const REQUEST_ID_PATTERN = /^[A-Za-z0-9._-]{8,64}$/;

/** The inbound id when it is well formed, otherwise a fresh UUID. */
export function acceptRequestId(inbound: string | null | undefined): string {
  return typeof inbound === "string" && REQUEST_ID_PATTERN.test(inbound) ? inbound : globalThis.crypto.randomUUID();
}

export type HeaderSource = Headers | Readonly<Record<string, string | readonly string[] | undefined>>;

function header(headers: HeaderSource, name: string): string | null {
  if (typeof (headers as Headers).get === "function") return (headers as Headers).get(name);
  const v = (headers as Readonly<Record<string, string | readonly string[] | undefined>>)[name];
  if (v === undefined) return null;
  return typeof v === "string" ? v : v.join(", ");
}

const IP_SHAPE = /^[0-9A-Fa-f:.]{2,45}$/;

/**
 * The client IP behind `trustedProxyHops` proxies you run: the entry that many places from the right of
 * X-Forwarded-For (each trusted proxy appends the address it saw). With 0 hops the header is ignored and
 * `remoteAddress` is the answer. A spoofed left-most entry is never chosen.
 */
export function clientIp(forwardedFor: string | null, remoteAddress: string | null | undefined, trustedProxyHops: number): string | null {
  const remote = typeof remoteAddress === "string" && IP_SHAPE.test(remoteAddress) ? remoteAddress : null;
  const hops = Number.isInteger(trustedProxyHops) && trustedProxyHops > 0 ? trustedProxyHops : 0;
  if (hops === 0 || forwardedFor === null) return remote;
  const chain = forwardedFor.split(",").map((s) => s.trim()).filter((s) => s.length > 0);
  const candidate = chain[chain.length - hops];
  return candidate !== undefined && IP_SHAPE.test(candidate) ? candidate : null;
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
