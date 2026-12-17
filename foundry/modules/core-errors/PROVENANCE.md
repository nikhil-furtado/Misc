# Provenance: core-errors

Never copied into apps (`files.exclude`).

## Sources

- evntx (primary): `packages/core/src/request-context.ts` (ALS context, randomUUID request id, user agent capped at 400), `packages/core/src/audit.ts` (audit rows read ip, user agent and request id from the context; seam `currentRequestContext` only)
- harness (primary): `server/brain/failures.ts` (seam `classifyError`, `BUDGETED`: order of classes, network and 5xx retryable, auth and user input need a person, rate limits honour Retry-After), `server/engine/errors.ts` (status-carrying error); `parseRetryAfter` in `server/brain/quota.ts` was read for the header rule only
- stridez (primary): `src/lib/errors.ts` (AppError with code, default status per code, userMessage split from message)
- cohost (secondary): `lib/guest/safe-error.ts` (log only class and code, never echoed text), `lib/payments/serialization-retry.ts` (40 ms base, 500 ms cap, half-fixed half-random jitter, injectable sleep and random, 8 attempts)
- getfit (secondary): `src/modules/payments/queue.ts` (5 min, x2, cap 240 min, 6 attempts)
- vep (secondary): `apps/api/src/modules/integration/outbox.ts` (2000 * 2^(n-1), MAX_ATTEMPTS 10, a missing handler counts as a failed attempt)
- web-dashboard (secondary): `server.js` (seams: the request-id middleware near line 129, the body-parser error handler near line 236, `errorHandler` near line 9555: 8-hex reference logged and returned, generic body for unexpected errors)
- rolo: not available in this container; not needed by this unit.

## Absorbed candidates

- error-model
- request-context
- retry-backoff

## Ledger lessons

| Ledger | Class | Where |
|---|---|---|
| L0996 | defect | INV-core-errors-1, INV-core-errors-2 (security, probes) |
| L0997 | design | INV-core-errors-9 (made a tested invariant with a probe) and the AGENT.md gotcha on the body-error path |
| L0994 | defect | INV-core-errors-7 (edge-safe main entry; ALS only in `./server`) |
| L0995 | design | INV-core-errors-13 -> AGENT.md#gotchas; `setActor` test in `test/context.test.ts` |
| L0163 | design | INV-core-errors-12 -> AGENT.md#gotchas; `RETRY_PRESETS` with explicit attempts; the eight-racers test |
| L0164 | defect | INV-core-errors-6 |
| L0165 | defect | INV-core-errors-5 (unknown throwables classify fatal; a throwing classifier is fatal too, reason `classifier_failed`) |

INV-core-errors-14 and INV-core-errors-15 (security, probes) are not ledger lessons: they pin INV-core-errors-4's fail-closed default in the two adapters (`withRequestContext`, `requestContextMiddleware`), cited by the same test, because the manifest schema allows one probe per lesson.

Candidate verification items: tsc strict (C07 command in AGENT.md Verify); "each code maps to its status; AppError.message never appears in a response body" -> `test/errors.test.ts` (per-code table) and INV-1; "a route that throws returns a body with reference and the same reference appears" -> `test/smoke.test.ts` (node:http and Next legs); "nested async fns and Promise.all branches see the same context" -> INV-8; "Express and Next route example echo x-request-id and a malformed inbound id is replaced" -> `test/smoke.test.ts`; "table tests for every classification; deterministic schedule with injected random; Retry-After parsing" -> `test/classify.test.ts`, `test/retry.test.ts`; "delay is monotone non-decreasing until cap (no jitter)" -> the property test in `test/retry.test.ts`.

## Ported tests

| Source test | Status | New test title or reason |
|---|---|---|
| cohost `tests/unit/payments-serialization-retry.test.ts` "eight tries in all" | ported | "database serialization: eight tries whose waits together stay under 2.5 s" |
| cohost same file "only a Prisma write conflict / deadlock counts as a serialization failure" | ported | classify table rows "ORM write conflict P2034", "serialization failure 40001", "deadlock 40P01", "ORM unique P2002" |
| cohost same file "the wait grows with each failure, is split between a fixed and a random half, and is capped at 500 ms" | ported | "half jitter: grows, is split between a fixed and a random half, and is capped" |
| cohost same file "the wait never becomes NaN, zero or unbounded, whatever it is given" | ported | "never NaN, zero-ceiling or unbounded, whatever attempt or draw it is given" |
| cohost same file "the waits together stay under 2.5 s ..." | ported | "database serialization: eight tries whose waits together stay under 2.5 s" |
| cohost same file "a transaction that commits the first time is not delayed or repeated" | ported | "a call that succeeds the first time is not delayed or repeated" |
| cohost same file "a conflict is run again after a wait, and the second try sees the winner" | ported | "a serialization failure runs again after a growing wait, and the next try sees the winner" |
| cohost same file "any other error is not retried ..." | ported | "[INV-core-errors-5] a fatal or human failure is never retried: it reaches the caller at once, unchanged" |
| cohost same file "a transaction that keeps conflicting stops after the allowed tries, with the last error" and "the number of tries can be set, and one try means no retry" | ported | "a failure that keeps happening stops after the allowed tries with the last error, no wait after the last" |
| cohost same file "eight payments that all hit the same row ... ALL finish inside the budget" | ported | "eight racers on one row, one committing per round, all finish within the preset; three tries were not enough" |
| cohost `tests/unit/guest-review-rules.test.ts` (the `safeErrorSummary` assertions only) | ported | "keeps the name and code and never the message" (stricter: no message at all); the rest of the file tests review rules, not portable (other domain) |
| getfit `src/modules/payments/queue.test.ts` "starts at five minutes", "doubles", "caps ...", "adds up to under a day ..." | ported | "payment debit: starts at five minutes, doubles, caps at four hours, adds up to under a day" |
| getfit same file: enqueue, settle, decline, dead-letter, staff task, audit and member-copy tests | not portable | they test the payment queue's tables, member copy and staff queue, which belong to the payment and jobs modules; only the backoff maths moved here |
| vep `apps/api/test/outbox-resilience.test.ts` "does not spin forever on an entry whose topic has no handler" | ported | "[INV-core-errors-6] a topic with no handler is a failed attempt that backs off and dies after maxAttempts, never an eternal pending row" |
| vep same file "gives up on an unhandled topic instead of retrying without end" | ported | same INV-6 test (dead after maxAttempts with reason exhausted) |
| vep same file "a handler that ships late still delivers the backlog" | ported | "a handler that ships later still delivers the backlog" |
| vep same file "takes a bounded batch, oldest first, rather than the whole backlog" | not portable | batch selection is a table query; it belongs to jobs-outbox |
| harness `tests/brain/failures.test.ts` "classifyError on real-world messages" (network, 5xx, 401, 429 rows) | ported | classify table rows "ECONNREFUSED", "ENOTFOUND", "HTTP 503", "HTTP 401", "HTTP 429", "fetch failed wrapping a socket error" |
| harness same file: provider prose rows (usage limits, quota wording, context length, crash text, user questions) | not portable | message-text matching of model-provider CLIs; the generic classifier matches codes and statuses, and apps add a `ClassifyRule` for provider prose |
| harness same file "context flags: timeout, signal, validation, HTTP status" | ported | classify rows "timeout signal", "HTTP 502 on response", "HTTP 429" |
| harness same file "failures · recovery (PRD §40 table)" (all recovery tests) | not portable | provider failover, quota buckets, approvals and scheduler slack are product logic outside this unit |
| harness same file "RATE_LIMIT: backs off 1, 2, 4 minutes (or Retry-After), then switches" | ported | "webhook delivery: 2 s doubling ...; model provider: 1, 2, 4 minutes" and "[INV-core-errors-10] a delay is never shorter than Retry-After, and a Retry-After past the limit gives up" |
| evntx `packages/core/test/hardening.test.ts` "FR-S1: audit rows written inside a request carry IP, user agent and request id" | ported | "setActor after authentication is visible to later code in the request (audit writers read it, not the headers)" |
| evntx same file: every other test | not portable | tenant, sign-in, kill-switch and audit-screen behaviour of that product |
| stridez `src/lib/errors.ts` (no source test exists) | new | "code %s maps to its HTTP status" and "closed set: exactly the thirteen codes, each with a default sentence" |
| web-dashboard `server.js` (no unit test exists, only a whole-app smoke script) | new | "a route that throws answers a reference, and the same reference reaches the log with the real error" and "[INV-core-errors-9] a malformed JSON body answers 400 and an oversize one 413, never 500" |
| harness `tests/runtime/api-problem.test.ts` "a default detail is the title; Retry-After is a whole number of at least one second" (the Retry-After half) | ported | "Retry-After is whole delta-seconds of at least one, at most a year, never exponent notation" |
| harness same file "what a handler throws is mapped: ApiError, the engine's HttpError, a bad zod parse, anything else is a plain 500" | ported | "toAppError keeps an AppError and wraps anything else as internal with the cause", "a Zod-shaped error becomes validation with paths and codes, never issue messages" and "[INV-core-errors-2] a 5xx or unknown throwable answers a generic sentence and a reference; the message reaches only the log" |
| harness same file "details are one tidy line, cut at 500 characters, with secrets redacted" | not portable | this module never puts a message or detail text in a 5xx body (INV-1, INV-2), so there is nothing to cut or redact in the answer; secret redaction of log lines belongs to core-observability |
| harness same file: problem+json slugs, type URNs, instance URNs, JSON-pointer field errors, rate-limit policy and quota headers, the limiter, the +-10% Retry-After spread | not portable | RFC 9457 problem documents and rate-limit headers are an API-surface and sec-rate-limit concern; this module's body is `{ error: { code, message, reference } }` |
| stridez `tests/shell/query-provider.test.ts` "never retries a 4xx" | ported | classify table rows "HTTP 404", "HTTP 400", "AppError validation", "AppError conflict" (fatal); deviation: a 429 / `rate_limited` is retried server-side with its Retry-After ("rate limits carry Retry-After ..."), because `withRetry` runs where waiting is allowed |
| stridez same file "retries a transient server or network failure, but not forever" | ported | classify rows "AppError unavailable", "HTTP 503", "fetch failed wrapping a socket error" and "a failure that keeps happening stops after the allowed tries ..."; deviation: a bare `TypeError` is fatal here (a bug), the socket error under `cause` is what makes a fetch failure retryable |
| stridez same file: stale times, refetch on focus, mutation retry off | not portable | client query-cache configuration of a UI shell, not error handling |

## Deviations

- pins.json pins express 5.3.0, fast-check 4.11.0 and @vitest/coverage-v8 5.1.2, but the root devDependencies do not include them, so the in-repo tests cannot import them (tests run offline from the root toolchain). The in-repo "Express" smoke therefore runs the middleware over `node:http` with the Express calling convention and a parser that fails with body-parser's `type` values, and the property test uses a seeded xorshift generator (2,000 parameter sets x 60 attempts) instead of fast-check. The real Express 5.3.0 run (express.json, express.urlencoded with a parameter limit, unsupported charset and content-encoding) and coverage with @vitest/coverage-v8 5.1.2 were done in a temporary prefix outside the repository; see the build report.
- Middleware slot 10 is `requestIdMiddleware(request: Request): Headers` (pure, edge-safe), not the AsyncLocalStorage middleware: Next runs the chain in edge middleware, where ALS does not exist and a context would never reach the route handler (L0994). It only settles a well-formed x-request-id for `NextResponse.next({ request: { headers } })`; `withRequestContext` opens the context in the Node handler with that id. Express apps wire `requestContextMiddleware` by hand.
- `ERROR_CODES`, `DEFAULT_USER_MESSAGE`, `ERROR_STATUS`, `fromZodError`, `codeOf`, `acceptRequestId`, `clientIp`, `normalizeIp`, `sleepMs` stay internal (tested directly) to keep the main entry under the 40-export cap and the source under the 600-line budget; `toAppError` applies the Zod mapping.
- The zod adapter is structural (matches `name === "ZodError"` and `issues`), so no zod import or pin is needed.
- Inbound request id pattern is the brief's `^[A-Za-z0-9._-]{8,64}$` (stricter than one source, which allowed `:` and length 1).
- Lesson L0997 is classed design in the ledger; it is shipped as a tested invariant (INV-9, with a probe) as well as a gotcha.
