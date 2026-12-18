# Changelog

## 0.1.0

- [feat] `createTestDb`: one test database per suite in its own `foundry_test_` schema, on in-process PGlite by default or on a real Postgres 16 with `DB_MODE=postgres` and `FOUNDRY_PG_URL`; migrations applied in file-name order; `reset({ keep })` empties tables children first with `TRUNCATE ... RESTART IDENTITY`.
- [security] Nothing resets a database that is not plainly a test one: production and staging refuse first, a server's database must be named like a test one and be on this machine, a PGlite folder must name a test database, `DATABASE_URL` is never read and the Postgres mode never falls back to PGlite.
- [security] Network guard: under the setup file a socket, fetch, UDP send or DNS lookup for another machine fails with `NetworkGuardError` and is recorded; a refusal the test swallows still fails it.
- [security] `seedAll` refuses production, staging and an ambiguous `NODE_ENV` before any seeder runs.
- [feat] Named random streams (`makeRand`, `fork`), seeders in dependency order with checks (`defineSeeder`, `seedAll`, `discoverSeeders`, `insertChunked`), worlds of factories (`defineWorld`).
- [feat] `ManualClock` with timers driven by `tick`, date helpers on an injected instant, `runWithTz`.
- [feat] `callRoute` and `CookieJar` for route handlers in process, `startFakeHttp` for a third party on loopback, temp-folder cleanup at a clean exit, and `vitestBase` with the setup file.
