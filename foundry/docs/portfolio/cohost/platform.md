# cohost (Hostivate): platform survey

Lens: PLATFORM (everything except visual design). Source: `/home/user/cohost`, read-only. Surveyed for the Foundry module library.

## Overview

**What it is.** Hostivate (the repo and docs call it CoHost; CLAUDE.md says "CoHost is only the repo/doc name") is an Airbnb host automation SaaS for Indian casual hosts with 1-10 properties. It automates guest messaging, coordinates cleaners, syncs calendars over iCal, takes direct bookings through a public page and an embeddable widget, reports ADR, RevPAR and occupancy, tracks GST and expenses, and has an admin console, a blog CMS and a legal-pages set. Operator: "Merakomedia (India)". Pricing: INR 999 per property per month, with a 14-day trial (21 days when referred).

**Users.** Hosts (the tenant, one `profiles` row each), their cleaners (login-free token portal), their guests (login-free token portal, public booking page, Stripe Checkout), and the operator's admins (`profiles.is_admin`).

**Status.** Deployed on Railway (CLAUDE.md names a Railway project and a production URL; not repeated here). Five audit rounds (Nov 2026) are recorded in CLAUDE.md. TODO.md says the audit stopped with 2,229 unit tests passing, `tsc --noEmit` clean and `next build` succeeding (125 pages); runtime verification against a real Postgres, browser sweeps and the schema-upgrade simulation were not re-run on the final tree. Open owner decisions: flow of funds for guest payments, no refund code, legal page drafts, email-domain inconsistencies, Reply-To privacy. The Airbnb partner API is not approved, so the Airbnb channel is a stub. There is no evidence in the repo of paying customers.

**Vocabulary.** host (tenant = profile), property, booking (status: pending, confirmed, checked_in, checked_out, cancelled, blocked), guest, cleaner, cleaning job, add-on and add-on order, automation recipe, message template, automation log, Outbox (`needs_manual` items), portal token, direct booking and enquiry, calendar feed (iCal), OTA connection, plan (trial | active | past_due | paused | cancelled), referral.

**Size.** 743 tracked files; about 104.9k lines of ts/tsx/mjs/prisma/py. app/ 203 files (83 under app/api), lib/ 190, components/ 104, tests/ 203 (200 unit test files, 30.7k lines), docs/ 14, public/ 6, scripts/ 5. No git history (shallow clone). Not a monorepo.

**Deploy target.** Railway: one Node instance plus a Postgres service. `npm start` runs `prisma db push` then `next start -p $PORT`.

**Absent.** AI/LLM code, CI (.github), Dockerfile, Procfile, README, AGENTS.md, health endpoint, error tracking or metrics, queue or worker framework, migrations, RBAC.

## Stack

| Layer | Choice | Version / note |
|---|---|---|
| Framework | Next.js App Router | 14.2.35; every API route has `export const runtime = 'nodejs'` |
| UI runtime | React | 18.3.1 |
| Language | TypeScript | 5, strict, target es2017, `@/*` alias |
| ORM / DB | Prisma + PostgreSQL | 5.22.0; snake_case models; `prisma db push` at start, no migrations |
| Auth | next-auth | 5.0.0-beta.31, Credentials provider, JWT sessions; bcryptjs 3.0.3, cost 12 |
| Payments | stripe | 17.7.0, apiVersion `2025-02-24.acacia` |
| Email | Resend | raw `fetch` to https://api.resend.com/emails, 15 s AbortSignal (no SDK) |
| Styling | Tailwind CSS | 3.3; brand colour #E8441A under `theme.extend.colors.brand` (design lens) |
| Motion / icons | framer-motion 12.40, lucide-react 1.17 | design lens |
| Images | sharp 0.34.5 | next/image is WebP-only with remotePatterns and 1-year minimumCacheTTL |
| Headless browser | playwright-core 1.61.1 | opt-in fallback of the listing importer, lazily imported |
| Lint | ESLint 8 | `next/core-web-vitals`; `npm run lint` needs no setup |
| Tests | Node built-in runner | `node --test --experimental-strip-types tests/unit/*.test.ts` (Node >= 22.6); Python unittest for deploy config |
| Hosting | Railway | railpack; `nixpacks.toml` present but unused |

`package.json` has no `engines` field. Scripts: `dev`, `build` (`prisma generate && next build`), `start` (`prisma db push && next start -p $PORT`), `lint`, `test`, `smoke` (`node scripts/smoke-middleware.mjs`).

`next.config.js` sets security headers (HSTS, nosniff, X-Frame-Options SAMEORIGIN, Referrer-Policy, Permissions-Policy) with `/embed/*` allowed to be framed from anywhere, plus `optimizePackageImports` and `serverComponentsExternalPackages`.

## Architecture

Single Next.js app, server-rendered pages plus route handlers, one Postgres. No microservices, no workers.

**Directory map (FOLDER-STRUCTURE.md says where new code goes):**

- `app/(auth)` login, signup, forgot/reset password. `app/(dashboard)` the host app (43 files, enforced by `app/(dashboard)/layout.tsx`). `app/admin` operator console. `app/api` 83 route files. Public token pages: `app/cleaner/[token]`, `app/stay`, `app/review`, `app/invite`, `app/p`, `app/h`, `app/embed`, `app/booking`. Marketing and legal pages: `app/page.tsx`, `app/blog`, `app/tools`, `app/privacy`, `app/terms` and others. Discovery: `app/sitemap.ts`, `app/robots.ts`, `app/.well-known/security.txt/route.ts`.
- `lib/` (190 files) holds all logic, split into domain folders: `auth` 23, `host-input` 18, `guest` 16, `cleaning` 14, `public-site` 13, `payments` 13, `ical` 12, `automations` 11, `bookings` 10, `billing` 10, `airbnb` 7, `pricing` 5, `analytics` 4, plus single-purpose files (`db.ts`, `rate-limit.ts`, `dates.ts`, `site.ts`, `csv.ts`, `json-ld.ts` ...).
- `components/` (104) UI by feature. `prisma/schema.prisma`. `tests/unit` (200 files) and `tests/test_deploy_config.py`. `scripts/` (5). `public/` (6). `docs/audit/`.

**Pure core, thin I/O.** The defining pattern: decisions live in pure, dependency-free modules (no `@/` imports, no Prisma) so `node --test --experimental-strip-types` can load them; route handlers and a few I/O modules only fetch, call the pure function and write. Examples: `lib/billing/subscription.ts` (ports injected), `lib/automations/timing.ts` (pure) vs `scheduler.ts` (I/O), `lib/ical/plan.ts` (pure) vs `sync.ts` (I/O), `lib/pricing/compute-quote.ts` (no imports), `lib/cleaning/*` (pure rules). Where a leaf module cannot import a sibling, the code is copied and a drift-guard test pins the copies (`whatsappNumber`, `createTtlCache`, the 2026-11-06 cutoff).

**Route-handler skeleton (public endpoint).** rate limit by IP (`rateLimit(key, limit, windowMs)`, `getClientIp`) -> bounded body read -> `isUuid()` on every id/token -> strict type check of the payload (never trust JSON shapes) -> session/ownership (`getApiUser()`, `ownsProperty`) -> advisory-lock transaction when check-then-act -> fixed-sentence error responses (never exception text). See `app/api/cleaning/checklist/route.ts` and `app/api/bookings/enquiry/route.ts`.

**Edge vs Node split.** Only `middleware.ts` and `auth.ts` callbacks run in Edge; they must not import the DB. Everything else is Node (`runtime = 'nodejs'`).

**Key flows.**
- Host billing: Stripe webhook -> `handleStripeWebhook` (lib/stripe/webhooks.ts wires real ports) -> `applyBillingEvent` -> list current subscriptions -> derive plan -> compare-and-set `profiles.plan` -> verify by re-read -> notify once.
- Calendar: cron POST -> `hasValidCronSecret` -> feeds in fair order -> lease -> `safeGetText` -> `parse` -> `planFeedChanges` -> writes -> notifications/automations.
- Guest booking: public page -> enquiry or Checkout -> `guest-webhook` -> `triageGuestEvent` -> SERIALIZABLE transaction with retry -> `planPostBooking`.
- Automations: booking change -> `scheduleMessagesForBooking` (advisory lock) -> cron `/api/automations/trigger` -> claim rows -> send or `needs_manual`.

## Data model

`prisma/schema.prisma` (626 lines, 26 models, snake_case): profiles, properties, calendar_feeds, property_reviews, property_recommendations, house_guides, airbnb_connections, guests, bookings, addons, addon_orders, message_templates, automation_recipes, automation_logs, cleaners, cleaning_jobs, property_staff, ota_connections, property_inventory, notifications, maintenance_requests, pricing_rules, discount_codes, discount_reservations, blog_posts, expenses.

- **Tenant root:** `profiles` (id uuid, unique email, nullable `password_hash`, `role` default "owner", `plan` default "trial", `trial_ends_at`, unique `stripe_customer_id`, `is_admin`, six `notif_*` booleans, `referral_code` unique with a db-generated default, `referred_by`, `referral_rewarded`, `onboarding_completed`, `password_changed_at`, `email_verified_at`, `email_verify_token`, `email_verify_sent_at`, `monthly_revenue_goal`, `timezone` default "Asia/Kolkata", default check-in 14:00 and check-out 11:00).
- **Tenancy:** one level, `host_id` on every table with `onDelete: Cascade` from profiles, so deleting an account deletes everything. Ownership of a child resource is checked in code (`ownsProperty`).
- **Public access by token (uuid columns):** `cleaning_jobs.portal_token`, `bookings.guest_portal_token`, `properties.ical_token`, `property_staff.invite_token`.
- **Dates:** `@db.Date` columns come back as UTC-midnight `Date`s; timestamps are `@db.Timestamptz`. Check-in/out moments are derived in the host's timezone.
- **JSON columns:** `cleaning_jobs.checklist` is a JSON array whose last row `id = '__general_photos__'` holds general photos; photos are base64 data URLs inside it (caps: 1.5 MiB each, 10 MiB total).
- **Status columns are strings, not enums:** booking status, automation log status (`scheduled | processing | sent | needs_manual | failed | skipped | cancelled`), calendar feed `last_status` (`syncing` doubles as a lease), `cancelled_by` ('sync' | 'host' | null).
- **Migrations:** none. Schema ships by `prisma db push` without `--accept-data-loss`, so only additive nullable columns, new tables and plain indexes are allowed. `email_verify_token` is indexed, not unique, for that reason.
- **Raw SQL:** advisory locks (`pg_advisory_xact_lock(hashtext(ns), hashtext(id))`) and `SELECT ... FOR UPDATE` / `FOR NO KEY UPDATE` (discount seats, subscription quantity).
- **Secrets at rest:** `airbnb_connections` and `ota_connections` store access/refresh tokens in plaintext; there is no refresh or encryption.
- **Leftovers:** `types/database.ts` (hand-written HouseGuide type) and the Stripe customer metadata key `supabase_user_id` survive from the Supabase era.

## Auth and access model

- **Mechanism:** NextAuth v5 beta, Credentials provider, JWT sessions. bcryptjs cost 12, a dummy-hash comparison equalises timing for unknown emails, lookup is case-insensitive via `escapeLike`. Signup creates the profile with a 14-day trial (21 days with a valid `?ref=` code).
- **Edge-safe callbacks:** `auth.ts` jwt/session callbacks touch no database; `lib/auth/session-claims.ts` stamps `authTimeMs`.
- **Enforcement points:** (1) `middleware.ts` (83 lines) is an early redirect only, with a literal `matcher` that must match `PROTECTED_PREFIXES`; it lets `/login?expired=1` through. (2) `app/(dashboard)/layout.tsx` enforces the session for every dashboard page. (3) Route handlers call `getApiUser()` (+ `unauthorized()` 401 JSON) because a redirect would hand `fetch` callers HTML. (4) Admin: `requireAdmin()` / `getApiAdmin()` read `is_admin` from the live row (`fresh: true`).
- **Revocation:** `resolveSession({fresh?})` checks the profile exists and `isSessionRevoked` (password changed after `authTimeMs`), using a 30 s per-user snapshot cache on `globalThis` (`session-cache.ts`, `ttl-cache.ts`) with a generation counter against stale-cache races. `evictSessionCache(userId)` must run on password, role, `is_admin` change and on deletion. Revoked sessions land on `/login?expired=1`.
- **Rule:** never call `auth()` directly outside `middleware.ts` and the NextAuth route.
- **Credential flows:** register, forgot-password, reset-password (stateless HMAC token bound to the current password hash, 1 h), verify-email and resend-verification (SHA-256-at-rest token, 48 h, 60 s cooldown), profile update, account delete. Throttles: login (`lib/auth/login-throttle.ts`, failure-only), verification mail budgets per mailbox and global.
- **Authorisation model:** tenant = profile; `is_admin` boolean for operators; `profiles.role` ('owner') exists but is unused for permissions; team invites are off (`TEAM_INVITES_ENABLED = false` in `lib/auth/team-access.ts`) because no permission model exists.
- **Capability tokens:** cleaner jobs, guest stays, calendar export and staff invites are authorised by an unguessable uuid in the URL; see module `capability-token-link-portals` for expiry, rotation and secret gating.
- **Service-to-service:** cron routes require header `x-trigger-secret` equal to `INTERNAL_SYNC_SECRET` (`lib/auth/cron.ts`, `timingSafeEqual`, fail closed). Stripe webhooks verify signatures with their own secrets.
- **Open items (docs/audit/open/auth-sessions.md):** login throttle race and unbounded bcrypt input (HIGH), unbounded request bodies (HIGH), in-memory limiter per process.

## Integrations

Env var NAMES only (see `.env.example`; it holds placeholders, never values).

| Service | Purpose | Env vars | Notes |
|---|---|---|---|
| PostgreSQL (Railway) | primary store | `DATABASE_URL` | direct connection required for advisory locks |
| NextAuth | sessions | `NEXTAUTH_SECRET` (or `AUTH_SECRET`), `NEXTAUTH_URL` | the same secret signs password-reset tokens |
| Stripe (host billing) | per-property subscription, Checkout, Customer Portal | `STRIPE_SECRET_KEY`, `STRIPE_PRICE_ID_PER_PROPERTY`, `STRIPE_WEBHOOK_SECRET` | webhook `/api/webhooks/stripe`; events: checkout.session.completed, customer.subscription.created/updated/deleted, invoice.payment_failed, invoice.paid, invoice.upcoming (recommended) |
| Stripe (guest payments) | direct-booking Checkout | `STRIPE_GUEST_WEBHOOK_SECRET` | webhook `/api/stripe/guest-webhook`; events: checkout.session.completed, async_payment_succeeded, expired; no Connect, payout or refund code |
| Billing gate | entitlement enforcement | `ENFORCE_SUBSCRIPTION` | 'true' enables enforcement and "paused" behaviour |
| Resend | all transactional and automation email | `RESEND_API_KEY`, `RESEND_FROM_EMAIL` (default hello@hostivate.app), `DEV_MAIL_LOG` | local-only log mode prints credential links |
| Cron secret | guards job endpoints | `INTERNAL_SYNC_SECRET` | header `x-trigger-secret` |
| Airbnb partner API | OAuth and sync (not approved) | `AIRBNB_CLIENT_ID`, `AIRBNB_CLIENT_SECRET`, `AIRBNB_REDIRECT_URI`, `NEXT_PUBLIC_MOCK_AIRBNB` | all three required or OAuth fails closed; mock must be false in prod |
| Headless browser | importer fallback | `PLAYWRIGHT_BROWSERS_PATH`, `PLAYWRIGHT_CHROMIUM_PATH` | opt-in |
| App URLs | links in mail and metadata | `NEXT_PUBLIC_APP_URL` (build-time), `RAILWAY_PUBLIC_DOMAIN` | |
| Proxy trust | client IP | `TRUSTED_PROXY_HOPS`, `TRUST_CLOUDFLARE_HEADERS` | |
| Demo | seeded demo host | `DEMO_ACCOUNT_PASSWORD` | else random 20 chars |
| Legal identity | legal pages | `NEXT_PUBLIC_LEGAL_ENTITY`, `NEXT_PUBLIC_REGISTERED_ADDRESS`, `NEXT_PUBLIC_GSTIN`, `NEXT_PUBLIC_CIN`, `NEXT_PUBLIC_GST_BASIS`, `NEXT_PUBLIC_JURISDICTION`, `NEXT_PUBLIC_SUPPORT_EMAIL`, `NEXT_PUBLIC_PRIVACY_EMAIL`, `NEXT_PUBLIC_SECURITY_EMAIL`, `NEXT_PUBLIC_GRIEVANCE_OFFICER_NAME`, `NEXT_PUBLIC_GRIEVANCE_OFFICER_EMAIL`, `NEXT_PUBLIC_GRIEVANCE_OFFICER_PHONE`, `NEXT_PUBLIC_SUPPORT_WHATSAPP` | unset facts are omitted from pages |

Other outbound calls: OTA iCal feeds (Airbnb, Booking.com, VRBO, Google, MakeMyTrip) through `safeGetText`; the guest portal embeds Nominatim, Open-Meteo and OSM; image hosts allowed in `next.config.js` include Unsplash, muscache, bstatic and mmtcdn.

## Background work

There are NO in-process queues, workers, timers or schedulers (the only timer is the rate limiter's unref'd cleanup). Every job is an HTTP POST guarded by `x-trigger-secret`, called by an external scheduler (Railway cron or similar). The cron configuration is not in the repo; cadences are documented in `.env.example` and TODO.md.

| Endpoint | Cadence | What it does | Safety |
|---|---|---|---|
| `POST /api/cron/calendar-sync` | every 30-60 min (maxDuration 300) | refresh every active iCal feed older than 20 min (`CRON_STALE_MINUTES`), batches of 4, 50 s budget | per-feed lease (60 s), round-robin `fairOrder`, response lists `skippedFeedIds` |
| `POST /api/automations/trigger` | every 5-15 min | send due `automation_logs` rows | atomic claim (`scheduled` -> `processing`), `sent_at` doubles as claim time, 10 min stale release, fair batch of 50, 300 emails per host per 24 h |
| `POST /api/cleaning/create-jobs` | hourly, MUST stay hourly | create jobs for checkouts today..tomorrow, reconcile moved stays | 45 s budget, 25 actions per host, keyset paging (100), advisory locks |
| `POST /api/billing/trial-reminder` | every 3-6 h | trial ending reminders | `remindOnce` marker + advisory lock |
| `POST /api/admin/reseed-demo` | on demand | reseed demo host | admin session or secret |

Reusable patterns: claim-by-updateMany, per-row leases with renewal (`hold()`), fair batching across tenants, per-run time and action budgets, bounded concurrency (`runPool`), advisory-lock transactions, at-most-once reminders, stale-claim release. Bookings, notifications and automation rows are written inside the request that causes them, not queued.

Messaging lifecycle: `scheduled -> processing -> sent | needs_manual | failed | skipped | cancelled`. Only email is delivered; WhatsApp and Airbnb-channel messages become `needs_manual` items in the Outbox (`lib/outbox/where.ts`, `lib/automations/outbox.ts`).

## AI and LLM usage

None. No LLM SDK, prompt, model call, embedding or AI feature exists in the codebase; grep hits were false positives. The nearest related items are discovery files for AI crawlers: `app/robots.ts` names AI crawlers explicitly and `public/llms.txt` describes the site. The Foundry `ai-llm` category has nothing to take from this repo.

## Deploy and operations

- **Platform:** Railway (railpack). `nixpacks.toml` (`npm install`, `npm run build`, start `npm start`) is present but CLAUDE.md says Railway ignores it; build commands live in `package.json`.
- **Build:** `prisma generate && next build`. The build must never run `prisma db push` (pinned by `tests/test_deploy_config.py`, which also checks `start` runs it before `next start`).
- **Start:** `prisma db push && next start -p $PORT` over Railway's private network, never with `--accept-data-loss`. A bad additive-schema assumption stops the app from booting, so upgrades are simulated from the previous schema first.
- **Config:** env vars in the Railway service; `.env.example` is the contract. `NEXT_PUBLIC_*` values are inlined at build time (rebuild after changes).
- **Cron:** external; the endpoints and cadences are listed under Background work. Credentials live in the deployment platform or OpenBao, never in the repo.
- **Smoke:** `npm run smoke` (`scripts/smoke-middleware.mjs`) builds for production and hits Edge middleware to catch Prisma-in-Edge crashes.
- **Scripts:** `scripts/seed-demo.ts`, `scripts/make-admin.ts` (promote first admin), `scripts/generate-brand-assets.mjs`, `scripts/codemod-request-bodies.mjs`.
- **Operations gaps:** no CI, no Dockerfile, no health endpoint, no error tracking, no structured logging (only `console.*`), no backup procedure found in the repo, no migration history, single instance (in-memory state), no `engines` pin.

## Testing

- **Runner:** Node built-in `node --test --experimental-strip-types tests/unit/*.test.ts` (Node >= 22.6). 200 unit test files, about 30.7k lines; plus `tests/test_deploy_config.py` (Python unittest) and `scripts/smoke-middleware.mjs`.
- **State when the audit stopped (TODO.md):** 2,229 tests passing, `tsc --noEmit` clean, `next build` succeeded (125 pages). Not re-run on the final tree: runtime verification against Postgres, browser sweeps, schema-upgrade simulation.
- **Techniques worth copying:** pure no-import modules loaded directly; injected clock, random, limiter and ports; source "tripwire" tests that read route files, strip comments and assert guards are still wired (`payments-wiring`, `automations-wiring`, `ical-wiring`, `public-seo-wiring`); drift-guard tests for deliberate duplicates (`whatsapp-consistency`, `log-status-consistency`); performance-guard tests with ascending input sizes; copy-honesty test (`public-site-honesty`); a fake DB plus ESM resolve hooks (`tests/unit/ical-sync-engine/{fake-db.ts,loader.mjs,stubs.ts}`, Node >= 20.6) to run the real sync engine without Postgres.
- **Naming:** `tests/unit/<area>-<topic>.test.ts` where area is auth, automations, billing, bookings, cleaning, dashboard, db, guest, ical, misc, payments, pricing, properties, public, signup.
- **Gaps:** no integration tests against Postgres, no end-to-end browser tests, no dedicated unit test for the `lib/resend/emails.ts` sender (several tests read it as source), no coverage tooling, no CI to run any of it.

## Conventions and rules

Source: CLAUDE.md (213 lines; rules recorded per audit round with their reason), FOLDER-STRUCTURE.md, TODO.md, `docs/audit/`. Highlights, all enforced by tests where marked (T):

1. Route handlers: `runtime = 'nodejs'`; sessions via `requireUser()` / `getApiUser()` only; 401 JSON for APIs, redirect for pages.
2. Validate every body-supplied id with `isUuid()` before Prisma (T). Escape LIKE input with `escapeLike()` (T). Cut strings by code points.
3. Fetch user-supplied URLs only through `safeGetText` (T). Keep the importer allow-list exact.
4. Dates: IST helpers and date-only values; never `new Date(str)` or `split('-')`.
5. Check-then-act uses an advisory lock inside an interactive `$transaction`, lock taken first. `lockPropertyStays` is the single lock for property dates.
6. Third parties get a time limit: `getQuickStripe()`, `withDeadline()`, 15 s mail abort.
7. Schema changes: additive, nullable, `db push` without `--accept-data-loss`; UNIQUE only on new tables; simulate upgrade.
8. Never store or show exception text; fixed sentences only. Status labels live in one module each (`status.ts`), mirrored copies are checked by tests (T).
9. Pure leaf modules import nothing from each other; duplicates need a drift-guard test (T). Pure modules have no `@/` imports.
10. Single source of truth modules: `lib/site.ts` (identity), `lib/legal.ts`, `lib/bookings/overlap.ts`, `lib/analytics/metrics.ts`, `lib/billing/lifecycle.ts` (money copy), `lib/outbox/where.ts`.
11. Public reads are bounded; per-host caps on creation; per-IP rate limits on public endpoints; email sends are capped.
12. UI copy must be true (honesty tests, T). Unverifiable marketing claims are left for the owner.
13. `NEXT_PUBLIC_*` only as literal `process.env.NEXT_PUBLIC_X`.
14. Perf-guard test for any parser or regex over user input; linear-time rule.
15. Audit protocol: findings with typed ids (RV-, REV-, UI-, DOS-, NEW-/XD-), `docs/audit/open/*.md` per domain, `fixer-risks.md` for risks a fixer took or noticed, `cross-domain-requests.md` (132 requests, [applied] or open), `TODO(audit...)` markers in code (7 left), `TODO.md` for owner decisions.
16. Brand: shipped name Hostivate, repo name CoHost; never hard-code a hostname, import from `lib/site.ts`.

## Hard-won lessons

Each lesson comes from CLAUDE.md, TODO.md or docs/audit and is reflected in code or tests unless marked open.

1. Never put a request-body value into a Prisma where unvalidated: a JSON object becomes a filter ({"not": ...} matched any tenant's row, enabling cross-tenant writes and token binary search). Use isUuid() on every id and token.
2. Prisma ignores undefined in where: deleteMany({where:{session_id: undefined}}) deletes everything. Triage and validate webhook event ids before any query.
3. Prisma contains and mode:'insensitive' compile to LIKE/ILIKE, so %, _ and backslash are wildcards; pass user text through escapeLike().
4. NUL bytes and lone UTF-16 surrogates caused unhandled 500s on about 20 routes; fixed centrally by a $use middleware that cleans every query argument. Still cut strings by code points.
5. The Edge middleware bundle imports auth.ts then db.ts, and PrismaClient is a throwing stub in Edge: auth callbacks must not touch the DB. Keep a production-build smoke test (scripts/smoke-middleware.mjs).
6. NextAuth re-stamps iat on refresh, so session revocation after a password change needs a custom authTimeMs claim checked Node-side against a cached snapshot, with explicit cache eviction on password, role, is_admin change and account deletion.
7. Login throttles must count failures only and use several buckets (pair, IP, email); counting every attempt locks out real users and lets attackers lock out victims. The remaining check-then-act race (parallel bursts, bcrypt thread blocking) is an open HIGH item.
8. Request bodies need a size cap and a bracket-flood guard before JSON.parse; a 25 MB nested-array body blocks the single thread for about 5 s. The bounded reader exists but is used by no route yet (open HIGH).
9. X-Forwarded-For's leftmost entry is client-controlled: count TRUSTED_PROXY_HOPS from the right and ignore cf-connecting-ip unless explicitly trusted.
10. Stripe: derive plan state from the customer's current subscriptions, not from event payloads; re-read after a change because handlers overlap and arrive out of order; notify on a transition once via atomic compare-and-set; past_due stays entitled.
11. Stripe: do not filter subscription quantity sync on status 'active' (trialing was invisible); bucket idempotency keys per minute because Stripe caches a keyed response including 5xx for 24 h; bound Stripe calls (8 s, no retries) because the SDK timeout does not cover connect.
12. Stripe: Checkout expires_at needs a clock margin over the 30-minute floor (35 min used); signed non-event bodies (null, []) must answer 400, and permanent data errors (P2025, P2002, P2003) must be acknowledged with 200 so Stripe stops redelivering.
13. Guest paid-stay handling: use SERIALIZABLE with an 8-attempt jittered P2034 retry; a paid stay that clashes with an earlier booking is recorded but never announced as confirmed; the webhook should also take the stay lock (open MEDIUM).
14. Check-then-act on shared rows is a race: serialise with pg_advisory_xact_lock(hashtext(ns), hashtext(id)) inside an interactive $transaction, taken first. It needs a direct Postgres connection or pgbouncer in session mode.
15. prisma db push without --accept-data-loss means only additive, nullable changes; a new UNIQUE constraint on an existing table stops the app booting (use an index plus an atomic claim). Never run db push at build time; pin it with tests/test_deploy_config.py and simulate the upgrade first.
16. NEXT_PUBLIC_* values must be literal process.env.NEXT_PUBLIC_X accesses and are inlined at build time, so rebuild after changing them; NEXT_PUBLIC_MOCK_AIRBNB must be false in production.
17. Token-in-URL credentials need lifecycle: rotate the token when a holder is removed, expire links (30 days after the job), gate secrets by stay state, noindex the pages, and rate limit lookups. An anonymous enquiry used to expose the door code.
18. SSRF: a lexical blocklist plus validate-after-fetch was bypassed ([::ffff:127.0.0.1], DNS rebinding, CGNAT). Resolve and validate all addresses, pin the IP, re-validate every redirect hop, cap bytes and time.
19. Regexes and parsers on user input must be linear: ^[^\s@]+@[^\s@]+\.[^\s@]+$ is quadratic. Judge type and length first, then match, and add performance-guard tests with ascending sizes.
20. Dates: the server runs UTC and the market is IST. Use date-only UTC-midnight values and IST helpers, never new Date('YYYY-MM-DD') or split('-'), and never compare a @db.Date value with the browser clock; GST slabs depend on the date.
21. Public pages must be bounded (reviews 24, add-ons 100, properties 60, /stay 300, sitemap under 50k URLs, availability 730 days / 2,000 rows); per-tenant creation caps are the root cause fix for several open DoS findings.
22. Host-typed keys break object lookups ('__proto__', AMENITY_MAP[x]): use ownValue() or a Map for anything user-controlled.
23. Never store or show exception text to users; provider and DB messages leaked into host-visible log rows. Use fixed sentences (describeSendFailure, friendlyLogReason).
24. A platform email sender is an open-relay risk: cap per host per day, per address, per mailbox; normalise Gmail aliases against referral abuse; make Reply-To opt-in per call and never set it on reset, verification, billing or cleaner mail.
25. A cap derived from notifications (referral_joined) is silently broken by a retention job; document such couplings next to the data.
26. Cancelled-by provenance (cancelled_by = 'sync' | 'host') lets sync revive only its own cancellations; an empty feed is a suspicious state confirmed after 90 minutes, not an instant mass-cancel.
27. Output encoding rules: JSON-LD must escape <, >, & and U+2028/9; blog links must be classified (javascript: blocked); CSV cells must be formula-escaped; a loading.tsx above blog/[slug] turns a 404 into a soft 200; ISR can cache a 404.
28. Honesty rule: UI copy may only claim what the code does. tests/unit/public-site-honesty.test.ts pins sentences, and unverifiable marketing claims were left for the owner.
29. In-memory limiters, caches and cleanup timers are per process and reset on restart: fine for one Railway instance, wrong for scale-out. Switch them to a shared store before adding instances.
30. Switch off features that lack a real model instead of faking them (team invites disabled because there is no permission system).

## Module inventory

Scores: reuse 1-5 (usefulness in a different future app), maturity 1-5 (tests + production use + documented lessons), coupling = entanglement with this repo's domain, effort S/M/L = hours / a day / several days to extract and genericise.

| id | category | paths | reuse | maturity | coupling | effort |
|---|---|---|---|---|---|---|
| auth-session-revocation-core | auth-identity | `auth.ts`, `middleware.ts`, `types/next-auth.d.ts` (+8 more) | 5 | 4 | medium | M |
| auth-credentials-lifecycle | auth-identity | `lib/auth/reset-token.ts`, `lib/auth/email-verification.ts`, `lib/auth/verification-email.ts` (+17 more) | 5 | 4 | medium | M |
| login-throttle-and-rate-limiter | observability-security | `lib/rate-limit.ts`, `lib/auth/login-throttle.ts`, `tests/unit/auth-rate-limit.test.ts` | 5 | 3 | low | S |
| tenant-ownership-guards | rbac-tenancy | `lib/auth/ownership.ts`, `lib/auth/team-access.ts`, `lib/auth/requireAdmin.ts` (+1 more) | 4 | 4 | medium | S |
| prisma-client-hardening | database-data | `lib/db.ts`, `lib/db-text-safety.ts`, `lib/db-like.ts` (+1 more) | 5 | 5 | low | S |
| cron-endpoint-guard | jobs-queues-cron | `lib/auth/cron.ts`, `app/api/cron/calendar-sync/route.ts`, `app/api/automations/trigger/route.ts` (+2 more) | 5 | 4 | low | S |
| fair-batch-and-run-budget-toolkit | jobs-queues-cron | `lib/automations/fair-batch.ts`, `lib/cleaning/run-limits.ts`, `lib/ical/pool.ts` (+1 more) | 4 | 4 | low | S |
| postgres-advisory-lock-and-claim-patterns | jobs-queues-cron | `lib/bookings/stay-lock.ts`, `lib/billing/quantity.ts`, `lib/billing/reminder.ts` (+4 more) | 5 | 4 | medium | S |
| bounded-request-body-readers | observability-security | `lib/http/body.ts`, `lib/cleaning/body.ts`, `lib/payments/raw-body.ts` (+3 more) | 5 | 3 | low | S |
| ssrf-safe-fetch | observability-security | `lib/net/safe-fetch.ts`, `tests/unit/safe-fetch.test.ts`, `tests/unit/safe-fetch-predicate.test.ts` (+1 more) | 4 | 4 | low | S |
| safe-error-and-public-bounds | observability-security | `lib/guest/safe-error.ts`, `lib/airbnb/safe-error.ts`, `lib/host-input/response-error.ts` (+4 more) | 4 | 4 | low | S |
| stripe-subscription-billing-engine | payments-billing | `lib/billing/subscription.ts`, `lib/billing/customer.ts`, `lib/billing/deadline.ts` (+8 more) | 5 | 4 | medium | L |
| trial-plan-entitlement-lifecycle | payments-billing | `lib/billing/plans.ts`, `lib/billing/entitlement.ts`, `lib/billing/lifecycle.ts` (+4 more) | 4 | 4 | medium | M |
| guest-checkout-webhook-hardening-kit | payments-billing | `lib/payments/stripe-event.ts`, `lib/payments/raw-body.ts`, `lib/payments/serialization-retry.ts` (+12 more) | 3 | 3 | high | L |
| rental-pricing-quote-engine | domain-vertical | `lib/pricing/compute-quote.ts`, `lib/pricing/quote.ts`, `lib/pricing/date-only.ts` (+2 more) | 3 | 4 | high | M |
| resend-email-sender-and-abuse-budgets | messaging-notifications | `lib/resend/emails.ts`, `lib/auth/verification-email.ts`, `lib/auth/verification-budget.ts` (+2 more) | 5 | 4 | medium | M |
| automation-message-scheduler-and-outbox | messaging-notifications | `lib/automations/scheduler.ts`, `lib/automations/sender.ts`, `lib/automations/templates.ts` (+12 more) | 3 | 4 | high | L |
| in-app-notifications | messaging-notifications | `app/api/notifications`, `lib/host-input/notification-filters.ts`, `components/notifications` (+2 more) | 4 | 3 | medium | S |
| ical-sync-engine | third-party-integrations | `lib/ical`, `app/api/cron/calendar-sync/route.ts`, `app/api/ical` (+3 more) | 3 | 4 | medium | L |
| listing-url-importer | scraping-ingestion | `app/api/properties/import-url/route.ts`, `lib/host-input/import-guard.ts`, `lib/host-input/import-fields.ts` (+1 more) | 3 | 3 | medium | M |
| airbnb-oauth-sync-stub | third-party-integrations | `lib/airbnb`, `app/api/airbnb`, `app/(dashboard)/channels` | 2 | 2 | high | M |
| capability-token-link-portals | auth-identity | `lib/guest-access.ts`, `lib/cleaning/schedule.ts`, `lib/cleaning/assign.ts` (+7 more) | 4 | 4 | high | M |
| cleaning-job-portal-and-checklist | domain-vertical | `lib/cleaning`, `app/api/cleaning`, `app/api/cleaning-jobs` (+3 more) | 3 | 4 | high | L |
| booking-overlap-and-stay-rules | domain-vertical | `lib/bookings`, `lib/properties/archive-rule.ts`, `app/api/bookings` | 3 | 4 | high | M |
| admin-console-user-management | admin-console | `app/admin/layout.tsx`, `app/admin/page.tsx`, `app/admin/users` (+6 more) | 4 | 3 | medium | M |
| admin-broadcast-and-csv-export | admin-console | `app/api/admin/broadcast/route.ts`, `app/api/admin/export/users/route.ts`, `app/admin/broadcast/page.tsx` (+1 more) | 4 | 4 | low | S |
| blog-cms-markdown-lite | content-seo-marketing | `app/admin/blog`, `app/api/admin/blog/route.ts`, `app/blog` (+5 more) | 4 | 4 | low | M |
| seo-metadata-kit | content-seo-marketing | `app/sitemap.ts`, `app/robots.ts`, `lib/json-ld.ts` (+7 more) | 5 | 4 | low | S |
| legal-pages-and-site-identity | content-seo-marketing | `lib/legal.ts`, `lib/legal-meta.ts`, `lib/site.ts` (+12 more) | 4 | 3 | medium | M |
| referral-program | other | `lib/auth/referral-rules.ts`, `lib/auth/referrals.ts`, `components/referrals` (+1 more) | 3 | 4 | medium | M |
| host-input-validation-and-caps | forms-validation | `lib/host-input/records.ts`, `lib/host-input/http.ts`, `lib/host-input/create-limits.ts` (+5 more) | 4 | 4 | medium | M |
| date-only-and-timezone-kit | other | `lib/dates.ts`, `lib/pricing/date-only.ts`, `lib/guest/date-range-rules.ts` (+2 more) | 4 | 4 | low | S |
| india-gst-fy-and-occupancy-metrics | analytics-reporting | `lib/gst/calc.ts`, `lib/analytics/metrics.ts`, `lib/analytics/fy.ts` (+4 more) | 3 | 4 | medium | S |
| demo-account-seeding | devops-deploy | `lib/demo/seed.ts`, `lib/demo/password.ts`, `scripts/seed-demo.ts` (+1 more) | 3 | 3 | high | M |
| railway-db-push-deploy-contract | devops-deploy | `package.json`, `nixpacks.toml`, `next.config.js` (+3 more) | 5 | 4 | low | S |
| node-test-runner-methodology | testing-qa | `tests/unit`, `tests/unit/ical-sync-engine`, `tests/test_deploy_config.py` (+1 more) | 5 | 4 | low | M |
| claude-md-conventions-and-audit-protocol | dev-process-agents | `CLAUDE.md`, `FOLDER-STRUCTURE.md`, `TODO.md` (+3 more) | 5 | 4 | low | S |
| embeddable-booking-widget | other | `public/embed/booking-button.js`, `app/embed/booking`, `next.config.js` (+1 more) | 3 | 3 | medium | S |

## Module notes

### auth-session-revocation-core

**Session core: NextAuth v5 credentials, Edge-safe callbacks, Node-side revocation.** Credentials login with a dummy-hash timing equaliser and case-insensitive lookup; JWT sessions whose jwt/session callbacks never touch the database because they also run in Edge middleware. Middleware is only an early redirect; real enforcement is resolveSession() in Node, which checks the profile still exists and that the session was not revoked by a later password change (custom authTimeMs claim), using a 30 s per-user snapshot cache that is evicted on password, role, is_admin change and account deletion.

- Paths: `auth.ts`, `middleware.ts`, `types/next-auth.d.ts`, `lib/auth/session.ts`, `lib/auth/session-claims.ts`, `lib/auth/session-validity.ts`, `lib/auth/session-cache.ts`, `lib/auth/ttl-cache.ts`, `lib/auth/requireAdmin.ts`, `app/api/auth/[...nextauth]/route.ts`, `app/(dashboard)/layout.tsx`
- Interface: resolveSession({fresh?}); requireUser() for pages (redirects); getApiUser() + unauthorized() (401 JSON) / forbidden() (403) for route handlers; requireAdmin() / getApiAdmin() (read is_admin from the live row); evictSessionCache(userId); isSessionRevoked(); applyAuthTime()/sessionClaims() in session-claims.ts; createTtlCache() in ttl-cache.ts; PROTECTED_PREFIXES plus a literal matcher list in middleware.ts.
- External deps and env var names: next-auth@5.0.0-beta.31; bcryptjs@3.0.3; env NEXTAUTH_SECRET (or AUTH_SECRET); env NEXTAUTH_URL; env DATABASE_URL
- Parameterise: Profile table and column names (profiles.password_hash, password_changed_at, is_admin), PROTECTED_PREFIXES and the middleware matcher (must stay a literal array), login path and the /login?expired=1 exception, snapshot TTL, claim name authTimeMs. Move the dashboard layout guard to the new app's shell.
- Gotchas:
  - Never call auth() directly; only middleware.ts and the NextAuth route may.
  - The Edge middleware bundle imports auth.ts then db.ts; PrismaClient is a throwing stub in Edge, so any DB access at import time or inside jwt/session callbacks 500s /login, /signup and the dashboard. The smoke test exists for exactly this.
  - NextAuth re-stamps iat on every refresh, so revocation cannot use iat; the authTimeMs claim is stamped at sign-in.
  - Any code that changes a profile's password, role or is_admin, or deletes it, must call evictSessionCache(userId); the cache is on globalThis (per process).
  - next-auth v5 is a beta pin; the matcher in middleware.ts must be kept in sync with PROTECTED_PREFIXES by hand.
- Tests and evidence: Tests: auth-session-claims, auth-session-validity, auth-ttl-cache, db-edge-safety; scripts/smoke-middleware.mjs builds for production and exercises Edge middleware. Documented across the audit rounds in CLAUDE.md; runs on Railway.

### auth-credentials-lifecycle

**Credential lifecycle: register, password reset, email verification, account delete.** Stateless single-use password-reset token (HMAC-SHA256 over id, expiry and a fingerprint of the current password hash, 1 h TTL), email confirmation with a 43-char base64url token of which only the SHA-256 is stored (48 h, 60 s resend cooldown, previous link restored when a resend cannot be delivered), per-mailbox and global mail budgets, an address check that rejects control/format characters, password policy (8 chars, 72 bytes) and an open-redirect guard.

- Paths: `lib/auth/reset-token.ts`, `lib/auth/email-verification.ts`, `lib/auth/verification-email.ts`, `lib/auth/verification-budget.ts`, `lib/auth/verification-address.ts`, `lib/auth/verification-banner.ts`, `lib/auth/verification-message.ts`, `lib/auth/verification-text.ts`, `lib/auth/password-policy.ts`, `lib/auth/redirect.ts`, `lib/auth/settings-validation.ts`, `app/api/auth/register/route.ts`, `app/api/auth/forgot-password/route.ts`, `app/api/auth/reset-password/route.ts`, `app/api/auth/verify-email/route.ts`, `app/api/auth/resend-verification/route.ts`, `app/api/auth/profile/route.ts`, `app/api/account/delete/route.ts`, `app/(auth)`, `app/verify-email`
- Interface: signResetToken / verifyResetToken / parseResetToken / passwordFingerprint / RESET_TOKEN_TTL_SECONDS; generateVerificationToken / hashVerificationToken / isVerificationTokenExpired / restorePreviousLink / resendCooldownSecondsLeft / isEmailVerified; deliverVerificationEmail() returns sent | logged | failed; spendMailBudget / verificationMailBudgets; isPlainEmailAddress; validateNewPassword; safeRedirectPath.
- External deps and env var names: env NEXTAUTH_SECRET or AUTH_SECRET (reset-token secret); env RESEND_API_KEY; env RESEND_FROM_EMAIL; env DEV_MAIL_LOG (local only, prints credential links); env NEXT_PUBLIC_APP_URL
- Parameterise: EMAIL_VERIFICATION_CUTOFF (the 2026-11-06 grandfather date is duplicated in referral-rules.ts, guarded by a test), email copy and brand in verification-text/message, budgets (3 per mailbox per hour, 10 per day, 300 global per hour), the profiles columns email_verify_token / email_verify_sent_at / email_verified_at.
- Gotchas:
  - email_verify_token is indexed, not UNIQUE, because prisma db push without --accept-data-loss refuses to add a unique constraint to an existing table; the token is consumed by an atomic updateMany that re-matches the hash.
  - The reset token binds to the current password hash, so using it once (or changing the password) invalidates it without any stored state.
  - DEV_MAIL_LOG prints credential links to the console; keep it unset in production.
  - The login path applies no password or email length bound before bcrypt (open HIGH item in docs/audit): a 40-100 MB password costs seconds of CPU. The 72-byte cap applies only when a password is set.
- Tests and evidence: Tests: auth-reset-token, auth-redirect, auth-settings-validation, signup-email-verification, signup-verification-{address,banner,budget,links,message,text}, signup-address-characters, validation.

### login-throttle-and-rate-limiter

**In-memory rate limiter and failure-only login throttle.** Fixed-window in-memory limiter (Map capped at 50k entries with an unref'd cleanup timer) with peek/record/reset variants and a proxy-aware client-IP resolver (TRUSTED_PROXY_HOPS counted from the right; cf-connecting-ip ignored unless TRUST_CLOUDFLARE_HEADERS). The login throttle counts failures only, in three buckets (account+IP pair 10 per 15 min, IP 30 per 10 min, email 50 per 60 min), after an earlier version that counted every attempt locked users out.

- Paths: `lib/rate-limit.ts`, `lib/auth/login-throttle.ts`, `tests/unit/auth-rate-limit.test.ts`
- Interface: rateLimit(key, limit, windowMs) -> {success, retryAfter}; rateLimitPeek / rateLimitRecord / rateLimitReset; getClientIp(request); LOGIN_LIMITS, loginThrottleKeys, isLoginBlocked, recordLoginFailure, clearLoginPair, clearLoginLocksAfterReset.
- External deps and env var names: env TRUSTED_PROXY_HOPS; env TRUST_CLOUDFLARE_HEADERS
- Parameterise: Bucket limits and windows, key prefixes, MAX_ENTRIES; swap the Map for Redis/Postgres when scaling beyond one instance.
- Gotchas:
  - Per process and reset on restart: single-instance only.
  - Login throttle is check-then-act (open HIGH in docs/audit/open/auth-sessions.md): a parallel burst of ~600 guesses passes before any failure is recorded and 20 parallel cost-12 bcrypt compares block the thread for ~7 s. Intended fix: reserve the slot synchronously before the first await and refund on success.
  - The leftmost X-Forwarded-For value is client-controlled; never use it.
- Tests and evidence: Test auth-rate-limit.test.ts; used by dozens of public routes. Open audit items below keep maturity at 3.

### tenant-ownership-guards

**Single-level tenancy by host_id and ownership guards.** Tenancy is one column: every table carries host_id with onDelete Cascade from profiles, and ownership helpers resolve a body-supplied property id to one the session user owns. There is no RBAC beyond profiles.is_admin; the team-invite feature is switched off (TEAM_INVITES_ENABLED = false) because no real permission model exists.

- Paths: `lib/auth/ownership.ts`, `lib/auth/team-access.ts`, `lib/auth/requireAdmin.ts`, `prisma/schema.prisma`
- Interface: ownsProperty(userId, propertyId), resolveOwnedPropertyId(...), TEAM_INVITES_ENABLED, requireAdmin()/getApiAdmin().
- External deps and env var names: Prisma client
- Parameterise: Tenant root table and FK column name (profiles / host_id), the resource being guarded (properties).
- Gotchas:
  - Always validate ids with isUuid() before they reach a Prisma where; an object in a JSON body became a filter and matched any tenant's row.
  - A new app needing roles must design them; nothing here is reusable for multi-user teams.
- Tests and evidence: Test auth-team-access; the pattern is applied by convention in every route (CLAUDE.md rule on isUuid plus ownership).

### prisma-client-hardening

**Prisma singleton with text-safety middleware, LIKE escaping and UUID validation.** PrismaClient singleton whose $use middleware runs cleanDeep over every query's arguments (drops NUL bytes, replaces lone UTF-16 surrogates with U+FFFD) so hostile text cannot cause unhandled 500s; escapeLike() neutralises %, _ and \ for contains / mode:'insensitive' filters; isUuid() guards ids that come from request bodies.

- Paths: `lib/db.ts`, `lib/db-text-safety.ts`, `lib/db-like.ts`, `lib/validate.ts`
- Interface: default export db; cleanText(), cleanDeep(); escapeLike(s); isUuid(v).
- External deps and env var names: @prisma/client@5.22.0; env DATABASE_URL
- Parameterise: None for the helpers; the $use hook is skipped when EdgeRuntime is defined (keep that guard).
- Gotchas:
  - Prisma ignores undefined in where clauses (deleteMany({where:{session_id: undefined}}) deletes everything); validate before calling.
  - $use middleware is deprecated in newer Prisma majors; a port to Prisma 6 needs the query extension API.
  - Cut strings by code points (Array.from(s).slice(0, n).join('')), never slice().
- Tests and evidence: Tests: db-text-safety, db-like, db-edge-safety, validation. Born from a NUL/surrogate 500 found on about 20 routes.

### cron-endpoint-guard

**Shared-secret guard for cron-triggered HTTP jobs.** hasValidCronSecret() compares the x-trigger-secret header with INTERNAL_SYNC_SECRET using timingSafeEqual and fails closed when the env var is unset. All background work in the app is a POST endpoint guarded this way and hit by an external scheduler; there are no in-process workers.

- Paths: `lib/auth/cron.ts`, `app/api/cron/calendar-sync/route.ts`, `app/api/automations/trigger/route.ts`, `app/api/cleaning/create-jobs/route.ts`, `app/api/billing/trial-reminder/route.ts`
- Interface: hasValidCronSecret(request): boolean.
- External deps and env var names: env INTERNAL_SYNC_SECRET; an external cron caller (Railway cron or similar; config is not in the repo)
- Parameterise: Header name and env var name.
- Gotchas:
  - Cadences live only in .env.example and TODO.md: calendar-sync 30-60 min, automations/trigger 5-15 min, cleaning/create-jobs hourly (must stay hourly), billing/trial-reminder 3-6 h.
- Tests and evidence: Exercised through cleaning-reconcile test and the route wiring; used by four cron routes.

### fair-batch-and-run-budget-toolkit

**Fair batching, per-run time budgets and bounded concurrency for cron jobs.** Pure helpers that keep one tenant from starving the rest of a batch run: planFairBatch/interleave share a due batch (50 rows) equally between hosts, createRunLimits enforces a wall-clock budget (45 s) and a per-host action cap (25), runPool bounds concurrency, and fairOrder/isFeedDue serve calendar feeds round-robin.

- Paths: `lib/automations/fair-batch.ts`, `lib/cleaning/run-limits.ts`, `lib/ical/pool.ts`, `lib/ical/schedule.ts`
- Interface: planFairBatch, interleave, DUE_BATCH_SIZE; createRunLimits, CREATE_JOBS_BUDGET_MS, MAX_ACTIONS_PER_HOST_PER_RUN, CRON_PAGE_SIZE; runPool(items, worker, {concurrency}); isFeedDue, fairOrder.
- External deps and env var names: none
- Parameterise: Row shape (host id key), budgets and batch sizes, stale thresholds.
- Gotchas:
  - Keyset paging (CRON_PAGE_SIZE 100) is assumed; offset paging would skip rows while jobs change state.
- Tests and evidence: Tests: automations-delivery, cleaning-reconcile, cleaning-ui-truth, ical-pool.

### postgres-advisory-lock-and-claim-patterns

**Advisory-lock, atomic-claim and serialisation-retry patterns for Postgres.** The recurring concurrency toolkit: pg_advisory_xact_lock(hashtext(namespace), hashtext(id)) inside an interactive $transaction to serialise check-then-act; claim-by-updateMany (scheduled -> processing, stale claims released after 10 min); per-row leases (calendar_feeds.last_status = 'syncing', 60 s TTL with hold() renewal); remindOnce (marker check, send, record); and an 8-attempt, jittered retry on Prisma P2034 for SERIALIZABLE transactions.

- Paths: `lib/bookings/stay-lock.ts`, `lib/billing/quantity.ts`, `lib/billing/reminder.ts`, `lib/payments/serialization-retry.ts`, `lib/guest/addon-orders.ts`, `lib/ical/feed-register.ts`, `lib/automations/scheduler.ts`
- Interface: lockPropertyStays(tx, propertyId); retryOnSerializationFailure(fn, opts); isSerializationFailure; remindOnce(steps); syncHostSubscriptionQuantity().
- External deps and env var names: Postgres direct connection (or pgbouncer session mode)
- Parameterise: Lock namespaces (documented list in CLAUDE.md third and fourth rounds), the resource id, retry counts.
- Gotchas:
  - Advisory locks need a direct Postgres connection or pgbouncer in session mode; transaction-mode pooling breaks them.
  - The guest webhook does not yet take lockPropertyStays (open MEDIUM in docs/audit).
  - Take the lock FIRST inside the transaction, before any read that feeds the decision.
- Tests and evidence: Tests: payments-serialization-retry, billing-reminder, billing-quantity-converge, booking-lifecycle-guards, bookings-reclaim-dates, guest-addon-orders, guest-order-commit.

### bounded-request-body-readers

**Bounded request-body readers (size cap, bracket-flood guard).** Readers that refuse oversized bodies up front (declared length), abandon chunked bodies past the limit, and reject bracket floods before JSON.parse (a 25 MB nested-array body blocks the single thread for about 5 s). A codemod converts routes from request.json() (dry run by default, --apply to write).

- Paths: `lib/http/body.ts`, `lib/cleaning/body.ts`, `lib/payments/raw-body.ts`, `lib/guest/request-limits.ts`, `scripts/codemod-request-bodies.mjs`, `tests/unit/http-body.test.ts`
- Interface: readBodyBytes, readBoundedText, readBoundedJson, readJsonOrNull, exceedsBrackets, DEFAULT_JSON_LIMIT (256 KB), WEBHOOK_LIMIT (1 MB), MAX_JSON_BRACKETS (10,000); readJsonBody(request, maxBytes) and isPlainObject in cleaning/body.ts; readRawBody in payments/raw-body.ts; GUEST_JSON_MAX_BYTES (32 KB).
- External deps and env var names: none
- Parameterise: Limits per route class.
- Gotchas:
  - About 40 routes still call request.json(), so this module is a ready-made fix, not a proven one.
  - Stripe webhooks need the raw body for signature checks; use readRawBody, not the JSON reader.
- Tests and evidence: Unit tests exist, but lib/http/body.ts is used by NO route yet (TODO.md item 2, HIGH); only the cleaning checklist route, the guest webhook and guest endpoints use their own bounded readers. Maturity 3 for that reason.

### ssrf-safe-fetch

**SSRF-safe outbound fetch for user-supplied URLs.** safeGetText() resolves DNS and requires ALL addresses to be public, pins the connection to the validated IP, follows redirects manually and re-validates every hop, caps bytes and total time, and calls an isUrlAllowed hook for allow-lists. Built on net.BlockList after a lexical-blocklist version was bypassed with [::ffff:127.0.0.1], DNS rebinding and CGNAT.

- Paths: `lib/net/safe-fetch.ts`, `tests/unit/safe-fetch.test.ts`, `tests/unit/safe-fetch-predicate.test.ts`, `tests/unit/misc-import-safe-fetch.test.ts`
- Interface: safeGetText(url, SafeFetchOptions); isPublicIp(ip); lexicalUrlError(url); SafeFetchError.
- External deps and env var names: node:dns, node:net, node:http(s)
- Parameterise: Byte cap, deadline, allowed content types, isUrlAllowed predicate, max redirects.
- Gotchas:
  - allowPrivateAddresses is a test seam only; never expose it to configuration.
  - Node runtime only (uses sockets).
- Tests and evidence: Tests safe-fetch, safe-fetch-predicate, misc-import-safe-fetch; used by the calendar-feed fetcher and the listing importer.

### safe-error-and-public-bounds

**Fixed-sentence errors, bounded public listings and prototype-safe lookups.** Conventions turned into helpers: never store or show exception text (provider and DB messages leaked into host-visible log rows), cap every public listing query, look up host-typed keys with ownValue/Map so '__proto__' cannot crash a page, and use a single-flight stale-on-error TTL cache for public reads.

- Paths: `lib/guest/safe-error.ts`, `lib/airbnb/safe-error.ts`, `lib/host-input/response-error.ts`, `lib/public-site/listing-limits.ts`, `lib/public-site/safe-keys.ts`, `lib/guest/ttl-cache.ts`, `lib/public-site/sitemap-limits.ts`
- Interface: ownValue, groupInOrder; createTtlCache (guest copy); responseErrorMessage; per-page limit constants in listing-limits.ts.
- External deps and env var names: none
- Parameterise: Limit constants (reviews 24, add-ons 100, properties 60, /stay 300, sitemap under 50k, availability 730 days / 2,000 rows).
- Gotchas:
  - Two copies of createTtlCache (lib/auth and lib/guest) exist because pure leaf modules may not import each other.
- Tests and evidence: Tests: public-safe-keys, public-listing-limits, public-sitemap-limits, misc-response-error.

### stripe-subscription-billing-engine

**Stripe subscription engine: events are triggers, plan derived from current subscriptions.** A pure, port-injected core (applyBillingEvent(event, ports)) where every webhook event only triggers a re-listing of the customer's CURRENT subscriptions, from which the plan is derived, confirmed by a bounded re-read loop (3 rounds) and written by atomic compare-and-set; leftover unpaid or paused subscriptions are cancelled once an active/trialing one exists; billed quantity is converged to the active property count; one Stripe customer per host via an idempotency key bucketed per minute; Stripe calls are bounded (8 s, no retries).

- Paths: `lib/billing/subscription.ts`, `lib/billing/customer.ts`, `lib/billing/deadline.ts`, `lib/billing/quantity.ts`, `lib/billing/throttle.ts`, `lib/billing/api-error.ts`, `lib/stripe/client.ts`, `lib/stripe/webhooks.ts`, `app/api/webhooks/stripe/route.ts`, `app/api/stripe/checkout/route.ts`, `app/api/stripe/portal/route.ts`
- Interface: applyBillingEvent, derivePlanFromSubscriptions, reconcileProfile, cancelSupersededSubscriptions, healQuantity, convergeQuantity, isPermanentDataError, isWebhookEvent, desiredQuantity; resolveCustomerId, customerCreateKey; withDeadline; THROTTLE_POLICIES, throttle; getStripe, getQuickStripe, getOrCreateStripeCustomer, listCustomerSubscriptions, syncSubscriptionQuantity, readSubscriptionSummary, createPortalSessionUrl, cancelStripeBilling; handleStripeWebhook.
- External deps and env var names: stripe@17.7.0; env STRIPE_SECRET_KEY; env STRIPE_PRICE_ID_PER_PROPERTY; env STRIPE_WEBHOOK_SECRET; Stripe events: checkout.session.completed, customer.subscription.created/updated/deleted, invoice.payment_failed, invoice.paid, invoice.upcoming
- Parameterise: Pricing model (per-property quantity: desiredQuantity min 1), plan vocabulary (PLAN_VALUES), tenant table names behind the ports, throttle policies, metadata key (still named supabase_user_id on Stripe customers; rename for a new app), apiVersion pin.
- Gotchas:
  - Quantity sync must not filter subscriptions on status 'active': trialing subscriptions were invisible.
  - Stripe caches a keyed response, 5xx included, for 24 h, hence the per-minute idempotency-key bucket.
  - The SDK timeout does not cover connect, hence withDeadline() on top of getQuickStripe().
  - A signed but non-event body (null, []) must answer 400; an empty 500 is redelivered for days. Permanent data errors (P2025, P2002, P2003) are acknowledged with 200.
  - past_due stays entitled; the plan-change notification is sent once through compare-and-set.
  - The host webhook route reads the body without a size bound (acknowledged open item).
- Tests and evidence: Tests: billing-subscription, billing-customer, billing-deadline, billing-quantity-converge, billing-throttle, billing-webhook-shape, billing-api-error. Open items in TODO.md are copy and owner decisions, not engine bugs.

### trial-plan-entitlement-lifecycle

**Trial, plan vocabulary and entitlement gating.** Plan states (trial | active | past_due | paused | cancelled), PAYING_PLANS for segmentation, hasEntitlement()/enforcementEnabled() behind an ENFORCE_SUBSCRIPTION flag so enforcement can be switched on after launch, a pure copy module (lifecycle.ts) that only claims 'automations pause' when enforcement is on, and an at-most-once trial-reminder cron.

- Paths: `lib/billing/plans.ts`, `lib/billing/entitlement.ts`, `lib/billing/lifecycle.ts`, `lib/billing/reminder.ts`, `app/api/billing/trial-reminder/route.ts`, `components/billing`, `app/(dashboard)/billing`
- Interface: PLAN_VALUES, PAYING_PLANS, isPlanValue; hasEntitlement(profile), entitlementReason, enforcementEnabled(); remindOnce; lifecycle copy helpers.
- External deps and env var names: env ENFORCE_SUBSCRIPTION; env INTERNAL_SYNC_SECRET (trial-reminder cron)
- Parameterise: Trial length (14 days, 21 when referred), plan names, copy in lifecycle.ts (INR 999 per property per month, one-property minimum).
- Gotchas:
  - Honesty rule: UI copy may claim only what the code does; lifecycle.ts is the single source of money wording.
- Tests and evidence: Tests: billing-plans, billing-entitlement, billing-lifecycle, billing-paying-plans, billing-reminder, billing-trial-ring, billing-page-wiring.

### guest-checkout-webhook-hardening-kit

**Guest checkout and webhook hardening kit (Stripe Checkout for end customers).** Pure event triage (triageGuestEvent classifies paid / expired / ignored before anything is read), SERIALIZABLE transactions with P2034 retry, discount-code seat holds (discount_reservations under SELECT ... FOR UPDATE, 35 min checkout expiry, 5 min grace), failed-lookup-only throttle budget, quote rate limit (120 per 10 min per IP), a pure post-booking plan, and clash handling that records a paid-but-clashing stay without announcing it as confirmed.

- Paths: `lib/payments/stripe-event.ts`, `lib/payments/raw-body.ts`, `lib/payments/serialization-retry.ts`, `lib/payments/quote-limit.ts`, `lib/payments/code-budget.ts`, `lib/payments/guest-key.ts`, `lib/payments/checkout-input.ts`, `lib/payments/discount-logic.ts`, `lib/payments/discount-input.ts`, `lib/payments/discount-window.ts`, `lib/payments/post-booking.ts`, `lib/payments/clash.ts`, `lib/payments/success-state.ts`, `lib/pricing/discount.ts`, `app/api/stripe/guest-webhook/route.ts`
- Interface: triageGuestEvent, readGuestMetadata, paidAmountPaise; readRawBody; retryOnSerializationFailure; takeSeat (discount-logic); planPostBooking; guestKey.
- External deps and env var names: stripe@17.7.0; env STRIPE_GUEST_WEBHOOK_SECRET; Stripe events: checkout.session.completed, async_payment_succeeded, expired
- Parameterise: Replace booking-specific metadata and post-booking plan with the new app's order model; keep triage, retry, seat-hold and budget parts.
- Gotchas:
  - Checkout expiry must have a clock margin: asking for exactly 30 minutes failed whenever clocks drifted (now 35).
  - No refund, payout or Stripe Connect code exists; the flow of funds is an open owner decision (TODO.md).
  - deleteMany({where:{session_id: undefined}}) would delete everything; triage events and validate ids first.
- Tests and evidence: Tests: payments-stripe-event, payments-raw-body, payments-serialization-retry, payments-quote-limit, payments-code-budget, payments-discount-*, payments-seat-hold, payments-clash, payments-wiring (source tripwire). Open MEDIUM: guest webhook should take lockPropertyStays.

### rental-pricing-quote-engine

**Rule-based nightly pricing and quote engine.** Pure quote computation (compute-quote.ts has no imports) over per-host pricing rules, with date-only parsing and rule validation (max 100 rules per host).

- Paths: `lib/pricing/compute-quote.ts`, `lib/pricing/quote.ts`, `lib/pricing/date-only.ts`, `lib/pricing/rule-validation.ts`, `app/api/pricing`
- Interface: computeQuote(...), tryParseDateOnly / parseDateOnly / MAX_STAY_NIGHTS, rule validators.
- External deps and env var names: none
- Parameterise: Rule vocabulary (weekend, season, min stay), currency and rounding (rounds to paise).
- Gotchas:
  - Never new Date('YYYY-MM-DD') or split('-'); use tryParseDateOnly.
- Tests and evidence: Tests: pricing-quote, pricing-rule-cap, pricing-rule-validation.

### resend-email-sender-and-abuse-budgets

**Resend email sender with templates and abuse budgets.** sendEmail() over raw fetch (15 s abort, opt-in replyTo per call), escapeHtml and a branded wrap(), plus the budgets that keep a platform sender from becoming an open relay: 300 automatic mails per host per rolling 24 h, cleaner mail 3 per job+cleaner per day, 20 per address per day, 30 per host per hour, verification mail per mailbox and global.

- Paths: `lib/resend/emails.ts`, `lib/auth/verification-email.ts`, `lib/auth/verification-budget.ts`, `lib/cleaning/mail-limits.ts`, `lib/automations/email.ts`
- Interface: sendEmail({to, subject, html, replyTo?}), escapeHtml, sendNewBookingEmail / sendAddonOrderEmail / sendMaintenanceAlertEmail / sendDirectEnquiryEmail / sendGuestBookingReceipt; budget helpers.
- External deps and env var names: env RESEND_API_KEY; env RESEND_FROM_EMAIL (default hello@hostivate.app); env DEV_MAIL_LOG
- Parameterise: Brand name and colour (hard-coded 'Hostivate' and #E8441A in wrap()), from-address default, per-event templates, limits.
- Gotchas:
  - Reply-To is opt-in per call: password reset, verification, billing and cleaner mail must NOT set it (host privacy).
  - The default from-address domain disagrees with other hostivate domains in the repo (open owner decision).
- Tests and evidence: Tests: automations-guards, cleaning-mail-limits, signup-verification-budget, bookings-enquiry, cleaning-link-rotation, payments-clash. The sender has no dedicated unit test.

### automation-message-scheduler-and-outbox

**Message automation scheduler, sender and Outbox for undeliverable messages.** Recipe-based message automation: a pure timing core (RECIPE_TRIGGERS, zonedWallClockToUtc), a scheduler that writes automation_logs rows under advisory locks, a sender that claims rows atomically (scheduled -> processing -> sent | needs_manual | failed | skipped | cancelled), merge-field templates with limits (20,000 chars, 40 placeholders), and an Outbox for anything the app cannot send (no guest email, WhatsApp). One status-label table; no exception text is ever stored.

- Paths: `lib/automations/scheduler.ts`, `lib/automations/sender.ts`, `lib/automations/templates.ts`, `lib/automations/timing.ts`, `lib/automations/status.ts`, `lib/automations/duplicates.ts`, `lib/automations/outbox.ts`, `lib/automations/toggle.ts`, `lib/automations/whatsapp.ts`, `lib/outbox/where.ts`, `app/api/automations`, `app/api/message-templates`, `app/api/outbox`, `components/automations`, `components/outbox`
- Interface: RECIPES, expandMergeFields, recipeChannels, parseTemplateInput; RECIPE_TRIGGERS, zonedWallClockToUtc; describeSendFailure, friendlyLogReason; outboxWhere; scheduleMessagesForBooking.
- External deps and env var names: env INTERNAL_SYNC_SECRET; Resend
- Parameterise: Recipe list and merge fields (hospitality-specific), trigger table, channels, caps.
- Gotchas:
  - Only email is delivered; WhatsApp and the Airbnb channel become needs_manual Outbox items.
  - whatsappNumber() exists in three copies kept identical by tests/unit/whatsapp-consistency.test.ts.
  - All recipes default to is_enabled = false.
- Tests and evidence: Tests: automations-channels, -delivery, -duplicates, -guards, -outbox, -status, -templates, -timing, -toggle, -ui-copy, -whatsapp, -wiring, outbox-where, log-status-consistency, whatsapp-consistency.

### in-app-notifications

**In-app notifications with per-type preference flags.** A notifications table (type, is_read), per-type notif_* opt-out flags on profiles, unread-count and mark-read routes with rate limits, and shared filter helpers.

- Paths: `app/api/notifications`, `lib/host-input/notification-filters.ts`, `components/notifications`, `app/(dashboard)/notifications`, `prisma/schema.prisma`
- Interface: GET unread-count, POST mark-read, POST [id]/read; filters in notification-filters.ts.
- External deps and env var names: none
- Parameterise: Notification type list and the preference flags on profiles.
- Gotchas:
  - The referral cap counts referral_joined notifications, so a retention job must exclude that type.
- Tests and evidence: Tests: misc-notification-filters, misc-notifications-ui.

### ical-sync-engine

**iCal two-way sync engine with a fake-DB test harness.** Linear, bounded RFC 5545 parser (parse.ts), pure change planner (plan.ts planFeedChanges), DB-facing sync (sync.ts) with a per-feed lease, cron round-robin, caps (1,500 events per feed, 10 feeds per property, 50 per host), export feed with a secret ical_token, cancelled_by = 'sync' revive rules and a 90-minute empty-feed confirmation.

- Paths: `lib/ical`, `app/api/cron/calendar-sync/route.ts`, `app/api/ical`, `app/api/calendar-feeds`, `tests/unit/ical-sync-engine`, `tests/unit/ical-sync-engine.test.ts`
- Interface: parse, planFeedChanges, sync entry points, generate (export feed), registerFeed/activateFeed, isFeedDue/fairOrder, runPool.
- External deps and env var names: env INTERNAL_SYNC_SECRET; lib/net/safe-fetch.ts; OTA iCal feeds (Airbnb, Booking.com, VRBO, Google, MakeMyTrip)
- Parameterise: Entity mapping (bookings, properties, calendar_feeds), caps, stale thresholds.
- Gotchas:
  - The harness needs Node >= 20.6 (module.register).
  - Events the parser saw but could not read must never be treated as vanished from the feed.
  - An empty feed is suspicious; revoke only after the confirmation window.
- Tests and evidence: About 20 ical-* test files including the sync-engine harness (fake-db.ts, loader.mjs ESM resolve hooks, stubs.ts).

### listing-url-importer

**Listing URL importer with allow-list and opt-in headless fallback.** Fetches a public listing page through safeGetText with an OTA host allow-list (a security list) checked on the first URL and every redirect, optionally falls back to playwright-core for client-rendered pages (opt-in, every request held to the allow-list, per-request abort), bounded by createSlots (MAX_CONCURRENT_IMPORTS) and 20 requests per 10 min.

- Paths: `app/api/properties/import-url/route.ts`, `lib/host-input/import-guard.ts`, `lib/host-input/import-fields.ts`, `lib/host-input/slots.ts`
- Interface: route POST; isUrlAllowed predicate; createSlots(); import-fields parsers.
- External deps and env var names: playwright-core@1.61.1; env PLAYWRIGHT_BROWSERS_PATH; env PLAYWRIGHT_CHROMIUM_PATH
- Parameterise: Allow-list hosts and per-site field extractors.
- Gotchas:
  - Never widen the allow-list to a pattern such as airbnb.*.
  - Scraping OTA pages is a terms-of-service risk; the Airbnb partner API is not approved.
- Tests and evidence: Tests: misc-import-guard, misc-import-fields, misc-import-safe-fetch, misc-slots.

### airbnb-oauth-sync-stub

**Airbnb OAuth connection, sample-data mock and message sync.** OAuth flow that fails closed unless all three AIRBNB_* variables are set, a mock mode that loads sample listings, guest/booking planning and a sync that revives a cancelled stay only when cancelled_by = 'sync'. The partner API is not approved, so this is largely unproven against the real service.

- Paths: `lib/airbnb`, `app/api/airbnb`, `app/(dashboard)/channels`
- Interface: oauth.ts, sync.ts, messaging.ts, guest-plan.ts, booking-status.ts, request-origin.ts.
- External deps and env var names: env AIRBNB_CLIENT_ID; env AIRBNB_CLIENT_SECRET; env AIRBNB_REDIRECT_URI; env NEXT_PUBLIC_MOCK_AIRBNB
- Parameterise: Use only as a template for an OAuth-connected channel.
- Gotchas:
  - Access and refresh tokens are stored in plaintext in airbnb_connections with no refresh or encryption.
  - NEXT_PUBLIC_MOCK_AIRBNB must be false in production; it is inlined at build time.
- Tests and evidence: Tests: misc-airbnb-oauth, -callback, -guests, -mock, -status.

### capability-token-link-portals

**Capability-token link portals (cleaner, guest, invite, calendar export).** Public, login-free pages protected only by an unguessable uuid token in the URL: cleaning_jobs.portal_token, bookings.guest_portal_token, properties.ical_token, property_staff.invite_token. Companion rules: expire links (cleaner links 30 days after scheduled_for), rotate the token when a cleaner is unassigned (shouldRotatePortalToken), gate secrets (door code, wifi) by stay state through staySecretsState, noindex token pages, rate limit lookups.

- Paths: `lib/guest-access.ts`, `lib/cleaning/schedule.ts`, `lib/cleaning/assign.ts`, `lib/guest/stay-phase.ts`, `app/cleaner/[token]`, `app/api/cleaner`, `app/api/guest-portal`, `app/stay`, `app/invite`, `app/api/ical`
- Interface: staySecretsState, canRevealStaySecrets, redactGuide, isCleanerLinkExpired, shouldRotatePortalToken, stayPhase.
- External deps and env var names: none
- Parameterise: Token columns, TTL, the secrets list, phase definitions.
- Gotchas:
  - An anonymous enquiry creates a pending booking; the door code was exposed to it until secrets were gated by stay state.
  - Always isUuid() the token before querying; an object became a Prisma filter.
- Tests and evidence: Tests: guest-access, guest-stay-phase, cleaning-schedule, cleaning-link-rotation, cleaning-closed-job.

### cleaning-job-portal-and-checklist

**Cleaning job lifecycle, checklist validation and cleaner portal.** Status machine (status.ts), checklist validation with image data-URL signature checks and size caps (1.5 MiB per photo, 10 MiB total, 50 items), offline save queue, hourly create-jobs run with reconcile, closed-job locking and cleaner mail caps. Photos are stored as base64 inside the JSON checklist column.

- Paths: `lib/cleaning`, `app/api/cleaning`, `app/api/cleaning-jobs`, `app/api/cleaners`, `app/cleaner/[token]`, `components/cleaning`
- Interface: validateChecklist, splitChecklist, GENERAL_PHOTOS_ITEM_ID, MAX_CHECKLIST_BODY_BYTES (12 MiB), job status helpers, save-queue tracker.
- External deps and env var names: env INTERNAL_SYNC_SECRET; Resend
- Parameterise: The task-completion-with-photos pattern is reusable for any field-service app; the checklist content and host linkage are not.
- Gotchas:
  - Base64 photos in a JSON column bloat the table; a storage-media module would be the right fix.
  - SVG and GIF are refused on purpose; the file signature is checked, not just the MIME prefix.
- Tests and evidence: About 17 cleaning-* test files.

### booking-overlap-and-stay-rules

**Booking overlap, status transitions and stay lock.** One half-open overlap definition shared by DB filters, 409 checks and conflict detection, a status transition table shared by API and UI, date-holding status sets, and lockPropertyStays to serialise booking writes.

- Paths: `lib/bookings`, `lib/properties/archive-rule.ts`, `app/api/bookings`
- Interface: rangesOverlap, overlapWhere, findOverlapPairs, DATE_HOLDING_STATUSES, status transition table, lockPropertyStays.
- External deps and env var names: none
- Parameterise: Entity names and status vocabulary; the half-open interval and single-lock ideas transfer to any scheduling app.
- Gotchas:
  - Blocked bookings (iCal blocks) must stay out of counts and lists: filter status notIn cancelled and blocked.
- Tests and evidence: Tests: bookings-overlap, -status, -input, -list-query, -conflict-cap, -gaps, -reclaim-dates, booking-lifecycle-guards.

### admin-console-user-management

**Admin console: users, revenue, forecasting, activity.** Layout-guarded admin area keyed on is_admin, with user list and detail, manual plan override and admin toggle routes, revenue and forecasting pages segmented by PAYING_PLANS, and a CLI to promote the first admin.

- Paths: `app/admin/layout.tsx`, `app/admin/page.tsx`, `app/admin/users`, `app/admin/revenue`, `app/admin/forecasting`, `app/admin/activity`, `components/admin`, `app/api/admin/users`, `scripts/make-admin.ts`
- Interface: app/admin routes; POST /api/admin/users/[id]/plan; POST /api/admin/users/[id]/toggle-admin; scripts/make-admin.ts.
- External deps and env var names: none
- Parameterise: User model fields, KPI queries, segment definitions.
- Gotchas:
  - Admin handlers use getApiUser() + getApiAdmin() + unauthorized()/forbidden(); changing is_admin must evict the session cache.
- Tests and evidence: Little direct test coverage (public-content.test.ts touches it); production use by the owner.

### admin-broadcast-and-csv-export

**Admin broadcast and CSV export.** Broadcast notification to all users in batches of 500 and a users CSV export capped at 50,000 rows, with csvCell guarding against spreadsheet formula injection.

- Paths: `app/api/admin/broadcast/route.ts`, `app/api/admin/export/users/route.ts`, `app/admin/broadcast/page.tsx`, `lib/csv.ts`
- Interface: csvCell(value); POST /api/admin/broadcast; GET /api/admin/export/users.
- External deps and env var names: none
- Parameterise: Columns and audience filters.
- Gotchas:
  - Formula-escape every cell, including names and notes.
- Tests and evidence: Tests: validation.test.ts and dashboard-guest-list.test.ts cover csvCell.

### blog-cms-markdown-lite

**Blog CMS with linear-time markdown-lite.** blog_posts table with an admin editor, public /blog and /blog/[slug] (force-dynamic so a 404 is never cached), and a linear-time inline markup tokenizer plus classifyHref that blocks javascript: links.

- Paths: `app/admin/blog`, `app/api/admin/blog/route.ts`, `app/blog`, `lib/public-site/inline-markup.ts`, `lib/public-site/links.ts`, `lib/public-site/blog-slug.ts`, `lib/public-site/blog-image.ts`, `prisma/schema.prisma`
- Interface: tokenizeInline, stripInlineMarkup, headingId, matchHeadingLine/BulletLine/OrderedLine, classifyHref, slug validators.
- External deps and env var names: none
- Parameterise: Brand, categories, image hosts.
- Gotchas:
  - Never place a loading.tsx above blog/[slug]; it turns a 404 into a soft 200.
  - ISR can store a 404 with its status; hence force-dynamic.
- Tests and evidence: Tests: public-inline-markup, public-blog-slug, public-blog-image, public-blog-route, public-block-markup.

### seo-metadata-kit

**SEO and discovery kit: sitemap, robots, JSON-LD, share metadata, llms.txt.** Bounded sitemap (49,000 URL cap, DB blog posts plus static articles, demo excluded), robots with private-path disallows and named AI crawlers, JSON-LD serialiser that escapes <, >, & and U+2028/9, share-metadata builder, security.txt route, llms.txt, PWA manifest.

- Paths: `app/sitemap.ts`, `app/robots.ts`, `lib/json-ld.ts`, `lib/share-metadata.ts`, `lib/public-site/site-url.ts`, `lib/public-site/sitemap-limits.ts`, `lib/public-site/skip-link.ts`, `app/.well-known/security.txt/route.ts`, `public/llms.txt`, `public/manifest.json`
- Interface: jsonLdScript(obj), buildShareMetadata(...), getPublicSiteUrl(), normalizeSiteUrl, sitemap and robots default exports.
- External deps and env var names: env NEXT_PUBLIC_APP_URL
- Parameterise: Site URL default (https://www.hostivate.in), private-path list, AI crawler list, brand strings.
- Gotchas:
  - Pages without their own canonical must canonicalise to their own path.
  - The skip link must be hidden on pages without #main-content.
- Tests and evidence: Tests: public-seo-wiring, public-site-url, public-sitemap-limits, public-content.

### legal-pages-and-site-identity

**Legal page registry and single-source site identity.** LEGAL_DOCS registry that drives hub, footer and sitemap; lib/site.ts as the one place for brand, operator and contact facts (getAppUrl, OPERATOR, CONTACT) read from literal NEXT_PUBLIC_* env access, with pages omitting facts that are unset.

- Paths: `lib/legal.ts`, `lib/legal-meta.ts`, `lib/site.ts`, `app/privacy`, `app/terms`, `app/refund-policy`, `app/shipping-policy`, `app/dpa`, `app/sub-processors`, `app/security`, `app/grievance`, `app/guest-privacy`, `app/foreign-guest-registration`, `app/legal`, `components/legal`
- Interface: LEGAL_DOCS, LEGAL_UPDATED, SITE_NAME, getAppUrl(), OPERATOR, CONTACT.
- External deps and env var names: env NEXT_PUBLIC_LEGAL_ENTITY; env NEXT_PUBLIC_REGISTERED_ADDRESS; env NEXT_PUBLIC_GSTIN; env NEXT_PUBLIC_CIN; env NEXT_PUBLIC_GST_BASIS; env NEXT_PUBLIC_JURISDICTION; env NEXT_PUBLIC_SUPPORT_EMAIL; env NEXT_PUBLIC_PRIVACY_EMAIL; env NEXT_PUBLIC_SECURITY_EMAIL; env NEXT_PUBLIC_GRIEVANCE_OFFICER_NAME; env NEXT_PUBLIC_GRIEVANCE_OFFICER_EMAIL; env NEXT_PUBLIC_GRIEVANCE_OFFICER_PHONE; env NEXT_PUBLIC_SUPPORT_WHATSAPP
- Parameterise: Entity, jurisdiction and policy text. The page bodies are India-specific drafts (IT Act grievance officer, GSTIN, foreign-guest registration) and the owner still lists them as drafts.
- Gotchas:
  - NEXT_PUBLIC_* must be literal process.env.NEXT_PUBLIC_X accesses and are inlined at build time; rebuild after changing them.
  - The legal prose is not reusable as-is.
- Tests and evidence: Covered through public-seo-wiring and public-site-honesty tests; legal drafts are an open owner decision.

### referral-program

**Refer-and-earn rules and reward processing.** Pure rules (464 lines): referred trial 21 days, referrer +14 days, at most 5 rewarded friends, Gmail dot/plus/googlemail alias normalisation against self-referral, reward only after email verification, once per mailbox, trial horizon clamp of 120 days, ledger built from referral_joined notifications.

- Paths: `lib/auth/referral-rules.ts`, `lib/auth/referrals.ts`, `components/referrals`, `app/(dashboard)/referrals`
- Interface: decideReferralReward, processReferralReward, normalizeEmailKey, isSelfReferral, nextTrialEnd, summarizeReferrals; awardReferralIfDue, scheduleReferralHeal.
- External deps and env var names: none
- Parameterise: Trial lengths, reward days, cap, reward currency (days of trial).
- Gotchas:
  - The cap is counted from referral_joined notifications; never add notification retention without excluding that type.
  - The 2026-11-06 cutoff is duplicated in email-verification.ts; a drift-guard test keeps them equal.
- Tests and evidence: Tests: signup-referral-rules, -cap, -durable, -payout.

### host-input-validation-and-caps

**Host-input validators, JSON helpers and per-tenant creation caps.** Pure Parsed<T> validators validated whole before any write, HTTP helpers (badRequest, readJsonObject, optionalUuid, tooManyRequests), per-host record caps with creation rate limits, text length limits, HTML entity decoding, and a concurrency slot limiter. The modules deliberately import nothing from each other.

- Paths: `lib/host-input/records.ts`, `lib/host-input/http.ts`, `lib/host-input/create-limits.ts`, `lib/host-input/text-limits.ts`, `lib/host-input/property.ts`, `lib/host-input/html-entities.ts`, `lib/host-input/response-error.ts`, `lib/host-input/slots.ts`
- Interface: Parsed<T> validators in records.ts; badRequest, notFound, tooManyRequests, readJson, readJsonObject, optionalUuid, requiredUuid; capFor, isAtCap, createRateKey; createSlots.
- External deps and env var names: none
- Parameterise: Record shapes and cap constants.
- Gotchas:
  - Per-host caps are missing on properties (the root cause of several open DoS findings).
- Tests and evidence: Tests: misc-create-limits, misc-text-limits, misc-html-entities, misc-slots, misc-response-error, host-input-property, properties-new-body.

### date-only-and-timezone-kit

**Date-only values, IST helpers and wall-clock conversion.** Date-only values are UTC-midnight Dates (@db.Date); helpers for IST today, month boundaries, day start instants and zoned wall-clock to UTC conversion, plus formatInr with deterministic Indian digit grouping.

- Paths: `lib/dates.ts`, `lib/pricing/date-only.ts`, `lib/guest/date-range-rules.ts`, `lib/automations/timing.ts`, `lib/format.ts`
- Interface: istTodayUtc, todayIsoInZone, monthStartUtc, addDaysUtc, diffDaysUtc, istDayStartInstant, formatIst, tryParseDateOnly, zonedWallClockToUtc, formatInr.
- External deps and env var names: none
- Parameterise: DEFAULT_TIMEZONE (Asia/Kolkata) and the currency formatter.
- Gotchas:
  - Railway runs UTC; never new Date('YYYY-MM-DD') or split('-'), and never compare a @db.Date value with the browser clock.
- Tests and evidence: Tests: dashboard-dates, dashboard-format, guest-date-range, guest-wall-clock, automations-timing, cleaning-schedule.

### india-gst-fy-and-occupancy-metrics

**GST slabs, Indian financial year and occupancy metrics.** Date-dependent Indian GST slab calculation, April-March financial-year helpers, OTA commission maths and a single definition of occupancy, ADR and RevPAR computed without walking nights.

- Paths: `lib/gst/calc.ts`, `lib/analytics/metrics.ts`, `lib/analytics/fy.ts`, `lib/analytics/commission.ts`, `lib/analytics/sources.ts`, `app/api/analytics`, `app/api/gst`
- Interface: gst calc functions, fy helpers, metrics (occupancy, ADR, RevPAR), commission.
- External deps and env var names: none
- Parameterise: Tax regime tables and the revenue definition.
- Gotchas:
  - GST slabs change by date; keep the dated table.
- Tests and evidence: Tests: gst, dashboard-metrics, dashboard-metrics-ranges, dashboard-fy-notes, dashboard-commission.

### demo-account-seeding

**Demo account seeding with env-or-random password.** seedDemoAccount creates or resets a fully populated demo host; the password comes from DEMO_ACCOUNT_PASSWORD or is generated (20 random chars); reseed is an admin or cron-secret route.

- Paths: `lib/demo/seed.ts`, `lib/demo/password.ts`, `scripts/seed-demo.ts`, `app/api/admin/reseed-demo/route.ts`
- Interface: seedDemoAccount(), resolveDemoPassword(), generateDemoPassword().
- External deps and env var names: env DEMO_ACCOUNT_PASSWORD
- Parameterise: Seed content and the demo identity (demo@hostivate.com is hard-coded in seed.ts and public-site/demo-listing.ts).
- Gotchas:
  - The demo account is deletable and re-creatable over HTTP.
  - The demo listing must be excluded from sitemap, indexing, checkout and /stay (partly open).
- Tests and evidence: Tests: auth-demo-password, public-demo-listing.

### railway-db-push-deploy-contract

**Railway deploy contract: build without schema push, start with prisma db push.** Build is prisma generate && next build and never touches the database; start is prisma db push && next start -p $PORT, never with --accept-data-loss. A Python unittest pins that contract, a smoke script builds and probes Edge middleware, next.config.js sets security headers (HSTS, nosniff, SAMEORIGIN with /embed/* framable) and WebP-only remote images.

- Paths: `package.json`, `nixpacks.toml`, `next.config.js`, `tests/test_deploy_config.py`, `scripts/smoke-middleware.mjs`, `.env.example`
- Interface: npm scripts build, start, test, smoke; next.config.js headers(); .env.example as the env contract.
- External deps and env var names: Railway; env PORT; env DATABASE_URL
- Parameterise: Host platform commands, header policy, image remotePatterns.
- Gotchas:
  - Schema changes must be additive and nullable; a new UNIQUE on an existing table blocks boot.
  - No health endpoint, CI or Dockerfile exists.
  - No engines field although tests need Node >= 22.6.
- Tests and evidence: tests/test_deploy_config.py and scripts/smoke-middleware.mjs; production on Railway.

### node-test-runner-methodology

**Zero-dependency test methodology: pure cores, tripwires, drift guards, fake DB.** 200 unit test files (30.7k lines) on node --test with TypeScript type stripping: logic lives in pure modules with no @/ imports, tests import with explicit .ts paths, injected clocks/random/limiters/ports, source tripwire tests that read route files and assert patterns, drift-guard tests for deliberately duplicated code, performance-guard tests with ascending sizes, and a fake-DB plus ESM loader harness for the sync engine.

- Paths: `tests/unit`, `tests/unit/ical-sync-engine`, `tests/test_deploy_config.py`, `scripts/smoke-middleware.mjs`
- Interface: npm test; the conventions themselves.
- External deps and env var names: Node >= 22.6 (>= 20.6 for the loader harness)
- Parameterise: None; copy the conventions and the loader harness.
- Gotchas:
  - Pure leaf modules cannot import siblings, so copies exist (whatsapp, ttl-cache) and drift-guard tests keep them identical.
  - Tripwire tests are brittle to refactors but catch silently dropped guards.
- Tests and evidence: TODO.md records 2,229 passing tests, tsc --noEmit clean, next build succeeding (125 pages) when the audit stopped. Runtime/Postgres verification and browser sweeps were not re-run on the final tree.

### claude-md-conventions-and-audit-protocol

**CLAUDE.md conventions, FOLDER-STRUCTURE and the audit protocol.** A 213-line CLAUDE.md that records each audit round's rules with their reasons, a where-new-code-goes map, a TODO with owner decisions, and an audit protocol with typed finding ids (RV runtime verification, REV adversarial review, UI browser sweep, DOS measured DoS sweep, NEW/XD noticed by a fixer), fixer-risks and 132 cross-domain requests, plus TODO(audit...) code markers.

- Paths: `CLAUDE.md`, `FOLDER-STRUCTURE.md`, `TODO.md`, `docs/audit/open`, `docs/audit/fixer-risks.md`, `docs/audit/cross-domain-requests.md`
- Interface: Conventions and checklists, not code.
- External deps and env var names: none
- Parameterise: Replace domain terms; keep the structure (rules with reasons, open items, risks recorded by fixers).
- Gotchas:
  - Supabase leftovers remain after its removal: types/database.ts is a hand-written HouseGuide type and the Stripe customer metadata key is still supabase_user_id.
  - CLAUDE.md uses Hostivate as the shipped brand and CoHost only as the repo name; keep that distinction explicit in any template.
- Tests and evidence: The files are the evidence; the same rules are enforced by tests.

### embeddable-booking-widget

**Embeddable booking button and iframe page.** A 217-line script that resolves its own origin from the script tag and opens the booking page in an iframe, plus an /embed/* route group whose headers allow framing from anywhere while the rest of the site is SAMEORIGIN.

- Paths: `public/embed/booking-button.js`, `app/embed/booking`, `next.config.js`, `lib/guest/embed-form-rules.ts`
- Interface: <script src=.../embed/booking-button.js> with data attributes; the /embed/booking route group.
- External deps and env var names: none
- Parameterise: Target route and styling.
- Gotchas:
  - Keep the header exception scoped to /embed/*.
- Tests and evidence: Tests: guest-embed-form, guest-portal-view.

## Not reusable

Domain-specific for short-term-rental hosting in India; keep only the patterns named in the module list.

- Property, booking, guest, add-on, house-guide, property-inventory, city-guide, maintenance, expense and review CRUD (app/api/properties, bookings, guests, addons, house-guides, maintenance, expenses, reviews, discount-codes, channels, blocks, direct-booking, enquiry) and the matching `app/(dashboard)` pages and `components/*`. Reason: hospitality entities and copy; the validation and cap patterns are captured in `host-input-validation-and-caps`.
- Amenity maps, city guide (`lib/amenities.ts`, `lib/city-guide.ts`), house-guide completeness rules, stay directory, map rules, review rules (`lib/guest/*-rules.ts`). Reason: hospitality content.
- Airbnb mock data (2 listings, 3 bookings each) and sample loaders. Reason: demo content for an unapproved API.
- Landing page, tools calculators (commission calculator), about, contact, blog article content (`lib/blog-articles.ts`, `lib/blog-articles-extra.ts`, 1,302 lines), legal page prose (India-specific: IT Act grievance officer, GSTIN, foreign-guest registration, shipping policy). Reason: brand and jurisdiction text.
- Onboarding tour and signup shell components, dashboard shell, calendar and bookings UI. Reason: product UI (design lens).
- Indian GST and financial-year logic is reusable only for Indian apps (kept as `india-gst-fy-and-occupancy-metrics`).
- Hard-coded brand strings: "Hostivate", "Merakomedia (India)", hostivate.in/.com/.app, `demo@hostivate.com`, `DEFAULT_PUBLIC_SITE_URL = 'https://www.hostivate.in'`, the default Resend sender, colour #E8441A, INR and IST defaults, and the Stripe metadata key `supabase_user_id`. A Foundry brand scan must catch these when modules are extracted.

## Risks and secrets hygiene

**Secrets hygiene.** No real secret is committed. `.env.example` holds placeholders only; the only `.env*` file tracked is `.env.example`. A pattern scan (Stripe, Resend, AWS, GitHub, Slack, private-key and Postgres URL shapes) found only the placeholder connection string in `.env.example` and a throwaway string pair in `scripts/smoke-middleware.mjs`. CLAUDE.md lines 36-37 contain the Railway project name and id and the production hostname (infrastructure identifiers, not credentials); do not copy them into Foundry templates. CLAUDE.md states credentials belong in the platform or OpenBao.

**Security and reliability risks (open unless noted):**
- Login throttle is check-then-act; parallel bursts bypass it and parallel bcrypt compares block the thread (HIGH). No length bound before bcrypt on login.
- About 40 routes still call `request.json()` with no size cap; `lib/http/body.ts` is unused (HIGH). The host Stripe webhook is unbounded.
- Guest Stripe webhook does not take `lockPropertyStays` (MEDIUM). No refund or payout code; flow of funds undecided.
- Plaintext OTA tokens in `airbnb_connections` and `ota_connections`; no refresh logic.
- In-memory rate limiter, TTL caches and session snapshot cache are per process; they break on scale-out and reset on restart.
- No CI, health endpoint, error tracking, structured logging, backup procedure or `engines` pin; the audit's runtime checks were not re-run on the final tree.
- Per-host creation caps missing on properties (root cause of several DoS findings).
- The demo account is deletable and re-creatable over HTTP; the demo listing is not yet refused in checkout and enquiry.
- `NEXT_PUBLIC_MOCK_AIRBNB` must stay false in production; `DEV_MAIL_LOG` must stay unset in production.
- Checklist photos live as base64 in a JSON column (up to 10 MiB per job).
- Shallow clone: no history to confirm when fixes landed.

Secrets recorded (path and kind only):

- `CLAUDE.md`: infrastructure identifier (Railway project id and production hostname on lines 36-37); not a credential, but the id should not be copied into Foundry templates
- `.env.example`: placeholder connection string only (user:pass@host); no real secret
- `scripts/smoke-middleware.mjs`: throwaway smoke-test connection string and auth secret literal; not a real credential

## Coverage

Read in full or substantially: CLAUDE.md, FOLDER-STRUCTURE.md, TODO.md, .env.example, package.json, nixpacks.toml, tsconfig.json, .eslintrc.json, next.config.js, middleware.ts, auth.ts, prisma/schema.prisma, all of docs/audit/fixer-risks.md, heads of docs/audit/cross-domain-requests.md and docs/audit/open/auth-sessions.md (the other 11 open audit files were grepped only); lib/auth (all), lib/rate-limit.ts, lib/db*.ts, lib/validate.ts, lib/http/body.ts, lib/net/safe-fetch.ts, lib/stripe, lib/billing (all but the body of lifecycle.ts), lib/payments (most), lib/csv.ts, lib/json-ld.ts, lib/site.ts, lib/legal.ts, lib/public-site (safe-keys, links, listing-limits, site-url), lib/resend/emails.ts, lib/automations (fair-batch, email, outbox, duplicates fully; heads and export lists of sender, timing, status, templates), lib/ical (generate, pool, schedule fully; heads of sync, parse, plan, limits), lib/bookings (stay-lock, overlap), lib/cleaning (status, body, mail-limits, run-limits, checklist, schedule heads), lib/host-input (http, slots; heads of the rest), key routes (webhooks/stripe, cron/calendar-sync, automations/trigger, billing/trial-reminder, auth/*, account/delete, admin/{broadcast,export,blog,reseed-demo}, cleaning/{update-status,checklist,create-jobs}, stripe/guest-webhook (first 200 lines), properties/import-url head, notifications, bookings/enquiry head), app/{layout,sitemap,robots}, app/(dashboard)/layout.tsx and app/admin/layout.tsx heads, public/{manifest.json,llms.txt,embed/booking-button.js}, scripts/*, tests/test_deploy_config.py and heads of three unit tests; exports of about 70 lib files via grep. Directory coverage from git ls-files (743 tracked files): app/ (203: api 83 files all inventoried or listed under Not reusable, (dashboard) 43 and (auth) 8 pages are UI and only listed, admin 12, tools/blog/legal/marketing pages skimmed by name), lib/ (190, every subdirectory covered by a module or Not reusable), components/ (104, UI lens, listed by directory only: bookings, properties, marketing, calendar, settings, layout, automations, addons, admin, onboarding, dashboard, notifications, cleaning, billing and others), tests/ (203, 200 unit files mapped to modules by name, 3 heads read), docs/ (14, read as above), prisma/ (1, read), public/ (6, text assets read, PNG icons skipped), scripts/ (5, read or head-read), types/ (2, read by name), root config files (read). Skipped on purpose: package-lock.json (version lookup only), binary images, lib/blog-articles*.ts content (1,302 lines of marketing copy), landing and legal page prose, bodies of most CRUD route handlers (properties, guests, addons, expenses, maintenance, reviews, house-guides) and the bodies of lib/ical/{sync,parse,plan}, lib/automations/{scheduler,sender,templates,timing}, lib/airbnb/*, lib/guest/{portal-data,portal-view}, lib/analytics bodies. Facts about those come from CLAUDE.md, TODO.md, exports and test names. No git history was available (shallow clone); no runtime was exercised; nothing in the cohost repo was modified.

Directory counts from `git ls-files | cut -d/ -f1 | sort | uniq -c`: tests 203, app 203, lib 190, components 104, docs 14, public 6, scripts 5, types 2, prisma 1, plus 13 root files (package.json, package-lock.json, tsconfig.json, tailwind.config.ts, postcss.config.js, next.config.js, middleware.ts, auth.ts, nixpacks.toml, .eslintrc.json, .gitignore, .env.example, CLAUDE.md, FOLDER-STRUCTURE.md, TODO.md). At depth 3 the largest groups are app/(dashboard)/properties 15, docs/audit/open 12, app/api/properties 11, app/api/auth 7, app/api/admin 6, app/api/bookings 5; every other group has four or fewer files and is covered by the module list or Not reusable.
