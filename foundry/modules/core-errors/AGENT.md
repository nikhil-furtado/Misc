# core-errors

## Use when
Any server code that throws, answers HTTP errors, logs per request or retries something. One closed error taxonomy with a safe HTTP mapping (a 5xx never shows its message; every answer carries a short reference that the log sink also gets), a per-request context (request id, IP, user agent, actor) carried by AsyncLocalStorage, and one backoff and failure classifier shared by transactions, webhooks, outbox rows and upstream calls.
- If you need "throw a 404/409/429 the client can read", use `AppError`.
- If you need "retry this only when it is worth retrying", use `withRetry` with a preset or `settleAttempt` for queue rows.

## Not for
- Writing log lines: wire `errorResponse`'s `report` to core-observability; this module never logs.
- Durable queues and outbox tables (jobs-queue, jobs-outbox): they call `settleAttempt`, they are not replaced by it.
- Throttling inbound traffic (sec-rate-limit); form-level validation copy (the forms module).
- Edge middleware context: ALS does not exist on the edge. There, use `requestIdMiddleware` or `requestContextFromHeaders` only.

## Install
`foundry add core-errors` (no env names, no tables, no packages).

## Wire
```ts
// Next: slot 10 of the generated chain is requestIdMiddleware (edge-safe); src/middleware.ts forwards its headers
return NextResponse.next({ request: { headers: requestIdMiddleware(request) } });
export const GET = withRequestContext(handler, { report });           // "./next", per route handler: same id
// Express (wired by hand, not through the chain):
app.use(requestContextMiddleware({ trustedProxyHops: 1 }));          // "./server", first, before routes
app.use(errorMiddleware({ report: (r) => log.error(r) }));           // "./server", last, after routes
```
Main entry (pure, edge-safe):
- `new AppError(code: ErrorCode, message, { userMessage?, status?, details?, reason?, retryAfterSeconds?, cause? }: AppErrorOptions)`
- `ErrorCode`: validation 400, unauthenticated 401, forbidden 403, not_found 404, conflict 409, precondition_failed 412, payload_too_large 413, unprocessable 422, rate_limited 429, internal 500, misconfigured 500, upstream_failed 502, unavailable 503
- `isAppError(e)`, `toAppError(e): AppError` (unknown -> internal, Zod-shaped -> validation), `mapPgError(e): AppError | null` (23505, 23503, 22P02, 23514)
- `defineAppErrors({ reason: { code, userMessage?, status? } })` -> factories that set `reason` without widening `ErrorCode`
- `errorResponse(err, { requestId?, report?, reference? }) -> { status, body, headers, reference }`; `ErrorReport` is what `report` receives
- `bodyError(err): AppError | null` (body-parser: malformed 400, oversize 413, other exposed 4xx with its status); `readJsonBody(request, limitBytes = 262144)` (throws 400/413)
- `classify(err, nowMs?) -> Classification { kind: FailureKind, reason, retryAfterMs? }`; `FailureKind` = retryable | rate_limited | fatal | human
- `classifier([myRule: ClassifyRule, ...DEFAULT_RULES])`; `MissingHandlerError(topic)`; `parseRetryAfter(value, nowMs): ms | null`; `errorSummary(err)` (name + code, never message)
- `backoffMs(failedAttempt, { baseMs, capMs, factor?, jitter? }, random?)`; `retryPolicy(opts: RetryPolicyOptions): RetryPolicy` with `.next(failedAttempt, nowMs, { random?, retryAfterMs? })`
- `RETRY_PRESETS.dbSerialization | webhookDelivery | paymentDebit | aiProvider`
- `withRetry(fn(attempt), policy, rt?: RetryRuntime { sleep?, random?, now?, classify?, onRetry? })`
- `settleAttempt(handlers, { topic, payload, attemptsMade }, policy, rt?) -> Settlement` (done | retry with retryAt | dead with reason: fatal, human, classifier_failed, exhausted, retry_after_too_long)
- `requestContextFromHeaders(headers, { trustedProxyHops?, remoteAddress? }): RequestContext`; `REQUEST_ID_HEADER` = "x-request-id"
- `requestIdMiddleware(request: Request): Headers` (middleware slot 10): the request headers with a well-formed x-request-id

`./server` (Node): `runWithRequestContext(ctx, fn)`, `currentRequestContext()`, `requireRequestContext()`, `getRequestId()`, `setActor(actorId, tenantId?)`, `requestContextMiddleware(opts)`, `errorMiddleware(opts)`. `./next` (Node runtime): `withRequestContext(handler, opts)`, `errorToResponse(err, opts)`.

## Gotchas
- Never put a secret, a path or user data in `userMessage`; `message` is free to hold detail because it only reaches `report`. A 5xx shows `userMessage` only when you set one deliberately.
- The reference is the only handle a user has: always wire `report`, or a 5xx is untraceable.
- Install the body-error path: in Express put `errorMiddleware` last (it turns parser errors into 400/413); in route handlers read bodies with `readJsonBody`, never `await request.json()` unbounded.
- Edge middleware (Next `middleware.ts`) must not import `./server` or `./next`: slot 10 is `requestIdMiddleware` from the main entry, which only settles the id; the context opens in the Node route handler with `withRequestContext`, which reads that id. An ALS context opened in middleware would never reach the handler.
- Audit rows written inside the request read ip, userAgent, requestId and actor from `requireRequestContext()`; never re-derive them from headers in the service (they would disagree with the log).
- Call `setActor` right after authentication resolves; jobs and scripts run without a context (`currentRequestContext()` is undefined), so audit code must accept that.
- `trustedProxyHops` is the number of proxies you run, never "trust everything"; with 0 the forwarding header is ignored. Next route handlers get no socket address, so the IP is null unless hops are set.
- `maxAttempts` has no default on purpose: pick it per use or spread a preset. A burst of N writers on one row can need N rounds (three tries were not enough); `dbSerialization` allows 8.
- Unknown throwables classify as fatal: a retry would burn quota and hide the bug. Add a `ClassifyRule` for a provider's own transient error instead of retrying everything. A rule that throws makes the failure fatal (`classifier_failed`); `withRetry` rethrows the original error.
- A Retry-After longer than `maxRetryAfterMs` (default 15 minutes, must be finite) gives up rather than holding a request; park the job instead. A NaN or negative hint is ignored.
- Client IPs are parsed (IPv4 dotted quad or IPv6, port and brackets stripped); anything else is null, never a raw header value.
- Queue workers: call `settleAttempt` for every row, including topics with no handler, and store `error` (name and code), never the exception text.
- Randomness defaults to `crypto.getRandomValues`; inject `random` and `sleep` in tests, never `Math.random`.

## Verify
```
foundry verify core-errors --strict
npx tsc -p tools/toolchain/tsconfig.root.json --noEmit
TZ=Asia/Kolkata npx vitest run modules/core-errors && TZ=UTC FOUNDRY_TEST_SHUFFLE=7 npx vitest run modules/core-errors
node tools/scanners/guard.mjs modules/core-errors --copy-set --layer foundation --kind lib
```
Green: every command exits 0; the smoke tests start a loopback server on an ephemeral port and close it.
