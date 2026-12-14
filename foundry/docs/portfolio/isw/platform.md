# isw - platform lens survey

Repo: `isw` (ISW OS), read from `/home/user/isw`. Lens: PLATFORM (everything that is not visual design). No file in the repo was modified. No secret value appears in this report; only environment variable NAMES are listed.

## Overview

ISW OS is the operating system for India Startup Week (ISW) and the ISW Club. It is built by Nikhil (Merako Media) for O3 Events & Entertainment Media Pvt Ltd. The product owner is non-technical, which shapes the repo: a 1,196-line runbook, plain-language failure messages, a staff guide inside the app, and a preflight command that tells the operator exactly what to set.

- Purpose: run a conference programme end to end. Seasons and Editions (formats FLAGSHIP, SUMMIT, IGNITE, GLOBAL_CONNECT; lifecycle ANNOUNCE, SELL, LIVE, ARCHIVE; pods A and B), sponsorship CRM and finance, ticketing and check-in, startups and Fund Connect investor meetings, awards and jury, exhibitors and lead scans, a paid Club membership with a member card, a 30-day city playbook with gates, comms (WhatsApp, email, calls), automations, vendors and procurement, and 11 AI features. The public website reads from the same platform through a signed API.
- Users: internal staff in 13 roles (Super Admin, Partnerships, Producer, Community, Finance, Marketing, Volunteer, City Partner, Jury, Investor, Sponsor Contact, Delegate, Booth Staff), plus token-link visitors (delegates, investors, sponsors, exhibitors) and Club members. Single tenant. No customer-facing AI.
- Status: PRD v2 (11 Sep 2026, 879 lines) is built in full. Phase discipline was explicitly dropped (ADR 0009), so M10 programme, M11 exhibitors, M12 automations, M13 vendors and all 11 AI features exist. Launch-hardening packages P1-P11, the public site and the member card are merged. A live Railway demo runs on demo data. No real provider credentials exist yet (email, WhatsApp, payments, AI, storage, Sentry), which is intentional. `DISABLE_AUTH=true` is still ON in the live demo by owner decision.
- Size: 1,502 tracked files, roughly 211k lines of TypeScript, TSX, SQL and CSS. `apps/web` is about 147k lines (955 files, 108 pages, about 75 route handlers), `apps/site` 22.8k, `apps/club` 17.7k, `packages/db` 10.4k, `packages/metrics` 5.4k, `packages/ui` 2.8k, `packages/ai` 2.6k, `apps/worker` 0.75k. The Prisma schema is 2,874 lines with 91 models and 63 enums and 34 migration folders.
- Deploy target: Railway (services web, club, worker, site, Postgres, Redis). Three standalone cron services were planned (run-automations, run-sequences, send-digests). No `railway.json` and no Dockerfile are committed on purpose.
- Domain vocabulary: Season, Edition, Organisation, Person, Deal (TARGET, PIPELINE, VERBAL, LOI, SIGNED, LOST), Deliverable, Invoice and Payment (40/40/20 schedule, 18 percent GST, export of service), BudgetLine, TicketType, Order, Registration (qrToken, badge, check-in), Startup, Fund Connect (investor slots, meetings), Pitch application, Awards (nomination, jury, append-only JuryScore, audit pack), Exhibitor and LeadScan, Membership and MembershipEvent, MemberCard, ClubPartner and ClubOffer, PlaybookTask (gates, waivers, T+1/T+3/T+5 escalation), Message, Thread, CallLog, Sequence, AutomationRule, AiRun, AuditLog.
- Dev-process note: there is no CLAUDE.md, AGENTS.md, gemini.md, findings.md, progress.md or task plan file in the repo. The author's rules live in `docs/launch-hardening-rules.md`, `docs/decisions/` (16 ADRs), PRD section 16 and ESLint rules.

## Stack

| Layer | Choice (versions from package.json) |
| --- | --- |
| Monorepo | pnpm 10.33.0 workspaces (`apps/*`, `packages/*`), Node >=20 (CI and `.nvmrc` use 22), `shamefully-hoist=true` |
| Language | TypeScript ^5.7.3, `tsconfig.base.json` strict, noUncheckedIndexedAccess, Bundler resolution |
| Web | Next.js ^15.5.27 App Router, React ^19, server actions, `experimental.authInterrupts` for `forbidden()` |
| Auth | next-auth 5.0.0-beta.32, @auth/prisma-adapter 2.11.3 |
| Database | PostgreSQL 16, Prisma ^6.5.0 (91 models, 63 enums, 34 migrations, `migration_lock.toml`) |
| Validation and client data | zod ^3.24.1, react-hook-form ^7.54.2, @tanstack/react-query ^5.62.11, @tanstack/react-table ^8.20.6, recharts ^2.15.0, cmdk ^1.0.4, sonner ^1.7.1, papaparse, qrcode, barcode-detector ^3.2.2 |
| Queue | bullmq ^5.34.4 on ioredis ^5.4.2 (worker app only) |
| Mail | nodemailer ^6.9.16 (only as an Auth.js shape); Resend through raw fetch |
| AI | @anthropic-ai/sdk ^0.125.0; default models `claude-sonnet-5` (full) and `claude-haiku-4-5` (cheap), env overridable |
| Observability | @sentry/nextjs ^10.75.0 |
| Dates | date-fns ^4.1.0, date-fns-tz ^3.2.0 |
| Storage | hand-signed S3-compatible client in the app; @aws-sdk/client-s3 ^3.1134.0 only in the backup script |
| PDF and images | playwright-core headless Chromium (ADR 0005) |
| Styling and UI | Tailwind ^3.4.17 + tailwindcss-animate, Radix UI, class-variance-authority, tailwind-merge, lucide-react ^0.469.0, framer-motion ^13.4.0 (club only) |
| Test | Playwright ^1.49.1 + @axe-core/playwright ^4.13.0, tsx ^4.19.2, eslint ^9.17. No unit-test runner |
| CI and deploy | GitHub Actions (`.github/workflows/ci.yml`, never ran), Railway dashboard config |

Workspaces: `apps/web` (`@isw/web`, staff console, port 3000), `apps/club` (`@isw/club`, member app, 3001), `apps/site` (`@isw/site`, public website, 3002, no DB), `apps/worker` (`@isw/worker`, BullMQ and tsx), `packages/db`, `packages/ai`, `packages/ui`, `packages/metrics`.

## Architecture

Three Next.js apps and one worker share four packages.

- `apps/web` is the console and the system of record: pages, server actions, the signed write API (`/api/v1/*`), the public read API (`/api/public/v1/*`), webhooks in (`/api/webhooks/{calls,email,payments,unsubscribe,whatsapp}`), 19 internal job endpoints (`/api/internal/*`), an OIDC provider (`/api/oauth/*`, `/.well-known/openid-configuration`), reports and share cards, uploads, search and the health endpoint.
- `apps/club` is a separate member app (ADR 0004) with its own sign-in, join and renew flows, member card, partner desk and legal pages. It talks to the console over OIDC and the signed membership API. Several small libraries are copied rather than shared (config rules, rate limit, payment gateways, signing secret, phone, audit).
- `apps/site` is the public website. It has no database, reads the public API through a zod-typed client, writes forms through the signed API and has its own mock API for tests.
- `apps/worker` consumes the BullMQ `ai-runs` queue. It is not deployed in production yet.
- Shared packages: `@isw/db` (Prisma client, seed, consent ledger, WhatsApp and email send rules, wallet crypto, data protection, pool), `@isw/ai` (runner, prompts, schemas), `@isw/ui` (components, tokens, error helper), `@isw/metrics` (semantic layer).

Design patterns that repeat across the code:

1. Provider abstraction with a `*_PROVIDER` env var: `EMAIL_PROVIDER` (dev, resend), `WHATSAPP_PROVIDER` (dev, cloud-api), `CALLING_PROVIDER` (dev, exotel, twilio), `PAYMENTS_PROVIDER` (dev, razorpay, stripe, auto), `STORAGE_PROVIDER` (dev, r2, s3), `AI_PROVIDER` (dev, anthropic). Outside production the default is `dev`; in production an unset value fails CLOSED with a plain reason, and an explicit `dev` is honoured but fails the preflight.
2. One pure rules function, many surfaces: `evaluateConfig(env, app)` drives the boot log, `/api/health` and `pnpm launch:check`.
3. No scheduler: recurring work is a registry of jobs run by a human from Admin > Operations, by an external caller of `/api/internal/<job>`, or lazily inside requests (health auto-repair, learning refresh). `withClaim` advisory locks make double runs safe.
4. Fail soft on side effects: automations, sends and AI never break the user's own write; every failure becomes a row (`AutomationRun`, `Message` status, `AiRun` needs-review).
5. Append-only records for money, consent, audit, jury scores and membership events; corrections are new rows, not edits.
6. Webhook is truth for payments; the browser redirect is not proof.
7. Metrics are defined once in `packages/metrics` with a description, formula and caveats. No ad-hoc SQL in components.
8. Token links for no-login access (badges, agendas, recaps, surveys, investor and sponsor portals, exhibitor live views, member cards, unsubscribe), signed with HMAC and expiring.

## Data model

Prisma on Postgres 16. Single tenant: there is no `tenantId`. Scope is expressed through `UserRole(editionId?, organisationId?, pod?, expiresAt?)` and per-query scope helpers.

Entity groups (91 models):

- Identity: User, Account, Session, VerificationToken, UserRole.
- Programme structure: Season, Edition, Venue, FormatTemplate, PlaybookTask, ProgrammeTrack, ProgrammeSession, SessionSpeaker, SpeakerProfile, SpeakerTravel, SessionStar, VolunteerShift, MentorProfile, MentorSlot, MentorBooking, Incident, Task, Survey.
- People and organisations: Organisation, Person, Startup, InvestorProfile, Lead.
- Sponsorship and finance: Deal, DealStageHistory, Deliverable, RateCard, Invoice, Payment, BudgetLine, PurchaseOrder, VendorBill, VendorPayment, VendorRateHistory.
- Ticketing: TicketType, Order, Registration, PaymentEvent, ClubCheckout.
- Fund Connect, pitch and awards: FundConnectSlot, FundConnectMeeting, PitchApplication, AwardCategory, Nomination, JuryAssignment, JuryScore, Exhibitor, ExhibitorChecklistItem, LeadScan.
- Club: Membership, MembershipEvent (append-only), MembershipTierPricing, MemberCard, WalletDevice, CardEvent, ClubPartner, ClubOffer, OfferRedemption, MemberNotification, MemberNotificationDelivery, PushSubscription.
- Messaging and consent: MessageTemplate, Message, Thread, CallLog, Sequence, SequenceEnrolment, ConsentRecord (append-only), EmailSuppression.
- Automation and AI: AutomationRule, AutomationRun, AiRun, AiFeatureBudget.
- Platform: AuditLog (append-only), SavedView, ApiKey (hashed), IdempotencyKey, WebhookEndpoint, WebhookDelivery, DataDeletionRequest, WeeklyGrowthSnapshot.
- Website content: WebsitePressItem, WebsiteBlogPost, WebsiteLogo, WebsiteSetting (also used as a key-value store for change stamps and the health throttle slot), WebsiteMedia.

Conventions: integer minor units plus ISO currency for money (32-bit Int, caps near 21.4M INR, known and unresolved); E.164 phones; UTC timestamps; 159 explicit `@@index` or `@@unique` declarations; Postgres advisory locks for concurrency (`pg_try_advisory_xact_lock(hashtext(key))`) rather than extra lock tables; unique indexes for awards integrity are created conditionally and skipped with a NOTICE when duplicates exist so a deploy never wedges.

Migrations: 34 additive folders from `20260913051819_init` to `20261114100000_more_press_coverage`. `packages/db/scripts/guarded-deploy.mjs` blocks pending destructive SQL. Seeding is `packages/db/prisma/seed.ts` (fixed demo staff, jury, editions, partial check-in rate); `scripts/launch-reset.ts` removes demo data.

Known schema notes: `WebhookEndpoint.secret` is stored in plaintext; job runs are AuditLog rows with entityType `ScheduledJob`, not a model; a pending AI run is identified by `latencyMs IS NULL` rather than a PROCESSING status.

## Auth and access model

- Sign-in: Auth.js v5, JWT sessions. Roles are re-read from the database on every request so revoking a role is immediate. There is no open sign-up: only emails that already have a User row can sign in. The first Super Admin is created from `INITIAL_SUPER_ADMIN_EMAIL` inside a serializable transaction. Magic links are sent through the app's own email abstraction and open a confirm page whose button spends the token (mail scanners cannot burn it). Google is optional. A dev-login credentials provider exists in non-production only. Sign-in requests are rate limited (5 per email and 100 per IP per 15 minutes). Sign-in email bodies are redacted in the stored Message.
- `DISABLE_AUTH`: a bypass that signs everyone in as a synthetic SUPER_ADMIN (`disable-auth-bypass@isw.internal`). It is ON in the live demo by owner decision. The repo warns loudly at boot, fails the preflight, documents how to close it and never deletes the synthetic user (audit foreign keys). Result: an unattributed audit window.
- RBAC: 13 roles; `UserRole` grants carry optional edition, organisation, pod and expiry (defaults in `lib/role-expiry.ts`). Guards in `lib/rbac.ts`: `requireRole`, `requireSession`, `requireEditionAccess`, `requireOrganisationAccess`, `hasRole`, `editionScope`, `organisationScope`, `deny()`. A last-Super-Admin guard exists. A ratchet spec fails if any page, server action or route handler lacks a guard (see Testing).
- Token links: 128-bit hex tokens and HMAC-signed expiring links (`PORTAL_LINK_SIGNING_SECRET`). A placeholder or sub-32-character secret counts as NOT SET in production. Investor links are revocable.
- Club SSO: the console is an OIDC provider; the Club app is the relying party.
- Machine access: API keys are hashed and scoped; writes need `x-api-key`, `x-signature` (HMAC-SHA256 of the raw body) and `x-idempotency-key`. Internal jobs need `x-internal-jobs-secret` (constant-time compare). Outbound webhooks are HMAC-signed.
- Partner desks (Club) have no accounts: a key hash is stored and a signed cookie is bound to it; replacing the link revokes every session.

## Integrations

Environment variable NAMES only (from the root `.env.example`, whose values are all blank or commented out).

| Integration | Providers and mode | Env var names |
| --- | --- | --- |
| Email | Resend over fetch, dev default | EMAIL_PROVIDER, RESEND_API_KEY, RESEND_WEBHOOK_SECRET, EMAIL_FROM_TRANSACTIONAL, EMAIL_FROM_MARKETING, SUPPORT_EMAIL |
| WhatsApp | Meta Cloud API templates, dev default | WHATSAPP_PROVIDER, WHATSAPP_ACCESS_TOKEN, WHATSAPP_PHONE_NUMBER_ID, WHATSAPP_APP_SECRET, WHATSAPP_WEBHOOK_VERIFY_TOKEN |
| Calling | Exotel or Twilio | CALLING_PROVIDER, EXOTEL_SID, EXOTEL_API_KEY, EXOTEL_API_TOKEN, EXOTEL_CALLER_ID, EXOTEL_WEBHOOK_TOKEN, TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_CALLER_ID |
| Payments | Razorpay (INR), Stripe (other currencies), auto | PAYMENTS_PROVIDER, RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET, RAZORPAY_WEBHOOK_SECRET, RAZORPAY_API_BASE_URL, STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET, STRIPE_API_BASE_URL, CHECKOUT_ALLOWED_RETURN_ORIGINS |
| Object storage | Cloudflare R2 or S3 | STORAGE_PROVIDER, STORAGE_KEY_PREFIX, R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET, R2_UPLOADS_BUCKET, R2_ENDPOINT, R2_PUBLIC_BASE_URL, S3_ACCESS_KEY_ID, S3_SECRET_ACCESS_KEY, S3_BUCKET, S3_ENDPOINT, S3_REGION, S3_FORCE_PATH_STYLE, S3_PUBLIC_BASE_URL |
| AI | Anthropic | AI_PROVIDER, ANTHROPIC_API_KEY, AI_MODEL_FULL, AI_MODEL_CHEAP, AI_TOOL_CHOICE, AI_REQUEST_TIMEOUT_MS, AI_RUN_STALL_MINUTES |
| Queue | Redis for BullMQ | REDIS_URL, WORKER_SHUTDOWN_GRACE_MS |
| Auth | Auth.js, Google, OIDC to Club | AUTH_SECRET, AUTH_URL, GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, INITIAL_SUPER_ADMIN_EMAIL, OIDC_CLUB_CLIENT_ID, OIDC_CLUB_CLIENT_SECRET, OIDC_CLUB_REDIRECT_URIS |
| Wallet and push | Apple Wallet, Google Wallet, Web Push | APPLE_WALLET_CERT, APPLE_WALLET_KEY, APPLE_WALLET_KEY_PASSPHRASE, APPLE_WALLET_WWDR_CERT, APPLE_WALLET_PASS_TYPE_ID, APPLE_WALLET_TEAM_ID, APPLE_WALLET_ORG_NAME, GOOGLE_WALLET_ISSUER_ID, GOOGLE_WALLET_SERVICE_ACCOUNT_EMAIL, GOOGLE_WALLET_PRIVATE_KEY, GOOGLE_WALLET_CLASS_SUFFIX, WEB_PUSH_VAPID_PUBLIC_KEY, WEB_PUSH_VAPID_PRIVATE_KEY, WEB_PUSH_SUBJECT |
| Observability | Sentry | SENTRY_DSN, NEXT_PUBLIC_SENTRY_DSN, SENTRY_ORG, SENTRY_PROJECT, SENTRY_TRACES_SAMPLE_RATE |
| Public API and website | HMAC API to the site | PUBLIC_API_HMAC_SECRET, ISW_API_URL, ISW_API_KEY, ISW_API_HMAC_SECRET, ISW_PUBLIC_READ_KEY, PUBLIC_API_RATE_LIMIT_PER_MINUTE, PUBLIC_API_IP_CEILING_PER_MINUTE, PUBLIC_READ_RATE_LIMIT_PER_MINUTE, PUBLIC_READ_KEY_RATE_LIMIT_PER_MINUTE, PUBLIC_READ_CACHE_TTL_SECONDS, PUBLIC_API_FANOUT_CONCURRENCY, SITE_BASE_URL, SITE_URL, SITE_REVALIDATE_URL, SITE_REVALIDATE_SECRET, CLUB_BASE_URL, NEXT_PUBLIC_CLUB_URL |
| Platform | jobs, links, proxy, pool, health | INTERNAL_JOBS_SECRET, PORTAL_LINK_SIGNING_SECRET, APP_BASE_URL, TRUSTED_PROXY_HOPS, DATABASE_URL, SHADOW_DATABASE_URL, DATABASE_POOL_SIZE, DATABASE_POOL_TIMEOUT, HEALTH_AUTO_HEAL, LEARNING_AUTO_REFRESH, REPORT_PDF_MAX_CONCURRENT, CHROMIUM_EXECUTABLE_PATH, BACKUP_DIR, DIGEST_RECIPIENTS |
| Compliance text | legal and grievance details shown in the Club | LEGAL_ENTITY_NAME, GRIEVANCE_OFFICER_NAME, GRIEVANCE_OFFICER_EMAIL |

Other variable names seen in code and docs: `RAILWAY_ENVIRONMENT_NAME`, `AUTH_ALLOW_DEV_LOGIN`, `DEV_LOGIN_PASSCODE`, `DISABLE_AUTH`, `ALLOW_DEMO_SEED`, `ALLOW_DESTRUCTIVE_MIGRATION`, `WEBHOOK_ALLOW_PRIVATE_URLS`, `AI_RUN_QUEUE_NAME`, `NEXTAUTH_URL` (e2e only), `E2E_PORT`, `E2E_DATABASE_URL`, `E2E_SERVER_TIMEOUT`.

Inbound: Resend webhook, WhatsApp webhook (verify token plus app secret), call-status webhooks, payment webhooks (Razorpay and Stripe signatures), unsubscribe webhook, the website's signed write calls. Outbound: customer-configurable signed webhooks, site revalidation pings. None has been run against a real third-party account.

## Background work

- There is deliberately no recurring scheduler (owner decision, ADR 0006). Jobs are a registry in `lib/services/job-runner.ts` with intervals, daytime-only and once-per-day flags, run from Admin > Operations or by `POST /api/internal/<job>` with `x-internal-jobs-secret`, or all due jobs through `POST /api/internal/tick`. Each run writes audit rows.
- Job routes: age-memberships, escalate-overdue-tasks, fire-automation-trigger, flush-queued-whatsapp, health-report, mark-overdue-invoices, reconcile-payments, retry-badge-deliveries, retry-webhooks, run-automations, run-fund-connect-followups, run-fundconnect-nudges, run-sequences, seed-demo-data (guarded), send-day-before-reminders, send-digests, send-recaps, send-renewal-reminders, send-saved-view-digests, send-sponsor-report-digests, send-t7-readiness, send-weekly-digest, tick.
- Claim-before-send uses `withClaim(key, fn)` with a Postgres advisory transaction lock so overlapping runs do not double-send.
- Lazy self-healing instead of timers: `lib/health/engine.ts` (16 checks, 6 safe repairs, 5-minute throttle slot in `WebsiteSetting`, `HEALTH_AUTO_HEAL`); `lib/learning/lazy.ts` (daily refresh, `LEARNING_AUTO_REFRESH`).
- Automations (`lib/automations/engine.ts`, 1,224 lines) run right after the triggering write via Next `after()`, plus a date-offset and gate sweep. Sequences run only when their job is called.
- AI queue: BullMQ `ai-runs` consumed by `apps/worker` (graceful shutdown, 25 s grace). The worker is NOT deployed, so AI features cannot complete in production; web code fails fast with `aiQueueReadiness()`.
- Gaps: the quiet-hours WhatsApp flush, webhook retries, sequences, digests and reconcile sweeps are only as reliable as whoever calls them. Many rows in the runbook's scheduled-jobs table were never wired.

## AI and LLM usage

- Anthropic via `@anthropic-ai/sdk` in `packages/ai/src/client.ts`. Single entry `runAiFeature<T>()`.
- Structured output through a forced `emit_suggestion` tool call validated with zod (`AI_OUTPUT_SCHEMAS`). Any failure degrades to a confidence-0 needs-review envelope; `MIN_CONFIDENCE_THRESHOLD` is 0.6.
- Models: `claude-sonnet-5` (full) and `claude-haiku-4-5` (cheap) by default; `AI_MODEL_FULL` and `AI_MODEL_CHEAP` override. Models Sonnet 5.5, Opus 5.5, Fable 5.1 and Mythos 5.1 reject a forced `tool_choice`, handled by `usesForcedToolChoice()` and `AI_TOOL_CHOICE=auto|forced`.
- Cost and budget: prefix-matched price table (unknown models priced at the highest tier), fixed USD to INR 90, `AiFeatureBudget` per feature (default 1,500,000 minor units per month), 80 percent warning email, auto-disable at 100 percent with a notice to Super Admins.
- Records: `AiRun` rows with status SUGGESTED, ACCEPTED, EDITED, REJECTED or AUTO_APPLIED; versioned prompts in `packages/ai/prompts/`; `runAiSelfTest` on Admin > AI review queue; `AI_REQUEST_TIMEOUT_MS` default 120000 with one retry.
- 11 features: A1 inbound_doc_to_deal, A2 call_notes_to_structure, A3 fund_connect_matching, A4 entity_resolution, A5 pitch_triage, A6 impact_report_narrative, A7 renewal_brief, A8 budget_anomaly_watch, A9 inbox_triage, A10 data_quality_agent, A11 awards_integrity_check. The awards check may flag only; it never scores. Every suggestion is human-reviewed. No customer-facing AI.
- Evals: none beyond the integrity and cost specs and the review-queue spec. No prompt regression suite.
- Live status: the worker is not deployed and no API key exists, so none of this has run for real.

## Deploy and operations

- Railway services: web, club, worker (not yet), site, Postgres, Redis. Service config is in the dashboard on purpose because a committed `railway.json` would override dashboard values. The pre-deploy command must be set by hand to `pnpm db:deploy` (the guarded deploy) or new code runs on an old schema. PR environments must not inherit live secrets. Services once tracked the wrong default branch.
- `NODE_ENV` is not a production signal on Railway; use `RAILWAY_ENVIRONMENT_NAME`.
- Preflight: `pnpm launch:check --service web|club|worker [--env-file] [--database-url] [--no-db] [--strict] [--json]` judges as production, prints PASS, WARN or FAIL with the exact fix, exits 1 on FAIL, and takes a read-only look at the database. Boot checks log `[boot]` lines and never throw. `/api/health` returns 503 only when the DB does not answer; the detail view needs `x-internal-jobs-secret`.
- Migrations: `packages/db/scripts/guarded-deploy.mjs` (`pnpm db:deploy`) blocks destructive pending SQL unless `ALLOW_DESTRUCTIVE_MIGRATION=true`. Use `pnpm --filter @isw/db run deploy` (plain `deploy` collides with pnpm's built-in).
- Backups: `packages/db/scripts/nightly-backup.mjs` (pg_dump, gzip, S3-compatible upload) exists but is not scheduled; restore steps are in the runbook.
- Launch: `docs/launch-checklist.md` (321 lines), `docs/launch-config.md` (489), `docs/launch-remaining-work.md` (269), `scripts/launch-reset.ts` (dry run by default, `--confirm --expect-host`).
- Observability: Sentry with PII scrub in all six `Sentry.init` calls, 5 percent trace sampling by default; no source maps; the worker has no Sentry. Security headers in `next.config.mjs` (HSTS, nosniff, X-Frame-Options, Permissions-Policy, COOP, partial CSP enforced, full CSP report-only).
- Event day: documented scale checklist, connection budget (replicas times pool against `max_connections`; `DATABASE_POOL_SIZE` default 10), key rotation table.
- CI: `.github/workflows/ci.yml` has lint-and-typecheck, e2e-web, e2e-club, a11y-web, build, e2e-extra (matrix of 8), e2e-site and a non-blocking `pnpm audit`. It has never run because GitHub Actions billing blocked it; `scripts/verify-all.sh` is the real gate.

## Testing

- All 219 spec files (about 1,070 `test(` blocks) are Playwright end to end against a real `next dev` (or `next start` for the prod projects) and a real Postgres 16. There is no unit-test runner; pure-logic specs live in the e2e folders (for example `learning-library.spec.ts`, `payments-clients.spec.ts`, `webhook-signatures.spec.ts`, `report-pdf.spec.ts`).
- Layout: `apps/web/e2e` (176 specs), `apps/club/e2e` (16), `apps/site/e2e` (11, against its own mock API), plus `e2e-gateway`, `e2e-signin`, `e2e-webhooks`, `e2e-prod`, `e2e-wallet`, `e2e-guide`.
- Harness: `globalSetup` reseeds by running the same `pnpm --filter @isw/db seed` a human runs, then creates a fixed ApiKey. `e2e/env.ts` sets dev-only defaults for every provider and secret (all providers `dev`) so no real credentials are needed. Single worker, no parallelism. `scripts/e2e-db.sh <name>` makes a throwaway database; `E2E_PORT` and `E2E_DATABASE_URL` let several worktrees run side by side.
- Extra configs: a11y (axe WCAG 2.1 AA), gateway (mock Razorpay and Stripe), signin, webhooks, prod, wallet, guide.
- Ratchets: `authz-page-guards.spec.ts` (every page, server action and route handler must call a guard or be on a reviewed list), an ESLint rule that every `"use server"` export is wrapped, a spec that keeps the two disabled-currency lists identical, `config-launch.spec.ts` and `launch-check-script.spec.ts` for the rules engine.
- Gate: `scripts/verify-all.sh` runs typecheck, lint, three builds and 20-odd test steps (web in six shards), reruns failures once with `--last-failed` and writes a status file.
- Rule for fixes: every behaviour change needs a spec that FAILS on the old code, proved by reverting the source change.
- Not covered: real provider calls (nothing ran against live Resend, Meta, Razorpay, Stripe, Exotel, Twilio, Anthropic, R2 or Sentry), real phones for wallet passes, load, long-running scheduler behaviour.

## Conventions and rules

- PRD section 16 non-negotiables (summary): server-side authorization on every query (hiding nav is not access control), append-only audit and money records, integer minor units plus ISO currency, E.164 phones, UTC storage, no blended multi-currency totals, no ad-hoc SQL in components, consent honoured everywhere.
- `docs/launch-hardening-rules.md` (88 lines): engineering rules and recorded owner decisions (for example the owner keeps `DISABLE_AUTH`; the repo only warns).
- Boot checks WARN and never throw; `/api/health` never goes red for config.
- Migrations additive; never depend on data; destructive SQL needs an explicit flag.
- Every `"use server"` export wrapped in `withUserFacingErrors` (lint enforced).
- Provider abstractions default to `dev` outside production and fail closed in production.
- Secrets: at least 32 characters and not a placeholder, else treated as unset.
- Decisions are written as ADRs in `docs/decisions/`; superseding ADRs are explicit (0008 corrects 0007, 0009 ends phase discipline).
- Process (parallel agents): isolated git worktrees on `wip/<package>` branches, push early because the machine restarts without warning, report each package as FIXED, ALREADY_OK, NOT_FIXED, OWNER_DECISION or HANDED_OFF, never `pkill -f` (kill by captured PID), at most about 20 spec files per Playwright run.
- Audit method: 16 independent conformance audits plus an adversarial second pass (see the conformance module).
- Plain-language UX: staff guide in-app, owner-facing runbook, error messages written for non-engineers.

## Hard-won lessons

1. `DISABLE_AUTH` was left on in the live site and an earlier startup guard was removed. The owner keeps the switch; the repo warns at boot, fails the preflight, and never deletes the synthetic user. Treat a bypass flag as a launch blocker with an owner sign-off line.
2. `NODE_ENV` is not a production signal on Railway. Detect production from `RAILWAY_ENVIRONMENT_NAME`.
3. Railway health checks gate a new deploy only and do not restart-loop a running service, so `/api/health` is red only when the DB is down and config problems only warn.
4. The migration guard once blocked every deploy after one destructive migration was applied. Compare against `_prisma_migrations` and scan only pending folders. `pnpm --filter @isw/db deploy` collides with pnpm's built-in `deploy`.
5. The PRD was lost to context compaction during a long agent session, so the first schema plan invented M10, M12 and M13 (ADR 0007, corrected by ADR 0008). Keep the PRD and decisions in the repo and re-read them.
6. A 16-audit conformance pass was followed by an adversarial second pass that overturned 79 "Done" claims and found 172 missed requirements; some finding ids lost their text and could not be fixed. Keep audit artifacts in the repo and always run a second adversarial pass.
7. The AI worker was never deployed, so every AI feature sat "processing" forever. Fixes: fail-fast `aiQueueReadiness()`, a stall display, a Redis worker-presence check. Always list every process in the deploy plan.
8. A made-up model id (`claude-haiku-5`) returned a silent 404 that degraded 7 of 11 features to "needs review". Newer models reject a forced `tool_choice`. Keep model ids env-overridable, add a self-test button and a toggle for tool choice.
9. Sends were inline, not queued: one slow webhook subscriber held up every badge behind a shared follow-up queue, and a badge owed but never attempted was invisible. Mark the obligation when the registration is created and let a retry job find it.
10. Payments: the browser redirect is not proof of payment; claim PENDING to PAID with a conditional update together with capacity; reconcile on read; one gateway payment id can pay only one order; the web and Club gateway clients are duplicated and drift.
11. Consent: ticked website boxes once overwrote consent and undid a STOP. Use one `changeConsent()` rule function and an append-only ledger. Unsubscribe and similar GET links must show a confirm page because mail scanners prefetch them.
12. Rate limiting: the leftmost X-Forwarded-For hop is attacker controlled (use the rightmost, with `TRUSTED_PROXY_HOPS`, 2 behind Cloudflare). A per-IP public API limit throttled every visitor of a site behind one server address, so limits are per API key. Counting legitimate callers in the internal-job failure bucket silently dropped Club membership webhooks. In-memory limiters need a sweep and an LRU cap, and are per replica.
13. Prisma's default pool is CPUs times 2 plus 1 per process and sees the host CPU count in containers; bound it (10 in production) and budget connections across services.
14. Next.js redacts thrown server-action messages in production while `next dev` does not, so no e2e spec noticed. `withUserFacingErrors` plus an ESLint rule fixed it; keep a prod-mode test project.
15. `lib/rbac.ts` imports a Next internal and needs `experimental.authInterrupts` for `forbidden()`; re-check on each Next upgrade. next-auth is a v5 beta pin.
16. Placeholder or short signing secrets are treated as unset in production, so links stop being signed and marketing email is refused; the preflight FAILs on them.
17. Money: 32-bit Int minor units cap near 21.4M INR; flagged but unresolved. FX per transaction is not implemented. A currency (AED) is switched off through two lists that a spec keeps identical.
18. Quiet-hours WhatsApp is held and only sent by a flush job that nothing runs; held messages expire after 24 hours.
19. Idempotency keys are not scoped per API key; some order audit rows are written just after the transaction instead of inside it.
20. Railway: committed `railway.json` would override the dashboard, so none exists; the pre-deploy command must be set by hand; PR environments must not inherit live secrets; services tracked the wrong default branch.
21. CI never ran (billing), so no check ever gated a merge. Prove the pipeline on a real run early; keep a local gate script (`verify-all.sh`).
22. A wedged deploy must never be caused by a data-dependent constraint: migrations are additive, awards unique indexes are skipped with a NOTICE when duplicates exist and the preflight then prints the `CREATE UNIQUE INDEX`.
23. CSP cannot be enforced yet because Next streams inline scripts; the nonce plus strict-dynamic path is documented. `form-action` is not enforced because Chrome applies it to redirects after a post (breaks Google sign-in).
24. Staff-guide copy overpromised in places ("Mark sent" only changes status; "retried automatically" only when someone runs the job). Test documentation claims against behaviour.
25. Process: parallel engineers in git worktrees on `wip/<package>` branches, push early, a failing-first Playwright spec for every behaviour change (proved by reverting the source change), structured per-package reports, never `pkill -f`, about 20 spec files per run.
26. Duplicated code between apps (config rules byte-identical in web and club, rate limiter, gateways, signing secret, phone, audit) is kept in step by hand and will drift; extract shared packages from day one.
27. Soft-failure contract: automations, sends and AI must never break the user's own write; every failure becomes a visible row.

## Module inventory

| id | category | paths | reuse | maturity | coupling | effort |
| --- | --- | --- | --- | --- | --- | --- |
| auth-authjs-staff-signin | auth-identity | `apps/web/auth.ts`, `apps/web/auth.config.ts`, `apps/web/middleware.ts` (+6 more, see notes) | 5 | 4 | medium | M |
| rbac-scoped-expiring-roles | rbac-tenancy | `apps/web/lib/rbac.ts`, `apps/web/lib/role-expiry.ts`, `apps/web/lib/role-labels.ts` (+4 more, see notes) | 5 | 4 | medium | M |
| authz-guard-ratchet-specs | testing-qa | `apps/web/e2e/authz-page-guards.spec.ts`, `apps/web/e2e/search-access.spec.ts`, `apps/web/e2e/saved-view-digest-authz.spec.ts` | 4 | 4 | low | S |
| audit-log-append-only | observability-security | `apps/web/lib/audit.ts`, `apps/club/src/lib/audit.ts`, `packages/db/prisma/schema.prisma (AuditLog)` | 5 | 4 | low | S |
| rate-limiter-client-ip | observability-security | `apps/web/lib/rate-limit.ts`, `apps/web/lib/api/rate-limit.ts`, `apps/club/src/lib/rate-limit.ts` (+1 more, see notes) | 5 | 4 | low | S |
| signed-write-api-and-public-read-api | third-party-integrations | `apps/web/lib/api/public-api-auth.ts`, `apps/web/lib/api/request-body.ts`, `apps/web/lib/api/signed-read.ts` (+11 more, see notes) | 4 | 4 | medium | M |
| outbound-webhooks-ssrf-guard | third-party-integrations | `apps/web/lib/webhooks.ts`, `apps/web/lib/outbound-url.ts`, `apps/web/lib/actions/webhooks.ts` (+5 more, see notes) | 4 | 4 | low | M |
| signed-token-links | auth-identity | `apps/web/lib/qr.ts`, `apps/web/lib/signing-secret.ts`, `apps/web/lib/survey-tokens.ts` (+6 more, see notes) | 4 | 4 | low | S |
| oidc-provider-club-sso | auth-identity | `apps/web/lib/services/oidc-provider.ts`, `apps/web/app/api/oauth`, `apps/web/app/.well-known/openid-configuration` (+1 more, see notes) | 3 | 3 | medium | M |
| config-rules-preflight-health | devops-deploy | `apps/web/lib/config/rules.ts`, `apps/web/lib/config/boot.ts`, `apps/web/lib/config/health.ts` (+6 more, see notes) | 5 | 4 | medium | M |
| sentry-scrub-and-security-headers | observability-security | `apps/web/lib/config/sentry-scrub.ts`, `apps/web/instrumentation.ts`, `apps/web/sentry.client.config.ts` (+5 more, see notes) | 5 | 3 | low | S |
| user-facing-server-action-errors | forms-validation | `packages/ui/src/lib/errors.ts`, `apps/web/lib/errors.ts`, `apps/web/lib/prisma-errors.ts` (+2 more, see notes) | 5 | 4 | low | S |
| email-resend-suppression-unsubscribe | messaging-notifications | `apps/web/lib/comms/email.ts`, `apps/web/lib/comms/email-template.ts`, `apps/web/lib/comms/email-template-legal.ts` (+8 more, see notes) | 5 | 4 | medium | M |
| consent-ledger | messaging-notifications | `packages/db/src/consent.ts`, `apps/web/lib/consent.ts`, `apps/web/lib/comms/consent-contact.ts` (+3 more, see notes) | 4 | 4 | low | S |
| whatsapp-cloud-api-pipeline-inbox | messaging-notifications | `packages/db/src/whatsapp-send.ts`, `apps/web/lib/comms/whatsapp.ts`, `apps/web/lib/comms/audience.ts` (+6 more, see notes) | 4 | 3 | medium | M |
| calling-exotel-twilio | messaging-notifications | `apps/web/lib/comms/calling.ts`, `apps/web/lib/comms/call-guards.ts`, `apps/web/lib/services/calls.ts` (+3 more, see notes) | 2 | 3 | medium | M |
| wallet-passes-web-push | messaging-notifications | `packages/db/src/wallet`, `apps/club/src/lib/wallet`, `apps/club/e2e-wallet` (+3 more, see notes) | 3 | 3 | low | M |
| payments-gateway-hosted-checkout | payments-billing | `apps/web/lib/payments`, `apps/web/lib/services/order-payment.ts`, `apps/web/lib/services/ticket-holds.ts` (+8 more, see notes) | 5 | 3 | medium | L |
| money-minor-units-currency | payments-billing | `packages/metrics/src/money.ts`, `packages/ui/src/lib/format.ts`, `apps/web/lib/currency.ts` (+2 more, see notes) | 5 | 4 | low | S |
| jobs-registry-claims-internal-endpoints | jobs-queues-cron | `apps/web/lib/services/job-runner.ts`, `apps/web/lib/services/job-claims.ts`, `apps/web/lib/services/job-route.ts` (+6 more, see notes) | 5 | 4 | medium | M |
| sequences-drip-runner | messaging-notifications | `apps/web/lib/services/sequence-runner.ts`, `apps/web/lib/actions/sequences.ts`, `apps/web/lib/queries/sequences.ts` (+3 more, see notes) | 3 | 3 | medium | M |
| automations-rule-engine | jobs-queues-cron | `apps/web/lib/automations/engine.ts`, `apps/web/lib/automations/task-owner.ts`, `apps/web/lib/services/automation-trigger.ts` (+5 more, see notes) | 4 | 3 | high | L |
| system-health-self-healing | observability-security | `apps/web/lib/health`, `apps/web/lib/actions/system-health.ts`, `apps/web/app/(dashboard)/admin/health` (+1 more, see notes) | 3 | 3 | high | M |
| bullmq-worker-ai-queue | jobs-queues-cron | `apps/worker/src`, `apps/worker/package.json`, `apps/web/lib/services/ai-run-queue.ts` (+1 more, see notes) | 4 | 2 | medium | M |
| ai-feature-runner-guardrails | ai-llm | `packages/ai/src/client.ts`, `packages/ai/src/index.ts`, `packages/ai/src/trigger-schema.ts` (+6 more, see notes) | 5 | 3 | medium | M |
| ai-review-queue-budget-ui | ai-llm | `apps/web/app/(dashboard)/admin/ai-runs`, `apps/web/components/admin/ai-runs-client.tsx`, `apps/web/lib/actions/ai-runs.ts` (+2 more, see notes) | 4 | 3 | medium | M |
| explainable-learning | analytics-reporting | `apps/web/lib/learning`, `apps/web/lib/actions/learning.ts`, `apps/web/app/(dashboard)/admin/learning` (+1 more, see notes) | 2 | 3 | high | M |
| pdf-chromium-share-cards | documents-pdf-export | `apps/web/lib/reports/chromium.ts`, `apps/web/lib/reports/pdf-fallback.ts`, `apps/web/lib/reports/pdf-limits.ts` (+5 more, see notes) | 4 | 4 | medium | M |
| object-storage-uploads | storage-media | `apps/web/lib/storage.ts`, `apps/web/lib/storage-s3.ts`, `apps/web/lib/uploads/upload-file.ts` (+2 more, see notes) | 5 | 4 | low | S |
| db-backup-script | devops-deploy | `packages/db/scripts/nightly-backup.mjs`, `docs/runbook.md (Backups and restore test)` | 5 | 2 | low | S |
| db-migration-guard-launch-reset | database-data | `packages/db/scripts/guarded-deploy.mjs`, `packages/db/prisma/migrations`, `packages/db/prisma/seed.ts` (+2 more, see notes) | 5 | 4 | low | S |
| db-client-pool-search-helpers | database-data | `packages/db/src/client.ts`, `packages/db/src/pool.ts`, `packages/db/src/insensitive.ts` (+2 more, see notes) | 5 | 4 | low | S |
| dpdp-erasure-workflow | observability-security | `apps/web/lib/actions/data-protection.ts`, `packages/db/src/data-protection.ts`, `apps/web/lib/queries/data-protection.ts` (+4 more, see notes) | 4 | 3 | high | M |
| metrics-semantic-layer | analytics-reporting | `packages/metrics/src`, `apps/web/lib/queries/leadership.ts`, `apps/web/app/(dashboard)/leadership` (+1 more, see notes) | 4 | 4 | medium | M |
| site-sync-change-stamps | realtime-sync | `apps/web/lib/site-sync.ts`, `apps/web/lib/site-sync-tags.ts`, `apps/web/lib/website-content.ts` (+2 more, see notes) | 3 | 4 | medium | S |
| saved-views-exports-digests | analytics-reporting | `apps/web/lib/actions/saved-views.ts`, `apps/web/lib/queries/saved-views.ts`, `apps/web/lib/services/saved-view-digests.ts` (+6 more, see notes) | 4 | 3 | medium | M |
| command-palette-search | search-filtering | `apps/web/app/api/search`, `apps/web/components/shell/command-palette-provider.tsx`, `packages/ui/src/components/command-palette.tsx` (+1 more, see notes) | 4 | 3 | low | S |
| admin-operations-console | admin-console | `apps/web/app/(dashboard)/admin`, `apps/web/components/admin`, `apps/web/lib/actions/admin-ops.ts` (+2 more, see notes) | 5 | 4 | medium | L |
| app-shell-nav-layout | layout-page-template | `apps/web/components/shell`, `apps/web/lib/nav-config.ts`, `apps/web/app/(dashboard)/layout.tsx` (+5 more, see notes) | 5 | 4 | medium | M |
| offline-door-scanner | app-shell-desktop-mobile | `apps/web/app/(dashboard)/delegates/scanner`, `apps/web/app/api/delegates/checkin`, `apps/web/lib/services/check-in.ts` (+4 more, see notes) | 3 | 4 | medium | M |
| public-website-app | content-seo-marketing | `apps/site/src`, `apps/site/app`, `apps/site/e2e` (+3 more, see notes) | 4 | 4 | medium | M |
| club-membership-app | domain-vertical | `apps/club/app`, `apps/club/src`, `apps/club/e2e` (+5 more, see notes) | 3 | 3 | high | L |
| playbook-gates-workflow | domain-vertical | `apps/web/lib/gates.ts`, `apps/web/lib/edition-lifecycle-rules.ts`, `apps/web/lib/format-templates.ts` (+2 more, see notes) | 2 | 3 | high | L |
| awards-jury-audit-pack | domain-vertical | `apps/web/app/(dashboard)/awards`, `apps/web/app/api/awards`, `apps/web/lib/actions/awards.ts` (+4 more, see notes) | 2 | 3 | high | L |
| sponsorship-crm-finance | domain-vertical | `apps/web/app/(dashboard)/sponsorship`, `apps/web/app/(dashboard)/finance`, `apps/web/app/(dashboard)/vendors` (+8 more, see notes) | 2 | 3 | high | L |
| fund-connect-matching | domain-vertical | `apps/web/app/(dashboard)/fund-connect`, `apps/web/lib/services/fund-connect-slots.ts`, `apps/web/lib/services/fund-connect-meetings.ts` (+4 more, see notes) | 1 | 3 | high | L |
| staff-guide-generator | other | `apps/web/lib/guide`, `apps/web/app/(dashboard)/guide`, `apps/web/playwright.guide.config.ts` (+2 more, see notes) | 4 | 3 | medium | M |
| playwright-e2e-harness | testing-qa | `apps/web/playwright.config.ts`, `apps/web/playwright.a11y.config.ts`, `apps/web/playwright.gateway.config.ts` (+10 more, see notes) | 5 | 4 | low | M |
| local-verify-all-gate | testing-qa | `scripts/verify-all.sh`, `scripts/e2e-db.sh` | 4 | 4 | low | S |
| ci-github-actions | devops-deploy | `.github/workflows/ci.yml` | 4 | 2 | low | S |
| railway-deploy-runbook | devops-deploy | `docs/runbook.md`, `docs/launch-config.md`, `docs/launch-checklist.md` (+1 more, see notes) | 4 | 4 | low | M |
| monorepo-pnpm-ts-shell | devops-deploy | `package.json`, `pnpm-workspace.yaml`, `tsconfig.base.json` (+5 more, see notes) | 5 | 4 | low | S |
| ui-kit-shadcn-package | ui-component | `packages/ui/src/components`, `packages/ui/src/index.ts`, `packages/ui/src/lib` (+1 more, see notes) | 5 | 4 | low | S |
| design-tokens-tailwind-preset | design-tokens-theme | `packages/ui/tailwind-preset.ts`, `packages/ui/src/styles.css`, `apps/web/tailwind.config.ts` | 5 | 4 | low | S |
| hardening-rules-owner-decisions | dev-process-agents | `docs/launch-hardening-rules.md`, `docs/ISW-OS-PRD.md (section 16)` | 5 | 4 | low | S |
| adr-decision-log | dev-process-agents | `docs/decisions` | 5 | 4 | low | S |
| conformance-audit-method | dev-process-agents | `docs/prd-conformance.md` | 4 | 3 | low | M |
| parallel-agent-work-package-protocol | dev-process-agents | `docs/launch-hardening-rules.md`, `docs/launch-remaining-work.md` | 5 | 4 | low | S |

Scores: reuse = usefulness in a future different app (5 = needed in nearly every app). maturity = battle-tested (5 = tests plus production use plus documented lessons); nothing here scores 5 because no module has served real users or live provider traffic yet. coupling = entanglement with this repo's domain. effort = S (hours), M (a day), L (several days) to extract and generalise.

## Module notes

Each module lists interface, external dependencies and environment variable names, what to parameterise, gotchas and the tests that exist.

### auth-authjs-staff-signin

Auth.js v5 staff sign-in (no open sign-up, scanner-safe magic link). Auth.js v5 with JWT sessions where roles are re-read from the DB on every request (revocation is immediate). Sign-in only works for emails that already have a User row. Magic link is mailed through the app's own email abstraction and opens a confirm page whose button spends the token, so mail scanners cannot burn it. Optional Google, a non-production dev-login credentials provider, and a serializable-transaction first-Super-Admin bootstrap from INITIAL_SUPER_ADMIN_EMAIL.

- Paths: `apps/web/auth.ts`, `apps/web/auth.config.ts`, `apps/web/middleware.ts`, `apps/web/lib/auth-sign-in.ts`, `apps/web/lib/sign-in-access.ts`, `apps/web/lib/bootstrap-admin.ts`, `apps/web/app/(auth)/login`, `apps/web/app/api/auth`, `apps/club/src/lib/auth-sign-in.ts`
- Interface: auth(), signIn, signOut, handlers from auth.ts; middleware matcher; sign-in-access policy function (who may sign in); bootstrap-admin first-user promotion; User/Account/Session/VerificationToken Prisma models.
- External deps and env var names: next-auth 5.0.0-beta.32; @auth/prisma-adapter 2.11.3; AUTH_SECRET; AUTH_URL; NEXTAUTH_URL (e2e); GOOGLE_CLIENT_ID; GOOGLE_CLIENT_SECRET; INITIAL_SUPER_ADMIN_EMAIL; AUTH_ALLOW_DEV_LOGIN; DEV_LOGIN_PASSCODE; DISABLE_AUTH; EMAIL_PROVIDER
- Parameterise: Replace the email abstraction import with the Foundry mail module; make the allowed-sign-in policy a config hook (role grant or invitation row); move the DISABLE_AUTH bypass behind a single preflight-checked flag or delete it; drop the Club-specific duplicate.
- Gotchas: (1) next-auth is still a v5 beta pin; re-test on every bump. (2) DISABLE_AUTH creates a synthetic SUPER_ADMIN user that is never deleted (audit foreign keys); the live demo still runs with it ON by owner decision, so there is an unattributed audit window. (3) Magic-link GET must never spend the token (mail scanners prefetch), hence the confirm page. (4) Dev-login must stay non-production only; the preflight fails if AUTH_ALLOW_DEV_LOGIN is set in production.
- Tests that exist and evidence: bootstrap-super-admin.spec.ts, admin-super-admin-guards.spec.ts, the web-signin and club-signin Playwright projects (playwright.signin.config.ts), club e2e signin-link.spec.ts and login.spec.ts; guard rules and lessons documented in docs/runbook.md and docs/launch-hardening-rules.md. Not exercised with real email delivery or real Google OAuth.

### rbac-scoped-expiring-roles

RBAC with edition/organisation scope and expiring grants. UserRole(userId, role, editionId?, organisationId?, pod?, expiresAt?) gives scoped and expiring grants for 13 roles. Server guards requireRole, requireSession, requireEditionAccess, requireOrganisationAccess, hasRole, editionScope, organisationScope; deny() calls forbidden() on pages and throws UnauthorizedError in actions and routes. Last-Super-Admin guard, default expiry per role, grant UI.

- Paths: `apps/web/lib/rbac.ts`, `apps/web/lib/role-expiry.ts`, `apps/web/lib/role-labels.ts`, `apps/web/lib/actions/admin-users.ts`, `apps/web/lib/queries/admin-users.ts`, `apps/web/components/admin/user-role-manager.tsx`, `packages/db/prisma/schema.prisma (User, UserRole, RoleName)`
- Interface: requireRole(roles), requireSession(), requireEditionAccess(editionId), requireOrganisationAccess(orgId), hasRole, editionScope(), organisationScope(), isSuperAdmin, STAFF_ROLES, deny().
- External deps and env var names: Prisma UserRole model; next/navigation forbidden() (needs experimental.authInterrupts); a Next internal (workAsyncStorage) imported by rbac.ts
- Parameterise: Rename the scope dimensions (edition, organisation, pod) to generic tenant and sub-scope; load the role enum from app config; keep the expiry defaults table as data.
- Gotchas: (1) rbac.ts imports a Next internal (workAsyncStorage) and needs experimental.authInterrupts for forbidden(); re-check on any Next bump. (2) A role-less account must see nothing (AUTH-8); pages must check a role, not just a session.
- Tests that exist and evidence: authz-page-guards.spec.ts (ratchet), admin-grant-booth-staff.spec.ts, admin-super-admin-guards.spec.ts, booth and club-card access specs; role table and expiry defaults in docs/runbook.md section on roles.

### authz-guard-ratchet-specs

Authorization ratchet specs (every page, action and route must call a guard). Static ratchet tests that read the source tree (TypeScript compiler API) and fail if any app/ page lacks a server-side guard, if a console page checks only a session and not a role, or if an exported server action or route handler has no guard, unless it is on a reviewed allow-list. Stale allow-list entries also fail. Turns PRD non-negotiable 4 into a CI-enforced rule.

- Paths: `apps/web/e2e/authz-page-guards.spec.ts`, `apps/web/e2e/search-access.spec.ts`, `apps/web/e2e/saved-view-digest-authz.spec.ts`
- Interface: Specs only; the guard regex, PUBLIC_PAGES and SESSION_ONLY_PAGES sets are the configuration.
- External deps and env var names: @playwright/test (as a runner only); typescript
- Parameterise: Make the guard function names, app directory and allow-lists parameters; ship as a Foundry lint-style test template.
- Gotchas: (1) It is a regex-on-source check, not proof of correct authorization; it only proves a guard is called somewhere in the file. (2) Adding a page to the public list is a security decision and must be reviewed.
- Tests that exist and evidence: Runs in the default web Playwright suite; allow-lists are reviewed security decisions (comments name each public token-gated page). Written after the audit found only 6 of 31 query modules guard internally.

### audit-log-append-only

Append-only audit log with transactional write. recordAudit() writes AuditLog rows (actorType USER/SYSTEM/AI, entityType, entityId, before/after JSON, ip). It accepts a Prisma transaction client so the audit row commits atomically with the change. Called from nearly every mutating action; the erasure workflow scrubs personal data out of old snapshots.

- Paths: `apps/web/lib/audit.ts`, `apps/club/src/lib/audit.ts`, `packages/db/prisma/schema.prisma (AuditLog)`
- Interface: recordAudit({ actorUserId, actorType, entityType, entityId, action, before, after, ip }, db = prisma) where db may be a transaction client; ip defaults to the request IP for USER actors.
- External deps and env var names: Prisma AuditLog model
- Parameterise: Entity type becomes a free string registry; extract the model plus helper into the Foundry observability module; add a viewer page.
- Gotchas: (1) Append-only is by convention (no update/delete code paths), not by a database trigger; a trigger or revoke would harden it. (2) Before/after snapshots can hold personal data; erasure must scrub them (it does in this repo).
- Tests that exist and evidence: Used across all action modules and the job runner (one ScheduledJob audit row per run); asserted indirectly by many specs. No dedicated unit spec confirmed. Known gap: some order audit rows are written just after the transaction instead of in it.

### rate-limiter-client-ip

Sliding-window rate limiter and trusted client-IP resolution. In-memory SlidingWindowLimiter with LRU cap and periodic sweep, IPv6 /64 bucketing, a sharedLimiter on globalThis, and clientIpFromHeaders that uses the rightmost X-Forwarded-For hop with TRUSTED_PROXY_HOPS. Per process and per replica; Redis deferred. Per-API-key, IP-ceiling and failed-auth buckets for the public API.

- Paths: `apps/web/lib/rate-limit.ts`, `apps/web/lib/api/rate-limit.ts`, `apps/club/src/lib/rate-limit.ts`, `apps/club/src/lib/throttle.ts`
- Interface: SlidingWindowLimiter (DEFAULT_MAX_KEYS 10,000), sharedLimiter(name, options), keyPart, ipBucket (IPv6 /64), publicReadRouteKey, clientIpFromHeaders(headers, env), checkSignInRequestLimit(email, ip) (5 per email and 100 per IP per 15 minutes).
- External deps and env var names: TRUSTED_PROXY_HOPS; PUBLIC_API_RATE_LIMIT_PER_MINUTE; PUBLIC_API_IP_CEILING_PER_MINUTE; PUBLIC_READ_RATE_LIMIT_PER_MINUTE; PUBLIC_READ_KEY_RATE_LIMIT_PER_MINUTE
- Parameterise: Add a Redis-backed driver behind the same interface for multi-replica; read limits from config instead of env names specific to the public API.
- Gotchas: (1) State is per process; with N replicas the effective limit is N times higher. (2) Cloudflare in front needs TRUSTED_PROXY_HOPS=2; a wrong value either lets attackers spoof their IP or collapses all users into one bucket. (3) The copy in apps/club is hand-maintained; extract once.
- Tests that exist and evidence: public-read-rate-limit.spec.ts, public-api-hardening.spec.ts; lessons on spoofable leftmost XFF, per-IP throttling a whole website behind one server address, and a memory leak fixed with sweep plus LRU cap are in docs/runbook.md and the audit notes.

### signed-write-api-and-public-read-api

HMAC-signed server-to-server write API plus cached public read API. Write API /api/v1/* with x-api-key (hashed, scoped ApiKey), x-signature (hex HMAC-SHA256 of the raw body) and x-idempotency-key (same key and different body gives 409, in progress gives 425), 64 KB body cap (256 KB for webhooks), per-key rate limit, IP ceiling and failed-auth bucket. Read API /api/public/v1/* is unauthenticated, ETag and Cache-Control cached, with a visibility rule and a metrics allowlist, plus a /sync change-stamp endpoint. The public site consumes it through a zod-typed client.

- Paths: `apps/web/lib/api/public-api-auth.ts`, `apps/web/lib/api/request-body.ts`, `apps/web/lib/api/signed-read.ts`, `apps/web/lib/api/ttl-cache.ts`, `apps/web/lib/api/public-cache.ts`, `apps/web/lib/api/api-key-scopes.ts`, `apps/web/lib/api/edition-visibility.ts`, `apps/web/lib/api/public-metrics.ts`, `apps/web/lib/api/write-validation.ts`, `apps/web/app/api/v1`, `apps/web/app/api/public/v1`, `packages/db/prisma/schema.prisma (ApiKey, IdempotencyKey)`, `apps/site/src/lib/isw-api.ts`, `apps/site/src/lib/isw-write.ts`
- Interface: authenticatePublicApi(request) returning key, scopes and parsed body; idempotency wrapper; signedRead helper; ttl-cache; route handlers under /api/v1 and /api/public/v1.
- External deps and env var names: PUBLIC_API_HMAC_SECRET; ISW_API_URL; ISW_API_KEY; ISW_API_HMAC_SECRET; ISW_PUBLIC_READ_KEY; PUBLIC_API_FANOUT_CONCURRENCY; PUBLIC_READ_CACHE_TTL_SECONDS; SITE_REVALIDATE_URL; SITE_REVALIDATE_SECRET
- Parameterise: Make the scope list, visibility rule and metrics allowlist registries; lift the HMAC and idempotency pieces into a package; scope idempotency keys per API key (currently global).
- Gotchas: (1) Idempotency keys are not scoped per API key, so two clients can collide. (2) The per-IP limit of 30 per minute throttled every visitor of a website behind one server address; it became per API key (default 300). (3) Counting legitimate callers toward the internal-job failure limit silently dropped Club membership webhooks (CONFIG-17); only wrong secrets count now.
- Tests that exist and evidence: public-api-correctness, public-api-hardening, public-api-idempotency, public-api-visibility, public-read-rate-limit and webhook-body-cap specs; apps/site e2e (sync.spec.ts, writes.spec.ts) against a mock API; ADR 0010 (visibility and allowlist) and 0011 (memberships verify payment with the gateway).

### outbound-webhooks-ssrf-guard

Outbound webhooks with HMAC signing, retry schedule and SSRF-safe POST. Endpoints subscribe to event types; each delivery is signed X-ISW-Signature: sha256=..., carries X-ISW-Delivery, retries at 1 min, 5 min, 30 min and 2 hr (5 attempts), and can be replayed from the admin UI. safePost enforces https only in production, blocks private, link-local and metadata addresses, checks DNS at connect time and refuses redirects. WEBHOOK_ALLOW_PRIVATE_URLS is the explicit override.

- Paths: `apps/web/lib/webhooks.ts`, `apps/web/lib/outbound-url.ts`, `apps/web/lib/actions/webhooks.ts`, `apps/web/lib/queries/webhooks.ts`, `apps/web/app/(dashboard)/admin/webhooks`, `apps/web/components/admin/webhooks-client.tsx`, `apps/web/app/api/internal/retry-webhooks`, `packages/db/prisma/schema.prisma (WebhookEndpoint, WebhookDelivery)`
- Interface: signWebhookPayload(payloadJson, secret), deliverWebhook(...), replayWebhookDelivery(deliveryId), retryFailedDeliveries({ limit }), WEBHOOK_BACKOFF_MINUTES [1,5,30,120], outboundUrlProblem(url, policy), ipProblem(address, strict), safePost(...); retry job /api/internal/retry-webhooks; admin UI.
- External deps and env var names: WEBHOOK_ALLOW_PRIVATE_URLS; Node dns and net
- Parameterise: Event type registry as config; secret storage hashed or encrypted; make the retry schedule configurable.
- Gotchas: (1) WebhookEndpoint.secret is stored in plaintext in the database (ApiKey is hashed); encrypt it at rest. (2) A slow subscriber used to hold up every badge behind the shared follow-up queue; deliveries are now independent rows and sends are not inline for badges. (3) Retries only happen when someone or something runs the retry job; no scheduler exists.
- Tests that exist and evidence: webhook-delivery.spec.ts, webhook-signatures.spec.ts, webhook-created-events.spec.ts and the playwright.webhooks.config.ts project; documented in docs/runbook.md. Health engine has a webhook check.

### signed-token-links

Signed, expiring no-login links (HMAC) and unguessable tokens. No-login access for badges, agendas, recaps, surveys, investor and sponsor portals, exhibitor live views, member cards and unsubscribe. Tokens are 128-bit hex (qrToken, personalPortalToken) or an HMAC wrapper with sig and exp using PORTAL_LINK_SIGNING_SECRET. usableSigningSecret() treats a placeholder or a secret shorter than 32 characters as NOT SET in production, which stops links being signed and refuses marketing email. Staff can revoke investor links.

- Paths: `apps/web/lib/qr.ts`, `apps/web/lib/signing-secret.ts`, `apps/web/lib/survey-tokens.ts`, `apps/web/lib/investor-portal.ts`, `apps/web/lib/exec-share-rules.ts`, `apps/web/lib/exhibitor-live-link.ts`, `apps/web/lib/comms/unsubscribe.ts`, `apps/club/src/lib/card-link.ts`, `apps/club/src/lib/signing-secret.ts`
- Interface: generateQrToken(), generatePersonalPortalToken(), signPortalUrl(url, token, opts), verifyPortalLink(...) returning valid, invalid or expired, portalLinkExpiry(), usableSigningSecret(value, env), signUnsubscribeToken/verifyUnsubscribeToken/unsubscribeUrl(personId), renderQrSvg(text).
- External deps and env var names: PORTAL_LINK_SIGNING_SECRET; APP_BASE_URL
- Parameterise: One generic sign/verify pair with a purpose string baked into the MAC (domain separation) to replace the per-feature copies.
- Gotchas: (1) Short or placeholder secrets silently disable signing in production by design; the preflight must FAIL on them. (2) Unsubscribe and similar GET links must show a confirm page; prefetching scanners otherwise trigger them.
- Tests that exist and evidence: Exercised through badge, agenda, survey, exec and investor specs in apps/web/e2e and the member-card spec in apps/club/e2e; authz-page-guards.spec.ts keeps token-gated pages on a reviewed list. No dedicated unit spec confirmed.

### oidc-provider-club-sso

Minimal OpenID Connect provider for cross-app single sign-on. The staff app acts as an OIDC provider (authorize, token, userinfo, discovery) so the member Club app can sign in against one identity store. Client id, secret and redirect URIs come from env.

- Paths: `apps/web/lib/services/oidc-provider.ts`, `apps/web/app/api/oauth`, `apps/web/app/.well-known/openid-configuration`, `apps/club/src/lib/services/isw-os-oidc.ts`
- Interface: /api/oauth/authorize, /api/oauth/token, /api/oauth/userinfo, /.well-known/openid-configuration.
- External deps and env var names: OIDC_CLUB_CLIENT_ID; OIDC_CLUB_CLIENT_SECRET; OIDC_CLUB_REDIRECT_URIS; CLUB_BASE_URL
- Parameterise: Multi-client registry from DB; PKCE required; key rotation; consider replacing with a maintained OIDC library for new apps.
- Gotchas: (1) Hand-rolled protocol code; treat as a reference and review before reuse.
- Tests that exist and evidence: apps/club e2e club-identity.spec.ts and login.spec.ts cover the hand-off (names read, bodies not opened); ADR 0004 (club as a separate app). Not security reviewed by a third party.

### config-rules-preflight-health

One rules engine for boot log, /api/health and the launch preflight CLI. evaluateConfig(env, app) is a pure function returning PASS/WARN/FAIL results with an exact remediation. The same rules drive the [boot] log (SECURITY WARNING for the dangerous ones, never throws), GET /api/health (503 only when the DB does not answer; detail view needs x-internal-jobs-secret) and pnpm launch:check (flags --service, --env-file, --database-url, --no-db, --strict, --json; exit 1 on FAIL; read-only DB look at migrations, a real Super Admin, demo data, awards indexes and connection budget). Secrets are never printed. The strength rule: at least 32 characters and not a placeholder.

- Paths: `apps/web/lib/config/rules.ts`, `apps/web/lib/config/boot.ts`, `apps/web/lib/config/health.ts`, `apps/web/lib/config/base-url.ts`, `apps/web/lib/boot-warnings.ts`, `apps/web/app/api/health`, `apps/club/src/lib/config`, `scripts/launch-check.ts`, `docs/launch-config.md`
- Interface: evaluateConfig(env, app) -> CheckResult[]; configProblems; boot logger; /api/health; CLI pnpm launch:check.
- External deps and env var names: RAILWAY_ENVIRONMENT_NAME; every *_PROVIDER variable; INTERNAL_JOBS_SECRET; APP_BASE_URL; DATABASE_URL
- Parameterise: Turn the rule list into a registry of rule objects (variables, predicate, severity, remediation) that each Foundry module contributes; keep the engine and CLI generic.
- Gotchas: (1) NODE_ENV is not a production signal on Railway (next build and start force 'production' everywhere); use RAILWAY_ENVIRONMENT_NAME. (2) Railway health checks gate a new deploy only and do not restart a running service, so /api/health must not go red for config problems. (3) New boot checks must WARN, not throw: a deploy that goes down because a check fired is worse than the misconfiguration. (4) Duplicated into apps/club; extract into a shared package.
- Tests that exist and evidence: config-launch.spec.ts (web and club), launch-check-script.spec.ts, health-endpoint.spec.ts, platform-boot.spec.ts; docs/launch-config.md (489 lines) lists every rule. rules.ts is 856 lines and the Club copy is byte-identical (enforced by hand).

### sentry-scrub-and-security-headers

Sentry init with PII scrubbing and a staged CSP and security-header set. The scrub function is applied in all six Sentry.init calls; 5% trace sampling by default; unset DSN is a no-op. next.config.mjs sets HSTS, nosniff, X-Frame-Options, Permissions-Policy (camera only on the scanner), COOP, enforced CSP for frame-ancestors, base-uri and object-src, and the full CSP as Report-Only with a documented path to a nonce plus strict-dynamic policy. X-Robots-Tag noindex on the console.

- Paths: `apps/web/lib/config/sentry-scrub.ts`, `apps/web/instrumentation.ts`, `apps/web/sentry.client.config.ts`, `apps/web/sentry.server.config.ts`, `apps/web/sentry.edge.config.ts`, `apps/web/next.config.mjs`, `apps/club/next.config.mjs`, `apps/site/next.config.mjs`
- Interface: sentry-scrub exports used by the three sentry.*.config files; next.config.mjs header builders.
- External deps and env var names: @sentry/nextjs ^10.75.0; SENTRY_DSN; NEXT_PUBLIC_SENTRY_DSN (baked at build); SENTRY_ORG; SENTRY_PROJECT; SENTRY_TRACES_SAMPLE_RATE
- Parameterise: Extract the header builder as a function with allow-lists (image hosts, connect hosts) as parameters; add the worker.
- Gotchas: (1) CSP cannot be enforced yet because Next streams inline scripts; form-action is not enforced because Chrome applies it to redirects after a form post (breaks Google sign-in). (2) NEXT_PUBLIC_SENTRY_DSN is inlined at build time, so changing it needs a rebuild.
- Tests that exist and evidence: Documented in docs/launch-config.md and docs/runbook.md; headers evaluated at build time so env vars must exist at build. No dedicated spec confirmed; worker has no Sentry; no source maps uploaded.

### user-facing-server-action-errors

withUserFacingErrors and the lint rule that enforces it. Next.js redacts thrown server-action messages in production. withUserFacingErrors copies display-safe messages into err.digest (prefix 'isw-msg:' plus base64url) and getErrorMessage/describeError read them back and sanitise zod and Prisma errors for people. An ESLint no-restricted-syntax rule makes every 'use server' export wrapped.

- Paths: `packages/ui/src/lib/errors.ts`, `apps/web/lib/errors.ts`, `apps/web/lib/prisma-errors.ts`, `apps/web/eslint.config.mjs`, `packages/ui/eslint.config.mjs`
- Interface: withUserFacingErrors(action), getErrorMessage(err), describeError(err), UnauthorizedError.
- External deps and env var names: next; zod; @prisma/client error types
- Parameterise: Ship as a tiny Foundry package plus a shareable ESLint config.
- Gotchas: (1) Behaviour differs between next dev and production; always test the production path (playwright.prod.config.ts exists for this).
- Tests that exist and evidence: Enforced by the lint step in CI and verify-all.sh; no e2e spec catches a missing wrapper because next dev does not redact, which is why the lint rule exists.

### email-resend-suppression-unsubscribe

Email provider abstraction (Resend) with suppression and one-click unsubscribe. EMAIL_PROVIDER=dev|resend (dev outside production; unset in production fails closed). Resend client with 15 s timeout, one retry and Idempotency-Key; separate transactional and marketing sender identities; EmailSuppression (hard bounce stops everything except sign-in mail, spam complaint stops marketing only); signed webhook intake; List-Unsubscribe and one-click unsubscribe; HTML template renderer with plain-text fallback.

- Paths: `apps/web/lib/comms/email.ts`, `apps/web/lib/comms/email-template.ts`, `apps/web/lib/comms/email-template-legal.ts`, `apps/web/lib/comms/unsubscribe.ts`, `apps/web/lib/comms/webhook-signatures.ts`, `apps/web/app/api/webhooks/email`, `apps/web/app/api/webhooks/unsubscribe`, `packages/db/src/email-send.ts`, `apps/web/components/admin/email-suppression-panel.tsx`, `apps/club/src/lib/comms`, `packages/db/prisma/schema.prisma (EmailSuppression)`
- Interface: sendEmail(SendEmailInput) -> SendEmailResult in lib/comms/email.ts; renderEmailTemplate, htmlToPlainText; packages/db email-send.ts: emailProviderMode(), emailSuppressionReason(), pinSignInUrl(), signInConfirmUrl() (/login/confirm), storedEmailBody() which redacts sign-in links from the stored Message body; HARD_BOUNCE_REASON, SPAM_COMPLAINT_REASON.
- External deps and env var names: EMAIL_PROVIDER; RESEND_API_KEY; RESEND_WEBHOOK_SECRET; EMAIL_FROM_TRANSACTIONAL; EMAIL_FROM_MARKETING; SUPPORT_EMAIL; PORTAL_LINK_SIGNING_SECRET
- Parameterise: Provider list (Resend, SES, Postmark) behind one interface; brand tokens in the template; sender identities from config.
- Gotchas: (1) Unsubscribe link via GET must show a confirm page (mail scanners prefetch). (2) A signing secret that is a placeholder makes marketing email refuse to send (by design). (3) Club has its own copy of the gateway layer; keep in step or extract.
- Tests that exist and evidence: consent-and-unsubscribe.spec.ts, webhook-signatures.spec.ts, club intake-consent-and-email.spec.ts; ADR 0002 and 0011 (consent); docs/runbook.md integration turn-on steps. Never sent through a real Resend account (no key yet).

### consent-ledger

Append-only consent ledger with a single rule function. ConsentRecord is append-only; changeConsent() is the one rule function. An opt-out is permanent until a fresh opt-in and a ticked website box can never undo a withdrawal. isConsentWithdrawnForContact is checked by the WhatsApp, email, sequence and automation senders. Purposes are an enum (service, marketing, and so on).

- Paths: `packages/db/src/consent.ts`, `apps/web/lib/consent.ts`, `apps/web/lib/comms/consent-contact.ts`, `apps/web/lib/queries/person-consent.ts`, `packages/db/prisma/schema.prisma (ConsentRecord)`, `docs/decisions/0011-whatsapp-session-replies.md`
- Interface: recordConsentRecord(input), changeConsent(input), changeConsentForContact(...), changeOwnConsent(...), isConsentWithdrawn(personId, purpose), isConsentWithdrawnForContact(...), withdrawnPersonIds(...), siblingPersonIds(...) (one phone or email shared by several people); an audit writer is injectable.
- External deps and env var names: Prisma ConsentRecord, Person
- Parameterise: Purposes and channels as registries; contact resolution by email or phone configurable.
- Gotchas: (1) Never write consent state from a form directly; always go through changeConsent.
- Tests that exist and evidence: consent-and-unsubscribe.spec.ts, shared-contact-consent.spec.ts, orders-consent-and-phone.spec.ts, club consent-withdrawal.spec.ts and intake-consent-and-email.spec.ts. Born from a bug where website form boxes overwrote consent and undid STOP.

### whatsapp-cloud-api-pipeline-inbox

WhatsApp Cloud API template pipeline with caps, quiet hours and shared inbox. One template pipeline: consent check, frequency caps (4 per 24 h and 2 per 7 d outside event windows) enforced under a Postgres advisory lock together with the Message reservation, quiet hours 21:00-08:00 in the edition timezone, queued messages expire after 24 h, 15 s provider timeout, positional Cloud API parameters. Session replies only inside the 24 h window, by a human, from the shared inbox. Signed webhook for delivery status and inbound.

- Paths: `packages/db/src/whatsapp-send.ts`, `apps/web/lib/comms/whatsapp.ts`, `apps/web/lib/comms/audience.ts`, `apps/web/lib/comms/roles.ts`, `apps/web/app/api/webhooks/whatsapp`, `apps/web/app/api/internal/flush-queued-whatsapp`, `apps/web/app/(dashboard)/comms`, `apps/web/components/comms`, `packages/db/prisma/schema.prisma (Message, Thread, MessageTemplate)`
- Interface: sendWhatsApp(SendWhatsAppInput) via lib/comms/whatsapp.ts over packages/db whatsapp-send.ts; FrequencyCapExceededError, WHATSAPP_DAILY_CAP 4, WHATSAPP_WEEKLY_CAP 2, WHATSAPP_QUEUE_EXPIRY_MS 24 h, isWhatsAppQuietHours(tz), quietHoursEnd(tz), isEventDay(edition, now), renderWhatsAppTemplate, templatePlaceholders, missingTemplateVariables, whatsappBodyParameters, whatsappProviderMode(); inbound webhook; inbox actions.
- External deps and env var names: WHATSAPP_PROVIDER; WHATSAPP_ACCESS_TOKEN; WHATSAPP_PHONE_NUMBER_ID; WHATSAPP_APP_SECRET; WHATSAPP_WEBHOOK_VERIFY_TOKEN
- Parameterise: Caps and quiet hours as config; timezone from tenant; provider interface to allow other BSPs.
- Gotchas: (1) Quiet-hours messages are held and only sent by a flush job that nothing runs; held messages expire after 24 h. (2) Sends are inline requests, not queued; a slow provider holds the request (15 s timeout).
- Tests that exist and evidence: ADR 0002 and 0011 (session replies); specs on sequences and send-failure escalation; dev provider tested only. Never sent through Meta; templates are not yet approved.

### calling-exotel-twilio

Click-to-call provider abstraction (Exotel, Twilio) with call log and guards. CALLING_PROVIDER=dev|exotel|twilio, call logging with webhook status updates, a callback token for Exotel, call guards, and notes that feed the call_notes_to_structure AI feature.

- Paths: `apps/web/lib/comms/calling.ts`, `apps/web/lib/comms/call-guards.ts`, `apps/web/lib/services/calls.ts`, `apps/web/lib/actions/calls.ts`, `apps/web/app/api/webhooks/calls`, `packages/db/prisma/schema.prisma (CallLog)`
- Interface: placeCall(personId, staffId), webhook handler, CallLog model.
- External deps and env var names: CALLING_PROVIDER; EXOTEL_SID; EXOTEL_API_KEY; EXOTEL_API_TOKEN; EXOTEL_CALLER_ID; EXOTEL_WEBHOOK_TOKEN; TWILIO_ACCOUNT_SID; TWILIO_AUTH_TOKEN; TWILIO_CALLER_ID
- Parameterise: Useful only for sales-heavy apps; keep as optional module.
- Gotchas: (1) Webhook authenticity for Exotel relies on a shared token in the URL rather than a signature.
- Tests that exist and evidence: Dev provider only; the launch check adds an Exotel callback-token rule. No dedicated spec confirmed.

### wallet-passes-web-push

Apple/Google wallet passes and Web Push built on Node crypto only. No SDKs: Apple .pkpass is a stored ZIP plus SHA-1 manifest plus a hand-written DER CMS signature verified with OpenSSL; Google Wallet is an RS256 save-link JWT; Web Push is RFC 8291 encryption plus VAPID verified against the RFC test vector; the Apple pass-changed push is an HTTP/2 push to APNs. Partner desks have no accounts: key hash stored, signed cookie bound to the hash, a replaced link revokes all sessions.

- Paths: `packages/db/src/wallet`, `apps/club/src/lib/wallet`, `apps/club/e2e-wallet`, `apps/club/playwright.wallet.config.ts`, `docs/decisions/0012-club-member-card-wallet-passes.md`, `docs/club-member-card.md`
- Interface: buildPkpass(card), googleSaveLink(card), sendWebPush(subscription, payload), notify.ts, redemptions.ts, generate-vapid script.
- External deps and env var names: APPLE_WALLET_CERT; APPLE_WALLET_KEY; APPLE_WALLET_KEY_PASSPHRASE; APPLE_WALLET_WWDR_CERT; APPLE_WALLET_PASS_TYPE_ID; APPLE_WALLET_TEAM_ID; APPLE_WALLET_ORG_NAME; GOOGLE_WALLET_ISSUER_ID; GOOGLE_WALLET_SERVICE_ACCOUNT_EMAIL; GOOGLE_WALLET_PRIVATE_KEY; GOOGLE_WALLET_CLASS_SUFFIX; WEB_PUSH_VAPID_PUBLIC_KEY; WEB_PUSH_VAPID_PRIVATE_KEY; WEB_PUSH_SUBJECT
- Parameterise: Pass layout and colours as tokens; split the generic crypto (zip, cms, web-push, apns) from the membership card model.
- Gotchas: (1) Never validated on a physical device; plan a device test before relying on it.
- Tests that exist and evidence: club wallet Playwright project and member-card specs; RFC test vector and OpenSSL verification noted in ADR 0012. Nothing has been tried on a real phone.

### payments-gateway-hosted-checkout

Razorpay and Stripe hosted checkout with webhook as source of truth. Raw fetch clients, no SDKs. PAYMENTS_PROVIDER=dev|razorpay|stripe|auto. Hosted checkout through Razorpay Payment Link or Stripe Checkout Session; the signed webhook is truth, never the browser redirect. confirmOrderPayment claims PENDING to PAID with a conditional update inside a transaction together with capacity; amount and currency must match; one gateway payment id can pay only one order; a durable POST_PAYMENT_PENDING/DONE marker makes follow-up recoverable; holds last 60 minutes and the gateway session 45; reconcile on read and by sweep; PaymentEvent NEEDS_REVIEW feeds a Finance review list; CHECKOUT_ALLOWED_RETURN_ORIGINS restricts return URLs.

- Paths: `apps/web/lib/payments`, `apps/web/lib/services/order-payment.ts`, `apps/web/lib/services/ticket-holds.ts`, `apps/web/lib/services/invoice-lifecycle.ts`, `apps/web/lib/actions/payments-review.ts`, `apps/web/app/api/webhooks/payments`, `apps/web/app/api/internal/reconcile-payments`, `apps/club/src/lib/payment-gateways`, `apps/club/src/lib/services/club-checkout.ts`, `apps/web/e2e-gateway`, `packages/db/prisma/schema.prisma (Order, Payment, PaymentEvent)`
- Interface: resolvePaymentProvider(currency, env) -> { ok, provider } or a plain reason (the provider can be chosen per currency in auto mode); createHostedSession(gateway, input), fetchHostedSession, fetchGatewayPayment, classifyGatewayReference; createHeldOrder (ORDER_HOLD_MINUTES 60, GATEWAY_SESSION_MINUTES 45, MAX_OPEN_HOLDS_PER_BUYER 3); confirmOrderPayment(orderId, claim) -> ConfirmOutcome; announceOrderPaid; sendBadgesForOrder; return-urls validator.
- External deps and env var names: PAYMENTS_PROVIDER; RAZORPAY_KEY_ID; RAZORPAY_KEY_SECRET; RAZORPAY_WEBHOOK_SECRET; RAZORPAY_API_BASE_URL; STRIPE_SECRET_KEY; STRIPE_WEBHOOK_SECRET; STRIPE_API_BASE_URL; CHECKOUT_ALLOWED_RETURN_ORIGINS
- Parameterise: Generic Order/Payment model with line items and capacity hooks; GST invoice rules moved out; one copy of the gateway clients shared by all apps; pluggable provider list.
- Gotchas: (1) The web and Club gateway clients are duplicated and must be kept in step by hand. (2) A browser redirect is not proof of payment; reconcile on read and by sweeps. (3) 32-bit Int minor units cap at about 21.4M INR; flagged, unresolved. (4) No refund automation beyond status handling; order audit rows are written just after the transaction rather than inside it.
- Tests that exist and evidence: payments-clients, payments-webhook, payments-recovery, payments-to-review, checkout, invoice-payment-race, registration-payment-status specs; mock gateway (apps/web/e2e-gateway/mock-gateway.ts) with orders-gateway and memberships-gateway specs; ADR 0011 (memberships verify payment with the gateway). Never run against real gateway accounts.

### money-minor-units-currency

Money as integer minor units with per-currency totals and a disabled-currency list. Rule: integer minor units plus ISO currency, never floats, and never a total across currencies (sumByCurrency returns one entry per currency, INR first). DISABLED_CURRENCIES switches a currency off for new records while keeping existing ones displayable; the matching HIDDEN_CURRENCIES list in the UI package must stay identical and a spec enforces that. gst.ts holds India GST maths (18 percent, export of service).

- Paths: `packages/metrics/src/money.ts`, `packages/ui/src/lib/format.ts`, `apps/web/lib/currency.ts`, `apps/web/lib/gst.ts`, `apps/web/lib/api/club-pricing.ts`
- Interface: sumByCurrency(items, currencyOf, minorOf), isCurrencyEnabled(code), currencyDisabledMessage(code), formatMoney.
- External deps and env var names: none beyond TypeScript
- Parameterise: Single source for the currency list shared by metrics and UI (the duplication is a known smell); tax logic as a plug-in per country.
- Gotchas: (1) FX per transaction is not implemented; blended totals are intentionally refused.
- Tests that exist and evidence: club-currency.spec.ts, signing-invoice-currency.spec.ts, a spec that keeps the two disabled lists identical; PRD section 6 money rules.

### jobs-registry-claims-internal-endpoints

Job registry, claim-before-send locks and secret-guarded internal endpoints. Because there is deliberately no recurring scheduler (owner decision), jobs are a registry run from Admin > Operations or by POST /api/internal/<job> with an x-internal-jobs-secret header (constant-time compare; only failed attempts are rate limited) or a single tick endpoint with documented cadences. withClaim uses pg_try_advisory_xact_lock(hashtext(key)) for claim-before-send so concurrent runs do not double-send. Every run writes ScheduledJob audit rows (AuditLog entityType ScheduledJob; there is no separate model). 19 job routes exist (digests, reminders, reconcile payments, retry badges and webhooks, sequences, automations, sweeps).

- Paths: `apps/web/lib/services/job-runner.ts`, `apps/web/lib/services/job-claims.ts`, `apps/web/lib/services/job-route.ts`, `apps/web/lib/services/job-schedule.ts`, `apps/web/lib/services/job-constants.ts`, `apps/web/lib/api/internal-auth.ts`, `apps/web/app/api/internal`, `apps/web/app/(dashboard)/admin/operations`, `packages/db/prisma/schema.prisma (AuditLog rows with entityType ScheduledJob)`
- Interface: JobDefinition registry (listJobs, getJob, jobsMissingBehaviour), runJob(name, { via: console|http|tick, actorUserId }) -> JobRunOutcome, dueState(job, lastRunAt) with intervalMinutes, daytimeOnly and oncePerDay, lastRuns(), withClaim(key, fn) -> { claimed, value }, jobRoute(name) route wrapper, POST /api/internal/tick.
- External deps and env var names: INTERNAL_JOBS_SECRET; DIGEST_RECIPIENTS; Railway cron services or an external pinger (not configured)
- Parameterise: Swap the trigger (Railway cron, GitHub Actions cron, BullMQ repeatable) without touching job bodies; make cadence data.
- Gotchas: (1) No scheduler means nothing recurring runs: quiet-hours flush, webhook retries and sequences all wait for a human or an external caller. (2) Counting valid callers toward the failed-auth limit once dropped real webhooks; only wrong secrets count.
- Tests that exist and evidence: Covered through the specs for each job (membership-aging, sequence-runner-rules, saved-view-digest-authz, system-health, seed-demo-data-guard); cadence table in docs/runbook.md. Many scheduled-job rows in the runbook were never wired to a real scheduler.

### sequences-drip-runner

Sequence (drip) enrolment and runner. Multi-step email or WhatsApp sequences with a unique enrolment index, step delays, consent and quiet-hour awareness, send-failure escalation to a task, and an admin UI. Runs only when the job is called.

- Paths: `apps/web/lib/services/sequence-runner.ts`, `apps/web/lib/actions/sequences.ts`, `apps/web/lib/queries/sequences.ts`, `apps/web/components/sequences`, `apps/web/app/api/internal/run-sequences`, `packages/db/prisma/schema.prisma (Sequence, SequenceEnrolment)`
- Interface: enrol(personId, sequenceId), runDueSteps(now).
- External deps and env var names: INTERNAL_JOBS_SECRET
- Parameterise: Trigger entity generic; steps as data; channel plug-ins.
- Gotchas: (1) Staff guide copy once overpromised ('retried automatically' is only true when someone runs the job).
- Tests that exist and evidence: sequence-runner-rules, sequence-enrolment-hygiene and sequence-send-failure-escalation specs; ADR 0006 explains the no-queue boundary.

### automations-rule-engine

Trigger-condition-action automations engine with a run log. 1,224-line engine: rules fire from real call sites after the triggering write commits, run in after() so they never slow the user request, plus a date-offset and gate sweep. Actions: SEND_MESSAGE_TEMPLATE, CREATE_PLAYBOOK_TASK, ASSIGN, ESCALATE, WEBHOOK. evaluateAutomations never throws; one AutomationRun row per matching rule records why a rule did or did not fire.

- Paths: `apps/web/lib/automations/engine.ts`, `apps/web/lib/automations/task-owner.ts`, `apps/web/lib/services/automation-trigger.ts`, `apps/web/lib/actions/automations.ts`, `apps/web/components/automations`, `apps/web/app/api/internal/run-automations`, `apps/web/app/api/internal/fire-automation-trigger`, `packages/db/prisma/schema.prisma (AutomationRule, AutomationRun)`
- Interface: evaluateAutomations(triggerEvent, context), sweep(now), rule CRUD actions, AutomationRun log.
- External deps and env var names: next/server after(); Prisma
- Parameterise: Trigger and action registries so each Foundry module registers its own; split the 1.2k-line file.
- Gotchas: (1) Never break the user's real write because an automation misfired; keep that contract if extracting.
- Tests that exist and evidence: automations-engine, automations-actions and automation-rule-guardrails specs; ADR 0007 and 0006. Domain triggers are baked into the call sites.

### system-health-self-healing

System health checks with safe lazy auto-repair. 16 stuck-state checks (orders, billing, members, messaging, webhooks, automation, website), 6 safe auto-repairs, an atomic slot claim in WebsiteSetting ('health:auto-pass', 5-minute throttle), advisory-lock repairs and HEALTH_AUTO_HEAL. Replaces timers with a lazy in-request pass because no scheduler exists.

- Paths: `apps/web/lib/health`, `apps/web/lib/actions/system-health.ts`, `apps/web/app/(dashboard)/admin/health`, `apps/web/app/api/internal/health-report`
- Interface: runHealthChecks(), repair(checkId), lazy pass hook.
- External deps and env var names: HEALTH_AUTO_HEAL
- Parameterise: Check registry so each module contributes its own checks; the engine stays generic.
- Gotchas: (1) Auto-repair inside a user request adds latency and hides defects; keep it opt-in and logged.
- Tests that exist and evidence: system-health.spec.ts; section 'System health and self-healing' of docs/runbook.md; HEALTH_AUTO_HEAL is forced off in the e2e env so it does not repair rows other specs create on purpose.

### bullmq-worker-ai-queue

BullMQ worker and fail-fast AI queue readiness. Separate Node worker (BullMQ plus ioredis, tsx) consuming the ai-runs queue with graceful shutdown (WORKER_SHUTDOWN_GRACE_MS 25000). The web side checks readiness with a roughly 2 s Redis probe for connected workers and waits ENQUEUE_WAIT_MS 5 s; a pending run is identified by latencyMs IS NULL; AI_RUN_STALL_MINUTES (15) marks stalled runs. The worker is NOT deployed in production, so every AI feature is a dead end live.

- Paths: `apps/worker/src`, `apps/worker/package.json`, `apps/web/lib/services/ai-run-queue.ts`, `docs/decisions/0006-background-jobs-deferred.md`
- Interface: enqueueAiRunJob(payload), aiQueueReadiness() (ready or not, with a message), AiQueueUnavailableError, AI_NOT_SET_UP_MESSAGE; worker src/index.ts, process-ai-run.ts and redis.ts.
- External deps and env var names: bullmq ^5.34.4; ioredis ^5.4.2; REDIS_URL; AI_RUN_QUEUE_NAME; WORKER_SHUTDOWN_GRACE_MS; AI_RUN_STALL_MINUTES
- Parameterise: Queue name, job processors registry; add Sentry and a health endpoint to the worker.
- Gotchas: (1) Deploy the worker service or the feature is dead; the readiness check turns a silent hang into an immediate message. (2) No PROCESSING status exists; pending is inferred from latencyMs IS NULL.
- Tests that exist and evidence: ai-worker-queue, ai-queue-failfast and ai-worker-features specs; ADR 0006 (confirmed on 2026-09-17 that the worker was never deployed and every AI feature sat 'processing' forever).

### ai-feature-runner-guardrails

runAiFeature: forced-tool structured output, zod validation, confidence gate, budgets and cost. Single entry runAiFeature(): a forced emit_suggestion tool call returns JSON validated by zod (an AI_OUTPUT_SCHEMAS registry); any failure degrades to a confidence-0 'needs review' envelope; MIN_CONFIDENCE_THRESHOLD 0.6; per-feature monthly budget with an 80 percent warning email and auto-disable at 100 percent; cost from a prefix-matched price table (unknown models priced at the highest tier; fixed USD to INR 90); AiRun rows with status SUGGESTED/ACCEPTED/EDITED/REJECTED/AUTO_APPLIED; versioned prompt files; runAiSelfTest; AI_PROVIDER=dev|anthropic. 11 features A1-A11; Awards AI may flag but never scores; no customer-facing AI.

- Paths: `packages/ai/src/client.ts`, `packages/ai/src/index.ts`, `packages/ai/src/trigger-schema.ts`, `packages/ai/src/output-schemas.ts`, `packages/ai/src/features`, `packages/ai/prompts`, `packages/db/prisma/schema.prisma (AiRun, AiFeatureBudget)`, `apps/web/lib/ai-feature-labels.ts`, `apps/web/lib/ai-feature-roles.ts`
- Interface: runAiFeature<T>(RunAiFeatureInput<T>) -> AiFeatureRunResult; modelForFeature(key), priceForModel(model), estimateCostMinor(model, tokensIn, tokensOut), usesForcedToolChoice(model), buildMessageRequest(...), degrade(...) -> AiSuggestionEnvelope, AiFeatureDisabledError, aiRequestTimeoutMs(env), AI_FEATURE_KEYS, AiSuggestionEnvelope zod schema, DEFAULT_MONTHLY_BUDGET_MINOR, MIN_CONFIDENCE_THRESHOLD, BUDGET_WARNING_FRACTION 0.8; a test hook swaps the Anthropic client.
- External deps and env var names: @anthropic-ai/sdk ^0.125.0; ANTHROPIC_API_KEY; AI_PROVIDER; AI_MODEL_FULL; AI_MODEL_CHEAP; AI_TOOL_CHOICE; AI_REQUEST_TIMEOUT_MS
- Parameterise: Feature registry fed by app modules; price table and FX from config; model ids from env; budget scope per tenant.
- Gotchas: (1) Models Sonnet 5.5, Opus 5.5, Fable 5.1 and Mythos 5.1 reject a forced tool_choice; use AI_TOOL_CHOICE=auto for them. (2) Keep model ids env-overridable and expose a self-test button so a bad id is caught early. (3) The fixed INR rate and a hard-coded price table drift; review quarterly.
- Tests that exist and evidence: ai-integrity-and-cost.spec.ts, ai-review-queue.spec.ts, ai-worker-features.spec.ts; prompt files are versioned. Never called with a real Anthropic key. 'claude-haiku-5' did not exist and a silent 404 degraded 7 of 11 features to needs-review; newer models reject forced tool_choice.

### ai-review-queue-budget-ui

AI run review queue, self-test and budget screens. Human-in-the-loop review of AI suggestions: accept, edit, reject; stalled-run display; per-feature budget and spend; self-test; role gating per feature. Pairs with the runner.

- Paths: `apps/web/app/(dashboard)/admin/ai-runs`, `apps/web/components/admin/ai-runs-client.tsx`, `apps/web/lib/actions/ai-runs.ts`, `apps/web/lib/queries/ai-runs.ts`, `apps/web/lib/actions/entity-resolution.ts`
- Interface: Server actions acceptRun, editRun, rejectRun; page /admin/ai-runs.
- External deps and env var names: Prisma AiRun, AiFeatureBudget
- Parameterise: Generic entity apply hooks per feature (what accepting does).
- Gotchas: (1) Accepting a suggestion must go through the same guards and audit as a manual edit.
- Tests that exist and evidence: ai-review-queue.spec.ts, ai-queue-failfast.spec.ts; docs/runbook.md AI section.

### explainable-learning

Explainable learning from the app's own data (default off). Fits deal-stage chances and lead-score lift from the app's own history, blended n/(n+10), clamped to +/-15 and +/-10 points with minimum sample sizes (20, 30, 10), shows a preview and an explanation, default off, with LEARNING_AUTO_REFRESH and a daily lazy refresh.

- Paths: `apps/web/lib/learning`, `apps/web/lib/actions/learning.ts`, `apps/web/app/(dashboard)/admin/learning`, `docs/decisions/0013-explainable-learning-from-our-own-data.md`
- Interface: refreshModel(), describeModel(), applyBlend(prior, stats).
- External deps and env var names: LEARNING_AUTO_REFRESH
- Parameterise: Only the shrinkage-and-clamp pattern is reusable; model inputs are domain specific.
- Gotchas: (1) Disabled by default for a reason: owner wanted every number explainable.
- Tests that exist and evidence: learning.spec.ts and learning-library.spec.ts (pure-logic specs live in the e2e folder); ADR 0013.

### pdf-chromium-share-cards

PDF and PNG share cards from print-styled pages via headless Chromium. Reports are normal Next pages with print CSS; playwright-core renders them to PDF or PNG. RenderSlots semaphore caps concurrent Chromium (REPORT_PDF_MAX_CONCURRENT 1-8, default 2, waits 15 s then 429 with Retry-After, max 6 queued), per-person quota (30 per 10 minutes, a sponsor contact 5), a short-lived session for the headless browser, and a 'print-ready page' fallback when Chromium is missing.

- Paths: `apps/web/lib/reports/chromium.ts`, `apps/web/lib/reports/pdf-fallback.ts`, `apps/web/lib/reports/pdf-limits.ts`, `apps/web/lib/reports/pdf-route.ts`, `apps/web/lib/reports/pdf-session.ts`, `apps/web/app/api/reports`, `apps/web/app/api/social-card`, `docs/decisions/0005-pdf-and-image-rendering-via-headless-chromium.md`
- Interface: pdfRoute(handler, { path, filename }), RenderSlots.acquire(), reportRenderOrigin(), fallback response.
- External deps and env var names: playwright-core; REPORT_PDF_MAX_CONCURRENT; CHROMIUM_EXECUTABLE_PATH; APP_BASE_URL
- Parameterise: Provide a Dockerfile layer with Chromium; swap the session mechanism; template names as config.
- Gotchas: (1) Each render is hundreds of MB for seconds; keep the concurrency cap. (2) Chromium must exist in the Railway image; the fallback only prints a page.
- Tests that exist and evidence: report-pdf.spec.ts tests the limit rules directly (the limits file is free of server-only imports); ADR 0005; docs/runbook.md 'PDF in production'.

### object-storage-uploads

S3-compatible object storage (R2 or S3) with hand-signed client and upload route. STORAGE_PROVIDER=dev|r2|s3. The S3-compatible client is hand-signed (checked against AWS published examples) so no SDK is needed at runtime. Keys are '<uuid>.<ext>' only; allowed types png, jpeg, webp and pdf; stored URL is the bucket or CDN public URL and the app never proxies media; the dev disk provider is refused on Railway; STORAGE_KEY_PREFIX separates environments; deleteObject reports deleted, nothing_to_delete or failed.

- Paths: `apps/web/lib/storage.ts`, `apps/web/lib/storage-s3.ts`, `apps/web/lib/uploads/upload-file.ts`, `apps/web/app/api/uploads`, `docs/runbook.md (File storage)`
- Interface: saveUpload({ buffer, mimeType }) -> { key, url, provider }, deleteStoredUpload(url) -> deleted | nothing_to_delete | failed, readDevUpload(key), resolveStorageProvider(env), resolveS3Config(provider, env), signAwsV4(input), putObject(...), publicObjectUrl(cfg, key), objectKeyFromPublicUrl; POST /api/uploads; GET /api/uploads/[key] serves dev files only.
- External deps and env var names: STORAGE_PROVIDER; STORAGE_KEY_PREFIX; R2_ACCOUNT_ID; R2_ACCESS_KEY_ID; R2_SECRET_ACCESS_KEY; R2_BUCKET; R2_UPLOADS_BUCKET; R2_ENDPOINT; R2_PUBLIC_BASE_URL; S3_ACCESS_KEY_ID; S3_SECRET_ACCESS_KEY; S3_BUCKET; S3_ENDPOINT; S3_REGION; S3_FORCE_PATH_STYLE; S3_PUBLIC_BASE_URL
- Parameterise: Allowed mime list and size limits as config; add signed private URLs for non-public files.
- Gotchas: (1) No virus scanning, no size-limit details confirmed beyond the route; no private bucket mode.
- Tests that exist and evidence: object-storage.spec.ts; runbook and launch-config document bucket CORS and public base URL.

### db-backup-script

Nightly pg_dump to S3-compatible storage script. pg_dump piped through gzip and uploaded to an S3-compatible bucket with @aws-sdk/client-s3, with a documented restore test. It is not scheduled anywhere yet.

- Paths: `packages/db/scripts/nightly-backup.mjs`, `docs/runbook.md (Backups and restore test)`
- Interface: node packages/db/scripts/nightly-backup.mjs.
- External deps and env var names: @aws-sdk/client-s3; pg_dump binary; DATABASE_URL; BACKUP_DIR; S3_* or R2_* bucket variables
- Parameterise: Retention, prefix and bucket from config; add a verify-by-restore job.
- Gotchas: (1) An unscheduled backup is not a backup; test the restore.
- Tests that exist and evidence: Documented restore steps in docs/runbook.md; no spec; not on a schedule (Railway cron not configured).

### db-migration-guard-launch-reset

Guarded migration deploy, production-seed guards and launch reset. pnpm db:deploy scans only PENDING migrations (compared to _prisma_migrations) for DROP TABLE, DROP COLUMN, DROP DATABASE, DROP SCHEMA, TRUNCATE and DELETE FROM and blocks unless ALLOW_DESTRUCTIVE_MIGRATION=true; it fails closed when history cannot be read; comments are stripped before scanning; --check reports only. launch-reset removes demo data (dry run by default, --confirm --expect-host, one transaction, one LAUNCH_RESET audit row). Seeding and /api/internal/seed-demo-data answer 404 or refuse in production unless ALLOW_DEMO_SEED=true.

- Paths: `packages/db/scripts/guarded-deploy.mjs`, `packages/db/prisma/migrations`, `packages/db/prisma/seed.ts`, `scripts/launch-reset.ts`, `apps/web/app/api/internal/seed-demo-data`
- Interface: node scripts/guarded-deploy.mjs [--check]; pnpm launch:reset [--confirm --expect-host=...].
- External deps and env var names: prisma migrate deploy; ALLOW_DESTRUCTIVE_MIGRATION; ALLOW_DEMO_SEED; DATABASE_URL; SHADOW_DATABASE_URL
- Parameterise: Entity list in launch-reset becomes a registry of 'demo data owners'; patterns list configurable.
- Gotchas: (1) pnpm --filter @isw/db deploy collides with pnpm's built-in deploy; use 'run deploy'. (2) Migrations must be additive and never depend on data (a data-dependent constraint can wedge a deploy); awards unique indexes are skipped with a NOTICE when duplicates exist and the preflight prints the CREATE UNIQUE INDEX. (3) Set the pre-deploy command by hand in Railway or new code runs on an old schema.
- Tests that exist and evidence: guarded-deploy.spec.ts, seed-production-guard.spec.ts, seed-demo-data-guard.spec.ts, launch-check-script.spec.ts; the guard bug (blocking all later deploys after one applied destructive migration) is fixed and documented.

### db-client-pool-search-helpers

Prisma client singleton, bounded pool and case-insensitive helpers. Singleton Prisma client on globalThis, DATABASE_POOL_SIZE and DATABASE_POOL_TIMEOUT (default 10 connections and 20 s wait in production), a documented connection budget (replicas times pool against max_connections), and case-insensitive match helpers.

- Paths: `packages/db/src/client.ts`, `packages/db/src/pool.ts`, `packages/db/src/insensitive.ts`, `packages/db/src/index.ts`, `packages/db/package.json`
- Interface: prisma (singleton), withPoolParams(url), insensitive(field, value).
- External deps and env var names: @prisma/client ^6.5.0; DATABASE_URL; DATABASE_POOL_SIZE; DATABASE_POOL_TIMEOUT
- Parameterise: None beyond naming.
- Gotchas: (1) Postgres on Railway has a connection ceiling; web, club and worker each hold a pool.
- Tests that exist and evidence: Launch check reads the connection budget; Prisma default pool is CPUs x 2 + 1 per process and sees the host CPU count in containers, which is why it is bounded.

### dpdp-erasure-workflow

DPDP/GDPR erasure workflow (anonymise, not delete). Request intake from the member app and the website, a staff queue, anonymisation of personal fields across entities while keeping finance and audit rows, scrubbing of audit snapshots, and a record of what was erased versus kept (documented in the runbook). 1,200-line action file.

- Paths: `apps/web/lib/actions/data-protection.ts`, `packages/db/src/data-protection.ts`, `apps/web/lib/queries/data-protection.ts`, `apps/web/app/(dashboard)/admin/data-requests`, `apps/web/components/admin/data-requests-queue.tsx`, `apps/club/src/lib/actions`, `packages/db/prisma/schema.prisma (DataDeletionRequest)`
- Interface: requestErasure(personId), reviewRequest, executeErasure(requestId), erasure completeness check.
- External deps and env var names: GRIEVANCE_OFFICER_NAME; GRIEVANCE_OFFICER_EMAIL; LEGAL_ENTITY_NAME
- Parameterise: Registry where each module declares which of its columns hold personal data and how to anonymise them.
- Gotchas: (1) Erasure completeness must be tested whenever a model gains personal fields.
- Tests that exist and evidence: erasure-completeness.spec.ts and club request-data-deletion.spec.ts; runbook section on DPDP erasure; PRD section 14.

### metrics-semantic-layer

Semantic metrics layer with memoised queries and documented formulas. Rule: no ad-hoc SQL in components; each metric is defined once with a description, formula and caveats. createQueryMemo shares identical sub-queries across a registry pass. Edition, club (lifecycle, usage, cohort), leadership, analytics, data-quality, gate-health and lead-score metrics, plus a public allowlist.

- Paths: `packages/metrics/src`, `apps/web/lib/queries/leadership.ts`, `apps/web/app/(dashboard)/leadership`, `apps/web/lib/api/public-metrics.ts`
- Interface: Metric result type with label, unit, value, notCaptured, asOf, definition, formula, source and caveats (types.ts); createQueryMemo()/noMemo (memo.ts); sumByCurrency and currency helpers (money.ts); edition, gate-health, analytics, club-lifecycle, club-metrics, club-usage, data-quality, lead-score and leadership metric functions.
- External deps and env var names: @isw/db
- Parameterise: Move generic types, memo and money to a base package; per-app metrics register themselves.
- Gotchas: (1) Totals across currencies are refused; return one value per currency.
- Tests that exist and evidence: club-card-analytics.spec.ts, leadership and analytics specs; 5.4k lines; PRD section 10.

### site-sync-change-stamps

Change-stamp sync between the console and the public website. Each content kind writes a change stamp (WebsiteSetting key sync:<kind>); the site calls a cheap /sync endpoint, revalidates tagged caches only when stamps move, and the console can ping SITE_REVALIDATE_URL. Avoids websockets and timers.

- Paths: `apps/web/lib/site-sync.ts`, `apps/web/lib/site-sync-tags.ts`, `apps/web/lib/website-content.ts`, `apps/web/app/api/public/v1`, `apps/site/e2e/sync.spec.ts`
- Interface: bumpSyncStamp(kind), GET /api/public/v1/sync, revalidate tags.
- External deps and env var names: SITE_REVALIDATE_URL; SITE_REVALIDATE_SECRET; SITE_URL; SITE_BASE_URL
- Parameterise: Kinds as registry.
- Gotchas: (1) Stamp bump must happen after the write commits.
- Tests that exist and evidence: apps/site e2e sync.spec.ts against a mock API; runbook 'Public website and API connection'.

### saved-views-exports-digests

Saved views, CSV export and scheduled email digests. Users save filters as views, export to CSV, and subscribe to emailed digests. Authorization is re-checked for the recipient at send time. Daily and weekly digests share the same job pattern.

- Paths: `apps/web/lib/actions/saved-views.ts`, `apps/web/lib/queries/saved-views.ts`, `apps/web/lib/services/saved-view-digests.ts`, `apps/web/lib/services/exports.ts`, `apps/web/lib/csv.ts`, `apps/web/lib/services/daily-digest.ts`, `apps/web/lib/services/weekly-digest.ts`, `apps/web/app/api/internal/send-saved-view-digests`, `packages/db/prisma/schema.prisma (SavedView)`
- Interface: saveView, runSavedViewDigests(now), exportCsv(entity, filters).
- External deps and env var names: DIGEST_RECIPIENTS
- Parameterise: View schema per entity from a registry; CSV column sets as data.
- Gotchas: (1) Digest content must be filtered by the recipient's current permissions, not the creator's.
- Tests that exist and evidence: saved-view-digest-authz.spec.ts, finance-today-export.spec.ts.

### command-palette-search

Command palette with a role-filtered search endpoint. cmdk-based palette backed by /api/search that only returns entities the caller may see, plus navigation commands from nav-config.

- Paths: `apps/web/app/api/search`, `apps/web/components/shell/command-palette-provider.tsx`, `packages/ui/src/components/command-palette.tsx`, `apps/web/lib/nav-config.ts`
- Interface: CommandPaletteProvider, /api/search?q=.
- External deps and env var names: cmdk ^1.0.4
- Parameterise: Searchable entity registry.
- Gotchas: (1) Search results must go through the same authorization as the pages.
- Tests that exist and evidence: search-access.spec.ts.

### admin-operations-console

Admin console pages (users, audit, operations, health, AI runs, webhooks, data requests, seasons). Reference admin surface: role management, job runner, system health, AI review, webhooks, API keys, email suppression, data requests, season and venue management, format templates, getting-started checklist.

- Paths: `apps/web/app/(dashboard)/admin`, `apps/web/components/admin`, `apps/web/lib/actions/admin-ops.ts`, `apps/web/lib/actions/operations.ts`, `apps/web/lib/getting-started.ts`
- Interface: Next App Router pages under /admin guarded by requireRole(SUPER_ADMIN or specific roles).
- External deps and env var names: @isw/ui components
- Parameterise: Each Foundry module contributes its admin panel; shell supplies layout.
- Gotchas: (1) Keep every admin page behind a role check (the ratchet spec enforces it).
- Tests that exist and evidence: Many admin specs (admin-grant-booth-staff, admin-super-admin-guards, system-health, ai-review-queue, webhook-delivery); runbook documents each screen.

### app-shell-nav-layout

Dashboard shell: sidebar, topbar, role-aware nav, skeletons and error pages. Shell chrome with role-filtered nav config, command palette hook, edition-not-found state, page skeletons and the forbidden, error and not-found pages.

- Paths: `apps/web/components/shell`, `apps/web/lib/nav-config.ts`, `apps/web/app/(dashboard)/layout.tsx`, `apps/web/app/error.tsx`, `apps/web/app/global-error.tsx`, `apps/web/app/forbidden.tsx`, `apps/web/app/not-found.tsx`, `apps/web/app/(dashboard)/loading.tsx`
- Interface: ShellChrome, Sidebar, Topbar, NAV_CONFIG with required roles per item.
- External deps and env var names: lucide-react; @isw/ui
- Parameterise: Nav items from module manifests.
- Gotchas: (1) Hiding a nav item is not access control.
- Tests that exist and evidence: Used by every console page; a11y Playwright project covers key pages. Design details belong to the design lens.

### offline-door-scanner

Offline-tolerant QR door scanner with atomic check-in. Camera scanner that works on a flaky venue network: roster download, IndexedDB queue, 10 s timeout and retry, 'Needs attention' list, scans timestamped at scan time, DUPLICATE and TICKET_VOID answers, atomic check-in with capacity locking, attendance locked after the +3 gate with a Super Admin override that needs a reason. Self-hosted WASM barcode decoder (barcode-detector) with CDN fallback. Booth lead scan reuses it.

- Paths: `apps/web/app/(dashboard)/delegates/scanner`, `apps/web/app/api/delegates/checkin`, `apps/web/lib/services/check-in.ts`, `apps/web/lib/scan-time.ts`, `apps/web/public/sw.js`, `apps/web/public/scanner-decoder`, `apps/web/app/(dashboard)/booth`
- Interface: POST /api/delegates/checkin returning SUCCESS/DUPLICATE/TICKET_VOID/NOT_FOUND/LOCKED/ERROR; scanner client with queue.
- External deps and env var names: barcode-detector ^3.2.2; service worker public/sw.js; Permissions-Policy camera
- Parameterise: Entity (ticket, member) and lock rules as hooks.
- Gotchas: (1) Camera needs HTTPS and a Permissions-Policy allowance only on the scanner route.
- Tests that exist and evidence: check-in.spec.ts, scanner-camera.spec.ts, booth-scanner.spec.ts; PRD AC3.x criteria.

### public-website-app

Public marketing site app that reads the platform API (no DB). Separate Next app with no database: zod-typed client over the public read API (ISR and tags), signed write client for forms, a mock ISW API for e2e and local dev, llms.txt, calendar and share-card helpers. Content pages and a government schemes dataset are domain content.

- Paths: `apps/site/src`, `apps/site/app`, `apps/site/e2e`, `apps/site/e2e/mock-api`, `apps/site/scripts`, `apps/site/README.md`
- Interface: isw-api.ts typed fetchers, isw-write.ts signed writers, dev-mock script.
- External deps and env var names: ISW_API_URL; ISW_API_KEY; ISW_API_HMAC_SECRET; ISW_PUBLIC_READ_KEY; SITE_REVALIDATE_SECRET
- Parameterise: API base and typed schemas generated from the platform's OpenAPI or zod.
- Gotchas: (1) Site must keep working when the API is down (cached reads).
- Tests that exist and evidence: 11 e2e specs including a11y, sync, writes, backend-content and contact-form against the mock API; README.

### club-membership-app

Member app: join, renew, card, partner desk, offers (membership subscription pattern). Separate app (ADR 0004) for paid memberships: tiers and pricing, join and renew flows with gateway verification, append-only MembershipEvent, member card with wallet passes, partner desk without accounts, offers and redemptions, notification centre, directory opt-in, legal pages, data deletion request.

- Paths: `apps/club/app`, `apps/club/src`, `apps/club/e2e`, `apps/web/app/(dashboard)/club`, `apps/web/components/club`, `apps/web/lib/api/membership-payment.ts`, `apps/web/lib/services/membership-aging.ts`, `apps/web/lib/services/renewal-reminders.ts`
- Interface: Routes under apps/club/app; membership API on the web app.
- External deps and env var names: CLUB_BASE_URL; NEXT_PUBLIC_CLUB_URL; OIDC_CLUB_*; payment gateway and wallet variables
- Parameterise: Tier model and benefit types as data; only the subscription-plus-card skeleton is generic.
- Gotchas: (1) Duplicated config, rate-limit and gateway code lives in the club app; extract before reuse.
- Tests that exist and evidence: 16 apps/club e2e specs plus gateway, signin, wallet and prod projects; docs/club-member-card.md.

### playbook-gates-workflow

Gated playbook tasks with waivers, escalation and lifecycle rules. 30-day city playbook of tasks with gates, waivers, owners by role and T+1/T+3/T+5 escalation; edition lifecycle ANNOUNCE/SELL/LIVE/ARCHIVE; clone from format templates. The gate-with-waiver pattern is reusable; the content is event specific.

- Paths: `apps/web/lib/gates.ts`, `apps/web/lib/edition-lifecycle-rules.ts`, `apps/web/lib/format-templates.ts`, `apps/web/app/(dashboard)/editions`, `apps/web/app/api/internal/escalate-overdue-tasks`
- Interface: gate evaluation functions, template clone action.
- External deps and env var names: Prisma PlaybookTask, Edition, FormatTemplate
- Parameterise: Generic 'checklist with gates and waivers' module for any project-management-style app.
- Gotchas: (1) Gate health feeds metrics; keep the definition in one place.
- Tests that exist and evidence: edition-confirm-gates.spec.ts, edition-gates-and-edit.spec.ts, edition-lifecycle-rules.spec.ts; PRD section 7.

### awards-jury-audit-pack

Awards nominations, jury scoring (append-only) and audit pack. Nominations, conflict-of-interest, append-only JuryScore, AI integrity check that may only flag, a printable audit pack, unique-index integrity guards. The append-only review-panel pattern generalises to grant or hackathon judging.

- Paths: `apps/web/app/(dashboard)/awards`, `apps/web/app/api/awards`, `apps/web/lib/actions/awards.ts`, `apps/web/lib/queries/awards.ts`, `apps/web/lib/awards-shared.ts`, `apps/web/lib/services/jury-people.ts`, `apps/web/lib/services/nomination-billing.ts`
- Interface: Server actions and pages under /awards.
- External deps and env var names: Prisma Nomination, JuryScore
- Parameterise: Rubric as data; panel and round model generic.
- Gotchas: (1) Integrity indexes are skipped with a NOTICE when duplicates exist; preflight prints the fix.
- Tests that exist and evidence: jury-scoring.spec.ts, awards-scoring-lock.spec.ts, awards-integrity.spec.ts; the preflight checks the awards integrity indexes.

### sponsorship-crm-finance

Sponsorship deals, deliverables, invoices, budget and vendor payments. Deal pipeline with stages and tiers, deliverables, 40/40/20 invoice schedule with 18 percent GST and export of service, reversal rows instead of edits, WRITTEN_OFF, budget lines with a higher-of derivation, vendor bills and payments, sponsor reports and renewals.

- Paths: `apps/web/app/(dashboard)/sponsorship`, `apps/web/app/(dashboard)/finance`, `apps/web/app/(dashboard)/vendors`, `apps/web/lib/actions/deals.ts`, `apps/web/lib/actions/finance.ts`, `apps/web/lib/actions/invoices.ts`, `apps/web/lib/actions/vendors.ts`, `apps/web/lib/services/deal-routing.ts`, `apps/web/lib/services/budget-costs.ts`, `apps/web/lib/services/invoice-overdue.ts`, `docs/decisions/0010-finance-corrections-and-cost-derivation.md`
- Interface: Server actions and pages under /sponsorship, /finance, /vendors.
- External deps and env var names: Prisma Deal, DealStageHistory, Deliverable, Invoice, Payment, BudgetLine, PurchaseOrder, VendorBill, VendorPayment, RateCard
- Parameterise: Reversal-row and append-only corrections pattern is reusable; pipeline stages and tiers are data.
- Gotchas: (1) Finance corrections are appended, never edited.
- Tests that exist and evidence: Many specs: deal-edit-and-value-guard, sponsorship-deal-signing, invoice-payment-race, vendor-bill-payment, vendor-payment-reversal; ADR 0010 and 0011.

### fund-connect-matching

Investor-startup slot booking and AI matching. Investor availability slots, AI-suggested matches, meetings, +90/+180-day outcome follow-ups with one-tap signed links and nudges. Domain specific.

- Paths: `apps/web/app/(dashboard)/fund-connect`, `apps/web/lib/services/fund-connect-slots.ts`, `apps/web/lib/services/fund-connect-meetings.ts`, `apps/web/lib/services/fund-connect-followups.ts`, `apps/web/lib/services/fundconnect-nudges.ts`, `apps/web/app/investor`, `packages/ai/prompts/fund-connect-matching.ts`
- Interface: Pages and services as listed.
- External deps and env var names: Prisma InvestorProfile, FundConnectSlot, FundConnectMeeting, PitchApplication
- Parameterise: Generic 'scheduling two-sided matches' only if another app needs it.
- Gotchas: (1) Investor links are signed, expiring and revocable.
- Tests that exist and evidence: fund-connect-board, fund-connect-followup-backlog, fund-connect-investor-page, fund-connect-meeting-request, fundconnect-nudge-window and investor-minimum-gate specs; the investor portal is token gated.

### staff-guide-generator

In-app staff guide with Playwright-refreshed screenshots. Guide content as typed TypeScript modules with screenshots regenerated by a dedicated Playwright config, so documentation can be refreshed from the running app.

- Paths: `apps/web/lib/guide`, `apps/web/app/(dashboard)/guide`, `apps/web/playwright.guide.config.ts`, `apps/web/e2e-guide`, `apps/web/public/guide`
- Interface: guide content types, screenshot task.
- External deps and env var names: @playwright/test
- Parameterise: Guide topics as module manifests.
- Gotchas: (1) Copy rots; add a spec that checks claims against behaviour.
- Tests that exist and evidence: staff-guide.spec.ts; known gap: some copy overpromises ('Mark sent' only changes status; 'retried automatically' only when someone runs the job).

### playwright-e2e-harness

Playwright e2e harness on a real Postgres with reseeding and many project configs. All tests are Playwright against a real next dev (or next start for the prod suites) and Postgres 16. globalSetup reseeds through the same pnpm seed command a human runs and creates a fixed e2e ApiKey; env.ts holds dev-only defaults for every provider and secret (all providers dev). Single worker, no parallelism by design. Extra configs: axe WCAG 2.1 AA, mock Razorpay and Stripe gateway, sign-in, webhooks, production build, wallet, guide. e2e-db.sh creates a per-package database; E2E_PORT and E2E_DATABASE_URL allow parallel worktrees. 219 spec files and about 1,070 test blocks; pure-logic specs live here too (no unit runner).

- Paths: `apps/web/playwright.config.ts`, `apps/web/playwright.a11y.config.ts`, `apps/web/playwright.gateway.config.ts`, `apps/web/playwright.prod.config.ts`, `apps/web/playwright.signin.config.ts`, `apps/web/playwright.webhooks.config.ts`, `apps/web/e2e/global-setup.ts`, `apps/web/e2e/env.ts`, `apps/web/e2e/helpers`, `apps/web/e2e-gateway/mock-gateway.ts`, `apps/club/playwright.config.ts`, `apps/site/playwright.config.ts`, `scripts/e2e-db.sh`
- Interface: pnpm --filter @isw/web exec playwright test [--config ...]; scripts/e2e-db.sh <name>.
- External deps and env var names: @playwright/test ^1.49.1; @axe-core/playwright ^4.13.0; E2E_PORT; E2E_DATABASE_URL; E2E_SERVER_TIMEOUT; Postgres 16
- Parameterise: Template env.ts, global-setup, helpers (login, crypto, throwaway-db) and gateway mocks for any new app.
- Gotchas: (1) Never use pkill -f; kill by captured PID. (2) At most about 20 spec files per Playwright run on this machine class. (3) next dev does not redact server-action errors; keep a prod-mode project for such checks. (4) A first request that compiles a route can time out on a busy machine; reruns use --last-failed.
- Tests that exist and evidence: Runs in CI and scripts/verify-all.sh; PRD named critical paths (check-in, checkout, jury, badge delivery) are covered.

### local-verify-all-gate

verify-all.sh sharded local release gate. Runs typecheck, lint, three builds, the default web suite in six shards, a11y, gateway, signin, webhooks, prod, club and site steps sequentially, never stopping at the first failure, with one rerun of failures using --last-failed and a status.txt of PASS, PASS-ON-RERUN or FAIL per step.

- Paths: `scripts/verify-all.sh`, `scripts/e2e-db.sh`
- Interface: scripts/verify-all.sh [outdir] [step ...].
- External deps and env var names: bash; local Postgres role able to create databases
- Parameterise: Step list generated from workspace configs.
- Gotchas: (1) Needs a Postgres where the role can create databases; restarts the service if down.
- Tests that exist and evidence: Documented as the real gate because CI never ran (GitHub Actions billing blocked it).

### ci-github-actions

GitHub Actions pipeline (lint, typecheck, e2e matrix, build, audit). Jobs: lint-and-typecheck, e2e-web, e2e-club, a11y-web, build (production builds of web, club and site plus worker typecheck), e2e-extra (matrix of 8), e2e-site and a non-blocking pnpm audit --prod --audit-level=high. Postgres service container, Node 22, all providers on dev so no real credentials are needed.

- Paths: `.github/workflows/ci.yml`
- Interface: workflow file.
- External deps and env var names: GitHub Actions; postgres service image; throwaway CI-only DB and auth placeholders (kind only)
- Parameterise: Matrix from workspace list; cache keys; env block from a shared template.
- Gotchas: (1) Verify it on a running account before relying on it.
- Tests that exist and evidence: Never actually ran (billing blocked); no check ever gated a merge. Treat as an unverified template.

### railway-deploy-runbook

Railway deploy, rollback, key rotation and event-day runbook for a non-technical owner. 1,196-line runbook (local trial, deploy and rollback, env vars, integration turn-on steps, roles and expiry, migrations, backups, event-day scale and incident handling, key rotation table, jobs table, health, learning, erasure, legal pages, storage, PDF, public API, consent, member card), plus a launch config reference, a launch checklist and a remaining-work log. No railway.json or Dockerfile is committed on purpose: all service config lives in the dashboard.

- Paths: `docs/runbook.md`, `docs/launch-config.md`, `docs/launch-checklist.md`, `docs/launch-remaining-work.md`
- Interface: Markdown documents.
- External deps and env var names: Railway services web, club, worker, site, Postgres, Redis; RAILWAY_ENVIRONMENT_NAME
- Parameterise: Template with app-specific sections generated from module manifests.
- Gotchas: (1) A committed railway.json would override dashboard values, hence none. (2) PR environments must not inherit live secrets; services once tracked the wrong default branch.
- Tests that exist and evidence: Authored alongside the launch-hardening packages and used as the owner's operating guide; the lessons in it come from real incidents.

### monorepo-pnpm-ts-shell

pnpm workspace, strict TypeScript and shared lint config. pnpm 10 workspaces (apps/*, packages/*), Node 22, TypeScript strict with noUncheckedIndexedAccess and Bundler resolution, shamefully-hoist for Prisma, root scripts for launch:check, launch:reset, db:deploy, postinstall prisma generate, ESLint 9 flat configs, and the no-restricted-syntax rule for server actions.

- Paths: `package.json`, `pnpm-workspace.yaml`, `tsconfig.base.json`, `.npmrc`, `.nvmrc`, `.editorconfig`, `apps/web/eslint.config.mjs`, `packages/ui/eslint.config.mjs`
- Interface: root scripts.
- External deps and env var names: pnpm@10.33.0; node >=20; typescript ^5.7.3; eslint ^9.17
- Parameterise: Scope name (@isw) and app list.
- Gotchas: (1) pnpm.onlyBuiltDependencies must list native build deps.
- Tests that exist and evidence: Used by all 8 workspaces daily.

### ui-kit-shadcn-package

@isw/ui shared component package (shadcn style). Radix-based primitives: avatar, button, card, command palette, data table, dialog, dropdown, empty state, form (react-hook-form), kanban, logo, metric tile, page header, pagination, popover, scroll area, select, sheet, skeleton, status pill, tabs, toast, tooltip, plus cn, format and use-return-focus helpers. Visual detail is for the design lens.

- Paths: `packages/ui/src/components`, `packages/ui/src/index.ts`, `packages/ui/src/lib`, `apps/web/components/shared`
- Interface: Named exports from @isw/ui.
- External deps and env var names: @radix-ui/*; class-variance-authority; tailwind-merge; lucide-react; sonner; @tanstack/react-table; react-hook-form
- Parameterise: Brand tokens only.
- Gotchas: (1) format.ts HIDDEN_CURRENCIES must stay identical to metrics DISABLED_CURRENCIES.
- Tests that exist and evidence: Used by all apps; a11y project checks key flows.

### design-tokens-tailwind-preset

Tailwind preset and CSS variables carrying the brand tokens. Brand palette and radius scale exposed as a Tailwind preset consumed by web, club and site. Details are left to the design lens.

- Paths: `packages/ui/tailwind-preset.ts`, `packages/ui/src/styles.css`, `apps/web/tailwind.config.ts`
- Interface: preset import in each tailwind.config.ts.
- External deps and env var names: tailwindcss ^3.4.17; tailwindcss-animate
- Parameterise: Swap token values.
- Gotchas: (1) Tailwind 3 pinned; plan a migration path for v4.
- Tests that exist and evidence: Shared by three apps.

### hardening-rules-owner-decisions

Launch-hardening engineering rules and recorded owner decisions. 88-line rules file: what an engineer may and may not change, how owner decisions (for example keeping DISABLE_AUTH) are respected and surfaced, additive-migration rule, WARN-not-throw boot checks, and the PRD section 16 non-negotiables (server-side authz on every query, append-only money and consent records, integer minor units).

- Paths: `docs/launch-hardening-rules.md`, `docs/ISW-OS-PRD.md (section 16)`
- Interface: Markdown rules loaded by every agent.
- External deps and env var names: none
- Parameterise: Becomes a Foundry AGENTS.md section with project-specific owner decisions.
- Gotchas: (1) There is no CLAUDE.md or AGENTS.md in this repo; the rules are in docs.
- Tests that exist and evidence: Applied by parallel engineers across packages P1-P11.

### adr-decision-log

ADR log with context, decision and consequences. Sixteen short ADRs (number 0010 is used twice and 0011 three times) including superseding records (0009 ends phase discipline, 0008 corrects 0007).

- Paths: `docs/decisions`
- Interface: Markdown template.
- External deps and env var names: none
- Parameterise: Numbering script to avoid duplicate numbers.
- Gotchas: (1) Duplicate numbers (0010 twice, 0011 three times) show the need for a numbering generator.
- Tests that exist and evidence: Each ADR is dated and cited from code comments.

### conformance-audit-method

PRD conformance audit with adversarial second pass. 833 numbered requirements classified Done, Partial, Missing or Violated by 16 independent audits, then an adversarial second pass that overturned 79 'Done' claims and found 172 missed requirements; lists assumptions, env vars, owner questions and external setup. Method to keep an LLM-built app honest against a PRD.

- Paths: `docs/prd-conformance.md`
- Interface: Markdown tables and the audit prompt pattern.
- External deps and env var names: none
- Parameterise: Template plus a script that extracts requirements from the PRD.
- Gotchas: (1) Some audit finding ids lost their text and could not be fixed; keep audit artifacts in the repo.
- Tests that exist and evidence: Counts: 293 Done, 64 fixed, 313 Partial, 45 Missing, 8 Violated at the time of writing.

### parallel-agent-work-package-protocol

Parallel agent work-package protocol (worktrees, failing-first specs, structured reports). Engineers worked in isolated git worktrees on wip/<package> branches and pushed early because the machine restarts without warning; every behaviour change needs a Playwright spec that FAILS on the old code (proved by reverting the source change); each package ends with a report using FIXED, ALREADY_OK, NOT_FIXED, OWNER_DECISION or HANDED_OFF.

- Paths: `docs/launch-hardening-rules.md`, `docs/launch-remaining-work.md`
- Interface: Process doc.
- External deps and env var names: none
- Parameterise: Fold into the Foundry dev-process module with prompts.
- Gotchas: (1) Never use pkill -f; at most about 20 spec files per run.
- Tests that exist and evidence: Produced packages P1-P11 and the final review pass (40 defects found: 15 medium, 25 low).


## Not reusable

These are domain-specific and not worth generalising, except for the small patterns noted.

- The Season, Edition and format model, the 30-day city playbook content and its gate rules, edition lifecycle states (pattern worth keeping: gate-with-waiver).
- Fund Connect (investor slots, matching, follow-ups) and the pitch application flow.
- Awards nominations, categories, jury conflict rules and the audit pack (pattern worth keeping: append-only scores plus an auditable export).
- Sponsorship deals, tiers, rate cards, deliverables and the Indian invoicing rules (40/40/20, 18 percent GST, export of service). Pattern worth keeping: corrections as reversal rows.
- Exhibitor, booth and lead-scan screens; speaker, mentor and volunteer scheduling; programme tracks.
- Club tier prices, partner offers and member-card artwork (the subscription-plus-card skeleton is generic; see the club module).
- The government schemes dataset in `apps/site/src/content/schemes-data.ts`, ISW copy, blog and press content, brand assets under `apps/*/public`.
- The Season 1 import (`lib/import/season1-*`), seeded demo data, the staff guide text.
- Prompts for the 11 AI features (the runner is reusable; the prompts are ISW specific).
- Hard-coded legal entity details, grievance officer fields and India-specific DPDP wording (the workflow is reusable; the copy is not).

## Risks and secrets hygiene

Secrets scan: `git grep` for common key shapes (Anthropic, AWS access keys, private-key blocks, Razorpay and Stripe keys, webhook secrets, Slack and GitHub tokens) found no real credential. The one hit is the public AWS documentation example key used to test the SigV4 signer. `.env.example` has no uncommented assignment with a value. No `.env`, certificate or key file is tracked. No secret value is repeated in this report.

Risks:

- `DISABLE_AUTH=true` is ON in the live demo, so everyone is a Super Admin and audit rows from that window are unattributed. Close it before real data arrives.
- `WebhookEndpoint.secret` is stored in plaintext in the database. Encrypt it or store a hash plus a one-time reveal.
- Test and CI files carry throwaway placeholders (a local Postgres password in `scripts/e2e-db.sh`, a CI-only auth secret and DB password in `.github/workflows/ci.yml`, "do-not-use-in-prod" defaults in `apps/web/e2e/env.ts`). They are not real secrets but are the sort of string scanners flag; keep them clearly named.
- The owner's email address and production Railway hostnames appear in docs (project-identifying, not credentials).
- The AI worker is not deployed; AI features cannot complete live.
- No real provider has ever been called: email, WhatsApp, payments, calling, storage, wallet, push, AI and Sentry are all untested against live accounts.
- No scheduler, so retries, digests, reconcile sweeps and the quiet-hours flush only run when someone triggers them. The nightly backup is not scheduled.
- CI never ran; releases rely on a local script.
- Per-process rate limiter: effective limits scale with replica count.
- Idempotency keys are global rather than per API key; some audit rows are written outside the transaction.
- Money columns are 32-bit; no FX handling.
- Hand-rolled protocol code (OIDC provider, S3 SigV4, Apple pass CMS signing, Web Push encryption) has no third-party review and the wallet code has never run on a device.
- next-auth is a v5 beta; `lib/rbac.ts` depends on a Next internal; Tailwind 3 and Next 15 pins need a migration plan.
- Duplicated code across apps will drift (config rules, gateways, limiter, signing).
- The audit trail is append-only by convention, not enforced by the database.

## Coverage

Read in full: all 16 ADRs in docs/decisions, docs/ISW-OS-PRD.md (879 lines), docs/runbook.md (1,196 lines), docs/launch-config.md, docs/launch-checklist.md, docs/launch-remaining-work.md, docs/launch-hardening-rules.md, docs/club-member-card.md, apps/site/README.md, root package.json, pnpm-workspace.yaml, tsconfig.base.json, .nvmrc, .npmrc, .editorconfig, .gitignore, .github/workflows/ci.yml, scripts/verify-all.sh, scripts/e2e-db.sh, apps/web/playwright.config.ts, apps/web/e2e/global-setup.ts and env.ts, the head and rule sections of authz-page-guards.spec.ts, apps/web/auth.ts, middleware.ts, lib/rbac.ts, audit.ts, rate-limit.ts, errors.ts, signing-secret.ts, bootstrap-admin.ts, sign-in-access.ts, lib/api/internal-auth.ts, packages/db/src (index, client, data-protection, pool), packages/ui/src/lib/errors.ts, packages/ai/src (client, index, trigger-schema, output-schemas), apps/worker/src (index, redis), packages/metrics/src (money, memo, types), and the env var NAMES in .env.example. Read in part (heads and export lists): lib/qr.ts, outbound-url.ts, webhooks.ts, comms/email.ts, comms/unsubscribe.ts, payments/{provider,types,gateway}.ts, services/{order-payment,job-runner,job-claims,job-route,job-schedule,ai-run-queue,check-in}.ts, health/engine.ts, config/{rules,boot}.ts, automations/engine.ts, storage.ts, storage-s3.ts, reports/pdf-limits.ts, api/public-api-auth.ts, next.config.mjs, packages/db/src/{consent,whatsapp-send,email-send}.ts, packages/db/scripts/guarded-deploy.mjs, scripts/launch-check.ts, packages/db/prisma/schema.prisma (lines 1-170 and 1540-1770 plus the full model and enum name lists and index counts), eslint configs, prompts/pitch-triage.ts. Listed by name only (not opened): the rest of apps/web/lib (243 files, including actions, queries, learning, uploads, guide, import), apps/web/app pages (227 files; route handler and page lists only), apps/web/components (221 files; directory and file names only; UI belongs to the design lens), apps/web/e2e specs other than the ones named above (176 specs, names only), apps/club (src 87, app 42, e2e 21: listings only plus a byte-for-byte diff of config/rules.ts against the web copy, so the join, card, partner desk, club-checkout and isw-os-oidc internals are described from docs and ADRs), apps/site (src 60, app 36, e2e 17: README and listings; isw-api.ts and isw-write.ts not opened), packages/db/src/wallet (listed), packages/db/prisma/seed.ts and migrations (folder names only), packages/db/scripts/nightly-backup.mjs and generate-vapid, scripts/launch-reset.ts, packages/ai/prompts (other than pitch-triage) and features, packages/metrics/src other metric files, docs/prd-conformance.md (head, assumptions, env var list, owner questions and the changes-since section; the per-requirement tables were not read). Also listed only: apps/web/tests/e2e (3 files: an a11y public-forms spec and its env and setup), apps/web/e2e-guide, apps/web/types, apps/club/content (legal markdown for the Club pages). Skipped on purpose: pnpm-lock.yaml, images and fonts under apps/*/public (binaries), .next and node_modules, and the staff guide screenshots. Directory check: the tracked-file histogram (1,502 files) was re-run before finishing; every top-level directory with more than a handful of files is either in the module inventory or named above with a reason. Caveats: no tests, builds or servers were run (the repo is read-only and this is a survey), maturity scores rely on spec names and docs rather than executed results, and counts (LOC, specs, models) come from wc, git ls-files and grep. A pattern scan for committed secrets (key shapes, private key blocks, tracked env, certificate and key files) found only a public AWS documentation example key.
