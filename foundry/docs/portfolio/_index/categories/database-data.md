# database-data  (40 modules in 16 repos)

Each entry: repo / module id, scores, source paths, summary, interface, external deps, what to parameterise.

## cohost / prisma-client-hardening  [platform]  reuse=5 maturity=5 coupling=low effort=S
- name: Prisma singleton with text-safety middleware, LIKE escaping and UUID validation
- paths: lib/db.ts, lib/db-text-safety.ts, lib/db-like.ts, lib/validate.ts
- summary: PrismaClient singleton whose $use middleware runs cleanDeep over every query's arguments (drops NUL bytes, replaces lone UTF-16 surrogates with U+FFFD) so hostile text cannot cause unhandled 500s; escapeLike() neutralises %, _ and \ for contains / mode:'insensitive' filters; isUuid() guards ids that come from request bodies.
- interface: default export db; cleanText(), cleanDeep(); escapeLike(s); isUuid(v).
- external: @prisma/client@5.22.0, env DATABASE_URL
- parameterise: None for the helpers; the $use hook is skipped when EdgeRuntime is defined (keep that guard).
- evidence: Tests: db-text-safety, db-like, db-edge-safety, validation. Born from a NUL/surrogate 500 found on about 20 routes.

## evntx / drizzle-post-sql-migration-runner  [platform]  reuse=5 maturity=5 coupling=low effort=S
- name: Drizzle migrations plus ordered post-migration SQL under an advisory lock
- paths: packages/db/src/migrate.ts, packages/db/src/client.ts, packages/db/src/env.ts, packages/db/src/index.ts
- summary: drizzle-kit generated migrations followed by hand-written NNN_*.sql files (grants, RLS, functions, append-only, reporting indexes) applied in filename order under pg advisory lock 7031966210
- interface: pnpm db:bootstrap / db:generate / db:migrate / db:reset / db:seed
- external: drizzle-kit ^0.31.11, drizzle-orm ^0.45.3, postgres ^3.4.9, tsx
- parameterise: Role names and default dev passwords in db-bootstrap.sh, the advisory lock id
- evidence: migrations.test.ts proves idempotency; CI runs drizzle no-drift and a fresh migrate on every push

## harness / sqlite-entity-store  [platform]  reuse=5 maturity=5 coupling=medium effort=M
- name: SQLite entity store (JSON rows, queued writes, WAL)
- paths: server/db.ts
- summary: node:sqlite (built-in, Node >=22.13) store at <dataDir>/harness.sqlite with WAL, synchronous=NORMAL and busy_timeout=5000. 19 entity tables share the shape (workspace, id, ref, status, at, data JSON) with indexes on ref, at and status, plus a meta key/value table (workspace '*' for globals) and an append-only events table with archive to JSONL beyond 250,000 events. Writes are queued and flushed in one transaction at most every 250 ms and on shutdown; reads flush first. Data dir 0700, files 0600. SCHEMA_VERSION 8 with an if-chain migrate().
- interface: Db class with typed EntityTable accessors (put, get, list, remove), meta get/set, appendEvent, flush(), close(), migrate().
- external: node:sqlite, env HARNESS_DATA_DIR
- parameterise: Replace the 19 table names with the new domain; keep the generic table shape. GOTCHAS: reads must flush the write queue first or tests see stale data; shut down in order (flush before close, see shutdown-order test); JSON-in-a-column means queries are by indexed ref/status/at only.
- evidence: TESTS: tests/runtime/persistence.test.ts, shutdown-order.test.ts, memory-store.test.ts. Eight schema versions migrated in the field.

## harness / sqlite-migration-ladder-sidecar  [platform]  reuse=5 maturity=5 coupling=low effort=S
- name: Sidecar SQLite with an append-only migration array
- paths: server/integrations/store.ts, server/integrations/canonical.ts, server/integrations/privateFile.ts
- summary: A second database (<dataDir>/integrations.sqlite, lazily created) whose schema is an append-only MIGRATIONS array applied by PRAGMA user_version; it refuses a file written by a newer version. Tables tool_approvals, tool_calls, api_idempotency. canonical.ts gives a stable JSON form for hashing; privateFile.ts writes 0600 files.
- interface: openStore(dir) returning typed table helpers; MIGRATIONS array; canonicalJson(value); writePrivateFile(path, data).
- external: node:sqlite
- parameterise: Replace table definitions. GOTCHAS: never edit a shipped migration, only append; downgrade must refuse rather than guess.
- evidence: TESTS: tests/runtime/integrations-store.test.ts.

## stridez / db-dual-driver-migrations  [platform]  reuse=5 maturity=5 coupling=low effort=M
- name: Dual-driver Postgres client (postgres-js and PGlite) with checksummed migration runner
- paths: src/lib/db/client.ts, src/lib/db/migrate.ts, src/lib/db/index.ts, drizzle.config.ts, scripts/db-migrate.ts, scripts/db-push.ts, scripts/db-reset.ts, tests/db/postgres-driver.test.ts
- summary: One Drizzle schema and one SQL migration history served by postgres-js when DATABASE_URL is set and by embedded PGlite (persisted under .data/pglite) otherwise, so a laptop and CI need no database server. A hand-written, journal-ordered runner splits on --> statement-breakpoint, applies each migration in one transaction on either driver, records tag, idx, checksum and applied_at in a ledger table, refuses to run if an applied migration changed, and on failure replays statements in an always-rolled-back transaction to name the culprit.
- interface: getDb(): Promise<Database>; closeDb(); getRawClient(); resolvedDriver(): 'postgres'/'pglite'; databaseUrl(); pgliteDataDir(); runMigrations(db, opts): MigrationResult; splitStatements(sql); npm scripts db:generate, db:push, db:migrate, db:reset.
- external: drizzle-orm ^0.45.2, drizzle-kit ^0.31.10, postgres ^3.4.5, @electric-sql/pglite ^0.5.5, env: DATABASE_URL, DATABASE_POOL_MAX, PGLITE_DATA_DIR, PGLITE_IN_MEMORY
- parameterise: Rename the ledger table __stridez_migrations and the globalThis cache key __stridezDb. Make the migrations folder and journal path an argument. Publish as a package exposing getDb, runMigrations and a test-DB factory. Keep the custom hand-written migration slot (drizzle-kit cannot emit triggers).
- evidence: tests/db/postgres-driver.test.ts (2 cases) runs the runner against a real server and is skipped unless TEST_POSTGRES_URL is set; CI provides postgres:16. Every other test file migrates a fresh PGlite through tests/helpers/db.ts, so the PGlite path runs constantly. Born from decisions D8, D23 and D2…

## content-machine / sqlite-data-layer  [platform]  reuse=5 maturity=4 coupling=medium effort=M
- name: SQLite data layer: additive migrations, per-module tables, settings KV
- paths: tools/db.py
- summary: Raw sqlite3 with WAL and foreign_keys=ON, no ORM. init_db() runs CREATE TABLE IF NOT EXISTS then _migrate(con), an additive PRAGMA table_info + ALTER TABLE ADD COLUMN dictionary (about 60 migrated jobs columns, v5..v19 comments). repair_virtual_tables() rebuilds FTS5 tables after shadow-table loss. app_settings is a key/value store whose secret keys are sealed via lib_credentials. Modules own their tables and create them lazily (auth_sessions, llm_usage, memory_*). Every timestamp is UTC text; client_id FKs use ON DELETE CASCADE or SET NULL. 5,470 lines, domain tables mixed in.
- interface: db._conn(), init_db(), _migrate(con), repair_virtual_tables(), protect_stored_credentials(), app_settings get/set helpers, spend_direct_usage().
- external: sqlite3 (stdlib), env: DB_PATH
- parameterise: Extract only the connection/PRAGMA setup, the additive-migration helper, the settings KV and the repair routine (a few hundred lines); leave the clients/jobs/channels/comments tables behind; the tenant unit 'client' (brand) is domain naming.
- evidence: Tests: no test_db file; every test runs against a forced temp DB_PATH from conftest.py. Gotchas: 'Page N: never used' integrity messages are harmless but real damage is not, so start-up runs quick_check and VACUUM; FTS5 virtual tables break when shadow tables are lost; additive-only migrations mean…

## getfit / tenant-scoped-store  [platform]  reuse=5 maturity=4 coupling=medium effort=M
- name: Tenant- and branch-scoped data store with isolation errors
- paths: src/server/db/store.ts, src/server/db/index.ts, src/server/db/types.ts, src/server/db/store.test.ts, src/server/scope.ts, src/server/scope.test.ts
- summary: ScopedDatabase/ScopedTable filter every read by tenant; branch scope applies except on TENANT_ONLY tables (owner and accountant see all branches, others the union of their branchIds); cross-tenant writes throw TenantIsolationError. Held on globalThis via Symbol.for('akhara.db').
- interface: getDb(), resetDb(), db.scoped(session), ScopedTable read/write, TenantIsolationError, AppendOnlyViolationError, unsafeRaw
- external: 
- parameterise: Replace the table registry in types.ts with the new app's tables; swap the in-memory engine for the drizzle/postgres driver behind the same ScopedTable interface.
- evidence: store.test.ts (14 cases) and scope.test.ts; the same contract is repeated as RLS SQL in drizzle/0001_rls.sql. unsafeRaw is an escape hatch used at 40 non-test call sites (seed, auth, portal, kiosk, owner-summary, fixtures).

## getfit / append-only-ledger-guard  [platform]  reuse=5 maturity=4 coupling=low effort=S
- name: Append-only table enforcement (store and Postgres)
- paths: src/server/db/store.ts, drizzle/0001_rls.sql
- summary: A single APPEND_ONLY set (consentEntries, auditEvents, discounts, stockMovements, loyaltyLedger) makes updates and deletes throw AppendOnlyViolationError in the app and REVOKE plus trigger in SQL, so ledgers cannot be edited, only corrected by new rows.
- interface: APPEND_ONLY set, AppendOnlyViolationError, app_reject_mutation trigger
- external: 
- parameterise: The table names only.
- evidence: store.test.ts and parity.test.ts cover both halves.

## gmblr / fastapi-app-factory-db-bootstrap  [platform]  reuse=5 maturity=4 coupling=medium effort=M
- name: FastAPI app factory with DB bootstrap and dual-stack serving
- paths: api/app.py, api/serve.py, api/bootstrap.py, api/models.py, api/tests/conftest.py
- summary: create_app(database_url, operator_token, initialize) factory. Refuses to start without DATABASE_URL (no implicit ephemeral DB), rewrites postgres:// and postgresql:// to postgresql+psycopg, pool_pre_ping, SQLite PRAGMA foreign_keys=ON, lifespan engine.dispose, per-request Session dependency, commit() maps IntegrityError to 409 CONFLICT_REFRESH_REQUIRED, _row() re-attaches UTC to naive SQLite datetimes, /health does a DB read. serve.py binds a dual-stack IPv6+IPv4 socket for Railway private networking. Gotchas: every route, cache and helper lives in one 1,726-line api/app.py (create_app is an …
- interface: create_app(database_url=None, operator_token=None, initialize=False) -> FastAPI; python -m api.serve; python -m api.bootstrap (local first-time schema); GET /health -> {status, mode, advice_enabled}; OpenAPI at /docs.
- external: fastapi 0.141.1, starlette 1.6.0, uvicorn 0.53.0, SQLAlchemy 2.0.52, psycopg 3.3.5, env DATABASE_URL, env PORT (default 8080)
- parameterise: Move routes into APIRouter modules, make health payload and app title configurable, replace os.getenv calls with a settings object, make the owned-table list used by the migrator configurable, drop racing models.
- evidence: api/tests/test_api.py (14 tests) plus the whole API suite (537 Python tests documented) run on SQLite and on PostgreSQL 16 (the whole API suite, 329 tests, passed on local PostgreSQL 16 on 3 Oct 2026; one SQLite-variant test in test_horse_identity.py skips itself on PostgreSQL); api/tests/test_serv…

## isw / db-migration-guard-launch-reset  [platform]  reuse=5 maturity=4 coupling=low effort=S
- name: Guarded migration deploy, production-seed guards and launch reset
- paths: packages/db/scripts/guarded-deploy.mjs, packages/db/prisma/migrations, packages/db/prisma/seed.ts, scripts/launch-reset.ts, apps/web/app/api/internal/seed-demo-data
- summary: pnpm db:deploy scans only PENDING migrations (compared to _prisma_migrations) for DROP TABLE, DROP COLUMN, DROP DATABASE, DROP SCHEMA, TRUNCATE and DELETE FROM and blocks unless ALLOW_DESTRUCTIVE_MIGRATION=true; it fails closed when history cannot be read; comments are stripped before scanning; --check reports only. launch-reset removes demo data (dry run by default, --confirm --expect-host, one transaction, one LAUNCH_RESET audit row). Seeding and /api/internal/seed-demo-data answer 404 or refuse in production unless ALLOW_DEMO_SEED=true.
- interface: node scripts/guarded-deploy.mjs [--check]; pnpm launch:reset [--confirm --expect-host=...].
- external: prisma migrate deploy, ALLOW_DESTRUCTIVE_MIGRATION, ALLOW_DEMO_SEED, DATABASE_URL, SHADOW_DATABASE_URL
- parameterise: Entity list in launch-reset becomes a registry of 'demo data owners'; patterns list configurable.
- evidence: guarded-deploy.spec.ts, seed-production-guard.spec.ts, seed-demo-data-guard.spec.ts, launch-check-script.spec.ts; the guard bug (blocking all later deploys after one applied destructive migration) is fixed and documented.

## isw / db-client-pool-search-helpers  [platform]  reuse=5 maturity=4 coupling=low effort=S
- name: Prisma client singleton, bounded pool and case-insensitive helpers
- paths: packages/db/src/client.ts, packages/db/src/pool.ts, packages/db/src/insensitive.ts, packages/db/src/index.ts, packages/db/package.json
- summary: Singleton Prisma client on globalThis, DATABASE_POOL_SIZE and DATABASE_POOL_TIMEOUT (default 10 connections and 20 s wait in production), a documented connection budget (replicas times pool against max_connections), and case-insensitive match helpers.
- interface: prisma (singleton), withPoolParams(url), insensitive(field, value).
- external: @prisma/client ^6.5.0, DATABASE_URL, DATABASE_POOL_SIZE, DATABASE_POOL_TIMEOUT
- parameterise: None beyond naming.
- evidence: Launch check reads the connection budget; Prisma default pool is CPUs x 2 + 1 per process and sees the host CPU count in containers, which is why it is bounded.

## nitksaa / drizzle-postgres-foundation  [platform]  reuse=5 maturity=4 coupling=low effort=M
- name: Postgres + Drizzle foundation (client, migrate, seed, reset, handwritten SQL conventions)
- paths: src/db/index.ts, src/db/migrate.ts, src/db/seed.ts, src/db/reset.ts, src/db/schema/, src/db/migrations/, drizzle.config.ts
- summary: Global-cached postgres.js client (max 20 prod / 5 dev, prepare:false), migrate.ts that creates extensions then runs the Drizzle migrator, idempotent seed (run twice in CI), guarded reset, generated migration 0000 plus handwritten 0001-0003 for trigram GIN indexes, CHECKs, partial indexes, self-FK, NULLS NOT DISTINCT unique indexes and trigger. Rule: db:migrate, never db:push (push creates no extensions).
- interface: db, sql, schema from '@/db'; npm run db:generate, db:migrate, db:seed, db:setup (migrate + seed), db:reset.
- external: DATABASE_URL, TEST_DATABASE_URL, E2E_DATABASE_URL, ALLOW_PROD_RESET, SEED_ADMIN_EMAIL, SEED_ADMIN_NAME
- parameterise: migrate.ts and drizzle.config.ts hard-code a dev default URL (nitkaa:nitkaa) and read process.env directly; route through env(). Drizzle gotcha: an interpolated Column inside a single-table select serialises without table prefix, use sql.raw('"alumnus"."id"') in correlated subqueries (AUDIT D5).
- evidence: CI runs db:migrate and db:seed twice against postgres:16; 50,000-record perf suite in CI.

## stridez / db-integrity-triggers-patterns  [platform]  reuse=4 maturity=5 coupling=medium effort=M
- name: Database-enforced walls: append-only, immutable-after-publish, gapless sequence
- paths: drizzle/0001_integrity.sql, drizzle/0000_init.sql, drizzle/meta/_journal.json, src/lib/content/db-errors.ts
- summary: A hand-written migration adding foreign keys, CHECK constraints (including gross = taxable + cgst + sgst + igst), 7 triggers over 6 plpgsql functions: selection immutable, selection before race off, invoice immutable, a generic append-only function bound to audit_log, result_revisions and consents, a result-version-forward guard, and stridez_next_invoice_seq(fy), a FOR UPDATE gapless allocator that replaces a SEQUENCE. The repository layer enforces the same rules so errors are friendly, but the database is the wall.
- interface: SQL functions stridez_append_only(), stridez_selection_immutable(), stridez_selection_before_off(), stridez_invoice_immutable(), stridez_result_version_forward(), stridez_next_invoice_seq(fy text); db-errors.ts maps trigger errors to AppError.
- external: 
- parameterise: Extract two generic trigger functions (append_only and immutable_after(column set)) and a gapless_counter(scope) allocator, rename the stridez_ prefix, and keep the hand-written-migration-plus-journal convention.
- evidence: The suites that exercise the walls are tests/content/selections.test.ts, tests/billing/invoices.test.ts, tests/accounts/consent.test.ts and tests/ingestion/amend.test.ts (bodies not read, only their existence and case counts).

## tcktng / prisma-data-layer-conventions  [platform]  reuse=5 maturity=4 coupling=low effort=S
- name: Prisma/Postgres data-layer conventions and migration discipline
- paths: prisma/schema.prisma, prisma/migrations/, prisma/seed.ts, src/lib/db.ts, railway.toml
- summary: Singleton Prisma client, timestamp-named migrations applied at boot with migrate deploy, integer paise money, enum-heavy status columns, and unique constraints used as idempotency keys.
- interface: db.ts: db (PrismaClient singleton kept on globalThis outside production, logs error/warn in development). Schema is 2212 lines: 77 models, 30 enums; 65 migrations from 20260525000000_init to 20261116000050_review_indexes (more: platform.md)
- external: DATABASE_URL, prisma 6.19.2, @prisma/client 6.19.2
- parameterise: Start from the infrastructure models only: User, AuditLog, JobRun, EventMessage-style claim table, Notification, PushSubscription, PlatformConfig, EmailSuppression.
- evidence: CI runs prisma migrate deploy on a Postgres 16 service then db:seed.

## vep / drizzle-pg-pglite-db-kit  [platform]  reuse=5 maturity=4 coupling=low effort=M
- name: Drizzle + Postgres + pgvector + PGlite database package
- paths: packages/db/src/client.ts, packages/db/src/migrate.ts, packages/db/src/testing.ts, packages/db/src/index.ts, packages/db/drizzle.config.ts, packages/db/migrations/
- summary: Workspace package: pg Pool + drizzle client, boot-time migrate() that first runs CREATE EXTENSION IF NOT EXISTS vector, createTestDb() on PGlite with vector that applies migrations/*.sql, and conventions for hand-written migrations (long explanatory comments, CREATE INDEX IF NOT EXISTS, no CONCURRENTLY because the migrator runs in a transaction). 64 tables and 22 enums across 9 schema files.
- interface: createDb(), runMigrations(db), createTestDb(), schema re-exports, @vep/db/testing subpath
- external: drizzle-orm, drizzle-kit, pg, @electric-sql/pglite, env DATABASE_URL
- parameterise: Add pg_try_advisory_lock around migrate for multi-replica boot; give Pool options and an error handler; stop importing schema from @vep/db/testing in production code; make createTestDb use the journal; commit snapshots for hand-written migrations or the next drizzle-kit generate may re-emit them.
- evidence: Used by every test and by production on Railway; 9 migrations (0001, 0005-0008 hand-written)

## vep / atomic-serial-allocator  [platform]  reuse=5 maturity=4 coupling=low effort=S
- name: Atomic human-readable serial allocator (erp_counters)
- paths: packages/db/src/schema/erp.ts, packages/db/migrations/0007_serial_counters.sql, apps/api/src/modules/erp/service.ts, apps/api/test/serials.test.ts
- summary: nextSerial(scope) does an atomic upsert on a counters row, replacing count(*)+1 which collided between two clerks (money taken, receipt refused) and reused printed numbers after deletes. Migration 0007 seeds counters from the existing max suffix. A failed insert after allocation burns a number.
- interface: nextSerial(ctx, series): Promise<number> (module-private in erp/service.ts; table erp_counters with name and value columns); callers format ADM-yyyy-nnnn and RCPT/yyyy/nnnnn
- external: 
- parameterise: Prefix and format strings; per-day scopes (visitor passes); handle both {rows} and array driver result shapes.
- evidence: serials.test.ts documents the collision

## evntx / append-only-evidence-tables  [platform]  reuse=4 maturity=4 coupling=medium effort=S
- name: Append-only evidence tables enforced by grants and mutation-forbid triggers
- paths: packages/db/sql/040_append_only.sql, packages/db/sql/090_hardening.sql, packages/db/sql/010_grants.sql, packages/db/src/migrate.ts
- summary: Ledger, audit and approval-style tables get SELECT/INSERT grants only plus a manch_forbid_mutation trigger that blocks UPDATE/DELETE for every role including the owner
- interface: Trigger function public.manch_forbid_mutation (BEFORE UPDATE/DELETE per row and BEFORE TRUNCATE per statement)
- external: postgres 16 triggers
- parameterise: Rename the trigger function and list your own immutable tables
- evidence: rls.test.ts covers append-only behaviour for every listed table

## getfit / portable-export-import-bundle  [platform]  reuse=4 maturity=4 coupling=medium effort=L
- name: Tenant data export/import bundle (JSON + CSV + manifest, all-or-nothing import)
- paths: src/modules/portability/export.ts, src/modules/portability/import.ts, src/modules/portability/schema.ts, src/modules/portability/docs.ts, src/modules/portability/redact.ts, src/modules/portability/errors.ts, src/components/settings/zip.ts, src/components/settings/books.ts, src/components/settings/import-bundle.ts, src/components/settings/member-sheet.ts, scripts/export-schema.ts, docs/EXPORT_SCHEMA.md
- summary: Exports a JSON bundle plus a CSV per table plus a manifest with sha256 (59 tables exported, 10 excluded with stated reasons). schema.ts is the single source for exporter, importer and the generated EXPORT_SCHEMA.md (version 1.5.0). The importer does a dry-run plan then applies all or nothing, writing append-only tables last with content-derived ids for idempotency; redact.ts strips bearer tokens from /m/ links; a store-only zip with CRC32 is built in the browser.
- interface: buildExport, planImport/applyImport, schema.ts table descriptors, npm script that regenerates docs/EXPORT_SCHEMA.md
- external: 
- parameterise: Table descriptors and exclusion reasons; manifest version.
- evidence: src/modules/portability has 5 test files and 52 cases (csv, export, import, redact, custom-role-export); export.test.ts reads source to forbid account-standing checks on export.

## gmblr / alembic-guarded-migration-runner  [platform]  reuse=4 maturity=4 coupling=low effort=M
- name: Guarded Alembic migration runner (explicit release step)
- paths: api/migrate.py, migrations/env.py, migrations/versions/0001_research.py, migrations/versions/0006_horse_identity.py, docs/runbooks/database-migrations.md, api/tests/test_migrations.py
- summary: migrate_engine(engine) runs alembic upgrade head inside one transaction passed through config.attributes['connection']; refuses an existing unversioned schema (owned tables present without alembic_version) rather than stamping it; SQLite issues BEGIN IMMEDIATE (legacy mode otherwise commits DDL early), PostgreSQL takes pg_advisory_xact_lock(714092026); python -m api.migrate reads MIGRATION_DATABASE_URL so migration credentials stay out of the serving environment; never seeds data; env.py errors if run without the explicit connection. Revisions are frozen SQL independent of ORM edits; new colu…
- interface: python -m api.migrate; migrate_engine(engine); revision ids 0001_research ... 0006_horse_identity; runbook docs/runbooks/database-migrations.md.
- external: alembic 1.20.0, SQLAlchemy 2.0.52, env MIGRATION_DATABASE_URL, env DATABASE_URL (fallback)
- parameterise: Table list used for the unversioned-schema check, advisory lock key, script_location; optionally allow guarded downgrades for non-archive tables.
- evidence: 7 tests in test_migrations.py (fresh versioned and repeatable, cursor preserved, unversioned DB refused, separate credentials via subprocess, schema parity); PG integration job; revision 0001 applied to Railway staging, later revisions (to 0006) never applied there.

## gmblr / append-only-archive-versioned-corrections  [platform]  reuse=4 maturity=4 coupling=medium effort=M
- name: Append-only archive tables with trigger enforcement and versioned corrections
- paths: migrations/versions/0001_research.py, migrations/versions/0002_books_results.py, api/models.py (Forecast, MarketBook, Result, RaceEvent), api/app.py (publish_forecast, record_book, record_result, _latest_results)
- summary: Forecasts, race_events, market_books and results are immutable: BEFORE UPDATE/DELETE triggers raise 'immutable archive' on SQLite (RAISE(ABORT)) and PostgreSQL (shared reject_archive_change() plpgsql function). A correction is a new row; the latest version is chosen by (recorded_at desc, id desc) and a 'versions' count is returned; official results supersede provisional ones (409 RESULT_ALREADY_OFFICIAL when identical, RESULT_OFFICIAL_DIFFERS when not); content-hashed ids make a corrected source a new id. Publishing serialises against 'race starts' with a no-op guarded UPDATE that takes the r…
- interface: Tables forecasts, race_events, market_books, results (plus trigger function reject_archive_change); POST /operator/forecasts/books/results; GET /races/{id}/result, /races/{id}/forecast.
- external: SQLAlchemy 2.0.52, Alembic 1.20.0, PostgreSQL plpgsql
- parameterise: Make the immutable-table list a parameter of a migration helper (create_immutable(table)); expose a generic 'latest version per key' query helper; add a reasoned correction endpoint with audit rows.
- evidence: test_database_blocks_forecast_update, test_forecast_and_start_are_serialized, test_books_results.py (8), test_postgres.py (4, incl. immutable archive triggers); two PG tests passed on Railway staging 15 Sep 2026, all four on local PG16 3 Oct 2026.

## picasso / db-migrate-reset-seed-scripts  [platform]  reuse=4 maturity=4 coupling=medium effort=S
- name: Idempotent migrate, reset and seed scripts
- paths: scripts/migrate.ts, scripts/reset.ts, scripts/seed.ts, scripts/seed-data/, drizzle.config.ts, drizzle/
- summary: migrate.ts creates the vector and uuid-ossp extensions, runs drizzle migrate, applies rls.sql and prints a friendly message on ECONNREFUSED ...
- interface: npm run db:migrate / db:reset / db:seed / db:setup.
- external: drizzle-kit, tsx, DATABASE_URL
- parameterise: Seed content; extension list.
- evidence: Used in CI db:setup.

## stridez / db-prefixed-ulid-ids  [platform]  reuse=4 maturity=4 coupling=low effort=S
- name: Prefixed ULID identifiers with deterministic variant
- paths: src/lib/db/ids.ts
- summary: Ids are <prefix>_<26-char Crockford ULID> (about 37 prefixes such as usr, ses, sub, pay, inv, aud). newId is time-ordered random; deterministicId derives a 128-bit FNV-1a-based id from parts so imports and seeds are idempotent; isId validates shape. Recorded as one-way door 3 in the PRD.
- interface: ID_PREFIXES; type IdPrefix; ulid(atMs?); newId(prefix, atMs?); deterministicId(prefix, ...parts); isId(value, prefix?).
- external: 
- parameterise: Replace the prefix table with the new app's entities. Keep the 26-character body. Consider a stronger hash than FNV-1a for deterministicId if collision resistance matters.
- evidence: No dedicated id test file; exercised through tests/seed/determinism.test.ts and the notify and billing fixtures.

## tcktng / postgres-concurrency-guards  [platform]  reuse=4 maturity=4 coupling=medium effort=M
- name: Conditional-update claims, advisory locks and DB-level guards toolkit
- paths: src/lib/seating/locks.ts, src/lib/seating/tx.ts, src/lib/seating/invariants.ts, src/lib/jobs/runner.ts, src/lib/promo.ts, prisma/migrations/20260926000014_reserved_seating, prisma/migrations/20260702000002_search_trigram, scripts/lib/query-counter.ts, scripts/test-checkout-races.ts
- summary: The concurrency idioms the repo uses repeatedly: conditional updateMany as an atomic claim, pg_advisory_xact_lock per user, sorted row locks with FOR NO KEY UPDATE, retry wrapper, SQL triggers and CHECKs as a second line of defence, and a statement counter to keep query counts bounded.
- interface: Idioms: prisma.updateMany({where:{id, status:'Pending'}}) and check count; $queryRaw SELECT (more: platform.md)
- external: PostgreSQL 16, Prisma 6.19.2
- parameterise: Generic lock-level table per app; extract withTxRetry and lockRowsSorted helpers from the seating files.
- evidence: test-checkout-races, test-fulfil-claim-race, test-promo-cap, test-seat-* suites (more: platform.md)

## clinicos / sql-migration-runner  [platform]  reuse=5 maturity=3 coupling=low effort=S
- name: SQL file migration runner
- paths: backend/scripts/migrate.js
- summary: Runs backend/migrations/*.sql in lexical order tracked by a _migrations table; executed at every boot via npm start.
- interface: node scripts/migrate.js
- external: pg, env DATABASE_URL
- parameterise: Per-migration transactions, pg_advisory_lock, checksums, down migrations, dry run, real rollback.
- evidence: Ran 42 migrations in production; but all pending run in ONE transaction, no advisory lock, no checksums, migrate:rollback is a no-op alias.

## clinicos / csv-import-wizard  [platform]  reuse=5 maturity=3 coupling=medium effort=M
- name: CSV import wizard with job tracking
- paths: frontend/src/components/CSVImportWizard.jsx, backend/src/services/migration.js, backend/src/routes/migration.js, backend/src/scripts/migrateCsv.js, backend/migrations/007_migration_tool.sql, frontend/src/hooks/useMigration.js
- summary: Upload, column mapping, preview, import and progress UI backed by migration_jobs and migration_records tables with per-row results, normalisation and duplicate detection.
- interface: routes/migration.js job endpoints; CSVImportWizard component; migrateCsv CLI.
- external: multer, uuid
- parameterise: Entity schema, mapping presets, row validators, duplicate key, real CSV parser, SAVEPOINT per row.
- evidence: scratch/test-import.js; per-row errors share one transaction without SAVEPOINTs; CLI parser uses naive split; duplicates by exact phone only.

## getfit / postgres-rls-migration-kit  [platform]  reuse=5 maturity=3 coupling=medium effort=M
- name: Postgres RLS migration and schema parity test
- paths: drizzle/0001_rls.sql, drizzle/schema.ts, drizzle/parity.test.ts, drizzle/README.md, drizzle.config.ts
- summary: Hand-written RLS: app_user role, fail-closed app_current_tenant()/app_require_tenant(), transaction-local set_config('app.tenant_id', $1, true), FORCEd policies with WITH CHECK on every table, REVOKE UPDATE/DELETE plus app_reject_mutation triggers for append-only tables, an invoices_immutable trigger, four SECURITY DEFINER pre-tenant lookups, and a catalogue check that no money column is float. schema.ts is 1,841 lines (70 pgTable).
- interface: SQL functions app_current_tenant, app_require_tenant, app_reject_mutation; per-table policies; pre-tenant lookups app_published_branch_page, app_resolve_kiosk, app_resolve_staff_phone, app_resolve_staff_passkey
- external: drizzle-orm 0.38.4, drizzle-kit 0.30.6, postgres 3.4.9 (declared, unused), DATABASE_URL (drizzle-kit only)
- parameterise: Table list and the four SECURITY DEFINER lookups; generate the policy block from a table list rather than hand-copying.
- evidence: drizzle/parity.test.ts (20 cases) statically checks the SQL text. It has never been run against a real Postgres, so treat the SQL as designed, not proven.

## legalflow / sqlalchemy-session-kit  [platform]  reuse=5 maturity=3 coupling=low effort=S
- name: SQLAlchemy engine/session kit (SQLite dev, Postgres prod)
- paths: database.py (24 lines), requirements.txt (sqlalchemy, psycopg2-binary)
- summary: Env-driven engine: DATABASE_URL default sqlite:///./legal_flow.db, check_same_thread=False only for SQLite, SessionLocal(autocommit=False, autoflush=False), get_db() generator dependency, init_db() = Base.metadata.create_all. Gotchas: No migrations: create_all never alters existing tables; this caused the recorded is_deleted OperationalError incident. No postgres:// to postgresql:// normalisation (SQLAlchemy 1.4+ rejects the short scheme; whether Render emits it was not verified). No pool_pre_ping or pool sizing; versions unpinned.
- interface: engine, SessionLocal, get_db() -> Iterator[Session], init_db()
- external: env: DATABASE_URL, sqlalchemy, psycopg2-binary
- parameterise: Settings-driven URL with scheme normalisation; Alembic wiring instead of create_all; pool options; async variant.
- evidence: Runs locally on SQLite (progress.md); imported by main.py and four tools/ scripts; no tests.

## clinicos / pg-pool-database-layer  [platform]  reuse=4 maturity=3 coupling=low effort=S
- name: pg pool database layer
- paths: backend/src/config/database.js
- summary: Pool with query() slow-query warning, getClient() with double-release guard, SSL in production, URL fixups (prisma+postgres decoding, localhost to 127.0.0.1).
- interface: query(text, params), getClient(), pool.
- external: pg, env DATABASE_URL, env DB_POOL_MAX, env NODE_ENV
- parameterise: Drop prisma URL handling, make SSL verification configurable, per-request tenant setting for RLS.
- evidence: Production use; exercised by every scratch test; docstring wrongly claims RLS; pool error handler exits the process.

## clinicos / tenant-sequence-numbering  [platform]  reuse=4 maturity=3 coupling=low effort=S
- name: Per-tenant atomic sequence numbering
- paths: backend/src/services/patients.js, backend/migrations/002_tenants_users.sql
- summary: generateUHID uses UPDATE tenants SET uhid_sequence = uhid_sequence+1 RETURNING inside the caller's transaction; invoice and Rx numbers wrongly use Date.now() slices.
- interface: generateUHID(tenantId, client).
- external: 
- parameterise: Generalise to a tenant_counters(tenant_id, name, value) table plus prefix and format function; use for all document numbers.
- evidence: Deadlock lesson documented (must pass transaction client); patient tests in scratch.

## evntx / gap-free-document-numbering  [platform]  reuse=3 maturity=4 coupling=medium effort=S
- name: Gap-free per-series document numbering with pattern tokens
- paths: packages/core/src/numbering.ts, packages/db/sql/030_functions.sql, packages/core/src/admin/series.ts, apps/web/src/app/(app)/settings/series
- summary: Sequential numbers per series and financial year, allocated inside the caller's transaction through next_document_number() with a row lock so a rolled-back document returns its number
- interface: nextDocumentNumber(ctx, {gstinId, docType, date}) -> {number, sequence, fy, pattern}; renderSeries(); seriesProblems()
- external: postgres row lock, @manch/money fyOf/parseFyLabel
- parameterise: DEFAULT_SERIES_PATTERNS and the DocumentSeriesType enum
- evidence: packages/core/test/numbering.test.ts; used by every issuing flow

## getfit / gapless-document-numbering  [platform]  reuse=4 maturity=3 coupling=medium effort=S
- name: Gapless per-financial-year document counters
- paths: drizzle/0001_rls.sql, src/lib/sale.ts, src/modules/billing/invoice.ts
- summary: app_next_invoice_number(p_financial_year) and app_next_sale_number use a counter row locked FOR UPDATE (not a sequence) so numbers never skip on rollback; invoices are immutable after issue via trigger.
- interface: SQL functions app_next_invoice_number, app_next_sale_number; invoices_immutable trigger
- external: 
- parameterise: Counter scope (tenant, series, financial year) and the number format.
- evidence: Text checked by parity.test.ts; not run against a real database.

## gmblr / entity-identity-reconciliation-provenance  [platform]  reuse=3 maturity=4 coupling=high effort=M
- name: Entity identity enrichment with fill-only merge, cited provenance and review flags
- paths: api/app.py (HorseInput, _identity_changes, _microchips_held_elsewhere, _identity_entry, import_horse), migrations/versions/0006_horse_identity.py, api/tests/test_horse_identity.py, docs/runbooks/import-meeting.md
- summary: A stored entity only ever gains values it lacked: a null field is filled, an equal field is a no-op (409 IDENTITY_ALREADY_EXISTS), a different value refuses the whole write (409 IDENTITY_CONFLICT: <fields>, stored value stands), another entity's name is a conflict on 'name'. Every identity write must carry an identity_reference and is appended to identity_references JSON (reference, fields, recorded_at). Sensitive identifiers (15-digit microchips) are stored but stripped from public rows and rejected anywhere in public text (regex guard plus the entity's own chips); a chip held by another id …
- interface: POST /operator/horses (201 create, 200 with identity_added, 409 IDENTITY_CONFLICT/IDENTITY_ALREADY_EXISTS, 422 for microchip in public text); GET /horses/{id} omits microchips.
- external: SQLAlchemy 2.0.52, Pydantic validators
- parameterise: Replace horse/microchip with entity type and sensitive-identifier field list; make the name-key function and conflict policy pluggable; add reviewed-correction endpoint.
- evidence: 17 tests in test_horse_identity.py incl. concurrent identity writes on PG; browser check finds no 15-digit number on the public page; documented review workflow.

## stridez / cache-memory-ttl  [platform]  reuse=4 maturity=3 coupling=low effort=S
- name: Read-through cache with TTL registry (memory LRU; Redis seam unimplemented)
- paths: src/lib/cache.ts
- summary: A CacheDriver interface with an in-process LRU (2000 entries) and a named TTL registry (card 20s, today 30s, profile 120s, search 60s, ledger 60s), a cached(key, ttl, loader) helper and a cacheKeys builder. REDIS_URL is parsed and exposed as has.redis(), but the Redis driver is not written (the code is void has.redis()).
- interface: interface CacheDriver; cache(); TTL; cached<T>(key, ttl, loader); cacheKeys.
- external: env: REDIS_URL (declared, unused)
- parameterise: Add the Redis driver behind CacheDriver; make TTL a per-app registry; invalidate by key prefix.
- evidence: Used by tests/search/api.test.ts, tests/content/api.test.ts and tests/racing/queries.test.ts; no dedicated cache test.

## vep / row-lock-capacity-guard  [platform]  reuse=4 maturity=3 coupling=low effort=S
- name: Row-lock and partial-unique-index capacity guards
- paths: apps/api/src/modules/erp/service.ts, packages/db/migrations/0008_hostel_one_bed.sql, apps/api/test/capacity.test.ts
- summary: Pattern set for check-then-insert races: SELECT ... FOR UPDATE inside a transaction for capacity (library copies, hostel rooms, bus seats), a partial unique index (hostel_one_active_bed_per_student) when the invariant spans rows that different clerks lock separately, and a conditional UPDATE ... WHERE returned_at IS NULL for return-once. Tests use Promise.allSettled but PGlite serialises statements on one connection, so the lock tests probably cannot prove the lock on real Postgres (not verified).
- interface: issueBook, allocateHostelRoom, assignTransport as reference implementations
- external: 
- parameterise: Extract a withRowLock helper; run the concurrency tests against real Postgres in CI.
- evidence: capacity.test.ts; one exact-count assertion on the partial unique index

## legalflow / soft-delete-audit-model-pattern  [platform]  reuse=5 maturity=2 coupling=low effort=S
- name: Soft-delete + audit-column model conventions
- paths: models.py (generate_uuid L8-9; columns on Case L26-48, Hearing L63-78, Document L81-94), main.py (delete_case L401-413, delete_hearing L474-484, delete_document L537-547), gemini.md (invariant 4: no data is deleted)
- summary: Conventions: string UUID primary keys, created_by/updated_by FK to users plus created_at/updated_at (onupdate), is_deleted boolean filtered at query time, JSON column for tags, ISO date strings (YYYY-MM-DD) for dates. Gotchas: The is_deleted filter is hand-repeated in every query (no mixin or global filter); delete endpoints do not check it and hearing/document deletes silently succeed for missing ids. Dates are String columns; next_hearing_date on cases is denormalised and not recomputed when a hearing is deleted. tools/db_init.py keeps a second hand-copied model set that lacks is_deleted an…
- interface: Declarative pattern (no shared mixin yet): id, created_at, updated_at, created_by, updated_by, is_deleted
- external: sqlalchemy
- parameterise: Extract BaseModelMixin + SoftDeleteMixin with a default query filter; timezone-aware timestamps; real Date columns; audit-log table.
- evidence: In use in local dev; the schema-drift incident is recorded in progress.md; no tests.

## gmblr / row-count-keyed-lru-cache  [platform]  reuse=3 maturity=3 coupling=medium effort=S
- name: Row-count-keyed LRU caches for append-only data
- paths: api/app.py (_FormCache, _EvidenceCache, _cached_marginals)
- summary: In-process bounded OrderedDict + Lock caches whose key includes COUNT(*) of every source table, which is a valid invalidation signal only because those tables are append-only through the API (a write by another process is noticed the same way). Evidence report went to about 10 ms cached, board about 40 ms warm. The value is built outside the lock. Gotchas: invalid the moment any row can be updated or deleted without changing counts; per process only; adds count queries to every request; no TTL.
- interface: cache.get(db, key, build) -> value; _FormCache(size=32), _EvidenceCache(size=16).
- external: SQLAlchemy 2.0.52, functools.lru_cache
- parameterise: Pass the list of count queries and the key builder; optionally add max-age and a metrics hook.
- evidence: Behaviour exercised through test_board.py, test_evidence.py and test_recent_runs.py but no dedicated cache-invalidation unit test found; load numbers are self-reported in docs.

## planet-group / file-backed-content-store-crud  [platform]  reuse=3 maturity=3 coupling=high effort=M
- name: Directory-per-tenant JSON/Markdown content store with typed CRUD and fleet aggregation
- paths: apps/dashboard/src/lib/cities.ts
- summary: The dashboard data layer in one 1,139-line module. Store = cities/<id>/{city,directory,events,sources,monetization,inbox,media-manifest}.json, guides/*.md (gray-matter frontmatter), registries/{jobs,startups,industries,legends,creators}.json plus cities/_network/*. Provides list/summary aggregation (counts, drafts pending, build/audit/scraper/GSC status), review items, create/update/delete for guides, registry entries, events, media and sources, and network lead/subscriber helpers. REPO_ROOT resolves from CITY_OS_ROOT or by walking to the folder that contains cities/. Gotchas: Synchronous fs …
- interface: listCities(), getCitySummary(id), getCityReviewItems(id), updateReviewStatus, getEditableItem/saveEditableItem, createGuide, createRegistryItem, deleteItem, createManualEvent, deleteCityEvent, get/saveCitySources, get/saveCityDirectoryData, listCityMedia, get/saveCityMonetization, listNetworkLeads, recordPublicLead, getFleetAnalytics; constants REGISTRY_KEYS, REPO_ROOT, CITIES_DIR, DIST_DIR.
- external: gray-matter ^4.0.3, env:CITY_OS_ROOT, env:GSC_SERVICE_ACCOUNT_JSON (presence only), env:LEAD_WEBHOOK_URL
- parameterise: Generic Collection<T> definitions with a zod schema each; atomic writes (temp file + rename) and per-file locks; swap the backing store (SQLite/Postgres/object storage) behind the same interface; remove city vocabulary and the India defaults (Asia/Kolkata, INR, lat 15 / lng 73.8).
- evidence: Drives the production dashboard; helpers carry the path guards. Tests: none

## clinicos / redis-cache-helper  [platform]  reuse=3 maturity=2 coupling=low effort=S
- name: Fail-open Redis cache helper
- paths: backend/src/config/redis.js
- summary: cacheGet, cacheSet, cacheDel and publish helpers that never throw when Redis is down; used only for drug search and the health check.
- interface: cacheGet(key), cacheSet(key, value, ttl), cacheDel(key).
- external: ioredis, env REDIS_URL
- parameterise: Tenant-namespaced keys and default TTLs.
- evidence: Small and in production; no tests; publish has no subscribers.

## clinicos / db-seed-and-reset-scripts  [platform]  reuse=3 maturity=2 coupling=medium effort=S
- name: Seed and reset scripts
- paths: backend/scripts/seed.js, backend/scripts/seed_drugs.js, backend/scripts/seed-all-modules.js
- summary: Reference and demo data seeders; lesson that TRUNCATE CASCADE wipes reference tables so they must be re-seeded from SQL.
- interface: node scripts/seed.js and siblings.
- external: pg, bcryptjs
- parameterise: Refuse to run against production, no embedded connection strings, idempotent reference data.
- evidence: seed-all-modules.js embeds a fallback production-proxy connection string (secret path recorded); no environment guard.

## web-design / json-file-inventory-store  [platform]  reuse=2 maturity=2 coupling=low effort=S
- name: JSON-file inventory store with schema
- paths: server.js, inventory.json, architecture/schema/inventory_schema.json
- summary: Single JSON file persistence (getInventory/saveInventory) with a draft-07 schema and a /app/data volume fallback.
- interface: getInventory(), saveInventory(); DATA_DIR = /app/data if present else repo dir.
- external: 
- parameterise: Path, schema, atomic write with lock; swap for SQLite; separate credentials from data.
- evidence: Schema only; no locking between Node and Python writers; committed with live data.
