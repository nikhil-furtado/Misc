/**
 * The error taxonomy: closed codes, a default HTTP status per code, and the split between `message` (logs only)
 * and `userMessage` (safe to show). Apps add finer reasons with `defineAppErrors` instead of widening the union.
 */
export type ErrorCode =
  | "validation" | "unauthenticated" | "forbidden" | "not_found" | "conflict" | "rate_limited" | "payload_too_large"
  | "unavailable" | "upstream_failed" | "misconfigured" | "precondition_failed" | "unprocessable" | "internal";
export const ERROR_STATUS: Readonly<Record<ErrorCode, number>> = {
  validation: 400, unauthenticated: 401, forbidden: 403, not_found: 404, conflict: 409, precondition_failed: 412,
  payload_too_large: 413, unprocessable: 422, rate_limited: 429, internal: 500, misconfigured: 500, upstream_failed: 502,
  unavailable: 503,
};

const SERVER_FAULT = "Something went wrong on our side.";
/** What a client sees when the thrower gave no userMessage. Never derived from `message`. */
export const DEFAULT_USER_MESSAGE: Readonly<Record<ErrorCode, string>> = {
  validation: "The request is not valid.", unauthenticated: "Please sign in to continue.",
  forbidden: "You do not have access to this.", not_found: "We could not find that.",
  conflict: "That conflicts with the current state. Reload and try again.",
  precondition_failed: "That changed since you loaded it. Reload and try again.",
  payload_too_large: "The request is too large.", unprocessable: "The request could not be processed.",
  rate_limited: "Too many requests. Please wait a moment and try again.",
  upstream_failed: "A service we depend on failed. Please try again.",
  unavailable: "This is not available right now. Please try again later.", internal: SERVER_FAULT, misconfigured: SERVER_FAULT,
};

export interface AppErrorOptions {
  readonly userMessage?: string; // safe to render; defaults to a generic sentence for the code, never to `message`
  readonly status?: number;
  readonly details?: Readonly<Record<string, unknown>>; // client-safe (field names, limits); shown only under 500
  readonly reason?: string; // app-specific reason from defineAppErrors ("entitlement_required")
  readonly retryAfterSeconds?: number; // sent as Retry-After and read by the retry classifier
  readonly cause?: unknown;
}

export class AppError extends Error {
  readonly code: ErrorCode;
  readonly status: number;
  readonly userMessage: string;
  readonly details: Readonly<Record<string, unknown>> | undefined;
  readonly reason: string | undefined;
  readonly retryAfterSeconds: number | undefined;

  constructor(code: ErrorCode, message: string, opts: AppErrorOptions = {}) {
    super(message, opts.cause === undefined ? undefined : { cause: opts.cause });
    this.name = "AppError";
    this.code = code;
    const s = opts.status;
    this.status = s !== undefined && Number.isInteger(s) && s >= 400 && s <= 599 ? s : ERROR_STATUS[code];
    this.userMessage = opts.userMessage ?? DEFAULT_USER_MESSAGE[code];
    this.details = opts.details;
    this.reason = opts.reason;
    this.retryAfterSeconds = opts.retryAfterSeconds;
  }
}
export const isAppError = (err: unknown): err is AppError => err instanceof AppError;
/** An AppError unchanged, a Zod-shaped error as `validation`, anything else `internal` (original kept as cause). */
export function toAppError(err: unknown): AppError {
  if (isAppError(err)) return err;
  const zod = fromZodError(err);
  if (zod) return zod;
  return new AppError("internal", err instanceof Error ? `${err.name}: ${err.message}` : "non-error value thrown", { cause: err });
}

export type AppErrorSpec = { readonly code: ErrorCode; readonly userMessage?: string; readonly status?: number };

/** `const errors = defineAppErrors({ entitlement_required: { code: "forbidden" } }); throw errors.entitlement_required("note")` */
export function defineAppErrors<K extends string>(
  specs: Readonly<Record<K, AppErrorSpec>>,
): Readonly<Record<K, (message: string, opts?: AppErrorOptions) => AppError>> {
  const out = {} as Record<K, (message: string, opts?: AppErrorOptions) => AppError>;
  for (const reason of Object.keys(specs) as K[]) {
    const { code, userMessage, status } = specs[reason];
    const base = { ...(userMessage === undefined ? {} : { userMessage }), ...(status === undefined ? {} : { status }) };
    out[reason] = (message, opts = {}) => new AppError(code, message, { ...base, ...opts, reason });
  }
  return out;
}

const PG_CODES: Readonly<Record<string, ErrorCode>> = { "23505": "conflict", "23503": "conflict", "22P02": "validation", "23514": "unprocessable" };

/** Opt-in: a Postgres error (any driver exposing SQLSTATE as `code`) as an AppError, or null. */
export function mapPgError(err: unknown): AppError | null {
  const sqlstate = codeOf(err);
  const code = sqlstate === undefined ? undefined : PG_CODES[sqlstate];
  if (code === undefined || sqlstate === undefined) return null;
  return new AppError(code, `database constraint ${sqlstate}`, { cause: err, details: { sqlstate } });
}

/** Structural (no import): `validation` with field paths and issue codes only, never the issue messages. */
export function fromZodError(err: unknown): AppError | null {
  if (typeof err !== "object" || err === null || (err as { name?: unknown }).name !== "ZodError") return null;
  const issues = (err as { issues?: unknown }).issues;
  if (!Array.isArray(issues)) return null;
  const fields = issues.slice(0, 50).map((issue: unknown) => {
    const i = (typeof issue === "object" && issue !== null ? issue : {}) as { path?: unknown; code?: unknown };
    const path = Array.isArray(i.path) ? i.path.filter((p) => typeof p === "string" || typeof p === "number").join(".") : "";
    return { path, code: typeof i.code === "string" ? i.code : "invalid" };
  });
  return new AppError("validation", `validation failed on ${fields.length} field(s)`, { cause: err, details: { fields } });
}

/** The string `code` of an error-shaped value (SQLSTATE, errno name, driver code). */
export function codeOf(err: unknown): string | undefined {
  const code = typeof err === "object" && err !== null ? (err as { code?: unknown }).code : undefined;
  return typeof code === "string" ? code : undefined;
}
