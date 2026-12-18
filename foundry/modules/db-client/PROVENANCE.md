# Provenance: db-client

Never copied into apps (`files.exclude`).

## Sources

- edubuddy (primary): `src/db/client.ts` (driver chosen by DATABASE_URL, lazy driver import, DATABASE_SSL handling, the `queryRows` result-shape normaliser; its silent PGlite fallback in production is the cautionary bug, not taken), `src/db/schema/_helpers.ts` (money as bigint number mode with a `_paise` suffix, `ts`, `createdAt`, app-bumped `updatedAt`, `deletedAt`, `flag`, `id`, `ref`, `json<T>`), `src/db/schema/core.ts` (how the helpers are used across a large schema).
- nitksaa (primary): `src/db/index.ts` (postgres.js pool sizing, `prepare: false` for a transaction pooler), `src/db/migrate.ts` (migrations only through the migrate script), `src/db/migrations/` (CHECK constraints, a trigram extension, partial indexes and an immutability trigger as hand-written SQL beside generated SQL).
- stridez (primary): `src/lib/db/client.ts` (dual driver cached on globalThis, DATABASE_POOL_MAX, PGLITE_DATA_DIR, in-memory mode, relaxedDurability), `src/lib/db/migrate.ts` (migrations applied per file in order; the hand-written BEGIN that postgres-js refuses), `src/lib/db/ids.ts` (prefix-typed ids), `drizzle/0001_integrity.sql` (integrity as triggers and CHECKs). Tests read: `tests/db/postgres-driver.test.ts`. Also read: `src/instrumentation.ts` (its boot guard: an early return outside production, a missing-DATABASE_URL test and `process.exit` in one function, the shape the checker's structural guard rule recognises; a real boot guard in app code suppresses DL4 repo-wide).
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

Checker on the source repositories (read-only, re-run in fix round 1): edubuddy exits 1 with DL1 at `package.json:17`, DL4 at `src/db/client.ts:16` (the known production PGlite fallback) and DL5 at `src/db/seed/index.ts:44` (`sql.raw` of a built TRUNCATE); stridez exits 1 with DL1 at `package.json:21` and six DL5 (`sql.raw`/`.unsafe` of migration statements and column names in `src/lib/db/migrate.ts` and `src/lib/seed/write.ts`), and no DL4 (its client falls back too, but `src/instrumentation.ts` is recognised as the boot guard); nitksaa exits 1 with DL1 at `package.json:18` and six DL5 (`sql.raw` of column names in `src/lib/enrichment/*.ts` and `src/lib/outreach/rates.ts`); its `scripts/seed-perf.ts` refuses production but is a script, so it is not taken for a boot guard. The new DL5 hits are the widened rule (any non-literal argument to `sql.raw`/`.unsafe`) working as intended: each needs a `data-layer-allow` reason or `sql.identifier`. Each repository keeps a `db:push` script for local use, which the doctrine forbids as a deploy path.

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
| none | new | [INV-db-client-21] an app with db-client installed under src/foundry still gets DL4 for an unguarded PGlite client; the installed copy itself is clean |
| none | new | [INV-db-client-22] a file that imports PGlite is never a boot guard for another file, even when it guards itself |
| none | new | [INV-db-client-23] words in comments, unrelated assertions and scripts are not guards; a production-gated throw on a missing URL is |
| none | new | [INV-db-client-24] each evasive shape is still caught: tokens before push, aliased and namespaced pg-core, the money type, SQL built at run time |
| none | new | [INV-db-client-25] platform signals the app declares reach the database guard, and a BootHook's strict deployment is honoured |
| none | new | [INV-db-client-26] createTestDb refuses a production-like caller, by default judged on process.env |
| none | new | [INV-db-client-27] a chunk ending in a comment line after an unterminated statement still ends that statement |
| none | new | [INV-db-client-28] a URL that is not postgres:// or postgresql:// is refused before connecting, naming DATABASE_URL and never the value |
| none | new | [INV-db-client-32] a guard clears only the PGlite files it protects: a boot entry clears all, a related module its own client, anything else none |
| none | new | [INV-db-client-33] plausible app files that do not refuse to boot never clear DL4: at their own path, as the boot entry, or imported by the client (and its positive twin: shapes that refuse to boot in production on a missing URL do clear DL4) |
| none | new | [INV-db-client-34] DL4 fires for a file that opens PGlite with its URL from a config object, never naming the variable |
| none | new | [INV-db-client-35] DL2 reads any quoted column name, a finding is reported once per rule and line, and a test helper outside test dirs is silenced on its import line |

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
- `createTestDb` reads `process.env` (when no `env` is passed) for one purpose only, to refuse a production-like process. This is the one implicit environment read, chosen over a process-independent default because a default that never refuses would not guard anything; its public contract is otherwise unchanged (`env` and `platformSignals` are optional). test-vitest-pglite also exports a `createTestDb`; ownership is left to the integrator.
- Doctrine from the data-layer-conventions candidate that is not machine-checked is in AGENT.md Gotchas and the design lessons INV-db-client-29 (table classes: reference, mutable, ledger append-only, document-with-number, soft-deletable), INV-db-client-30 (deterministic seed) and INV-db-client-31 (no DDL at request time). The checker does not test them: a table's class and a request handler's DDL are not visible to a grep.

## Fix round 1

Verdict findings and what changed:
- Major, DL4 switched off by installed modules: guard detection skips `src/foundry/**`, `.foundry/**`, `scripts/`, tests, the checker's own file and any file importing PGlite, and judges code with comments removed. A guard is a call (`assertProductionSafe`, `dbBootProblems` as a value, `assertNotProduction` in a file that refers to DATABASE_URL; in the PGlite file itself also `assertEmbeddedAllowed`) or a throw/`process.exit` in the same top-level block as a missing-DATABASE_URL test and a "production" test. Calls are looked for with strings blanked, so the checker's own text is not a guard either (its self-exclusion is defence in depth, an equivalent mutant). INV-db-client-21, 22, 23 with probes; old mutants M19 and M23 killed.
- DL1/DL2/DL3/DL5 gaps: tokens or a version before `push`; aliased and namespaced pg-core imports; the `money` type in SQL and `@db.Money` in Prisma; `sql.raw`, `.unsafe`, `$queryRawUnsafe`, `$executeRawUnsafe` with any non-literal argument (a type signature is skipped); `.query`/`.execute` with interpolated or concatenated SQL over a wider keyword list (M20 killed). DL4 also flags a PGlite file that constructs PGlite without naming DATABASE_URL. INV-db-client-24.
- lintSchema snake-cases a column name before the money test (INV-db-client-11). platformSignals flow through createDb, getDb, isProductionLike, dbBootProblems and assertProductionSafe; dbBootProblems honours assertBoot's `strict` (INV-db-client-25). createTestDb refuses a production-like caller (INV-db-client-26). queryRows normalises bytea and bytea[] to plain Uint8Array (INV-db-client-5 covers it on both drivers). migrationScript appends `\n;` when a chunk's last statement is unterminated, ignoring trailing comment lines (INV-db-client-27). createDb refuses a non-postgres scheme (INV-db-client-28).
- Test strength: an inactive live customer (M27), a NULL reference (M26) and the prepare default (M15) are asserted. M17 and M18 stay equivalent (a multi-statement simple query is one implicit transaction); M24 and M25 near-equivalent as the verdict says.
- Temp directories: every test that makes one removes it in afterAll; the 92 leftover directories from round 1 were deleted.

## Fix round 2

Verdict findings and what changed:
- Major, DL4 guard judged by co-occurrence and clearing the whole repository: guard analysis moved to `bin/data-layer-guards.mjs` (a statement reader: functions, if/else, early returns, try blocks; no proximity or same-block rule). A guard counts only where it protects: in the PGlite file, in a boot entry (`instrumentation.ts` / `instrumentation.node.ts` at the root or in `src/`, clears every PGlite file) or in a module the PGlite file imports or that imports it (relative, `@/`, `~/`; clears that file only). A throw/exit counts only where the enclosing if conditions or an earlier if-return in the same function establish a missing DATABASE_URL and production (stridez's `NODE_ENV !== 'production'` return and `missing.push` list are followed); `assertNotProduction` only under a missing-URL test; `dbBootProblems` only as an argument of `assertBoot`/`bootProblems`. The verdict's eight shapes plus a try-caught throw, a URL variable of another function, a dev-only throw and a throw in a returned arrow are negative fixtures, each tried at its own path, as the boot entry and imported by the client (INV-db-client-33); scoping is INV-db-client-32. Mutant O11 is the INV-33 probe. stridez keeps no DL4 (guard src/instrumentation.ts), edubuddy keeps DL4 src/db/client.ts:16; tcktng src/lib/tokens.ts and mrko's pool getter are no longer guards. AGENT.md's DL4 gotcha states the rule as coded.
- Minor, untested PGLITE_OPEN alternative: INV-db-client-34 (config-object URL with `new PGlite` and `PGlite.create`; type-only import raises nothing), probe = mutant O6. Mutant O14 is moot: `assertNotProduction` now counts only under a missing-URL test, covered by INV-23.
- Minor, test helper outside test dirs: AGENT.md says to put `data-layer-allow` on or above its PGlite import or exclude it; INV-db-client-35 shows both the finding and the silencing. No file-name exemption was added (a name is not a guard).
- Minor nits: DL2 accepts any quoted column name; findings are de-duplicated by rule, file and line (INV-db-client-35).
- Minor, assertBoot message masking: a core-config-env interface question, recorded as an open issue for the integrator; core-config-env was not edited.
