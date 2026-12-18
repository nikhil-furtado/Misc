# Provenance: db-client

Never copied into apps (`files.exclude`).

## Sources

- edubuddy (primary): `src/db/client.ts` (driver chosen by DATABASE_URL, lazy driver import, DATABASE_SSL handling, the `queryRows` result-shape normaliser; its silent PGlite fallback in production is the cautionary bug, not taken), `src/db/schema/_helpers.ts` (money as bigint number mode with a `_paise` suffix, `ts`, `createdAt`, app-bumped `updatedAt`, `deletedAt`, `flag`, `id`, `ref`, `json<T>`), `src/db/schema/core.ts` (how the helpers are used across a large schema).
- nitksaa (primary): `src/db/index.ts` (postgres.js pool sizing, `prepare: false` for a transaction pooler), `src/db/migrate.ts` (migrations only through the migrate script), `src/db/migrations/` (CHECK constraints, a trigram extension, partial indexes and an immutability trigger as hand-written SQL beside generated SQL).
- stridez (primary): `src/lib/db/client.ts` (dual driver cached on globalThis, DATABASE_POOL_MAX, PGLITE_DATA_DIR, in-memory mode, relaxedDurability), `src/lib/db/migrate.ts` (migrations applied per file in order; the hand-written BEGIN that postgres-js refuses), `src/lib/db/ids.ts` (prefix-typed ids), `drizzle/0001_integrity.sql` (integrity as triggers and CHECKs). Tests read: `tests/db/postgres-driver.test.ts`. Also read: `src/instrumentation.ts` (its boot guard, which is why the checker suppresses DL4 repo-wide when a boot guard exists).
- tcktng (secondary): `src/lib/seating/locks.ts` (lock-ordering rule written beside the code), `prisma/schema.prisma` (Prisma money and DateTime conventions; read for the checker's Prisma rules only).
- vep (secondary): `packages/db/src/client.ts`, `packages/db/src/testing.ts` (an in-memory PGlite test database with a contrib extension loaded and migrations applied).
- clinicos (reference): `backend/src/config/database.js` (a pg Pool with tenant context and the missing pool error listener lesson).
- mrko (reference): `agency-os/src/lib/portfolio-db.ts` (lazy pool plus a transaction helper).

## Absorbed candidates

- db-client-postgres
- drizzle-schema-helpers
- data-layer-conventions

## Ledger lessons

| Ledger | Class | Where |
|---|---|---|
| L0103 | defect | INV-db-client-10 (the checker fails a schema-push script, DL1) and design INV-db-client-20 -> AGENT.md#gotchas |
| L0104 | design | carried by INV-db-client-1 (createDb/getDb refuse PGlite in production; probe) and INV-db-client-10 (DL4 flags an unguarded fallback) |
| L0105 | design | INV-db-client-17 (filename order, one transaction per file, hand-written after generated) and INV-db-client-19 -> AGENT.md#gotchas |
| L0108 | defect | INV-db-client-3 (the Postgres leg fails when skipped), INV-db-client-18 (raw BEGIN refused, runScript/withTx work), INV-db-client-4 (atomic scripts) |
| L0109 | defect | INV-db-client-1 and INV-db-client-2 (both security, with probes) |
| L0110 | design | INV-db-client-5 (queryRows gives identical rows on both drivers) |
| L0111 | defect | INV-db-client-7 (concurrency on real Postgres only) and an AGENT.md gotcha |
| L0112 | design | INV-db-client-16 (a server-killed pooled connection does not crash the process) and an AGENT.md gotcha (postgres-js needs no error listener; a raw pg Pool does) |
| L0113 | design | INV-db-client-9 (getDb survives a module reload) |
| L0123 | design | INV-db-client-6 (safe-integer boundary, explicit refusal on write and on read) |
| L0124 | design | INV-db-client-12 (updatedAtTrigger bumps rows changed by raw SQL) and an AGENT.md gotcha |
| L0125 | design | INV-db-client-13 (countOrphans) and an AGENT.md gotcha |

Risks: PGlite extension coverage -> INV-db-client-8 (an unsupported extension is refused by name before connecting; `SUPPORTED_EXTENSIONS` lists the ten both drivers provide). Prisma apps -> AGENT.md Not for. Doctrine drift -> the checker is the `db:check` script for template CI.

Candidate verification items: "tsc --noEmit" -> strict typecheck in verify; "createTestDb applies migrations, queryRows identical shape (parametrised)" -> `runDriverSuite` in `test/driver-suite.ts`, run by `test/pglite.test.ts` and `test/pg/postgres.test.ts`; "same suite on postgres-js, fail if skipped" -> INV-db-client-3; "assertProductionSafe throws with production and no URL" -> INV-db-client-2; "smoke boots both drivers" -> `scripts/smoke-db.mjs` (run through pg-sandbox in the build report); "fixture schema, drizzle-kit snapshot" -> INV-db-client-15; "schema lint fails on seeded bad fixtures" -> INV-db-client-11; "money boundary" -> INV-db-client-6; "checker on fixture repos" -> INV-db-client-10; "checker on stridez, nitksaa and edubuddy" -> run by hand, results below.

Checker on the source repositories (read-only, at build time): edubuddy exits 1 with DL1 at `package.json:17` and DL4 at `src/db/client.ts:16` (the known production PGlite fallback); stridez exits 1 with DL1 at `package.json:21` only (its client falls back too, but `src/instrumentation.ts` refuses production boot without DATABASE_URL, so DL4 is suppressed); nitksaa exits 1 with DL1 at `package.json:18`. Each repository keeps a `db:push` script for local use, which the doctrine forbids as a deploy path.

## Ported tests

| Source test | Status | New test title or reason |
|---|---|---|
| stridez `tests/db/postgres-driver.test.ts`: file-level premise (skips loudly without a server) | changed | [INV-db-client-3] the postgres-js leg ran against a real Postgres server (a skipped leg now fails unless FOUNDRY_PG_OPTIONAL=1) |
| stridez `postgres-driver.test.ts`: applies the whole journal, and the second run applies nothing | changed | [INV-db-client-18] a hand-written BEGIN on the pool is refused (UNSAFE_TRANSACTION) while runScript and withTx work; the journal and its second-run idempotence belong to db-migrate |
| stridez `postgres-driver.test.ts`: leaves the schema usable: the real tables are there (both result shapes) | merged | [INV-db-client-5] queryRows returns the same plain rows on both drivers |
| none | new | [INV-db-client-1] createDb and getDb refuse to open PGlite in a production-like process and never fall back |
| none | new | [INV-db-client-2] the boot check refuses production without DATABASE_URL and names the variable, never a value |
| none | new | [INV-db-client-4] a failing script or transaction leaves nothing behind; a good one lands whole |
| none | new | [INV-db-client-6] money round-trips at the safe-integer boundary and refuses overflow explicitly |
| none | new | [INV-db-client-7] concurrent transactions really overlap, and row locks keep a read-modify-write exact |
| none | new | [INV-db-client-8] an extension PGlite cannot provide is refused before any connection opens |
| none | new | [INV-db-client-9] getDb keeps one handle per key on globalThis, across a module reload; a failed open is not cached |
| none | new | [INV-db-client-10] flags every rule in a violating repository with exit 1 and a located message, and passes a clean one with exit 0 |
| none | new | [INV-db-client-11] flags timestamps without a time zone, floating-point money and tables without a primary key |
| none | new | [INV-db-client-12] the updated_at trigger bumps a row changed by raw SQL |
| none | new | [INV-db-client-13] countOrphans finds soft references that point at no row |
| none | new | [INV-db-client-14] the in-memory runner leaves no tenant setting on its pooled connections after a run, success or failure (and the three contract tests citing INV-db-client-14) |
| none | new | [INV-db-client-15] drizzle-kit generates exactly the committed SQL snapshot for a schema using every helper |
| none | new | [INV-db-client-16] a pooled connection the server kills does not crash the process; the next query reconnects |
| none | new | [INV-db-client-17] migrations apply directory by directory, files in filename order, hand-written SQL after generated |

The other sources name no test files; edubuddy, nitksaa and vep exercise their clients only through feature tests, which are not portable (product data).

## Deviations

- Entries: `.` is pure (columns, lint, guard, settings, contract) and `./server` holds the runtime client, to keep the pure entry free of drivers and under 40 exports. No `src/next.ts`: no framework API is needed.
- Env: the brief says this unit owns no variables and only uses DATABASE_URL. The candidate's generalisation asks for pool size, SSL mode, statement timeouts, the PGlite directory and the demo opt-in from env, so this module declares five variables of its own (`DATABASE_POOL_MAX`, `DATABASE_SSL`, `DATABASE_STATEMENT_TIMEOUT_MS`, `PGLITE_DATA_DIR`, `ALLOW_PGLITE_IN_PROD`), none secret, none required. ENV-OWNERS.json does not list them yet (a C06 owner-unknown warning until the integrator regenerates it). `PGLITE_IN_MEMORY` became `PGLITE_DATA_DIR=memory://`; `TEST_POSTGRES_URL` became pg-sandbox's `FOUNDRY_PG_URL`.
- The production guard reads APP_ENV through core-config-env (`assertNotProduction`), not NODE_ENV alone; NODE_ENV=production with APP_ENV unset still counts as production-like, as the brief's unit test asks.
- Drivers: postgres-js only; the optional node-postgres (`pg`) driver is not implemented (one pooled driver is enough, and the error-listener lesson is moot for postgres-js, tested by INV-db-client-16).
- Extensions: the candidate names `vector`; no pinned package provides it to PGlite, so it is refused loudly with the supported list (the risk the brief names). `uuid-ossp` and the other contrib modules work on both drivers.
- The checker is `bin/check-data-layer.mjs` (the manifest's `scripts` must point at `bin/*.mjs`), not `scripts/check-data-layer.mjs`. The doctrine (`docs/data-layer.md` in the candidate) is the AGENT.md Gotchas plus the checker's rule messages; incidents are recorded here, never in the copy set.
- `id()` columns are varchar(36), which fits the longest core-ids-utils id (an 8-character prefix, an underscore and 26 characters), not varchar(32).
- The module owns no tables: `db.tables` is empty, `src/schema.ts` exports none, and its one migration defines the `dbc_set_updated_at()` trigger function used by `updatedAtTrigger`.
- The tenant-scope port has one adapter here, an in-memory fake in `test/tenant-scope.test.ts`. INV-db-client-14 is recorded as correctness, not security, because db-client implements no isolation: the security probes belong to tenancy-app-scoped and tenancy-rls, which run the same contract suite on their real runners. Removing the fake's reset of its connection setting was checked by hand to fail both the contract test and INV-db-client-14.
- `scripts/smoke-db.mjs` runs the TypeScript sources under plain Node 22.18+ (type stripping plus a resolve hook for extensionless imports); it fails when no Postgres URL is set unless `--pglite-only` is passed.
