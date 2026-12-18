// Node-only glue: the AsyncLocalStorage that carries the request context, and Express/Connect-style middleware
// (structural types, no framework import). Never import this from edge middleware: ALS does not exist there.
import { AsyncLocalStorage } from "node:async_hooks";
import { AppError } from "./errors";
import { bodyError, errorResponse, type ErrorReport } from "./http";
import { REQUEST_ID_HEADER, requestContextFromHeaders, type RequestContext } from "./context";

const storage = new AsyncLocalStorage<RequestContext>();

/** Run `fn` inside `ctx`; nested awaits and Promise.all branches all see the same context. */
export const runWithRequestContext = <T>(ctx: RequestContext, fn: () => T): T => storage.run(ctx, fn);
/** The context of the request this code runs in, or undefined (jobs, scripts, tests). */
export const currentRequestContext = (): RequestContext | undefined => storage.getStore();

export function requireRequestContext(): RequestContext {
  const ctx = storage.getStore();
  if (!ctx) throw new AppError("internal", "requireRequestContext called outside a request context");
  return ctx;
}
export const getRequestId = (): string | undefined => storage.getStore()?.requestId;

/** Record who is acting once authentication resolves; audit writers read it from the context. */
export function setActor(actorId: string | null, tenantId: string | null = null): void {
  const ctx = requireRequestContext();
  ctx.actorId = actorId;
  ctx.tenantId = tenantId;
}

/** The request and response fields Express, Connect and plain node:http share. */
export type NodeRequestLike = { readonly headers: HeaderRecord; readonly socket?: { readonly remoteAddress?: string | undefined } | null };
export type NodeResponseLike = { statusCode: number; readonly headersSent: boolean; setHeader(n: string, v: string): unknown; end(b?: string): unknown };
export type Next = (err?: unknown) => void;
type HeaderRecord = Readonly<Record<string, string | readonly string[] | undefined>>;

/** Express/Connect (wire by hand, first): opens the context, echoes x-request-id on the response, runs the rest inside it. */
export function requestContextMiddleware(opts: { trustedProxyHops?: number } = {}) {
  return (req: NodeRequestLike, res: NodeResponseLike, next: Next): void => {
    const remoteAddress = req.socket?.remoteAddress ?? null;
    const ctx = requestContextFromHeaders(req.headers, { trustedProxyHops: opts.trustedProxyHops ?? 0, remoteAddress });
    res.setHeader(REQUEST_ID_HEADER, ctx.requestId);
    storage.run(ctx, () => next());
  };
}

/**
 * The last middleware (four arguments, so Express treats it as an error handler). Malformed and oversize bodies
 * answer 400 and 413; everything else goes through `errorResponse`, so a 5xx never shows its message.
 */
export function errorMiddleware(opts: { report?: ((report: ErrorReport) => void) | undefined } = {}) {
  return (err: unknown, _req: NodeRequestLike, res: NodeResponseLike, next: Next): void => {
    if (res.headersSent) return next(err);
    const out = errorResponse(bodyError(err) ?? err, { requestId: storage.getStore()?.requestId, report: opts.report });
    res.statusCode = out.status;
    for (const [name, value] of Object.entries(out.headers)) res.setHeader(name, value);
    res.end(JSON.stringify(out.body));
  };
}
