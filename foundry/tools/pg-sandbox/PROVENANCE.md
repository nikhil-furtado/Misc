# Provenance: pg-sandbox

This file is never copied into an app. It names the repositories the unit learned from; nothing else in the unit may.

## Sources

All four sources are references (the brief marks them `reference`): they test against PGlite or against a database
the developer provides, and none starts a cluster. The tool itself is new code written to FRAMEWORK-SPEC 10.4.

| Source file (read only) | Candidate ref | What was taken |
|---|---|---|
| edubuddy `vitest.config.mts` (20 lines) | vitest-pglite-kit | Tests get their own database location by configuration, never the development one; one exclusive owner per data directory. Here: every run gets its own `mkdtemp` directory and port, and the URL is set by the wrapper, overriding whatever the outer shell holds. |
| evntx `packages/db/test/rls.test.ts` (414 lines), `packages/db/test` (4 files) | test-rls-golden-acceptance | What a real-Postgres leg must be able to prove: forced row-level security for a non-superuser, non-bypass role, zero rows of the other tenant, refused cross-tenant inserts, all through the postgres-js driver inside `sql.begin`. `test/fixtures/pg-capabilities.mjs` checks the sandbox supports exactly that. |
| stridez `tests/helpers/db.ts` (160 lines), `vitest.config.ts` (42 lines) | vitest-pglite-kit | The refusal to touch a database that is not a test one (born from a truncated development database): here the wrapper removes every outer variable that points at a database, by name (`PG*`, `DATABASE_URL`/`_URI`, `*_DATABASE_URL`/`_URI`, `DATABASE_*_URL`, `POSTGRES_*`, `POSTGRESQL_*`, `DB_URL`, `*_DB_URL`, `DIRECT_URL`; a superset of the toolchain's Python test sandbox rule) and by value (a `postgres://`/`postgresql://` URL or a libpq conninfo, whatever the name), and points `DATABASE_URL` and `FOUNDRY_PG_URL` at the sandbox (INV-pg-sandbox-1), and `stop.mjs` removes only marked sandbox directories (INV-pg-sandbox-2). |
| vep `packages/db/src/testing.ts` (35 lines) | vitest-pglite-kit | The same committed migrations on the test database as in production: the reason the end-to-end and `db-migrate` legs run on this real cluster and not only on PGlite. |

The note behind the postgres-js test (a first managed-Postgres deploy failed with `UNSAFE_TRANSACTION`, a driver path
no test had run) comes from the brief's notes about stridez; `test/consumers.test.mjs` now reaches that exact error.

## Absorbed candidates

None (the brief lists 0). The references above belong to `test-vitest-pglite` and `tenancy-rls`, which own the
harness and the golden RLS suite; this unit provides the cluster they run on.

## Ported tests

The sources hold two test files (evntx `rls.test.ts`, `migrations.test.ts`); the other source files are configuration
and helpers with no tests.

| Source test | Status | New test or reason |
|---|---|---|
| rls: discovers the tenant tables from information_schema | not portable | needs an application schema; belongs to `tenancy-rls` (golden RLS suite) |
| rls: every tenant table has RLS enabled and forced with the tenant policy | ported (capability) | consumers.test.mjs: "postgres-js over FOUNDRY_PG_URL: advisory locks, SKIP LOCKED, forced RLS and the pooled-transaction refusal are real" (one forced-RLS table) |
| rls: no table with a tenant_id column is readable by the app role without a policy | not portable | schema-wide discovery; `tenancy-rls` |
| rls: the fixture populated most tenant tables for both tenants | not portable | application fixture |
| rls: sees zero rows of tenant B and exactly its own rows, in every table | ported (capability) | same consumers test: tenant a sees only its row |
| rls: cannot insert rows carrying tenant B id into any table | ported (capability) | same consumers test: the smuggled insert is refused by the policy |
| rls: cannot update or delete tenant B rows, or move its own rows to tenant B | not portable | per-table application behaviour; `tenancy-rls` |
| rls: without tenant context the app role sees no tenant rows at all | not portable | application policy; `tenancy-rls` |
| rls: tenant, app_user and memberships are scoped to the current tenant | not portable | application tables |
| rls: a session variable pointing at tenant B ... cannot be smuggled via the owner bypass GUC | not portable | application bypass setting; `tenancy-rls` |
| rls: append-only tables: app role cannot UPDATE or DELETE / owner stopped by the trigger | not portable | application triggers; `sec-audit-log`, `db-integrity` |
| rls: constrained evidence tables (six tests) | not portable | application evidence rules |
| rls: pre-auth SECURITY DEFINER lookups (eight tests) | not portable | application functions; `auth-sessions` |
| migrations: are idempotent: re-running migrate changes nothing | not portable | needs the migration runner; `db-migrate` runs it on this cluster |
| migrations: app role grants follow the append-only / platform rules | not portable | application grants |
| migrations: the app role is not a superuser and cannot bypass RLS | ported (capability) | consumers test: the policy is checked as a `nosuperuser nobypassrls` role, because the sandbox superuser bypasses RLS (AGENT.md gotcha) |
| migrations: SECURITY DEFINER functions are owned by the owner role with a pinned search_path | not portable | application functions |

## Deviations

1. The cluster listens on its unix socket only (`listen_addresses=''`); the "free port" names the socket and is unique
   per run, which is what keeps two runs apart. No TCP port is opened, so no other local process can reach a cluster
   by guessing a port, and network guards that refuse TCP do not get in the way. `FOUNDRY_PG_URL` uses libpq's
   empty-host form with `host=` and `port=` parameters, as the toolchain's `db_backend` documents.
2. `with-pg` also sets libpq's `PGHOST`, `PGPORT`, `PGUSER`, `PGDATABASE` for the child. The acceptance line
   `with-pg.mjs -- psql "$FOUNDRY_PG_URL" -c 'select 1'`, typed in a shell, expands the variable to an empty string
   before `with-pg` starts; `psql ""` then connects through those variables, so the line works exactly as written.
3. `with-pg` sets `FOUNDRY_REQUIRE_PG=1` for the child unless the caller set a value: a run that provides Postgres
   should fail, not skip, when a client library is missing. Not in the brief; recorded here.
4. Extras the brief does not list, each because the acceptance needs it: a detached watcher (`reaper.mjs`) so a
   SIGKILLed `with-pg` still leaves nothing behind; `stop.mjs --stale`; `start.mjs --check`; `FOUNDRY_PG_BINDIR` to
   point at another bin directory (also how the "machine without the binaries" acceptance is demonstrated); and
   `legStatus()`, the one mapping from `with-pg`'s exit code to pass / verified-partial / fail for verifiers.
5. "Dependent modules report verified-partial instead of silently passing": no dependent exists yet (the first is
   wave 5). What is shown here: without Postgres `with-pg` exits 4 and never runs the command (INV-pg-sandbox-3),
   `legStatus(4)` is `verified-partial`, and the toolchain's `db_backend` skips with a reason or fails under
   `FOUNDRY_REQUIRE_PG=1`. Check C21 (`module-verify-runtime`) must use `legStatus`.
6. `REQUIRED-BY.md` lists the 26 units with `needs: postgres16` in `BUILD-PLAN.json` plus `e2e-generated-apps`; the
   brief names eight of them. A test keeps the table equal to the plan.
7. Durability settings (`fsync`, `full_page_writes`, `synchronous_commit`) are off and `shared_buffers` is 32 MB: the
   clusters are disposable and several run at once on four shared cores.
8. Not TypeScript: the deliverables are `.mjs`. `tsconfig.json` type-checks them with the root's strict options
   (`checkJs`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`).
9. Fix round 1 (verdict `docs/build/verdicts/pg-sandbox.json`): `with-pg` sets `DATABASE_URL` to the sandbox URL (the
   finding allowed setting it or documenting a caller mapping; setting it makes an app or e2e boot under `with-pg`
   reach the throwaway cluster and nothing else). Other `*_DATABASE_URL` names are removed, and the caller maps them
   inside the command. The socket is created with `unix_socket_permissions=0700` as a second guard beside the 0700
   directory. A command's own exit 4 becomes 1 rather than a separate code, because 1 is the catalogue's "failed".
10. Teardown identifies the postmaster by `/proc/<pid>/exe` (the `postgres` binary) and `/proc/<pid>/cwd` (the data
   directory). Where `/proc` cannot be read the pid is never signalled and the directory is removed; on Linux (the only
   platform this tool targets) `/proc` is always there.
11. Fix round 2: the cross-sandbox case of the stale pid file is pinned by the INV-pg-sandbox-9 test, which also plants
   a second sandbox's live postmaster pid and checks that sandbox still answers; its working-directory guard is its
   own security lesson, INV-pg-sandbox-11, cited by the same test (one probe per lesson). Owner and starter are now
   recorded by pid and start time (`/proc/<pid>/stat` field 22) and compared by `--stale` and the watcher; markers
   written before this round (no start time) fall back to liveness. The root check is the pure `rootProblem(stat,
   uid)`, tested on a temporary directory, and `sandboxRoot(root?)` takes the root path so its refusal is tested too.
