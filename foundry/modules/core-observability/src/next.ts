// Next route handlers (Node runtime): one request line per call with the route template you pass, never the URL's
// query, headers or body. Wrap it inside core-errors' withRequestContext so the line carries the request id.
import type { Logger } from "./logger";
import { logRequest } from "./http";

type RouteHandler<A extends unknown[]> = (request: Request, ...rest: A) => Response | Promise<Response>;

/**
 * `export const GET = withRequestContext(withRequestLog(handler, { logger, route: "/api/orders/[id]" }), { report })`.
 * A handler that throws is logged as status 500 and the error is rethrown unchanged
 * for the outer error mapping.
 */
export function withRequestLog<A extends unknown[]>(handler: RouteHandler<A>, opts: { logger: Logger; route: string; now?: () => number }): (request: Request, ...rest: A) => Promise<Response> {
  const now = opts.now ?? (() => performance.now());
  return async (request: Request, ...rest: A): Promise<Response> => {
    const started = now();
    try {
      const res = await handler(request, ...rest);
      logRequest(opts.logger, { method: request.method, route: opts.route, status: res.status, durationMs: now() - started });
      return res;
    } catch (err) {
      logRequest(opts.logger, { method: request.method, route: opts.route, status: 500, durationMs: now() - started });
      throw err;
    }
  };
}
