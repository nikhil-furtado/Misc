# Brief: db-client

Postgres client with PGlite twin, Drizzle helpers, data-layer conventions

| field | value |
|---|---|
| layer | platform |
| kind | lib |
| track | node |
| tier | A |
| wave | 5 |
| cut | core |
| priority | P0 |
| effort | M |
| weight | 2.0 |
| dest | modules/db-client |
| size_budget | {"src_lines": 1500} |
| also_writes | [] |

Summary: One DB client: postgres-js against Postgres, PGlite when DATABASE_URL is unset in dev, never in production; Drizzle column helpers; data-layer doctrine and lint.

## Dependencies (must already be built; read their AGENT.md or README, import only through exports)

- `core-config-env` -> `modules/core-config-env` (foundation/lib)
- `core-ids-utils` -> `modules/core-ids-utils` (foundation/lib)
- `foundry-schemas` -> `tools/schema` (tooling/tool)
- `toolchain-root` -> `tools/toolchain` (tooling/tool)

## Deliverables

- modules/db-client/module.json (manifest per tools/schema/module.schema.json: discover block with capabilities from the closed vocabulary, requires, env, tables, routes, lessons with invariant ids, size budget)
- modules/db-client/AGENT.md (90 lines or fewer, fixed headings: Use when, Not for, Install, Wire, Gotchas, Verify)
- modules/db-client/PROVENANCE.md (sources and absorbed candidate ids, plus a Ported tests table: every test file named in this unit's sources is listed as ported (with the new test title) or not portable (with the reason); excluded from copy-in, never copied into apps)
- modules/db-client/CHANGELOG.md ([security] and [breaking] tags drive foundry upgrade)
- modules/db-client/src/index.ts (pure public surface: no react or next imports)
- modules/db-client/src/{server,next}.ts (framework glue only where framework APIs are needed)
- modules/db-client/test/*.test.ts (vitest; test titles cite invariant ids)
- modules/db-client/migrations/*.sql (append-only, sha256 checksummed by db-migrate)
- modules/db-client/test/pg/*.test.ts (real Postgres 16 leg through pg-sandbox, postgres-js driver)
- modules/db-client/src/tenant-scope.ts (neutral TenantRunner contract: runInTenant(tenantId, fn(tx)) -> Promise<T>; no implementation of isolation)
- modules/db-client/test/tenant-scope-contract.ts (shared contract suite that tenancy-app-scoped and tenancy-rls both run: rows of tenant A are invisible from tenant B, an unscoped query is refused, the runner never leaks a connection setting between calls)

## Acceptance (every item must be demonstrably true; run the commands)

- foundry verify db-client --strict exits 0 once module-verify and module-verify-runtime exist; until then (Tier A bootstrap) accept on strict tsc, the unit's own tests under TZ=Asia/Kolkata and UTC, and guard-scanners over modules/db-client. kit-conformance re-runs verify --strict on every Tier A module and sends a failing unit back to its owner
- PROVENANCE.md lists every source test file of this unit as ported or not portable with a reason (check C24); every candidate verification item below maps to a test, a manifest lesson, an AGENT.md gotcha or a recorded not-testable reason
- npx tsc --noEmit on the package.
- Vitest on PGlite: createTestDb applies migrations, queryRows returns identical shape for both drivers (parametrised test).
- The same suite runs on the postgres-js driver through pg-sandbox (FOUNDRY_PG_URL) with a test that fails when that leg is skipped; when the Postgres binaries are absent the unit is recorded verified-partial, never verified
- Unit test: assertProductionSafe throws with APP_ENV=production and no URL.
- Smoke: node scripts/smoke-db.mjs boots both drivers, inserts and selects a row.
- Typecheck a fixture schema using every helper; drizzle-kit generate produces the expected SQL snapshot.
- Schema lint test fails on seeded bad fixtures.
- PGlite test: bigint money round-trips at the safe-integer boundary and rejects overflow explicitly.
- Run the checker against fixture repos: one violating, one clean; assert exit codes and messages.
- Run the checker against stridez, nitksaa and edubuddy and confirm it flags the known edubuddy production fallback.
- The database tests also pass against real Postgres 16 started by pg-sandbox (postgres-js driver path), not only PGlite; if the binaries are absent the module is recorded verified-partial
- src line count is within the size budget for effort M
- The tenant-scope contract suite exists and passes against an in-memory fake runner (the two tenancy modules run the same suite against their real implementations)

## Notes

- The postgres-js driver path must be exercised against real Postgres 16 (pg-sandbox) before the module may claim verified; PGlite-only green is verified-partial.
- Absorbs candidates: db-client-postgres, drizzle-schema-helpers, data-layer-conventions.
- Interface sketches: [db-client-postgres] createDb({url?, driver?: 'postgres'|'pglite'|'auto', poolMax?, pgliteDir?, extensions?: string[], logger?}) -> {db, driver, close(), raw}; getDb() (globalThis singleton); createTestDb({extensions?, migrationsDir?}) -> in-memory db with migrations applied; queryRows<T>(db, sql) -> T[]; withTx(db, fn) ; assertProduction… || [drizzle-schema-helpers] money(name, {unit:'paise'|'cents'|'minor'}), ts(name), createdAt(), updatedAt(), deletedAt(), flag(name, default?), id(prefix), ref(name), json<T>(name), timestamps(), softDelete(), softDeleteWhere(table); barrel pattern: schema/index.ts re-exports and drizzle.config.ts reads schema/*. || [data-layer-conventions] docs/data-layer.md (rules with a one-line rationale each and the incident that taught it) plus scripts/check-data-layer.mjs (exit 1 on: db:push in package.json scripts, timestamp without timezone in schema, float money columns, DATABASE_URL fallback to PGlite when NODE_ENV=production, raw SQL string interpolation next…
- Lesson L0108 [db-client-postgres]: stridez's postgres-js path was never executed until the first real deployment (UNSAFE_TRANSACTION error); the Postgres leg MUST run in CI against a real server.
- Lesson L0109 [db-client-postgres]: edubuddy silently fell back to ephemeral PGlite in production when DATABASE_URL was absent; data vanished on restart. Fail fast.
- Lesson L0110 [db-client-postgres]: PGlite and node-postgres return different result shapes from execute(); wrap once (vep nextSerial comment, edubuddy queryRows).
- Lesson L0111 [db-client-postgres]: PGlite serialises everything, so it cannot expose concurrency bugs; concurrency tests need real Postgres (vep note).
- Lesson L0112 [db-client-postgres]: pg Pool without an 'error' listener crashes the process on idle-client errors (vep, clinicos).
- Lesson L0113 [db-client-postgres]: Hot reload creates a new pool per module reload unless the handle is cached on globalThis.
- Lesson L0123 [drizzle-schema-helpers]: bigint 'number' mode is safe only below 2^53 minor units; guard on write.
- Lesson L0124 [drizzle-schema-helpers]: updatedAt bumped in application code is skipped by raw SQL updates; prefer a trigger when auditability matters.
- Lesson L0125 [drizzle-schema-helpers]: Soft-referenced columns (ref()) need an explicit orphan check in tests because there is no FK.
- Lesson L0103 [data-layer-conventions]: drizzle-kit push in production silently drops what the generated migrations would have caught; db:migrate is the only path.
- Lesson L0104 [data-layer-conventions]: A client that falls back to in-memory PGlite when DATABASE_URL is missing in production loses all data on the next restart (edubuddy).
- Lesson L0105 [data-layer-conventions]: Handwritten SQL for CHECKs, partial indexes and triggers lives next to generated migrations and is applied in filename order (evntx, nitksaa, stridez).
- Risk [db-client-postgres]: PGlite extension coverage is narrower than Postgres; the module must list supported extensions and fail loudly for unsupported ones.
- Risk [db-client-postgres]: Prisma apps do not use this module; they use prisma-client-kit.
- Risk [data-layer-conventions]: Doctrine drifts if it is not machine-checked; keep the checker in the template CI.
- Externals (pin each in pins.json, never in the unit): @electric-sql/pglite, drizzle-orm, pg (optional alternative), postgres (postgres-js)
- Tier A bootstrap: `foundry verify` does not exist yet when this unit is built. Accept on strict tsc, the unit's own tests (TZ=Asia/Kolkata and UTC) and guard-scanners over the unit directory; the unit is verified for real when kit-conformance re-runs `foundry verify --strict` over every Tier A module.
- Env ownership (docs/synthesis/ENV-OWNERS.json): owns nothing; declares uses_env for DATABASE_URL (owner core-config-env/py-data).

## Sources (read-only repositories under /home/user/<repo>; read at the seam, not whole)

- **edubuddy** (primary): [db-client-postgres] Lazy require() of each driver so the unused one is never bundled; casing snake_case; DATABASE_SSL handling; queryRows() result-shape normaliser. Do NOT copy its silent fallback. | [drizzle-schema-helpers] money() bigint (number mode) with _paise suffix, ts(), createdAt, updatedAt (app-bumped), deletedAt, flag, id() varchar(32), ref(), json<T>. | [data-layer-conventions] Money in paise as bigint with _paise suffix; app-bumped updatedAt; the silent ephemeral-PGlite-in-production bug as the cautionary tale.
  - `/home/user/edubuddy/src/db/client.ts`  [67 lines]
  - `/home/user/edubuddy/src/db/schema/_helpers.ts`  [51 lines]
  - `/home/user/edubuddy/src/db/schema/core.ts`  [577 lines]
- **nitksaa** (primary): [db-client-postgres] postgres.js sizing (max 20 prod, 5 dev, prepare:false for pgbouncer), extension pre-creation list, real-Postgres CI job. | [drizzle-schema-helpers] Where CHECK constraints and partial indexes live next to the generated schema. | [data-layer-conventions] Rule: db:migrate never db:push; hand-written SQL for what the ORM cannot express; seed run twice in CI.
  - `/home/user/nitksaa/src/db/index.ts`  [24 lines]
  - `/home/user/nitksaa/src/db/migrate.ts`  [21 lines]
  - `/home/user/nitksaa/src/db/migrations/`  [dir, 6 files, 5007 lines]
- **stridez** (primary): [db-client-postgres] Dual-driver client cached on globalThis with DATABASE_URL, DATABASE_POOL_MAX, PGLITE_DATA_DIR, PGLITE_IN_MEMORY and relaxedDurability; shape of the driver switch. | [drizzle-schema-helpers] Prefix-aware id column typing. | [data-layer-conventions] Integrity belongs in the database: triggers and CHECKs for immutability, not just application code.
  - `/home/user/stridez/src/lib/db/client.ts`  [106 lines]
  - `/home/user/stridez/src/lib/db/migrate.ts`  [247 lines]
  - `/home/user/stridez/src/lib/db/ids.ts`  [112 lines]
  - `/home/user/stridez/drizzle/0001_integrity.sql`  [228 lines]
- **tcktng** (secondary): [data-layer-conventions] Prisma conventions and lock-ordering rules written down next to the code.
  - `/home/user/tcktng/src/lib/seating/locks.ts`  [54 lines]
  - `/home/user/tcktng/prisma/schema.prisma`  [2212 lines]
- **vep** (secondary): [db-client-postgres] createTestDb() on PGlite with the vector extension loaded; proof that contrib extensions work in tests.
  - `/home/user/vep/packages/db/src/client.ts`  [19 lines]
  - `/home/user/vep/packages/db/src/testing.ts`  [35 lines]
- **clinicos** (reference): [db-client-postgres] pg Pool with tenant context; pool error handler lesson.
  - `/home/user/clinicos/backend/src/config/database.js`  [80 lines]
- **mrko** (reference): [db-client-postgres] Lazy pool plus a transaction helper pattern for apps using raw pg.
  - `/home/user/mrko/agency-os/src/lib/portfolio-db.ts`  [97 lines]

## Absorbed candidates (3)

### db-client-postgres: Postgres client with PGlite twin (Drizzle)  [P0/M]

One Drizzle database handle with two interchangeable drivers: postgres-js (or pg) against real Postgres in production and PGlite for local dev and CI. Includes a createTestDb() that applies migrations in memory (with optional extensions), a queryRows() helper that hides the PGlite versus pg result-shape difference, pool sizing, globalThis caching for hot reload, and a fail-fast guard so production can never run on ephemeral storage.

**best_of_breed_reason**:
stridez is the only client that is genuinely dual-driver, tested, and wired to a checksummed migration runner; vep proves PGlite extensions; edubuddy contributes the result-shape helper and the cautionary production bug; nitksaa contributes pooler-safe settings. The pg Pool variants (vep, mrko, clinicos) are inferior because they have no pool error handler and no in-process twin for tests.

**interface**:
createDb({url?, driver?: 'postgres'|'pglite'|'auto', poolMax?, pgliteDir?, extensions?: string[], logger?}) -> {db, driver, close(), raw}; getDb() (globalThis singleton); createTestDb({extensions?, migrationsDir?}) -> in-memory db with migrations applied; queryRows<T>(db, sql) -> T[]; withTx(db, fn) ; assertProductionSafe(env).

**generalization**:
- Take the schema as a generic parameter so the module has no knowledge of app tables.
- Replace app-prefixed globals (__stridezDb) with a configurable key.
- Production guard: if NODE_ENV=production and no DATABASE_URL, throw at boot (never fall back to PGlite); allow PGLITE only when ALLOW_PGLITE_IN_PROD=true for demos.
- Add a pool 'error' handler and statement_timeout / idle_in_transaction_session_timeout settings from env.
- Provide an optional pgbouncer mode (prepare:false) and SSL modes: disable, require, verify-full (not rejectUnauthorized:false by default).
- Extension loading list works for both drivers (CREATE EXTENSION for postgres, pglite contrib imports for PGlite): pg_trgm, pgcrypto, vector, unaccent.
- Read env through config-env, not process.env scattered.

**verification**:
- pnpm tsc --noEmit on the package.
- Vitest on PGlite: createTestDb applies migrations, queryRows returns identical shape for both drivers (parametrised test).
- CI job with a postgres service container (TEST_POSTGRES_URL) that runs the SAME suite on the postgres-js driver; fail the build if that job is skipped.
- Unit test: assertProductionSafe throws with NODE_ENV=production and no URL.
- Smoke: node scripts/smoke-db.mjs boots both drivers, inserts and selects a row.

**risks**:
- PGlite extension coverage is narrower than Postgres; the module must list supported extensions and fail loudly for unsupported ones.
- Prisma apps do not use this module; they use prisma-client-kit.

**lessons**:
- stridez's postgres-js path was never executed until the first real deployment (UNSAFE_TRANSACTION error); the Postgres leg MUST run in CI against a real server.
- edubuddy silently fell back to ephemeral PGlite in production when DATABASE_URL was absent; data vanished on restart. Fail fast.
- PGlite and node-postgres return different result shapes from execute(); wrap once (vep nextSerial comment, edubuddy queryRows).
- PGlite serialises everything, so it cannot expose concurrency bugs; concurrency tests need real Postgres (vep note).
- pg Pool without an 'error' listener crashes the process on idle-client errors (vep, clinicos).
- Hot reload creates a new pool per module reload unless the handle is cached on globalThis.

**external**: ["drizzle-orm", "postgres (postgres-js)", "pg (optional alternative)", "@electric-sql/pglite", "env: DATABASE_URL, DATABASE_POOL_MAX, DATABASE_SSL, PGLITE_DATA_DIR, PGLITE_IN_MEMORY, ALLOW_PGLITE_IN_PROD, TEST_POSTGRES_URL"]

### drizzle-schema-helpers: Drizzle column helpers  [P0/S]

The column vocabulary every Drizzle schema uses: money (bigint minor units with a unit-suffixed name), ts() timestamptz, createdAt/updatedAt/deletedAt, flag(), id() (prefixed varchar), ref() soft reference without a foreign key, json<T>(), plus a schema barrel pattern and a lint that rejects timestamp-without-timezone and float money.

**best_of_breed_reason**:
edubuddy is the only repo with a real shared helper module and it is already tested in production-like flows; the others repeat column definitions inline.

**interface**:
money(name, {unit:'paise'|'cents'|'minor'}), ts(name), createdAt(), updatedAt(), deletedAt(), flag(name, default?), id(prefix), ref(name), json<T>(name), timestamps(), softDelete(), softDeleteWhere(table); barrel pattern: schema/index.ts re-exports and drizzle.config.ts reads schema/*.

**generalization**:
- Parameterise the currency suffix instead of hard-coding _paise.
- updatedAt: provide a Postgres trigger helper (set_updated_at) as an option so it is not dependent on app code remembering to bump it.
- Add softDeleteWhere(table) so reads cannot forget the deleted filter (nobody implemented this; legalflow and edubuddy rely on discipline).
- Add a schema lint test that walks tables and fails on timestamp without timezone, float/real columns named *amount*, and tables without a primary key.

**verification**:
- Typecheck a fixture schema using every helper; drizzle-kit generate produces the expected SQL snapshot.
- Schema lint test fails on seeded bad fixtures.
- PGlite test: bigint money round-trips at the safe-integer boundary and rejects overflow explicitly.

**lessons**:
- bigint 'number' mode is safe only below 2^53 minor units; guard on write.
- updatedAt bumped in application code is skipped by raw SQL updates; prefer a trigger when auditability matters.
- Soft-referenced columns (ref()) need an explicit orphan check in tests because there is no FK.

**external**: ["drizzle-orm"]

### data-layer-conventions: Data-layer conventions (doctrine plus lint checklist)  [P0/S]

A short, enforced doctrine every Foundry app inherits: Postgres as the system of record, Drizzle as canonical ORM, migrations only through db:migrate (never db:push), timestamptz only, money as integer minor units with a unit suffix, prefixed ULID ids, soft-delete and append-only policy per table class, deterministic seed, no DDL at request time, no silent fallback to ephemeral storage in production. Ships as a markdown rulebook plus a tiny script that greps a repo for violations.

**best_of_breed_reason**:
No repo states the doctrine in one place; each repo learned a different half the hard way. nitksaa has the strictest migration discipline, edubuddy has the clearest money and timestamp rules, stridez has the integrity stance. The rulebook is the merge of those three, with the Prisma-only items (tcktng) kept as an appendix.

**interface**:
docs/data-layer.md (rules with a one-line rationale each and the incident that taught it) plus scripts/check-data-layer.mjs (exit 1 on: db:push in package.json scripts, timestamp without timezone in schema, float money columns, DATABASE_URL fallback to PGlite when NODE_ENV=production, raw SQL string interpolation next to tagged templates).

**generalization**:
- Write each rule as rule, why, how to check, and the source repo incident.
- Make the checker config-driven (globs for schema and migration dirs) so it works for Drizzle and Prisma layouts.
- Decide the table-class vocabulary: reference, mutable, ledger (append-only), document-with-number, soft-deletable.
- Cross-link every rule to the candidate module that implements it.

**verification**:
- Run the checker against fixture repos: one violating, one clean; assert exit codes and messages.
- Run the checker against stridez, nitksaa and edubuddy and confirm it flags the known edubuddy production fallback.

**risks**:
- Doctrine drifts if it is not machine-checked; keep the checker in the template CI.

**lessons**:
- drizzle-kit push in production silently drops what the generated migrations would have caught; db:migrate is the only path.
- A client that falls back to in-memory PGlite when DATABASE_URL is missing in production loses all data on the next restart (edubuddy).
- Handwritten SQL for CHECKs, partial indexes and triggers lives next to generated migrations and is applied in filename order (evntx, nitksaa, stridez).


## Ledger lessons mapped to this unit (12)

Every lesson below must end up as: a test whose title cites its invariant id (defect), a mutation probe (security severity), or a mapped place (design: AGENT.md gotcha, recipe or backlog entry). `class_hint` is a heuristic; you decide.

- L0103 [defect] (data-layer-conventions): drizzle-kit push in production silently drops what the generated migrations would have caught; db:migrate is the only path.
- L0104 [design] (data-layer-conventions): A client that falls back to in-memory PGlite when DATABASE_URL is missing in production loses all data on the next restart (edubuddy).
- L0105 [design] (data-layer-conventions): Handwritten SQL for CHECKs, partial indexes and triggers lives next to generated migrations and is applied in filename order (evntx, nitksaa, stridez).
- L0108 [defect] (db-client-postgres): stridez's postgres-js path was never executed until the first real deployment (UNSAFE_TRANSACTION error); the Postgres leg MUST run in CI against a real server.
- L0109 [defect] (db-client-postgres): edubuddy silently fell back to ephemeral PGlite in production when DATABASE_URL was absent; data vanished on restart. Fail fast.
- L0110 [design] (db-client-postgres): PGlite and node-postgres return different result shapes from execute(); wrap once (vep nextSerial comment, edubuddy queryRows).
- L0111 [defect] (db-client-postgres): PGlite serialises everything, so it cannot expose concurrency bugs; concurrency tests need real Postgres (vep note).
- L0112 [design] (db-client-postgres): pg Pool without an 'error' listener crashes the process on idle-client errors (vep, clinicos).
- L0113 [design] (db-client-postgres): Hot reload creates a new pool per module reload unless the handle is cached on globalThis.
- L0123 [design] (drizzle-schema-helpers): bigint 'number' mode is safe only below 2^53 minor units; guard on write.
- L0124 [design] (drizzle-schema-helpers): updatedAt bumped in application code is skipped by raw SQL updates; prefer a trigger when auditability matters.
- L0125 [design] (drizzle-schema-helpers): Soft-referenced columns (ref()) need an explicit orphan check in tests because there is no FK.

## Environment variables

Owned by this unit: none
Used (declare `uses_env`, do not own): DATABASE_URL
Names the sources read (plan): ["DATABASE_URL"]
