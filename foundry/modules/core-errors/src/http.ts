// The one place an error becomes an HTTP answer. The body carries `userMessage` (never `message`) and a short reference;
// a 5xx hides details. `report` receives the original error and the same reference, for the log.
import { AppError, toAppError, type ErrorCode } from "./errors";

export interface ErrorBody {
  readonly error: { code: ErrorCode; message: string; reference: string; requestId?: string; reason?: string; details?: Readonly<Record<string, unknown>> };
}
/** What the log sink receives: the original throwable (log only) and the body's reference. */
export type ErrorReport = { readonly reference: string; readonly requestId: string | undefined; readonly status: number; readonly code: ErrorCode; readonly error: unknown };
export interface ErrorResponseOptions {
  readonly requestId?: string | undefined;
  readonly report?: ((report: ErrorReport) => void) | undefined; // wire core-observability here
  readonly reference?: string; // injectable for tests; default 8 hex characters from the CSPRNG
}

export function newReference(): string {
  const bytes = globalThis.crypto.getRandomValues(new Uint8Array(4));
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

/** Status, JSON body and headers for any thrown value. */
export function errorResponse(err: unknown, opts: ErrorResponseOptions = {}): { status: number; body: ErrorBody; headers: Record<string, string>; reference: string } {
  const e = toAppError(err);
  const reference = opts.reference ?? newReference();
  const { requestId } = opts;
  const body: ErrorBody = {
    error: {
      code: e.code,
      message: e.userMessage,
      reference,
      ...(requestId === undefined ? {} : { requestId }),
      ...(e.reason === undefined ? {} : { reason: e.reason }),
      ...(e.status >= 500 || e.details === undefined ? {} : { details: e.details }),
    },
  };
  const headers: Record<string, string> = { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" };
  if (requestId !== undefined) headers["x-request-id"] = requestId;
  const retry = e.retryAfterSeconds;
  // Whole delta-seconds from 1 up to a year: never "0", a fraction or exponent notation.
  if (retry !== undefined && Number.isFinite(retry) && retry >= 0) headers["retry-after"] = String(Math.min(31_536_000, Math.max(1, Math.ceil(retry))));
  // A failing log sink must not turn an error answer into a crash.
  try { opts.report?.({ reference, requestId, status: e.status, code: e.code, error: err }); } catch { /* ignored */ }
  return { status: e.status, body, headers, reference };
}

/**
 * Body-parser failures as client errors, never a 500: malformed JSON 400, oversize 413, any other exposed 4xx parser
 * error (`type` string, `expose` true: too many parameters, unsupported charset or encoding) with its status. Null otherwise.
 */
export function bodyError(err: unknown): AppError | null {
  if (err instanceof AppError) return err.code === "validation" || err.code === "payload_too_large" ? err : null;
  const { type, status, expose } = (typeof err === "object" && err !== null ? err : {}) as { type?: unknown; status?: unknown; expose?: unknown };
  if (type === "entity.parse.failed") return malformed(err);
  const exposed4xx = typeof type === "string" && expose === true && typeof status === "number" && Number.isInteger(status) && status >= 400 && status <= 499;
  if (type === "entity.too.large" || (exposed4xx && status === 413)) return new AppError("payload_too_large", "request body over the limit", { cause: err });
  return exposed4xx ? new AppError("validation", `request body refused: ${type.slice(0, 40)}`, { status, cause: err }) : null;
}
const malformed = (cause: unknown): AppError =>
  new AppError("validation", "request body is not valid JSON", { userMessage: "The request body is not valid JSON.", cause });
/** A Web `Request` body as JSON, capped at `limitBytes` (declared and streamed). Throws 413 or 400 AppErrors. */
export async function readJsonBody(request: Request, limitBytes = 256 * 1024): Promise<unknown> {
  const tooLarge = new AppError("payload_too_large", `request body over ${limitBytes} bytes`, { details: { limitBytes } });
  if (Number(request.headers.get("content-length") ?? "0") > limitBytes) throw tooLarge;
  if (request.bodyUsed || request.body?.locked) throw new AppError("internal", "readJsonBody: the request body was already read");
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let [total, text] = [0, ""];
  let reader: ReadableStreamDefaultReader<Uint8Array> | undefined;
  try {
    reader = request.body?.getReader();
    for (let r = await reader?.read(); reader && r && !r.done; r = await reader.read()) {
      total += r.value.byteLength;
      if (total > limitBytes) {
        await reader.cancel().catch(() => undefined);
        throw tooLarge;
      }
      text += decoder.decode(r.value, { stream: true });
    }
    return JSON.parse(text + decoder.decode()) as unknown;
  } catch (cause) {
    if (cause === tooLarge) throw tooLarge;
    throw malformed(cause);
  }
}
