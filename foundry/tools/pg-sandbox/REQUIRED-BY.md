# Units that require pg-sandbox

These units declare `needs: postgres16` in `BUILD-PLAN.json` (plus the end-to-end unit, whose Postgres leg boots
every Postgres-backed template on Postgres 16). Their `test/pg/` legs run through `with-pg.mjs`: the postgres-js
driver path, advisory locks, `SKIP LOCKED`, row-level security and concurrency races, none of which PGlite can
exercise. When the sandbox cannot start, `with-pg.mjs` exits 4 without running the leg and the unit is recorded
`verified-partial` (`legStatus()` in `lib.mjs`), never passed. `test/required-by.test.mjs` keeps this table equal to
the plan.

| Unit | Wave |
|---|---|
| test-vitest-pglite | 5 |
| db-client | 5 |
| db-migrate | 6 |
| db-integrity | 8 |
| jobs-queue | 8 |
| sec-audit-log | 9 |
| auth-sessions | 9 |
| jobs-scheduler | 9 |
| data-csv | 9 |
| int-webhooks | 9 |
| sec-consent-dsr | 10 |
| ops-runtime | 10 |
| tenancy-rls | 10 |
| jobs-outbox | 10 |
| ai-structured-output | 10 |
| pay-gateway | 11 |
| dom-workflow | 11 |
| tenancy-app-scoped | 12 |
| comms-notify | 12 |
| dom-membership | 12 |
| dom-booking | 12 |
| dom-crm-tasks | 12 |
| pay-billing | 13 |
| dom-client-portal | 13 |
| vertical-institution-os | 13 |
| vertical-content-engine | 14 |
| e2e-generated-apps | 16 |

Tooling that drives the sandbox rather than requiring a leg of its own: `toolchain-root` (`db_backend` reads
`FOUNDRY_PG_URL`; `run-heavy` gives `with-pg` two slots) and `module-verify-runtime` (check C21 runs the legs).
