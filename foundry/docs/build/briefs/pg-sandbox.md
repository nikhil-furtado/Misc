# Brief: pg-sandbox

Real Postgres 16 fixture for the build session

| field | value |
|---|---|
| layer | tooling |
| kind | tool |
| track | node |
| tier | A |
| wave | 2 |
| cut | core |
| priority | P0 |
| effort | M |
| weight | 0 |
| dest | tools/pg-sandbox |
| size_budget | {"src_lines": 1500} |
| also_writes | [] |

Summary: One shared fixture that starts a throwaway Postgres 16 as the postgres user via runuser (the session is root so initdb refuses), unique data dir and port per agent, automatic teardown, exported as FOUNDRY_PG_URL, plus the list of units that require it.

## Dependencies (must already be built; read their AGENT.md or README, import only through exports)

- `toolchain-root` -> `tools/toolchain` (tooling/tool)

## Deliverables

- tools/pg-sandbox/{start,stop,with-pg}.mjs (initdb + pg_ctl from /usr/lib/postgresql/16/bin via runuser -u postgres, port chosen from a free port, data dir under /tmp/foundry-pg/<agent-id>)
- tools/pg-sandbox/REQUIRED-BY.md (units that need it: db-client, db-migrate, db-integrity, tenancy-rls, jobs-queue, jobs-scheduler, jobs-outbox, e2e-generated-apps)
- tools/pg-sandbox/test/*.test.mjs

## Acceptance (every item must be demonstrably true; run the commands)

- node tools/pg-sandbox/with-pg.mjs -- psql "$FOUNDRY_PG_URL" -c 'select 1' exits 0 as root and leaves no postgres process or data dir behind
- Two concurrent with-pg runs use different ports and data dirs and do not interfere
- On a machine without the binaries the fixture exits 4 (environment) with a Fix: line, and dependent modules report verified-partial instead of silently passing

## Notes

- Never default anything to docker compose. PGlite is not Postgres: tenancy RLS, advisory locks, SKIP LOCKED and the postgres-js driver path must be exercised against this fixture (stridez first managed-Postgres deploy failed with UNSAFE_TRANSACTION because that path had never run).
- Also reads sources of: test-rls-golden-acceptance, vitest-pglite-kit.
- Tier A bootstrap: `foundry verify` does not exist yet when this unit is built. Accept on strict tsc, the unit's own tests (TZ=Asia/Kolkata and UTC) and guard-scanners over the unit directory; the unit is verified for real when kit-conformance re-runs `foundry verify --strict` over every Tier A module.

## Sources (read-only repositories under /home/user/<repo>; read at the seam, not whole)

- **edubuddy** (reference): [vitest-pglite-kit ref] vitest-pglite harness fixture style.
  - `/home/user/edubuddy/vitest.config.mts`  [20 lines]
- **evntx** (reference): [test-rls-golden-acceptance ref] packages/db/test/rls.test.ts: information_schema discovery of tenant_id tables, asserts RLS enabled+forced, policy regex, cross-tenant denials, append-only checks
  - `/home/user/evntx/packages/db/test/rls.test.ts`  [414 lines]
  - `/home/user/evntx/packages/db/test`  [dir, 4 files, 767 lines]
- **stridez** (reference): [vitest-pglite-kit ref] tests/helpers/db.ts (PGlite shared per worker, ALL_TABLES truncate order, assertTestDatabase refuses a non-test DB: born from an incident that truncated a dev DB) + vitest.config.ts
  - `/home/user/stridez/tests/helpers/db.ts`  [160 lines]
  - `/home/user/stridez/vitest.config.ts`  [42 lines]
- **vep** (reference): [vitest-pglite-kit ref] makeWorld/pglite-test-world factories: tenants, users and fixtures wired through real services.
  - `/home/user/vep/packages/db/src/testing.ts`  [35 lines]

## Absorbed candidates (0)


## Ledger lessons mapped to this unit (0)

Every lesson below must end up as: a test whose title cites its invariant id (defect), a mutation probe (security severity), or a mapped place (design: AGENT.md gotcha, recipe or backlog entry). `class_hint` is a heuristic; you decide.


## Environment variables

Owned by this unit: none
Used (declare `uses_env`, do not own): none
