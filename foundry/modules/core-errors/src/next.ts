// Next.js route-handler glue (Node runtime only: it uses the AsyncLocalStorage in ./server). Wrap a handler once; it gets
// a request context, x-request-id on every response, and safe JSON for anything it throws. Edge middleware must not
// import this file; it uses `requestIdMiddleware` (slot 10) from the main entry.
import { errorResponse, type ErrorReport, type ErrorResponseOptions } from "./http";
import { REQUEST_ID_HEADER, requestContextFromHeaders } from "./context";
import { runWithRequestContext } from "./server";

export interface WithRequestContextOptions {
  readonly trustedProxyHops?: number;
  readonly report?: (report: ErrorReport) => void;
}

/** Turn any thrown value into a JSON Response (5xx and unknown errors answer a generic sentence and a reference). */
export function errorToResponse(err: unknown, opts: ErrorResponseOptions = {}): Response {
  const out = errorResponse(err, opts);
  return new Response(JSON.stringify(out.body), { status: out.status, headers: out.headers });
}

export function withRequestContext<A extends unknown[]>(
  handler: (request: Request, ...rest: A) => Response | Promise<Response>,
  opts: WithRequestContextOptions = {},
): (request: Request, ...rest: A) => Promise<Response> {
  return (request, ...rest) => {
    const ctx = requestContextFromHeaders(request.headers, { trustedProxyHops: opts.trustedProxyHops ?? 0 });
    return runWithRequestContext(ctx, async () => {
      let response: Response;
      try {
        response = await handler(request, ...rest);
      } catch (err) {
        response = errorToResponse(err, { requestId: ctx.requestId, report: opts.report });
      }
      if (response.status === 0) return response; // Response.error() or opaque: cannot be re-wrapped, pass it through
      // A copy, because Response.redirect and fetched responses have immutable headers.
      const headers = new Headers(response.headers);
      headers.set(REQUEST_ID_HEADER, ctx.requestId);
      return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
    });
  };
}
