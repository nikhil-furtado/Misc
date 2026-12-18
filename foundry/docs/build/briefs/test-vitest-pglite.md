# Brief: test-vitest-pglite

Vitest + PGlite / real-Postgres test world and Node test kit

| field | value |
|---|---|
| layer | tooling |
| kind | lib |
| track | node |
| tier | A |
| wave | 5 |
| cut | core |
| priority | P0 |
| effort | M |
| weight | 3.0 |
| dest | modules/test-vitest-pglite |
| size_budget | {"src_lines": 1500} |
| also_writes | [] |

Summary: Test world for DB modules: PGlite twin by default, real Postgres via FOUNDRY_PG_URL, per-test schema isolation, deterministic clock, network guard that fails any non-localhost fetch/socket, node:test helpers with tmp cleanup.

## Dependencies (must already be built; read their AGENT.md or README, import only through exports)

- `core-config-env` -> `modules/core-config-env` (foundation/lib)
- `foundry-schemas` -> `tools/schema` (tooling/tool)
- `toolchain-root` -> `tools/toolchain` (tooling/tool)
- `pg-sandbox` -> `tools/pg-sandbox` (tooling/tool)

## Deliverables

- modules/test-vitest-pglite/module.json (manifest per tools/schema/module.schema.json: discover block with capabilities from the closed vocabulary, requires, env, tables, routes, lessons with invariant ids, size budget)
- modules/test-vitest-pglite/AGENT.md (90 lines or fewer, fixed headings: Use when, Not for, Install, Wire, Gotchas, Verify)
- modules/test-vitest-pglite/PROVENANCE.md (sources and absorbed candidate ids, plus a Ported tests table: every test file named in this unit's sources is listed as ported (with the new test title) or not portable (with the reason); excluded from copy-in, never copied into apps)
- modules/test-vitest-pglite/CHANGELOG.md ([security] and [breaking] tags drive foundry upgrade)
- modules/test-vitest-pglite/src/index.ts (pure public surface: no react or next imports)
- modules/test-vitest-pglite/src/{server,next}.ts (framework glue only where framework APIs are needed)
- modules/test-vitest-pglite/test/*.test.ts (vitest; test titles cite invariant ids)
- modules/test-vitest-pglite/migrations/*.sql (append-only, sha256 checksummed by db-migrate)
- modules/test-vitest-pglite/test/pg/*.test.ts (real Postgres 16 leg through pg-sandbox, postgres-js driver)

## Acceptance (every item must be demonstrably true; run the commands)

- Same test file runs against PGlite and against pg-sandbox Postgres and passes on both
- A test that opens a non-localhost socket fails with a network-guard error

## Notes

- Dual-driver parity: a suite green on PGlite only proves the PGlite path; modules that own SQL semantics (RLS, advisory locks, SKIP LOCKED) declare needs: postgres16 and run the real-Postgres leg too.
- Absorbs candidates: vitest-pglite-kit, test-kit-node, seeded-data-rng.
- Interface sketches: [vitest-pglite-kit] createTestDb({mode:'pglite'|'postgres', migrationsDir, tables}) -> {db, reset(), close()}; assertTestDatabase(url); defineWorld(factories) -> makeWorld(overrides); vitestBase({coverage}) config; DB_MODE env. || [test-kit-node] installTmpCleanup(); tempDir(prefix); ManualClock(now).tick(ms); callRoute(handler, {method, url, headers, body, cookies}) -> Response; CookieJar; runWithTz(['UTC','Asia/Kolkata'], suite); startFakeHttp(routes). || [seeded-data-rng] makeRand(seed, ...parts) -> Rand; rand.fork(name); daysAgo(n, now); seedAll({modules, seed, now}); defineSeeder({id, after:[...], run(ctx)}); insertChunked.
- Lesson L1078 [vitest-pglite-kit]: Refuse to reset a database that is not named like a test one.
- Lesson L1079 [vitest-pglite-kit]: PGlite lacks some extensions/locking: keep a real-Postgres mode.
- Lesson L1084 [test-kit-node]: Clean temp dirs at process end or CI disks fill.
- Lesson L1085 [test-kit-node]: Inject the clock; never sleep in tests.
- Lesson L1099 [seeded-data-rng]: Named streams keep data stable when schemas grow.
- Lesson L1100 [seeded-data-rng]: Seed through real services so ledger and audit rows are valid.
- Externals (pin each in pins.json, never in the unit): @electric-sql/pglite, drizzle-orm (adapter optional), tsx, vitest
- Split seam if it overruns: (a) vitest-pglite-kit, test-kit-node; (b) seeded-data-rng. (b) uses only (a)'s exported types.
- Large sources, read only the symbols or files named in the source takes (grep for them); never read these whole and never port more than the unit needs: getfit:src/server/seed.ts (5624 lines, 1 file).
- Tier A bootstrap: `foundry verify` does not exist yet when this unit is built. Accept on strict tsc, the unit's own tests (TZ=Asia/Kolkata and UTC) and guard-scanners over the unit directory; the unit is verified for real when kit-conformance re-runs `foundry verify --strict` over every Tier A module.
- cohost's tests/unit (202 files) is deliberately not a cited source: it was only a style reference. Read the helpers named in the take lines (tmp cleanup, clock, DB helpers, seeded RNG) and nothing else.

## Sources (read-only repositories under /home/user/<repo>; read at the seam, not whole)

- **harness** (primary): [test-kit-node] test-infra fixtures: preload deleting mkdtemp folders at process end (the suite once filled a disk), ManualClock, tempDir, fake services (dns, api, mcp http/stdio, wordpress, shopify, ...)
  - `/home/user/harness/tests/tmp-cleanup.ts`  [83 lines]
  - `/home/user/harness/tests/runtime/helpers.ts`  [402 lines]
- **stridez** (primary): [vitest-pglite-kit] tests/helpers/db.ts (PGlite shared per worker, ALL_TABLES truncate order, assertTestDatabase refuses a non-test DB: born from an incident that truncated a dev DB) + vitest.config.ts | [seeded-data-rng] makeRand(...parts): independent streams per named purpose (int, float, pick, weighted, shuffle, sample, gauss clamped to 3 sigma, fork); byte-identical seeding per SEED
  - `/home/user/stridez/tests/helpers/db.ts`  [160 lines]
  - `/home/user/stridez/vitest.config.ts`  [42 lines]
  - `/home/user/stridez/src/lib/seed/rand.ts`  [109 lines]
  - `/home/user/stridez/src/lib/seed/config.ts`  [116 lines]
- **edubuddy** (secondary): [vitest-pglite-kit] vitest-pglite harness fixture style. | [seeded-data-rng] Mulberry32, insertChunked, orchestrator that truncates and auto-discovers module seed files
  - `/home/user/edubuddy/vitest.config.mts`  [20 lines]
  - `/home/user/edubuddy/src/db/seed/context.ts`  [248 lines]
- **getfit** (secondary): [seeded-data-rng] seedDatabase(handle, now) with dates relative to now so demos
  - `/home/user/getfit/src/server/seed.ts`  [5624 lines]
- **tcktng** (secondary): [test-kit-node] tsx route test harness: call route handlers in-process with a cookie jar and stubbed Razorpay
  - `/home/user/tcktng/scripts/run-tests.mjs`  [38 lines]
- **vep** (secondary): [vitest-pglite-kit] makeWorld/pglite-test-world factories: tenants, users and fixtures wired through real services.
  - `/home/user/vep/packages/db/src/testing.ts`  [35 lines]

## Absorbed candidates (3)

### vitest-pglite-kit: Vitest + PGlite/real-Postgres test world  [P0/M]

A test database harness: in-process PGlite per worker (or a real Postgres via env) with migrations applied, table-order truncation between tests, a refuse-to-reset-non-test-DB guard, world factories

**best_of_breed_reason**:
stridez's helper has the safety guard and is used by the whole suite; vep's world factories and nitksaa's real-DB variant fill the dialect gaps.

**interface**:
createTestDb({mode:'pglite'|'postgres', migrationsDir, tables}) -> {db, reset(), close()}; assertTestDatabase(url); defineWorld(factories) -> makeWorld(overrides); vitestBase({coverage}) config; DB_MODE env.

**generalization**:
- Auto-discover table truncation order via FK graph instead of ALL_TABLES literal.
- reset() refuses unless URL/db name matches test pattern.
- Same API for PGlite and real Postgres so tests run in both.

**verification**:
- tsc --noEmit
- self-test suite: reset isolates tests, refuses a non-test URL, truncation order handles FKs
- CI runs the example app's tests in both modes

**lessons**:
- Refuse to reset a database that is not named like a test one.
- PGlite lacks some extensions/locking: keep a real-Postgres mode.

**external**: ["vitest", "@electric-sql/pglite", "drizzle-orm (adapter optional)"]

### test-kit-node: Node test kit: node:test runner, tmp cleanup, fake clock, route harness  [P1/M]

Test utilities for node:test or tsx scripts: a preload that deletes mkdtemp folders at exit, ManualClock, tempDir, fake long-running adapters, fake HTTP services

**best_of_breed_reason**:
harness's infra solves real problems (disk fill, clock control); tcktng's in-process route harness is the pattern for Next route tests; cc/clinicos are inferior.

**interface**:
installTmpCleanup(); tempDir(prefix); ManualClock(now).tick(ms); callRoute(handler, {method, url, headers, body, cookies}) -> Response; CookieJar; runWithTz(['UTC','Asia/Kolkata'], suite); startFakeHttp(routes).

**generalization**:
- Split the generic tools from harness-specific fake services (keep dns/http/mcp fakes only).
- Route harness works with Fetch-API Request/Response so Next route handlers run unchanged.

**verification**:
- tsc --noEmit
- self-tests: tmp dirs removed at exit, clock ticks, cookie persistence, TZ repetition
- example app route tests use it

**lessons**:
- Clean temp dirs at process end or CI disks fill.
- Inject the clock; never sleep in tests.

**external**: ["tsx"]

### seeded-data-rng: Deterministic seeded data: RNG streams and demo worlds  [P1/M]

Named-stream seeded RNG (adding a row never reshuffles the dataset), relative dates, chunked inserts, a seeder orchestrator in dependency order

**best_of_breed_reason**:
stridez's named streams are the correct RNG design; edubuddy's orchestrator and evntx's through-services rule make the data valid.

**interface**:
makeRand(seed, ...parts) -> Rand; rand.fork(name); daysAgo(n, now); seedAll({modules, seed, now}); defineSeeder({id, after:[...], run(ctx)}); insertChunked.

**generalization**:
- Dates relative to a passed 'now'.
- Seeders discover by convention (seed.ts) and sort by dependency.
- Seeded data must pass invariant checks.

**verification**:
- tsc --noEmit
- determinism test: two runs byte-identical; adding a stream does not change others

**lessons**:
- Named streams keep data stable when schemas grow.
- Seed through real services so ledger and audit rows are valid.


## Ledger lessons mapped to this unit (6)

Every lesson below must end up as: a test whose title cites its invariant id (defect), a mutation probe (security severity), or a mapped place (design: AGENT.md gotcha, recipe or backlog entry). `class_hint` is a heuristic; you decide.

- L1078 [design] (vitest-pglite-kit): Refuse to reset a database that is not named like a test one.
- L1079 [design] (vitest-pglite-kit): PGlite lacks some extensions/locking: keep a real-Postgres mode.
- L1084 [design] (test-kit-node): Clean temp dirs at process end or CI disks fill.
- L1085 [defect] (test-kit-node): Inject the clock; never sleep in tests.
- L1099 [design] (seeded-data-rng): Named streams keep data stable when schemas grow.
- L1100 [design] (seeded-data-rng): Seed through real services so ledger and audit rows are valid.

## Environment variables

Owned by this unit: none
Used (declare `uses_env`, do not own): none
