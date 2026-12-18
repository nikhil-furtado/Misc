# evntx (Manch) platform survey

Repo: `/home/user/evntx` (read-only). Lens: platform (everything that is not visual design). Companion data: `platform.json` in this directory.

## Overview
**What it is.** Repository `evntx` (root package `manch`, version 0.1.0) is "Manch", a multi-tenant SaaS operating system for corporate and MICE event agencies in India. It carries the whole money chain of an agency: client brief, estimate, quotation, client portal approval, RFQ, purchase order, vendor bill, TDS/GST/ITC/RCM treatment, payout batch, tax invoice with e-invoice IRN, receipt, reconciliation, per-event P&L, close, and sync to Tally or Zoho Books.

**Status.** The v1.0 gate has been reached according to `docs/TRACEABILITY.md` and the module notes: 98 of 103 functional requirements (FRs) implemented, 1 partial P0 (FR-L1), 4 P2 items out of scope. Nothing has been verified against a real third-party provider (every adapter is tested against offline sandboxes and fetch mocks), the Docker images were never built (no Docker daemon in the dev container) and no infrastructure-as-code is committed.

**How it was built.** By parallel AI agents working from fourteen task briefs in `docs/tasks/` under one contract (`docs/ARCHITECTURE.md`), each delivering code, tests, a Playwright project and a module note in `docs/modules/`. There is no CLAUDE.md, AGENTS.md, findings.md, progress.md or task_plan.md in the repo; the briefs, the contract, the PRD and the traceability matrix are the process artefacts.

**Users.**
- Staff roles (enum `ROLES` in `packages/db/src/schema/enums.ts`): owner, admin, finance, producer, client_servicing, viewer.
- External parties without accounts: client approvers and vendors, through magic links (portal at `/portal/[token]`).
- Platform operators (separate identity, `/ops` console, break-glass access).
- Machines: the Tally Bridge agent (device token) and provider webhooks.

**Vocabulary** (needed to read the code): paise, bps, milli (integer money, rates, quantities); FR-xx (requirement ids cited by tests); B.1 matrix (permission matrix, PRD Appendix B.1); B.2 (bill validations); GSTIN/PAN/TDS/ITC/RCM/IRN/GSP (Indian tax identifiers and processes); UTR (bank transfer reference); MICE; maker-checker; break-glass; DPDP (India data protection act); Aurora (the fictional demo agency tenant, `*@aurora.test`); REMOTEID/GUID (Tally idempotency fields); sandbox/live (integration modes).

**Size** (tracked files `git ls-files`, 1,145 files; TS and TSX lines):

| Area | Lines |
|---|---|
| apps/web (420 src files) | 74.4k |
| packages/core | 68k |
| packages/ui | 11.5k |
| packages/integrations | 10.4k |
| packages/db | 5.7k |
| packages/domain/tax | 4.9k |
| packages/pdf | 3.6k |
| packages/domain/ledger | 2.4k |
| packages/domain/money | 1.6k |
| apps/worker | 1.1k |
| apps/bridge | 0.8k |
| Total | about 184k, of which about 18.5k are test code in 87 test files |

Documented test counts (merged tree): about 1,576 to 1,628 vitest tests (tax golden 538, core about 510 to 561, integrations 168, web 125, money 53, pdf 51, db/RLS 49, ui 37, ledger 31, worker 9, bridge 5) plus 189 to 210 Playwright tests across 18 to 22 projects. These counts come from the docs, not from a run in this survey.

**Deploy target.** AWS ap-south-1 (ECS Fargate for web and worker, RDS Postgres 16, ElastiCache Redis, S3, SES, KMS, Secrets Manager, CloudFront plus ALB) with a DR copy in ap-south-2; documented in `docs/DEPLOY.md`, not provisioned by code.

## Stack
| Layer | Choice (versions from package.json files) |
|---|---|
| Monorepo | pnpm 10.33.0 workspaces, Turborepo ^2.5.8, Node >= 22 |
| Language | TypeScript ~5.9.3, strict plus `noUncheckedIndexedAccess`, `noImplicitOverride`, Bundler resolution, target ES2022 (`tsconfig.base.json`); Prettier ^3.6.2 (semi, single quotes, trailing commas all, width 100) |
| Web | Next.js 15.5.28 (App Router, RSC, server actions), React 19.3.0 |
| API | tRPC ^11.19 with `@trpc/tanstack-react-query`, TanStack Query ^5.103, superjson, zod ^4.6.5 |
| UI libraries (design lens owns detail) | Tailwind v4 (^4.3.3, CSS-first `@theme`), shadcn/Radix (`radix-ui` ^1.6.7), lucide-react ^1.48, cmdk, sonner, next-themes, zustand ^5, TanStack Table ^8.21 and Virtual, recharts ^3.10, react-hook-form ^7.88 with `@hookform/resolvers`, `@dnd-kit` |
| Database | PostgreSQL 16, Drizzle ORM ^0.45.3, drizzle-kit ^0.31.11, postgres.js ^3.4.9 |
| Queue and cache | BullMQ ^5.81.5, ioredis 5.11.1, Redis 7 |
| Auth libs | otplib ^13.5, @simplewebauthn/server ^14.0.2 and /browser ^14, qrcode ^1.5.4 |
| AWS | @aws-sdk/client-kms, client-s3, client-sesv2, s3-request-presigner (^3.1140) |
| Observability | @sentry/nextjs and @sentry/node ^10.76, OpenTelemetry sdk-node ^0.222, api ^1.9.1, OTLP http exporter |
| Documents | playwright-core 1.56.1 (PDF via external Chromium), exceljs ^4.4, @fontsource Inter (embedded in PDFs) |
| Testing | vitest ^5.0.1, fast-check ^4.10.2, @playwright/test 1.56.1, @axe-core/playwright ^4.13 |
| Worker runtime | tsx (TypeScript executed directly, no build) |
| AI SDKs | none (no LLM code; see AI and LLM usage) |

**Monorepo layout.**
- `apps/web` (Next app), `apps/worker` (BullMQ worker), `apps/bridge` (Tally Bridge CLI agent).
- `packages/core` (`@manch/core`, services; the only package that writes tables), `packages/db` (`@manch/db`, schema, migrations, SQL), `packages/integrations`, `packages/pdf`, `packages/ui`, `packages/domain/{money,tax,ledger}` (pure, no I/O).
- `docs`, `scripts` (`db-bootstrap.sh`, `perf-endpoints.mjs`), `.github/workflows/ci.yml`, `docker-compose.yml`, the two Dockerfiles.
- Packages are consumed as TypeScript source: `exports` point at `./src/index.ts`, `next.config.ts` lists `transpilePackages`, the worker runs `tsx`. There is no package build step.

## Architecture
```
 Browser / portal link / provider webhook / Tally Bridge agent
        |
 Next.js 15 (apps/web)
   middleware.ts          cookie-presence redirect + per-request nonce CSP
   app/(app)/*            staff UI (RSC)         app/portal/[token]/*  external parties
   app/ops/*              operator console       app/api/*  trpc, files, v1/webhooks, v1/bridge
   server/trpc.ts         procedure ladder; server/action.ts act() for server actions
        |  withTenant(...)  -> one DB transaction, tenant context set
 @manch/core (services, the only table writer)
   identity | crm | estimating | procurement | vendors | billing | invoicing | collections
   payouts | sync | notify | reporting | admin | portal | ops | privacy | ledger | jobs
        |                       |                         |
 @manch/db (Drizzle + SQL)   @manch/integrations     @manch/domain/{money,tax,ledger} (pure)
 Postgres 16 + RLS           providers + sandboxes   @manch/pdf (Chromium)
        |
 Redis 7 -> BullMQ -> apps/worker (jobs, schedules)  -> core services
```

**Request path.** A tRPC call or server action resolves the session (`requireStaff()` or `createTRPCContext`), then `tenantProcedure` runs the handler inside `withTenant`, which opens a transaction and sets `app.tenant_id`. The handler calls `can()`, then a core service with `ctx.svc` (a `Ctx`: `{ tx, tenantId, actor, now }`). Services write rows, call `audit()`, post to the ledger, enqueue jobs. `enqueueJob` inserts the `job_run` row inside the transaction and adds the BullMQ job after commit (`afterCommit`).

**Module rules (from `docs/ARCHITECTURE.md` section 5).**
- A module writes only its own tables; cross-module writes go through the other module's service.
- Every mutating service call writes an `audit_log` row.
- Ledger postings only through `postLedger`.
- Authorisation is `can(actor, capability, resource?)`, deny by default, checked in tRPC and mirrored in the UI.
- Routers are thin: zod input, `can()`, `withTenant`, service, output.
- Shared files agents may append to: `packages/db/src/schema/index.ts`, `apps/web/src/server/routers/_app.ts`, `apps/web/src/lib/nav.ts`, `packages/core/src/index.ts`.

**Integration pattern.** Every external area has an interface, a deterministic offline sandbox and a real HTTP adapter, assembled by `createProviders(env, {outboxSink})`. Sandbox mode (default) needs no network, so unit tests, e2e and demos run offline.

**Async boundaries.** Slow or external work (PDF render, notifications, e-invoice, payouts, sync, exports, imports, privacy export) is always a job. Webhooks and the Bridge agent are the only inbound machine interfaces.

**Documented deviations from the PRD** (`docs/ARCHITECTURE.md` section 12): built-in OIDC-shaped auth instead of a managed provider; local-disk storage and local master key by default with S3/KMS behind the same interfaces; external providers ship as sandbox adapters plus real-adapter skeletons; Tally Bridge is Node/TypeScript; AWS hosting documented, not provisioned.

## Data model
**Tenancy model.** Row-level tenancy in one schema. Every tenant-scoped table has `tenant_id uuid not null` (helper in `packages/db/src/schema/_tenant.ts`), RLS ENABLED and FORCED, and a single policy `tenant_isolation` using `NULLIF(current_setting('app.tenant_id', true), '')::uuid`. The NULLIF is required because a finished `set_config(..., true)` leaves an empty string on a pooled connection. An `owner_maintenance` policy applies only to the owner role and only after `app.bypass_rls = 'on'`.

**Roles.** `manch_owner` (migrations and seeds, NOBYPASSRLS) and `manch_app` (runtime, NOBYPASSRLS, NOINHERIT, DML only). Created by `scripts/db-bootstrap.sh`.

**Context helpers** (`packages/core/src/db/context.ts`): `withTenant`, `withSystem` (cross-tenant jobs), `withUser` (identity lookups before a tenant is chosen), `afterCommit` hooks keyed by transaction, `todayIst`. Cross-tenant access always answers NOT_FOUND, never FORBIDDEN.

**Schema files** (`packages/db/src/schema/`): `_columns`, `_tenant`, `enums`, `identity`, `admin`, `admin-ext`, `audit`, `billing`, `collections`, `crm`, `estimating`, `events`, `hardening`, `invoicing`, `jobs`, `ledger`, `notify`, `payouts`, `portal`, `procurement`, `sync`, `tax`, `vendors`. Drizzle migrations `0000_init` to `0014_events` (31 files in `packages/db/migrations`).

**Post-migration SQL** (`packages/db/sql`, applied in filename order by `migrate()` under advisory lock 7031966210, every file idempotent):

| File | Purpose |
|---|---|
| 010_grants.sql | Classifies every table (tenant, `platform_read`, `owner_only`, append-only, constrained evidence) and grants; an unclassified new table fails the migration |
| 020_rls.sql | ENABLE and FORCE RLS, the `tenant_isolation` and `owner_maintenance` policies |
| 030_functions.sql | SECURITY DEFINER lookups that run before a tenant context exists: `resolve_session`, `resolve_magic_link`, `resolve_bridge_device`, `resolve_integration`, `find_user_for_login`, `list_memberships`; plus `next_document_number` (invoker, so RLS applies) |
| 040_append_only.sql | `manch_forbid_mutation` triggers (row and truncate) for ledger_entry, ledger_line, audit_log, approval |
| 050_auth_functions.sql | `find_passkey_for_login` |
| 060_admin_functions.sql | `team_security_status`, `admin_reset_member_access` |
| 070_portal_functions.sql | `magic_link_state` |
| 080_payouts.sql | `payout_requires_approved_batch`, `resolve_payout_ref` |
| 090_hardening.sql | Evidence tables and constrained transitions (`manch_evidence_append_only`, `manch_evidence_constrained`, `manch_evidence_purge_allowed`, `manch_tds_override_history`, `purge_sample_history`), `manch_cost_code_statutory_guard`, and `manch_no_plaintext_pii` (a trigger that fails loudly if code writes contact email/phone or client PAN in plaintext instead of the `*_enc` columns) |
| 100_reporting_indexes.sql | Reporting indexes (renumbered from 090 after a merge) |

All SECURITY DEFINER functions pin `search_path`.

**Conventions.** uuid primary keys with `gen_random_uuid()`; money `bigint` columns named `*_paise` (mode number, with a safe-integer check when parsing int8); rates `*_bps`; quantities `qty_milli`; encrypted columns `*_enc`, blind indexes `*_hash`, masks `*_masked`; dates as ISO strings with FY helpers; financial year from a tenant `fy_start_month`.

**Append-only evidence.** `ledger_entry`, `ledger_line`, `audit_log`, `approval`, `opportunity_stage_history`, `pnl_signoff`, `breach_incident_event`, `tds_override_history`, `party_verification` (app role has SELECT and INSERT only; triggers reject UPDATE, DELETE, TRUNCATE for every role including the owner); `platform_audit_log` (owner connection only). Constrained evidence tables with exactly one documented transition: `consent_log` (evidence becomes erased), `itc_signoff` (document_id and revoked_at set once), `break_glass_log` (closed_at set once). An owner purge exception needs `app.evidence_purge = 'on'`.

**Derived tables kept in the same transaction as their source:** `event_balance` and `party_balance` (updated by `postLedger`), `job_run` (jobs), `webhook_event` and `inbound_webhook_receipt` (webhook dedupe), `sync_job` and `sync_ack` (sync), `sync_period_close` (month lock).

**Platform tables without tenant_id:** `feature_flag_def`, `integration_health`, `tax_rule_set` (read-only to the app role via the `platform_read` grant class); `operator_user`, `operator_session`, `platform_audit_log` (`owner_only` class: the operator console runs on the owner connection, the app role has no access).

**Numbering.** Gap-free sequences per series, per GSTIN and financial year, allocated by `next_document_number()` with a row lock inside the document transaction; patterns such as `{P}/{FYC}/{000000}`; max 16 characters.

## Auth and access model
**Staff sign-in.** Email, then a 6-digit code whose HMAC-SHA256 of `challengeId:code` is stored (10 minute TTL). Limits: 5 requests per email per 15 minutes, 20 per IP, 50 verifies per IP, and 5 wrong attempts lock the email for 15 minutes. Responses are uniform so accounts cannot be enumerated. Dev convenience (only when `NODE_ENV` is not production and `MANCH_DEV_AUTH=1`): codes are read from `/dev/outbox` and TOTP accepts `000000`.

**Second factor.** Required for Owner and Finance (`MFA_ROLES`). TOTP through otplib (SHA1, 6 digits, 30 seconds, plus or minus 1 step) with a `last_used_step` replay guard and the secret encrypted by the platform key; 10 recovery codes stored as SHA-256; WebAuthn passkeys through @simplewebauthn with challenges kept in Redis for 5 minutes.

**Sessions.** 32-byte random token, SHA-256 stored; 30-day sliding expiry with a 5 minute touch interval; rotated on MFA completion and on tenant switch; cookie `manch_session` (httpOnly, SameSite=Lax, Secure in production). The edge middleware checks only that the cookie exists; real validation happens in `requireStaff()`, tRPC context and server actions.

**Operators (platform staff).** Separate table and `/ops` console; email code plus TOTP; 12 hour session; cookie `manch_ops_session`. Break-glass sessions last 15 to 120 minutes, need a ticket and a reason of at least 20 characters, are read-only, and are audited into the affected tenant's own log. A tenant admin can reset a member's access only within the tenant; removing a global factor is an operator-only path.

**External parties.** Magic links: token stored as SHA-256 only, default 14-day TTL, single-use for decisions and viewable until expiry, bound to one document or event; resolved by a SECURITY DEFINER function into a scoped portal actor (`portalProcedure`).

**Machines.** The Bridge agent authenticates with a device token (hashed in the DB, resolved by `resolve_bridge_device`). Webhooks authenticate by provider signature.

**RBAC.** `B1_MATRIX` (16 capability rows by 6 roles) and the `CAPABILITIES` map in `packages/core/src/identity/permissions.ts`; `can()`, `canAccess()` (with a resource), `assertCan()`; grants `full`, `read`, `own_events`, `own_clients`, `no_bank_fields`, `read_masked`, `none`; deny by default; `humanOnly` capabilities that system actors cannot hold; maker-checker `distinctUser` resources (payout_batch, vendor_bank_change, vendor_bank_verification) backed by DB CHECK constraints.

**Error contract.** `DomainError` with codes NOT_FOUND, FORBIDDEN, CONFLICT, VALIDATION, PRECONDITION_FAILED maps to TRPCError; the formatter adds zodError, issues and conflict details; server actions return `ActionResult`.

**Other controls.** Client IP from `TRUSTED_PROXY_HOPS` (rightmost-N of X-Forwarded-For); Redis rate limits and lockouts; per-request nonce CSP; production boot guard; append-only audit log with request context.

## Integrations
**Pattern.** `packages/integrations/src/registry.ts` builds a `ProviderRegistry` with `createProviders(env, {outboxSink})`. `MANCH_INTEGRATIONS_MODE=sandbox` (default) forces every area offline; `live` honours per-area `*_DRIVER` variables. Adapters take an injectable `fetchImpl` and clock. `IntegrationError` codes: VALIDATION, AUTH, NOT_FOUND, CONFLICT, RATE_LIMITED, PROVIDER_UNAVAILABLE, PROVIDER_REJECTED, SIGNATURE_INVALID, CONFIG; only RATE_LIMITED and PROVIDER_UNAVAILABLE are retryable. Sandbox sends land in outbox tables and the `/dev/outbox` page.

| Area | Providers | Env var names (values never recorded) |
|---|---|---|
| Messaging email | AWS SES v2, sandbox | EMAIL_DRIVER, EMAIL_FROM, EMAIL_FROM_NAME, SES_REGION, SES_CONFIGURATION_SET |
| Messaging WhatsApp | Meta WhatsApp Cloud or BSP, sandbox | WHATSAPP_DRIVER, WHATSAPP_ACCESS_TOKEN, WHATSAPP_PHONE_NUMBER_ID, WHATSAPP_API_BASE_URL, WHATSAPP_AUTH_HEADER, WHATSAPP_APP_SECRET |
| Storage | LocalDisk (HMAC signed URLs), S3 with SSE-KMS | STORAGE_DRIVER, STORAGE_LOCAL_ROOT, STORAGE_SIGNING_SECRET, S3_BUCKET, S3_REGION, S3_ENDPOINT, S3_KMS_KEY_ID, S3_PREFIX |
| Key management | Local master key or AWS KMS | KEY_PROVIDER, MANCH_MASTER_KEY, MANCH_KMS_KEY_ID, AWS_REGION |
| Verification (PAN, GSTIN, penny-drop) | Cashfree verification, sandbox | VERIFICATION_DRIVER, CASHFREE_VERIFICATION_CLIENT_ID, CASHFREE_VERIFICATION_CLIENT_SECRET |
| E-invoice | NIC v1.1 payload builder, ClearTax GSP, sandbox | EINVOICE_DRIVER, CLEARTAX_AUTH_TOKEN, CLEARTAX_OWNER_ID, CLEARTAX_ENV, EINVOICE_SANDBOX_OUTAGE |
| E-sign | Zoho Sign, DocuSign, sandbox | ESIGN_DRIVER, ZOHO_SIGN_CLIENT_ID, ZOHO_SIGN_CLIENT_SECRET, ZOHO_SIGN_REFRESH_TOKEN, ZOHO_SIGN_WEBHOOK_SECRET, DOCUSIGN_INTEGRATION_KEY, DOCUSIGN_USER_ID, DOCUSIGN_ACCOUNT_ID, DOCUSIGN_BASE_URI, DOCUSIGN_OAUTH_HOST, DOCUSIGN_PRIVATE_KEY, DOCUSIGN_CONNECT_HMAC_KEYS |
| Payment links | Razorpay, Cashfree PG, sandbox | PAYMENT_LINKS_DRIVER, RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET, RAZORPAY_WEBHOOK_SECRET, CASHFREE_PG_CLIENT_ID, CASHFREE_PG_CLIENT_SECRET, CASHFREE_ENV |
| Payouts | RazorpayX, Cashfree Payouts (tenant's own account; platform never holds funds), sandbox | PAYOUTS_DRIVER; per-tenant connection records |
| Accounting | Tally XML through the Bridge agent, Zoho Books (per-tenant OAuth connection), CSV and XLSX export | MANCH_BRIDGE_SERVER, MANCH_BRIDGE_TOKEN, TALLY_URL (agent side) |
| Bank files | HDFC, ICICI, Axis, SBI, Kotak, Yes layouts and generic CSV (best-effort, marked VERIFY) | none |
| Webhook secrets | sandbox | SANDBOX_WEBHOOK_SECRET |
| Monitoring | Sentry, OTLP | SENTRY_DSN, OTEL_EXPORTER_OTLP_ENDPOINT |
| Shared | | APP_URL, MANCH_INTEGRATIONS_MODE, MANCH_SESSION_SECRET, MANCH_RULESET_SIGNING_KEY, MANCH_QUEUE_PREFIX, MANCH_REDIS_PREFIX, TRUSTED_PROXY_HOPS, MANCH_DEV_AUTH, REDIS_URL, DATABASE_URL, DATABASE_OWNER_URL, PLAYWRIGHT_CHROMIUM_PATH |

**Webhooks.** `/api/v1/webhooks/[provider]` goes through `handleWebhook` in `packages/core/src/webhooks/index.ts`: handlers registered with `registerWebhookHandler` each try to verify the signature; 401 is returned only when none verifies. Schemes: Razorpay hex HMAC, Cashfree base64 of timestamp plus body within 300 seconds, Meta `sha256=`, Zoho Sign, DocuSign Connect HMAC, sandbox header scheme. Inside a savepoint a DomainError is stored as status failed and answered 200 (so the provider stops retrying) while other errors roll back to 500. Dedupe by unique `(tenant, provider, provider_event_id)` in `webhook_event` plus `inbound_webhook_receipt`. Limits: 120 per minute per IP and 1200 per route (generic), 600 and 3000 (provider routes), Bridge 300 and 20000, 1 MB body cap (2 MB on Bridge results). `/api/webhooks/messaging` handles inbound WhatsApp.

**Sync idempotency.** One canonical key `<documentId>:<version>` serves `sync_job`, the Tally REMOTEID and GUID, the Zoho `reference_number`, `sync_ack` and the Bridge local ack file. The Bridge agent long-polls `/api/v1/bridge/pending`, claims with `FOR UPDATE SKIP LOCKED` and a 5 minute lease, posts results to `/api/v1/bridge/results`, and has a `--mock-tally` mode.

**Verification status.** Nothing was exercised against a live provider. Cashfree live mode uses production endpoints; bank layouts and provider payloads are best effort.

## Background work
**Runtime.** BullMQ ^5.81.5 over Redis 7. Queue name per job kind (`JOB_QUEUE` in `packages/core/src/jobs/definitions.ts`); concurrency from `QUEUE_CONCURRENCY` in `apps/worker/src/runtime.ts`: notifications 10, pdf 2, maintenance 1, admin 2, reports 2, einvoice 2, payouts 2, default 5. Queue prefix from `MANCH_QUEUE_PREFIX`.

**Bookkeeping.** Each tenant job has a `job_run` row (status, attempts, error); the BullMQ `jobId` equals `job_run.id`. `enqueueJob(ctx, ...)` inserts the row inside the caller's transaction and adds the queue job after commit; `jobs.sweep` re-adds queued runs that never reached Redis (`staleQueuedJobRuns`).

**Retries.** 5 attempts with exponential backoff starting at 2 seconds (`DEFAULT_JOB_ATTEMPTS`, `DEFAULT_BACKOFF_MS`). `PermanentJobError`, `DomainError`, non-retryable `IntegrationError` and BullMQ `UnrecoverableError` skip retries and go to the dead letter state; `onDeadLetter` runs inside the tenant transaction and records the dead letter metric.

**Tenant job types:** notifications.send, pdf.render, privacy.export, imports.run, esign.run, events.auditPack, invoicing.generateIrn, sync.zohoPush, payouts.execute, payouts.sync, reporting.export.

**System job types:** ledger.recompute, tds.depositReminder, jobs.sweep, collections.reminders, sync.sweep, payouts.poll, events.milestonesOverdue.

**Schedules** (`SCHEDULES`, registered by `ensureSchedules` with `upsertJobScheduler`, IST crons): ledger-recompute 02:30, tds-deposit-reminder 08:45, jobs-sweep every 5 minutes, collections-reminders 10:00, events-milestones-overdue 00:20, sync-sweep every 5 minutes, payouts-poll every 10 minutes.

**Shutdown.** Graceful with a 30 second cap. The worker image carries Chromium for PDF jobs.

**Files:** `apps/worker/src/{main,runtime,registry,jobs,index,observability,admin-jobs,events-jobs,invoicing-jobs,payouts-jobs,portal-jobs,reporting-jobs,sync-jobs}.ts`.

## AI and LLM usage
There is no AI or LLM code in this repository: no SDK in any package.json, no prompts, no model calls. AI exists only as a Phase 2 specification in `docs/PRD.md` section 9A (line range about 522 to 570): human-in-the-loop suggestions, evaluation requirements before enabling, and a kill switch. The kill switch is already modelled as the feature flag `ai_assist` in `packages/core/src/platform.ts` (default off). Foundry should treat this repo as a source of the flag mechanism and the policy text only, not of any AI module.

## Deploy and operations
**Environments.** Local: `docker-compose.yml` (postgres:16-bookworm, redis:7-alpine without persistence, a one-off migrate service, web on :3000, worker, a `demo` seed profile, volumes pgdata and documents, `TRUSTED_PROXY_HOPS: '0'`). Production target: AWS ap-south-1 (ECS Fargate web and worker, RDS PG16, ElastiCache Redis, S3, SES, KMS, Secrets Manager, CloudFront and ALB, DR in ap-south-2) per `docs/DEPLOY.md`.

**Images.** `apps/web/Dockerfile` and `apps/worker/Dockerfile`: node:22-bookworm-slim, `pnpm fetch` then `--frozen-lockfile --offline` install, non-root `node` user; web has a HEALTHCHECK on `/login`; the worker adds the Debian chromium package and runs `tsx src/main.ts`. DEPLOY.md states the images were never built (no Docker daemon in the dev container); `docs/modules/hardening.md` still says there are no Dockerfiles (stale).

**Database roles and migrations.** `scripts/db-bootstrap.sh` creates `manch_owner` and `manch_app` and the databases (dev default passwords, override outside dev). Releases run `pnpm db:migrate` as the owner role before starting web and worker; the app role never runs DDL.

**CI** (`.github/workflows/ci.yml`): checks (typecheck, lint, drizzle no-drift, fresh migrate, tax golden, RLS suite, `turbo run test --concurrency=1`), build, e2e (needs checks, one retry), supply-chain (frozen lockfile, `pnpm audit --audit-level high` with one documented exception GHSA-vfj7-8cjw-p6xm through braces/eslint, CycloneDX SBOM), dependency-review. pnpm overrides pin postcss, source-map-js, sharp, vite. Turbo test tasks have caching off and an env pass-through allow list.

**Operations.** Sentry (nextjs and node) and OpenTelemetry OTLP wired but unverified against a backend; provider call metrics in Redis hourly buckets feed the integration health page; dead letters visible per queue; a perf script (`scripts/perf-endpoints.mjs`) enforces the p95 under 300 ms budget on list endpoints; an incident and breach runbook in `docs/SECURITY.md` (72 hour breach clock) and secret-rotation steps; retention schedule in `docs/RETENTION.md`.

**Gaps.** No infrastructure as code; no Sentry source-map upload; DR described but not rehearsed; images unbuilt; production boot guard refuses dev secrets and dev auth.

## Testing
- **Unit and integration (vitest ^5.0.1)** per package; core, db and worker suites run against a real Postgres and Redis through `global-setup.ts` files that migrate an isolated database. `pnpm test` runs `turbo run test` (core also runs `vitest.acceptance.config.ts`).
- **RLS suite** (`packages/db/test/rls.test.ts`, `pnpm test:rls`): discovers every tenant table through `information_schema`, builds rows from a raw-SQL fixture, and checks enable and force, policy presence, cross-tenant insert, update and delete, behaviour with no context, append-only behaviour, and the SECURITY DEFINER functions. `migrations.test.ts` proves idempotency and grants.
- **Golden suites**: tax (538 cases in `packages/domain/tax/test/golden/*.json`, publish gate, `pnpm test:golden`), bank files (7 files), Tally XML (7 files), e-invoice JSON, core Tally snapshots.
- **Property tests (fast-check)** for money and ledger; **purity and determinism** tests for the tax engine; **permission matrix** tested cell by cell.
- **Worker integration** against a real Redis with an isolated `MANCH_QUEUE_PREFIX`; **Bridge e2e** against the built-in mock Tally.
- **Acceptance**: `packages/core/test/acceptance/prd-7-2.test.ts` replays PRD section 7.2 scenarios through the services; the Playwright `acceptance` project replays the money chain across roles, a per-role B.1 permission smoke, and cross-tenant 404 checks.
- **Playwright e2e** (`apps/web/playwright.config.ts`): about 20 projects, setup projects that sign personas in once and save storage state, `workers: 1`, `retries: 1` on CI, axe-core WCAG checks, a CSP sweep, screenshot scripts, mobile project at 390 px. Runs against `next dev` with `MANCH_DEV_AUTH=1` (the production guard forbids dev auth) on the seeded database and a preinstalled Chromium.
- **Seeds drive real services** (`pnpm db:seed`, `db:seed:demo`, per-module `seed:*`); dates are relative to the seed day.
- **Perf**: `scripts/perf-endpoints.mjs` measures p50, p95 and max against a running app and exits non-zero when the p95 exceeds the budget.
- **Known test friction**: worker test times out if a dev worker shares the same Redis; next dev memory restarts in e2e (one CI retry); XLSX byte determinism needed zip timestamp normalisation.

## Conventions and rules
- **No agent instruction files** (CLAUDE.md, AGENTS.md) exist; conventions are in `docs/ARCHITECTURE.md` (the build contract, 13 sections), module notes and the task briefs.
- **Money and numbers** (ARCHITECTURE section 3): integer paise, bps, milli; no floats; half-away-from-zero rounding; `allocate()` for splits; naming suffixes `_paise`, `_bps`, `qty_milli`.
- **Tenancy rules** (section 4): tenant_id everywhere, RLS forced, context through `withTenant`, definer functions pinned.
- **Module boundaries** (section 5): services own their tables, thin routers, `audit()` on every mutation, `postLedger` as sole ledger writer.
- **Tax values are data, never code**: rule sets are versioned JSON, signed in the DB, gated by golden tests; tenants set policy, not rules.
- **Testing expectations** (section 10): tests cite FR ids; Playwright project per module; visual QA screenshots; known gaps stated honestly.
- **Git workflow for agents** (section 13): work only in owned directories, additive edits to four shared files, clear commits, never force-push or rewrite history.
- **Task brief template** (`docs/tasks/*.md`, 14 briefs): senior full-stack engineer role, owned paths, contract references, FR ids, e2e and visual QA, a `docs/modules/<module>.md` deliverable with an FR coverage table, definition of done, honest `known_gaps`.
- **Module note template** (`docs/modules/*.md`, 26 notes): purpose, public surface, Decisions, FR coverage table, Known gaps, Foundation fixes.
- **Error and result conventions**: `DomainError` codes, `ActionResult` for server actions, cross-tenant NOT_FOUND.
- **Naming**: audit actions `subject.verb`; env vars prefixed `MANCH_` for product-specific settings; roles `manch_owner`, `manch_app`; packages `@manch/*`.
- **Prettier** (semi, single quotes, trailing commas all, width 100) and strict TypeScript from `tsconfig.base.json`.
- **Comments cite requirements** (FR ids, PRD sections, hardening ids such as A9) so code, tests and docs trace to one matrix.

## Hard-won lessons
1. Unify idempotency keys across systems: sync had three key formats; the fix is one canonical key <documentId>:<version> used for sync_job, Tally REMOTEID/GUID, Zoho reference_number, sync_ack and the Bridge ack file.
2. RLS policies must wrap current_setting in NULLIF(..., '') because a finished set_config(..., true) leaves an empty string on pooled connections.
3. Make the grants script fail the migration for any unclassified new table so a table can never ship without RLS and grants.
4. Append-only must be enforced in the database for every role including the owner (grants plus mutation-forbid triggers); cascading deletes from parents erase evidence, so parents are anonymised instead of deleted (consent_log fix).
5. A tenant admin could strip a user's global MFA factor (cross-tenant reset). Fix: tenant-scoped reset plus an operator-only path; global identity data needs its own authority.
6. Client IP from the leftmost X-Forwarded-For entry is spoofable. Use a trusted-hop count (rightmost-N, TRUSTED_PROXY_HOPS, default 1, 0 ignores the header) and set it deliberately per deployment.
7. A webhook route that fell back to a public sandbox secret and had no rate limit is a hole. It now fails closed, the production boot guard refuses the sandbox secret, and webhooks are rate limited with a 1 MB body cap.
8. Shared provider webhook routes must try every registered handler before answering 401, because one URL serves several tenants and providers.
9. Inside a webhook savepoint, a DomainError should be recorded as failed and answered 200 (stop provider retries) while unexpected errors roll back to 500 (retry).
10. CSV and XLSX exports need a formula-injection guard (prefix a quote on = + - @ tab CR; keep plain negative numbers numeric); bank files strip the prefix instead; XLSX text must be string cells. The guard was implemented four times and should be one helper.
11. postLedger idempotency originally ignored differing lines: the same posting key with different lines must raise CONFLICT, not silently succeed.
12. Ledger rules around closed events and locked months need explicit entry dates and reasons; a month lock must still let a retry of an already-posted entry return the original.
13. When parallel agent branches merge, migration and post-SQL numbers collide (0010 to 0014, 090 to 100): renumber with byte-identical SQL, regenerate the snapshot, and assign number ranges in the briefs.
14. React SSR inside a Next server-component graph: load react-dom/server with require at call time; PDF templates need the automatic JSX runtime pragma and core tsconfig jsx react-jsx, or the worker crashes with React is not defined under tsx.
15. Embedded viewers (bill PDF in an iframe) need the file route to allow frame-ancestors 'self' while the rest of the app keeps X-Frame-Options SAMEORIGIN and a strict CSP.
16. Maker-checker with a resource cannot be a plain capProcedure (it would always forbid); use canAccess with the resource inside the service and mirror it with a DB CHECK.
17. Tax and policy values must never be hard-coded: rule sets are versioned data, signed in the DB, tamper-checked on load, and only publishable after the golden suite passes; mark unreviewed seeds verify:true.
18. Keep legal timelines and bank layouts honest: they are tagged VERIFY with counsel or partner samples until proven; do not present them as certified.
19. Mock-only verification is a risk: Tally REMOTEID alter-not-duplicate, Zoho, Cashfree and bank formats were never verified against real systems; track this as an explicit known gap.
20. The approval table's decided_at column was really created_at, which broke the approval stamp; name columns for what they hold and test the display of derived stamps.
21. A TDS deposit posting hit a party-type check constraint; builders and constraints must be exercised together in integration tests, not separately.
22. e2e must run against next dev because the production guard refuses MANCH_DEV_AUTH; accept dev-server memory restarts (one CI retry) or provide a production-safe test auth path.
23. Worker integration tests need an isolated queue prefix; a dev worker on the same Redis steals jobs and causes timeouts.
24. XLSX output is not byte-deterministic because of zip timestamps; normalise them before golden comparison.
25. Stale docs mislead later agents: hardening.md still says there are no Dockerfiles and web-shell.md still lists placeholder data seams that later modules replaced.
26. Seeds and demo data must drive the real services (not raw inserts) so ledger, audit and balances stay consistent; make dates relative to the seed day.
27. Brand and domain coupling (MANCH_ prefix, manch_session cookie, manch_owner/manch_app roles, @manch/* names, IST and INR assumptions) is cheap to avoid if parameterised on day one.
28. Recipient addresses on notification, outbox and magic-link rows are stored in plaintext; decide early which PII columns are encrypted.
29. Encrypt PII from the start and back it with a database guard: legacy plaintext columns are only ever cleared by the backfill, and the manch_no_plaintext_pii trigger makes any code that still writes plaintext fail loudly.

## Module inventory
Paths are truncated to four per row here; `platform.json` carries up to four paths and condensed text per module, and the Module notes below carry the full lists.

| id | category | paths | reuse | maturity | coupling | effort |
|---|---|---|---|---|---|---|
| rls-tenancy-foundation | rbac-tenancy | `packages/db/sql/010_grants.sql`<br>`packages/db/sql/020_rls.sql`<br>`packages/db/src/schema/_tenant.ts`<br>`packages/db/src/schema/_columns.ts`<br>+5 more | 5 | 5 | medium | M |
| drizzle-post-sql-migration-runner | database-data | `packages/db/src/migrate.ts`<br>`packages/db/src/client.ts`<br>`packages/db/src/env.ts`<br>`packages/db/src/index.ts`<br>+6 more | 5 | 5 | low | S |
| append-only-evidence-tables | database-data | `packages/db/sql/040_append_only.sql`<br>`packages/db/sql/090_hardening.sql`<br>`packages/db/sql/010_grants.sql`<br>`packages/db/src/migrate.ts`<br>+1 more | 4 | 4 | medium | S |
| gap-free-document-numbering | database-data | `packages/core/src/numbering.ts`<br>`packages/db/sql/030_functions.sql`<br>`packages/core/src/admin/series.ts`<br>`apps/web/src/app/(app)/settings/series`<br>+1 more | 3 | 4 | medium | S |
| rbac-capability-matrix | rbac-tenancy | `packages/core/src/identity/permissions.ts`<br>`apps/web/src/server/permission-matrix.ts`<br>`apps/web/src/lib/permissions.ts`<br>`packages/core/test/permissions.test.ts`<br>+1 more | 5 | 5 | medium | M |
| trpc-procedure-ladder | rbac-tenancy | `apps/web/src/server/trpc.ts`<br>`apps/web/src/server/context.ts`<br>`apps/web/src/server/action.ts`<br>`apps/web/src/server/action-result.ts`<br>+6 more | 5 | 5 | medium | M |
| staff-email-otp-sessions | auth-identity | `packages/core/src/identity/otp.ts`<br>`packages/core/src/identity/sessions.ts`<br>`packages/core/src/identity/signin.ts`<br>`packages/core/src/identity/user-agent.ts`<br>+12 more | 5 | 5 | medium | M |
| mfa-totp-recovery-passkeys | auth-identity | `packages/core/src/identity/mfa.ts`<br>`packages/core/src/identity/passkeys.ts`<br>`apps/web/src/lib/totp.ts`<br>`apps/web/src/app/login/mfa`<br>+5 more | 5 | 4 | medium | M |
| magic-link-external-party-access | auth-identity | `packages/core/src/identity/access.ts`<br>`packages/core/src/portal/links.ts`<br>`packages/db/sql/070_portal_functions.sql`<br>`apps/web/src/server/trpc.ts`<br>+3 more | 4 | 4 | medium | M |
| operator-console-break-glass | admin-console | `packages/core/src/identity/operator.ts`<br>`packages/core/src/ops/auth.ts`<br>`packages/core/src/ops/service.ts`<br>`packages/core/src/ops/index.ts`<br>+4 more | 4 | 4 | medium | L |
| feature-flags-kill-switch | admin-console | `packages/core/src/platform.ts`<br>`packages/core/src/seed/platform.ts`<br>`packages/db/src/schema/admin.ts`<br>`packages/db/sql/010_grants.sql` | 5 | 4 | low | S |
| envelope-field-encryption | observability-security | `packages/core/src/crypto/aead.ts`<br>`packages/core/src/crypto/key-provider.ts`<br>`packages/core/src/crypto/keys.ts`<br>`packages/core/src/crypto/mask.ts`<br>+7 more | 5 | 5 | low | M |
| audit-log-request-context | observability-security | `packages/core/src/audit.ts`<br>`packages/core/src/request-context.ts`<br>`packages/core/src/identity/security-audit.ts`<br>`packages/core/src/admin/audit-log.ts`<br>+3 more | 5 | 5 | low | M |
| redis-rate-limit-lockout-client-ip | observability-security | `packages/core/src/infra/rate-limit.ts`<br>`packages/core/src/infra/client-ip.ts`<br>`packages/core/src/infra/redis.ts`<br>`packages/core/src/infra/config.ts` | 5 | 5 | low | S |
| production-boot-guard | observability-security | `packages/core/src/infra/production-safety.ts`<br>`apps/web/src/instrumentation-node.ts`<br>`apps/worker/src/observability.ts` | 5 | 4 | low | S |
| security-headers-csp-nonce | observability-security | `apps/web/src/lib/security-headers.ts`<br>`apps/web/src/middleware.ts`<br>`apps/web/next.config.ts`<br>`apps/web/e2e/hardening.spec.ts` | 5 | 5 | low | S |
| provider-metrics-sentry-otel | observability-security | `packages/core/src/observability/index.ts`<br>`packages/core/src/admin/integrations.ts`<br>`apps/web/src/instrumentation.ts`<br>`apps/web/src/instrumentation-node.ts`<br>+4 more | 4 | 4 | low | M |
| dpdp-privacy-ops | observability-security | `packages/core/src/privacy/export.ts`<br>`packages/core/src/privacy/requests.ts`<br>`packages/core/src/privacy/register.ts`<br>`packages/core/src/privacy/retention.ts`<br>+5 more | 3 | 3 | medium | L |
| zip-writer-dependency-free | documents-pdf-export | `packages/core/src/privacy/zip.ts` | 3 | 3 | low | S |
| jobs-bullmq-runtime | jobs-queues-cron | `packages/core/src/jobs/definitions.ts`<br>`packages/core/src/jobs/queue.ts`<br>`packages/core/src/jobs/runs.ts`<br>`packages/core/src/jobs/maintenance.ts`<br>+9 more | 5 | 5 | medium | M |
| webhook-receiver-idempotent | third-party-integrations | `packages/core/src/webhooks/index.ts`<br>`packages/integrations/src/webhooks/index.ts`<br>`apps/web/src/server/webhooks.ts`<br>`apps/web/src/app/api/v1/webhooks/[provider]/route.ts`<br>+2 more | 5 | 4 | medium | M |
| provider-registry-sandbox-pattern | third-party-integrations | `packages/integrations/src/registry.ts`<br>`packages/integrations/src/index.ts`<br>`packages/integrations/src/shared/errors.ts`<br>`packages/integrations/src/shared/http.ts`<br>+9 more | 5 | 4 | low | M |
| notify-dispatcher-consent | messaging-notifications | `packages/core/src/notify/service.ts`<br>`packages/core/src/notify/branding.ts`<br>`packages/core/src/notify/inbound.ts`<br>`packages/core/src/notify/outbox.ts`<br>+4 more | 5 | 4 | medium | M |
| email-whatsapp-template-system | messaging-notifications | `packages/integrations/src/messaging/index.ts`<br>`packages/integrations/src/messaging/types.ts`<br>`packages/integrations/src/messaging/ses.ts`<br>`packages/integrations/src/messaging/whatsapp-cloud.ts`<br>+5 more | 4 | 4 | low | M |
| storage-signed-urls | storage-media | `packages/integrations/src/storage/index.ts`<br>`packages/integrations/src/storage/types.ts`<br>`packages/integrations/src/storage/local-disk.ts`<br>`packages/integrations/src/storage/s3.ts`<br>+3 more | 5 | 4 | low | M |
| pdf-renderer-chromium | documents-pdf-export | `packages/pdf/src/renderer.ts`<br>`packages/pdf/src/render-html.tsx`<br>`packages/pdf/src/validate.ts`<br>`packages/pdf/src/types.ts`<br>+7 more | 4 | 4 | medium | M |
| csv-xlsx-export-injection-guard | documents-pdf-export | `packages/integrations/src/accounting/export.ts`<br>`apps/web/src/lib/csv.ts`<br>`packages/ui/src/components/data-table.tsx`<br>`packages/core/src/reporting/exports.ts`<br>+3 more | 4 | 4 | low | S |
| csv-import-validation-pipeline | forms-validation | `packages/core/src/imports/csv.ts`<br>`packages/core/src/imports/service.ts`<br>`packages/core/src/imports/templates.ts`<br>`packages/core/src/imports/index.ts`<br>+5 more | 4 | 4 | medium | M |
| tenant-admin-settings-console | admin-console | `packages/core/src/admin/onboarding.ts`<br>`packages/core/src/admin/organisation.ts`<br>`packages/core/src/admin/users.ts`<br>`packages/core/src/admin/policies.ts`<br>+12 more | 4 | 4 | medium | L |
| money-primitives-inr | payments-billing | `packages/domain/money/src/paise.ts`<br>`packages/domain/money/src/format.ts`<br>`packages/domain/money/src/parse.ts`<br>`packages/domain/money/src/dates.ts`<br>+3 more | 4 | 5 | low | S |
| double-entry-ledger-engine | payments-billing | `packages/domain/ledger/src/accounts.ts`<br>`packages/domain/ledger/src/builders.ts`<br>`packages/domain/ledger/src/entry.ts`<br>`packages/domain/ledger/src/projection.ts`<br>+6 more | 4 | 5 | medium | L |
| payout-orchestration-maker-checker | payments-billing | `packages/core/src/payouts/service.ts`<br>`packages/core/src/payouts/lifecycle.ts`<br>`packages/core/src/payouts/orchestration.ts`<br>`packages/core/src/payouts/orchestration-config.ts`<br>+11 more | 3 | 4 | high | L |
| bank-file-template-dsl | payments-billing | `packages/integrations/src/bankfiles/generate.ts`<br>`packages/integrations/src/bankfiles/templates.ts`<br>`packages/integrations/src/bankfiles/types.ts`<br>`packages/integrations/src/bankfiles/validate.ts`<br>+3 more | 2 | 3 | medium | M |
| payment-links-collections | payments-billing | `packages/integrations/src/paymentlinks/index.ts`<br>`packages/integrations/src/paymentlinks/types.ts`<br>`packages/integrations/src/paymentlinks/razorpay.ts`<br>`packages/integrations/src/paymentlinks/cashfree.ts`<br>+4 more | 4 | 3 | medium | M |
| tax-rule-engine-signed-rulesets | domain-vertical | `packages/domain/tax/src`<br>`packages/domain/tax/rulesets`<br>`packages/domain/tax/test`<br>`packages/core/src/tax.ts`<br>+6 more | 3 | 5 | high | L |
| einvoice-nic-irn | third-party-integrations | `packages/integrations/src/einvoice/builder.ts`<br>`packages/integrations/src/einvoice/cleartax.ts`<br>`packages/integrations/src/einvoice/sandbox.ts`<br>`packages/integrations/src/einvoice/types.ts`<br>+3 more | 2 | 3 | high | M |
| esign-providers | third-party-integrations | `packages/integrations/src/esign`<br>`packages/core/src/portal/esign.ts`<br>`apps/worker/src/portal-jobs.ts`<br>`packages/integrations/src/shared/zoho-oauth.ts` | 3 | 3 | medium | M |
| kyc-verification-pan-gstin-penny-drop | third-party-integrations | `packages/integrations/src/verification/index.ts`<br>`packages/core/src/verification`<br>`apps/web/src/server/routers/verification.ts`<br>`apps/web/src/components/verification`<br>+1 more | 3 | 3 | medium | S |
| accounting-sync-tally-zoho-bridge | third-party-integrations | `packages/core/src/sync`<br>`packages/integrations/src/accounting`<br>`apps/bridge/src`<br>`apps/bridge/test/bridge.e2e.test.ts`<br>+8 more | 3 | 4 | high | L |
| reporting-registers-exports | analytics-reporting | `packages/core/src/reporting`<br>`apps/web/src/server/routers/reporting.ts`<br>`apps/web/src/server/reporting.ts`<br>`apps/web/src/lib/reporting.ts`<br>+9 more | 3 | 4 | high | L |
| app-shell-capability-nav | app-shell-desktop-mobile | `apps/web/src/lib/nav.ts`<br>`apps/web/src/components/shell`<br>`apps/web/src/components/providers.tsx`<br>`apps/web/src/components/nav-tabs.tsx`<br>+7 more | 4 | 4 | medium | M |
| ci-github-actions-pipeline | devops-deploy | `.github/workflows/ci.yml`<br>`turbo.json`<br>`pnpm-workspace.yaml`<br>`package.json`<br>+3 more | 5 | 4 | low | S |
| docker-compose-dockerfiles | devops-deploy | `apps/web/Dockerfile`<br>`apps/worker/Dockerfile`<br>`docker-compose.yml`<br>`.dockerignore`<br>+3 more | 4 | 3 | low | M |
| testing-rls-golden-acceptance-harness | testing-qa | `packages/db/test`<br>`packages/domain/tax/test`<br>`packages/core/test/acceptance/prd-7-2.test.ts`<br>`packages/core/test/acceptance/global-setup.ts`<br>+6 more | 5 | 5 | medium | M |
| playwright-multi-role-e2e | testing-qa | `apps/web/playwright.config.ts`<br>`apps/web/e2e/global-setup.ts`<br>`apps/web/e2e/auth.setup.ts`<br>`apps/web/e2e/support`<br>+5 more | 4 | 4 | medium | M |
| demo-seed-scenario-engine | testing-qa | `packages/core/src/seed`<br>`packages/core/src/demo`<br>`packages/core/src/portal/demo.ts`<br>`packages/core/src/sync/demo.ts`<br>+3 more | 4 | 4 | high | M |
| agent-task-brief-template | dev-process-agents | `docs/tasks/hardening.md`<br>`docs/tasks/sync.md`<br>`docs/tasks/demo.md`<br>`docs/tasks` | 5 | 5 | low | S |
| module-doc-fr-coverage-template | dev-process-agents | `docs/modules`<br>`docs/TRACEABILITY.md` | 5 | 4 | low | S |
| architecture-contract-doc | dev-process-agents | `docs/ARCHITECTURE.md` | 5 | 5 | low | S |
| prd-acceptance-traceability | dev-process-agents | `docs/PRD.md`<br>`docs/TRACEABILITY.md`<br>`packages/core/test/acceptance/prd-7-2.test.ts` | 4 | 4 | low | S |
| crm-pipeline-clients-contacts | domain-vertical | `packages/core/src/crm`<br>`packages/db/src/schema/crm.ts`<br>`apps/web/src/server/routers/crm.ts`<br>`apps/web/src/server/views/crm.ts`<br>+5 more | 3 | 4 | high | L |
| estimating-quotation-versions | domain-vertical | `packages/core/src/estimating`<br>`packages/db/src/schema/estimating.ts`<br>`apps/web/src/server/routers/estimating.ts`<br>`apps/web/src/app/(app)/estimates`<br>+3 more | 3 | 4 | high | L |
| client-portal-approval-flow | domain-vertical | `packages/core/src/portal`<br>`apps/web/src/app/portal`<br>`apps/web/src/server/routers/portal.ts`<br>`apps/web/src/app/_actions/portal.ts`<br>+3 more | 3 | 4 | high | L |
| vendor-master-kyc-bank-change | domain-vertical | `packages/core/src/vendors`<br>`packages/db/src/schema/vendors.ts`<br>`apps/web/src/server/routers/vendors.ts`<br>`apps/web/src/server/vendors.ts`<br>+3 more | 3 | 4 | high | M |
| procurement-rfq-po | domain-vertical | `packages/core/src/procurement`<br>`packages/db/src/schema/procurement.ts`<br>`apps/web/src/server/routers/procurement.ts`<br>`apps/web/src/server/procurement.ts`<br>+3 more | 2 | 4 | high | L |
| bills-capture-tds-validation | domain-vertical | `packages/core/src/billing`<br>`packages/core/src/tds`<br>`packages/core/src/payables`<br>`packages/core/src/advances`<br>+6 more | 2 | 4 | high | L |
| invoicing-receipts-collections | domain-vertical | `packages/core/src/invoicing`<br>`packages/core/src/collections`<br>`apps/web/src/server/routers/invoicing.ts`<br>`apps/web/src/server/views/invoicing.ts`<br>+4 more | 3 | 4 | high | L |
| event-pnl-close-reconciliation | domain-vertical | `packages/core/src/events`<br>`packages/core/src/pnl`<br>`packages/core/src/close`<br>`packages/core/src/milestones`<br>+6 more | 2 | 4 | high | L |

## Module notes
### rls-tenancy-foundation (Postgres FORCE-RLS multi-tenancy with tenant context and role split)

Every tenant table has tenant_id with RLS ENABLED and FORCED and one tenant_isolation policy; two NOBYPASSRLS roles (owner for migrations/seeds, app for runtime); withTenant/withSystem/withUser run work in a transaction that sets the context; the grants script classifies every table and fails the migration for an unclassified one; the RLS suite auto-discovers tables.

- **Paths:** `packages/db/sql/010_grants.sql`, `packages/db/sql/020_rls.sql`, `packages/db/src/schema/_tenant.ts`, `packages/db/src/schema/_columns.ts`, `packages/core/src/db/context.ts`, `packages/core/src/db/clients.ts`, `packages/db/test/rls.test.ts`, `packages/db/test/fixture.ts`, `packages/db/test/global-setup.ts`
- **Interface:** packages/core/src/db/context.ts exports withTenant, withSystem, withUser, afterCommit, userActor, todayIst, SYSTEM_ACTOR and the Ctx/SystemCtx/Actor/Tx types; db/clients.ts exports configureDb, appDb, ownerDb, appSql, ownerSql, closeDb. SQL policy tenant_isolation on NULLIF(current_setting('app.tenant_id', true), '')::uuid; GUCs app.tenant_id, app.bypass_rls, app.evidence_purge.
- **External deps and env var names:** postgres 16; drizzle-orm ^0.45.3; postgres (postgres.js) ^3.4.9; env: DATABASE_URL (app role); env: DATABASE_OWNER_URL (owner role)
- **Parameterise:** Role names (manch_owner, manch_app), the GUC names, the three classification arrays in 010_grants.sql (tenant tables, platform_read, append-only), the Actor shape, and the IST helper in context.ts.
- **Gotchas:** NULLIF around current_setting is mandatory because a finished set_config(...,true) leaves an empty string on pooled connections. FORCE RLS binds the owner too, so migrations and seeds use the owner role plus the bypass GUC. An unclassified new table must fail the grants step (by design). Cross-tenant reads return NOT_FOUND, never 403. Every SECURITY DEFINER function pins search_path.
- **Tests that exist:** packages/db/test/rls.test.ts, packages/db/test/migrations.test.ts, packages/core/test/context.test.ts, packages/core/test/tenant.test.ts
- **Evidence:** packages/db/test/rls.test.ts (49 db/RLS tests in docs) auto-discovers tables through information_schema and checks enable/force/policy, cross-tenant insert/update/delete, no-context behaviour; migrations.test.ts; run in CI job checks; docs/modules/db.md and core.md.
- **Scores:** reuse 5, maturity 5, coupling medium, effort M, category rbac-tenancy

### drizzle-post-sql-migration-runner (Drizzle migrations plus ordered post-migration SQL under an advisory lock)

drizzle-kit generated migrations followed by hand-written NNN_*.sql files (grants, RLS, functions, append-only, reporting indexes) applied in filename order under pg advisory lock 7031966210; idempotent re-runs; a bootstrap script creates roles and databases; CI checks no schema drift and a fresh migrate.

- **Paths:** `packages/db/src/migrate.ts`, `packages/db/src/client.ts`, `packages/db/src/env.ts`, `packages/db/src/index.ts`, `packages/db/src/scripts/migrate.ts`, `packages/db/src/scripts/reset.ts`, `packages/db/drizzle.config.ts`, `packages/db/migrations`, `scripts/db-bootstrap.sh`, `packages/db/test/migrations.test.ts`
- **Interface:** pnpm db:bootstrap | db:generate | db:migrate | db:reset | db:seed; packages/db/src/migrate.ts exports migrate({ownerUrl, log}), resetDatabase() (refuses NODE_ENV=production), MIGRATIONS_DIR, POST_MIGRATION_SQL_DIR; client.ts exports createSql, createDb; env.ts exports loadEnv, requireEnv, databaseUrls('main'|'test'); sql file naming 010_grants ... 100_reporting_indexes.
- **External deps and env var names:** drizzle-kit ^0.31.11; drizzle-orm ^0.45.3; postgres ^3.4.9; tsx; env: DATABASE_OWNER_URL; env: DATABASE_URL; env: DATABASE_URL_TEST; env: DATABASE_OWNER_URL_TEST
- **Parameterise:** Role names and default dev passwords in db-bootstrap.sh, the advisory lock id, the sql directory list; keep the rule that the app role never runs DDL.
- **Gotchas:** Parallel agent branches collided on migration numbers (0010-0014) and on post-SQL numbers (090 became 100): renumber with byte-identical SQL and regenerate the snapshot. Default passwords in db-bootstrap.sh are dev values and must be overridden outside dev.
- **Tests that exist:** packages/db/test/migrations.test.ts; CI steps drizzle no-drift and fresh migrate
- **Evidence:** migrations.test.ts proves idempotency; CI runs drizzle no-drift and a fresh migrate on every push; 15 drizzle migrations (0000_init to 0014_events) and 10 post-SQL files applied in the merged tree.
- **Scores:** reuse 5, maturity 5, coupling low, effort S, category database-data

### append-only-evidence-tables (Append-only evidence tables enforced by grants and mutation-forbid triggers)

Ledger, audit and approval-style tables get SELECT/INSERT grants only plus a manch_forbid_mutation trigger that blocks UPDATE/DELETE for every role including the owner; evidence tables with one legitimate transition (consent log, ITC sign-off, break-glass log) allow only that transition; an owner purge exception needs app.evidence_purge=on.

- **Paths:** `packages/db/sql/040_append_only.sql`, `packages/db/sql/090_hardening.sql`, `packages/db/sql/010_grants.sql`, `packages/db/src/migrate.ts`, `packages/db/test/rls.test.ts`
- **Interface:** Trigger function public.manch_forbid_mutation (BEFORE UPDATE/DELETE per row and BEFORE TRUNCATE per statement); table lists in migrate.ts (APPEND_ONLY_TABLES, CONSTRAINED_EVIDENCE_TABLES, PLATFORM_APPEND_ONLY_TABLES) mirrored in 010_grants.sql and 090_hardening.sql; GUC app.evidence_purge for the documented owner purge path.
- **External deps and env var names:** postgres 16 triggers
- **Parameterise:** Rename the trigger function and list your own immutable tables; decide which tables get a constrained transition instead of full immutability.
- **Gotchas:** Cascading deletes from a parent erase evidence rows and are blocked by the trigger, so parents must be anonymised not deleted; the purge exception is deliberately narrow and audited.
- **Tests that exist:** packages/db/test/rls.test.ts (append-only cases), packages/core/test/hardening.test.ts
- **Evidence:** rls.test.ts covers append-only behaviour for every listed table; hardening fixed consent_log cascading deletes in favour of anonymisation (docs/modules/hardening.md).
- **Scores:** reuse 4, maturity 4, coupling medium, effort S, category database-data

### gap-free-document-numbering (Gap-free per-series document numbering with pattern tokens)

Sequential numbers per series and financial year, allocated inside the caller's transaction through next_document_number() with a row lock so a rolled-back document returns its number; patterns support {FY} {FYC} {YYYY} {000000}; validates length and character set; per-GSTIN and tenant-wide series.

- **Paths:** `packages/core/src/numbering.ts`, `packages/db/sql/030_functions.sql`, `packages/core/src/admin/series.ts`, `apps/web/src/app/(app)/settings/series`, `packages/core/test/numbering.test.ts`
- **Interface:** nextDocumentNumber(ctx, {gstinId, docType, date}) -> {number, sequence, fy, pattern}; renderSeries(); seriesProblems(); defaultSeriesPattern(); SERIES_MAX_LENGTH=16; SQL next_document_number().
- **External deps and env var names:** postgres row lock; @manch/money fyOf/parseFyLabel
- **Parameterise:** DEFAULT_SERIES_PATTERNS and the DocumentSeriesType enum; the 16-character cap is the GST invoice rule so drop or raise it outside India; replace the GSTIN scoping dimension with any scope key.
- **Gotchas:** The function runs as invoker so RLS applies; allocation must stay inside the document-creating transaction or gaps appear; a pattern that renders over 16 characters throws VALIDATION and the caller must roll back.
- **Tests that exist:** packages/core/test/numbering.test.ts, packages/core/test/admin.test.ts
- **Evidence:** packages/core/test/numbering.test.ts; used by every issuing flow; documented in docs/modules/core.md and admin.md.
- **Scores:** reuse 3, maturity 4, coupling medium, effort S, category database-data

### rbac-capability-matrix (Capability-based RBAC matrix with grants, deny-by-default and maker-checker)

A single B1_MATRIX (16 capability rows by 6 roles) and CAPABILITIES map drive can/assertCan/canAccess, grants (full, read, own_events, own_clients, no_bank_fields, read_masked, none), humanOnly capabilities that system actors cannot hold, and distinctUser resources for maker-checker with matching DB CHECK constraints.

- **Paths:** `packages/core/src/identity/permissions.ts`, `apps/web/src/server/permission-matrix.ts`, `apps/web/src/lib/permissions.ts`, `packages/core/test/permissions.test.ts`, `apps/web/e2e/acceptance/permissions.spec.ts`
- **Interface:** packages/core/src/identity/permissions.ts exports can(actor, cap, resource?), canAccess(), assertCan(), grantFor(), reportScope(), mustMaskBank(), isOwnEvent(), isOwnClient(), B1_MATRIX, CAPABILITIES, STAFF_CAPABILITIES and the Grant/Capability/Resource types; distinctUser resources payout_batch, vendor_bank_change, vendor_bank_verification.
- **External deps and env var names:** none beyond the Actor/Ctx types in packages/core/src/db/context.ts
- **Parameterise:** Replace the six roles and sixteen rows with the new app's matrix; keep the grant vocabulary and the matrix-driven test; drop domain resources from distinctUser.
- **Gotchas:** canAccess (with a resource) and can differ: a capProcedure guard would always FORBID resource-scoped maker-checker checks, so resource checks belong inside the service. Deny by default; add the capability and its test row together.
- **Tests that exist:** packages/core/test/permissions.test.ts, packages/core/test/access.test.ts, apps/web/e2e/acceptance/permissions.spec.ts
- **Evidence:** permissions.test.ts checks the matrix cell by cell; Playwright acceptance/permissions.spec.ts runs a per-role smoke; docs/modules/auth.md.
- **Scores:** reuse 5, maturity 5, coupling medium, effort M, category rbac-tenancy

### trpc-procedure-ladder (tRPC v11 procedure ladder (public/authed/tenant/cap/portal/ops) plus server-action wrapper)

Procedure ladder publicProcedure -> authedProcedure -> tenantProcedure (runs the call inside withTenant, ctx.svc is the service Ctx) -> capProcedure(cap) / requireCap, plus portalProcedure and opsProcedure; DomainError maps to TRPCError and the errorFormatter adds zodError/issues/conflict; act() wraps server actions into a typed ActionResult; superjson transport and a server-side caller for RSC.

- **Paths:** `apps/web/src/server/trpc.ts`, `apps/web/src/server/context.ts`, `apps/web/src/server/action.ts`, `apps/web/src/server/action-result.ts`, `apps/web/src/trpc/client.tsx`, `apps/web/src/trpc/query-client.ts`, `apps/web/src/trpc/server.tsx`, `apps/web/src/app/api/trpc/[trpc]/route.ts`, `apps/web/src/server/routers/_app.ts`, `apps/web/src/server/routers/_scoped.ts`
- **Interface:** apps/web/src/server/trpc.ts exports router, mergeRouters, createCallerFactory, middleware, publicProcedure, authedProcedure, tenantProcedure, requireCap(capability, resource?), capProcedure(capability), portalProcedure, opsProcedure, toTRPCError; server/context.ts createTRPCContext({headers}); server/action-result.ts act(fn, message) -> ActionResult and server/action.ts act() -> Result with FieldIssue; server/auth/session.ts getIdentity, requireStaff, getOperator, requireOperator.
- **External deps and env var names:** @trpc/server ^11.19; @trpc/tanstack-react-query; @tanstack/react-query ^5.103; superjson; zod ^4.6.5; next 15.5.28
- **Parameterise:** Replace the router list and capability names; keep DomainError->TRPCError mapping and the formatter; the cookie names come from server/auth/cookies.ts.
- **Gotchas:** Edge middleware only checks cookie presence; real validation happens in requireStaff()/tRPC/actions. Routers are thin: all writes go through @manch/core services so the only table writer stays in one package.
- **Tests that exist:** packages/core/test/wire-services.test.ts, packages/core/test/wire-auth.test.ts, apps/web/e2e/auth.spec.ts
- **Evidence:** docs/modules/trpc.md; wire-services.test.ts and wire-auth.test.ts in core; the e2e projects drive every router through the UI.
- **Scores:** reuse 5, maturity 5, coupling medium, effort M, category rbac-tenancy

### staff-email-otp-sessions (Passwordless staff sign-in: email OTP, opaque sessions, enumeration-safe limits)

Email 6-digit code stored as HMAC-SHA256 of challengeId:code with a 10 minute TTL; 5 requests per email per 15 min, 20 per IP, 50 verifies per IP, 5 wrong tries lock the email 15 min; uniform responses; 32-byte session token stored as SHA-256, 30-day sliding expiry (5 min touch), rotated on MFA completion and tenant switch; httpOnly SameSite=Lax cookie; SECURITY DEFINER lookups (resolve_session, find_user_for_login, list_memberships in sql/030_functions.sql) work before a tenant context exists.

- **Paths:** `packages/core/src/identity/otp.ts`, `packages/core/src/identity/sessions.ts`, `packages/core/src/identity/signin.ts`, `packages/core/src/identity/user-agent.ts`, `packages/core/src/identity/workspace.ts`, `apps/web/src/server/auth/session.ts`, `apps/web/src/server/auth/cookies.ts`, `apps/web/src/server/auth/request.ts`, `apps/web/src/middleware.ts`, `apps/web/src/lib/cookies.ts`, `apps/web/src/app/_actions/auth.ts`, `apps/web/src/app/login`, `packages/db/sql/050_auth_functions.sql`, `packages/core/test/wire-auth.test.ts`, `apps/web/e2e/auth.spec.ts`, `packages/db/sql/030_functions.sql`
- **Interface:** identity/otp.ts: requestSignInCode, verifySignInCode, findUserForLogin, OTP_LIMITS; identity/signin.ts: completeFirstFactor, completeSecondFactor, signInStage, loadIdentity, requiresSecondFactor, MFA_ROLES, switchActiveTenant, signOutSession; identity/sessions.ts: createSession, resolveSession, rotateSession, revokeSession, revokeAllSessions, listSessions, SESSION_TTL_MS; web requireStaff(); cookie manch_session; routes /login, /login/verify, /login/mfa.
- **External deps and env var names:** Redis (rate limits); notify module for the OTP email; env: MANCH_SESSION_SECRET; env: MANCH_DEV_AUTH (dev only); env: TRUSTED_PROXY_HOPS
- **Parameterise:** Cookie name and domain, TTLs and limits constants, the workspace/tenant switch concept (drop for single-tenant), email template key otp_login.
- **Gotchas:** The dev flow reads codes from /dev/outbox and accepts TOTP 000000 only when MANCH_DEV_AUTH=1 and NODE_ENV is not production; the production boot guard refuses MANCH_DEV_AUTH. Invite expiry is not enforced at sign-in (known gap).
- **Tests that exist:** packages/core/test/wire-auth.test.ts, apps/web/e2e/auth.spec.ts, apps/web/test/totp.test.ts
- **Evidence:** docs/modules/auth.md; wire-auth.test.ts; Playwright auth.spec.ts covers sign-in, lockout and MFA journeys; hardening fixed client-IP spoofing and the dev bypass guard.
- **Scores:** reuse 5, maturity 5, coupling medium, effort M, category auth-identity

### mfa-totp-recovery-passkeys (Second factor: TOTP with replay guard, recovery codes, WebAuthn passkeys)

otplib TOTP (SHA1, 6 digits, 30 s, plus or minus 1 step) with last_used_step replay guard and the secret encrypted by the platform key; 10 recovery codes stored as SHA-256; passkeys through @simplewebauthn with challenges held in Redis for 5 minutes; second factor required for Owner and Finance roles.

- **Paths:** `packages/core/src/identity/mfa.ts`, `packages/core/src/identity/passkeys.ts`, `apps/web/src/lib/totp.ts`, `apps/web/src/app/login/mfa`, `apps/web/src/app/(app)/account`, `apps/web/src/app/_actions/account.ts`, `apps/web/test/totp.test.ts`, `packages/db/sql/060_admin_functions.sql`, `packages/db/sql/050_auth_functions.sql`
- **Interface:** identity/mfa.ts: beginTotpEnrolment, confirmTotpEnrolment, checkTotp, verifySecondFactor, secondFactorBlocked, regenerateRecoveryCodes, mfaStatus; identity/passkeys.ts: relyingParty, passkeyRegistrationOptions, verifyPasskeyRegistration, passkeyAuthenticationOptions, verifyPasskeyAuthentication, listPasskeys, deletePasskey.
- **External deps and env var names:** otplib ^13.5; @simplewebauthn/server ^14.0.2; @simplewebauthn/browser ^14; qrcode ^1.5.4; Redis; platform key from crypto module
- **Parameterise:** Which roles must enrol, rp id and origin for WebAuthn, issuer label for TOTP, recovery code count.
- **Gotchas:** A tenant admin once could strip a global factor (cross-tenant MFA reset): the fix is a tenant-scoped reset plus an operator-only path (admin_reset_member_access in 060_admin_functions.sql). Passkeys depend on a correct rp id per environment.
- **Tests that exist:** apps/web/test/totp.test.ts, apps/web/e2e/auth.spec.ts, packages/core/test/wire-auth.test.ts
- **Evidence:** docs/modules/auth.md; totp.test.ts; Playwright auth journeys enrol TOTP from scratch. Passkey flow has no browser-level e2e in the repo (docs only).
- **Scores:** reuse 5, maturity 4, coupling medium, effort M, category auth-identity

### magic-link-external-party-access (Single-purpose magic links for external parties with scoped portal actor)

Token stored as SHA-256 only, default 14-day TTL, single-use for decisions but viewable until expiry, bound to one document or event, resolved through SECURITY DEFINER resolve_magic_link into a scoped portal actor; used for client approvers and vendors; staff can revoke.

- **Paths:** `packages/core/src/identity/access.ts`, `packages/core/src/portal/links.ts`, `packages/db/sql/070_portal_functions.sql`, `apps/web/src/server/trpc.ts`, `packages/core/test/access.test.ts`, `packages/core/test/portal.test.ts`, `packages/db/sql/030_functions.sql`
- **Interface:** identity/access.ts: issueMagicLink, resolveMagicLink, redeemMagicLink, revokeMagicLink, userActorFor; tRPC portalProcedure; SQL resolve_magic_link and magic_link_state; routes /portal/[token].
- **External deps and env var names:** notify module for delivery; env: APP_URL (link base)
- **Parameterise:** Link scope vocabulary, TTL, which actions are single-use, copy for the email template.
- **Gotchas:** The portal actor is not a staff actor: services must accept a portal actor explicitly. Expired and used states need distinct user messages without leaking document details.
- **Tests that exist:** packages/core/test/access.test.ts, packages/core/test/portal.test.ts, apps/web/e2e/portal.spec.ts
- **Evidence:** docs/modules/portal.md and auth.md; portal.test.ts and access.test.ts; Playwright portal.spec.ts runs the approver on a 390 px phone.
- **Scores:** reuse 4, maturity 4, coupling medium, effort M, category auth-identity

### operator-console-break-glass (Platform operator identity, /ops console and audited break-glass access)

A separate operator identity (own table, email code plus TOTP, 12 hour session, cookie manch_ops_session) and /ops console to manage tenants and rule sets; break-glass sessions of 15 to 120 minutes need a ticket and a reason of at least 20 characters, are read-only and are audited into the tenant's own log; platform_audit_log is append-only.

- **Paths:** `packages/core/src/identity/operator.ts`, `packages/core/src/ops/auth.ts`, `packages/core/src/ops/service.ts`, `packages/core/src/ops/index.ts`, `apps/web/src/app/ops`, `apps/web/src/app/_actions/ops.ts`, `apps/web/src/app/_actions/ops-auth.ts`, `apps/web/src/server/routers/ops.ts`
- **Interface:** identity/operator.ts: requestOperatorCode, checkOperatorCode, openOperatorSession, verifyOperatorCode, resolveOperatorSession, revokeOperatorSession, operatorActor; ops/auth.ts: startOperatorSignIn, completeOperatorSignIn, resetOperatorTotp; ops/service.ts: listTenantsForOps, setTenantPlanStatus, purgeTenantForOps, listFlagsForOps, setTenantFlag, setGlobalFlag, listRuleSetsForOps, diffRuleSets, testRuleSetCandidate, publishRuleSetCandidate, integrationHealthForOps, openBreakGlass, closeBreakGlass, readTenantFinance, resetUserMfaForOps, listPlatformAudit; web requireOperator(), opsProcedure.
- **External deps and env var names:** Redis; TOTP module; env: MANCH_SESSION_SECRET
- **Parameterise:** Replace the tenant lifecycle verbs and the rule-set pages; keep operator isolation (separate table and cookie) and break-glass audit.
- **Gotchas:** Break-glass must be read-only and visible to the tenant, otherwise it is a backdoor. The operator seed account and dev TOTP are dev-only.
- **Tests that exist:** apps/web/e2e/admin.spec.ts, apps/web/e2e/hardening.spec.ts, packages/core/test/admin.test.ts
- **Evidence:** docs/modules/admin.md and hardening.md; hardening.spec.ts and admin.spec.ts e2e; ops.service is 758 lines (read in docs, not in code).
- **Scores:** reuse 4, maturity 4, coupling medium, effort L, category admin-console

### feature-flags-kill-switch (Platform feature-flag catalogue with per-tenant overrides and kill switches)

feature_flag_def (platform catalogue, read-only to the app role) plus tenant_feature_flag; FEATURE_FLAGS and FEATURE_FLAG_DEFS with defaults (all Phase 2 flags off) and isFeatureEnabled(ctx, key); upsertFeatureFlagDefs seeds the catalogue; used as kill switches for integrations and for the future ai_assist.

- **Paths:** `packages/core/src/platform.ts`, `packages/core/src/seed/platform.ts`, `packages/db/src/schema/admin.ts`, `packages/db/sql/010_grants.sql`
- **Interface:** packages/core/src/platform.ts: FEATURE_FLAGS (payout_orchestration, einvoice, tally_bridge, zoho_sync, whatsapp_interactive, esign, payment_links, ai_assist, multi_gstin, internal_costs, bank_verification, verification_live), FEATURE_FLAG_DEFS, isFeatureEnabled(ctx, key), upsertFeatureFlagDefs(systemCtx); ops setTenantFlag/setGlobalFlag.
- **External deps and env var names:** drizzle-orm
- **Parameterise:** The flag keys and descriptions; optionally add percentage or role scoping.
- **Gotchas:** The catalogue is platform data without tenant_id, so it needs the platform_read grant class, not RLS.
- **Tests that exist:** packages/db/test/migrations.test.ts (grants), packages/core/test/admin.test.ts
- **Evidence:** Used by notify, payouts, einvoice, sync; flag defaults are test-fixtured in packages/db/test/fixture.ts.
- **Scores:** reuse 5, maturity 4, coupling low, effort S, category admin-console

### envelope-field-encryption (Envelope encryption for PII fields with per-tenant DEKs, blind indexes and masks)

AES-256-GCM field format enc:v1:<keyVersion>:<iv>:<ct>:<tag> with AAD tenant:<id>|<field>; a KeyProvider interface (local master key or AWS KMS) wraps per-tenant data keys; keyed HMAC blind indexes derived by HKDF for lookup; mask helpers for PAN/account/IFSC; opaque token helpers; a separate platform key for staff TOTP secrets; a backfill script. A database trigger (manch_no_plaintext_pii in sql/090_hardening.sql) rejects any write of contact email/phone or client PAN in plaintext.

- **Paths:** `packages/core/src/crypto/aead.ts`, `packages/core/src/crypto/key-provider.ts`, `packages/core/src/crypto/keys.ts`, `packages/core/src/crypto/mask.ts`, `packages/core/src/crypto/tokens.ts`, `packages/core/src/crypto/errors.ts`, `packages/core/src/crypto/index.ts`, `packages/core/src/crm/pii.ts`, `packages/core/src/scripts/pii-backfill.ts`, `packages/core/test/crypto.test.ts`, `packages/db/sql/090_hardening.sql`
- **Interface:** crypto/keys.ts: encryptField, decryptField, encryptNullable, decryptNullable, keyedHash, createTenantDek, rotateTenantDek, getTenantDek, encryptPlatformField, decryptPlatformField; crypto/key-provider.ts: KeyProvider, LocalKeyProvider, AwsKmsKeyProvider, keyProvider, setKeyProvider; crypto/aead.ts: encryptWithKey, decryptWithKey, hmacHex, isEncryptedValue; crypto/mask.ts: maskAccount, maskPan, maskIfsc, accountLast4, isValidIfsc; crypto/tokens.ts: hashToken, generateToken; crm/pii.ts: withContactPii, withClientPan, contactLookupHash, backfillPlaintextPii.
- **External deps and env var names:** node:crypto; @aws-sdk/client-kms ^3.1140; env: KEY_PROVIDER; env: MANCH_MASTER_KEY; env: MANCH_KMS_KEY_ID; env: AWS_REGION
- **Parameterise:** Env var prefix, AAD scheme, which fields are encrypted (_enc/_hash/_masked column convention), key rotation procedure.
- **Gotchas:** Legacy plaintext columns are only ever cleared by the backfill; code that writes them fails loudly through the trigger. Notification, outbox and magic-link recipient addresses are stored in plaintext (known gap). Rotating the master key requires re-wrapping DEKs; the dev key literals are denylisted by the production guard.
- **Tests that exist:** packages/core/test/crypto.test.ts, packages/core/test/crm.test.ts
- **Evidence:** crypto.test.ts; docs/modules/core.md and docs/SECURITY.md describe rotation; PII backfill script exists; pii columns are encrypted in CRM and vendors.
- **Scores:** reuse 5, maturity 5, coupling low, effort M, category observability-security

### audit-log-request-context (Append-only audit log with AsyncLocalStorage request context)

audit(ctx, {action:'subject.verb', before, after, reason}) writes to the append-only audit_log inside the same transaction, picking up ip, user agent and requestId from AsyncLocalStorage; security events have their own writer; the admin view filters and exports; a timeline component renders it.

- **Paths:** `packages/core/src/audit.ts`, `packages/core/src/request-context.ts`, `packages/core/src/identity/security-audit.ts`, `packages/core/src/admin/audit-log.ts`, `packages/db/src/schema/audit.ts`, `apps/web/src/app/(app)/settings/audit-log`, `apps/web/src/components/audit-timeline.tsx`
- **Interface:** audit.ts: audit(ctx, AuditInput), platformAudit, changedFields; request-context.ts: runWithRequestContext, currentRequestContext; admin/audit-log.ts: listAuditLog, auditLogFacets, listTenantBreakGlass; AuditTimeline component.
- **External deps and env var names:** node:async_hooks
- **Parameterise:** Action naming list, redaction of before/after payloads, retention.
- **Gotchas:** before/after payloads must not contain plaintext PII or secrets; the request context must be established in the tRPC context and in the worker job wrapper.
- **Tests that exist:** packages/core/test/context.test.ts, packages/core/test/admin.test.ts, packages/core/test/hardening.test.ts
- **Evidence:** Every state-changing service calls audit; append-only enforced in SQL; viewer page and CSV export; documented in docs/modules/core.md and admin.md.
- **Scores:** reuse 5, maturity 5, coupling low, effort M, category observability-security

### redis-rate-limit-lockout-client-ip (Redis fixed-window rate limits, lockouts and trusted-proxy client IP)

hitRateLimit uses INCR plus EXPIRE NX in a MULTI for fixed windows and counters for lockouts; client IP is the rightmost-N entry of X-Forwarded-For with N from TRUSTED_PROXY_HOPS (default 1, 0 ignores forwarding headers); named limit presets for sign-in, webhooks and the bridge.

- **Paths:** `packages/core/src/infra/rate-limit.ts`, `packages/core/src/infra/client-ip.ts`, `packages/core/src/infra/redis.ts`, `packages/core/src/infra/config.ts`
- **Interface:** infra/rate-limit.ts: hitRateLimit, peekRateLimit, clearRateLimit, setLockout, lockoutRemaining, clearLockout; infra/client-ip.ts: clientIpFromHeaders, trustedProxyHops; presets WEBHOOK_LIMITS, PROVIDER_WEBHOOK_LIMITS in apps/web/src/server/webhooks.ts and the bridge route handlers, OTP_LIMITS in identity/otp.ts.
- **External deps and env var names:** ioredis 5.11.1; env: REDIS_URL; env: TRUSTED_PROXY_HOPS; env: MANCH_REDIS_PREFIX
- **Parameterise:** Key prefix (MANCH_REDIS_PREFIX), the preset numbers (webhooks 120/min/IP and 1200/min/route, provider webhooks 600/3000, bridge 300/20000, sign-in 5 per email and 20 per IP per 15 min).
- **Gotchas:** Behind CloudFront and ALB the hop count must be set deliberately; docker-compose sets it to 0. Redis keys() is used elsewhere (observability) and should be replaced by a set at scale.
- **Tests that exist:** packages/core/test/hardening.test.ts, apps/web/e2e/hardening.spec.ts
- **Evidence:** Used by sign-in, webhooks and bridge routes; XFF leftmost spoofing bug fixed in hardening and tested in e2e hardening.spec.ts.
- **Scores:** reuse 5, maturity 5, coupling low, effort S, category observability-security

### production-boot-guard (Production safety guard that refuses dev secrets and dev auth at boot)

assertProductionSafety(env) returns a list of problems and the web server and worker abort when NODE_ENV is production and any of: a committed dev key literal is in use, MANCH_DEV_AUTH=1, the public sandbox webhook secret is configured; run on boot in both processes.

- **Paths:** `packages/core/src/infra/production-safety.ts`, `apps/web/src/instrumentation-node.ts`, `apps/worker/src/observability.ts`
- **Interface:** infra/production-safety.ts: assertProductionSafety(env=process.env) (throws UnsafeProductionConfigError), productionSafetyProblems(env): string[], COMMITTED_DEV_SECRETS; invoked from apps/web/src/instrumentation-node.ts and apps/worker/src/observability.ts.
- **External deps and env var names:** env: NODE_ENV; env: MANCH_DEV_AUTH; env: MANCH_MASTER_KEY; env: MANCH_SESSION_SECRET; env: MANCH_RULESET_SIGNING_KEY; env: SANDBOX_WEBHOOK_SECRET
- **Parameterise:** The denylist is built from this repo's committed .env.example values; derive it from the new app's .env.example in a test rather than copy literals.
- **Gotchas:** Playwright e2e therefore runs against next dev, not a production build. The denylist embeds dev literals in source (flagged under secrets hygiene).
- **Tests that exist:** packages/core/test/hardening.test.ts
- **Evidence:** Covered by hardening tests and e2e CSP/headers sweeps run against dev only because production refuses dev auth.
- **Scores:** reuse 5, maturity 4, coupling low, effort S, category observability-security

### security-headers-csp-nonce (Per-request nonce CSP and security headers in Next middleware)

Per-request nonce Content-Security-Policy with strict-dynamic (production adds upgrade-insecure-requests and HSTS), COOP and CORP, X-Frame-Options SAMEORIGIN, Permissions-Policy; middleware also does the cookie-presence redirect; the file route relaxes frame-ancestors to self for in-app viewers; e2e sweeps for CSP violations.

- **Paths:** `apps/web/src/lib/security-headers.ts`, `apps/web/src/middleware.ts`, `apps/web/next.config.ts`, `apps/web/e2e/hardening.spec.ts`
- **Interface:** buildSecurityHeaders({nonce, isProd}), middleware matcher, next.config headers().
- **External deps and env var names:** next 15.5.28
- **Parameterise:** Allowed connect/img/font origins (Sentry, S3 host), frame-ancestors for embedded viewers.
- **Gotchas:** Bill viewer framing needs /api/files to allow frame-ancestors 'self' or the PDF iframe is blocked; nonce must be passed to inline scripts via next/script.
- **Tests that exist:** apps/web/e2e/hardening.spec.ts, apps/web/test/tokens.test.ts
- **Evidence:** hardening.spec.ts asserts headers and a CSP sweep across routes; docs/modules/hardening.md.
- **Scores:** reuse 5, maturity 5, coupling low, effort S, category observability-security

### provider-metrics-sentry-otel (Provider call metrics, integration health, Sentry and OpenTelemetry wiring)

instrumentProviderCall records per-provider success and error counts in hourly Redis buckets (26 h TTL) feeding an integration_health view (down at 20 percent errors, degraded at 2 percent or any dead letter); recordDeadLetter; Sentry for Next and Node, OTLP exporter via OpenTelemetry node SDK; settings page shows provider health.

- **Paths:** `packages/core/src/observability/index.ts`, `packages/core/src/admin/integrations.ts`, `apps/web/src/instrumentation.ts`, `apps/web/src/instrumentation-node.ts`, `apps/web/src/instrumentation-client.ts`, `apps/web/src/lib/otel.ts`, `apps/worker/src/observability.ts`, `apps/web/src/app/(app)/settings/integrations`
- **Interface:** observability/index.ts: withSpan, recordProviderCall, instrumentProviderCall, recordDeadLetter, providerMetrics, flushProviderHealth; admin/integrations.ts: PROVIDER_CATALOGUE, listIntegrations, connectIntegration, disconnectIntegration, testIntegration, listFlagStates, listBridgeDevices, createBridgeDevice, revokeBridgeDevice.
- **External deps and env var names:** @sentry/nextjs ^10.76; @sentry/node ^10.76; @opentelemetry/sdk-node ^0.222; @opentelemetry/api ^1.9.1; otlp-http exporter; Redis; env: SENTRY_DSN; env: OTEL_EXPORTER_OTLP_ENDPOINT
- **Parameterise:** Provider names, thresholds, bucket TTL; swap Redis buckets for Prometheus if you already run one.
- **Gotchas:** recordedProviders enumerates Redis with keys(); fine at this scale, poor at large scale. No real Sentry or OTLP backend verified in this repo.
- **Tests that exist:** packages/core/test/hardening.test.ts, packages/core/test/admin.test.ts
- **Evidence:** docs/modules/hardening.md and integrations.md; admin integrations page; no source-map upload for Sentry (known gap).
- **Scores:** reuse 4, maturity 4, coupling low, effort M, category observability-security

### dpdp-privacy-ops (Privacy operations: requests, breach register, export, anonymise, retention, termination)

Data-subject request register, breach register with a 72 hour overdue flag, anonymise-contact, tenant data export zip, termination purge after a 30 day grace, retention schedule, sub-processor register and consent log, with runbook docs; India DPDP oriented.

- **Paths:** `packages/core/src/privacy/export.ts`, `packages/core/src/privacy/requests.ts`, `packages/core/src/privacy/register.ts`, `packages/core/src/privacy/retention.ts`, `packages/core/src/privacy/zip.ts`, `packages/core/src/admin/breaches.ts`, `apps/web/src/app/(app)/settings/privacy`, `docs/SECURITY.md`, `docs/RETENTION.md`
- **Interface:** privacy/requests.ts: createDpdpRequest, listDpdpRequests, searchDataPrincipals, anonymiseContact, fulfilDpdpRequest, declineDpdpRequest; privacy/export.ts: requestTenantExport, buildTenantExport, runTenantExport, requestTermination, cancelTermination, purgeTerminatedTenant; privacy/register.ts: listSubProcessors, addSubProcessor, updateSubProcessor, getPrivacyOverview; privacy/retention.ts: RETENTION_SCHEDULE, TERMINATION_GRACE_DAYS; admin/breaches.ts: recordBreach, updateBreach, recordBreachNotification, BREACH_REPORT_HOURS.
- **External deps and env var names:** node:zlib (zip); storage module for the export file
- **Parameterise:** Legal timelines (marked VERIFY with counsel), entity list to export and anonymise, retention table; swap DPDP wording for GDPR/CCPA.
- **Gotchas:** Retention periods and breach timelines are placeholders to verify with counsel; anonymisation must not break append-only evidence tables.
- **Tests that exist:** packages/core/test/hardening.test.ts, packages/core/test/admin.test.ts
- **Evidence:** docs/RETENTION.md and SECURITY.md; settings/privacy pages; hardening tests; termination purge is manual and the export zip is built in memory (known gaps).
- **Scores:** reuse 3, maturity 3, coupling medium, effort L, category observability-security

### zip-writer-dependency-free (Minimal dependency-free ZIP writer)

About 100 lines using node:zlib only: PKWARE-compliant deflate or stored entries, UTF-8 names, duplicate-name guard, no ZIP64; used for tenant exports; suitable for a few hundred MB in memory.

- **Paths:** `packages/core/src/privacy/zip.ts`
- **Interface:** buildZip(entries: {name, data, date?}[]): Uint8Array and readZip(bytes): {name, data}[] in packages/core/src/privacy/zip.ts.
- **External deps and env var names:** node:zlib
- **Parameterise:** None; add streaming if exports grow.
- **Gotchas:** Entire archive is held in memory; no ZIP64.
- **Tests that exist:** packages/core/test/hardening.test.ts
- **Evidence:** Used by privacy export; XLSX path has a separate zip timestamp normaliser for byte-determinism in integrations/accounting/export.ts.
- **Scores:** reuse 3, maturity 3, coupling low, effort S, category documents-pdf-export

### jobs-bullmq-runtime (BullMQ job runtime with job_run bookkeeping, dead letters, sweeps and IST schedules)

enqueueJob(ctx, ...) inserts a job_run row in the caller's transaction and adds the BullMQ job after commit (jobId = job_run.id); jobs.sweep re-adds stale queued runs; 5 attempts with exponential backoff from 2 s; PermanentJobError, DomainError and non-retryable IntegrationError go straight to dead letter, whose onDeadLetter hook runs in the tenant tx; tenant and system job kinds; IST cron schedules via upsertJobScheduler; graceful shutdown capped at 30 s; queue prefix from env.

- **Paths:** `packages/core/src/jobs/definitions.ts`, `packages/core/src/jobs/queue.ts`, `packages/core/src/jobs/runs.ts`, `packages/core/src/jobs/maintenance.ts`, `packages/db/src/schema/jobs.ts`, `apps/worker/src/main.ts`, `apps/worker/src/runtime.ts`, `apps/worker/src/registry.ts`, `apps/worker/src/jobs.ts`, `apps/worker/src/index.ts`, `apps/worker/src/observability.ts`, `apps/worker/test/worker.test.ts`, `apps/worker/Dockerfile`
- **Interface:** jobs/queue.ts: enqueueJob, addTenantJob, enqueueSystemJob, queuePrefix, jobQueue, closeQueues, staleQueuedJobRuns; jobs/definitions.ts: TENANT_JOBS, SYSTEM_JOBS, JOB_QUEUE, DEFAULT_JOB_ATTEMPTS, DEFAULT_BACKOFF_MS, PermanentJobError, JobEnvelope; jobs/runs.ts: markJobRunning, markJobSucceeded, markJobFailed, deadLetterCount; jobs/maintenance.ts: sweepQueuedJobs, recomputeAllTenants, sendTdsDepositReminders; apps/worker/src/runtime.ts: startWorkers, ensureSchedules, shutdown, SCHEDULES, QUEUE_CONCURRENCY (notifications 10, pdf 2, maintenance 1, admin 2, reports 2, einvoice 2, payouts 2, default 5).
- **External deps and env var names:** bullmq ^5.81.5; ioredis 5.11.1; Redis 7; tsx; env: REDIS_URL; env: MANCH_QUEUE_PREFIX
- **Parameterise:** Job names, queue concurrency map, schedule table and timezone, backoff constants, prefix env name.
- **Gotchas:** The worker integration test times out if a dev worker shares the same Redis, so use MANCH_QUEUE_PREFIX; the pdf worker needs Chromium installed in the image and React SSR templates need @jsxRuntime automatic or the worker fails with React is not defined under tsx.
- **Tests that exist:** apps/worker/test/worker.test.ts, apps/worker/test/payouts-jobs.test.ts
- **Evidence:** apps/worker/test/worker.test.ts and payouts-jobs.test.ts run against a real Redis with an isolated queue prefix; docs/modules/worker.md; 9 worker tests plus integration usage in CI.
- **Scores:** reuse 5, maturity 5, coupling medium, effort M, category jobs-queues-cron

### webhook-receiver-idempotent (Provider webhook receiver: signature registry, savepoint handling, dedupe and rate limits)

registerWebhookHandler/handleWebhook registry where every handler tries to verify the signature (401 only if none does); per-provider HMAC verifiers (Razorpay hex, Cashfree base64 of timestamp+body within 300 s, Meta sha256=, Zoho Sign, DocuSign, sandbox); inside a savepoint a DomainError is recorded as failed and answered 200 while other errors roll back to 500; dedupe by webhook_event unique(tenant, provider, provider_event_id) and inbound_webhook_receipt; 1 MB body cap and Redis rate limits.

- **Paths:** `packages/core/src/webhooks/index.ts`, `packages/integrations/src/webhooks/index.ts`, `apps/web/src/server/webhooks.ts`, `apps/web/src/app/api/v1/webhooks/[provider]/route.ts`, `apps/web/src/app/api/webhooks/messaging/route.ts`, `packages/integrations/test/webhooks.test.ts`
- **Interface:** core/webhooks/index.ts: registerWebhookHandler, webhookProviders, handleWebhook; integrations/webhooks/index.ts: verifyHmacSignature, verifyRazorpaySignature, verifyCashfreeSignature, verifyMetaSignature, verifyZohoSignSignature, verifyDocuSignSignature, verifySandboxSignature, signSandboxWebhook, verifyWebhook, extractWebhookEvent; web server/webhooks.ts limits; routes /api/v1/webhooks/[provider] and /api/webhooks/messaging.
- **External deps and env var names:** Redis rate limits; env: RAZORPAY_WEBHOOK_SECRET; env: WHATSAPP_APP_SECRET; env: ZOHO_SIGN_WEBHOOK_SECRET; env: DOCUSIGN_CONNECT_HMAC_KEYS; env: SANDBOX_WEBHOOK_SECRET
- **Parameterise:** Provider list and the tenant resolution step (resolve_integration), limits and body cap.
- **Gotchas:** A shared provider route must try all handlers before returning 401; never fall back to a default secret; timing-safe compares are required; the sandbox secret must be refused in production.
- **Tests that exist:** packages/integrations/test/webhooks.test.ts, packages/integrations/test/payouts.test.ts, apps/web/e2e/hardening.spec.ts
- **Evidence:** webhooks.test.ts in integrations; hardening fixed a fallback to the public sandbox secret and added rate limiting; e2e hardening.spec.ts.
- **Scores:** reuse 5, maturity 4, coupling medium, effort M, category third-party-integrations

### provider-registry-sandbox-pattern (Integration provider registry: interface, offline sandbox, real adapter, injectable fetch and clock)

Per integration area an interface, a deterministic offline sandbox and a real HTTP adapter, built from env by createProviders(env, {outboxSink}); MANCH_INTEGRATIONS_MODE=sandbox (default) forces every area offline, live honours per-area drivers; IntegrationError codes with retryable only for RATE_LIMITED and PROVIDER_UNAVAILABLE; sandbox sends land in outbox tables and a /dev/outbox UI so e2e needs no network.

- **Paths:** `packages/integrations/src/registry.ts`, `packages/integrations/src/index.ts`, `packages/integrations/src/shared/errors.ts`, `packages/integrations/src/shared/http.ts`, `packages/integrations/src/shared/types.ts`, `packages/integrations/src/shared/crypto.ts`, `packages/integrations/src/shared/aws.ts`, `packages/integrations/src/shared/zoho-oauth.ts`, `packages/core/src/providers.ts`, `packages/core/src/notify/outbox.ts`, `apps/web/src/app/dev/outbox`, `apps/web/src/app/dev/pay`, `packages/integrations/test/providers.test.ts`
- **Interface:** integrations/registry.ts: createProviders(env, {outboxSink}) -> ProviderRegistry; shared/errors.ts: IntegrationError, isIntegrationError, IntegrationErrorCode; shared/http.ts: HttpClient with FetchLike injection, httpError, requireConfig, basicAuth; core/providers.ts: providers, setProviders, withOutboxScope, persistOutboxRecord; notify/outbox.ts: listDevOutbox; per-area driver vars EMAIL_DRIVER, WHATSAPP_DRIVER, STORAGE_DRIVER, EINVOICE_DRIVER, ESIGN_DRIVER, PAYMENT_LINKS_DRIVER, PAYOUTS_DRIVER, VERIFICATION_DRIVER.
- **External deps and env var names:** env: MANCH_INTEGRATIONS_MODE; env: the driver vars above; per-provider credentials listed under Integrations
- **Parameterise:** Rename the MANCH_ prefix and the areas; keep the interface+sandbox+adapter+golden fixture shape for every new provider.
- **Gotchas:** Sandbox idempotency maps are per-process; live mode for Cashfree uses production endpoints; bank layouts and provider payload shapes are best-effort marked VERIFY.
- **Tests that exist:** packages/integrations/test/providers.test.ts, packages/integrations/test/payouts.test.ts, packages/integrations/test/einvoice.test.ts
- **Evidence:** 168 integrations tests (docs) including golden files; docs/modules/integrations.md; every adapter is tested against fetch mocks only, no live provider call has been verified.
- **Scores:** reuse 5, maturity 4, coupling low, effort M, category third-party-integrations

### notify-dispatcher-consent (Transactional notification dispatcher with channels, preferences and WhatsApp consent)

notify(ctx, {template, to, channels, payload, subject}) resolves recipients (contact id, staff user, raw email or E.164), applies tenant preferences and WhatsApp opt-in, renders a typed registry template, writes one notification row per recipient and channel, and enqueues notifications.send; the worker re-checks consent at send time; in-app rows deliver immediately; inbound WhatsApp opt-out and button replies handled.

- **Paths:** `packages/core/src/notify/service.ts`, `packages/core/src/notify/branding.ts`, `packages/core/src/notify/inbound.ts`, `packages/core/src/notify/outbox.ts`, `packages/db/src/schema/notify.ts`, `packages/core/src/admin/notifications.ts`, `apps/web/src/app/(app)/settings/notifications`, `apps/web/src/components/shell/notifications-popover.tsx`
- **Interface:** notify/service.ts: notify(ctx, NotifyInput), deliverNotification, markNotificationDeadLetter, applyDeliveryStatus, whatsappConsent, recordWhatsAppOptIn, recordWhatsAppOptOut, handleInboundWhatsApp, listUserNotifications, markNotificationsRead, unreadNotificationCount, PREFERENCE_KEY, FEED_KIND; notify/inbound.ts: handleWhatsAppButtonReply.
- **External deps and env var names:** messaging providers (SES, WhatsApp Cloud); jobs runtime; feature flag whatsapp_interactive; consent_log table
- **Parameterise:** Template registry keys, preference keys, branding, default channels per recipient type.
- **Gotchas:** Recipient addresses are stored in plaintext on notification rows (known gap). Security and statutory notices set ignorePreferences. Consent must be re-checked at send, not only at enqueue.
- **Tests that exist:** packages/integrations/test/messaging.test.ts, packages/core/test/portal.test.ts, packages/core/test/hardening.test.ts
- **Evidence:** docs/modules/notify.md; messaging tests; notification-fixtures in integrations tests; Playwright flows read email codes from /dev/outbox.
- **Scores:** reuse 5, maturity 4, coupling medium, effort M, category messaging-notifications

### email-whatsapp-template-system (Typed email and WhatsApp template registry with SES and WhatsApp Cloud adapters)

NotificationKey registry mapping each key to typed payload, subject, HTML and text email layout and WhatsApp template (with optional interactive variant); SES v2 adapter, WhatsApp Cloud or BSP adapter, sandbox that writes to outbox tables; E.164 and email validators; opt-out message detection; email preview script.

- **Paths:** `packages/integrations/src/messaging/index.ts`, `packages/integrations/src/messaging/types.ts`, `packages/integrations/src/messaging/ses.ts`, `packages/integrations/src/messaging/whatsapp-cloud.ts`, `packages/integrations/src/messaging/sandbox.ts`, `packages/integrations/src/messaging/templates/registry.ts`, `packages/integrations/src/messaging/templates/layout.ts`, `packages/integrations/src/messaging/templates/format.ts`, `packages/integrations/scripts/preview-emails.ts`
- **Interface:** integrations/messaging: MessagingProvider, SendEmailInput, SendWhatsAppTemplateInput, combineMessaging, EmailSender, WhatsAppSender, renderNotification, NotificationDataMap, hasInteractiveVariant, isE164, isEmail, isOptOutMessage, formatIsoDate, formatTimestampIst, waParam.
- **External deps and env var names:** @aws-sdk/client-sesv2; env: SES_REGION; env: SES_CONFIGURATION_SET; env: EMAIL_FROM; env: EMAIL_FROM_NAME; env: WHATSAPP_ACCESS_TOKEN; env: WHATSAPP_PHONE_NUMBER_ID; env: WHATSAPP_API_BASE_URL; env: WHATSAPP_AUTH_HEADER; env: WHATSAPP_APP_SECRET
- **Parameterise:** Template keys and copy, layout brand tokens, default from address.
- **Gotchas:** WhatsApp templates must be pre-approved by the provider; the registry is the single place to add a notification so the typed payload map stays exhaustive.
- **Tests that exist:** packages/integrations/test/messaging.test.ts, packages/integrations/test/notification-fixtures.ts
- **Evidence:** messaging.test.ts; preview script; docs/modules/notify.md.
- **Scores:** reuse 4, maturity 4, coupling low, effort M, category messaging-notifications

### storage-signed-urls (Storage abstraction with LocalDisk signed URLs and S3 SSE-KMS, plus document service)

StorageProvider with a LocalDisk driver that issues HMAC-signed URLs and an S3 driver (SSE-KMS, presigned URLs); a core storage service keyed by tenant path and a documents service recording file metadata; /api/files/[...key] verifies signature and tenant before streaming.

- **Paths:** `packages/integrations/src/storage/index.ts`, `packages/integrations/src/storage/types.ts`, `packages/integrations/src/storage/local-disk.ts`, `packages/integrations/src/storage/s3.ts`, `packages/core/src/storage/service.ts`, `packages/core/src/documents/service.ts`, `apps/web/src/app/api/files/[...key]/route.ts`
- **Interface:** integrations/storage/types.ts: StorageProvider, assertValidKey; core/storage/service.ts: putObject, getObject, deleteObject, signedObjectUrl, verifySignedFileRequest, readSignedObject, tenantObjectKey, tenantOfKey, safeFileName; core/documents/service.ts: uploadDocument, linkDocument, getDocument, listDocuments, documentUrl, MAX_DOCUMENT_BYTES; route /api/files/[...key].
- **External deps and env var names:** @aws-sdk/client-s3; @aws-sdk/s3-request-presigner; env: STORAGE_DRIVER; env: STORAGE_LOCAL_ROOT; env: STORAGE_SIGNING_SECRET; env: S3_BUCKET; env: S3_REGION; env: S3_ENDPOINT; env: S3_KMS_KEY_ID; env: S3_PREFIX
- **Parameterise:** Key layout and tenant prefixing, URL TTL, allowed content types and size caps.
- **Gotchas:** Frame-ancestors relaxation for in-app viewers; the export file is held in memory before upload; real S3 SSE-KMS has not been exercised here.
- **Tests that exist:** packages/integrations/test/providers.test.ts, apps/web/e2e/bills.spec.ts
- **Evidence:** Covered through providers.test.ts and e2e bill and document flows; docs/modules/integrations.md.
- **Scores:** reuse 5, maturity 4, coupling low, effort M, category storage-media

### pdf-renderer-chromium (PDF pipeline: validated DTOs, React SSR HTML, headless Chromium)

DTO validation (money figures must add up exactly) then React server rendering to HTML with an embedded base64 font, then one reused headless Chromium through playwright-core (JS disabled, en-IN and Asia/Kolkata, A4 with footer page numbers, SSRF guard allowing only data: and https:); templates for quotation, PO, invoice family, receipt voucher, remittance advice, event P&L and cost summary; DTOs deliberately carry no cost or margin fields.

- **Paths:** `packages/pdf/src/renderer.ts`, `packages/pdf/src/render-html.tsx`, `packages/pdf/src/validate.ts`, `packages/pdf/src/types.ts`, `packages/pdf/src/components.tsx`, `packages/pdf/src/styles.ts`, `packages/pdf/src/fonts.ts`, `packages/pdf/src/format.ts`, `packages/pdf/src/documents`, `packages/pdf/test/pdf.test.ts`, `packages/pdf/scripts`
- **Interface:** packages/pdf/src/renderer.ts: renderPdf, renderDocumentPdf, closePdfRenderer, countPdfPages, isChromiumAvailable, chromiumPath; validate.ts: validateDocument, PdfInputError; render-html.tsx: renderDocumentHtml, documentTitle, upiIntent; worker job pdf.render.
- **External deps and env var names:** playwright-core 1.56.1; react 19.3.0; react-dom/server; @fontsource Inter; env: PLAYWRIGHT_CHROMIUM_PATH; Chromium binary in the image
- **Parameterise:** Replace the document templates and the figures-add-up validator; keep the renderer, the SSRF guard and the DTO-without-secrets rule.
- **Gotchas:** react-dom/server must be loaded with require at call time inside a Next server-component graph; templates need @jsxRuntime automatic and core tsconfig jsx react-jsx, otherwise the worker crashes with React is not defined; one browser is shared so close it on shutdown.
- **Tests that exist:** packages/pdf/test/pdf.test.ts
- **Evidence:** 51 pdf tests (docs/modules/pdf.md); screenshot scripts; worker image installs Debian chromium.
- **Scores:** reuse 4, maturity 4, coupling medium, effort M, category documents-pdf-export

### csv-xlsx-export-injection-guard (CSV and XLSX export helpers with formula-injection guard and deterministic zip)

Register specs (typed columns: text, money, date, integer, percent_bps) render to CSV and to XLSX with an Indian digit-grouping number format and SUM total rows; leading = + - @ tab or CR is prefixed with an apostrophe (negative plain numbers stay numeric; bank files strip the prefix instead); normaliseZipTimestamps makes XLSX byte-deterministic for golden tests.

- **Paths:** `packages/integrations/src/accounting/export.ts`, `apps/web/src/lib/csv.ts`, `packages/ui/src/components/data-table.tsx`, `packages/core/src/reporting/exports.ts`, `packages/integrations/src/bankfiles/generate.ts`, `packages/ui/test/csv.test.ts`, `packages/integrations/test/accounting.test.ts`
- **Interface:** integrations/accounting/export.ts: registerToCsv, exportRegisterCsv, exportRegistersXlsx, sheet, normaliseZipTimestamps, exportVouchersCsv, exportVouchersXlsx, XLSX_INR_FORMAT; web lib/csv.ts: csvCell, toCsv, parseCsv, csvToObjects; ui data-table.tsx: csvEscape; core reporting/exports.ts: neutraliseCell; bankfiles/generate.ts: stripFormulaPrefix.
- **External deps and env var names:** exceljs ^4.4
- **Parameterise:** Number format string and column kinds; consolidate the three guard copies into one shared helper.
- **Gotchas:** Four separate implementations of the formula guard exist (integrations accounting/export.ts, web lib/csv.ts, ui data-table.tsx csvEscape, core reporting/exports.ts neutraliseCell) and must be unified into one shared helper; XLSX text must be written as string cells; bank files deliberately strip the prefix instead.
- **Tests that exist:** packages/ui/test/csv.test.ts, packages/integrations/test/accounting.test.ts, apps/web/test/series-csv-import.test.ts
- **Evidence:** csv.test.ts in ui, accounting.test.ts; XLSX flake from zip mtimes fixed by timestamp normalisation.
- **Scores:** reuse 4, maturity 4, coupling low, effort S, category documents-pdf-export

### csv-import-validation-pipeline (CSV import pipeline: templates, validation report, apply)

Quoted-field CSV parser, downloadable templates per entity, a validation pass that produces a row-level report before anything is applied, then an apply job (imports.run) that upserts through core services; wizard UI for master-data imports.

- **Paths:** `packages/core/src/imports/csv.ts`, `packages/core/src/imports/service.ts`, `packages/core/src/imports/templates.ts`, `packages/core/src/imports/index.ts`, `apps/web/src/lib/csv.ts`, `apps/web/src/lib/master-import.ts`, `apps/web/src/server/routers/imports.ts`, `apps/web/src/app/(app)/settings/imports`, `apps/web/test/series-csv-import.test.ts`
- **Interface:** core/imports/service.ts: validateRows, createImport, confirmImport, applyImport, importRows, markImportFailed, listImports, getImport, MAX_IMPORT_ROWS, INLINE_ROW_LIMIT; imports/csv.ts: parseCsv, csvToObjects, toCsv; imports/templates.ts; tRPC imports router; job imports.run.
- **External deps and env var names:** jobs runtime
- **Parameterise:** Entity templates and per-row validators (vendors, clients, cost codes, series).
- **Gotchas:** Validation and apply must share the same schema or reports lie; apply runs as a job so large files do not block the request.
- **Tests that exist:** apps/web/test/series-csv-import.test.ts, packages/core/test/admin.test.ts, apps/web/e2e/admin.spec.ts
- **Evidence:** series-csv-import.test.ts; docs/modules/admin.md; admin.spec.ts e2e; 776-line service not read line by line.
- **Scores:** reuse 4, maturity 4, coupling medium, effort M, category forms-validation

### tenant-admin-settings-console (Tenant admin console: onboarding, organisation, users, series, policies, cost codes, notifications)

Settings area with a nav and guard: organisation profile, team members and roles (invite, change role, deactivate, MFA status), series editor, policy thresholds stored as tenant settings (tenants set policy, not tax rules), GSTIN registry, cost-code chart, notification preferences, audit log, integrations, privacy; a guided onboarding flow.

- **Paths:** `packages/core/src/admin/onboarding.ts`, `packages/core/src/admin/organisation.ts`, `packages/core/src/admin/users.ts`, `packages/core/src/admin/policies.ts`, `packages/core/src/admin/series.ts`, `packages/core/src/admin/gstins.ts`, `packages/core/src/admin/cost-codes.ts`, `packages/core/src/admin/notifications.ts`, `packages/core/src/tenant.ts`, `packages/db/src/tenant-settings.ts`, `apps/web/src/app/(app)/settings`, `apps/web/src/app/onboarding`, `apps/web/src/server/routers/admin.ts`, `apps/web/src/app/_actions/settings.ts`, `apps/web/src/app/_actions/onboarding.ts`, `packages/db/sql/060_admin_functions.sql`
- **Interface:** core/admin/users.ts: listTeam, inviteUser, resendInvite, revokeInvite, setMemberRoles, deactivateMember, reactivateMember, resetMemberMfa, MFA_REQUIRED_ROLES, INVITE_TTL_DAYS; admin/policies.ts: getPolicies, updatePolicies, recordItcSignoff; admin/onboarding.ts: ONBOARDING_STEPS, getOnboardingState, markOnboardingStep, completeOnboarding; core/tenant.ts: createTenant, ensureUserByEmail, addMembership; db/tenant-settings.ts: tenantPoliciesSchema, tenantBrandingSchema, tenantPrivacySchema, DEFAULT_TENANT_POLICIES; tRPC admin router; settings pages.
- **External deps and env var names:** audit module; notify module; rbac matrix
- **Parameterise:** Replace GSTIN, cost-code and series screens with the new app's tenant configuration; keep the users/roles/policies/audit/integrations/privacy pages and the guard.
- **Gotchas:** Team changes must be tenant-scoped; global factors cannot be reset by a tenant admin. Policy values are tenant data, never hard-coded tax values.
- **Tests that exist:** packages/core/test/admin.test.ts, packages/core/test/tenant.test.ts, apps/web/e2e/admin.spec.ts
- **Evidence:** docs/modules/admin.md; admin.test.ts; admin.spec.ts Playwright project; 13 core admin files.
- **Scores:** reuse 4, maturity 4, coupling medium, effort L, category admin-console

### money-primitives-inr (Integer money, rate and quantity primitives with Indian formatting)

Money as integer paise, rates as basis points, quantities as milli-units; half-away-from-zero rounding, largest-remainder allocate(), mulDivRound with a BigInt fallback, Indian grouping and crore/lakh formatting, amountInWords, strict parseINR, financial-year and ISO date arithmetic helpers; pure, zero runtime dependencies.

- **Paths:** `packages/domain/money/src/paise.ts`, `packages/domain/money/src/format.ts`, `packages/domain/money/src/parse.ts`, `packages/domain/money/src/dates.ts`, `packages/domain/money/src/errors.ts`, `packages/domain/money/src/index.ts`, `packages/domain/money/test`
- **Interface:** paise.ts: allocate, mulDivRound, mulQtyMilli, mulQty, applyBps, bpsOf, splitInclusive, roundToRupee, sum, add, sub, comparePaise, assertPaise; format.ts: formatINR, formatINRCompact, formatBps, formatQtyMilli, groupIndian, amountInWords; parse.ts: parseINR, tryParseINR, rupeesToPaise, parsePercentToBps, parseQtyMilli; dates.ts: fyOf, fyLabel, fyRange, parseFyLabel, addDays, diffDays, addMonths, monthKey, quarterOf (todayIst lives in core/db/context.ts).
- **External deps and env var names:** none (pure TypeScript)
- **Parameterise:** Currency symbol, grouping style and the FY start month; the paise/bps/milli ratios generalise to any minor-unit currency.
- **Gotchas:** DB columns are bigint with a safe-integer check on int8 parse; never use floats or numeric for money. Naming (_paise, _bps, qty_milli) is enforced by convention.
- **Tests that exist:** packages/domain/money/test/paise.test.ts, format.test.ts, parse.test.ts, dates.test.ts, properties.test.ts
- **Evidence:** 53 money tests including fast-check properties (docs); used by every module; docs/modules/money.md.
- **Scores:** reuse 4, maturity 5, coupling low, effort S, category payments-billing

### double-entry-ledger-engine (Append-only double-entry ledger with idempotent posting and maintained balances)

Pure builders produce balanced entry drafts with a deterministic postingKey, memo accounts, reversals and assertBalanced; postLedger is the only writer of ledger_entry/ledger_line, is idempotent per posting key (same key with different lines raises CONFLICT), maintains event_balance and party_balance in the same transaction, locks closed events (only dated adjustments with a reason) and enforces a month lock.

- **Paths:** `packages/domain/ledger/src/accounts.ts`, `packages/domain/ledger/src/builders.ts`, `packages/domain/ledger/src/entry.ts`, `packages/domain/ledger/src/projection.ts`, `packages/domain/ledger/src/index.ts`, `packages/core/src/ledger/posting.ts`, `packages/db/src/schema/ledger.ts`, `packages/db/sql/040_append_only.sql`, `packages/domain/ledger/test`, `packages/core/test/ledger.test.ts`
- **Interface:** core/ledger/posting.ts: postLedger(ctx, draft, {entryDate}) -> {entryId, postingKey, duplicate, skipped}, EVENT_BALANCE_FIELDS, balanceValues; domain/ledger builders.ts: buildTaxInvoicePosting, buildVendorBillPosting, buildPayoutPosting, buildReceiptPosting, buildCommitmentPosting, buildTdsDepositPosting, buildCreditNotePosting, buildReversal, buildAdjustment, isNoopEntry; entry.ts: postingKey, assertBalanced, isBalanced; projection.ts: projectEventNumbers, eventPnl, partyBalances, accountBalances.
- **External deps and env var names:** @manch/money; drizzle-orm
- **Parameterise:** Chart of accounts (ACCOUNT_INFO) and EVENT_BALANCE_FIELDS are event-agency specific; replace with the new domain's accounts and projection fields, keep the posting key, append-only and period-lock mechanics.
- **Gotchas:** Idempotency originally ignored differing lines; it now raises CONFLICT. Posting inside a closed event or a locked month needs explicit entry date and a reason. A TDS deposit posting hit a party-type check constraint.
- **Tests that exist:** packages/domain/ledger/test/builders.test.ts, property.test.ts, tax-integration.test.ts, packages/core/test/ledger.test.ts
- **Evidence:** 31 ledger tests with property tests (fast-check) plus core ledger.test.ts; docs/modules/ledger.md.
- **Scores:** reuse 4, maturity 5, coupling medium, effort L, category payments-billing

### payout-orchestration-maker-checker (Vendor payout batches with maker-checker, bank files and provider orchestration)

Batch builder with distinct maker and checker enforced by service and DB CHECK, bank-file export, then optional execution through RazorpayX or Cashfree Payouts using the tenant's own account (the platform never holds funds), with payouts.execute and payouts.sync jobs, UTR reconciliation, remittance advice PDF and a polling sweep.

- **Paths:** `packages/core/src/payouts/service.ts`, `packages/core/src/payouts/lifecycle.ts`, `packages/core/src/payouts/orchestration.ts`, `packages/core/src/payouts/orchestration-config.ts`, `packages/core/src/payouts/rules.ts`, `packages/core/src/payouts/remittance.ts`, `packages/integrations/src/payouts`, `packages/db/sql/080_payouts.sql`, `packages/db/src/schema/payouts.ts`, `apps/worker/src/payouts-jobs.ts`, `apps/web/src/server/routers/payouts.ts`, `apps/web/src/app/(app)/payouts`, `packages/core/test/payouts.test.ts`, `apps/worker/test/payouts-jobs.test.ts`, `apps/web/e2e/payouts.spec.ts`
- **Interface:** core/payouts/service.ts: createPayoutBatch, approvePayoutBatch, rejectPayoutBatch, resubmitPayoutBatch, cancelPayoutBatch, removePayoutFromBatch, recordPayoutUtrs, recordPayoutFailure, bankFileDownload, listPayoutBatches, getPayoutBatch; core/payouts/orchestration.ts: executeBatchPayouts, syncBatchPayouts, pollAllPayouts, registerPayoutWebhooks, payoutRefFromBody; integrations/payouts/types.ts: PayoutProvider, classifyFailure; jobs payouts.execute, payouts.sync, payouts.poll.
- **External deps and env var names:** env: RAZORPAY_KEY_ID; env: RAZORPAY_KEY_SECRET; env: CASHFREE_ENV; feature flag payout_orchestration; jobs runtime; ledger
- **Parameterise:** Replace payee/bill model with the new app's payable object; keep batch state machine, distinct-user rule and provider interface.
- **Gotchas:** Provider payload shapes are unverified against live accounts; sandbox idempotency is per-process; maker-checker needs canAccess with a resource.
- **Tests that exist:** packages/core/test/payouts.test.ts, packages/integrations/test/payouts.test.ts, apps/worker/test/payouts-jobs.test.ts, apps/web/e2e/payouts.spec.ts
- **Evidence:** payouts.test.ts, payouts-jobs.test.ts, payouts.spec.ts, docs/modules/payouts.md; providers only tested against sandboxes and fetch mocks.
- **Scores:** reuse 3, maturity 4, coupling high, effort L, category payments-billing

### bank-file-template-dsl (Bank bulk-payment file generator with a template DSL and golden files)

Declarative column templates for HDFC, ICICI, Axis, SBI, Kotak, Yes and a generic CSV layout, pre-generation validation of IFSC, account and amount fields, deterministic output pinned by golden files; CSV formula prefix is stripped for bank files.

- **Paths:** `packages/integrations/src/bankfiles/generate.ts`, `packages/integrations/src/bankfiles/templates.ts`, `packages/integrations/src/bankfiles/types.ts`, `packages/integrations/src/bankfiles/validate.ts`, `packages/integrations/src/bankfiles/index.ts`, `packages/integrations/test/bankfiles.test.ts`, `packages/integrations/test/__golden__`
- **Interface:** integrations/bankfiles: generateBankFile, validateBankFile, stripFormulaPrefix (generate.ts); validateBeneficiaryForMode, isValidIfsc, isValidAccountNumber, isValidVpa, MODE_LIMITS_PAISE (validate.ts); template registry (templates.ts).
- **External deps and env var names:** none
- **Parameterise:** Bank templates are India-specific and best-effort (marked VERIFY with partner samples).
- **Gotchas:** Layouts are unverified; golden files lock regressions but not correctness against the bank.
- **Tests that exist:** packages/integrations/test/bankfiles.test.ts
- **Evidence:** bankfiles.test.ts with seven golden files; layouts never validated with a real bank.
- **Scores:** reuse 2, maturity 3, coupling medium, effort M, category payments-billing

### payment-links-collections (Payment links with webhook receipts and collection reminders)

PaymentLinkProvider (Razorpay, Cashfree, sandbox) creating pay links per invoice and receiving paid or failed webhooks that book receipts idempotently; a daily collections.reminders job nudges overdue invoices; a dev pay page simulates payment offline.

- **Paths:** `packages/integrations/src/paymentlinks/index.ts`, `packages/integrations/src/paymentlinks/types.ts`, `packages/integrations/src/paymentlinks/razorpay.ts`, `packages/integrations/src/paymentlinks/cashfree.ts`, `packages/integrations/src/paymentlinks/sandbox.ts`, `packages/core/src/collections`, `apps/web/src/app/dev/pay`, `apps/web/src/app/(app)/receipts`
- **Interface:** integrations/paymentlinks/types.ts: PaymentLinkProvider.createLink, getLink, cancelLink, parseWebhook; core/collections services; job collections.reminders; route /dev/pay/[slug].
- **External deps and env var names:** env: RAZORPAY_KEY_ID; env: RAZORPAY_KEY_SECRET; env: RAZORPAY_WEBHOOK_SECRET; env: CASHFREE_PG_CLIENT_ID; env: CASHFREE_PG_CLIENT_SECRET; env: PAYMENT_LINKS_DRIVER; feature flag payment_links
- **Parameterise:** The receivable object and receipt booking; provider list.
- **Gotchas:** Cashfree live uses production endpoints; webhook secrets must not fall back to the sandbox default.
- **Tests that exist:** packages/integrations/test/providers.test.ts, packages/core/test/invoicing.test.ts, apps/web/e2e/invoicing.spec.ts
- **Evidence:** Provider tests with fetch mocks; invoicing.spec.ts and collections tests; no live provider call verified.
- **Scores:** reuse 4, maturity 3, coupling medium, effort M, category payments-billing

### tax-rule-engine-signed-rulesets (Versioned tax rule engine with signed rule sets, golden gate and traces)

Pure GST and TDS engine (AST-checked to contain no numeric literals other than 0, 1, 2) driven by versioned JSON rule sets with verify flags, HMAC-signed in the database and re-verified on load, published only after a 538-case golden suite passes; every result carries a trace; includes GSTIN/PAN validators, place of supply, thresholds and a cost-code chart.

- **Paths:** `packages/domain/tax/src`, `packages/domain/tax/rulesets`, `packages/domain/tax/test`, `packages/core/src/tax.ts`, `packages/core/src/tax-reference.ts`, `packages/core/src/ops/golden.ts`, `packages/db/src/schema/tax.ts`, `apps/web/src/app/(app)/tax`, `apps/web/src/app/ops/rules`, `apps/web/src/lib/use-tax-reference.ts`
- **Interface:** domain/tax index: computeOutwardGst, computeAdvanceGst, computeInwardGst, computeTds, determineOutwardPlaceOfSupply, isValidGstin, isValidPan, gstinCheckChar, selectRuleSet, findRuleSet, parseRuleSetDoc, BUILTIN_RULE_SETS (gst-v1, tds-v0.1, tds-v0.2, tds-v1), assertRuleSetInForce, TraceBuilder, tdsDepositDueDate, einvoiceRequired; core/ops/golden.ts publish gate; ops publishRuleSetCandidate.
- **External deps and env var names:** zod; env: MANCH_RULESET_SIGNING_KEY; fast-check (tests)
- **Parameterise:** The pattern (pure engine, versioned data, signature on load, golden publish gate, trace) is reusable for any rules domain; the GST/TDS content is India specific.
- **Gotchas:** Tax values must never be hard-coded in services; tenants set policy not rules; seed rule sets carry verify:true flags until reviewed by a CA; tamper check runs on load.
- **Tests that exist:** packages/domain/tax/test/golden.test.ts, purity.test.ts, determinism.test.ts, rulesets.test.ts, properties.test.ts, identity.test.ts, cost-codes.test.ts
- **Evidence:** 538 golden cases plus purity and determinism snapshot tests, properties.test.ts, rulesets.test.ts; docs/modules/tax.md; CI test:golden step.
- **Scores:** reuse 3, maturity 5, coupling high, effort L, category domain-vertical

### einvoice-nic-irn (E-invoice IRN generation: NIC v1.1 payload builder and ClearTax GSP adapter)

Builds the NIC e-invoice schema v1.1 JSON from an invoice DTO, posts through ClearTax (or an offline sandbox that returns a deterministic IRN and QR), retries as invoicing.generateIrn jobs with a dedicated einvoice queue.

- **Paths:** `packages/integrations/src/einvoice/builder.ts`, `packages/integrations/src/einvoice/cleartax.ts`, `packages/integrations/src/einvoice/sandbox.ts`, `packages/integrations/src/einvoice/types.ts`, `packages/integrations/src/einvoice/index.ts`, `apps/worker/src/invoicing-jobs.ts`, `packages/integrations/test/einvoice.test.ts`
- **Interface:** integrations/einvoice: EInvoiceProvider.generateIrn(payload) and cancelIrn(input); buildNicEInvoice, computeIrn, qrDataFor, nicDate, NIC_TOLERANCE_PAISE; ClearTax adapter and sandbox; job invoicing.generateIrn.
- **External deps and env var names:** env: CLEARTAX_AUTH_TOKEN; env: CLEARTAX_OWNER_ID; env: CLEARTAX_ENV; env: EINVOICE_DRIVER; env: EINVOICE_SANDBOX_OUTAGE; feature flag einvoice
- **Parameterise:** India only; the pattern of a builder plus GSP adapter plus sandbox outage switch generalises to any statutory e-filing.
- **Gotchas:** Cancellation window and IRN immutability rules apply; payload must be checked against the current NIC schema.
- **Tests that exist:** packages/integrations/test/einvoice.test.ts
- **Evidence:** einvoice.test.ts with golden einvoice-inter-state.json; no live GSP verification.
- **Scores:** reuse 2, maturity 3, coupling high, effort M, category third-party-integrations

### esign-providers (E-signature providers (Zoho Sign, DocuSign) with sandbox and callback handling)

ESignProvider interface with Zoho Sign and DocuSign adapters and an offline sandbox; esign.run job sends documents for signature and webhook callbacks record the signed artefact; OAuth refresh helper shared with Zoho Books.

- **Paths:** `packages/integrations/src/esign`, `packages/core/src/portal/esign.ts`, `apps/worker/src/portal-jobs.ts`, `packages/integrations/src/shared/zoho-oauth.ts`
- **Interface:** integrations/esign/types.ts: ESignProvider.createRequest, getStatus, downloadSigned, cancel, parseWebhook; Zoho Sign, DocuSign and sandbox adapters; core/portal/esign.ts; job esign.run.
- **External deps and env var names:** env: ZOHO_SIGN_CLIENT_ID; env: ZOHO_SIGN_CLIENT_SECRET; env: ZOHO_SIGN_REFRESH_TOKEN; env: ZOHO_SIGN_WEBHOOK_SECRET; env: DOCUSIGN_INTEGRATION_KEY; env: DOCUSIGN_USER_ID; env: DOCUSIGN_ACCOUNT_ID; env: DOCUSIGN_BASE_URI; env: DOCUSIGN_OAUTH_HOST; env: DOCUSIGN_PRIVATE_KEY; env: DOCUSIGN_CONNECT_HMAC_KEYS; env: ESIGN_DRIVER; feature flag esign
- **Parameterise:** Document types and signer roles.
- **Gotchas:** Tokens refresh through shared/zoho-oauth.ts; webhook HMAC schemes differ per provider.
- **Tests that exist:** packages/integrations/test/providers.test.ts, packages/integrations/test/webhooks.test.ts
- **Evidence:** Provider tests with fetch mocks; docs/modules/integrations.md; not verified live.
- **Scores:** reuse 3, maturity 3, coupling medium, effort M, category third-party-integrations

### kyc-verification-pan-gstin-penny-drop (Identity and bank verification providers (PAN, GSTIN, penny-drop) with sandbox)

VerificationProvider (Cashfree verification APIs or sandbox) for PAN, GSTIN and bank penny-drop checks, recorded as party_verification evidence rows (append-only) and surfaced as badges; gated by verification_live and bank_verification flags.

- **Paths:** `packages/integrations/src/verification/index.ts`, `packages/core/src/verification`, `apps/web/src/server/routers/verification.ts`, `apps/web/src/components/verification`, `apps/web/src/app/_actions/verification.ts`
- **Interface:** integrations/verification: VerificationProvider, SandboxVerificationProvider, CashfreeVerificationProvider, nameMatchScore, classifyNameMatch; core/verification; tRPC verification router.
- **External deps and env var names:** env: CASHFREE_VERIFICATION_CLIENT_ID; env: CASHFREE_VERIFICATION_CLIENT_SECRET; env: VERIFICATION_DRIVER; feature flags verification_live and bank_verification
- **Parameterise:** Swap in the new market's KYC provider; keep evidence row plus badge pattern.
- **Gotchas:** Verification results are evidence and must be append-only; penny-drop moves real money in live mode.
- **Tests that exist:** packages/integrations/test/providers.test.ts
- **Evidence:** providers.test.ts; docs/modules/hardening.md; not verified live.
- **Scores:** reuse 3, maturity 3, coupling medium, effort S, category third-party-integrations

### accounting-sync-tally-zoho-bridge (Accounting sync: voucher mapping, Tally XML, Zoho Books and the Tally Bridge agent)

Ledger entries map to vouchers; Tally XML builders and a Zoho Books adapter push through sync jobs; one canonical idempotency key <docId>:<version> is used for sync_job, the Tally REMOTEID/GUID, the Zoho reference_number, sync_ack and the Bridge local ack file; the Bridge CLI long-polls with a hashed device token, claims with FOR UPDATE SKIP LOCKED and a 5 minute lease, has a --mock-tally mode, and posts results with a 2 MB cap; sweeps retry and a period-close lock.

- **Paths:** `packages/core/src/sync`, `packages/integrations/src/accounting`, `apps/bridge/src`, `apps/bridge/test/bridge.e2e.test.ts`, `apps/web/src/app/api/v1/bridge/pending/route.ts`, `apps/web/src/app/api/v1/bridge/results/route.ts`, `apps/worker/src/sync-jobs.ts`, `apps/web/src/app/(app)/sync`, `packages/db/src/schema/sync.ts`, `packages/core/test/sync.test.ts`, `packages/core/test/sync-zoho.test.ts`, `packages/core/test/__snapshots__`
- **Interface:** core/sync/service.ts: generateSyncJobs, renderVouchers, tallyXmlFor, retrySyncJobs, markSyncManual, acknowledge, failJob, exportVouchers, confirmImported, periodCloseCheck, lockPeriod, reopenPeriod, registerZohoTotalsProvider; integrations/accounting: buildTallyImportXml, buildTallyLedgerMastersXml, parseTallyResponse, voucherIdempotencyKey, ZohoBooksConnector; routes /api/v1/bridge/pending and /results; bridge CLI (pnpm --filter @manch/bridge start | mock-tally); jobs sync.zohoPush, sync.sweep.
- **External deps and env var names:** env: MANCH_BRIDGE_SERVER; env: MANCH_BRIDGE_TOKEN; env: TALLY_URL (bridge agent); Zoho Books credentials are stored per tenant through connectIntegration (admin/integrations.ts), OAuth helper in integrations/shared/zoho-oauth.ts; feature flags tally_bridge and zoho_sync; Redis rate limits BRIDGE_LIMITS
- **Parameterise:** Voucher mapping and ledger-to-account mapping; keep the single idempotency key rule and the agent protocol if any on-prem system must be reached from SaaS.
- **Gotchas:** Idempotency keys had three formats until unified; mock Tally models REMOTEID alter-not-duplicate but real behaviour is unverified; Cashfree/Zoho live calls are untested.
- **Tests that exist:** packages/core/test/sync.test.ts, sync-invoicing.test.ts, sync-payouts.test.ts, sync-zoho.test.ts, apps/bridge/test/bridge.e2e.test.ts, apps/web/e2e/sync.spec.ts
- **Evidence:** sync.test.ts, sync-zoho.test.ts, sync-invoicing.test.ts, sync-payouts.test.ts, bridge.e2e.test.ts against a mock Tally, golden XML snapshots; docs/modules/sync.md; nothing verified against a real Tally or Zoho.
- **Scores:** reuse 3, maturity 4, coupling high, effort L, category third-party-integrations

### reporting-registers-exports (Reporting registers with filters, scoped access, GST registers and async export)

Typed register definitions (columns, filters, scopes) read through RLS and role scoping (own events or clients), rendered as tables and charts, exported as CSV or XLSX through the reporting.export job; a perf script checks the p95 under 300 ms budget on list endpoints; dedicated reporting indexes in post-SQL.

- **Paths:** `packages/core/src/reporting`, `apps/web/src/server/routers/reporting.ts`, `apps/web/src/server/reporting.ts`, `apps/web/src/lib/reporting.ts`, `apps/web/src/app/(app)/reports`, `apps/worker/src/reporting-jobs.ts`, `packages/db/sql/100_reporting_indexes.sql`, `apps/web/src/components/charts.tsx`, `scripts/perf-endpoints.mjs`, `packages/core/test/reporting.test.ts`, `packages/core/test/reporting-gst.test.ts`, `packages/core/test/reporting-invoicing.test.ts`, `apps/web/e2e/reporting.spec.ts`
- **Interface:** core/reporting: REGISTERS, registerCatalogue, registerRows, countRegisterRows, buildRegisterExport, requestRegisterExport, runQueuedRegisterExport, registerExportStatus, exportDownloadUrl, neutraliseCell, gstPeriodSummary, requestGstExport, getDashboard, attentionFeed, scopeOf; tRPC reporting router; job reporting.export; scripts/perf-endpoints.mjs.
- **External deps and env var names:** recharts ^3.10; exceljs; jobs runtime
- **Parameterise:** Register catalogue; keep the spec shape and the scoped-read pattern.
- **Gotchas:** Scoping by role must be applied in the query, not in the UI; indexes live in 100_reporting_indexes.sql (renumbered from 090 after a merge).
- **Tests that exist:** packages/core/test/reporting.test.ts, reporting-gst.test.ts, reporting-invoicing.test.ts, apps/web/e2e/reporting.spec.ts
- **Evidence:** Three core reporting test files plus e2e reporting.spec.ts; docs/modules/reporting.md; perf script enforces the PRD NFR.
- **Scores:** reuse 3, maturity 4, coupling high, effort L, category analytics-reporting

### app-shell-capability-nav (App shell with capability-filtered navigation, command palette and tenant switcher)

A navigation model whose entries carry the capability needed, so the sidebar, command palette and quick actions are filtered by can(); responsive shell with top bar, tenant switcher, notifications popover, keyboard shortcuts dialog, theme toggle, user menu, loading skeletons and status screens; desktop and 390 px mobile e2e.

- **Paths:** `apps/web/src/lib/nav.ts`, `apps/web/src/components/shell`, `apps/web/src/components/providers.tsx`, `apps/web/src/components/nav-tabs.tsx`, `apps/web/src/components/save-bar.tsx`, `apps/web/src/components/page-skeletons.tsx`, `apps/web/src/components/status-screens.tsx`, `apps/web/src/server/shell.ts`, `apps/web/src/app/_actions/quick-actions.ts`, `apps/web/test/nav.test.ts`, `apps/web/e2e/shell.spec.ts`
- **Interface:** apps/web/src/lib/nav.ts: NAV, SETTINGS_NAV, SETTINGS_ITEM, QUICK_ACTIONS, filterNav, flattenNav, isActivePath, isItemActive, ALL_SHORTCUT_TARGETS; server/shell.ts: loadShellContext; components/shell: app-shell, app-sidebar, command-palette, top-bar, tenant-switcher, notifications-popover, shortcuts-dialog, theme-toggle, user-menu, quick-action-dialogs.
- **External deps and env var names:** cmdk; sonner; next-themes; lucide-react ^1.48; zustand ^5; radix-ui ^1.6.7
- **Parameterise:** NAV entries, quick actions, brand component; the visual layer belongs to the design lens.
- **Gotchas:** The nav and the permission matrix must be tested together so no item is visible without its capability; web-shell.md still describes placeholder data seams that later modules replaced.
- **Tests that exist:** apps/web/test/nav.test.ts, apps/web/e2e/shell.spec.ts
- **Evidence:** nav.test.ts; shell.spec.ts runs desktop and mobile projects; docs/modules/web-shell.md (partly stale, see Risks).
- **Scores:** reuse 4, maturity 4, coupling medium, effort M, category app-shell-desktop-mobile

### ci-github-actions-pipeline (Monorepo CI: typecheck, lint, no-drift, fresh migrate, golden, RLS, tests, build, e2e, supply chain)

Jobs: checks (typecheck, lint, drizzle no-drift, fresh migrate, golden, RLS, turbo run test --concurrency=1), build, e2e (needs checks, one retry), supply-chain (frozen lockfile, pnpm audit at high level with one documented exception, CycloneDX SBOM) and dependency-review; turbo tasks pass an env allow list and disable test caching; pnpm overrides pin vulnerable transitive packages.

- **Paths:** `.github/workflows/ci.yml`, `turbo.json`, `pnpm-workspace.yaml`, `package.json`, `tsconfig.base.json`, `.prettierrc.json`, `apps/web/eslint.config.mjs`
- **Interface:** pnpm test | typecheck | lint | build | e2e | test:golden | test:rls; turbo.json pipeline.
- **External deps and env var names:** GitHub Actions; pnpm 10.33.0; turbo ^2.5.8; Postgres 16 and Redis 7 service containers; CycloneDX
- **Parameterise:** Job names, service images, the list of gate steps (golden, RLS) per project.
- **Gotchas:** Tests run with --concurrency=1 because suites share one database; e2e runs against next dev (the production guard refuses dev auth) and needs memory restarts, so CI allows one retry.
- **Tests that exist:** ci.yml itself
- **Evidence:** Workflow is the live pipeline; docs/DEPLOY.md and SECURITY.md describe the audit exception (GHSA-vfj7-8cjw-p6xm through braces/eslint).
- **Scores:** reuse 5, maturity 4, coupling low, effort S, category devops-deploy

### docker-compose-dockerfiles (Docker images, compose stack and AWS deploy runbook)

Two Dockerfiles on node:22-bookworm-slim using pnpm fetch plus frozen offline install, non-root user and a web healthcheck on /login; the worker image adds Debian chromium and runs tsx; compose brings up postgres:16, redis:7 (no persistence), a one-off migrate service, web, worker and a demo seed profile; DEPLOY.md describes the AWS ap-south-1 topology (ECS Fargate, RDS, ElastiCache, S3, SES, KMS, Secrets Manager, CloudFront and ALB, DR in ap-south-2) and release steps.

- **Paths:** `apps/web/Dockerfile`, `apps/worker/Dockerfile`, `docker-compose.yml`, `.dockerignore`, `.env.docker.example`, `.env.example`, `docs/DEPLOY.md`
- **Interface:** docker compose up; profiles; images @manch/web and @manch/worker; env tables in DEPLOY.md.
- **External deps and env var names:** Docker; AWS (documented, not provisioned by code); env: all runtime variables in .env.example
- **Parameterise:** Image names, regions, resource sizes; add infrastructure as code, none exists in the repo.
- **Gotchas:** hardening.md still says there are no Dockerfiles (stale). No Sentry source-map upload. Compose sets TRUSTED_PROXY_HOPS to 0.
- **Tests that exist:** none (images unbuilt, no container smoke test)
- **Evidence:** DEPLOY.md says the images were never built in the dev container (no Docker daemon); no Terraform or CDK is committed.
- **Scores:** reuse 4, maturity 3, coupling low, effort M, category devops-deploy

### testing-rls-golden-acceptance-harness (Test harness: RLS auto-discovery, golden gates, PRD acceptance, property tests, perf budget)

Vitest suites per package with global setups that migrate an isolated database; RLS suite that auto-discovers every tenant table; golden suites for tax, bank files, Tally XML and e-invoice; fast-check properties for money and ledger; matrix tests for permissions; a separate acceptance config that replays PRD section 7.2 scenarios through real services; an HTTP perf script enforcing p95 budgets.

- **Paths:** `packages/db/test`, `packages/domain/tax/test`, `packages/core/test/acceptance/prd-7-2.test.ts`, `packages/core/test/acceptance/global-setup.ts`, `packages/core/test/helpers.ts`, `packages/core/test/global-setup.ts`, `packages/core/test/setup-env.ts`, `packages/core/vitest.config.ts`, `packages/core/vitest.acceptance.config.ts`, `scripts/perf-endpoints.mjs`
- **Interface:** pnpm test, test:golden, test:rls, test:acceptance; helpers.ts fixtures; vitest configs.
- **External deps and env var names:** vitest ^5.0.1; fast-check ^4.10.2; DATABASE_URL_TEST; DATABASE_OWNER_URL_TEST; REDIS_URL
- **Parameterise:** Replace fixtures and golden content; keep auto-discovery of tables and the acceptance-from-PRD pattern.
- **Gotchas:** Suites share one database so CI runs with concurrency 1; worker tests need an isolated queue prefix.
- **Tests that exist:** the suites themselves
- **Evidence:** 1,576 to 1,628 vitest tests across packages (docs); CI gates.
- **Scores:** reuse 5, maturity 5, coupling medium, effort M, category testing-qa

### playwright-multi-role-e2e (Playwright multi-role e2e with saved sessions, axe, CSP sweep and screenshots)

About 20 Playwright projects with setup projects that sign each persona in once and save storage state, per-module specs, an acceptance project replaying the money chain across roles, a per-role B.1 permission smoke, cross-tenant 404 checks, axe-core WCAG checks, a CSP sweep and screenshot capture scripts; runs against next dev with MANCH_DEV_AUTH=1 reading codes from /dev/outbox; uses a preinstalled Chromium.

- **Paths:** `apps/web/playwright.config.ts`, `apps/web/e2e/global-setup.ts`, `apps/web/e2e/auth.setup.ts`, `apps/web/e2e/support`, `apps/web/e2e/routes.ts`, `apps/web/e2e/acceptance`, `apps/web/e2e/hardening.spec.ts`, `apps/web/e2e/screenshots.ts`, `apps/web/e2e/clip.ts`
- **Interface:** pnpm e2e; projects setup, auth, desktop, mobile, acceptance-setup and acceptance, per-module projects.
- **External deps and env var names:** @playwright/test 1.56.1; @axe-core/playwright ^4.13; env: PLAYWRIGHT_CHROMIUM_PATH; env: PLAYWRIGHT_BASE_URL; env: E2E_*; env: MANCH_DEV_AUTH
- **Parameterise:** Persona cast (cast.ts), routes list, project dependency graph.
- **Gotchas:** Serial single worker; next dev memory restarts need one CI retry; the acceptance setup depends on auth because the auth journey re-enrols a TOTP from scratch.
- **Tests that exist:** apps/web/e2e/*
- **Evidence:** 189 to 210 e2e tests across 18 to 22 projects (docs).
- **Scores:** reuse 4, maturity 4, coupling medium, effort M, category testing-qa

### demo-seed-scenario-engine (Seed and demo scenario that drives the real services)

pnpm db:seed creates platform data and a demo tenant; pnpm db:seed:demo runs a scenario (cast, chain, sample event, Tally) through the real services so data is consistent with ledger and audit; dates are relative to the seed day; per-module seed scripts exist.

- **Paths:** `packages/core/src/seed`, `packages/core/src/demo`, `packages/core/src/portal/demo.ts`, `packages/core/src/sync/demo.ts`, `packages/core/src/payouts/demo.ts`, `docs/DEMO.md`, `docs/tasks/demo.md`
- **Interface:** seed:estimating, seed:bills, seed:portal, seed:procurement, seed:events, seed:sync, seed:payouts, db:seed, db:seed:demo.
- **External deps and env var names:** jobs runtime; env: DATABASE_OWNER_URL
- **Parameterise:** Cast and scenario content; keep the rule that seeds call services, never raw inserts.
- **Gotchas:** Seed accounts use *.test addresses and a dev TOTP; these must never exist in production.
- **Tests that exist:** Exercised by e2e global setup and acceptance projects.
- **Evidence:** docs/DEMO.md; e2e depends on the seeded cast.
- **Scores:** reuse 4, maturity 4, coupling high, effort M, category testing-qa

### agent-task-brief-template (Parallel-agent task brief template)

Fourteen briefs share one template: role statement, owned paths, contract references, FR ids that tests must cite, e2e and visual QA expectations, a module doc deliverable with an FR coverage table, definition of done and honest known_gaps; used to run multiple AI agents in parallel without file collisions.

- **Paths:** `docs/tasks/hardening.md`, `docs/tasks/sync.md`, `docs/tasks/demo.md`, `docs/tasks`
- **Interface:** Markdown template; sections as listed.
- **External deps and env var names:** none
- **Parameterise:** Replace FR ids and owned paths; keep the sections.
- **Gotchas:** Parallel branches collided on migration and SQL numbering; assign number ranges in the brief.
- **Tests that exist:** n/a
- **Evidence:** All 14 modules in this repo were built from briefs and merged; docs/modules/*.md are the deliverables.
- **Scores:** reuse 5, maturity 5, coupling low, effort S, category dev-process-agents

### module-doc-fr-coverage-template (Per-module note with FR coverage table, decisions and known gaps)

Each module has docs/modules/<name>.md with purpose, public surface, Decisions, FR coverage table, Known gaps and Foundation fixes; TRACEABILITY.md rolls FR to code to test for 103 FRs.

- **Paths:** `docs/modules`, `docs/TRACEABILITY.md`
- **Interface:** Markdown structure.
- **External deps and env var names:** none
- **Parameterise:** Replace FR ids with the new product's requirement ids.
- **Gotchas:** Notes can go stale (hardening.md and web-shell.md contradict later modules); regenerate or review at release.
- **Tests that exist:** n/a
- **Evidence:** 26 module notes; 98 of 103 FRs implemented, 1 partial P0, 4 P2 not in scope (docs).
- **Scores:** reuse 5, maturity 4, coupling low, effort S, category dev-process-agents

### architecture-contract-doc (Architecture contract document for agent-built monorepos)

One build contract: pinned stack, money rules, tenancy rules, module boundaries (only @manch/core writes tables), job and webhook conventions, security rules and a git workflow section for parallel agents.

- **Paths:** `docs/ARCHITECTURE.md`
- **Interface:** Markdown; sections 1 to 13.
- **External deps and env var names:** none
- **Parameterise:** Swap the stack pins and module names; keep the rule set.
- **Gotchas:** Contract and code must be kept in sync; stale statements mislead later agents.
- **Tests that exist:** n/a
- **Evidence:** Followed by every module; most hardening fixes were contract violations found by review.
- **Scores:** reuse 5, maturity 5, coupling low, effort S, category dev-process-agents

### prd-acceptance-traceability (PRD with acceptance scenarios, appendices and FR traceability matrix)

814-line PRD with numbered FRs, section 7.2 acceptance scenarios that are executed as tests, NFR targets (p95 under 300 ms), appendices for tax seeds, roles, validations and lifecycles, an AI supplement spec and a traceability matrix.

- **Paths:** `docs/PRD.md`, `docs/TRACEABILITY.md`, `packages/core/test/acceptance/prd-7-2.test.ts`
- **Interface:** Markdown; test file mirrors section 7.2.
- **External deps and env var names:** none
- **Parameterise:** Replace content; keep FR numbering, acceptance-as-test and appendix-driven matrices.
- **Gotchas:** Legal timelines are tagged VERIFY with counsel.
- **Tests that exist:** packages/core/test/acceptance/prd-7-2.test.ts, apps/web/e2e/acceptance
- **Evidence:** prd-7-2.test.ts and the Playwright acceptance project execute the scenarios.
- **Scores:** reuse 4, maturity 4, coupling low, effort S, category dev-process-agents

### crm-pipeline-clients-contacts (CRM: opportunities pipeline, clients and encrypted contacts)

Opportunity pipeline with append-only stage history, client and contact masters with encrypted PII and blind-index lookup, kanban and list views, conversion to events.

- **Paths:** `packages/core/src/crm`, `packages/db/src/schema/crm.ts`, `apps/web/src/server/routers/crm.ts`, `apps/web/src/server/views/crm.ts`, `apps/web/src/app/(app)/pipeline`, `apps/web/src/app/(app)/clients`, `apps/web/src/components/crm`, `packages/core/test/crm.test.ts`, `apps/web/e2e/crm.spec.ts`
- **Interface:** crm services, tRPC crm router, pipeline and clients pages.
- **External deps and env var names:** @dnd-kit; crypto module
- **Parameterise:** Stage vocabulary and entity fields.
- **Gotchas:** Stage history is append-only; contact PII goes through withContactPii only.
- **Tests that exist:** packages/core/test/crm.test.ts, apps/web/e2e/crm.spec.ts
- **Evidence:** crm.test.ts, crm.spec.ts; docs/modules/crm.md.
- **Scores:** reuse 3, maturity 4, coupling high, effort L, category domain-vertical

### estimating-quotation-versions (Estimates and quotations with versioning and optimistic concurrency)

Line-item estimate grid with GST computed through the tax engine, version snapshots on send, lock_version optimistic concurrency, quotation PDF and client portal send.

- **Paths:** `packages/core/src/estimating`, `packages/db/src/schema/estimating.ts`, `apps/web/src/server/routers/estimating.ts`, `apps/web/src/app/(app)/estimates`, `apps/web/test/estimate-grid.test.ts`, `packages/core/test/estimating.test.ts`, `apps/web/e2e/estimating.spec.ts`
- **Interface:** estimating services, estimates pages and grid.
- **External deps and env var names:** tax engine; pdf renderer; portal
- **Parameterise:** Line item model and taxes.
- **Gotchas:** Concurrent edits must fail with CONFLICT on stale lock_version, not overwrite.
- **Tests that exist:** packages/core/test/estimating.test.ts, apps/web/test/estimate-grid.test.ts
- **Evidence:** estimating.test.ts, estimate-grid.test.ts, estimating.spec.ts; docs/modules/estimating.md.
- **Scores:** reuse 3, maturity 4, coupling high, effort L, category domain-vertical

### client-portal-approval-flow (Client portal: approve, reject or request changes on a quotation via magic link)

Token-scoped pages for approvers with mobile-first layout, recorded approvals (append-only), change orders, e-sign hand-off and WhatsApp button replies, staff views of portal status.

- **Paths:** `packages/core/src/portal`, `apps/web/src/app/portal`, `apps/web/src/server/routers/portal.ts`, `apps/web/src/app/_actions/portal.ts`, `apps/web/src/components/portal`, `packages/core/src/change-orders`, `packages/core/src/approvals`
- **Interface:** portal services, /portal/[token] pages, approval records.
- **External deps and env var names:** magic-link module; notify module; esign
- **Parameterise:** Document types and decision vocabulary.
- **Gotchas:** Decisions are single-use; viewing is not.
- **Tests that exist:** packages/core/test/portal.test.ts, apps/web/e2e/portal.spec.ts
- **Evidence:** portal.test.ts, portal.spec.ts; docs/modules/portal.md; approval table's decided_at is actually created_at (fixed approval stamp bug).
- **Scores:** reuse 3, maturity 4, coupling high, effort L, category domain-vertical

### vendor-master-kyc-bank-change (Vendor master with KYC, bank-detail change maker-checker and cooling period)

Vendor onboarding and encrypted bank details, verification evidence, bank change requiring a distinct approver and a cooling period before payouts, import and dedupe by PAN hash.

- **Paths:** `packages/core/src/vendors`, `packages/db/src/schema/vendors.ts`, `apps/web/src/server/routers/vendors.ts`, `apps/web/src/server/vendors.ts`, `apps/web/src/app/(app)/vendors`, `packages/core/test/vendors.test.ts`, `apps/web/e2e/vendors.spec.ts`
- **Interface:** vendors services, tRPC vendors router.
- **External deps and env var names:** crypto module; verification providers; rbac distinctUser
- **Parameterise:** Vendor fields and cooling-period policy.
- **Gotchas:** Bank details are masked for roles with no_bank_fields grants.
- **Tests that exist:** packages/core/test/vendors.test.ts, apps/web/e2e/vendors.spec.ts
- **Evidence:** vendors.test.ts, vendors.spec.ts; docs/modules/vendors.md.
- **Scores:** reuse 3, maturity 4, coupling high, effort M, category domain-vertical

### procurement-rfq-po (Procurement: RFQ, vendor quotes and purchase orders)

RFQs sent to vendors by magic link, quote comparison, PO issue and amendment with ledger commitment postings and PDF.

- **Paths:** `packages/core/src/procurement`, `packages/db/src/schema/procurement.ts`, `apps/web/src/server/routers/procurement.ts`, `apps/web/src/server/procurement.ts`, `apps/web/src/app/(app)/procurement`, `packages/core/test/procurement.test.ts`, `apps/web/e2e/procurement.spec.ts`
- **Interface:** procurement services and router.
- **External deps and env var names:** magic-link; ledger; pdf
- **Parameterise:** Item model.
- **Gotchas:** PO amendments that change nothing post no entry (skipped).
- **Tests that exist:** packages/core/test/procurement.test.ts, apps/web/e2e/procurement.spec.ts
- **Evidence:** procurement.test.ts, procurement.spec.ts; docs/modules/procurement.md.
- **Scores:** reuse 2, maturity 4, coupling high, effort L, category domain-vertical

### bills-capture-tds-validation (Vendor bills: capture, validations, approval and TDS ledger)

Bill capture (including quick phone capture), rule-driven validations, approval, TDS and GST posting and a TDS deposit register with reminders.

- **Paths:** `packages/core/src/billing`, `packages/core/src/tds`, `packages/core/src/payables`, `packages/core/src/advances`, `apps/web/src/server/routers/bills.ts`, `apps/web/src/server/bills.ts`, `apps/web/src/app/(app)/bills`, `apps/web/src/components/bill-paper.tsx`, `packages/core/test/billing.test.ts`, `apps/web/e2e/bills.spec.ts`
- **Interface:** billing services, bills router, tds.depositReminder job.
- **External deps and env var names:** tax engine; ledger; storage
- **Parameterise:** Validation rule set.
- **Gotchas:** Bill viewer framing needs the frame-ancestors relaxation.
- **Tests that exist:** packages/core/test/billing.test.ts, apps/web/e2e/bills.spec.ts
- **Evidence:** billing.test.ts, bills.spec.ts; docs/modules/bills.md.
- **Scores:** reuse 2, maturity 4, coupling high, effort L, category domain-vertical

### invoicing-receipts-collections (Invoicing: tax invoices, proforma, credit notes, receipts and reminders)

Issue invoices numbered through the series module, IRN through the e-invoice job, PDF, receipts, payment links and overdue reminders, with ledger postings.

- **Paths:** `packages/core/src/invoicing`, `packages/core/src/collections`, `apps/web/src/server/routers/invoicing.ts`, `apps/web/src/server/views/invoicing.ts`, `apps/web/src/app/(app)/invoices`, `apps/web/src/app/(app)/receipts`, `packages/core/test/invoicing.test.ts`, `apps/web/e2e/invoicing.spec.ts`
- **Interface:** invoicing services, invoices router.
- **External deps and env var names:** numbering; einvoice; pdf; payment links; ledger
- **Parameterise:** Document types and tax treatment.
- **Gotchas:** Number allocation must roll back with the document.
- **Tests that exist:** packages/core/test/invoicing.test.ts, apps/web/e2e/invoicing.spec.ts
- **Evidence:** invoicing.test.ts, invoicing.spec.ts; docs/modules/invoicing.md.
- **Scores:** reuse 3, maturity 4, coupling high, effort L, category domain-vertical

### event-pnl-close-reconciliation (Event budget, P&L, sign-off, close and reconciliation)

Per-event budget versus actual from the ledger projection, P&L sign-off (append-only), close with period lock, milestone overdue job, bank reconciliation and audit pack job.

- **Paths:** `packages/core/src/events`, `packages/core/src/pnl`, `packages/core/src/close`, `packages/core/src/milestones`, `packages/core/src/reconciliation`, `apps/web/src/app/(app)/events`, `apps/web/src/app/(app)/reconciliation`, `packages/core/test/events-close.test.ts`, `packages/core/test/events-modules.test.ts`, `apps/web/e2e/events.spec.ts`
- **Interface:** events and close services, events.auditPack and events.milestonesOverdue jobs.
- **External deps and env var names:** ledger; jobs runtime
- **Parameterise:** Event concept becomes the project or job entity of the new app.
- **Gotchas:** Closed events accept only dated adjustments with a reason.
- **Tests that exist:** packages/core/test/events-close.test.ts, events-modules.test.ts, apps/web/e2e/events.spec.ts
- **Evidence:** events-close.test.ts, events-modules.test.ts, events.spec.ts; docs/modules/events.md.
- **Scores:** reuse 2, maturity 4, coupling high, effort L, category domain-vertical

## Not reusable
These parts are domain-specific to event-agency finance in India. Foundry should keep them only as worked examples or vertical packs.

| Part | Why it is not generic |
|---|---|
| Chart of accounts, EVENT_BALANCE_FIELDS, posting builders (`packages/domain/ledger`, `packages/core/src/ledger`) | Accounts and balances encode event agency concepts (commitments, vendor advances, retention, TDS and GST accounts); the posting mechanics are reusable, the content is not |
| GST and TDS rule sets, GSTIN and PAN validators, place of supply, cost-code chart (`packages/domain/tax`) | India-specific statutory content; only the engine pattern generalises |
| E-invoice NIC payload, ClearTax adapter, bank file layouts, Tally XML, Zoho Books mapping | Country or vendor specific integrations |
| Estimating, procurement RFQ/PO, vendor bills with B.2 validations, invoicing, collections, event P&L, close, reconciliation, milestones, change orders | Business workflows of an agency; reuse only as a vertical |
| CRM pipeline stages and client/contact fields | Agency vocabulary |
| Staff roles and the B.1 matrix content (owner, admin, finance, producer, client_servicing, viewer) | The mechanism is generic, the rows are not |
| PRD, FR ids, acceptance scenarios, Aurora demo cast, `*.test` demo accounts | Product content |
| `docs/DESIGN.md` and `packages/ui` | Visual layer, owned by the experience lens |
| DPDP retention values and breach timelines | Legal content to be replaced per jurisdiction and verified with counsel |
| MANCH_ env prefix, `manch_session`, `manch_owner`, `manch_app`, `@manch/*` | Brand coupling; parameterise |

## Risks and secrets hygiene
**Committed secrets scan.** A regex scan of tracked files (excluding `pnpm-lock.yaml`) for private keys, AWS keys, live Stripe, Razorpay, Slack, GitHub and Google token shapes and JWTs found nothing. No `.pem`, `.key` or `.env` file is tracked (`.env` is gitignored). The findings below are dev-only defaults and denylist literals; values are not recorded here.

| Path | Kind |
|---|---|
| `.env.example` | Committed dev-only keys for MANCH_MASTER_KEY, MANCH_SESSION_SECRET, MANCH_RULESET_SIGNING_KEY and SANDBOX_WEBHOOK_SECRET, labelled DEV VALUES ONLY |
| `.env.docker.example` | Key variables for the compose stack (MANCH_MASTER_KEY, MANCH_SESSION_SECRET, MANCH_RULESET_SIGNING_KEY, SANDBOX_WEBHOOK_SECRET) with committed dev or placeholder values |
| `packages/core/src/infra/production-safety.ts` | Dev key literals duplicated in the COMMITTED_DEV_SECRETS denylist |
| `packages/integrations/src/payouts/sandbox.ts` (also paymentlinks and esign sandboxes, registry.ts, apps/web/src/server/webhooks.ts) | Public default sandbox webhook secret (DEFAULT_SANDBOX_WEBHOOK_SECRET) |
| `scripts/db-bootstrap.sh`, `docker-compose.yml` | Default dev database role passwords and connection strings with embedded dev passwords |
| `packages/integrations/src/accounting/zoho-sandbox.ts` | Mock Zoho access token string used by the offline sandbox |

**Risks and gaps.**
- Dev auth bypass: TOTP `000000` and code-in-outbox when `MANCH_DEV_AUTH=1`; gated by NODE_ENV and the production boot guard, but any misconfigured staging would be open.
- Seed accounts (`*@aurora.test`, `ops@manch.test`) and fictional PAN/GSTIN samples must never reach production; `packages/core/src/seed/run.ts` and `demo/run.ts` contain no NODE_ENV guard (grep found none).
- Nothing verified against live providers; bank layouts, ClearTax, RazorpayX, Cashfree, Tally REMOTEID semantics, Zoho are all best effort. Cashfree live uses production endpoints.
- Sandbox idempotency maps are per process.
- Redis `keys()` enumeration in provider metrics; fine at this scale only.
- Plaintext recipient addresses on notification, outbox and magic-link rows; privacy termination purge is manual; export zip is held in memory; invite expiry not enforced at sign-in.
- Legal timelines (breach 72 hours, retention) and tax seeds are tagged VERIFY with counsel or a CA.
- Docker images never built; no IaC; no Sentry source-map upload; DR not rehearsed.
- Stale docs: `docs/modules/hardening.md` (says no Dockerfiles) and `docs/modules/web-shell.md` (placeholder data seams) contradict later docs.
- Brand and jurisdiction coupling listed under Not reusable.
- One accepted audit exception: GHSA-vfj7-8cjw-p6xm (braces via eslint), documented in `docs/SECURITY.md`.

## Coverage
**Method.** Glob, Grep, Read and listing commands only (`git ls-files`, `wc -l`); the repo was not modified. Doc-first: docs were read before code; code reading targeted infrastructure and cross-cutting modules.

**Read in full or large part:** `README.md`, `docs/ARCHITECTURE.md`, `docs/DEPLOY.md`, `docs/SECURITY.md`, `docs/RETENTION.md`; module notes `auth`, `core`, `db`, `trpc`, `worker`, `notify`, `hardening`, `integrations`, `pdf`, `web-shell`, `admin`, `sync`, `portal` (full); `ledger`, `money`, `tax`, `ui` (first 60 to 120 lines); `vendors`, `procurement`, `invoicing`, `events`, `reporting`, `crm`, `estimating`, `bills`, `payouts` (heads, Decisions, Known gaps, Foundation fixes); `docs/tasks/hardening.md` and `sync.md` (full), `demo.md` (head); `docs/TRACEABILITY.md` and `docs/DEMO.md` (heads); `docs/PRD.md` (lines 1 to 75, NFR section 7.3, AI supplement 9A, headings).

**Code and config read:** root `package.json`, `turbo.json`, `pnpm-workspace.yaml`, `tsconfig.base.json`, `.prettierrc.json`, `.gitignore`, `.dockerignore`, `.env.example` and `.env.docker.example` (names only), `.github/workflows/ci.yml`, `docker-compose.yml`, both Dockerfiles, `scripts/db-bootstrap.sh`, head of `scripts/perf-endpoints.mjs`, `apps/web/playwright.config.ts`, all package manifests; `packages/db/src/migrate.ts`, `sql/010_grants.sql`, `sql/020_rls.sql`, head of `sql/040_append_only.sql`; core `db/context.ts`, `infra/{rate-limit,client-ip,production-safety}.ts`, `jobs/{queue,definitions}.ts`, `webhooks/index.ts`, `observability/index.ts`, `crypto/{aead,tokens,key-provider}.ts`, `identity/{permissions,otp,sessions}.ts` (heads), `request-context.ts`, `audit.ts`, `numbering.ts`, `ledger/posting.ts` (first 140 lines), `notify/service.ts` (first 130 lines), `privacy/zip.ts` (head), `platform.ts` (head); worker `registry.ts`, `runtime.ts`; web `middleware.ts`, `lib/security-headers.ts`, `next.config.ts`, `server/{trpc,webhooks,action}.ts`, `lib/csv.ts` (exports); `packages/integrations/src/registry.ts` (head). Export names of most other core, integrations, pdf, money, ledger, tax modules were verified by grep.

**Directories counted from `git ls-files | cut -d/ -f1-3 | sort | uniq -c`** and where each is covered:

| Directory (files) | Coverage |
|---|---|
| apps/web/src (420) | Modules rls/trpc/auth/headers/shell/reporting/admin/domain; 293 page and component files under `src/app` were counted and sampled by listing only, not read |
| packages/core/src (194) | All sub-areas appear in modules (identity, crypto, infra, jobs, notify, privacy, imports, admin, ops, ledger, sync, payouts, portal, reporting, crm, estimating, procurement, vendors, billing, invoicing, collections, events and close, seed, demo) |
| packages/ui/src (82) | SKIPPED for the platform lens: visual components, tokens and hooks belong to the experience lens; only `csvEscape` in `data-table.tsx` and `packages/ui/test/csv.test.ts` were used |
| packages/integrations/src (53) | provider-registry, messaging, storage, payouts, bankfiles, paymentlinks, einvoice, esign, verification, accounting, webhooks |
| packages/domain/tax (42) | tax-rule-engine-signed-rulesets (internals only skimmed through exports) |
| packages/core/test (38), packages/integrations/test (25), packages/db/test (4), apps/web/test (7), apps/worker/test (4), packages/pdf/test (2), packages/ui/test (3) | Listed, cited as evidence; test bodies not read except via docs |
| apps/web/e2e (37) | Playwright config read; specs listed, bodies not read |
| packages/db/src (31) and migrations (31) and sql (10) | Migration runner, grants, RLS, append-only; migration SQL and schema files listed, not read line by line |
| packages/pdf/src (16) | pdf-renderer module via docs and exports |
| packages/domain/money (14), packages/domain/ledger (11) | Modules via docs and exports |
| apps/worker/src (13), apps/bridge/src (7) | Worker runtime read; bridge listed and covered via docs/modules/sync.md |
| docs (about 60 files) | Read as listed above; `docs/DESIGN.md` (39 KB) NOT read, it belongs to the experience lens |
| scripts (2), .github (1), root config | Read |
| pnpm-lock.yaml, images, build output | Skipped by rule |

**Not read in code:** `notify/service.ts` beyond line 130, `imports/service.ts`, `ops/service.ts`, `privacy/{export,requests}.ts`, `admin/*` beyond exports, `storage/service.ts`, `documents/service.ts`, `sync/*`, `payouts/*`, `portal/*`, estimating, procurement, vendors, billing, invoicing, collections, events, close, reporting internals; `packages/domain/tax/src` internals; `packages/pdf/src/documents`; PRD sections 7.1, 7.2 body, 9, 10 to 14 and appendices. Scores for the vertical modules therefore rely on their module notes and tests, not on code reading.

**Verification of claims.** Counts of tests and FRs come from repo docs. No tests, builds or servers were run.
