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
- [security] `db:check` DL4 is no longer cleared by installed modules (`src/foundry/**`, `.foundry/**`), scripts, tests, the checker itself, PGlite files or words in comments: a boot guard must be a real call or a production-gated throw on a missing DATABASE_URL in app code.
- [fix] `db:check` catches tokens before `push`, aliased and namespaced pg-core imports, the `money` type, and `sql.raw` / `.unsafe` / `$queryRawUnsafe` with any non-literal argument.
- [security] `platformSignals` reach `createDb`, `getDb` and the guard functions; `dbBootProblems` honours assertBoot's `strict`; `createTestDb` refuses a production-like process; `createDb` refuses a non-postgres URL scheme, naming DATABASE_URL only.
- [fix] `queryRows` returns bytea as a plain `Uint8Array` on both drivers; `lintSchema` judges camelCase money names; `migrationScript` ends a statement whose chunk closes with a comment line.
- [security] `db:check` DL4 guards are read from statements, not co-occurrence: a throw or exit counts only under if conditions (or an earlier if-return) that establish a missing DATABASE_URL and production, and a guard clears only the PGlite files it protects (a boot entry clears all, an imported or importing module its own client).
- [fix] `db:check` DL2 reads any quoted column name; findings are reported once per rule, file and line.
