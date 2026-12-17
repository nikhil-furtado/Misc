// Pure, edge-safe public surface. The AsyncLocalStorage context and Express glue are in ./server, Next glue in ./next.
export { AppError, isAppError, toAppError, defineAppErrors, mapPgError } from "./errors";
export type { ErrorCode, AppErrorOptions } from "./errors";
export { errorResponse, bodyError, readJsonBody } from "./http";
export type { ErrorReport } from "./http";
export { classify, classifier, DEFAULT_RULES, MissingHandlerError, parseRetryAfter, errorSummary } from "./classify";
export type { Classification, ClassifyRule, FailureKind } from "./classify";
export { backoffMs, retryPolicy, RETRY_PRESETS, withRetry, settleAttempt } from "./retry";
export type { RetryPolicy, RetryPolicyOptions, RetryRuntime, Settlement } from "./retry";
export { requestContextFromHeaders, requestIdMiddleware, REQUEST_ID_HEADER } from "./context";
export type { RequestContext } from "./context";
