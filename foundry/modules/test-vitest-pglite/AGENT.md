# test-vitest-pglite

## Use when
A module or app needs a test world for code that touches Postgres: an in-process PGlite by default, a real Postgres 16 on demand (the same test file passes on both), one fresh schema per test database, a manual clock instead of sleeps, a network guard that fails any call to another machine, temp-folder cleanup, and seed data that is byte-identical per seed.
- If you need "a database in my test", call `createTestDb({ migrations })` in `beforeAll` and `db.reset()` in `beforeEach`.
- If you need "demo or fixture data", write seeders with `defineSeeder` and run them with `seedAll`, drawing only from `ctx.rand`.

## Not for
- Browser or end-to-end tests, load tests, or anything that needs a deployed service.
- Seeding a production or staging database: `seedAll` and every reset refuse it.
- Testing Postgres extensions, locking between sessions or server settings on PGlite: run that file in the Postgres mode.

## Install
`foundry add test-vitest-pglite` (requires `core-config-env@1`; packages `@electric-sql/pglite`, `postgres`, `vitest` at the pinned versions, normally dev dependencies of the app). It declares no app variables; a test run reads these:

| Variable | Meaning |
| --- | --- |
| `DB_MODE` | `pglite` (default) or `postgres`; anything else refuses |
| `FOUNDRY_PG_URL` | the Postgres server for the `postgres` mode, set by `node tools/pg-sandbox/with-pg.mjs -- <command>`. `DATABASE_URL` is never read |
| `FOUNDRY_REQUIRE_PG` | `1` makes a missing server an error instead of a skipped leg |
| `FOUNDRY_PG_ALLOW_REMOTE` | a reason to allow a server that is not this machine (default: refused) |
| `FOUNDRY_KEEP_TMP` | `1` keeps temp folders for inspection |
| `FOUNDRY_TEST_SHUFFLE` | an integer seed shuffles test order (read by `vitestBase`) |

## Wire
```ts
// vitest.config.ts
import { defineConfig } from "vitest/config";
import { vitestBase } from "./foundry/test-vitest-pglite/src/server";
export default defineConfig({ test: vitestBase({ include: ["test/**/*.test.ts"] }) });
// a test file
const db = await createTestDb({ migrations: "migrations" });   // beforeAll; db.close() in afterAll
await db.reset({ keep: ["plan_kind"] });                        // beforeEach: TRUNCATE ... RESTART IDENTITY, children first
const rows = await db.query<{ id: number }>("INSERT INTO org (name) VALUES ($1) RETURNING id", ["a"]);
```
Pure exports (`src/index.ts`):
- `makeRand(seed, ...parts): Rand` (a named stream; `label`, `next()`, `int(min, max)`, `float(min, max)`, `pick(items)`, `weighted([[item, weight], ...])`, `bool(p)`, `shuffle(items)`, `sample(items, count)`, `gauss(mean, sd)`, `fork(...parts)`), `round(value, places = 2)`; types `Rand`, `SeedPart`
- `ManualClock(start)`: `now()`, `date()`, `setTimeout(fn, ms)`, `clearTimeout(id)`, `pending()`, `tick(ms)`, `set(at)`
- `toMs(at)`, `daysAgo(n, now)`, `daysFrom(n, now)`, `floorToMinute(at)`; type `Instant` (Date, epoch ms or ISO text with an offset)
- `defineSeeder({ id, after?, run, check? })`, `orderSeeders(seeders)`, `seedAll({ seeders, seed, now, deps, env, log? }) -> { order }`, `insertChunked(rows, size, insert) -> chunks`; types `Seeder`, `SeedCtx` (`id, seed, rand, now, deps, log`), `SeedAllOptions`
- `defineWorld<D>().with(name, factory).make({ deps, now, seed?, overrides? })`; types `WorldBuilder`, `WorldCtx`, `Factory`, `MakeWorldOptions`
- `callRoute(handler, { method?, url?, headers?, body?, cookies?, context?, wrap? }): Promise<Response>`, `CookieJar({ now? })` (`set`, `get`, `entries`, `header(path)`, `absorb(res)`); types `RouteHandler`, `CallRouteOptions`
- `assertTestDatabase({ url? | dataDir? }, { env, allowRemote? })`, `parsePgUrl(url): PgTarget`, `isLocalHost(host)`, `looksLikeTestName(name)`, `TEST_SCHEMA_PREFIX`; types `PgTarget`, `TestDatabaseTarget`, `GuardOptions`
- `truncationOrder(tables, foreignKeys)`; type `ForeignKey`
Node exports (`src/server.ts`): `createTestDb(opts) -> TestDb` (`mode, schema, client, query, exec, tables, foreignKeys, reset, close`), `testDbMode()`, `postgresLeg() -> { run, reason }`, `installNetworkGuard({ allowHosts? })`, `uninstallNetworkGuard()`, `networkGuardInstalled()`, `takeBlockedAttempts()`, `assertNoBlockedAttempts()`, `NetworkGuardError`, `installTmpCleanup({ keep? })`, `tempDir(prefix?)`, `cleanupTmp()`, `trackedTmpDirs()`, `insideTmp(dir)`, `startFakeHttp(routes) -> { url, requests, close }`, `runWithTz(zones, suite)`, `discoverSeeders(roots, { file? })`, `vitestBase(opts)`, `SETUP_FILE`, `readTestEnv()`.

## Gotchas
- PGlite has one session and only its own extensions. Advisory locks between sessions, `SKIP LOCKED` between workers, extensions and server settings are tested in the Postgres mode: put them in a file guarded by `describe.skipIf(!postgresLeg().run)` and run it under `with-pg`.
- Seed through the app's real services handed in as `deps`, not raw inserts that skip its rules, and give each seeder a `check`. Draw only from `ctx.rand`; a seeder's stream is named by its id, so a new seeder never changes another's rows.
- Never sleep in a test: inject `clock.now` and drive it with `tick`. `vi.useFakeTimers` is not needed and does not mix with it.
- Every test database is a fresh `foundry_test_<pid>_<hex>` schema; `reset` refuses once the connection has left it. Keep only lookup tables; keeping a table that references a reset one refuses.
- `reset` uses TRUNCATE, so row triggers do not fire: append-only tables are emptied too.
- The guard refuses everything but loopback, unix sockets and `allowHosts`. A test that swallows the refusal still fails in `afterEach`. Child processes and native libraries are outside it.
- `postgres` mode never falls back to PGlite, and `DATABASE_URL` is never read, so a developer's own database is never reset.
- `with-pg` hands a unix-socket URL (`?host=/dir`); `new URL()` refuses it, `parsePgUrl` reads it. On the pool use `sql.begin` or `sql.reserve`, never a raw `BEGIN`.
- Temp folders are removed at a clean exit only; a failing run keeps them for inspection.

## Verify
```
foundry verify test-vitest-pglite --strict
TZ=Asia/Kolkata npx vitest run modules/test-vitest-pglite && TZ=UTC FOUNDRY_TEST_SHUFFLE=7 npx vitest run modules/test-vitest-pglite
node tools/pg-sandbox/with-pg.mjs --id test-vitest-pglite -- sh -c 'DB_MODE=postgres npx vitest run modules/test-vitest-pglite/test/db.test.ts modules/test-vitest-pglite/test/pg'
node tools/scanners/guard.mjs modules/test-vitest-pglite --copy-set --layer tooling --kind lib
```
Green: all exit 0 (`with-pg` exits 4 where no Postgres 16 is installed; verify exits 1 only on runtime checks not installed yet).
