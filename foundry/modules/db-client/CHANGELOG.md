# Changelog

## 0.1.0

- [feat] `createDb` / `getDb` / `closeDb`: one Drizzle handle over postgres-js (pooled, prepared statements off for transaction poolers, statement and idle-in-transaction timeouts, SSL modes disable, require and verify-full) or embedded PGlite (on disk or in memory), cached on globalThis per key so hot reload keeps one pool.
- [security] A production-like process (APP_ENV production or staging, an unknown APP_ENV, a platform signal, or NODE_ENV=production with APP_ENV unset) never opens PGlite: a missing, blank or placeholder DATABASE_URL refuses, even when the driver is forced; `ALLOW_PGLITE_IN_PROD=true` is the only, demo-only, way through. `dbBootProblems` / `assertProductionSafe` name variables, never values.
- [feat] `queryRows`, `withTx`, `runScript`: the same plain rows and atomic scripts on both drivers; int8 is text on both.
- [feat] `createTestDb`, `applyMigrations`, `migrationScript`: in-memory test databases with migrations applied directory by directory in filename order, one transaction per file.
- [feat] Extensions on both drivers (`SUPPORTED_EXTENSIONS`); anything else is refused by name before connecting.
- [feat] Column helpers: `money` (bigint minor units, unit-suffixed name, safe-integer guard on write and read), `ts`, `createdAt`, `updatedAt`, `deletedAt`, `timestamps`, `softDelete`, `flag`, `id`, `ref`, `json`, `softDeleteWhere`, `updatedAtTrigger` (with the `dbc_set_updated_at` migration), and `countOrphans` for soft references.
- [feat] `lintSchema` (timestamps without a time zone, floating-point money, tables without a primary key) and `bin/check-data-layer.mjs` (`db:check`: schema push scripts, timestamps without a time zone, float money, an unguarded PGlite fallback, interpolated SQL; Drizzle, SQL and Prisma layouts).
- [feat] The neutral `TenantRunner` contract, `TenantScopeError`, `checkTenantId`, and the shared contract suite `test/tenant-scope-contract.ts`.
