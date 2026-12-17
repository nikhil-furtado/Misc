# Brief: core-observability

Structured logging with redaction at the emit boundary

| field | value |
|---|---|
| layer | foundation |
| kind | lib |
| track | node |
| tier | A |
| wave | 3 |
| cut | core |
| priority | P0 |
| effort | M |
| weight | 2.0 |
| dest | modules/core-observability |
| size_budget | {"src_lines": 1500} |
| also_writes | [] |

Summary: JSON logger that redacts by key shape and learned secret values at the emit boundary, request-context aware, no console.* in module code.

## Dependencies (must already be built; read their AGENT.md or README, import only through exports)

- `core-errors` -> `modules/core-errors` (foundation/lib)
- `foundry-schemas` -> `tools/schema` (tooling/tool)
- `toolchain-root` -> `tools/toolchain` (tooling/tool)

## Deliverables

- modules/core-observability/module.json (manifest per tools/schema/module.schema.json: discover block with capabilities from the closed vocabulary, requires, env, tables, routes, lessons with invariant ids, size budget)
- modules/core-observability/AGENT.md (90 lines or fewer, fixed headings: Use when, Not for, Install, Wire, Gotchas, Verify)
- modules/core-observability/PROVENANCE.md (sources and absorbed candidate ids, plus a Ported tests table: every test file named in this unit's sources is listed as ported (with the new test title) or not portable (with the reason); excluded from copy-in, never copied into apps)
- modules/core-observability/CHANGELOG.md ([security] and [breaking] tags drive foundry upgrade)
- modules/core-observability/src/index.ts (pure public surface: no react or next imports)
- modules/core-observability/src/{server,next}.ts (framework glue only where framework APIs are needed)
- modules/core-observability/test/*.test.ts (vitest; test titles cite invariant ids)

## Acceptance (every item must be demonstrably true; run the commands)

- foundry verify core-observability --strict exits 0 once module-verify and module-verify-runtime exist; until then (Tier A bootstrap) accept on strict tsc, the unit's own tests under TZ=Asia/Kolkata and UTC, and guard-scanners over modules/core-observability. kit-conformance re-runs verify --strict on every Tier A module and sends a failing unit back to its owner
- PROVENANCE.md lists every source test file of this unit as ported or not portable with a reason (check C24); every candidate verification item below maps to a test, a manifest lesson, an AGENT.md gotcha or a recorded not-testable reason
- tsc --noEmit
- vitest: secrets in message, fields, nested objects and Error causes never reach the sink
- smoke: node script sends SIGTERM to an http server with an in-flight request and asserts drain
- vitest: table-driven leak tests for each shape, nested Error.cause, Map/Set, circular refs
- bench: ReDoS guard test passes on adversarial input
- src line count is within the size budget for effort M

## Notes

- Absorbs candidates: structured-logging, secret-redaction.
- Interface sketches: [structured-logging] createLogger({service, level?, sink?, redact?}): Logger; logger.child({scope}); log.debug|info|warn|error(msg, fields?) / log.error(msg, err, fields); setLogSink(fn)/captureLogs() for tests; installProcessHandlers({logger, exitOnFatal}) || [secret-redaction] redactText(s, opts?): string; redactDeep<T>(v, opts?): T; rememberSecret(value, {label?}); forgetSecret(value); clearSecrets(); isSensitiveKey(key): boolean; containsCredentialShape(s): boolean; assertNoLeak(output, secrets[]) test helper; createRedactor({detectors, extraKeys, personal}).
- Lesson L0998 [structured-logging]: Redact at the sink boundary, not at call sites: call-site discipline always fails.
- Lesson L0999 [structured-logging]: Log error.name and a reference, not the message of an arbitrary upstream error.
- Lesson L1000 [secret-redaction]: Shape matching alone misses unknown shapes; learn secrets by value too.
- Lesson L1001 [secret-redaction]: Idempotence matters because logs get redacted again by the transport.
- Tier A bootstrap: `foundry verify` does not exist yet when this unit is built. Accept on strict tsc, the unit's own tests (TZ=Asia/Kolkata and UTC) and guard-scanners over the unit directory; the unit is verified for real when kit-conformance re-runs `foundry verify --strict` over every Tier A module.
- Env ownership (docs/synthesis/ENV-OWNERS.json): owns LOG_LEVEL.

## Sources (read-only repositories under /home/user/<repo>; read at the seam, not whole)

- **picasso** (primary): [structured-logging] logger.ts: JSON-line output, scoped child loggers, redaction applied at emit, setLogSink for tests, LOG_LEVEL; instrumentation register() that logs env problems at boot. | [secret-redaction] redaction.ts: ordered DETECTORS (url query credentials, labelled credentials keeping the label, JWT/bearer/provider shapes), idempotent [redacted:Nchars] placeholder
  - `/home/user/picasso/src/lib/observability/logger.ts`  [106 lines]
  - `/home/user/picasso/src/lib/observability/trace.ts`  [166 lines]
  - `/home/user/picasso/src/lib/crypto/redaction.ts`  [373 lines]
  - `/home/user/picasso/src/lib/observability/redaction.ts`  [162 lines]
- **gmblr** (secondary): [structured-logging] Log hygiene: only error.name, never query strings or bodies; SIGTERM drains with a 10 s force-exit
  - `/home/user/gmblr/server.mjs`  [702 lines]
- **harness** (secondary): [structured-logging] Bounded in-memory problem ring (200 entries) and a diagnostics report that is safe to paste | [secret-redaction] Learned-secret registry (rememberSecret/trackSecrets/redactKnown): every secret loaded from the secret
  - `/home/user/harness/server/problems.ts`  [115 lines]
  - `/home/user/harness/server/redact.ts`  [161 lines]

## Absorbed candidates (2)

### structured-logging: Structured JSON logging with redaction at emit  [P0/M]

A small JSON-line logger (scoped children, level control, redaction at the emit boundary, swappable sink for tests) plus process lifecycle helpers (uncaughtException, graceful SIGTERM drain)

**best_of_breed_reason**:
picasso is the only TS logger that redacts at the emit boundary and is testable through a sink; gmblr's hygiene rules and harness's problem ring fill the operational gaps. clinicos' winston setup leaks raw error objects.

**interface**:
createLogger({service, level?, sink?, redact?}): Logger; logger.child({scope}); log.debug|info|warn|error(msg, fields?) / log.error(msg, err, fields); setLogSink(fn)/captureLogs() for tests; installProcessHandlers({logger, exitOnFatal})

**generalization**:
- Pull request id/actor/tenant automatically from request-context; every line carries service, level, ts, requestId.
- Default redactor is secret-redaction's redactDeep; errors serialise
- Never log URL query strings, bodies, headers; log route templates not raw paths.

**verification**:
- tsc --noEmit
- vitest: secrets in message, fields, nested objects and Error causes never reach the sink
- smoke: node script sends SIGTERM to an http server with an in-flight request and asserts drain

**lessons**:
- Redact at the sink boundary, not at call sites: call-site discipline always fails.
- Log error.name and a reference, not the message of an arbitrary upstream error.

**external**: ["env: LOG_LEVEL, LOG_STACKS, SERVICE_NAME"]

### secret-redaction: Secret redaction engine (shapes, keys, learned values)  [P0/M]

One redaction engine used by logs, error reports, Sentry scrubbing, audit diffs and API responses: ordered shape detectors, word-based sensitive-key detection, a structural walker

**best_of_breed_reason**:
picasso's structural walker and key-word logic is the most correct (it does not blank gate_key or model_key); harness adds the by-value registry that catches secrets of unknown shape. Fused, they cover both failure modes.

**interface**:
redactText(s, opts?): string; redactDeep<T>(v, opts?): T; rememberSecret(value, {label?}); forgetSecret(value); clearSecrets(); isSensitiveKey(key): boolean; containsCredentialShape(s): boolean; assertNoLeak(output, secrets[]) test helper; createRedactor({detectors, extraKeys, personal}).

**generalization**:
- Keep placeholder format [redacted:Nchars] (idempotent: redacting twice is a no-op, and it reveals only length class).
- Take the harness registry with a cap and minimum length (short values would redact common words) and an env-secret loader
- Provider shape table is data, not code, so apps add their own shapes

**verification**:
- tsc --noEmit
- vitest: table-driven leak tests for each shape, nested Error.cause, Map/Set, circular refs
- bench: ReDoS guard test passes on adversarial input

**lessons**:
- Shape matching alone misses unknown shapes; learn secrets by value too.
- Idempotence matters because logs get redacted again by the transport.


## Ledger lessons mapped to this unit (4)

Every lesson below must end up as: a test whose title cites its invariant id (defect), a mutation probe (security severity), or a mapped place (design: AGENT.md gotcha, recipe or backlog entry). `class_hint` is a heuristic; you decide.

- L0998 [defect] (structured-logging): Redact at the sink boundary, not at call sites: call-site discipline always fails.
- L0999 [design] (structured-logging): Log error.name and a reference, not the message of an arbitrary upstream error.
- L1000 [design] (secret-redaction): Shape matching alone misses unknown shapes; learn secrets by value too.
- L1001 [design] (secret-redaction): Idempotence matters because logs get redacted again by the transport.

## Environment variables

Owned by this unit: LOG_LEVEL
Used (declare `uses_env`, do not own): none
Names the sources read (plan): ["LOG_LEVEL"]
