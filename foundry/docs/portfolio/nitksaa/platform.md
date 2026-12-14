# nitksaa - platform survey (Foundry portfolio)

Surveyed read-only from `/home/user/nitksaa` (git-tracked tree, 649 files). Lens: PLATFORM (everything that is not visual design). Module data in the inventory is generated from the same source as `platform.json`.

## Overview

NITKAA Internal Operations Tool (package `nitkaa-ops` 1.0.0, private). Internal tool for the NITK Surathkal Alumni Association, built against a written PRD (FR-1 to FR-50, section 7.5 non-functional requirements, section 9.4 AI gates, section 11 kill switches and phases, section 12 one-way doors). The PRD itself is not in the repo; the code cites it everywhere.

Two modules sit behind one login:

- **Content Desk**: a login-free public form for alumni news, a review queue, a decision, and a notification back to the submitter.
- **Alumni Roster**: a deduplicated roster keyed on roll number, CSV import into a batch workspace, paid enrichment, a coverage grid, and email outreach with bounce and complaint handling.

It sits beside the Vaave portal (nitkalumni.in); data flows one way, Vaave to here, never written back. Scale target: 50,000 roster records, 20 to 50 internal users. Single-tenant (the only row-level scope is "chapter" for the chapter_lead role).

Size: about 84,800 lines under `src/`, about 40,100 lines under `tests/`, 136 test and spec files (121 Vitest, the rest Playwright), about 1,881 `it(`/`test(` occurrences, docs claim 1,985 passing and 11 skipped. Two post-build audits (`docs/AUDIT.md` D0-D29, `docs/AUDIT-2.md` D1-D24) record what went wrong and what was fixed; they are the most valuable asset for Foundry because each finding names a mechanism that a template should prevent.

Maturity caveat: there is tests-and-audit evidence everywhere but no evidence of production traffic in the repo, and the Docker image build was never verified in the original sandbox. Module maturity is therefore capped at 4.

## Stack

| Layer | Choice (version from package.json) |
|---|---|
| Framework | Next.js 15.5.23 App Router, React 19.0.0, server actions, RSC |
| Language | TypeScript ^5.7.2 strict; alias `@/*` -> `src/*`; single package, not a monorepo; Node >=20.12 (CI and Docker use 22) |
| Styling (platform-relevant only) | Tailwind ^4 CSS-first tokens (`@tailwindcss/postcss`), Radix UI primitives, CVA, clsx, tailwind-merge, lucide-react ^0.469, sonner ^1.7, recharts ^2.15 |
| Database | PostgreSQL 16, postgres.js ^3.4.5, Drizzle ORM ^0.38.3, drizzle-kit ^0.30.1; extensions pg_trgm, unaccent, pgcrypto, fuzzystrmatch (pgvector deliberately not installed) |
| Jobs | pg-boss ^10.1.5 on the same Postgres, external HTTP-tick cron |
| Validation | zod ^3.24.1 |
| Auth | Own implementation: magic link plus DB sessions (jose ^5.9.6 is installed but unused for sessions) |
| Email | AWS SESv2 (`@aws-sdk/client-sesv2` ^3.699) with a local .eml driver |
| Storage | S3-compatible (`@aws-sdk/client-s3`, presigner) with a local driver; sharp ^0.33.5 |
| AI | AWS Bedrock Converse (default model id `apac.anthropic.claude-sonnet-4-5-20250929-v1:0`), Sarvam AI over fetch, Langfuse over fetch, local driver |
| Vendors | Enrichment Apollo, PDL, Lusha; verification NeverBounce, ZeroBounce, Twilio Lookup |
| CSV | papaparse ^5.4.1 plus hand-written encoding and delimiter detection |
| Observability | @sentry/nextjs ^8.45.0 (optional) |
| Test | Vitest ^2.1.8, Playwright ^1.49.1, @axe-core/playwright ^4.10.1, Testing Library 16, jsdom 25 |
| Lint/format | ESLint 9 + eslint-config-next 15.5.23, Prettier 3.9 + tailwind plugin |
| Runtime TS | tsx ^4.19.2 is a production dependency (worker, cron scheduler, migrate, seed run TypeScript directly) |
| Deploy | Docker (node:22-bookworm-slim), docker-compose, Railway (three config files), GitHub Actions |

## Architecture

Layout (all verified):

- `src/app/(public)`: login-free surfaces: `submit`, `status`, `s/[token]`, `unsubscribe`; `src/app/b/[token]` is the batch-representative link.
- `src/app/(auth)`: `login`, `login/sent`, `login/link-expired`, `verify` route handler.
- `src/app/(app)`: internal screens (assets, batches, campaigns, coverage, dashboard, enrichment, forbidden, imports, merge-review, queue, roster, settings, users), deny-by-default via `requirePermission` / `requirePageAccess`.
- `src/app/api`: only `cron`, `webhooks/ses`, `files/[...key]`, `assets/upload`, `assets/download`.
- `src/lib/<area>`: pure logic plus adapters, no React. Areas: ai, assets, auth, coverage, cron, csv, email, enrichment, export, identity, imports, jobs, net, notifications, outreach, roster, storage, submissions, verification, plus `env.ts`, `settings.ts`, `settings-constants.ts`, `tokens.ts`, `utils.ts`, `reference-data.ts`.
- `src/server/actions`: `'use server'` entry points (assets, auth, enrichment, imports, outreach, public, settings, submissions, users, types).
- `src/db`: `schema/` (enums, org, content, roster, outreach), `migrations/` 0000-0003, `migrate.ts`, `seed.ts`, `reset.ts`.
- `src/components/<area>` and `src/components/ui`: feature components and the design-system primitives (no feature logic in `ui`).
- `src/middleware.ts`, `instrumentation.ts`, `scripts/` (scheduler.ts, check-tracked-tree.mjs, seed-perf.ts), `evals/`, `tests/{unit,e2e,a11y}`, `docs/`.

Process model: one Docker image, four runtime roles started by command: `web` (`npm run start`), `worker` (`npm run worker`), `cron` (`npm run cron`), and a one-shot `migrate`. They share one Postgres. The web process can run any job inline if the worker is down, so the app degrades instead of failing.

Key structural rules that make the codebase portable:

1. Domain logic is pure and lives in `src/lib`; server actions are thin (permission, parse, call, return `ActionResult`).
2. Anything with a client-side twin keeps its constants in a dependency-free sibling (`shared.ts`, `settings-constants.ts`) so `'use client'` code never imports a server-only barrel.
3. Every outside service is an adapter with a local twin; absent credentials mean "not configured", reported on the Settings page.
4. Scope is applied inside SQL `where` clauses, never by filtering in JavaScript.
5. State changes that notify someone write the notification row in the same transaction (outbox).

## Data model

All tables in `src/db/schema/*.ts`; enums in `enums.ts` (10+ pgEnums).

- **org.ts**: `branch`, `chapter`, `app_user` (role enum, chapter_id, active), `auth_token` (magic-link tokens, hash only), `session` (token hash, expires_at, revoked_at), `app_setting` (key, JSON text value, updated_by), `audit_log`.
- **content.ts**: `rejection_reason`, `submission` (state enum, reference code, consent_given, ai_extraction jsonb, ai_draft_copy, awaiting_chapter_approval, second_reviewer_id, duplicate_group_id, headline_normalised, intake_channel, overdue_flagged_at), `submission_event` (immutable), `asset` (storage_key, variants jsonb, search_text), `access_token` (purpose enum, token_hash, subject_id, payload jsonb, expires_at, consumed_at, max_uses, use_count, revoked_at), `notification` (kind, to_email, status, attempts, provider_message_id, error, rendered subject/body, queued_at, sent_at).
- **roster.ts**: `alumnus` (roll_number unique-nullable, name_normalised, name_tokens jsonb, merged_into_id self-FK, contactability enum, deceased), `alumnus_field_source` (per-field provenance), `contact_point` (kind, status unverified/valid/invalid/bounced/suppressed, bounce_count, last_bounced_at, cost_credits), `touchpoint` (kind enum has no `delivered` on purpose), `suppression` (kind + value_normalised unique), `import_run`, `import_row`, `merge_candidate` (CHECK low_id < high_id), `merge_log` (snapshots for unmerge), `enrichment_call` (every attempt including misses), `batch_population`, `batch_assignment`.
- **outreach.ts**: `campaign`, `campaign_recipient`, `email_event` (`dedupe_key` unique, so webhook redelivery is idempotent), `send_log` (day-keyed counter).

Migration conventions: 0000 generated by drizzle-kit (529 lines); 0001 handwritten: extensions, trigram GIN indexes on `alumnus.name_normalised`, `alumnus.full_name`, `submission.headline_normalised`, `asset.search_text`, self-FK and CHECK on `merged_into_id`, four submission CHECKs (rejection needs reason, published needs URL, consent required, contact required), partial indexes `alumnus_live_block_idx`, `alumnus_live_contactability_idx` (WHERE merged_into_id IS NULL), `contact_point_sendable_idx` (WHERE kind = 'email' AND status = 'valid'), `submission_open_idx`; 0002 `touchpoint` dedupe with NULLS NOT DISTINCT (a NULL `source_ref` otherwise defeats the unique index); 0003 immutable audit trail trigger.

Tenancy: none. Single organisation. The one scoping axis is `chapter_id` on `app_user` and `submission`. Foundry should not treat this repo as evidence of multi-tenant isolation.

## Auth and access model

- **Login**: passwordless magic link only (no password column exists). Token 256-bit random (`randomBytes(32)` base64url), SHA-256 at rest in `auth_token`, 15 minute TTL, single-use consumed with an atomic `UPDATE ... WHERE consumed_at IS NULL AND expires_at > now RETURNING`. Rate limits counted in the database: 5 per email per 15 minutes, 20 per IP per hour. Same response for unknown and inactive accounts (no enumeration). Tokens older than 24 h pruned on request. `audit_log` row `signed_in`.
- **Session**: DB row in `session` (SHA-256 of random cookie value), 30 days, cookie `nitkaa_session` httpOnly, sameSite lax, secure in production. `getCurrentUser()` requires not revoked, not expired, user active.
- **Edge middleware** only checks that the cookie exists and sets `x-nitkaa-pathname`; it never reads the DB. Public whitelist: `/submit`, `/status`, `/s`, `/b`, `/unsubscribe`, `/login`, `/verify`, `/api/` plus a few exact paths. Any new route is protected the moment it exists.
- **RBAC** (`src/lib/auth/rbac.ts`): roles admin, content_operator, data_operator, chapter_lead, viewer; 22 permissions (dashboard.view, submission.view/review/publish/archive/assign, asset.view/upload, roster.view/edit/import/merge/assign_rep, coverage.view, touchpoint.log, enrichment.run/configure, outreach.view/send, export.csv, settings.manage, user.manage). `ROLE_PERMISSIONS` is the single source of truth. `chapterScope(user)` throws for a chapter_lead without a chapter (fail closed).
- **Guards**: `requireUser`, `requirePermission(p)`, `requireScopedUser(p)` for actions (throw `AuthError`); `requirePageAccess`, `requireScopedPage` for pages (redirect to `/login?returnTo=` or `/forbidden?need=&from=&why=`). `sanitiseReturnTo` blocks open redirects (same-origin absolute paths only; rejects `//`, `/\`, control chars, and auth routes).
- **Login-free tokens** (`access_token`): prefill link (reusable, 180 d), info request (single-use, 30 d), batch-rep (180 d), unsubscribe (never expires, never consumed). Files served from `/api/files` accept either a session with `asset.view` (chapter lead must own the submission) or a submission-scoped token; anything else is a 404.
- **Dev bypass**: `AUTH_DISABLED=true` returns a synthetic admin (`auth-disabled@local.invalid`). Excluded from the last-admin count, honours `active`, and `send()` refuses `.invalid`. Still open: no production refusal at boot, stale cookie behaviour (AUDIT-2 D10), not documented in README.
- **Kill switches** (settings): `enrichment_enabled`, `bulk_send_enabled`, `ai_assists_enabled` all default false; `INTAKE_PAUSED` env var pauses public intake without touching the database.

## Integrations

| Service | Purpose | Adapter | Env var names |
|---|---|---|---|
| AWS SES v2 | transactional and bulk mail | `src/lib/email/drivers/ses.ts` | EMAIL_DRIVER, AWS_REGION, AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY, SES_CONFIGURATION_SET, MAIL_FROM_EMAIL, MAIL_FROM_NAME, MAIL_REPLY_TO, MAIL_FROM_DOMAIN, MAIL_ROOT_DOMAIN |
| AWS SNS (SES events) | bounce, complaint, delivery webhook | `src/app/api/webhooks/ses/route.ts`, `src/lib/outreach/sns.ts` | SES_WEBHOOK_SECRET, SES_TOPIC_ARN |
| S3-compatible storage | uploads and variants | `src/lib/storage/drivers/s3.ts` | STORAGE_DRIVER, S3_BUCKET, S3_ENDPOINT, S3_REGION, S3_ACCESS_KEY_ID, S3_SECRET_ACCESS_KEY, LOCAL_STORAGE_DIR |
| AWS Bedrock | LLM (Claude via Converse) | `src/lib/ai/drivers/bedrock.ts` | AI_DRIVER, BEDROCK_REGION, BEDROCK_MODEL_ID (plus instance-role variables checked: AWS_PROFILE, AWS_WEB_IDENTITY_TOKEN_FILE, AWS_CONTAINER_CREDENTIALS_*, AWS_ROLE_ARN) |
| Sarvam AI | alternative LLM | `src/lib/ai/drivers/sarvam.ts` | SARVAM_API_KEY, SARVAM_BASE_URL, SARVAM_MODEL_ID |
| Langfuse | LLM traces (hash only) | `src/lib/ai/trace.ts` | LANGFUSE_PUBLIC_KEY, LANGFUSE_SECRET_KEY, LANGFUSE_HOST |
| Apollo, PDL, Lusha | contact enrichment | `src/lib/enrichment/providers/*.ts` | APOLLO_API_KEY, PDL_API_KEY, LUSHA_API_KEY |
| NeverBounce, ZeroBounce | email verification | `src/lib/verification/email.ts` | NEVERBOUNCE_API_KEY, ZEROBOUNCE_API_KEY |
| Twilio Lookup | phone validation | `src/lib/verification/phone.ts` | TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN |
| Sentry | errors | `instrumentation.ts` | SENTRY_DSN, NEXT_PUBLIC_SENTRY_DSN |
| Vaave portal | roster source (one-way, via CSV import) | `src/lib/imports/` | none (file based) |

Other env vars: NODE_ENV, DATABASE_URL, APP_URL, AUTH_DISABLED, JOBS_DRIVER (auto|inline|queue), CRON_SECRET, TRUSTED_PROXY_HOPS (0-8, default 1), INTAKE_PAUSED, SEED_ADMIN_EMAIL, SEED_ADMIN_NAME, ALLOW_PROD_RESET, TEST_DATABASE_URL, E2E_DATABASE_URL, E2E_BASE_URL, E2E_PORT, RUN_PERF, PERF_COUNT, PORT (Railway), AI_GATES_WAIVED (GitHub repo variable). `SESSION_SECRET` appears in docs, CI and test setup but nothing in `src/` reads it (AUDIT D26: dead config).

## Background work

- **Job names** (`src/lib/jobs/types.ts`): send-email, submission-notification, process-import, reconcile-batch, enrich-record, enrich-segment, asset-variants, recompute-contactability, send-campaign, send-campaign-chunk, overdue-digest. Handlers register at module scope and are loaded through the side-effect barrel `src/lib/jobs/handlers.ts` (submissions, imports, assets, enrichment, outreach).
- **Queue** (`src/lib/jobs/queue.ts`): `PgBossJobQueue`, modes auto/inline/queue. Worker liveness is a shared Postgres advisory lock (`classId 19785, objectId 21579`, read from `pg_locks`, 10 s cache). No worker or pg-boss failure means the job runs inline in the calling process, loudly, never throwing into the caller. Retry via `retryLimit`, delay 30 s with backoff, `singletonKey` debounce. `NODE_ENV=test` forces inline.
- **Worker** (`src/lib/jobs/worker-entry.ts`): takes `pg_advisory_lock_shared`, starts pg-boss with migrate, supervise and schedule on, creates every queue, `boss.work` batchSize 1, polling 2 s, graceful SIGTERM/SIGINT (30 s grace, 45 s hard exit). Started with `tsx --conditions=react-server`.
- **Cron**: not pg-boss `schedule`. `scripts/scheduler.ts` ticks every minute and `fetch`es `POST /api/cron` with the bearer secret; `dueTasks(now, lastRun)` in `src/lib/cron/schedule.ts` decides which tasks are due: notifications every 5 minutes, contactability recompute 03:30 IST, overdue digest 04:00 IST. The route runs each task in isolation and returns 500 if any failed. All tasks must be idempotent because a scheduler restart re-runs nightly work.
- **Outbox**: notification rows dispatched after commit and retried by the 5-minute cron task (4 attempts, 60 s / 300 s / 1800 s).
- **Send loop**: `send-campaign` enqueues its own continuation chunk; between chunks it re-checks the circuit breaker, daily cap, kill switch, unsubscribe list and deliverability.

## AI and LLM usage

Principles encoded in code and PRD section 9.4: AI proposes, a human decides. It never decides, sends, merges, writes contact data or sees a provider key; every path degrades to manual entry.

- Assists: `field_extraction`, `merge_explain`, `draft_copy` (`src/lib/ai/types.ts`).
- Client: `createInferenceClient()` never throws; returns `{available:false, reason}` with reasons driver_local, disabled, not_configured, timeout, rate_limited, provider_error, empty_response, invalid_output, refused. Local driver is checked first with zero cost; kill switch `ai_assists_enabled` is read lazily and a failure to read means OFF. Timeout 15 s, max 2 attempts, 300 ms delay only for retryable errors, temperature 0, maxTokens 800.
- Output handling: `parseJsonObject` pulls the first balanced object and strips fences; strict zod schemas; `extract-fields.ts` requires a verbatim evidence quote present in the source for every value; `draft-copy.ts` only for approved items, 40-600 characters, no hashtags, and `checkNoInventedFacts` (516 lines: entities, numbers, dates, URLs, emails against the source; recombination counts as a violation) runs at request time.
- Tracing: Langfuse over fetch, 3 s timeout, fire and forget, inputs stored only as a SHA-256 prefix and length.
- Evals (`evals/`): golden sets field-extraction (100 items, F1 >= 0.90), merge-pairs (200 pairs, precision >= 0.95 plus a recall guard of 25 percent), draft-copy (50 items, 100 percent no invented facts). `run-evals.ts` exit codes 0 pass or skipped, 1 gate failed, 2 untrustworthy; the loader validates golden files before scoring. `promptfoo.yaml` exists but the `promptfoo` package is not installed.
- Not used: embeddings, vector search (pgvector deliberately absent), agents, tool use.

## Deploy and operations

- **Docker**: 3-stage (deps, builder, runner), `npm prune --omit=dev`, non-root user `nitkaa` uid 1001, HEALTHCHECK `curl /robots.txt`, `CMD npm run start`, tsx kept as a runtime dependency.
- **docker-compose.yml**: db (postgres:16-bookworm, `POSTGRES_PASSWORD` default is a dev placeholder), migrate (one-shot), web, worker, cron (APP_URL points at `http://web:3000`), volumes pgdata and assets.
- **Railway**: `railway.json` (web: preDeployCommand `npm run db:setup`, start `npm run start`, healthcheckPath `/robots.txt`, timeout 300, restart ON_FAILURE max 3), `railway.worker.json` (`npm run worker`, max 10), `railway.cron.json` (`npm run cron`, max 10). Worker and cron services cannot attach a GitHub trigger when created with a project token, so they are deployed with `railway up --service`.
- **Operations runbook** (`docs/OPERATIONS.md`): environment, first-deploy checks (look at scheduler logs the next morning), SES domain setup and warm-up ladder, backups, kill switches.
- **Health**: `/robots.txt` is the probe because `/` redirects to login.
- **Migrations**: only the web service runs them (preDeploy) so there is no race.
- **Hard limits**: local storage is ephemeral inside a container; managed Postgres must permit `CREATE EXTENSION`.

## Testing

- **Unit/integration** (Vitest, `vitest.config.ts`): node environment, jsdom for `.tsx`, `pool: forks` with `singleFork`, `globalSetup` verifies `pg_trgm`, `setupFiles` force local drivers and a test CRON_SECRET, `server-only` aliased to a stub, 30 s test and 60 s hook timeouts. Tests hit a real Postgres (`TEST_DATABASE_URL`); `resetDb()` truncates mutable tables; factories in `tests/unit/helpers.ts`. Directories: adapters, ai, assets, auth, batches, config, coverage, coverage-ui, cron, dashboard, enrichment, export, identity, imports, merge-review, net, outreach, perf, public, queue, roster, settings, submissions.
- **E2E** (`playwright.config.ts`): projects desktop, mobile (Pixel 5, `public/*` only) and a11y; web server is `npm run build && npx next start -p 3100` with `NODE_ENV=production`, `TRUSTED_PROXY_HOPS=1`; workers 1, retries 1 in CI. Specs: acceptance (batch-capture, decisions, import-dedupe, outreach), public (accessibility, submit), security (authorization, invariants, public-intake, send-loop-fr33, server-actions, tokens). Sign-in fixture mints a session row directly (`tests/e2e/fixtures/auth.ts`).
- **A11y**: `tests/a11y` (internal-screens, keyboard, public-surfaces, measure) with axe; `docs/ACCESSIBILITY.md` (18 KB).
- **Perf**: `describe.runIf(RUN_PERF)` suites with 50,000 seeded rows (`scripts/seed-perf.ts`), run by CI step `test:perf`.
- **CI**: see `ci-pipeline-github-actions` in the inventory.
- **Naming rule**: every functional requirement has a test whose name cites it (`it('FR-10: ...')`).

## Conventions and rules

From `docs/BUILD-CONVENTIONS.md`, `docs/DECISIONS.md` and code:

- Server actions begin with `requirePermission`, then zod `.parse`; never catch `AuthError` to fall through.
- Scope in SQL where clauses; multi-table writes in `db.transaction`; never `SELECT *` of 50,000 rows to filter in JavaScript; merged-away rows excluded everywhere.
- No raw hex or Tailwind palette colours (tokens only); 13-14 px internal text, 18 px and 44 px targets on public surfaces; `Skeleton` and `EmptyState` instead of bare spinners; plain calm copy.
- Every adapter: typed interface, real driver, `local` driver; absent credentials is a reported state.
- Comments explain why and cite the requirement; no `any`; names follow the PRD vocabulary.
- "If a requested feature is not in PRD section 7, it does not get built without a conversation first."
- DECISIONS.md is the deviation log (13 numbered entries); AUDIT files use severity-ranked findings with a remediation box per item.
- Formatting: Prettier with the Tailwind plugin; `npm run format:check` is a CI gate.

## Hard-won lessons

1. D0 blocker: unanchored .gitignore entries swallowed source (storage/ ignored src/lib/storage/, 7 files never committed, clean checkout failed typecheck with 43 errors). Anchor patterns with a leading slash and run a fresh-clone job first in CI (scripts/check-tracked-tree.mjs).
2. A committed type error passes vitest because vitest does not typecheck; CI must run tsc --noEmit, plus format:check, lint and a production build.
3. A 'use client' component must never import a @/lib barrel that pulls server-only at runtime (build failure that tsc and unit tests miss). Pattern: a sibling shared.ts or *-constants.ts with no imports, and top-level import type.
4. Plain-Node entry points (worker, cron, evals) need tsx --conditions=react-server or server-only throws, and tsx --env-file-if-exists=.env or they silently ignore .env and hit the default database (D23).
5. Scheduled work nothing triggers is silent failure (D11): handlers existed and were idempotent but nothing called POST /api/cron. Ship the scheduler in the repo and check logs the morning after the first deploy.
6. Secrets and config drift: CRON_SECRET had a published default compared with === (now no default, timingSafeEqual, production placeholder and length check); SESSION_SECRET is dead config because sessions are random DB tokens; .env.example omitted five variables the code read. Diff every process.env read against .env.example (ENV_KEYS exported for this).
7. Rate limiters keyed on the left-most X-Forwarded-For are client-controlled; read from the right by TRUSTED_PROXY_HOPS. In-memory limiters are per process and reset on deploy.
8. A valid SNS signature proves Amazon signed it, not that your topic did: require TopicArn equal to a configured SES_TOPIC_ARN.
9. Dev auth bypass flags must supply an identity, not skip checks: phantom admin satisfied the last-admin guard, ignored active, received mail at .invalid, and had no production refusal (AUDIT-2 D1-D10).
10. Drizzle correlated-subquery trap: an interpolated Column in a single-table select serialises without its table prefix and resolves to the inner table (always 0 rows); use sql.raw with a qualified name and assert values, not just headers (D5).
11. Vacuous tests: several tests passed regardless of behaviour (auth-disabled tests calling pure can(), unmerge test editing the wrong field, audit test asserting only append). Tests named for a requirement must assert the behaviour.
12. AI gates run with AI_DRIVER=local were SKIPPED with exit 0, so CI was green and never gated; make the job three-outcome (real scores, explicit waiver variable, or fail). Perf suites behind describe.runIf(RUN_PERF) never ran until a CI step set it.
13. Audit trails need database enforcement: BEFORE UPDATE OR DELETE trigger plus FK RESTRICT; TRUNCATE is not blocked and the table owner can disable the trigger, so production should use a grants-restricted role.
14. Mirror business rules as CHECK constraints (rejection needs reason, publish needs URL, consent required, contact required) so a future code path cannot violate them.
15. Email safety must fail closed: sendable-if-any-valid logic ignored suppressed rows (D2); suppression is keyed on value not person; the circuit breaker must compare the raw quotient, lowercase bounce_type, count distinct messages; resuming a paused campaign must only count unsent recipients; a default daily cap equal to the confirm threshold made confirmation unreachable (D14); never send to .invalid.
16. Identity resolution: keys must round-trip their own output (94ME-118 mis-normalised), evidence floors must be monotonic (adding a shared email lowered a score), hard non-match on differing roll numbers is unrecoverable, name-only pairs auto-merged past the cap on the golden set, unmerge may only restore a field if the merge's own value still stands.
17. Railway: do not pin next start -p 3000, one config file per service because root railway.json applies to every service, run migrations only from the web service preDeployCommand, container filesystem is ephemeral so use S3, managed Postgres must allow CREATE EXTENSION.
18. One test runner per database: unit tests TRUNCATE between tests so two concurrent runs (or vitest plus npm start) on one DB produce scattered misleading failures; use db:migrate not db:push because push creates no extensions.
19. Parse booleans strictly: z.coerce.boolean() treats 'false', 'off' and '0' as true; consent needs three values and honest event wording when no tick was captured.
20. Playwright and axe: strict-mode locator ambiguity broke acceptance tests, dev-server artefacts differ from production builds (run auth specs against a production build), and axe 'passed' rules must be checked not just 'no violations' (a --color-warning at 3.52:1 failed contrast).
21. Keep every external dependency optional with a local twin so dev, CI and e2e need no credentials, and report 'not configured' on a Settings screen instead of failing.

## Module inventory

Scores: reuse 5 = needed in nearly every app; maturity capped at 4 because no production evidence exists in the repo; coupling is to this repo's domain; effort S = hours, M = a day, L = several days.

| id | category | paths | reuse | maturity | coupling | effort |
|---|---|---|---|---|---|---|
| adapter-driver-pattern | other | `src/lib/email/types.ts`, `src/lib/email/send.ts`, `src/lib/email/drivers/`, `src/lib/storage/types.ts` (+6 more) | 5 | 4 | low | S |
| env-config-zod | devops-deploy | `src/lib/env.ts`, `.env.example`, `tests/unit/config/` | 5 | 4 | low | S |
| magic-link-auth-sessions | auth-identity | `src/lib/auth/magic-link.ts`, `src/lib/auth/session.ts`, `src/lib/auth/errors.ts`, `src/lib/tokens.ts` (+4 more) | 5 | 4 | low | M |
| rbac-permission-matrix-scoped-access | rbac-tenancy | `src/lib/auth/rbac.ts`, `src/lib/auth/errors.ts`, `src/lib/auth/session.ts`, `src/middleware.ts` (+2 more) | 5 | 4 | medium | M |
| scoped-access-token-store | auth-identity | `src/lib/tokens.ts`, `src/db/schema/content.ts`, `src/lib/submissions/prefill-token.ts`, `src/lib/submissions/info-token.ts` (+5 more) | 4 | 4 | medium | M |
| auth-disabled-dev-bypass | auth-identity | `src/lib/auth/session.ts`, `src/middleware.ts`, `src/lib/env.ts`, `tests/unit/auth/auth-disabled.test.ts` (+1 more) | 3 | 2 | low | S |
| public-rate-limit-client-ip | observability-security | `src/lib/net/client-address.ts`, `src/lib/assets/rate-limit.ts`, `src/server/actions/public.ts`, `src/app/api/assets/upload/` (+2 more) | 5 | 4 | low | S |
| settings-kill-switch-store | admin-console | `src/lib/settings.ts`, `src/lib/settings-constants.ts`, `src/server/actions/settings.ts`, `src/app/(app)/settings/` (+2 more) | 5 | 4 | low | S |
| immutable-audit-trail | observability-security | `src/db/schema/org.ts`, `src/db/schema/content.ts`, `src/db/migrations/0003_submission_event_immutable.sql`, `src/db/migrations/0001_trigram_and_constraints.sql` | 5 | 4 | low | S |
| state-machine-with-db-checks | other | `src/lib/submissions/state-machine.ts`, `src/lib/submissions/transition.ts`, `src/lib/submissions/types.ts`, `src/db/migrations/0001_trigram_and_constraints.sql` (+1 more) | 4 | 4 | medium | M |
| drizzle-postgres-foundation | database-data | `src/db/index.ts`, `src/db/migrate.ts`, `src/db/seed.ts`, `src/db/reset.ts` (+3 more) | 5 | 4 | low | M |
| job-queue-pgboss-inline-fallback | jobs-queues-cron | `src/lib/jobs/types.ts`, `src/lib/jobs/registry.ts`, `src/lib/jobs/handlers.ts`, `src/lib/jobs/queue.ts` (+4 more) | 5 | 4 | low | M |
| cron-endpoint-scheduler | jobs-queues-cron | `src/lib/cron/schedule.ts`, `src/lib/cron/secret.ts`, `src/app/api/cron/route.ts`, `scripts/scheduler.ts` (+2 more) | 5 | 4 | low | S |
| transactional-outbox-notifications | messaging-notifications | `src/lib/notifications/dispatch.ts`, `src/lib/notifications/render.ts`, `src/lib/notifications/index.ts`, `src/db/schema/content.ts` (+1 more) | 4 | 4 | medium | M |
| email-adapter-ses-local | messaging-notifications | `src/lib/email/send.ts`, `src/lib/email/types.ts`, `src/lib/email/drivers/ses.ts`, `src/lib/email/drivers/local.ts` (+3 more) | 5 | 4 | low | M |
| bulk-send-guardrails | messaging-notifications | `src/lib/email/guard.ts`, `src/lib/email/policy.ts`, `src/lib/outreach/rates.ts`, `src/lib/outreach/warming.ts` (+7 more) | 3 | 4 | medium | L |
| ses-sns-webhook-ingest | third-party-integrations | `src/lib/outreach/sns.ts`, `src/lib/outreach/events.ts`, `src/app/api/webhooks/ses/route.ts`, `src/db/schema/outreach.ts` | 3 | 4 | low | M |
| object-storage-adapter | storage-media | `src/lib/storage/types.ts`, `src/lib/storage/driver.ts`, `src/lib/storage/keys.ts`, `src/lib/storage/drivers/s3.ts` (+3 more) | 5 | 4 | low | S |
| image-upload-pipeline | storage-media | `src/lib/storage/images.ts`, `src/lib/assets/sniff.ts`, `src/lib/assets/upload.ts`, `src/lib/assets/variants.ts` (+7 more) | 4 | 4 | low | M |
| ai-inference-client-guardrails | ai-llm | `src/lib/ai/client.ts`, `src/lib/ai/types.ts`, `src/lib/ai/drivers/bedrock.ts`, `src/lib/ai/drivers/sarvam.ts` (+5 more) | 5 | 4 | low | M |
| ai-grounding-no-invented-facts | ai-llm | `src/lib/ai/extract-fields.ts`, `src/lib/ai/draft-copy.ts`, `src/lib/ai/merge-explain.ts`, `src/lib/ai/checks/no-invented-facts.ts` (+3 more) | 4 | 4 | medium | M |
| ai-eval-gates-harness | testing-qa | `evals/run-evals.ts`, `evals/suites.ts`, `evals/scoring.ts`, `evals/load.ts` (+4 more) | 4 | 3 | medium | M |
| csv-import-engine | scraping-ingestion | `src/lib/csv/parse.ts`, `src/lib/csv/index.ts`, `src/lib/imports/process.ts`, `src/lib/imports/mapping.ts` (+8 more) | 4 | 4 | high | L |
| csv-export-safe | documents-pdf-export | `src/lib/export/csv.ts`, `src/lib/export/columns.ts`, `tests/unit/export/` | 5 | 4 | low | S |
| enrichment-waterfall-ledger | third-party-integrations | `src/lib/enrichment/providers/types.ts`, `src/lib/enrichment/providers/apollo.ts`, `src/lib/enrichment/providers/pdl.ts`, `src/lib/enrichment/providers/lusha.ts` (+10 more) | 3 | 4 | medium | L |
| contact-verification-contract | third-party-integrations | `src/lib/verification/types.ts`, `src/lib/verification/email.ts`, `src/lib/verification/phone.ts`, `src/lib/verification/index.ts` | 3 | 4 | medium | M |
| identity-resolution-dedupe | domain-vertical | `src/lib/identity/score.ts`, `src/lib/identity/blocking.ts`, `src/lib/identity/normalise.ts`, `src/lib/identity/roll-number.ts` (+6 more) | 3 | 3 | high | L |
| action-result-withaction | forms-validation | `src/server/actions/types.ts`, `src/lib/utils.ts` | 5 | 4 | low | S |
| public-form-resilience | forms-validation | `src/server/actions/public.ts`, `src/app/(public)/submit/`, `src/app/(public)/status/`, `src/lib/submissions/create.ts` (+4 more) | 4 | 4 | medium | M |
| sentry-and-security-headers | observability-security | `instrumentation.ts`, `next.config.ts`, `src/app/robots.ts` | 5 | 3 | low | S |
| docker-railway-deploy-kit | devops-deploy | `Dockerfile`, `docker-compose.yml`, `railway.json`, `railway.worker.json` (+3 more) | 5 | 3 | low | M |
| ci-pipeline-github-actions | devops-deploy | `.github/workflows/ci.yml`, `scripts/check-tracked-tree.mjs`, `playwright.config.ts`, `vitest.config.ts` | 5 | 4 | low | S |
| test-harness-real-db | testing-qa | `vitest.config.ts`, `tests/unit/setup.ts`, `tests/unit/global-setup.ts`, `tests/unit/helpers.ts` (+6 more) | 5 | 4 | low | M |
| dev-process-conventions | dev-process-agents | `docs/BUILD-CONVENTIONS.md`, `docs/DECISIONS.md`, `docs/OPERATIONS.md`, `docs/AUDIT.md` (+3 more) | 5 | 4 | low | S |
| submission-intake-review-queue | domain-vertical | `src/lib/submissions/`, `src/server/actions/submissions.ts`, `src/app/(app)/queue/`, `src/components/queue/` (+3 more) | 3 | 4 | high | L |
| coverage-contactability-metrics | analytics-reporting | `src/lib/coverage/contactability.ts`, `src/lib/coverage/grid.ts`, `src/app/(app)/coverage/`, `src/components/coverage/` (+1 more) | 2 | 3 | high | M |

## Module notes

### adapter-driver-pattern (Adapter pattern: typed interface + real driver + local twin + status())

- Summary: Every external service is a typed interface with a real driver and a zero-credential local driver, selected by a <X>_DRIVER env var; absent credentials produce a reported 'not configured' state surfaced on the Settings screen, never a crash. The same shape is implemented five times (email, storage, AI, enrichment, verification), so it is proven as a convention rather than a one-off.
- Paths: `src/lib/email/types.ts`, `src/lib/email/send.ts`, `src/lib/email/drivers/`, `src/lib/storage/types.ts`, `src/lib/storage/driver.ts`, `src/lib/ai/types.ts`, `src/lib/ai/client.ts`, `src/lib/enrichment/providers/types.ts`, `src/lib/verification/types.ts`, `docs/BUILD-CONVENTIONS.md`
- Interface: interface XDriver { name; isConfigured(): boolean; <ops> }; facade function (e.g. send(email, class)) that returns a discriminated {ok:false,error} result instead of throwing on unconfigured/unavailable; xStatus() for the Settings page.
- External deps and env var names: EMAIL_DRIVER; STORAGE_DRIVER; AI_DRIVER; JOBS_DRIVER
- Parameterise and gotchas: Name the drivers and env vars per service; copy the local-driver idea (write .eml to ./storage/outbox, store files under LOCAL_STORAGE_DIR, canned AI responses) so dev, CI and e2e need no credentials.
- Tests and evidence: tests/unit/adapters (10 files) cover jobs queue, drivers and facades; stated as a rule in docs/BUILD-CONVENTIONS.md; five independent implementations.
- Scores: reuse 5, maturity 4, coupling low, effort S

### env-config-zod (Typed env config with absent-means-local semantics)

- Summary: A single zod schema parses process.env into a memoised env(), exports ENV_KEYS so a test can diff every process.env read against .env.example, treats blank values as absent, and makes every external dependency optional so the app boots with zero credentials.
- Paths: `src/lib/env.ts`, `.env.example`, `tests/unit/config/`
- Interface: env(), resetEnvCache(), ENV_KEYS, isProd().
- External deps and env var names: DATABASE_URL; APP_URL; NODE_ENV; AUTH_DISABLED; JOBS_DRIVER; CRON_SECRET; TRUSTED_PROXY_HOPS; INTAKE_PAUSED
- Parameterise and gotchas: Replace the schema keys. Add the two missing guards this repo lacks: refuse AUTH_DISABLED when NODE_ENV=production at boot, and put every process.env read (SES_TOPIC_ARN, INTAKE_PAUSED, AUTH_DISABLED in middleware) inside the schema or an explicit allow-list test.
- Tests and evidence: tests/unit/config (2 files); AUDIT D26/D27 fixed drift between code and .env.example; resetEnvCache() used by tests.
- Scores: reuse 5, maturity 4, coupling low, effort S

### magic-link-auth-sessions (Passwordless magic-link login with DB-backed sessions)

- Summary: 256-bit single-use link token (SHA-256 at rest, 15 min TTL, atomic UPDATE...RETURNING consume), DB-count rate limits (5 per email per 15 min, 20 per IP per hour), no user enumeration, 30-day revocable session rows with httpOnly sameSite=lax cookie, open-redirect-safe returnTo, dev-link shown on screen only when EMAIL_DRIVER=local and not production. There is no password column anywhere.
- Paths: `src/lib/auth/magic-link.ts`, `src/lib/auth/session.ts`, `src/lib/auth/errors.ts`, `src/lib/tokens.ts`, `src/server/actions/auth.ts`, `src/app/(auth)/`, `src/middleware.ts`, `src/db/schema/org.ts`
- Interface: requestMagicLink(email, ip), consumeMagicLink(token), createSession/destroySession, getCurrentUser(), requireUser(), requirePermission(p), requireScopedUser(p), AuthError(kind, reason), sanitiseReturnTo(), requirePageAccess(). Routes: /login, /login/sent, /login/link-expired, /verify (route handler).
- External deps and env var names: EMAIL_DRIVER; APP_URL; TRUSTED_PROXY_HOPS; cookie nitkaa_session; cookie nitkaa_dev_link
- Parameterise and gotchas: Rename cookies and copy strings; swap app_user shape; the email template lives in src/lib/email/templates/auth.ts. Middleware only checks cookie presence (convenience), the DB is the authority.
- Tests and evidence: tests/unit/auth (6 files), tests/e2e/security/authorization.spec.ts (17 checks on a production build) and tokens.spec.ts; AUDIT-2 hardening applied.
- Scores: reuse 5, maturity 4, coupling low, effort M

### rbac-permission-matrix-scoped-access (Role-permission matrix with row-level scope and deny-by-default routing)

- Summary: ROLES x PERMISSIONS in one file (5 roles, 22 permissions, admin = all), can/canAll/canAny, chapterScope(user) that fails closed for a scoped role with no scope, requireScopedUser returning scopedChapterId so queries apply the scope inside SQL, page guards that redirect to /login or /forbidden with a reason, and middleware where every non-whitelisted path is protected the moment it exists.
- Paths: `src/lib/auth/rbac.ts`, `src/lib/auth/errors.ts`, `src/lib/auth/session.ts`, `src/middleware.ts`, `src/app/(app)/forbidden/`, `tests/e2e/security/authorization.spec.ts`
- Interface: ROLE_PERMISSIONS, can(role, permission), chapterScope(user) -> chapterId, ChapterScopeError, PERMISSION_LABELS, ROLE_LABELS/ROLE_DESCRIPTIONS; every server action begins requirePermission(...).
- External deps and env var names: none
- Parameterise and gotchas: Replace role and permission names; generalise 'chapter' to tenant/team/org id. This repo is single-tenant: only chapter_lead is scoped, so true multi-tenancy (tenant column on every table, RLS) is NOT demonstrated here.
- Tests and evidence: tests/unit/auth, 17/17 authorization e2e on production build, AUDIT remediation list.
- Scores: reuse 5, maturity 4, coupling medium, effort M

### scoped-access-token-store (Purpose-scoped login-free token store (prefill, info-request, batch-rep, unsubscribe))

- Summary: One access_token table (purpose enum, SHA-256 token_hash, subject_id, jsonb payload, expires_at, consumed_at, max_uses, use_count, revoked_at) backs four different link types with different lifetimes: reusable 180-day prefill link, single-use 30-day info request, 180-day batch-rep link, and a never-expiring never-consumed unsubscribe link. Raw token is never persisted or logged; comparison via timingSafeEqual.
- Paths: `src/lib/tokens.ts`, `src/db/schema/content.ts`, `src/lib/submissions/prefill-token.ts`, `src/lib/submissions/info-token.ts`, `src/lib/submissions/info-request.ts`, `src/lib/outreach/unsubscribe.ts`, `src/app/b/`, `src/app/(public)/s/`, `src/app/(public)/unsubscribe/`
- Interface: generateToken(), hashToken(), safeEqual(), TOKEN_TTL, expiryFor(purpose); issue/verify/consume helpers per purpose.
- External deps and env var names: APP_URL
- Parameterise and gotchas: Replace the purpose enum values; keep the table. The file-serving route (src/app/api/files) accepts a submission-scoped token as an alternative to a session, a pattern worth copying.
- Tests and evidence: tests/e2e/security/tokens.spec.ts, tests/unit/public (11 files), tests/unit/submissions (9 files).
- Scores: reuse 4, maturity 4, coupling medium, effort M

### auth-disabled-dev-bypass (AUTH_DISABLED development bypass (with its audit findings))

- Summary: A flag that supplies a synthetic identity (auth-disabled@local.invalid) rather than skipping checks, so every permission path still runs. The audit found the first version skipped checks and created phantom-admin, mail-to-.invalid and sticky-banner bugs; three are fixed in code, production refusal and stale-cookie behaviour are still open.
- Paths: `src/lib/auth/session.ts`, `src/middleware.ts`, `src/lib/env.ts`, `tests/unit/auth/auth-disabled.test.ts`, `docs/AUDIT-2.md`
- Interface: bypassUser() inside getCurrentUser(); AUTH_DISABLED_EMAIL constant; last-admin guard excludes it; send() refuses .invalid.
- External deps and env var names: AUTH_DISABLED
- Parameterise and gotchas: Copy only with the fixes: throw at boot if AUTH_DISABLED and NODE_ENV=production, ignore stale cookies consistently, sticky visible banner, exclude from assignee pickers, document in README.
- Tests and evidence: tests/unit/auth/auth-disabled.test.ts; AUDIT-2 D1-D10.
- Scores: reuse 3, maturity 2, coupling low, effort S

### public-rate-limit-client-ip (Trusted-proxy client address + sliding-window rate limiter)

- Summary: clientAddressFrom(headers, hops) reads X-Forwarded-For from the right (hops entries in) so a spoofed left-most value cannot mint unlimited buckets; hops<1 collapses to one shared 'unknown' bucket; chain shorter than hops is refused. createRateLimiter(limit, windowMs) gives an in-memory sliding window with retryAfterSeconds.
- Paths: `src/lib/net/client-address.ts`, `src/lib/assets/rate-limit.ts`, `src/server/actions/public.ts`, `src/app/api/assets/upload/`, `tests/unit/net/`, `tests/e2e/security/public-intake.spec.ts`
- Interface: clientAddressFrom(headers, trustedProxyHops); createRateLimiter(limit, windowMs).check(key, now) -> {allowed, used, limit, retryAfterSeconds}.
- External deps and env var names: TRUSTED_PROXY_HOPS
- Parameterise and gotchas: The limiter is per process and resets on deploy; move to a Postgres or Redis counter before running more than one web instance. Auth magic-link limits already use DB counts.
- Tests and evidence: tests/unit/net, e2e public-intake spec; AUDIT D10 fixed the left-most-XFF bug.
- Scores: reuse 5, maturity 4, coupling low, effort S

### settings-kill-switch-store (Typed key-value settings store with kill switches and caps)

- Summary: app_setting key/value table (JSON text) with SETTING_DEFAULTS as const, shape-checked reads (a stored 'false' string falls back to the default so a kill switch cannot silently invert), getSetting/getSettings/setSetting(key, value, updatedBy). Defaults ship dangerous features OFF (enrichment_enabled, bulk_send_enabled, ai_assists_enabled false). Settings screen also renders driver status for email, storage, AI and jobs.
- Paths: `src/lib/settings.ts`, `src/lib/settings-constants.ts`, `src/server/actions/settings.ts`, `src/app/(app)/settings/`, `src/components/settings/`, `tests/unit/settings/`
- Interface: getSetting(key), getSettings(keys), getAllSettings(), setSetting(key, value, updatedBy), SETTING_DEFAULTS.
- External deps and env var names: none
- Parameterise and gotchas: Replace SETTING_DEFAULTS; keep the client-safe constants file separate from the server-only reader.
- Tests and evidence: tests/unit/settings (7 files); settings-constants.ts is the client-safe sibling (no server-only import).
- Scores: reuse 5, maturity 4, coupling low, effort S

### immutable-audit-trail (Append-only audit log enforced by database trigger)

- Summary: audit_log for system actions plus submission_event per-record history; migration 0003 adds a BEFORE UPDATE OR DELETE trigger raising restrict_violation (with one carve-out for ON DELETE SET NULL on actor_id) and changes the FK to RESTRICT. TRUNCATE is not blocked and a table owner can disable the trigger, so production should connect with a grants-restricted role.
- Paths: `src/db/schema/org.ts`, `src/db/schema/content.ts`, `src/db/migrations/0003_submission_event_immutable.sql`, `src/db/migrations/0001_trigram_and_constraints.sql`
- Interface: Insert-only helper writes (audit_log rows such as 'signed_in'; transition.ts inserts submission_event inside the state-change transaction).
- External deps and env var names: none
- Parameterise and gotchas: Rename tables; add REVOKE UPDATE, DELETE, TRUNCATE for the app role in production. Implication: no delete path for audited parents.
- Tests and evidence: AUDIT D3 gap fixed in 0003; e2e security/invariants.spec.ts.
- Scores: reuse 5, maturity 4, coupling low, effort S

### state-machine-with-db-checks (Pure state machine + optimistic-concurrency transition + mirrored CHECK constraints)

- Summary: validateTransition() is pure and returns the offending field; transition.ts applies it in one transaction with UPDATE ... WHERE state = from (optimistic concurrency), inserts the audit event and the notification row atomically; the same rules are duplicated as DB CHECK constraints (rejection needs reason, published needs URL, consent required, contact required) so a future code path cannot violate them.
- Paths: `src/lib/submissions/state-machine.ts`, `src/lib/submissions/transition.ts`, `src/lib/submissions/types.ts`, `src/db/migrations/0001_trigram_and_constraints.sql`, `tests/unit/queue/`
- Interface: TRANSITIONS table, validateTransition(from, to, ctx) -> {ok}|{ok:false, field, message}, transitionSubmission(...).
- External deps and env var names: none
- Parameterise and gotchas: Replace states and guards; the shape (pure validator + concurrent-safe UPDATE + same-transaction audit/outbox + CHECK mirror) is the reusable part. Known gap: the obituary second-reviewer rule only checks distinct id (AUDIT D29).
- Tests and evidence: tests/unit/queue (10 files), tests/unit/submissions (9 files), e2e acceptance/decisions.spec.ts.
- Scores: reuse 4, maturity 4, coupling medium, effort M

### drizzle-postgres-foundation (Postgres + Drizzle foundation (client, migrate, seed, reset, handwritten SQL conventions))

- Summary: Global-cached postgres.js client (max 20 prod / 5 dev, prepare:false), migrate.ts that creates extensions then runs the Drizzle migrator, idempotent seed (run twice in CI), guarded reset, generated migration 0000 plus handwritten 0001-0003 for trigram GIN indexes, CHECKs, partial indexes, self-FK, NULLS NOT DISTINCT unique indexes and trigger. Rule: db:migrate, never db:push (push creates no extensions).
- Paths: `src/db/index.ts`, `src/db/migrate.ts`, `src/db/seed.ts`, `src/db/reset.ts`, `src/db/schema/`, `src/db/migrations/`, `drizzle.config.ts`
- Interface: db, sql, schema from '@/db'; npm run db:generate, db:migrate, db:seed, db:setup (migrate + seed), db:reset.
- External deps and env var names: DATABASE_URL; TEST_DATABASE_URL; E2E_DATABASE_URL; ALLOW_PROD_RESET; SEED_ADMIN_EMAIL; SEED_ADMIN_NAME
- Parameterise and gotchas: migrate.ts and drizzle.config.ts hard-code a dev default URL (nitkaa:nitkaa) and read process.env directly; route through env(). Drizzle gotcha: an interpolated Column inside a single-table select serialises without table prefix, use sql.raw('"alumnus"."id"') in correlated subqueries (AUDIT D5).
- Tests and evidence: CI runs db:migrate and db:seed twice against postgres:16; 50,000-record perf suite in CI.
- Scores: reuse 5, maturity 4, coupling low, effort M

### job-queue-pgboss-inline-fallback (pg-boss job queue with advisory-lock liveness and inline fallback)

- Summary: jobs().enqueue(name, payload, opts) with modes auto|inline|queue. In auto mode the web process checks worker liveness through a shared Postgres advisory lock (pg_locks, 10 s cache); if no worker is alive or pg-boss fails, the job runs inline in the calling process with a loud log and never throws into the caller. Handlers self-register in a side-effect barrel; worker-entry takes the shared lock, creates every queue, work batchSize 1, graceful SIGTERM with 30 s grace.
- Paths: `src/lib/jobs/types.ts`, `src/lib/jobs/registry.ts`, `src/lib/jobs/handlers.ts`, `src/lib/jobs/queue.ts`, `src/lib/jobs/worker-entry.ts`, `src/lib/jobs/index.ts`, `railway.worker.json`, `tests/unit/adapters/jobs-queue.test.ts`
- Interface: JOB_NAMES, JobOptions {startAfterSeconds, retryLimit, singletonKey, priority}, register(name, handler), runInline, jobs(), createJobQueue, resetJobQueue, queue status()/check() for Settings. Worker started with npm run worker (tsx --conditions=react-server).
- External deps and env var names: pg-boss ^10.1.5; JOBS_DRIVER; DATABASE_URL
- Parameterise and gotchas: Replace JOB_NAMES and handlers barrel. Gotchas: the worker needs --conditions=react-server or server-only throws; pg-boss and postgres are serverExternalPackages in next.config.ts; web instance uses migrate:false, supervise:false, schedule:false.
- Tests and evidence: tests/unit/adapters/jobs-queue.test.ts, tests/unit/imports/engine.test.ts; NODE_ENV=test forces inline.
- Scores: reuse 5, maturity 4, coupling low, effort M

### cron-endpoint-scheduler (HTTP-tick cron: pure schedule function, secret-guarded endpoint, dependency-free scheduler)

- Summary: dueTasks(now, lastRun) is a pure function tested by walking 48 simulated hours; /api/cron (POST/GET) authenticates with a bearer or ?token= using timingSafeEqual, runs each task isolated and returns 500 if any failed; scripts/scheduler.ts is a fetch loop (1-minute tick, 5-minute timeout, refuses to start with a bad secret). cronSecretProblem() refuses unset secrets and, in production, published placeholders and values under 16 characters. Chosen over pg-boss schedule so the trigger does not live in the process that may be down.
- Paths: `src/lib/cron/schedule.ts`, `src/lib/cron/secret.ts`, `src/app/api/cron/route.ts`, `scripts/scheduler.ts`, `railway.cron.json`, `tests/unit/cron/`
- Interface: CRON_TASKS, dueTasks, lastScheduledInstant, TICK_MS; POST /api/cron?task=<name>; npm run cron.
- External deps and env var names: CRON_SECRET; APP_URL
- Parameterise and gotchas: Replace CRON_TASKS and IST constants (fixed +5:30 offset). Every task must be idempotent because restart re-runs nightly tasks. Check logs the morning after the first deploy.
- Tests and evidence: tests/unit/cron/schedule.test.ts; AUDIT D11 (scheduled work nothing called) is the origin of shipping the scheduler.
- Scores: reuse 5, maturity 4, coupling low, effort S

### transactional-outbox-notifications (Transactional-outbox user notifications with retry ladder)

- Summary: The notification row (status queued/sending/sent/failed/failed_permanent/skipped_no_address, attempts, provider_message_id, rendered subject/body) is inserted INSIDE the state-change transaction and dispatched after commit; an atomic claim UPDATE also reclaims 'sending' rows older than 10 minutes; MAX 4 attempts with backoff 60 s / 300 s / 1800 s measured from original queued_at; never throws into the caller; recipients with no email get skipped_no_address with the full wording preserved plus a 'submitter not told' filter.
- Paths: `src/lib/notifications/dispatch.ts`, `src/lib/notifications/render.ts`, `src/lib/notifications/index.ts`, `src/db/schema/content.ts`, `src/lib/submissions/jobs.ts`
- Interface: queueSubmissionNotification(..., tx), dispatchNotification(id), listFailedNotifications(), retryPendingNotifications().
- External deps and env var names: EMAIL_DRIVER
- Parameterise and gotchas: Rename the kind enum and templates; keep the outbox semantics. Store rendered copy before sending so an audit shows exactly what was (not) said.
- Tests and evidence: tests/unit/submissions, tests/unit/queue; retryPendingNotifications driven by the 5-minute cron task.
- Scores: reuse 4, maturity 4, coupling medium, effort M

### email-adapter-ses-local (Email facade with SES v2 driver, local .eml driver, templates and hard send rules)

- Summary: send(email, class) rejects implausible addresses, the .invalid TLD, a missing subject, and any message lacking an html OR text part; bulk class additionally requires a sending-domain check and an http(s) List-Unsubscribe URL (BulkEmailContractError). SES v2 driver sets configuration set, sanitised tags (max 256 chars) and RFC 8058 List-Unsubscribe + List-Unsubscribe-Post headers; local driver writes .eml files to ./storage/outbox with readOutbox/lastMessageTo helpers for tests.
- Paths: `src/lib/email/send.ts`, `src/lib/email/types.ts`, `src/lib/email/drivers/ses.ts`, `src/lib/email/drivers/local.ts`, `src/lib/email/eml.ts`, `src/lib/email/templates/`, `src/lib/email/index.ts`
- Interface: send(email, 'transactional'|'bulk') -> result; emailStatus(); EmailDriver {name, send, isConfigured}; templates auth/campaign/layout/operations/submissions returning {subject, html, text}.
- External deps and env var names: @aws-sdk/client-sesv2; EMAIL_DRIVER; AWS_REGION; AWS_ACCESS_KEY_ID; AWS_SECRET_ACCESS_KEY; SES_CONFIGURATION_SET; MAIL_FROM_EMAIL; MAIL_FROM_NAME; MAIL_REPLY_TO; MAIL_FROM_DOMAIN; MAIL_ROOT_DOMAIN
- Parameterise and gotchas: Swap template copy and brand layout; keep contract checks. Local driver makes e2e magic-link tests possible without SMTP.
- Tests and evidence: tests/unit/adapters, tests/unit/outreach (13 files).
- Scores: reuse 5, maturity 4, coupling low, effort M

### bulk-send-guardrails (Bulk email safety: sending-domain guard, preflight policy, circuit breaker, daily cap, warming, unsubscribe and suppression)

- Summary: assertBulkSendDomain forces mail from a strict subdomain of a root domain; bulkSendPreflight (pure) orders checks bulk_disabled, sending_domain, circuit_breaker, no_recipients, daily_cap, confirmation; the send loop re-checks breaker, cap, kill switch, unsubscribe and deliverability between every chunk; circuit breaker uses rolling 7-day distinct messages with hard bounces only, compares the raw quotient and gates on a minimum volume; suppression is keyed on normalised value so it survives merges; unsubscribe link never expires and is idempotent.
- Paths: `src/lib/email/guard.ts`, `src/lib/email/policy.ts`, `src/lib/outreach/rates.ts`, `src/lib/outreach/warming.ts`, `src/lib/outreach/send.ts`, `src/lib/outreach/unsubscribe.ts`, `src/lib/outreach/segment.ts`, `src/lib/outreach/campaigns.ts`, `src/lib/outreach/shared.ts`, `src/lib/outreach/alerts.ts`, `tests/e2e/security/send-loop-fr33.spec.ts`
- Interface: assertBulkSendDomain(from), bulkSendPreflight(input), confirmationRequired(count, threshold), getDailySendUsage/recordSends, issueUnsubscribeToken/unsubscribeUrl, WARMING_RUNGS.
- External deps and env var names: bulk_send_enabled; daily_send_cap; bulk_confirm_threshold; bounce_rate_threshold_pct; complaint_rate_threshold_pct; circuit_breaker_min_volume
- Parameterise and gotchas: Still-open hole: guard.ts does not check that MAIL_ROOT_DOMAIN is a registrable domain (org, co.uk accepted); add a public-suffix check. Segment code is roster-specific; extract only the policy, breaker, suppression and unsubscribe parts.
- Tests and evidence: tests/unit/outreach (13 files) plus e2e acceptance/outreach.spec.ts and send-loop spec; AUDIT D2, D12, D14, D15 list the bugs found and fixed.
- Scores: reuse 3, maturity 4, coupling medium, effort L

### ses-sns-webhook-ingest (SES via SNS webhook ingest with signature verification and idempotent events)

- Summary: Pure SNS signature verifier (canonical string per message type, cert URL must be https sns.<region>.amazonaws.com .pem, RSA-SHA1/SHA256, 1-hour replay window, cert cache of 8) plus the lesson that a valid Amazon signature does not prove OUR topic sent it, so TopicArn must equal SES_TOPIC_ARN and the route refuses SNS traffic with 403 when EMAIL_DRIVER=ses and the ARN is unset. SubscriptionConfirmation follows only trusted URLs with redirect:'error'. email_event.dedupe_key unique index makes redelivery idempotent (200 for duplicates, 500 so SNS retries).
- Paths: `src/lib/outreach/sns.ts`, `src/lib/outreach/events.ts`, `src/app/api/webhooks/ses/route.ts`, `src/db/schema/outreach.ts`
- Interface: POST /api/webhooks/ses; verifySnsMessage, configuredTopicArn, confirmSubscription; email_event insert with dedupe_key.
- External deps and env var names: SES_WEBHOOK_SECRET; SES_TOPIC_ARN; EMAIL_DRIVER
- Parameterise and gotchas: SES_TOPIC_ARN is read straight from process.env in sns.ts and is missing from the zod schema; move it in.
- Tests and evidence: tests/unit/outreach (sns and events tests); AUDIT D-series on topic ARN.
- Scores: reuse 3, maturity 4, coupling low, effort M

### object-storage-adapter (Object storage adapter (S3-compatible or local) with permission-checked file route)

- Summary: StorageDriver {put, get, delete, exists, url, isConfigured}; S3 driver works with any endpoint (S3_ENDPOINT forces path style, presigned URL 15 min, private immutable cache control); local driver re-checks path containment and returns /api/files/<key>; assertSafeKey rejects absolute paths, backslashes, %, NUL, '..', dotfiles and bad charsets; the files route is deny-by-default (session with asset.view plus chapter ownership, or a submission-scoped token) and answers 404 not 403 so keys cannot be probed.
- Paths: `src/lib/storage/types.ts`, `src/lib/storage/driver.ts`, `src/lib/storage/keys.ts`, `src/lib/storage/drivers/s3.ts`, `src/lib/storage/drivers/local.ts`, `src/lib/storage/index.ts`, `src/app/api/files/[...key]/route.ts`
- Interface: storage().put/get/delete/exists/url; storageStatus(); assertSafeKey, slugifyFilename, StorageKeyError, StorageNotFoundError.
- External deps and env var names: @aws-sdk/client-s3; @aws-sdk/s3-request-presigner; STORAGE_DRIVER; LOCAL_STORAGE_DIR; S3_BUCKET; S3_ENDPOINT; S3_REGION; S3_ACCESS_KEY_ID; S3_SECRET_ACCESS_KEY
- Parameterise and gotchas: Container filesystem is ephemeral, use STORAGE_DRIVER=s3 in production. Replace findAsset() authorisation query for your own tables.
- Tests and evidence: tests/unit/assets (5 files), tests/unit/adapters.
- Scores: reuse 5, maturity 4, coupling low, effort S

### image-upload-pipeline (Upload validation and image variant pipeline (sniffing, EXIF, WebP variants, zip))

- Summary: Magic-number sniffing (not extension or Content-Type), 15 MB cap, 80 megapixel decompression-bomb guard, sharp pipeline producing thumb 320 / medium 1024 / large 2048 WebP q82 with EXIF stripped on variants and the original kept byte-for-byte, HEIC detection with an actionable message, variants generated by a background job, zip download, trigram search over asset.search_text.
- Paths: `src/lib/storage/images.ts`, `src/lib/assets/sniff.ts`, `src/lib/assets/upload.ts`, `src/lib/assets/variants.ts`, `src/lib/assets/exif.ts`, `src/lib/assets/zip.ts`, `src/lib/assets/search.ts`, `src/lib/assets/jobs.ts`, `src/lib/assets/shared.ts`, `src/app/api/assets/upload/`, `src/app/api/assets/download/`
- Interface: processImage, sniffFile, uploadAsset, generateVariants job 'asset-variants'.
- External deps and env var names: sharp ^0.33.5
- Parameterise and gotchas: Variant sizes and size caps are constants. sharp must stay in serverExternalPackages and the Docker image must include its native binary.
- Tests and evidence: tests/unit/assets (5 files).
- Scores: reuse 4, maturity 4, coupling low, effort M

### ai-inference-client-guardrails (LLM inference client with kill switch, typed unavailability, timeouts and PII-safe tracing)

- Summary: createInferenceClient never throws and returns a discriminated {available:false, reason} (driver_local, disabled, not_configured, timeout, rate_limited, provider_error, empty_response, invalid_output, refused); the local driver is checked first at zero cost; the ai_assists_enabled kill switch is read lazily and a read failure means OFF; 15 s timeout, 2 attempts with 300 ms delay only for retryable errors, temperature 0; Bedrock via Converse API with lazy SDK import and instance-role credentials, Sarvam via OpenAI-shaped fetch; Langfuse tracing via plain fetch with input stored only as a SHA-256 hash plus length.
- Paths: `src/lib/ai/client.ts`, `src/lib/ai/types.ts`, `src/lib/ai/drivers/bedrock.ts`, `src/lib/ai/drivers/sarvam.ts`, `src/lib/ai/drivers/local.ts`, `src/lib/ai/trace.ts`, `src/lib/ai/json.ts`, `src/lib/ai/index.ts`, `tests/unit/ai/`
- Interface: createInferenceClient(), client.complete({system, user, ...}), aiStatus(), parseJsonObject (first balanced object, strips fences), flushTraces().
- External deps and env var names: @aws-sdk/client-bedrock-runtime; AI_DRIVER; BEDROCK_REGION; BEDROCK_MODEL_ID; SARVAM_API_KEY; SARVAM_BASE_URL; SARVAM_MODEL_ID; LANGFUSE_PUBLIC_KEY; LANGFUSE_SECRET_KEY; LANGFUSE_HOST
- Parameterise and gotchas: Default BEDROCK_MODEL_ID is a pinned Claude Sonnet 4.5 APAC inference profile; change per account. Consider adding an Anthropic-direct driver; the interface already allows it.
- Tests and evidence: tests/unit/ai (11 files); AI never decides, sends, merges or writes contact data, every path degrades to manual entry.
- Scores: reuse 5, maturity 4, coupling low, effort M

### ai-grounding-no-invented-facts (Grounded AI extraction and invented-fact checker)

- Summary: Extraction output must pass a strict zod schema and a grounding pass: every value needs a verbatim evidence quote present in the source and derivable from it, dropped values are reported in meta.dropped. Draft copy is allowed only for approved items, strict schema, 40-600 chars, and runs checkNoInventedFacts (entities, numbers, dates, URLs, emails versus source; recombination counts as a violation) at runtime, not just in evals.
- Paths: `src/lib/ai/extract-fields.ts`, `src/lib/ai/draft-copy.ts`, `src/lib/ai/merge-explain.ts`, `src/lib/ai/checks/no-invented-facts.ts`, `src/lib/ai/branches.ts`, `src/lib/ai/dates.ts`, `src/lib/ai/text.ts`
- Interface: extractFields(text), draftCopy(submission), explainMerge(pair), checkNoInventedFacts(source, draft).
- External deps and env var names: none
- Parameterise and gotchas: INSTITUTION_TERMS exemptions and branch/date vocab are domain-specific; the grounding method and checker are generic.
- Tests and evidence: tests/unit/ai (11 files); evals gate 100 percent no-invented-facts on 50 golden items.
- Scores: reuse 4, maturity 4, coupling medium, effort M

### ai-eval-gates-harness (AI eval harness with golden sets, validated loader and honest CI gate)

- Summary: Golden sets (field extraction 100 items F1 >= 0.90, merge pairs 200 pairs precision >= 0.95 with a recall guard, draft copy 50 items 100 percent no invented facts); load.ts validates golden files before scoring; exit codes 0 pass or skipped, 1 gate failed, 2 untrustworthy; MAX_UNAVAILABLE_SHARE check; CI eval job has three outcomes (real scores, explicit AI_GATES_WAIVED repo variable with a warning, or fail) after the first version ran with the local driver and reported green without gating.
- Paths: `evals/run-evals.ts`, `evals/suites.ts`, `evals/scoring.ts`, `evals/load.ts`, `evals/types.ts`, `evals/golden/`, `evals/README.md`, `.github/workflows/ci.yml`
- Interface: npm run evals; exit-code contract; suites.ts registry.
- External deps and env var names: AWS_ACCESS_KEY_ID; SARVAM_API_KEY; AI_GATES_WAIVED (GitHub repo variable)
- Parameterise and gotchas: Replace golden sets and thresholds; keep the validate-before-score step and the 3-outcome CI job.
- Tests and evidence: AUDIT lesson on 'green but never gated'; promptfoo.yaml and promptfoo-tests.mjs exist but the promptfoo package is not installed (delete or install).
- Scores: reuse 4, maturity 3, coupling medium, effort M

### csv-import-engine (Resumable CSV import engine with per-row transactions, provenance and reconciliation report)

- Summary: Encoding detection (UTF-8, BOM, UTF-16 LE/BE, windows-1252), delimiter sniffing, ragged rows, title rows above the header, duplicate headers and incremental iteration over papaparse batches; the engine runs as a background job, every row in its own transaction inside its own try/catch so one bad row cannot abort a 50,000-row import, outcomes matched/new/ambiguous/conflicting/errored, per-field provenance rows, conflicts recorded with both sides and never silently applied.
- Paths: `src/lib/csv/parse.ts`, `src/lib/csv/index.ts`, `src/lib/imports/process.ts`, `src/lib/imports/mapping.ts`, `src/lib/imports/conflicts.ts`, `src/lib/imports/fields.ts`, `src/lib/imports/file-rules.ts`, `src/lib/imports/report.ts`, `src/lib/imports/upload.ts`, `src/lib/imports/jobs.ts`, `src/server/actions/imports.ts`, `tests/unit/imports/`
- Interface: decodeCsv, inspectCsv, iterateCsvRows, countDataRows; processImport(runId); decodeMapping/mapRow; ROW_OUTCOMES.
- External deps and env var names: papaparse ^5.4.1; pg-boss job process-import
- Parameterise and gotchas: src/lib/csv is generic and reusable on its own (effort S). The engine in imports/ is welded to the alumnus roster, identity scorer and Vaave read-only rule; extract the row-transaction + outcome + provenance skeleton.
- Tests and evidence: tests/unit/imports (5 files), e2e acceptance/import-dedupe.spec.ts, 50,000-row perf suite. Open: report undercounts ambiguous rows that create records (D16), absorb path writes no merge_log (D17).
- Scores: reuse 4, maturity 4, coupling high, effort L

### csv-export-safe (Safe CSV export (formula-injection neutralised, BOM, streaming))

- Summary: Hand-written CSV writer that neutralises cells starting with = + - @ tab or CR, emits CRLF and a UTF-8 BOM for Excel, streams via ReadableStream, no-store response helper with exportFilename().
- Paths: `src/lib/export/csv.ts`, `src/lib/export/columns.ts`, `tests/unit/export/`
- Interface: csvStream, csvResponse, exportFilename, column definitions.
- External deps and env var names: none
- Parameterise and gotchas: Filename prefix is hard-coded 'nitkaa-'; make it a parameter. Gate behind an export permission (viewer cannot export, DECISIONS section 5).
- Tests and evidence: tests/unit/export.
- Scores: reuse 5, maturity 4, coupling low, effort S

### enrichment-waterfall-ledger (Paid enrichment waterfall with cost ledger, monthly cap and provider interface)

- Summary: Provider interface with outcomes hit/miss/unavailable/error and normalised confidence; waterfall runs providers in a settings-defined order, short-circuits when a verified email within the recency window exists, checks the monthly USD cap before every paid call and writes every attempt including misses through a single ledger writer; kill switch enrichment_enabled default OFF; cost per verified contact computed from the ledger.
- Paths: `src/lib/enrichment/providers/types.ts`, `src/lib/enrichment/providers/apollo.ts`, `src/lib/enrichment/providers/pdl.ts`, `src/lib/enrichment/providers/lusha.ts`, `src/lib/enrichment/waterfall.ts`, `src/lib/enrichment/ledger.ts`, `src/lib/enrichment/spend.ts`, `src/lib/enrichment/pricing.ts`, `src/lib/enrichment/pilot.ts`, `src/lib/enrichment/batch.ts`, `src/lib/enrichment/runs.ts`, `src/lib/enrichment/alerts.ts`, `src/lib/enrichment/jobs.ts`, `src/server/actions/enrichment.ts`
- Interface: EnrichmentProvider {id, availability(), lookup()}, runWaterfall, ledger insert, spend summary.
- External deps and env var names: APOLLO_API_KEY; PDL_API_KEY; LUSHA_API_KEY; enrichment_enabled; enrichment_monthly_cap_usd; enrichment_acceptance_threshold; enrichment_recency_months; enrichment_provider_order
- Parameterise and gotchas: Provider list and the 'verified contact' definition are alumni-specific; the cap-before-every-call plus ledger-every-attempt discipline is the portable part.
- Tests and evidence: tests/unit/enrichment (6 files). AUDIT D20: the phase gate was green on an empty pilot (guard on spendUsd===0).
- Scores: reuse 3, maturity 4, coupling medium, effort L

### contact-verification-contract (Contact verification contract (email and phone) with status that only verification can set)

- Summary: EmailVerifier (NeverBounce, ZeroBounce) and PhoneValidator (Twilio Lookup) interfaces returning vendor-neutral verdicts (deliverable/undeliverable/inconclusive) with cost; rule that unverified is the only status a new address may be written with, valid is reachable only through nextStatus(), and nothing ever deletes a contact point (a failed address becomes evidence).
- Paths: `src/lib/verification/types.ts`, `src/lib/verification/email.ts`, `src/lib/verification/phone.ts`, `src/lib/verification/index.ts`
- Interface: EmailVerifier.check(address, signal), PhoneValidator.lookup(number, defaultCountry, signal), nextStatus().
- External deps and env var names: NEVERBOUNCE_API_KEY; ZEROBOUNCE_API_KEY; TWILIO_ACCOUNT_SID; TWILIO_AUTH_TOKEN
- Parameterise and gotchas: Provider set; contact_point status enum is in src/db/schema/roster.ts.
- Tests and evidence: tests/unit/enrichment and tests/unit/adapters; D2 'sendable if ANY row valid' bug fixed.
- Scores: reuse 3, maturity 4, coupling medium, effort M

### identity-resolution-dedupe (Probabilistic identity resolution: blocking, token scorer, merge and unmerge snapshots)

- Summary: In-process TypeScript scorer (Splink was dropped to keep a single container) with blocking on (batch year, branch), thresholds auto-merge 0.92 / review 0.75, evidence floors and caps, merge_log snapshots enabling unmerge that restores a field only if the merge's own value still stands, suppression and contact-point carry-over. Weights hand-tuned on a 200-pair golden set.
- Paths: `src/lib/identity/score.ts`, `src/lib/identity/blocking.ts`, `src/lib/identity/normalise.ts`, `src/lib/identity/roll-number.ts`, `src/lib/identity/merge.ts`, `src/lib/identity/reconcile.ts`, `src/lib/identity/duplicate-lookup.ts`, `src/lib/identity/index.ts`, `evals/golden/merge-pairs.json`, `tests/unit/identity/`
- Interface: scorePair(a, b, tf), normaliseName, parseRollNumber/normaliseRollNumber, mergeRecords/unmerge, AUTO_MERGE_THRESHOLD, REVIEW_THRESHOLD.
- External deps and env var names: pg_trgm; fuzzystrmatch; unaccent
- Parameterise and gotchas: Name tokens, roll number and branch are NITK-specific; the pipeline shape (normalise, block, score, three-band decision, reversible merge log) generalises to any people or company master data.
- Tests and evidence: tests/unit/identity (11 files), merge-pairs golden set. Open defects D13 (hard non-match on differing roll numbers) and D14; name-only pairs produced false positives in the golden set.
- Scores: reuse 3, maturity 3, coupling high, effort L

### action-result-withaction (Server action result contract and withAction wrapper)

- Summary: ActionResult<T> = {ok:true,data} | {ok:false,error,field?}; withAction(body) converts AuthError and zod errors into field-level results, logs unexpected errors with a reference code and never sends a stack to the browser, and re-throws NEXT_REDIRECT and NEXT_NOT_FOUND control flow. Convention: every action starts with requirePermission then zod .parse; parse booleans strictly (z.coerce.boolean treats 'false' as true).
- Paths: `src/server/actions/types.ts`, `src/lib/utils.ts`
- Interface: ok(), fail(), ActionError, fromAuthError, toActionResult, withAction.
- External deps and env var names: none
- Parameterise and gotchas: None needed beyond error-copy tone.
- Tests and evidence: tests/e2e/security/server-actions.spec.ts; used by all of src/server/actions (10 files).
- Scores: reuse 5, maturity 4, coupling low, effort S

### public-form-resilience (Login-free public form pattern: no-JS echo, outage copy, intake pause, token-overrides-post)

- Summary: A server action shaped for useActionState that works with JavaScript off and echoes everything typed on failure; classifies database-unavailable errors by code (ECONNREFUSED, 57P01, 57P03, 53300 and others) and shows 'we are back shortly' copy instead of a stack; INTAKE_PAUSED read straight from process.env so the kill switch works when Postgres is down; per-address rate limit; a personalised token overrides posted chapter, batch and branch; deliberately no honeypot (autofill risk).
- Paths: `src/server/actions/public.ts`, `src/app/(public)/submit/`, `src/app/(public)/status/`, `src/lib/submissions/create.ts`, `src/lib/env.ts`, `tests/unit/public/`, `tests/e2e/public/`, `tests/e2e/security/public-intake.spec.ts`
- Interface: submitAction(prev, formData) -> SubmitState; isDatabaseUnavailable(err).
- External deps and env var names: INTAKE_PAUSED; TRUSTED_PROXY_HOPS
- Parameterise and gotchas: ECHOED_FIELDS list and copy. Consent handling lesson: store three-valued consent and word the event honestly when no tick was captured.
- Tests and evidence: tests/unit/public (11 files), e2e public specs, mobile Pixel 5 project and axe checks.
- Scores: reuse 4, maturity 4, coupling medium, effort M

### sentry-and-security-headers (Optional Sentry instrumentation and baseline security headers)

- Summary: Sentry initialised only when SENTRY_DSN is set (traces 0.1, sendDefaultPii false, nodejs and edge, onRequestError); next.config.ts sets nosniff, strict-origin-when-cross-origin, X-Frame-Options DENY, no X-Powered-By, serverActions body limit 25 MB and lists pg-boss, postgres and sharp as serverExternalPackages.
- Paths: `instrumentation.ts`, `next.config.ts`, `src/app/robots.ts`
- Interface: register() in instrumentation.ts.
- External deps and env var names: @sentry/nextjs; SENTRY_DSN; NEXT_PUBLIC_SENTRY_DSN
- Parameterise and gotchas: Add a Content-Security-Policy; this repo has none.
- Tests and evidence: No test of Sentry wiring; headers asserted indirectly. No CSP, no HSTS set in app code (platform proxy may add HSTS).
- Scores: reuse 5, maturity 3, coupling low, effort S

### docker-railway-deploy-kit (Docker, compose and Railway three-service deploy kit)

- Summary: 3-stage node:22-bookworm-slim image (deps, builder, runner; npm prune --omit=dev; non-root uid 1001; HEALTHCHECK curl /robots.txt; tsx kept as runtime dep); compose with db (postgres:16), one-shot migrate, web, worker, cron; Railway: one config file per service (web has preDeployCommand npm run db:setup so migrations run once per deploy, worker and cron are start-command-only with ON_FAILURE restart), healthcheckPath /robots.txt, timeout 300.
- Paths: `Dockerfile`, `docker-compose.yml`, `railway.json`, `railway.worker.json`, `railway.cron.json`, `.dockerignore`, `docs/OPERATIONS.md`
- Interface: npm run start, worker, cron, db:setup.
- External deps and env var names: PORT; DATABASE_URL; CRON_SECRET; APP_URL; POSTGRES_PASSWORD (compose, dev default)
- Parameterise and gotchas: next start must not pin -p 3000 (Railway assigns PORT); compose default POSTGRES_PASSWORD is a dev placeholder; a repo-root railway.json applies to every service built from it hence three files; managed Postgres must allow CREATE EXTENSION; local storage is ephemeral.
- Tests and evidence: The Docker image build could not be verified in the original sandbox (Docker Hub rate limit, npm 'Exit handler never called'); Railway notes in OPERATIONS.md come from actual deploy attempts.
- Scores: reuse 5, maturity 3, coupling low, effort M

### ci-pipeline-github-actions (GitHub Actions pipeline: fresh-clone tree check, verify, evals, e2e, perf)

- Summary: Five jobs: fresh-clone (check:tree: git check-ignore --no-index across src/tests/evals/scripts/docs/.github plus on-disk-vs-tracked), verify (postgres:16 service, npm ci, create test DB, db:migrate x2, db:seed x2, format:check, typecheck, lint, vitest, test:perf at PERF_COUNT=50000, build), evals (3 outcomes), e2e (Playwright chromium against a production build, uploads report and a11y measurements).
- Paths: `.github/workflows/ci.yml`, `scripts/check-tracked-tree.mjs`, `playwright.config.ts`, `vitest.config.ts`
- Interface: npm run check:tree, typecheck, lint, format:check, test, test:perf, test:e2e, build.
- External deps and env var names: GitHub secrets AWS_ACCESS_KEY_ID, SARVAM_API_KEY; GitHub variable AI_GATES_WAIVED
- Parameterise and gotchas: Drop the evals job if no AI; keep fresh-clone first, it catches unanchored .gitignore patterns that swallow source.
- Tests and evidence: Each step exists because an audit found its absence (D0 ignored src/lib/storage; perf suites never ran; format:check missing).
- Scores: reuse 5, maturity 4, coupling low, effort S

### test-harness-real-db (Test harness: real Postgres, helpers, e2e auth fixture, a11y and perf suites)

- Summary: Vitest in singleFork against a real Postgres (global-setup fails with one actionable message if pg_trgm is missing; setup forces local drivers and a test CRON_SECRET; 'server-only' aliased to a stub; resetDb truncates mutable tables; factories makeUser/makeSubmission/makeAlumnus/makeContactPoint). Playwright projects desktop, mobile (Pixel 5 for public/*), a11y; signIn(context, role) mints a session row and sets the cookie directly; axe suites; perf suites gated by RUN_PERF with PERF_COUNT. Every FR gets a test whose name cites it.
- Paths: `vitest.config.ts`, `tests/unit/setup.ts`, `tests/unit/global-setup.ts`, `tests/unit/helpers.ts`, `tests/unit/stubs/`, `tests/e2e/fixtures/`, `tests/a11y/`, `tests/unit/perf/`, `scripts/seed-perf.ts`, `playwright.config.ts`
- Interface: resetDb(), ensureReferenceData(), makeX() factories, signIn(context, role, opts).
- External deps and env var names: TEST_DATABASE_URL; E2E_DATABASE_URL; E2E_BASE_URL; E2E_PORT; RUN_PERF; PERF_COUNT
- Parameterise and gotchas: Table truncate list and factories. Assert values not headers; check axe rules 'passed' not just 'no violations'.
- Tests and evidence: 136 test files, about 1,881 it/test occurrences, docs report 1,985 passing and 11 skipped. Lessons: one runner per database, vitest does not typecheck, several tests were vacuous until the audit.
- Scores: reuse 5, maturity 4, coupling low, effort M

### dev-process-conventions (Build contract, deviation log, audit-with-remediation, ops runbook)

- Summary: A code contract (permission first, zod parse, scope inside SQL, transactions for multi-table writes, no SELECT * of 50k rows, tokens-only colours, adapters with local twins, FR-n named tests, comments explain why and cite the requirement, no any), a numbered deviation log (13 entries) recording every place the build departs from the PRD, two handover audits with severity-ranked defects and remediation boxes, and an operations runbook. No CLAUDE.md or AGENTS.md exists.
- Paths: `docs/BUILD-CONVENTIONS.md`, `docs/DECISIONS.md`, `docs/OPERATIONS.md`, `docs/AUDIT.md`, `docs/AUDIT-2.md`, `docs/ACCESSIBILITY.md`, `README.md`
- Interface: Markdown documents; the rule 'a feature not in the PRD does not get built without a conversation'.
- External deps and env var names: none
- Parameterise and gotchas: Convert BUILD-CONVENTIONS into a CLAUDE.md for every Foundry app and keep an AUDIT template with a remediation box per finding.
- Tests and evidence: AUDIT.md (83 KB, D0-D29) and AUDIT-2.md (52 KB, D1-D24) show the process working.
- Scores: reuse 5, maturity 4, coupling low, effort S

### submission-intake-review-queue (Public intake to review queue to decision to notify workflow)

- Summary: Content moderation pipeline: login-free submission with reference code and consent, dedupe by normalised headline trigram, assignment, SLA warn and overdue flagging (submission_sla_days 5, submission_warn_days 3), second-reviewer rule for sensitive types, chapter-scope approval, decision with outbox notification to the submitter, info-request link. Pattern generalises to any 'inbound item reviewed by staff' app.
- Paths: `src/lib/submissions/`, `src/server/actions/submissions.ts`, `src/app/(app)/queue/`, `src/components/queue/`, `tests/unit/queue/`, `tests/unit/submissions/`, `tests/e2e/acceptance/decisions.spec.ts`
- Interface: createSubmission, transitionSubmission, queries/filters, overdue digest job.
- External deps and env var names: none
- Parameterise and gotchas: Heavily NITK/news specific; reuse the skeleton via the state-machine, outbox and token modules rather than copying this directory.
- Tests and evidence: tests/unit/queue (10), submissions (9), merge-review; e2e decisions spec.
- Scores: reuse 3, maturity 4, coupling high, effort L

### coverage-contactability-metrics (Materialised contactability ladder and coverage grid)

- Summary: Four-state ladder (unknown, identified, reachable, reached) materialised nightly onto the record so the coverage grid is one grouped aggregate (under 1.5 s at 50,000 rows); 'delivered' deliberately has no touchpoint kind so deliveries cannot count as being reached. Lesson: materialised value versus live count disagreed on four screens (D18).
- Paths: `src/lib/coverage/contactability.ts`, `src/lib/coverage/grid.ts`, `src/app/(app)/coverage/`, `src/components/coverage/`, `tests/unit/coverage/`
- Interface: recomputeContactability(), coverage grid query, reached_window_months setting.
- External deps and env var names: cron task contactability 03:30 IST
- Parameterise and gotchas: Domain-specific; reuse the idea of materialise-then-aggregate with an enum that makes the wrong metric unrepresentable.
- Tests and evidence: tests/unit/coverage and coverage-ui (7 files); only file headers and the grid query were read, not the full implementation.
- Scores: reuse 2, maturity 3, coupling high, effort M

## Not reusable

| Area | Why |
|---|---|
| Alumni roll-number, branch and batch model (`src/lib/identity/roll-number.ts`, `src/lib/reference-data.ts`, seeded branches and chapters) | NITK-specific vocabulary and seed data. |
| Vaave one-way sync rule and read-only Vaave fields | Specific to this association's portal relationship. |
| FR-n and PRD-section trace in test names and comments | Process pattern is reusable, content is not. |
| Obituary dual-review rule, chapter approval, news submission types | Content Desk domain policy. |
| Coverage grid denominators and contactability ladder (`src/lib/coverage/*`, `reached_window_months`) | Alumni outreach metric; only the materialise-then-aggregate idea transfers. |
| Enrichment provider specifics (Apollo, PDL, Lusha credit pricing in `pricing.ts`, `pilot.ts` phase gate) | Vendor and cost model specific; keep the waterfall and ledger discipline. |
| IST scheduling constants (fixed +5:30, 03:30 and 04:00) | Regional; parameterise. |
| `INSTITUTION_TERMS`, branch and date vocabulary in `src/lib/ai/{branches,dates,text}.ts` and the golden sets | Domain vocabulary. |
| Everything under `src/components/*` (queue, merge-review, campaigns, batches, roster, settings, enrichment, coverage, imports, dashboard, assets, public, app-shell) | Feature UI for this domain; belongs to the design lens. `src/components/ui` (15 files) is the portable primitive set. |
| `src/app/(app)` pages (77 files) | Screens for this domain. |
| Splink replacement (hand-tuned scorer weights on 200 pairs) | Tuned to one dataset. |

## Risks and secrets hygiene

- **No committed secrets found.** A `git grep` for AWS access key, `sk-`, PEM private key, Slack and GitHub token patterns returned nothing; no `.env`, `.pem` or `.key` file is tracked; AUDIT.md reports all 619 blobs across 25 commits were enumerated with none found. The only credential-like literals are dev placeholders (listed in `secrets_found`): the database URL `nitkaa:nitkaa@127.0.0.1` default in `src/lib/env.ts`, `src/db/migrate.ts` and `drizzle.config.ts`, the compose `POSTGRES_PASSWORD` fallback, and throwaway test secrets in CI and test setup. `src/lib/cron/secret.ts` contains a blocklist of published placeholder secrets (not a secret).
- **Dev DB default is silently usable in production** if `DATABASE_URL` is unset in `migrate.ts` / `drizzle.config.ts` (they read `process.env` directly). Route through `env()` and fail in production.
- **`AUTH_DISABLED` has no production refusal** in `env.ts` (open per AUDIT-2). A Foundry template must throw at boot.
- **`SES_TOPIC_ARN` is read outside the zod schema** (`src/lib/outreach/sns.ts`), as are `INTAKE_PAUSED` (intentional) and middleware's `AUTH_DISABLED` (edge runtime).
- **Bulk-send domain guard hole**: `MAIL_ROOT_DOMAIN` is not checked for being a registrable domain (AUDIT section 8).
- **In-memory rate limiter** is per process; wrong if more than one web instance runs.
- **Audit trail**: trigger can be disabled by the table owner and TRUNCATE is not blocked; use a least-privilege DB role in production.
- **No Content-Security-Policy** header and no HSTS in app code.
- **`tsx` as a production dependency** widens the runtime image; accepted trade-off for running worker and cron from source.
- **Docker image never built in the original sandbox**; first real build may surface issues.
- **Time zones**: internal formatters pin no `timeZone` and working-day math uses UTC (AUDIT D19, open).
- **Open correctness items worth knowing before reusing**: D13 (hard non-match at score 0 for differing roll numbers), D16 (import report undercounts ambiguous rows that create records), D17 (importer absorb path writes no `merge_log`), D29 (second-reviewer rule checks only a distinct id), `promptfoo` config without the package.
- **PII**: roster holds personal contact data; AI traces store hashes only, `sendDefaultPii` false for Sentry, files route returns 404 on unauthorised keys.

## Coverage

Read in full or near full: README.md, docs/BUILD-CONVENTIONS.md, DECISIONS.md, OPERATIONS.md, AUDIT.md, AUDIT-2.md, evals/README.md, package.json, .env.example (names only), Dockerfile, docker-compose.yml, railway*.json, `.github/workflows/ci.yml`, playwright/vitest/next/drizzle configs, `instrumentation.ts`, `scripts/*`, `src/lib/env.ts`, middleware, `src/lib/auth/*`, `tokens.ts`, `net/client-address.ts`, `assets/rate-limit.ts`, `settings*.ts`, `src/server/actions/types.ts` and the head of `public.ts`, `src/lib/jobs/*`, `src/lib/cron/*`, `api/cron`, `api/webhooks/ses`, the head of `api/files`, `src/lib/email/*`, `outreach/{sns,rates,warming}.ts` and heads of `send.ts` and `unsubscribe.ts`, `src/lib/storage/*`, `src/lib/ai/*` (client, types, trace, drivers, extract-fields, draft-copy, checks), `notifications/dispatch.ts`, `submissions/{state-machine,transition}.ts` and head of `prefill-token.ts`, `export/csv.ts`, `csv/parse.ts`, head of `imports/process.ts`, `verification/types.ts`, enrichment waterfall, ledger, spend and provider types, heads of `coverage/{contactability,grid}.ts`, `src/db/index.ts`, `migrate.ts`, migrations 0000-0003, `src/db/schema/*`, `tests/unit/{helpers,setup,global-setup}.ts`, `tests/e2e/fixtures/auth.ts`.

Skimmed or named only: `src/lib/identity/*` bodies (score.ts 1,165 lines, merge.ts 774, reconcile.ts 525, roll-number.ts 393), `src/lib/imports/*` beyond the head of process.ts, `outreach/{segment,campaigns,events,alerts}.ts`, `submissions/{create,queries,overdue,dedupe,annotate,info-*}.ts`, `src/lib/roster/*`, `src/lib/reference-data.ts`, other `src/server/actions/*`, `evals/golden/*.json`, bodies of the 136 test files (counted, names inspected only), `tests/a11y` and e2e spec bodies, `docs/ACCESSIBILITY.md` beyond line 120.

Skipped deliberately: binaries, lockfile, node_modules, build output; `src/components/*` and `src/app/(app)` pages as visual or domain UI (belongs to the design lens). Nothing in the nitksaa repository was modified.

Directory accounting from `git ls-files | cut -d/ -f1-3 | sort | uniq -c | sort -rn | head -60` (every entry is covered by an inventory module or named above):

| Directory (files) | Covered by |
|---|---|
| src/app/(app) (77) | skipped, domain UI; guards covered by rbac-permission-matrix-scoped-access |
| src/lib/enrichment (16) | enrichment-waterfall-ledger |
| src/components/queue (16) | skipped, UI (submission-intake-review-queue for logic) |
| src/lib/submissions (15) | state-machine-with-db-checks, scoped-access-token-store, submission-intake-review-queue |
| src/lib/ai (15) | ai-inference-client-guardrails, ai-grounding-no-invented-facts |
| src/components/ui (15) | skipped, design primitives (design lens) |
| src/components/merge-review, campaigns, batches (15 each) | skipped, UI |
| src/lib/email (14) | email-adapter-ses-local, bulk-send-guardrails |
| tests/unit/outreach (13) | evidence for email, bulk-send, sns |
| src/lib/outreach (12) | bulk-send-guardrails, ses-sns-webhook-ingest |
| tests/unit/public (11), identity (11), ai (11) | evidence for public-form-resilience, identity-resolution-dedupe, ai modules |
| src/lib/assets (11) | image-upload-pipeline, public-rate-limit-client-ip |
| src/components/settings, roster, public, enrichment (11 each) | skipped, UI |
| tests/unit/queue (10), adapters (10) | evidence for state machine, adapter pattern, jobs |
| src/server/actions (10) | action-result-withaction plus per-domain actions named in modules |
| src/components/app-shell (10) | skipped, UI |
| src/app/(public) (10) | public-form-resilience, scoped-access-token-store |
| tests/unit/submissions, merge-review, batches (9 each) | evidence |
| src/lib/imports (9) | csv-import-engine |
| src/components/coverage (9), imports (8), dashboard (8), assets (7) | skipped, UI |
| src/lib/identity (8) | identity-resolution-dedupe |
| tests/unit/settings, dashboard, coverage-ui (7 each) | evidence (settings) / skipped (UI tests) |
| src/lib/storage (7) | object-storage-adapter |
| tests/unit/enrichment (6), auth (6), tests/e2e/security (6) | evidence |
| src/lib/jobs (6) | job-queue-pgboss-inline-fallback |
| src/db/schema (6), src/db/migrations (6) | drizzle-postgres-foundation, immutable-audit-trail |
| src/app/(auth) (6) | magic-link-auth-sessions |
| tests/unit/imports (5), assets (5), tests/e2e/fixtures (5) | evidence |
| src/app/api (5) | cron-endpoint-scheduler, ses-sns-webhook-ingest, object-storage-adapter, image-upload-pipeline |
| tests/e2e/acceptance (4) | evidence |
| src/lib/verification (4) | contact-verification-contract |
| src/lib/auth (4) | magic-link-auth-sessions, rbac-permission-matrix-scoped-access |
| src/app/b (4) | scoped-access-token-store |
| src/lib/notifications (3) | transactional-outbox-notifications |
| tests/unit/config (2), tests/e2e/public (2) | evidence |
| src/lib/roster (2) | named only (roster queries and filters, domain) |
| src/lib/export (2), src/lib/csv (2), src/lib/cron (2) | csv-export-safe, csv-import-engine, cron-endpoint-scheduler |
