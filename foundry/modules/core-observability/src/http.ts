// What a request line may say: method, route template (or the bare path when no template is known), status and
// duration. Never the query string, the fragment, headers or a body: a query carries sign-in codes and keys, and a
// path is cut before its `?` even when a caller passes a full URL by mistake.
import type { Logger } from "./logger";

export interface RequestLine {
  readonly method: string;
  /** The route template (`/orders/:id`); preferred over a raw path because ids in paths fan out log cardinality. */
  readonly route?: string | null;
  /** A raw path or URL, used only when no template is known; its query and fragment are dropped. */
  readonly path?: string | null;
  readonly status: number;
  readonly durationMs: number;
}

const PATH_MAX = 200;

/** The bare path of a path or URL: no scheme, host, query or fragment. */
export function barePath(raw: string): string {
  let p = raw;
  const cut = p.search(/[?#]/);
  if (cut >= 0) p = p.slice(0, cut);
  const scheme = /^[A-Za-z][A-Za-z0-9+.-]{0,30}:\/\/[^/]*/.exec(p);
  if (scheme) p = p.slice(scheme[0].length) || "/";
  return Array.from(p).slice(0, PATH_MAX).join("");
}

export function requestFields(r: RequestLine): { method: string; route: string; status: number; ms: number } {
  const route = typeof r.route === "string" && r.route.length > 0 ? barePath(r.route) : typeof r.path === "string" ? barePath(r.path) : "[unknown]";
  const method = /^[A-Z]{1,10}$/.test(r.method) ? r.method : "OTHER";
  return { method, route, status: Math.trunc(r.status), ms: Math.max(0, Math.round(r.durationMs)) };
}

/** One line per request: error for 5xx, warn for 4xx, info otherwise. */
export function logRequest(logger: Logger, r: RequestLine): void {
  const fields = requestFields(r);
  if (fields.status >= 500) logger.error("request", fields);
  else if (fields.status >= 400) logger.warn("request", fields);
  else logger.info("request", fields);
}
