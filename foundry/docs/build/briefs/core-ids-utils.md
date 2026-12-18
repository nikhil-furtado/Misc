# Brief: core-ids-utils

Prefixed ULIDs, ports/adapters, typed event bus, cache kit

| field | value |
|---|---|
| layer | foundation |
| kind | lib |
| track | node |
| tier | A |
| wave | 2 |
| cut | core |
| priority | P0 |
| effort | M |
| weight | 3.0 |
| dest | modules/core-ids-utils |
| size_budget | {"src_lines": 1500} |
| also_writes | [] |

Summary: Prefixed ULID and deterministic ids, driver selection and AppContext for ports and adapters, TTL/LRU cache with fail-open Redis and versioned keys, typed in-process event bus.

## Dependencies (must already be built; read their AGENT.md or README, import only through exports)

- `foundry-schemas` -> `tools/schema` (tooling/tool)
- `toolchain-root` -> `tools/toolchain` (tooling/tool)

## Deliverables

- modules/core-ids-utils/module.json (manifest per tools/schema/module.schema.json: discover block with capabilities from the closed vocabulary, requires, env, tables, routes, lessons with invariant ids, size budget)
- modules/core-ids-utils/AGENT.md (90 lines or fewer, fixed headings: Use when, Not for, Install, Wire, Gotchas, Verify)
- modules/core-ids-utils/PROVENANCE.md (sources and absorbed candidate ids, plus a Ported tests table: every test file named in this unit's sources is listed as ported (with the new test title) or not portable (with the reason); excluded from copy-in, never copied into apps)
- modules/core-ids-utils/CHANGELOG.md ([security] and [breaking] tags drive foundry upgrade)
- modules/core-ids-utils/src/index.ts (pure public surface: no react or next imports)
- modules/core-ids-utils/src/{server,next}.ts (framework glue only where framework APIs are needed)
- modules/core-ids-utils/test/*.test.ts (vitest; test titles cite invariant ids)

## Acceptance (every item must be demonstrably true; run the commands)

- foundry verify core-ids-utils --strict exits 0 once module-verify and module-verify-runtime exist; until then (Tier A bootstrap) accept on strict tsc, the unit's own tests under TZ=Asia/Kolkata and UTC, and guard-scanners over modules/core-ids-utils. kit-conformance re-runs verify --strict on every Tier A module and sends a failing unit back to its owner
- PROVENANCE.md lists every source test file of this unit as ported or not portable with a reason (check C24); every candidate verification item below maps to a test, a manifest lesson, an AGENT.md gotcha or a recorded not-testable reason
- Vitest: 10k ids unique and lexicographically ordered by time; deterministicId stable across runs; prefix round-trip; clock injection.
- Typecheck that Id<'usr'> is not assignable to Id<'inv'>.
- vitest: missing credentials yields configured=false and no throw
- Contract-test harness: run the same suite against local and stub drivers
- tsc strict; example app boots with zero env vars
- Vitest: TTL expiry with fake timers, LRU eviction, single-flight collapses concurrent loads, Redis down returns loader result.
- Integration test with ioredis-mock. [no container daemon in the build environment: run the Postgres leg through pg-sandbox (real Postgres 16) and the Redis leg against the system redis-server; an S3 driver is checked against a local fake or fixtures and recorded verified-offline; otherwise record verified-partial, never silently pass]
- Vitest: invalid payload rejected, subscriber exception isolated, ring buffer eviction, since(seq) boundaries.
- Typecheck: publish('unknown') fails; payload type inferred.
- Port the 501-line reference-comparison test
- Decode round trip with jsQR in CI for 200 random payloads
- tsc strict
- src line count is within the size budget for effort M

## Notes

- Absorbs candidates: ids-ulid-prefixed, ports-adapters-di, cache-kit, typed-event-bus, qr-svg-encoder.
- Interface sketches: [ids-ulid-prefixed] newId(prefix) -> string; newPublicCode(len?) -> string; deterministicId(prefix, ...parts) -> string; deterministicUuid(namespace, key) -> uuid; parseId(id) -> {prefix, ts}; type Id<P extends string>. || [ports-adapters-di] defineDriver<P>(name, {env:'EMAIL_DRIVER', drivers:{local, ses}, default:'local'}) -> getPort(); interface PortStatus {configured:boolean, driver:string, missing:string[]}; type Result<T> = {ok:true,value:T} | {ok:false,error:string,retryable:boolean}; createAppContext(overrides) -> AppContext; testing: TestClock, Stu… || [cache-kit] defineCache({name, ttlMs, max, version?: () => Promise<string|number>}) -> {get, getOrLoad, invalidate, clear} ; redisCache(url) driver ; withSingleFlight(key, fn). || [typed-event-bus] defineEvents({name: zodSchema}) -> bus ; bus.publish(name, payload) ; bus.subscribe(name, fn) ; bus.since(seq) -> events (ring buffer) ; bus.use(adapter). || [qr-svg-encoder] encodeQr(text, {ecc:'M', minVersion?:number}) -> boolean[][]; qrToSvg(matrix, {size, margin, fg, bg}) -> string; QrImage React component.
- Lesson L0106 [ids-ulid-prefixed]: A hand-rolled 64-bit hash for idempotency keys collided in edubuddy; use SHA-256.
- Lesson L0107 [ids-ulid-prefixed]: Do not use Date.now() slices as document numbers (clinicos); ids are not human numbers, numbering is a separate module.
- Lesson L0486 [ports-adapters-di]: Absent credentials must produce a reported 'not configured' state, never a crash (nitksaa)
- Lesson L0487 [ports-adapters-di]: Result values with retryable flag let the queue decide, exceptions do not
- Lesson L0488 [ports-adapters-di]: Stub adapters need a down toggle to test outage paths (vep)
- Lesson L0489 [ports-adapters-di]: Held-message flush jobs that nobody schedules: pair outbox ports with a runner
- Lesson L0155 [cache-kit]: A cache must never become a dependency: fail open (clinicos).
- Lesson L0156 [cache-kit]: Timers are the wrong invalidation for append-only data; compare a version key (gmblr).
- Lesson L0201 [typed-event-bus]: A throwing subscriber must not break the engine (harness).
- Lesson L0202 [typed-event-bus]: Transient events (token deltas) must not enter the replay buffer.
- Lesson L0495 [qr-svg-encoder]: Always verify against a reference encoder module-for-module; decode-only tests miss mask-selection errors
- Lesson L0496 [qr-svg-encoder]: Keep ticket payloads short (signed token, not full JSON) so the QR stays low-version
- Risk [ports-adapters-di]: Likely overlaps notification-dispatcher and storage modules from other clusters; this candidate is only the shared mechanics
- Risk [ports-adapters-di]: integration-kit (integrations cluster) covers outbound HTTP and provider registry; this module is only driver selection, AppContext, status() and test doubles
- Risk [cache-kit]: Part of the primary source was assessed from the survey summary and interface, not read line by line in this synthesis; read the code before building.
- Risk [typed-event-bus]: Part of the primary source was assessed from the survey summary and interface, not read line by line in this synthesis; read the code before building.
- Externals (pin each in pins.json, never in the unit): ioredis (optional), ulid (optional; a 40-line in-house implementation is fine)
- Split seam if it overruns: (a) ids-ulid-prefixed, ports-adapters-di; (b) cache-kit, typed-event-bus, qr-svg-encoder. (b) uses only (a)'s exported types.
- Tier A bootstrap: `foundry verify` does not exist yet when this unit is built. Accept on strict tsc, the unit's own tests (TZ=Asia/Kolkata and UTC) and guard-scanners over the unit directory; the unit is verified for real when kit-conformance re-runs `foundry verify --strict` over every Tier A module.
- Driver selection (EMAIL_DRIVER, JOBS_DRIVER, STORAGE_DRIVER, REDIS_URL) is owned by comms-email, jobs-queue, storage-kit and sec-rate-limit: this unit ships the generic ports-and-adapters selector taking the chosen driver name as an argument and reads no environment variable.
- Env ownership (docs/synthesis/ENV-OWNERS.json): owns AI_DRIVER.

## Sources (read-only repositories under /home/user/<repo>; read at the seam, not whole)

- **getfit** (primary): [qr-svg-encoder] 586-line encoder and 501-line test comparing every module to a reference
  - `/home/user/getfit/src/modules/access/qr.ts`  [586 lines]
  - `/home/user/getfit/src/modules/access/qr.test.ts`  [501 lines]
- **nitksaa** (primary): [ports-adapters-di] email/storage/ai/jobs/enrichment/verification all share one shape; local driver writes .eml; EmailStatus; bulk guard needs List-Unsubscribe
  - `/home/user/nitksaa/src/lib/email/types.ts`  [65 lines]
  - `/home/user/nitksaa/src/lib/email/send.ts`  [159 lines]
  - `/home/user/nitksaa/src/lib/email/drivers/`  [dir, 2 files, 300 lines]
  - `/home/user/nitksaa/src/lib/storage/types.ts`  [21 lines]
  - `/home/user/nitksaa/src/lib/storage/driver.ts`  [46 lines]
  - `/home/user/nitksaa/src/lib/ai/types.ts`  [172 lines]
  - `/home/user/nitksaa/src/lib/ai/client.ts`  [283 lines]
  - `/home/user/nitksaa/src/lib/enrichment/providers/types.ts`  [301 lines]
- **stridez** (primary): [ids-ulid-prefixed] Prefixed ULID generator with a deterministic variant and a prefix registry; tests for monotonic ordering and prefix parsing. | [cache-kit] Memory TTL LRU with a named TTL registry and a Redis seam.
  - `/home/user/stridez/src/lib/db/ids.ts`  [112 lines]
  - `/home/user/stridez/src/lib/cache.ts`  [111 lines]
- **vep** (primary): [ports-adapters-di] AppContext {db,bus,gateway,erp,notificationSink,clock} plus test helpers TestClock, StubGatewayClient, StubErpAdapter, RecordingNotificationSink | [typed-event-bus] Zod contracts, in-memory bus and SNS/SQS stub seam.
  - `/home/user/vep/apps/api/src/context.ts`  [27 lines]
  - `/home/user/vep/apps/api/src/server.ts`  [63 lines]
  - `/home/user/vep/apps/api/src/modules/integration/erp.ts`  [36 lines]
  - `/home/user/vep/apps/api/src/modules/notifications/service.ts`  [74 lines]
  - `/home/user/vep/apps/api/src/shared/gateway-client.ts`  [222 lines]
  - `/home/user/vep/apps/api/test/helpers.ts`  [276 lines]
  - `/home/user/vep/packages/events/src/bus.ts`  [42 lines]
  - `/home/user/vep/packages/events/src/contracts.ts`  [98 lines]
  - `/home/user/vep/packages/events/src/sqs.ts`  [43 lines]
- **clinicos** (secondary): [cache-kit] Fail-open Redis helper.
  - `/home/user/clinicos/backend/src/config/redis.js`  [83 lines]
- **edubuddy** (secondary): [ids-ulid-prefixed] newPublicCode (unambiguous alphabet) and SHA-256 deterministicId; the documented bug where a hand-rolled 64-bit hash collided.
  - `/home/user/edubuddy/src/lib/id.ts`  [84 lines]
- **gmblr** (secondary): [cache-kit] Per-process LRU invalidated by append-only table row count.
  - `/home/user/gmblr/api/app.py`  [1726 lines]
- **harness** (secondary): [typed-event-bus] Monotonic seq, ring buffer 300, transient types, broken subscriber isolation.
  - `/home/user/harness/server/engine/bus.ts`  [130 lines]
- **isw** (reference): [cache-kit] Change-stamp invalidation across apps.
  - `/home/user/isw/apps/web/lib/site-sync.ts`  [80 lines]
- **picasso** (reference): [ids-ulid-prefixed] deterministicJobId: sha256 shaped as a v5 UUID so it can be a Postgres uuid primary key (used for pg-boss dedupe).
  - `/home/user/picasso/src/lib/jobs/ids.ts`  [24 lines]

## Absorbed candidates (5)

### ids-ulid-prefixed: Prefixed ULID and deterministic ids  [P0/S]

Sortable collision-safe ids: prefixed ULIDs (usr_01H...), short human public codes, and a SHA-256 based deterministic id for idempotent writes. Pure functions, no dependencies beyond node crypto.

**best_of_breed_reason**:
stridez has the cleanest typed prefix API and tests; edubuddy adds public codes and the cryptographic deterministic id (and the collision lesson); picasso's UUID-shaped variant is needed for queue dedupe. All three are small, so they fuse into one module with no loss.

**interface**:
newId(prefix) -> string; newPublicCode(len?) -> string; deterministicId(prefix, ...parts) -> string; deterministicUuid(namespace, key) -> uuid; parseId(id) -> {prefix, ts}; type Id<P extends string>.

**generalization**:
- Replace the hard-coded prefix list with a registry the app extends: definePrefixes({user:'usr', ...}).
- Keep monotonic ULID within the same millisecond; inject a clock and rng for tests.
- Use SHA-256 only for deterministic ids; drop any home-grown hash.
- Document column type: varchar(32) text for prefixed ids, uuid for deterministicUuid.

**verification**:
- Vitest: 10k ids unique and lexicographically ordered by time; deterministicId stable across runs; prefix round-trip; clock injection.
- Typecheck that Id<'usr'> is not assignable to Id<'inv'>.

**lessons**:
- A hand-rolled 64-bit hash for idempotency keys collided in edubuddy; use SHA-256.
- Do not use Date.now() slices as document numbers (clinicos); ids are not human numbers, numbering is a separate module.

**external**: ["ulid (optional; a 40-line in-house implementation is fine)"]

### ports-adapters-di: Ports and adapters: driver selection, AppContext, local twins  [P0/M]

Every external service (email, storage, AI, jobs, ERP, payment gateway, notification sink) is a typed port with a real driver and a zero-credential local twin chosen by an <X>_DRIVER env var, reports isConfigured()/status() for the settings screen, returns Result not throws, and is passed through a single AppContext together with an injectable Clock. Test doubles (TestClock, StubAdapter with down toggle, RecordingSink) ship with it.

**best_of_breed_reason**:
nitksaa proves the pattern five times with a uniform status surface and no-credential local runs (smoke tests run offline); vep adds the AppContext/Clock injection and the recording test doubles, which nitksaa lacks.

**interface**:
defineDriver<P>(name, {env:'EMAIL_DRIVER', drivers:{local, ses}, default:'local'}) -> getPort(); interface PortStatus {configured:boolean, driver:string, missing:string[]}; type Result<T> = {ok:true,value:T} | {ok:false,error:string,retryable:boolean}; createAppContext(overrides) -> AppContext; testing: TestClock, StubAdapter({down}), RecordingSink.

**generalization**:
- Extract the identical selection boilerplate from five directories into defineDriver
- Standardise status() output and render it in one reusable Settings 'Integrations' panel (data only, ui-kit supplies the view)
- Local drivers must be deterministic and write inspectable artefacts to a dev folder
- Env var names listed in a manifest consumed by config-env validation

**verification**:
- vitest: missing credentials yields configured=false and no throw
- Contract-test harness: run the same suite against local and stub drivers
- tsc strict; example app boots with zero env vars

**risks**:
- Likely overlaps notification-dispatcher and storage modules from other clusters; this candidate is only the shared mechanics
- integration-kit (integrations cluster) covers outbound HTTP and provider registry; this module is only driver selection, AppContext, status() and test doubles

**lessons**:
- Absent credentials must produce a reported 'not configured' state, never a crash (nitksaa)
- Result values with retryable flag let the queue decide, exceptions do not
- Stub adapters need a down toggle to test outage paths (vep)
- Held-message flush jobs that nobody schedules: pair outbox ports with a runner

**external**: ["env: EMAIL_DRIVER", "env: STORAGE_DRIVER", "env: AI_DRIVER", "env: JOBS_DRIVER"]

### cache-kit: Cache kit (TTL memory LRU, fail-open Redis, version-keyed)  [P1/S]

Read-through cache with a TTL registry and memory LRU, an optional Redis driver that fails open (a Redis outage is a cache miss, never an outage), single-flight to prevent stampedes, and invalidation by a cheap version key (row count or change stamp) instead of timers.

**best_of_breed_reason**:
stridez has the typed registry; clinicos supplies the fail-open Redis semantics stridez only gestures at; gmblr's version-key invalidation is the cheapest correct strategy for append-only data.

**interface**:
defineCache({name, ttlMs, max, version?: () => Promise<string|number>}) -> {get, getOrLoad, invalidate, clear} ; redisCache(url) driver ; withSingleFlight(key, fn).

**generalization**:
- Introduce a CacheDriver port with memory and redis implementations.
- Add key namespacing by tenant.
- Metrics hooks for hit/miss/fail-open counts.

**verification**:
- Vitest: TTL expiry with fake timers, LRU eviction, single-flight collapses concurrent loads, Redis down returns loader result.
- Integration test with ioredis-mock.

**risks**:
- Part of the primary source was assessed from the survey summary and interface, not read line by line in this synthesis; read the code before building.

**lessons**:
- A cache must never become a dependency: fail open (clinicos).
- Timers are the wrong invalidation for append-only data; compare a version key (gmblr).

**external**: ["ioredis (optional)", "env: REDIS_URL"]

### typed-event-bus: Typed in-process event bus  [P1/S]

A zod-typed event contract registry with an in-memory bus: publish validates, subscribers are isolated (one failing subscriber never breaks the publisher), monotonic sequence and a bounded ring buffer for replay, transient event types that are not persisted, and an adapter seam for an external broker.

**best_of_breed_reason**:
vep gives typed contracts; harness gives sequence numbers and replay buffer that SSE needs. Fusing them makes one bus that serves both domain events and streaming.

**interface**:
defineEvents({name: zodSchema}) -> bus ; bus.publish(name, payload) ; bus.subscribe(name, fn) ; bus.since(seq) -> events (ring buffer) ; bus.use(adapter).

**generalization**:
- Remove SNS specifics; adapter interface only.
- Optional persistence adapter writing to outbox-core.

**verification**:
- Vitest: invalid payload rejected, subscriber exception isolated, ring buffer eviction, since(seq) boundaries.
- Typecheck: publish('unknown') fails; payload type inferred.

**risks**:
- Part of the primary source was assessed from the survey summary and interface, not read line by line in this synthesis; read the code before building.

**lessons**:
- A throwing subscriber must not break the engine (harness).
- Transient events (token deltas) must not enter the replay buffer.

### qr-svg-encoder: Zero-dependency QR encoder to SVG  [P1/S]

ISO 18004 QR encoder producing SVG with no dependencies, verified module-for-module against a reference encoder; used for membership passes, tickets and check-in codes.

**best_of_breed_reason**:
Only encoder in the portfolio; tests compare against a reference encoder rather than only checking it decodes.

**interface**:
encodeQr(text, {ecc:'M', minVersion?:number}) -> boolean[][]; qrToSvg(matrix, {size, margin, fg, bg}) -> string; QrImage React component.

**generalization**:
- Add byte/alnum/numeric mode selection tests for UTF-8
- Expose ecc levels L/M/Q/H
- Add Python port is not needed; call via service when required

**verification**:
- Port the 501-line reference-comparison test
- Decode round trip with jsQR in CI for 200 random payloads
- tsc strict

**lessons**:
- Always verify against a reference encoder module-for-module; decode-only tests miss mask-selection errors
- Keep ticket payloads short (signed token, not full JSON) so the QR stays low-version


## Ledger lessons mapped to this unit (12)

Every lesson below must end up as: a test whose title cites its invariant id (defect), a mutation probe (security severity), or a mapped place (design: AGENT.md gotcha, recipe or backlog entry). `class_hint` is a heuristic; you decide.

- L0106 [design] (ids-ulid-prefixed): A hand-rolled 64-bit hash for idempotency keys collided in edubuddy; use SHA-256.
- L0107 [defect] (ids-ulid-prefixed): Do not use Date.now() slices as document numbers (clinicos); ids are not human numbers, numbering is a separate module.
- L0155 [defect] (cache-kit): A cache must never become a dependency: fail open (clinicos).
- L0156 [defect] (cache-kit): Timers are the wrong invalidation for append-only data; compare a version key (gmblr).
- L0201 [defect] (typed-event-bus): A throwing subscriber must not break the engine (harness).
- L0202 [defect] (typed-event-bus): Transient events (token deltas) must not enter the replay buffer.
- L0486 [defect] (ports-adapters-di): Absent credentials must produce a reported 'not configured' state, never a crash (nitksaa)
- L0487 [defect] (ports-adapters-di): Result values with retryable flag let the queue decide, exceptions do not
- L0488 [design] (ports-adapters-di): Stub adapters need a down toggle to test outage paths (vep)
- L0489 [design] (ports-adapters-di): Held-message flush jobs that nobody schedules: pair outbox ports with a runner
- L0495 [design] (qr-svg-encoder): Always verify against a reference encoder module-for-module; decode-only tests miss mask-selection errors
- L0496 [design] (qr-svg-encoder): Keep ticket payloads short (signed token, not full JSON) so the QR stays low-version

## Environment variables

Owned by this unit: AI_DRIVER
Used (declare `uses_env`, do not own): none
Names the sources read (plan): ["AI_DRIVER"]
