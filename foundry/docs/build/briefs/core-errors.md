# Brief: core-errors

Error taxonomy, request context and retry/backoff

| field | value |
|---|---|
| layer | foundation |
| kind | lib |
| track | node |
| tier | A |
| wave | 2 |
| cut | core |
| priority | P0 |
| effort | S |
| weight | 1.5 |
| dest | modules/core-errors |
| size_budget | {"src_lines": 600} |
| also_writes | [] |

Summary: AppError taxonomy with safe HTTP mapping (never echo 5xx detail), AsyncLocalStorage request context with correlation id, retry with backoff and failure classification.

## Dependencies (must already be built; read their AGENT.md or README, import only through exports)

- `foundry-schemas` -> `tools/schema` (tooling/tool)
- `toolchain-root` -> `tools/toolchain` (tooling/tool)

## Deliverables

- modules/core-errors/module.json (manifest per tools/schema/module.schema.json: discover block with capabilities from the closed vocabulary, requires, env, tables, routes, lessons with invariant ids, size budget)
- modules/core-errors/AGENT.md (90 lines or fewer, fixed headings: Use when, Not for, Install, Wire, Gotchas, Verify)
- modules/core-errors/PROVENANCE.md (sources and absorbed candidate ids, plus a Ported tests table: every test file named in this unit's sources is listed as ported (with the new test title) or not portable (with the reason); excluded from copy-in, never copied into apps)
- modules/core-errors/CHANGELOG.md ([security] and [breaking] tags drive foundry upgrade)
- modules/core-errors/src/index.ts (pure public surface: no react or next imports)
- modules/core-errors/src/{server,next}.ts (framework glue only where framework APIs are needed)
- modules/core-errors/test/*.test.ts (vitest; test titles cite invariant ids)

## Acceptance (every item must be demonstrably true; run the commands)

- foundry verify core-errors --strict exits 0 once module-verify and module-verify-runtime exist; until then (Tier A bootstrap) accept on strict tsc, the unit's own tests under TZ=Asia/Kolkata and UTC, and guard-scanners over modules/core-errors. kit-conformance re-runs verify --strict on every Tier A module and sends a failing unit back to its owner
- PROVENANCE.md lists every source test file of this unit as ported or not portable with a reason (check C24); every candidate verification item below maps to a test, a manifest lesson, an AGENT.md gotcha or a recorded not-testable reason
- tsc --noEmit
- vitest: each code maps to its status; AppError.message never appears in a response body
- smoke: a route that throws returns a body with reference and the same reference appears
- tsc --noEmit strict
- vitest: nested async fns and Promise.all branches see the same context
- smoke: Express and Next route example echo x-request-id and a malformed inbound id is replaced
- Vitest table tests for every classification; deterministic schedule with injected random; Retry-After parsing.
- Property test: delay is monotone non-decreasing until cap (no jitter).
- src line count is within the size budget for effort S

## Notes

- Absorbs candidates: error-model, request-context, retry-backoff.
- Interface sketches: [error-model] class AppError(code: ErrorCode, message, {userMessage?, status?, details?, cause?}); ErrorCode union (validation, unauthenticated, forbidden, not_found, conflict, rate_limited, payload_too_large, unavailable, upstream_failed, misconfigured, precondition_failed, unprocessable, internal) || [request-context] runWithRequestContext(ctx, fn); currentRequestContext(): RequestContext | undefined; requireRequestContext(); requestContextFromHeaders(headers, {trustedProxyHops}): RequestContext; withRequestContext(handler) adapters for Next route handlers and Express/Hono middleware; getRequestId() || [retry-backoff] backoffMs(attempt, {baseMs, factor, capMs, jitter:'none'|'full'|'half'}, random?) ; policy({maxAttempts, ...}) -> {next(attempt) -> {retryAt|dead}} ; classify(err) -> {kind:'retryable'|'rate_limited'|'fatal'|'human', retryAfterMs?} ; withRetry(fn, policy, {sleep, random, classify}).
- Lesson L0996 [error-model]: Never echo err.message from 5xx or from unknown throwables; the reference id is the only handle.
- Lesson L0997 [error-model]: Parse errors and oversize bodies need dedicated handlers or they surface as 500s.
- Lesson L0994 [request-context]: ALS is Node-only: Next middleware (edge) cannot use it
- Lesson L0995 [request-context]: Audit rows written inside the request transaction must read the context from ALS, not re-derive IP/UA
- Lesson L0163 [retry-backoff]: 3 attempts were not enough under contention (cohost); presets must be explicit per use.
- Lesson L0164 [retry-backoff]: A missing handler must count as a failed attempt, not an eternal pending row (vep).
- Lesson L0165 [retry-backoff]: Retrying fatal errors burns quota and hides the bug.
- Risk [retry-backoff]: Part of the primary source was assessed from the survey summary and interface, not read line by line in this synthesis; read the code before building.
- Externals (pin each in pins.json, never in the unit): zod (optional adapter)
- Large sources, read only the symbols or files named in the source takes (grep for them); never read these whole and never port more than the unit needs: web-dashboard:server.js (9729 lines, 1 file).
- Tier A bootstrap: `foundry verify` does not exist yet when this unit is built. Accept on strict tsc, the unit's own tests (TZ=Asia/Kolkata and UTC) and guard-scanners over the unit directory; the unit is verified for real when kit-conformance re-runs `foundry verify --strict` over every Tier A module.

## Sources (read-only repositories under /home/user/<repo>; read at the seam, not whole)

- **evntx** (primary): [request-context] runWithRequestContext/currentRequestContext, randomUUID request id, UA capped at 400 chars; the shape audit rows and logs read from.
  - `/home/user/evntx/packages/core/src/request-context.ts`  [30 lines]
  - `/home/user/evntx/packages/core/src/audit.ts`  [124 lines]
- **harness** (primary): [retry-backoff] Failure classification with recovery and failover policy; pure and table-tested.
  - `/home/user/harness/server/brain/failures.ts`  [768 lines]
  - `/home/user/harness/server/engine/errors.ts`  [15 lines]
- **stridez** (primary): [error-model] AppError with a 13-value code enum, default HTTP status per code, safe userMessage separate from the internal message
  - `/home/user/stridez/src/lib/errors.ts`  [114 lines]
- **cohost** (secondary): [error-model] Conventions as helpers: never store or show exception text | [retry-backoff] Backoff 40 ms base, cap 500 ms, half-fixed half-random jitter, injectable sleep and random.
  - `/home/user/cohost/lib/guest/safe-error.ts`  [15 lines]
  - `/home/user/cohost/lib/payments/serialization-retry.ts`  [63 lines]
- **getfit** (secondary): [retry-backoff] QUEUE_BACKOFF {5 min, x2, cap 240 min, 6 attempts}.
  - `/home/user/getfit/src/modules/payments/queue.ts`  [388 lines]
- **vep** (secondary): [retry-backoff] 2000*2^(n-1) schedule and MAX_ATTEMPTS.
  - `/home/user/vep/apps/api/src/modules/integration/outbox.ts`  [94 lines]
- **web-dashboard** (secondary): [error-model] Unknown errors answer a generic body with a short hex reference that is also logged | [request-context] Inbound X-Request-ID is accepted only if it matches a strict charset/length pattern
  - `/home/user/web-dashboard/server.js`  [9729 lines]

## Absorbed candidates (3)

### error-model: Application error taxonomy and safe HTTP errors  [P0/S]

A closed set of error codes with HTTP status mapping, a split between internal message and user-facing message, a public-bounds rule so internals never reach clients

**best_of_breed_reason**:
stridez has the cleanest typed taxonomy with a user-message split; cohost contributes the boundary rule and web-dashboard the reference-id convention. clinicos mixes errors with console logging and echoes messages.

**interface**:
class AppError(code: ErrorCode, message, {userMessage?, status?, details?, cause?}); ErrorCode union (validation, unauthenticated, forbidden, not_found, conflict, rate_limited, payload_too_large, unavailable, upstream_failed, misconfigured, precondition_failed, unprocessable, internal)

**generalization**:
- Keep codes generic (drop domain-specific ones) and let apps extend via a registered map without widening the union silently.
- Unknown errors: log full error through structured-logging with a 8-hex reference
- Add mapPgError for 23505/23503/22P02/23514 and make it opt-in so the module has no pg dependency.

**verification**:
- tsc --noEmit
- vitest: each code maps to its status; AppError.message never appears in a response body
- smoke: a route that throws returns a body with reference and the same reference appears

**lessons**:
- Never echo err.message from 5xx or from unknown throwables; the reference id is the only handle.
- Parse errors and oversize bodies need dedicated handlers or they surface as 500s.

**external**: ["zod (optional adapter)"]

### request-context: Request context (AsyncLocalStorage)  [P0/S]

One AsyncLocalStorage carrying requestId, actor, tenant, client IP and user agent through a request so logs, audit rows, traces and error references all correlate without threading arguments.

**best_of_breed_reason**:
Only evntx has a real ALS context that the audit writer consumes inside the same transaction; web-dashboard adds the validated inbound-id rule. Others thread requestId by hand or not at all.

**interface**:
runWithRequestContext(ctx, fn); currentRequestContext(): RequestContext | undefined; requireRequestContext(); requestContextFromHeaders(headers, {trustedProxyHops}): RequestContext; withRequestContext(handler) adapters for Next route handlers and Express/Hono middleware; getRequestId()

**generalization**:
- Strip tenant/actor specifics: make actor and tenant optional string ids set via setActor() after auth resolves.
- Accept inbound x-request-id only if /^[A-Za-z0-9._-]{8,64}$/; always echo it on the response and in error bodies.
- Take client IP from client-ip-trusted-proxy rather than a raw header; cap UA at 400 chars

**verification**:
- tsc --noEmit strict
- vitest: nested async fns and Promise.all branches see the same context
- smoke: Express and Next route example echo x-request-id and a malformed inbound id is replaced

**lessons**:
- ALS is Node-only: Next middleware (edge) cannot use it
- Audit rows written inside the request transaction must read the context from ALS, not re-derive IP/UA

### retry-backoff: Retry, backoff and failure classification  [P1/S]

One implementation of the delay maths and failure taxonomy that queues, outboxes, serialization retries and HTTP calls share: exponential backoff with cap and jitter, a pure classifier mapping an error to retryable, rate-limited (honour Retry-After), fatal or needs-human, and deterministic injectable time and randomness.

**best_of_breed_reason**:
harness has the classification table; cohost has the injectable-time design and the right jitter; getfit and vep are the same formula with different constants. One module removes four copies.

**interface**:
backoffMs(attempt, {baseMs, factor, capMs, jitter:'none'|'full'|'half'}, random?) ; policy({maxAttempts, ...}) -> {next(attempt) -> {retryAt|dead}} ; classify(err) -> {kind:'retryable'|'rate_limited'|'fatal'|'human', retryAfterMs?} ; withRetry(fn, policy, {sleep, random, classify}).

**generalization**:
- Strip harness model-provider specifics; classification is a rule list the app extends (HTTP status, SQLSTATE, error code).
- Honour Retry-After header seconds or HTTP date.
- Named presets: db-serialization, webhook-delivery, payment-debit, ai-provider.

**verification**:
- Vitest table tests for every classification; deterministic schedule with injected random; Retry-After parsing.
- Property test: delay is monotone non-decreasing until cap (no jitter).

**risks**:
- Part of the primary source was assessed from the survey summary and interface, not read line by line in this synthesis; read the code before building.

**lessons**:
- 3 attempts were not enough under contention (cohost); presets must be explicit per use.
- A missing handler must count as a failed attempt, not an eternal pending row (vep).
- Retrying fatal errors burns quota and hides the bug.


## Ledger lessons mapped to this unit (7)

Every lesson below must end up as: a test whose title cites its invariant id (defect), a mutation probe (security severity), or a mapped place (design: AGENT.md gotcha, recipe or backlog entry). `class_hint` is a heuristic; you decide.

- L0163 [design] (retry-backoff): 3 attempts were not enough under contention (cohost); presets must be explicit per use.
- L0164 [defect] (retry-backoff): A missing handler must count as a failed attempt, not an eternal pending row (vep).
- L0165 [defect] (retry-backoff): Retrying fatal errors burns quota and hides the bug.
- L0994 [defect] (request-context): ALS is Node-only: Next middleware (edge) cannot use it
- L0995 [design] (request-context): Audit rows written inside the request transaction must read the context from ALS, not re-derive IP/UA
- L0996 [defect] (error-model): Never echo err.message from 5xx or from unknown throwables; the reference id is the only handle.
- L0997 [design] (error-model): Parse errors and oversize bodies need dedicated handlers or they surface as 500s.

## Environment variables

Owned by this unit: none
Used (declare `uses_env`, do not own): none
