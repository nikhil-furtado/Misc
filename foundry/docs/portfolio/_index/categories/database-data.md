# database-data  (60 modules in 23 repos)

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

## web-dashboard / atomic-json-store-write-queue  [platform]  reuse=5 maturity=5 coupling=high effort=M
- name: Atomic JSON file store with serialised write queue
- paths: src/store.js
- summary: The persistence core inside the 5,476-line store: a single serialised enqueueWrite chain, atomicRewrite (temp file, fsync, rename, fsync parent dir), orphan temp sweep, readJson that quarantines a corrupt file as .corrupt-timestamp with a critical flag that refuses to boot on an empty fleet, debounced state writes, flush() on shutdown, config transactions with versions, read-inside-queue mutators and a __proto__ key guard.
- interface: enqueueWrite, atomicWrite, atomicRewrite, init, flush, getConfig, saveConfig, replaceConfig, withConfigTransaction, mutateIssues, mutateAlertActions, getCredentials, DATA_DIR
- external: DATA_DIR, RAILWAY_VOLUME_MOUNT_PATH, STATE_WRITE_DEBOUNCE_MS, STATE_WRITE_MAX_DELAY_MS
- parameterise: Extract the queue, atomic writer, quarantine reader and flush from the domain record functions; make the file list and critical-file set configurable. Single-process only, no cross-process locking.
- evidence: About 53 smoke titles mention store, atomic, quarantine or corrupt. Data-loss incidents recorded in MONITORING.md.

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

## gmblr / fastapi-app-factory-dualstack-server  [platform]  reuse=5 maturity=4 coupling=medium effort=M
- name: FastAPI app factory with dual-stack server and DB URL normalisation
- paths: api/app.py, api/serve.py, api/bootstrap.py, api/__init__.py
- summary: create_app() builds the FastAPI app around one SQLAlchemy engine: postgres:// and postgresql:// are rewritten to postgresql+psycopg://, SQLite gets PRAGMA foreign_keys=ON, a per-request Session dependency, a DB-reading /health and an engine-disposing lifespan; serve.py binds one dual-stack IPv6/IPv4 socket for Railway private networking.
- interface: create_app(database_url=None, operator_token=None, initialize=False) -> FastAPI (app.state.engine); python -m api.serve (PORT, default 8080); python -m api.bootstrap; GET /health
- external: fastapi==0.141.1, uvicorn==0.53.0, SQLAlchemy==2.0.52, psycopg[binary]==3.3.5, env: DATABASE_URL, OPERATOR_TOKEN, PORT
- parameterise: Split the 1,726-line create_app closure into APIRouters and move helpers out; make title and health 'mode' configurable; keep URL normalisation, FK pragma, session dependency, commit() IntegrityError->409 helper and the dual-stack listener as the reusable core.
- evidence: Used by every API test through conftest; staging API deployed and health-checked 15 Sep 2026; IPv4/IPv6 listener test; 448 pytest functions in the repo.

## gmblr / alembic-guarded-migration-runner  [platform]  reuse=5 maturity=4 coupling=low effort=S
- name: Guarded programmatic Alembic runner with separate migration credentials
- paths: api/migrate.py, migrations/env.py, migrations/versions/*.py, api/tests/test_migrations.py, docs/runbooks/database-migrations.md
- summary: migrate_engine(engine) runs 'alembic upgrade head' over a supplied connection in one transaction (SQLite BEGIN IMMEDIATE, PostgreSQL pg_advisory_xact_lock), refuses an unversioned schema that already holds owned tables, never seeds data, and python -m api.migrate reads MIGRATION_DATABASE_URL so the serving role never holds schema rights. Revisions are frozen snapshots independent of the ORM and only add nullable columns.
- interface: migrate_engine(engine); python -m api.migrate; migrations/env.py takes config.attributes['connection'] and raises when run any other way
- external: alembic==1.20.0, SQLAlchemy==2.0.52, env: MIGRATION_DATABASE_URL (falls back to DATABASE_URL for local use)
- parameterise: Pass the owned-table set and advisory-lock key as parameters; keep env.py's connection-injection pattern; template a new-revision checklist (add nullable columns, never edit an applied revision).
- evidence: 7 migration tests (fresh, repeatable, cursor preserved, legacy refused, separate credentials); PostgreSQL migration and restricted-role checks passed on Railway 15 Sep 2026 and on local PG16 3 Oct 2026.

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
- summary: Workspace package: pg Pool + drizzle client, boot-time migrate() that first runs CREATE EXTENSION IF NOT EXISTS vector, createTestDb() on PGlite with vector that applies migrations/*.sql, and conventions for hand-written migrations (long explanatory comments, CREATE INDEX IF NOT EXISTS, no CONCURRENTLY because the migrator runs in a transaction). 64 tables and 22 enums across 10 schema files (including enums.ts).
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

## edubuddy / drizzle-schema-helpers  [platform]  reuse=4 maturity=4 coupling=low effort=S
- name: Drizzle column helpers and schema barrel
- paths: src/db/schema/_helpers.ts, src/db/schema/index.ts
- summary: money() bigint-number column (names end _paise), id() varchar(32) ULID PK, ref() id-shaped column, ts() timestamptz, createdAt/updatedAt/deletedAt, flag(), typed json<T>(); barrel index re-exports one schema file per domain.
- interface: money, ts, createdAt, updatedAt (app-bumped, not a trigger), deletedAt, flag, id, ref, json.
- external: drizzle-orm/pg-core
- parameterise: Currency or unit suffix, id width and generator, optional FK-aware ref(). Gotchas: ref() declares no FK so only 59 FKs exist across 143 tables; enums are text with TS-only types so no CHECK constraints.
- evidence: Underpins all 143 migrated tables and the seed.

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

## gmblr / append-only-archive-versioned-corrections  [platform]  reuse=4 maturity=4 coupling=medium effort=M
- name: Append-only archive tables with DB-level immutability and versioned corrections
- paths: migrations/versions/0001_research.py, migrations/versions/0002_books_results.py, api/models.py, api/app.py, api/tests/test_books_results.py, api/tests/test_postgres.py
- summary: Forecasts, race events, market books and results are insert-only: SQLite RAISE(ABORT) triggers and a PostgreSQL plpgsql reject_archive_change() trigger refuse UPDATE and DELETE, the serving role is granted no UPDATE on them, every row carries source_reference and a server-set published_at/recorded_at, and corrections are new rows (official result supersedes provisional; a provisional differing from a stored official is refused RESULT_OFFICIAL_DIFFERS).
- interface: Insert-only tables + 'latest version' query (_latest_results orders by recorded_at desc, id desc); POST /operator/{forecasts,books,results} return 409 FORECAST_IMMUTABLE, BOOK_IMMUTABLE, RESULT_IMMUTABLE on replay
- external: SQLAlchemy==2.0.52, alembic==1.20.0, PostgreSQL plpgsql triggers (no extra package)
- parameterise: Parameterise the table list and trigger names; extract the 'latest version per key' helper; generate the grants for the serving role from the same list; make the reason codes configurable.
- evidence: Trigger behaviour proven on PostgreSQL (test_postgres_archives_reject_update_and_delete) and SQLite; 8 books/results tests; README documents that results are append-only with official supersession.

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

## web-dashboard / backup-restore-with-preview  [platform]  reuse=4 maturity=4 coupling=high effort=L
- name: Backup and restore with merge/replace preview
- paths: src/backup.js
- summary: Format 2 export of config and record files with credentials as ciphertext plus a key fingerprint, planImport that previews merge or replace before applying, size ceilings, no bearer links or tokens in the file, users.json excluded, invoices planned separately and never merged.
- interface: buildExport, parseBackup, planImport, applyImport, prepareRestore, planInvoices, restoredInvoicesFile, invoicesRestoreStep, mergeRecords, mergeProblem, FORMAT, VERSION, RECORD_FILE_NAMES
- external: DATA_DIR, DASHBOARD_SECRET (fingerprint compare), POST /api/config/import with a 32mb JSON parser
- parameterise: RECORD_FILE_NAMES and per-record merge rules; keep the preview-then-apply flow and the never-export-links rule.
- evidence: About 41 smoke titles mention backup or restore. Body of the file only skimmed by this survey.

## cc / prisma-postgres-data-layer  [platform]  reuse=5 maturity=3 coupling=low effort=S
- name: Prisma + Postgres data layer (client singleton, Auth.js tables, seed, SQL export)
- paths: agencyos/src/lib/db.ts, agencyos/prisma/schema.prisma, agencyos/prisma/seed.ts, agencyos/prisma/setup.sql, agencyos/package.json
- summary: PrismaClient globalThis singleton (dev hot-reload safe, error-only logging in prod), Auth.js adapter-compatible User/Account/Session/VerificationToken models, cuid ids, createdAt/updatedAt on every model, composite uniques for (clientId, month, year), idempotent upsert seed script (tsx), and a generated setup.sql for pasting into the Supabase SQL editor.
- interface: import { db } from '@/lib/db' (also exported as `prisma`); npm run db:push / db:seed / db:reset; prisma/setup.sql
- external: @prisma/client 5.22.0, prisma 5.22.0, @auth/prisma-adapter 2.11.1, tsx, env: DATABASE_URL
- parameterise: Use Json/jsonb or relations instead of String JSON; real migrations (prisma migrate) plus CI drift check against setup.sql; add @@index on FK columns; tenant id on every model; separate demo seed from production bootstrap
- evidence: 11 of 16 models queried by 14 route files in a deployed app; schema generates cleanly (verified: prisma generate 5.22.0)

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

## edubuddy / dual-driver-postgres-client  [platform]  reuse=5 maturity=3 coupling=low effort=S
- name: One database, two drivers (PGlite locally, pg in production)
- paths: src/db/client.ts, src/db/migrate.ts, drizzle.config.ts, next.config.ts
- summary: A single drizzle client picks node-postgres when DATABASE_URL is set, otherwise PGlite at PGLITE_DIR; drivers are lazily required; the handle is cached on globalThis to survive Next HMR; migrate.ts and drizzle.config.ts switch the same way; serverExternalPackages keeps WASM and sockets out of the bundle.
- interface: db, Database type, isManagedPostgres, PGLITE_DIR, schema; pool max default 10, idle 30 s, connect timeout 10 s; DATABASE_SSL=require uses rejectUnauthorized:false.
- external: drizzle-orm, pg, @electric-sql/pglite, env: DATABASE_URL, DATABASE_SSL, DATABASE_POOL_MAX, PGLITE_DIR
- parameterise: App name in the globalThis keys, schema import; expose one queryRows() to hide db.execute returning an array on PGlite versus {rows} on pg (rowsOf is copy-pasted in 4 files); fail fast in production when DATABASE_URL is absent (today it silently falls back to ephemeral PGlite); verify certificates.
- evidence: PGlite path exercised by all tests and the seed; the pg path is not exercised by any test in the repo.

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

## mrko / pg-pool-and-transactions  [platform]  reuse=5 maturity=3 coupling=low effort=S
- name: Lazy pg pool with query helpers and a transaction pattern
- paths: agency-os/src/lib/portfolio-db.ts
- summary: Singleton Pool from DATABASE_URL (max 20, idle 30 s, connect timeout 5 s, TLS without verification in production), portfolioQuery/portfolioQueryOne, and syncProjectTags showing BEGIN/COMMIT bulk upsert.
- interface: portfolioQuery<T>(sql, params): T[]; portfolioQueryOne<T>(sql, params): T/null; syncProjectTags(projectId, tagNames).
- external: pg@8.21.0, DATABASE_URL, NODE_ENV
- parameterise: Pool settings from env, proper TLS CA, withTransaction helper, statement timeout, rename away from portfolio.
- evidence: Backs every route in the app; no tests.

## rolo / prisma7-pg-adapter-neon-setup  [platform]  reuse=5 maturity=3 coupling=low effort=S
- name: Prisma 7 + pg driver adapter + Neon Postgres wiring
- paths: backend/src/lib/prisma.ts, backend/prisma.config.ts, backend/prisma/prisma.config.ts, backend/package.json, backend/.gitignore, backend/prisma/schema.prisma (generator and datasource blocks)
- summary: Prisma 7 layout: generator 'prisma-client' with output ../src/generated/prisma (gitignored, regenerated by postinstall 'prisma generate'), datasource URL supplied through prisma.config.ts (defineConfig, dotenv/config), runtime client built from PrismaPg(new pg.Pool({connectionString})) and cached on globalThis outside production. Postgres on Neon via DATABASE_URL.
- interface: export const prisma (PrismaClient singleton); prisma.config.ts datasource.url from env.
- external: prisma 7.4.2, @prisma/client 7.4.2, @prisma/adapter-pg 7.4.2, pg 8.19.0, dotenv 16.6.1 (transitive, undeclared), env: DATABASE_URL
- parameterise: One prisma.config.ts only (root one has schema+migrations path, nested one is a stub); use Neon pooled URL or @neondatabase/serverless adapter on Vercel; add pool max/idle settings; adopt prisma migrate. GOTCHAS: Neon needs sslmode=require; @neondatabase/serverless is installed but unused.
- evidence: Schema pushed to Neon and connectivity verified (progress.md Session 7). No prisma/migrations directory (db push workflow). Import path '@/generated/prisma/client' compiles in the logged lint run. Tests: None.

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

## edubuddy / ulid-id-kit  [platform]  reuse=4 maturity=3 coupling=low effort=S
- name: ULID, public code and deterministic id helpers
- paths: src/lib/id.ts
- summary: newId (26-char Crockford ULID), newPrefixedId, newPublicCode (QR-safe), newCorrelationId (UUID) and deterministicId(seed) built on SHA-256 for reproducible seeds (a hand-rolled 64-bit hash collided).
- interface: newId, newPrefixedId(prefix), newPublicCode(len=12), newCorrelationId, deterministicId(seed).
- external: node:crypto
- parameterise: None needed; note newId is not monotonic within the same millisecond and deterministicId must never be used on a write path.
- evidence: Used for every primary key and across the seed; no unit tests.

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
- name: Identity-by-name registry with fill-only enrichment, conflict surfacing and private identifiers
- paths: api/app.py, migrations/versions/0006_horse_identity.py, api/models.py, api/tests/test_horse_identity.py, docs/runbooks/import-meeting.md
- summary: A registry entity keyed by a name-derived id gains published identity (microchips, foaling date, colour, sire, dam, former names) only by fill-if-empty writes, each cited in identity_references; a different value is a 409 IDENTITY_CONFLICT that writes nothing, a shared identifier on another id is stored and flagged for review but never merged, and microchips never appear in any public response or public text field.
- interface: POST /operator/horses -> 201 created / 200 {identity_added[]} / 409 IDENTITY_ALREADY_EXISTS / 409 IDENTITY_CONFLICT: <fields>; response may list microchips_shared_with; GET /horses, /horses/{id} omit microchips
- external: pydantic==2.13.5, SQLAlchemy==2.0.52
- parameterise: Replace the horse-specific field set with a configurable 'identity fields' list, keep the cite-every-write, fill-only, conflict-never-overwrites and private-identifier rules, add a correction/merge workflow.
- evidence: 17 identity tests including concurrent writes on PostgreSQL; runbook with a review procedure; real import of 328 horses; no correction endpoint yet.

## rolo / drift-sqlite-local-store  [platform]  reuse=4 maturity=3 coupling=medium effort=S
- name: Drift SQLite local store with reactive queries
- paths: lib/core/database/tables.dart, lib/core/database/app_database.dart, lib/core/database/app_database.g.dart
- summary: Drift 2.28 database 'rolo_db.sqlite' in the app documents dir via NativeDatabase.createInBackground. Four tables (Contacts, ContactLists, Interactions, ContactListMembers). schemaVersion 5 with an ALTER TABLE migration for contact_lists.rules. Stream queries (watchAllContacts, watchContactsInList join, watchListMemberCount aggregate). Arrays stored as JSON TEXT (tags, allEmails, allPhones, socials, specialDays).
- interface: AppDatabase: getAll*/watchAll*, insert/update/delete, member queries; tables.dart table classes with @DataClassName.
- external: drift 2.28.2, drift_dev 2.28.0, sqlite3_flutter_libs 0.5.41, path_provider, build_runner 2.5.4
- parameterise: Table definitions generated from the Foundry entity spec; real migration steps per version; FTS5 virtual table for search. GOTCHAS: columns added in earlier schema versions (socials, tags, specialDays, ...) have no from<N upgrade branch; text primary keys from timestamps; no indexes; withLength(max:100) on fullName forces callers to truncate; no foreign-key cascade; search is a linear in-memory c…
- evidence: Core of the running app: every screen reads through StreamProviders. Generated .g.dart (3,905 lines) is committed. onUpgrade only handles from<5; no migration tests. Tests: None.

## rolo / csv-vcard-import-export  [platform]  reuse=4 maturity=3 coupling=medium effort=S
- name: CSV/vCard export and CSV import with header synonyms
- paths: lib/features/contacts/domain/contact_repository.dart (exportContactsToCsv, exportContactsToVCard, importContactsFromCsv, _findCol), lib/features/settings/presentation/settings_screen.dart, lib/features/contacts/presentation/contacts_screen.dart
- summary: CSV export with 14 columns (name, email, company, title, phone, location, industry, tier, health, fan stage, LinkedIn, tags, notes, last interaction). vCard 3.0 export (FN, N, EMAIL, TEL, ORG, TITLE, ADR, URL;TYPE=LinkedIn, NOTE). CSV import maps headers by synonym lists (name/full name/display name, first/given, last/family/surname, email/e-mail, phone/mobile/cell, company/organization, title/job title/role) and skips rows without a name. Delivered through share_plus and file_picker.
- interface: ContactRepository: exportContactsToCsv()->String, exportContactsToVCard()->String, importContactsFromCsv(String)->int.
- external: csv 7.1.0 (CsvEncoder/CsvDecoder), share_plus 12.0.1 (SharePlus.instance.share), file_picker 10.3.10
- parameterise: Column map per entity; vCard import; streaming export to a file; dedupe strategy option. GOTCHAS: vCard values are not escaped or folded; import does not dedupe or read tags/notes; export shares as text rather than a file (size limits); repeated import duplicates.
- evidence: Build errors for the csv package API change were fixed (build_error_final*.txt) and the feature ships in settings. No tests or sample files. Tests: None.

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

## web-dashboard / history-jsonl-day-index  [platform]  reuse=3 maturity=4 coupling=medium effort=M
- name: Append-only JSONL history with in-memory day index
- paths: src/history.js
- summary: A check log in history.jsonl with 90-day retention and a size ceiling, indexed in memory per site per local day so uptime, latency baselines, daily series, incidents and window uptime never re-parse the 32 MB file; prune in place; sampling-confidence rules for thin data.
- interface: init, sync, note, rebuild, uptimeStats, uptimeStatsBulk, latencyBaseline, dailySeries, localDailyStats, setZone, incidents, windowUptime, coverage, readRaw, pruneInPlace, samplingConfidence
- external: HISTORY_RETENTION_DAYS (default 90), MAX_HISTORY_BYTES, DATA_DIR
- parameterise: Record shape (site id, ok, latency, status) and the time-zone setter are monitor-specific; the index-by-day pattern generalises to any time-series log.
- evidence: About 13 smoke titles mention history.

## legalflow / soft-delete-audit-model-pattern  [platform]  reuse=5 maturity=2 coupling=low effort=S
- name: Soft-delete + audit-column model conventions
- paths: models.py (generate_uuid L8-9; columns on Case L26-48, Hearing L63-78, Document L81-94), main.py (delete_case L401-413, delete_hearing L474-484, delete_document L537-547), gemini.md (invariant 4: no data is deleted)
- summary: Conventions: string UUID primary keys, created_by/updated_by FK to users plus created_at/updated_at (onupdate), is_deleted boolean filtered at query time, JSON column for tags, ISO date strings (YYYY-MM-DD) for dates. Gotchas: The is_deleted filter is hand-repeated in every query (no mixin or global filter); delete endpoints do not check it and hearing/document deletes silently succeed for missing ids. Dates are String columns; next_hearing_date on cases is denormalised and not recomputed when a hearing is deleted. tools/db_init.py keeps a second hand-copied model set that lacks is_deleted an…
- interface: Declarative pattern (no shared mixin yet): id, created_at, updated_at, created_by, updated_by, is_deleted
- external: sqlalchemy
- parameterise: Extract BaseModelMixin + SoftDeleteMixin with a default query filter; timezone-aware timestamps; real Date columns; audit-log table.
- evidence: In use in local dev; the schema-drift incident is recorded in progress.md; no tests.

## gmblr / row-count-keyed-lru-cache  [platform]  reuse=3 maturity=3 coupling=medium effort=S
- name: Per-process LRU cache invalidated by append-only table row counts
- paths: api/app.py
- summary: Expensive derived reports (meeting form, jockey/trainer records, venue evidence with a bootstrap) are cached per app instance in a bounded OrderedDict keyed by the query plus the row counts of the append-only input tables, so any write by any process changes the key and nothing needs explicit invalidation.
- interface: cache.get(db, key_parts, build) -> value
- external: stdlib collections.OrderedDict, threading.Lock, functools.lru_cache
- parameterise: Turn into a reusable class taking a list of count-queries; only valid for insert-only tables.
- evidence: Docs report a local rehearsal: board about 40 ms warm and evidence about 10 ms cached; relies on append-only invariants that triggers enforce.

## planet-group / file-backed-content-store-crud  [platform]  reuse=3 maturity=3 coupling=high effort=M
- name: Directory-per-tenant JSON/Markdown content store with typed CRUD and fleet aggregation
- paths: apps/dashboard/src/lib/cities.ts
- summary: The dashboard data layer in one 1,139-line module. Store = cities/<id>/{city,directory,events,sources,monetization,inbox,media-manifest}.json, guides/*.md (gray-matter frontmatter), registries/{jobs,startups,industries,legends,creators}.json plus cities/_network/*. Provides list/summary aggregation (counts, drafts pending, build/audit/scraper/GSC status), review items, create/update/delete for guides, registry entries, events, media and sources, and network lead/subscriber helpers. REPO_ROOT resolves from CITY_OS_ROOT or by walking to the folder that contains cities/. Gotchas: Synchronous fs …
- interface: listCities(), getCitySummary(id), getCityReviewItems(id), updateReviewStatus, getEditableItem/saveEditableItem, createGuide, createRegistryItem, deleteItem, createManualEvent, deleteCityEvent, get/saveCitySources, get/saveCityDirectoryData, listCityMedia, get/saveCityMonetization, listNetworkLeads, recordPublicLead, getFleetAnalytics; constants REGISTRY_KEYS, REPO_ROOT, CITIES_DIR, DIST_DIR.
- external: gray-matter ^4.0.3, env:CITY_OS_ROOT, env:GSC_SERVICE_ACCOUNT_JSON (presence only), env:LEAD_WEBHOOK_URL
- parameterise: Generic Collection<T> definitions with a zod schema each; atomic writes (temp file + rename) and per-file locks; swap the backing store (SQLite/Postgres/object storage) behind the same interface; remove city vocabulary and the India defaults (Asia/Kolkata, INR, lat 15 / lng 73.8).
- evidence: Drives the production dashboard; helpers carry the path guards. Tests: none

## ecom / pg-access-and-boot-schema  [platform]  reuse=4 maturity=2 coupling=low effort=S
- name: Postgres access helper with DB-boot retry and idempotent schema init
- paths: db.py:1-157, app.py:28-54
- summary: _db() context manager (new psycopg2 connection per call, commit/rollback, postgres:// to postgresql:// rewrite), init_db() with CREATE TABLE IF NOT EXISTS and ALTER TABLE ADD COLUMN IF NOT EXISTS, and _init_db_with_retry (6 attempts, exponential from 1.5 s) so a PaaS app survives the database not being ready.
- interface: db._db(), db.init_db(), app._init_db_with_retry(attempts=6, base_delay=1.5)
- external: psycopg2-binary, env: DATABASE_URL
- parameterise: Replace with pooled connections, versioned migration runner with advisory lock and per-file transaction, timestamptz/jsonb types, ON DELETE rules, read env after load_dotenv()
- evidence: No tests. Retry and URL-scheme rewrite are production lessons recorded in comments; schema has no migration table and DDL runs in every process at boot.

## edubuddy / statutory-sequential-numbering  [platform]  reuse=4 maturity=2 coupling=low effort=S
- name: Gap-sensitive sequential numbers (invoices, receipts, certificates)
- paths: src/server/ledger/payments.ts, src/db/schema/fees.ts, src/db/schema/core.ts
- summary: Unique (tenant, number) indexes for invoices, receipts and certificates and a number format <code>/RCT/<year>/<5-digit seq>; a race fails loudly on the unique index rather than issuing a duplicate. Implementation is count(*)+1.
- interface: issueReceipt number scheme; indexes invoices_number_uq, receipts_number_uq, certificates_serial_uq.
- external: 
- parameterise: Replace count+1 with a counter row under FOR UPDATE (nextNumber(tenant, series, period)) plus gap auditing.
- evidence: Format regex asserted in one test; concurrency not tested. A failed race has no retry, so in a payments flow a debited customer could lack a receipt.

## edubuddy / soft-delete-recycle-bin  [platform]  reuse=4 maturity=2 coupling=low effort=M
- name: Soft delete column and recycle bin snapshot table
- paths: src/db/schema/_helpers.ts, src/db/schema/core.ts
- summary: deletedAt() helper on families, persons, enrolments, documents and staff plus recycle_bin(snapshot, purgeAfter, restoredAt); policy is no hard deletes.
- interface: deletedAt(), table recycle_bin.
- external: 
- parameterise: Central softDelete/restore/purge service and a query helper that always filters.
- evidence: No code performs soft delete, restore or purge. Some read queries filter deleted enrolments; apaarCoverage does not, and no query filters deleted persons.

## rolo / sync-config-and-job-audit-tables  [platform]  reuse=4 maturity=2 coupling=low effort=S
- name: SyncConfig and EnrichmentJob generic tables
- paths: backend/prisma/schema.prisma (SyncConfig, EnrichmentJob)
- summary: SyncConfig(userId, platform, accountEmail, direction pull/push/bidirectional, frequency manual/hourly/daily/twiceDaily, lastSyncAt, lastSyncToken Text, status active/paused/error, errorMessage) unique on (userId, platform, accountEmail): per-integration, per-account connection state and incremental-sync cursor. EnrichmentJob(userId, contactId, status queued/processing/completed/failed, source, result Json, createdAt, completedAt): audit row per AI/background job.
- interface: Prisma models SyncConfig, EnrichmentJob; upsert key userId_platform_accountEmail.
- external: Prisma schema
- parameterise: Use enums for status/direction/frequency; replace EnrichmentJob.contactId with subjectType+subjectId; add attempts, nextRunAt, lockedAt for a real worker; add cost/token columns for AI jobs. GOTCHAS: statuses are free strings; frequency is decorative.
- evidence: Both tables are written by routes (google sync, notion sync, link, enrich). frequency and direction are stored but no scheduler or code branch reads them. No tests. Tests: None.

## cc / next-route-handler-crud-pattern  [platform]  reuse=3 maturity=2 coupling=medium effort=M
- name: Next.js route-handler CRUD pattern over Prisma
- paths: agencyos/src/app/api/clients/route.ts, agencyos/src/app/api/clients/[id]/route.ts, agencyos/src/app/api/tasks/route.ts, agencyos/src/app/api/shoots/route.ts, agencyos/src/app/api/users/route.ts, agencyos/src/app/api/retainers/route.ts, agencyos/src/app/api/crm-leads/route.ts, agencyos/src/app/api/campaigns/route.ts, agencyos/src/app/api/leads/route.ts
- summary: Repeated shape for every resource: `auth()` -> 401, parse query filters, prisma findMany with `select` includes, map to a view shape (ISO dates, JSON.parse'd arrays, nested {id,name}), try/catch -> JSON error with 500; POST/PATCH build data explicitly or spread the body. Dynamic segment uses Next 15+ `params: Promise<{id}>`.
- interface: GET/POST/PATCH/PUT/DELETE exports per route.ts; filters via searchParams (status, clientId, assigneeId, month, year, stage, source)
- external: next/server NextRequest/NextResponse, @/lib/auth, @/lib/db
- parameterise: Generate handlers from a resource config (model, filters, view mapper, zod schema, permission) instead of copy-paste; uniform error envelope; pagination; ownership/tenant scoping; allow-list updatable fields
- evidence: 36 handlers across 15 files; live against Postgres in the deployed app per WORK_LOG; no tests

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

## expenseflow / sqlite-bootstrap-wal  [platform]  reuse=3 maturity=2 coupling=low effort=S
- name: Idempotent SQLite bootstrap with WAL and seeded first admin
- paths: tools/db_init.py, app.py
- summary: init_db() creates six tables, indexes, a try/except ALTER migration, default settings and the boss/accounts users from env at every boot; _db() opens connections with a 15 s timeout, WAL and synchronous NORMAL.
- interface: init_db(); app._db() -> sqlite3.Connection (row_factory Row). db_init.py lines 19-128; app.py lines 64-69.
- external: sqlite3 (stdlib), env: DATABASE_PATH, BOSS_TELEGRAM_ID, ACCOUNTS_CHAT_ID
- parameterise: Replace with Foundry's Postgres plus real migrations; keep the patterns (WAL for single-file deploys, env-seeded first admin, idempotent bootstrap); one connection factory; CHECK constraints for status and role.
- evidence: Runs at every boot of both entrypoints; no tests; other modules open their own connections without WAL pragmas or close-on-error; no foreign keys or CHECK constraints.

## edubuddy / import-dry-run-and-open-export  [platform]  reuse=4 maturity=1 coupling=low effort=L
- name: Migration job with dry-run diff, rollback window and open data export
- paths: src/db/schema/compliance.ts
- summary: migration_jobs (status machine uploaded to committed or rolled_back, columnMappings with confidence, dryRun {willCreate, willMerge, willSkip}, anomalies, rollbackAvailableUntil) and data_exports (scope, schemaVersion, documents flag).
- interface: tables migration_jobs, data_exports.
- external: 
- parameterise: Implement column mapper, diff and rollback executor.
- evidence: Pure schema; mapper, dry-run diff and rollback are unbuilt.

## mrko / crm-action-dispatch-dal  [platform]  reuse=2 maturity=2 coupling=high effort=L
- name: Single action-dispatch CRM endpoint with hand-written DAL
- paths: agency-os/src/app/api/crm/route.ts, agency-os/src/lib/db/index.ts, agency-os/src/lib/db-client.ts
- summary: POST /api/crm {action,id,data} switch over about 40 insert/update/delete actions, GET syncAll over 15 tables, snake/camel mappers and a buildUpdate dynamic SET builder; errors swallowed.
- interface: POST /api/crm {action,id?,data?}; GET /api/crm?action=syncAll; db-client wrappers dbInsertClient, dbUpdateInvoice, dbSyncAll.
- external: pg
- parameterise: Generate dispatcher and mappers from an entity registry; per-entity authorisation; return server ids.
- evidence: 994-line DAL; bugs found by reading (JSONB array serialisation, id divergence); session-exists-only authorisation; no tests.

## web-design / json-file-inventory-store  [platform]  reuse=2 maturity=2 coupling=low effort=S
- name: JSON-file inventory store with schema
- paths: server.js, inventory.json, architecture/schema/inventory_schema.json
- summary: Single JSON file persistence (getInventory/saveInventory) with a draft-07 schema and a /app/data volume fallback.
- interface: getInventory(), saveInventory(); DATA_DIR = /app/data if present else repo dir.
- external: 
- parameterise: Path, schema, atomic write with lock; swap for SQLite; separate credentials from data.
- evidence: Schema only; no locking between Node and Python writers; committed with live data.

## mrko / schema-bootstrap-endpoints  [platform]  reuse=2 maturity=1 coupling=medium effort=S
- name: Idempotent schema bootstrap endpoints (setup and migrate)
- paths: agency-os/src/app/api/supabase/setup/route.ts, agency-os/src/app/api/portfolio/migrate/route.ts, agency-os/src/lib/portfolio-schema.sql, agency-os/supabase/schema.sql
- summary: setup creates 16 crm_* tables with IF NOT EXISTS and reports table status; migrate runs portfolio-schema.sql with a regex splitter that silently skips comment-prefixed chunks (7 of 19 executed in simulation).
- interface: POST/GET /api/supabase/setup (any session); POST /api/portfolio/migrate (owner).
- external: pg
- parameterise: Replace with a versioned migration runner and applied-migrations table.
- evidence: Splitter simulated with node; supabase/schema.sql is stale and unused.
