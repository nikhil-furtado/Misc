# db-client

## Use when
A Drizzle app needs one database handle: postgres-js against real Postgres when `DATABASE_URL` is set, embedded PGlite (on disk, or in memory for tests) when it is unset outside production, and never PGlite in production. Also the shared column vocabulary (money in integer minor units, timestamptz, prefixed ids, soft delete), a schema lint, and `db:check`, a checker for the data-layer rules.
- If you need "a database in a test", use `createTestDb` (in-memory PGlite, migrations applied).
- If you need "rows from raw SQL", use `queryRows`: the same plain objects on both drivers.

## Not for
- Prisma apps: this module is Drizzle-only.
- Applying migrations at deploy time with checksums and a lock (db-migrate). `applyMigrations` here is for tests and local boots.
- Tenant isolation itself: tenancy-app-scoped or tenancy-rls implement `TenantRunner` and run the shared contract suite.
- Vector search on PGlite: `vector` is not among `SUPPORTED_EXTENSIONS` and is refused.

## Install
`foundry add db-client` (requires `core-config-env@1`, `core-ids-utils@1`; packages drizzle-orm, postgres, @electric-sql/pglite; drizzle-kit for development). Run `node bin/check-data-layer.mjs` (script `db:check`) in CI. Variables, from `src/env.ts`:

<!-- foundry:generated:env -->
| Variable | Required | Secret | Dev default | Purpose |
| --- | --- | --- | --- | --- |
| `DATABASE_POOL_MAX` | no | no | none | Most connections the postgres-js pool opens (default 10). Keep pool size times replicas under the server's limit. |
| `DATABASE_SSL` | no | no | none | disable, require (encrypted, certificate not checked) or verify-full. Unset leaves TLS to the URL's sslmode. |
| `DATABASE_STATEMENT_TIMEOUT_MS` | no | no | `30000` | statement_timeout and idle_in_transaction_session_timeout for every pooled connection, in ms; 0 turns them off. |
| `PGLITE_DATA_DIR` | no | no | `.data/pglite` | Directory of the embedded PGlite database used when DATABASE_URL is unset outside production; memory:// keeps it in memory. |
| `ALLOW_PGLITE_IN_PROD` | no | no | none | true lets a production or staging process run on embedded PGlite (a throwaway demo whose data is lost on restart). Never set it for real data. |

Reads, owned elsewhere: `DATABASE_URL`.
<!-- /foundry:generated:env -->

## Wire
```ts
// schema/orders.ts (a barrel schema/index.ts re-exports every table; drizzle.config.ts reads schema/*)
export const orders = pgTable("orders", { id: id("ord"), customerId: ref<"cus">("customer_id").notNull(),
  totalPaise: money("total_paise", { unit: "paise" }).notNull(), meta: json<Meta>("meta"), ...timestamps(), ...softDelete() });
// db.ts (server only)
export const handle = await getDb({ env: process.env, schema });        // cached on globalThis per key
assertProductionSafe(process.env);                                      // or pass dbBootProblems to assertBoot
const live = await handle.db.select().from(orders).where(softDeleteWhere(orders, eq(orders.customerId, c)));
```
Pure entry `db-client` (no driver loaded):
- Columns: `money(name, { unit })` (`MoneyUnit` paise, cents or minor; name must end in `_<unit>`; bigint, whole numbers within 2^53, `assertSafeMinor`), `ts(name)` (timestamptz, Date), `createdAt()`, `updatedAt()`, `deletedAt()`, `timestamps()`, `softDelete()`, `flag(name, default = false)`, `id(prefix)` (varchar(`ID_LENGTH`) with a core-ids-utils `newId` default), `ref<P>(name)` (soft reference, no FK), `json<T>(name)` (jsonb)
- `softDeleteWhere(table, ...conditions)`: `deleted_at IS NULL` and the conditions; `updatedAtTrigger(table, schema?)`: SQL for a migration that installs the `dbc_set_updated_at` trigger
- `lintSchema(schemaOrTables): SchemaFinding[]` (`SchemaRule`: timestamp-without-time-zone, float-money, no-primary-key); `MONEY_NAME` is the money-name pattern
- Guard: `isProductionLike(env, opts?)`, `dbBootProblems(env, opts?)` (a core-config-env `BootHook`: names only), `assertProductionSafe(env, opts?)` (throws `EnvError`); `DbGuardOptions` `{ platformSignals?, strict? }`
- Settings: `envSpec`, `dbSettings(env): DbSettings` (`url`, `poolMax`, `ssl`, `statementTimeoutMs`, `pgliteDir`, `allowPgliteInProd`, `problems`), `SSL_MODES`, `SslMode`
- Extensions: `SUPPORTED_EXTENSIONS`, `checkExtensions(names)` (RangeError naming the unsupported one), `SupportedExtension`
- Tenancy contract: `TenantRunner<Tx>` (`runInTenant(tenantId, fn)`), `TenantScopeError` (`code` TENANT_SCOPE), `checkTenantId(id)`; suite `test/tenant-scope-contract.ts`
- Types: `Db<S>`, `DbHandle<S>` (`db`, `driver`, `raw`, `close()`), `DbSchema`, `DriverName` (postgres or pglite)
Server entry `db-client/server`:
- `createDb({ env, driver?, schema?, url?, poolMax?, pgliteDir?, extensions?, prepare?, logger?, platformSignals? })`, `getDb({ ...same, key? })`, `closeDb(key?)`, `sslOption(mode)`; types `CreateDbOptions`, `DbLogger`
- `queryRows<T>(db | handle | tx, sql)` (bytea as plain `Uint8Array`), `withTx(db | handle, fn)` (type `Tx`), `runScript(handle, sqlText)` (multi-statement, atomic)
- `createTestDb({ schema?, extensions?, migrationsDirs?, own?, env?, platformSignals? })` (`TestDbOptions`), `applyMigrations(handle, dirs)`, `migrationScript(text)`, `DB_CLIENT_MIGRATIONS`, `countOrphans(db, child, parent)`

## Gotchas
- Production never falls back. In a production-like process (APP_ENV production or staging, an unknown APP_ENV, a platform signal, or NODE_ENV=production with APP_ENV unset) a missing, blank or placeholder `DATABASE_URL` makes `createDb` and `getDb` throw, even with `driver: "pglite"`. `ALLOW_PGLITE_IN_PROD=true` is for a throwaway demo only.
- The only platform signal by default is `RAILWAY_ENVIRONMENT_NAME=production` (core-config-env's `DEFAULT_PLATFORM_SIGNALS`). On another host pass the list you give `composeEnv` (keep the defaults in it) as `platformSignals` to `createDb`/`getDb` and the guard functions; as an `assertBoot` hook `dbBootProblems` also obeys the deployment's `strict`.
- `env` is required: pass `process.env` (or the generated env record). db-client reads nothing implicitly except `createTestDb`, which reads `process.env` only to refuse a production-like process. The driver does read: postgres-js fills parts missing from the URL from libpq's `PGHOST`, `PGPORT`, `PGUSER`, `PGPASSWORD` and `PGDATABASE`. `createDb` refuses a URL that is not `postgres://` or `postgresql://` (naming DATABASE_URL, never the value).
- Give every table a class and write it the class's way: reference (seeded, read-mostly), mutable (`timestamps()`), ledger (append-only: an immutability trigger in a hand-written migration, corrections are new rows), document-with-number (a unique number allocated in the database), soft-deletable (`softDelete()`, `softDeleteWhere` on every read). Seeds are deterministic (fixed ids and values, no clock or random) so tests can assert on them. No DDL at request time: schema changes ship only as migrations.
- Schema changes go through generated migrations and `db:migrate`, never a schema push: `db:check` fails a `db:push` or `drizzle-kit push` script.
- Integrity lives in the database: CHECK constraints, partial unique indexes and immutability triggers go in hand-written `migrations/NNNN_*.sql` beside the generated ones; files apply in filename order, each in its own transaction. Call `applyMigrations` with the generated directory first.
- `updatedAt()` is bumped by Drizzle updates only. Raw SQL skips it: install `updatedAtTrigger("table")` in a migration where the timestamp must be true (the module's own migration defines the function; apply `DB_CLIENT_MIGRATIONS` first).
- `ref()` has no foreign key. Check soft references with `countOrphans(db, child.col, parent.id)` in tests or a nightly job.
- Money is a JS number of minor units; a value past 2^53, a fraction or NaN throws on write, and a stored value past the range throws on read instead of rounding. Never `real`/`doublePrecision` for money (`lintSchema` and `db:check` fail it).
- postgres-js pools connections: a raw `BEGIN` through `db.execute` throws UNSAFE_TRANSACTION. Use `withTx` or `runScript`. Prepared statements are off by default (pgbouncer transaction mode); pass `prepare: true` for a direct connection.
- PGlite runs one query at a time, so it cannot show a race. Concurrency and lock tests belong in `test/pg/*.test.ts` on real Postgres (`tools/pg-sandbox/with-pg.mjs`).
- PGlite returns int8 as text here, as Postgres does, so `queryRows` gives the same shape on both: cast in SQL (`::int`) or use `money()` columns.
- An idle connection the server drops is replaced on the next query; postgres-js needs no pool `error` listener (a raw `pg` Pool does, or the process crashes).
- `getDb` caches the handle on globalThis per `key`, so hot reload reuses one pool; call `closeDb(key)` on shutdown and between test files that open real pools.
- `DATABASE_SSL=require` encrypts without checking the certificate; use `verify-full` for a public network.
- `db:check` rules: DL1 schema push script, DL2 timestamp without time zone (Drizzle, SQL, Prisma), DL3 float money or the `money` type, DL4 PGlite with no production guard, DL5 SQL built at run time (`sql.raw`, `.unsafe`, `$queryRawUnsafe` with a non-literal argument). Comments are ignored. Silence one line with a `data-layer-allow: <reason>` comment; scope with `data-layer.config.json` `{ include, exclude }`.
- A DL4 guard clears only the PGlite files it protects. It counts in the PGlite file itself, in a boot entry (`instrumentation.ts` / `instrumentation.node.ts` at the root or in `src/`, which clears every PGlite file), or in a module the PGlite file imports or that imports it (relative, `@/` or `~/`; that file only). A guard is `assertProductionSafe(env)` (in the PGlite file also `assertEmbeddedAllowed`), `dbBootProblems` passed to `assertBoot`/`bootProblems`, `assertNotProduction` where DATABASE_URL is known missing, or a throw/`process.exit` where a missing DATABASE_URL and production are both known. Known means from the enclosing `if` conditions in the same function (an `else` knows the negation) or an earlier `if (...) return` on the way (`if (NODE_ENV !== "production") return`, `if (url) return ...`); a list filled there (`missing.push`) and checked later (`if (missing.length === 0) return`) carries it. Never by proximity; a throw inside `try`, a nested function or a later statement does not count. Installed modules (`src/foundry/**`), `scripts/`, `seeds/`, tests and PGlite files never guard another file.
- A test-database helper outside test directories (`src/testing.ts` with `new PGlite()`) is DL4 too: put `// data-layer-allow: test helper` on or above its PGlite import, or exclude it in `data-layer.config.json`.

## Verify
`node bin/foundry.mjs verify db-client --strict`; tests on PGlite with `npx vitest run modules/db-client`, the real-Postgres leg with `node tools/pg-sandbox/with-pg.mjs --id db-client -- npx vitest run modules/db-client` (it fails without a server unless `FOUNDRY_PG_OPTIONAL=1`); smoke `node scripts/smoke-db.mjs` (both drivers).
