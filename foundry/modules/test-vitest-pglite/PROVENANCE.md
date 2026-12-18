# Provenance: test-vitest-pglite

Never copied into apps (`files.exclude`).

## Sources

- harness (primary): `tests/tmp-cleanup.ts` (a preload that patches mkdtemp in every form, removes only folders the process made inside the temp directory at a clean exit, keeps them after a failure or on request), `tests/runtime/helpers.ts` (a manual clock, temp folders per test, a server on 127.0.0.1 with a free port, requests made in process). Tests read: `tests/foundation/tmp-cleanup.test.ts`.
- stridez (primary): `tests/helpers/db.ts` (a PGlite twin of the real migration history, a reset that truncates every table, and a guard against resetting a database or data folder not named for tests), `vitest.config.ts` (setup file, timeouts, unstubbing), `src/lib/seed/rand.ts` (seeded streams named by label), `src/lib/seed/config.ts` (the anchor instant floored to the minute). Tests read: `tests/seed/determinism.test.ts`.
- edubuddy (secondary): `vitest.config.mts` (node environment, colocated tests), `src/db/seed/context.ts` (a seed context of seed, now and a log handed to every seeder).
- getfit (secondary): `src/server/seed.ts` (only `seedDatabase(handle, now)`: seed through the app's services with the instant passed in).
- tcktng (secondary): `scripts/run-tests.mjs` (each suite in its own process, chosen suites repeated per time zone: the idea behind `runWithTz`).
- vep (secondary): `packages/db/src/testing.ts` (an in-process PGlite running the same committed migrations in file-name order; here each file runs whole, and a drizzle `--> statement-breakpoint` marker is an SQL comment).
- rolo: listed by the plan, but its repository is not available on this machine; nothing was taken from it.

## Absorbed candidates

- vitest-pglite-kit
- test-kit-node
- seeded-data-rng

## Ledger lessons

| Ledger | Class | Where |
|---|---|---|
| L1078 | design | made a defect invariant: INV-test-vitest-pglite-1 (no reset of a database that is not plainly a test one; probe) |
| L1079 | design | INV-test-vitest-pglite-12 -> AGENT.md#gotchas (PGlite lacks sessions and extensions: keep the Postgres mode), backed by `test/pg/postgres.test.ts` and the contract run on both engines (INV-7) |
| L1084 | design | made a defect invariant: INV-test-vitest-pglite-4 (temp folders removed at a clean exit, kept after a failure) |
| L1085 | defect | INV-test-vitest-pglite-3 (inject a clock, never sleep) |
| L1099 | design | made a defect invariant: INV-test-vitest-pglite-5 (named streams; a new stream never shifts another) |
| L1100 | design | INV-test-vitest-pglite-13 -> AGENT.md#gotchas (seed through real services, with a check per seeder); `seedAll` passes `deps` and runs every `check` after all seeders |

Lessons not from the ledger, found while building: INV-2 (network guard, including DNS and UDP, and a swallowed refusal still fails), INV-6 (seeding refuses production before any seeder runs; dependency order), INV-7 (per-test schema isolation, TRUNCATE bypasses row triggers), INV-8 (children-first truncation, kept tables that reference reset ones refuse), INV-9 (cookies across calls), INV-10 (time-zone repetition restores TZ), INV-11 (fake third party on loopback only).

Acceptance: "same test file runs against PGlite and against pg-sandbox Postgres" -> `test/db.test.ts` runs `runDbContract` (from `test/db-contract.ts`) in the mode `DB_MODE` names: plain `npx vitest run` is the PGlite leg, `with-pg ... DB_MODE=postgres npx vitest run test/db.test.ts` the Postgres leg. "A test that opens a non-localhost socket fails with a network-guard error" -> `[INV-test-vitest-pglite-2] a test that opens a non-localhost socket fails its run under the setup file, even when it swallows the error` runs fixture test files in a child Vitest with the setup file and asserts the failure.

## Ported tests

| Source test | Status | New test title or reason |
|---|---|---|
| stridez `tests/seed/determinism.test.ts`: produces a byte-identical dataset for the same seed and instant | changed | [INV-test-vitest-pglite-5] discovered seeders give byte-identical data per seed, and a new seeder leaves the others' rows unchanged |
| stridez `determinism.test.ts`: produces an identical archive for a different time on the same race day | not applicable | that product's archive of race days; the general rule (one injected instant) is in `every seeder sees the same injected now and a log prefixed with its id` |
| stridez `determinism.test.ts`: produces a different dataset for a different seed | merged | [INV-test-vitest-pglite-5] a stream is byte-identical per seed and parts, and adding streams or draws elsewhere never changes it |
| stridez `determinism.test.ts`: quantises the anchor instant to the minute, so two runs a second apart agree | ported | days are relative to the injected now and floorToMinute makes runs in one minute identical |
| stridez `determinism.test.ts`: uses deterministicId everywhere, so no run-order or clock leaks into an id | not portable | ids are the app's own helper; this module only guarantees the stream (INV-5) and the injected instant |
| stridez `determinism.test.ts`: never emits a duplicate id within a table | not applicable | checks that product's seed data; a seeder's own `check` is where an app asserts it (INV-13) |
| stridez `determinism.test.ts`: never emits a duplicate slug within a table | not applicable | as above, that product's seed data |
| harness `tests/foundation/tmp-cleanup.test.ts`: removes folders made by mkdtempSync, fs.promises.mkdtemp and mkdtemp when the process ends cleanly | merged | [INV-test-vitest-pglite-4] folders made with mkdtemp inside the temp directory are removed at a clean exit, kept after a failure or on request |
| harness `tmp-cleanup.test.ts`: leaves them when the process fails, so the failure can be looked at | merged | [INV-test-vitest-pglite-4] folders made with mkdtemp inside the temp directory are removed at a clean exit, kept after a failure or on request |
| harness `tmp-cleanup.test.ts`: keeps them when HARNESS_KEEP_TMP=1, and never touches folders it did not make | changed | [INV-test-vitest-pglite-4] cleanupTmp removes every folder this process made (sync, callback and promise mkdtemp), and only those, and only inside the temp directory (the variable is FOUNDRY_KEEP_TMP) |
| harness `tmp-cleanup.test.ts`: does not remove a folder outside the temp directory, even one made with mkdtemp | merged | [INV-test-vitest-pglite-4] cleanupTmp removes every folder this process made (sync, callback and promise mkdtemp), and only those, and only inside the temp directory |
| (none) | new | [INV-test-vitest-pglite-1] refuses to reset a database not named like a test one, a remote server, or anything in production, and never echoes the URL |
| (none) | new | [INV-test-vitest-pglite-2] a socket or fetch to another machine fails with the network-guard error and is recorded |
| (none) | new | [INV-test-vitest-pglite-3] the clock never reads the wall clock and a day of timers fires in order without a real timer |
| (none) | new | [INV-test-vitest-pglite-7] writes in one test are gone in the next, identities restart, and kept reference data stays |
| (none) | new | [INV-test-vitest-pglite-9] Set-Cookie lands in the jar and goes back on the next call; Max-Age=0 and expiry remove it |

## Deviations

- `defineWorld` is a builder (`.with(name, factory).make(...)`) rather than one object of factories, so each factory's type sees the ones before it.
- `createTestDb` isolates by a fresh `foundry_test_` schema on the given server instead of creating a database per test; the server's database must still be named like a test one (`assertTestDatabase`) and is never `DATABASE_URL`.
- No `migrations/` folder and no `src/next.ts`: the module owns no tables and needs no Next glue. Fixture migrations live under `test/fixtures/migrations`.
- No `env` entries in `module.json`: a tooling module adds nothing to an app's `.env.example`; the test-run variables are listed in AGENT.md.
- The guard also refuses UDP and DNS lookups for other machines (the source guarded sockets and fetch only).
- The source's database-name test (`/test/i` anywhere in the name) matched names such as `contest`; it is now a whole word.
- The stream label encoding is made injective (`makeRand("a", "bc")` and `makeRand("ab", "c")` differ); a step helper of the source was not taken.
- Tests and the typecheck ran in a scratch copy of the repository under `/tmp` with `@electric-sql/pglite@0.6.3` installed there, because the root `node_modules` does not have it yet (the pin exists in `pins.json`).
