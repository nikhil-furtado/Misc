# tcktng (Events Nearby): platform survey for Foundry

Lens: PLATFORM (everything that is not visual design). Source repo: `/home/user/tcktng` (read only). Survey date: 2026-12-14. Paths are relative to the repo root unless stated.

## Overview

- **What it is:** package `events-nearby`, "Events Nearby: AI-native event ticketing platform for India". Buyers discover and book events, organizers run events and money, admins moderate. Live cities are Bangalore and Mysore only (`LIVE_CITIES` in `src/lib/cities.ts`). Currency is INR stored as integer paise. Production URL default is `https://eventsnearby.up.railway.app`.
- **Size (measured):** 1305 git-tracked files, about 132.8k lines of TS/TSX (about 100.6k in `src`, about 31.9k in `scripts`). `src/lib` has 222 files (about 31k lines), about 208 API route files under `src/app/api`, about 125 pages, 77 Prisma models and 30 enums in a 2212-line `prisma/schema.prisma`, 65 migrations, 150 `scripts/test-*.ts` suites, a 1012-line CHANGELOG.
- **Main features:** phone-OTP sign-in, event pages with city and category browse, checkout with Razorpay, QR tickets with Apple and Google wallet passes, organizer console (events, team, orders, finance, payouts, analytics, promo links), admin console (money, moderation, discovery queue), reserved seating with a floorplan editor, waitlist offers and radar alerts, door check-in with an offline queue, certificates and badges, venue and artist pages with claim flow, festival lineups, AI autofill and planner, and a scheduled discovery pipeline that scrapes public event listings into a review queue.
- **Why it is a good quarry:** the infrastructure libraries are written defensively, each guard cites the incident that created it, and there is a plain-script test suite per fix. The business domain (ticketing in India) is thick and mostly not reusable; the plumbing under it is.
- **Maturity honesty:** nothing here has been run against live Razorpay, live Firebase or the live Claude model (TODO S-3 and the payments go-live doc say so). Legal pages are drafts. Tax is informational only. Payouts are manual.

## Stack

- Next.js 15.5.14 (App Router, edge middleware, instrumentation hook)
- React 19.2.4, TypeScript 5.9.3 (strict, path alias @/* to ./src/*)
- Tailwind CSS 4.2.2 with @tailwindcss/postcss; motion 12.40.0; lucide-react 1.61.0
- Prisma 6.19.2 on PostgreSQL (Postgres 16 in CI); hand-written SQL triggers and CHECKs inside migrations
- Firebase phone OTP (firebase 11.10.0, firebase-admin 13.10.0) exchanged for a server session cookie
- Razorpay (razorpay 2.9.6), INR integer paise, automatic capture, webhooks, reconcile job
- Anthropic SDK 0.98.0 (Claude Haiku class models), JSON-schema structured output for batch labelling
- Resend email, Twilio SMS and Meta WhatsApp Cloud API over fetch with console-stub fallbacks; web-push 3.6.7 (VAPID)
- Cloudinary 2.10.0 images, sharp 0.33.5, next/og image routes
- passkit-generator 3.5.7, jose 6.2.3 (Google Wallet JWT), qrcode 1.5.4, jsqr 1.4.0, nanoid 5.1.11
- In-process scheduler on Postgres leases (no Redis, no BullMQ)
- tsx 4.21.0 plain-script test suites (150), ESLint 9.39.4 flat config via FlatCompat
- Railway (nixpacks, Node 20), GitHub Actions CI, Railway MCP in .mcp.json

Resolved versions come from `package-lock.json`. Node 20 (`.nvmrc` = 20, engines >=20). `jsonwebtoken` 9.0.3 is listed in package.json but no import was found in `src`; `jose` is used only for the Google Wallet JWT. No unit-test framework (no jest, vitest, playwright), no Redis, no Dockerfile, no Sentry.

## Architecture

- **Layers:** `src/app` (routes: pages plus about 208 API route handlers, thin), `src/lib` (222 files: infrastructure and domain logic, the real application), `src/components` (about 45 UI files plus `seating`, `hero`, `profile`, `legal` folders), `prisma` (schema, 65 migrations, seeds), `scripts` (168 files: 150 test suites, `scripts/lib` harnesses, and small operational scripts: build-brand-assets, check-posters, clean-stored-links, discovery-purge, discovery-run, gen-theme-css, link-venues, make-admin).
- **Route shape:** a route resolves the caller with a guard (`requireUser`, `requireAdmin`, `requireOrganizer("any"|"manage"|"owner")`, `requireOrganizerEvent`), applies `rateLimitChain`, reads the body through `readJsonObject` or `readBodyCapped`, calls a `src/lib` function, and returns JSON. Dynamic server pages export `dynamic = "force-dynamic"`.
- **Pure, edge-safe modules:** `gated-paths.ts`, `consent.ts`, `attribution.ts`, `theme.ts` have no Node or React imports so `src/middleware.ts` and tests can import them. Many domain rules are pure functions with their own suites (`ticket-pass.ts passStatus`, `door-queue.ts`, `promo-math.ts`, `seating/layout/*`).
- **One writer per hard state:** seat state has a single engine (`src/lib/seating`), order fulfilment a single function (`fulfilPaidOrder`), balances a single function (`computeAvailableBalance`), admin counts a single function (`loadAttention`), route existence a single module (`route-gates.ts`). The comments repeat this principle ("so they cannot disagree").
- **Boot:** `src/instrumentation.ts` sets `TZ=Asia/Kolkata`, prints `demoModeWarnings`, starts the scheduler and calls `autoSeedDemoIfEmpty`.
- **Public vs gated:** `src/middleware.ts` redirects signed-out visitors from `GATED_SECTIONS` (/dashboard, /account, /admin) and `GATED_ORGANIZER_TOOLS` and sets the consent-gated `eb_attr` cookie. Pages check access again themselves.
- **SEO and real 404s:** segment layouts call `route-gates.ts` before any loading boundary streams; `sitemap.ts`, `robots.ts`, `llms.txt`, `manifest.ts` and `/.well-known/security.txt` exist.

## Data model

77 models, 30 enums (names verified from the schema). Groups:

- **Identity and tenancy:** `User` (isAdmin, suspended, firebaseUid, mutedNotificationTypes, emailUnsubscribed, upiId), `Organizer`, `OrganizerMember` (role Owner/Manager/Staff, status Pending/Active/Declined), `OrganizerInvite`, `OrganizerFollow`, `OrganizerContact`, `PromoterLink`, `PromoterClickLog`, `Commission`.
- **Catalogue:** `Event`, `EventSeries`, `TicketType`, `EventAddon`, `EventFAQ`, `EventAnnouncement`, `EventVenue`, `EventArtist`, `Venue`, `Artist`, `VenueAddon`, `VenueFloorplan`, `VenueFollow`, `ArtistFollow`, `PageEnquiry`, `PageFollowAlert`, `Review`, `SavedEvent`, `Rsvp`, `GuestlistEntry`.
- **Commerce:** `Order` (paymentMethod null = online and platform-collected), `OrderItem`, `OrderAddon`, `Ticket` (userId = current holder; transferred flag), `Refund` (orderId unique), `Payout`, `Cashback`, `PromoCode`, `ResaleListing`, `WaitlistOffer`, `WaitlistEntry`, `CoverPriceBand`, `CoverTab`, `CoverRedemption`, `DoorShift`, `EventExpense`, `EventBudget`.
- **Seating:** `SeatMap`, `SeatSection`, `Seat`, `SeatHold`, `OrderSeat`, `SeatCounterCheck`; enums `SeatMode`, `SeatState`, `SeatBlockKind`, `SeatHoldStatus`, `SeatHoldOrigin`, `SeatMapKind`.
- **Platform plumbing (the reusable core):** `AuditLog`, `Notification`, `PushSubscription`, `JobRun` (name, leaseUntil, lastStartedAt, lastOk, lastResult, lastError), `EventMessage` (unique userId,eventId,kind), `EventReminder`, `EmailSuppression`, `PlatformConfig`, `LanguageCache`.
- **Discovery:** `ScrapeSource`, `ScrapeRun`, `ImportedEvent`, `ImportedPerformer`, `ListingClaim`, `ListingInterest`.
- **Engagement:** `Radar`, `RadarHit`, `Outing`, `OutingOption`, `OutingVoter`, `OutingVote`, `InterestProfile`, `InterestHit`, `CityWaitlist`, `EventReport`.
- **Conventions:** money as integer paise; status columns are enums; unique columns act as idempotency keys; DB triggers keep derived values (`Event.minPrice`) and enforce seat invariants; listing-only events are blocked from orders by triggers; deleted users keep their row with `phone = deleted:<id>`.
- **Migrations:** timestamp-named from `20260525000000_init` to `20261116000050_review_indexes`; applied by `prisma migrate deploy` on every start. Hand-written SQL (seat guards G1-G10 in `20260926000014_reserved_seating`, trigram search in `20260702000002_search_trigram`) is invisible to Prisma diffing.

## Auth and access model

- **Sign-in:** Firebase phone OTP in the browser; `POST /api/auth/sync` verifies the ID token server-side, takes the phone ONLY from the verified `phone_number` claim (`signInPhoneFromClaims`: exactly +91 plus 10 digits), exchanges the 1-hour ID token for a 7-day Firebase session cookie, claims placeholder users by phone and records Terms consent.
- **Cookie:** `__session` holds one of `dummy:<phone>`, `sc:<firebase session cookie>` or a raw ID token.
- **Demo mode:** `isDummyAuthAllowed()` is true when `DUMMY_AUTH=true`, OR Firebase Admin is not configured, OR NODE_ENV is not production. Production without Firebase credentials therefore runs in demo mode, which `demoModeWarnings` prints at boot and the admin checklist flags.
- **Guards:** `requireUser()` and `requireAdmin()` return 401 or 403 (suspended). Admin means `User.isAdmin` or a phone in `ADMIN_PHONES`, never when suspended. Super-admins are the `ADMIN_PHONES` numbers: only they may grant or revoke admin or suspend another admin (`src/lib/admin-power.ts powerRefusal`). `ADMIN_BOOTSTRAP_SECRET` guards `/api/auth/make-admin` in production.
- **Tenancy:** `Event.organizerId` is the tenant key. `requireOrganizer` resolves exactly one Active `OrganizerMember` per user (ordered by createdAt, id) and enforces `any`, `manage` or `owner`. `suspensionGuard` blocks money-moving and door actions for suspended organizers. An invite grants nothing until accepted.
- **Cron:** `/api/cron/*` routes accept a shared `CRON_SECRET` (`src/lib/cron-auth.ts`); the in-process scheduler needs no HTTP.
- **Signed links:** `tokens.ts` HMAC (`signValue`, `verifySignedValue`, `safeEqual`) with purpose binding for unsubscribe and calendar feed URLs.

## Integrations

| Service | Where | Env var names | Notes |
|---|---|---|---|
| Firebase Auth and Admin | `src/lib/firebase.ts`, `firebase-admin.ts` | NEXT_PUBLIC_FIREBASE_*, FIREBASE_SERVICE_ACCOUNT_KEY, FIREBASE_ADMIN_PROJECT_ID, FIREBASE_ADMIN_CLIENT_EMAIL, FIREBASE_ADMIN_PRIVATE_KEY | Phone OTP, session cookie minting |
| Razorpay | `src/lib/razorpay.ts`, `razorpay-client.ts`, `payments-status.ts`, `/api/checkout/*`, `/api/webhooks/razorpay` | RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET, RAZORPAY_WEBHOOK_SECRET, RAZORPAY_WEBHOOK_SECRET_PREVIOUS, ALLOW_MOCK_PAYMENTS | Orders, auto capture (3-day window), refunds with idempotency key, webhook events payment.captured, payment.failed, refund.processed, refund.failed, payment.dispute.*; no RazorpayX payouts |
| Anthropic | `src/lib/ai.ts`, scrape/ai.ts, scrape/enrich.ts, event-extraction.ts | ANTHROPIC_API_KEY, DISCOVERY_AI_MODEL, DISCOVERY_AI_BUDGET, DISCOVERY_ENRICH_CALLS | Null client without key |
| Resend | `src/lib/email.ts`, `invite-mail.ts` | RESEND_API_KEY, FROM_EMAIL, INVITE_FROM_EMAIL, INVITE_DAILY_LIMIT | Console stub fallback, one-click unsubscribe |
| Twilio | `src/lib/sms.ts` | TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_FROM | Limits 5 per hour and 15 per day per recipient |
| Meta WhatsApp Cloud | `src/lib/whatsapp.ts`, `booking-whatsapp.ts` | WHATSAPP_TOKEN, WHATSAPP_PHONE_NUMBER_ID, WHATSAPP_{BADGE,BOOKING,REMINDER,CERTIFICATE}_TEMPLATE, WHATSAPP_TEMPLATE_LANG | Approved templates only |
| Web Push | `src/lib/push.ts` | VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT | SSRF-checked agent; 404 and 410 subscriptions deleted |
| Cloudinary | `/api/upload` | CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET | 10 MB cap, sniffed |
| Apple Wallet | `/api/tickets/[ticketId]/wallet/apple` | APPLE_PASS_TYPE_ID, APPLE_TEAM_ID, APPLE_PASS_CERT, APPLE_PASS_KEY, APPLE_WWDR_CERT | passkit-generator |
| Google Wallet | `/api/tickets/[ticketId]/wallet/google` | GOOGLE_WALLET_ISSUER_ID, GOOGLE_WALLET_SERVICE_ACCOUNT_EMAIL, GOOGLE_WALLET_SERVICE_ACCOUNT_KEY | jose JWT |
| Reddit and Meta Graph (discovery) | `src/lib/scrape/adapters/social.ts` | REDDIT_CLIENT_ID, REDDIT_CLIENT_SECRET, META_GRAPH_TOKEN, INSTAGRAM_BUSINESS_ID, META_GRAPH_VERSION | Official APIs only |
| Push ingest API | `POST /api/ingest/events` | INGEST_API_KEY | Partners push events into the review queue |
| Railway | `railway.toml`, `.mcp.json` | RAILWAY_API_TOKEN (named in .mcp.json as an env reference) | Railway MCP for ops |

Other env names: DATABASE_URL, JWT_SECRET, DUMMY_AUTH, ADMIN_PHONES, ADMIN_BOOTSTRAP_SECRET, ALLOW_SEED, AUTO_SEED_DEMO, CRON_SECRET, SCHEDULER_ENABLED, TRUSTED_PROXY_HEADER, TRUSTED_PROXY_HOPS, RESERVED_SEATING_ENABLED, SEAT_HOLD_SELECT_MINUTES, SEAT_HOLD_PAY_MINUTES, SEAT_HOLD_CAP_MINUTES, DISCOVERY_ENABLED, DISCOVERY_DETAIL_BUDGET, PLATFORM_LEGAL_NAME, PLATFORM_GST_NUMBER, PLATFORM_PAN, PLATFORM_ADDRESS, PLATFORM_CIN, SUPPORT_EMAIL, PRIVACY_EMAIL, GRIEVANCE_EMAIL, SECURITY_EMAIL, SUPPORT_PHONE, GRIEVANCE_OFFICER_NAME, GRIEVANCE_OFFICER_TITLE, GRIEVANCE_OFFICER_PHONE, GRIEVANCE_OFFICER_HOURS, NEXT_PUBLIC_INSTAGRAM_URL, NEXT_PUBLIC_X_URL, NEXT_PUBLIC_APP_URL, NEXT_PUBLIC_BASE_URL. Designed-but-unbuilt flags named in docs/designs: PAYMENT_WINDOW_MODE (off|shadow|enforce), PAID_RESALE_ENABLED, REFERRAL_CREDIT, REFERRAL_CREDIT_SPEND.

## Background work

- **Mechanism:** `src/lib/scheduler.ts` ticks every 60 s (first tick after 20 s), on by default in production, `SCHEDULER_ENABLED` overrides; started from `instrumentation.ts`. `scheduler-core.ts makeTick` offers each job in sequence with a time budget (default 15 s); a slow job keeps running tracked in `inflight` and is never started twice. `jobs/runner.ts runLeasedJob(name, periodMs, fn)` takes a Postgres lease with a conditional `updateMany` on `JobRun.leaseUntil`, so one replica runs a job once per period; a failed run retries within at most 2 minutes. `runJobNow` runs a job on demand.
- **21 registered jobs** (`src/lib/jobs/index.ts`, period): event-reminders 10m, expire-orders 30m, reconcile-payments 5m, post-event 30m, addon-reminders 30m, badges 10m, certificates 15m, seat-holds 1m, seat-audit 24h, sales-open 5m, waitlist-offers 2m, nudges 15m, city-launch 30m, radar 10m, venues 10m, artists 10m, page-follows 10m, organizer-invites 30m, organizer-contacts 30m, interests 15m, discovery 10m.
- **HTTP cron alternatives:** `/api/cron/discover-events`, `discovery`, `expire-orders`, `post-event`, `reminders`, gated by `CRON_SECRET`.
- **Idempotency:** every job must be safe to repeat; fan-out jobs claim through `EventMessage` unique (userId, eventId, kind) in the same transaction as the notification rows. Send-hour windows (`withinSendHours`, 8am to 9pm IST) gate outreach jobs.
- **No queue server:** work that must survive restarts is modelled as rows with states (Pending orders, WaitlistOffer, SeatHold, ImportedEvent) that jobs sweep.

## AI and LLM usage

- **Wrapper:** `src/lib/ai.ts`: `getAnthropic()` returns null when `ANTHROPIC_API_KEY` is unset; `AI_MODEL = "claude-haiku-4-5-20251001"`; `clipText`, `aiText`, `aiJson`. Discovery enrichment (`scrape/enrich.ts`) uses a separate model id overridable by `DISCOVERY_AI_MODEL` (default `claude-haiku-5-5` as read) with `output_config.format` json_schema in batches of 25; it labels only and never writes facts.
- **Features:** event autofill from URL, text or image (`/api/events/ai-fill`, `event-extraction.ts` with `EXTRACTION_MODEL`), AI description and captions, grounded Q&A about one event (`/api/events/[eventId]/ask`), night planner with a curated fallback when AI is off (`/api/plan-night`), review summary cached by a fingerprint (stored in `Event.reviewSummaryCount`), insights for organizers, and the discovery screen/extract steps (`scrape/ai.ts`: `looksLikeEvent`, `extractFromPost`, `extractFromPageText`, budgets `DISCOVERY_AI_BUDGET` and `DISCOVERY_ENRICH_CALLS`).
- **Cost and abuse controls:** per-IP, per-user, per-event and global ceilings through `rateLimitChain`; `ai-input-limits.ts` (text 20,000 chars, image about 5 MB raw as 7,000,000 base64 chars, magic-byte sniffed); capped bodies; 503 when unconfigured.
- **Human in the loop:** scraped events wait in an admin review queue; auto-approve is off by default (`AUTO_APPROVE_QUALITY` 85 when enabled); JSON-LD is tried before any AI call.
- **No evals:** suites run against a stubbed model; the live model has never been run (TODO S-3). Older routes still pin the Haiku 4.5 id (TODO S-4).

## Deploy and operations

- **Railway:** `railway.toml` builder nixpacks (nodejs_20); build `npm install && npx prisma generate && npm run build`; start `npx prisma migrate deploy && npm run start`; healthcheck path `/` with 300 s timeout; restart on failure, max 3. Railway deploys `main` itself.
- **CI:** `.github/workflows/ci.yml`: Postgres 16 service, Node 20, `npm ci`, `prisma migrate deploy`, `db:seed`, typecheck, lint, `npm test`, `npm run build`.
- **Boot checks:** `demoModeWarnings`; auto-seed only on an empty production demo database with no gateway, under an advisory lock (`AUTO_SEED_DEMO=false` disables).
- **Observability:** console logs, `AuditLog` via `logAdminAction` (never throws), admin alerts (`notifyAdmins`), admin Money > Payments diagnostics (`paymentsStatus`), `SeatCounterCheck` and a daily `seat-audit` job. No Sentry, no external monitoring, no dedicated health route.
- **Runbooks:** `docs/payments-go-live.md`, `docs/designs/money-map.md`, CHANGELOG Deploy notes. `.mcp.json` wires the Railway MCP.
- **Security headers:** nosniff, Referrer-Policy, Permissions-Policy (`camera=(self)` plus Razorpay payment allowlist), HSTS, X-Frame-Options SAMEORIGIN except `/embed/*`.

## Testing

- **Runner:** `scripts/run-tests.mjs` runs every `scripts/test-*.ts` through `npx tsx` against `DATABASE_URL`, counts PASS and FAIL lines, and reruns `test-ist-input` and `test-quick-list` under UTC, Asia/Dubai and America/New_York.
- **Pattern:** each suite builds `checks: [name, bool, detail][]` against real database rows; no jest or vitest, no browser e2e. Harnesses in `scripts/lib`: `route-harness.ts` (patches `next/headers` with a cookie jar, `signInAs`, `jsonRequest`), `gateway-stub.ts` (Razorpay stub on the real client), `hardening-harness.ts` and `hardening-fixtures.ts`, `query-counter.ts` (SQL statement counting), `seat-env.ts`, `seat-fixtures.ts`, `theme-css.ts`.
- **Sizes recorded in CHANGELOG:** test-finance 241, test-seating-ui 104, test-upsells 111, test-pages-profiles 107, test-lineup 116.
- **Guard suites:** test-client-bundle-safety, test-copy-claims, test-legal-pages, test-route-gates (with --http), test-theme, test-tour, test-upload-body-cap, test-prod-config.
- **Gaps:** no coverage tooling, no live-service tests, no accessibility automation beyond test-form-labels.

## Conventions and rules

From CLAUDE.md (104 lines): a CHANGELOG `[Unreleased]` entry before every push; fast-forward `main` to the feature branch and push once typecheck, lint and build are clean; money in paise; dynamic server pages export `dynamic = "force-dynamic"`; never hardcode secrets and keep `.env.example` complete; new behaviour gets a `scripts/test-*.ts` suite that fails on the old code; STOP and ask before changing platform fee calculation, pricing tiers or refund policy defaults; a new public query MUST include `city: PUBLIC_CITIES`; never write lineup JSON by hand (`sanitiseLineup`, `parseLineupDoc`); use `motion` for animation. TODO.md items carry ids (`T-01`, `S-3`, `S-4`) that appear in code as `TODO(T-nn)`. Design docs in `docs/designs` start with a step 0 that re-checks the code anchors they rely on. The `ui-ux-pro-max` skill is installed under `.claude/skills`. No AGENTS.md, PRD, DESIGN.md or architecture/ directory exists.

## Hard-won lessons

1. Webhook-only payment fulfilment stranded buyers. Confirm through three independent paths (browser /api/checkout/verify, webhook, 5-minute reconcile-payments job) that all call one idempotent fulfilPaidOrder built on conditional updateMany claims (src/lib/fulfil.ts).
2. payment.failed for attempt 1 can arrive after the capture of attempt 2 (in-modal retry). Never fail an order that has a capture, and let a verified capture reclaim a Failed order. The expire-orders job once failed Pending orders after 1 hour, inside Razorpay's ~24 h webhook retry window; it now waits 25 hours and skips any order with a payment id.
3. A promo cap was bypassed by check-then-act (maxUses 2 redeemed 6 times). Reserve the use atomically at order creation with a conditional update (reservePromoUse) and release it only where Pending to Failed actually happened.
4. The payout balance paid organizers for door, cash and import orders the platform never collected. Order.paymentMethod null means platform-collected; an online order must carry a real razorpayPaymentId to count; open refunds and Pending payouts are held back (src/lib/finance.ts).
5. Rate limits were bypassed by a spoofed leftmost X-Forwarded-For (14 of 14 requests passed). Trust only vendor or configured proxy headers, count hops from the right, default 0 hops. A global ceiling charged before the per-IP bucket lets one IP lock out everyone, so use rateLimitChain with the narrowest bucket first.
6. SSRF: a hostname screen is not enough because of redirects and DNS rebinding. Resolve, reject any private answer (including ::ffff: and NAT64 forms), pin the dialled address and re-check every redirect hop; web-push endpoints are attacker URLs too (src/lib/ssrf-agent.ts, event-extraction.ts).
7. Stored XSS through JSON-LD dangerouslySetInnerHTML: JSON.stringify leaves < unescaped. Escape <, >, &, U+2028 and U+2029 (src/lib/structured-data.tsx); print pages use a nonce-only CSP.
8. CSV formula injection: one shared csvCell escapes cells starting with = + - @ (src/lib/csv.ts).
9. A transfer API leaked the recipient's new QR and ticket listings showed the other holder's QR. Always scope tickets to the current holder (Ticket.userId); a transfer marks the old row transferred=true and creates a new Ticket on the same order.
10. Demo sign-in once let anyone forge any session in production, admins included. Gate it by environment, print boot warnings (demoModeWarnings) and show an admin checklist; POST /api/seed was unauthenticated and wiped data, now admin plus ALLOW_SEED in production.
11. The Razorpay webhook once accepted unsigned payloads when the secret was unset. It now fails closed (503). A signed webhook still needs amount and currency checks against the order.
12. Account takeover came from taking the phone from the request body and from folding the last 10 digits (+44 landed on +91). Take the phone only from the verified token claim and require exactly +91 plus 10 digits.
13. The JWT/HMAC secret fell back to a public constant in production. It now derives from DATABASE_URL with a warning; set JWT_SECRET explicitly.
14. Timezone bug class: toISOString().slice(0,16) into datetime-local moved events 5.5 hours, a planner date defaulted to yesterday between 00:00 and 05:30 IST, and non-IST viewers got hydration errors. Fix: TZ=Asia/Kolkata in instrumentation.ts, istLocalInputValue/parseIstInput, every client formatter pinned, and the date suites re-run under UTC, Asia/Dubai and America/New_York.
15. Postgres NOT(col > x) over a NULL column drops rows. Write 'past' queries positively (OR [{endAt:null},{endAt:{lte:now}}]); the same applies to notOverWhere.
16. Input edge cases that became 500s: a NUL byte in text, a half surrogate pair after truncation, a JSON null body, and Number(NaN) surviving Math.min/max into a NaN-total order. Hence plausibleId, boundedText, clipText, readJsonObject, finiteNumber, wholeNumber.
17. Next middleware buffers a clone of the request body (10 MB) and silently truncates it; next.config sets experimental.middlewareClientMaxBodySize to 11 MB and test-upload-body-cap keeps the limits in step.
18. A module-scope new Anthropic() throws without a key and made the planner always 500. Use getAnthropic() returning null and give every AI route a non-AI fallback or a 503.
19. Soft 404: a notFound() thrown below a loading.tsx Suspense boundary still answers 200 and gets indexed. Put the check in a segment layout above the boundary (src/lib/route-gates.ts); never add a global loading.tsx above it. Match lookup tables on their own keys only (CITY_META['constructor'] was truthy).
20. A service worker controllerchange reload fired on first visit and jumped the scroll position; caching React Server Component payloads served stale pages; the image cache grew without a cap. sw.js now versions caches, caps images at 60 entries and applies updates only on SKIP_WAITING.
21. An embed widget was never frameable because of the global X-Frame-Options. Exempt /embed/* with frame-ancestors * via a negative-lookahead header source in next.config.ts.
22. Permissions-Policy camera=() blocked the QR scanner; use camera=(self) plus the payment origins the gateway needs.
23. A suspended admin kept power because session cookies are never re-validated. Read suspended from the database on every request (isAdminUser) and run the suspension guard on every write route and money or door action.
24. A team invite granted access before it was accepted. Membership now needs Pending to Active, and the lookup is ordered explicitly (createdAt then id) because an unordered findFirst picked a random membership.
25. Reserved seating: verify counters with DB triggers at COMMIT, take locks in one global order with FOR NO KEY UPDATE (never FOR UPDATE), lock seats once per transaction, and never run prisma migrate dev, db push, migrate reset or prisma format on a DB that holds the hand-written guards.
26. Scraping ethics and cost: identify the bot, obey robots.txt, never disguise or bypass a block, treat fetched text as data in prompts, let AI label but never write facts, and do not store events that are already over (start more than 7 days ago counts as over). The first sweep after deploy purges a backlog, so preview it.
27. Marketing copy drifted from code (Refer and Earn, a 5 percent resale fee, WhatsApp delivery were promised with no code). Pin it with test-copy-claims, test-legal-pages (cookie inventory), a COMING_NEXT list of roadmap items that may not be claimed, and take fee numbers from pricing.ts.
28. A fan-out 'told once' job must write the claim and the notification in one db.$transaction (unique userId,eventId,kind), otherwise a transient error loses the message; walking jobs keep a cursor in JobRun.lastResult.
29. Account deletion must anonymise order buyer fields (orders keep their own copy of name, phone, email, custom answers) while keeping financial figures, and every new money or PII table needs a line in anonymiseAccount and in /api/me/export.
30. Webhook handlers have no try/catch (an exception becomes a 500 and Razorpay redelivery behaviour is unverified) and the rate limiter is per-process; both assume a single instance or need follow-up before scaling out. Jobs, in contrast, are replica-safe through leases.
31. Process lesson: payout rules (T-01), paid resale (T-02) and referral credit (T-03) are fully designed in docs/designs but deliberately NOT built; ship money features dark behind flags (PAYMENT_WINDOW_MODE off|shadow|enforce, PAID_RESALE_ENABLED, REFERRAL_CREDIT) after a Razorpay test-mode rehearsal.

## Module inventory

44 candidate modules. Scores: reuse 1-5 (usefulness in a different app), maturity 1-5 (battle-tested), coupling to this repo's domain, effort S/M/L (hours, a day, several days).

| id | category | paths | reuse | maturity | coupling | effort |
|---|---|---|---|---|---|---|
| phone-otp-session-auth | auth-identity | `src/lib/auth.ts`<br>`src/lib/firebase-admin.ts`<br>`src/lib/firebase.ts`<br>`src/app/api/auth/sync/route.ts`<br>`src/app/api/auth/dummy-login/route.ts`<br>`src/app/api/auth/make-admin/route.ts`<br>... (+4) | 5 | 4 | medium | M |
| platform-admin-roles | rbac-tenancy | `src/lib/auth.ts`<br>`src/lib/admin-power.ts`<br>`src/app/api/auth/make-admin/route.ts`<br>`scripts/make-admin.ts`<br>`src/app/api/admin/` | 4 | 4 | low | S |
| organizer-team-rbac | rbac-tenancy | `src/lib/organizer-auth.ts`<br>`src/lib/invites.ts`<br>`src/lib/invite-mail.ts`<br>`src/lib/organizer-slugs.ts`<br>`src/app/api/account/invites/`<br>`src/app/api/organizer/`<br>... (+1) | 4 | 4 | medium | M |
| rate-limit-and-client-ip | observability-security | `src/lib/rate-limit.ts`<br>`scripts/test-rate-limit-hops.ts`<br>`scripts/test-abuse-guards.ts` | 5 | 3 | low | S |
| request-input-hardening | forms-validation | `src/lib/request-body.ts`<br>`src/lib/url-fields.ts`<br>`src/lib/html.ts`<br>`src/lib/csv.ts`<br>`src/lib/safe-redirect.ts`<br>`src/lib/image-sniff.ts`<br>... (+5) | 5 | 4 | low | S |
| ssrf-safe-outbound-fetch | observability-security | `src/lib/ssrf-agent.ts`<br>`src/lib/event-extraction.ts`<br>`src/lib/push.ts`<br>`scripts/test-ssrf-guard.ts`<br>`scripts/test-ssrf-pinning.ts`<br>`scripts/test-push-ssrf.ts` | 4 | 4 | low | S |
| signed-tokens-and-cron-auth | observability-security | `src/lib/tokens.ts`<br>`src/lib/cron-auth.ts`<br>`src/app/api/cron/` | 4 | 3 | low | S |
| next-security-headers-and-middleware | observability-security | `next.config.ts`<br>`src/middleware.ts`<br>`src/lib/image-hosts.ts`<br>`scripts/test-embed-headers.ts`<br>`scripts/test-download-csp.ts`<br>`scripts/test-upload-body-cap.ts` | 5 | 4 | low | S |
| audit-log | observability-security | `src/lib/audit.ts`<br>`src/app/api/webhooks/razorpay/route.ts (local auditSystem/alreadyAudited)`<br>`prisma/schema.prisma (AuditLog model)`<br>`scripts/test-admin-make-admin-audit.ts` | 5 | 4 | low | S |
| leased-job-scheduler | jobs-queues-cron | `src/lib/scheduler-core.ts`<br>`src/lib/scheduler.ts`<br>`src/lib/jobs/runner.ts`<br>`src/lib/jobs/index.ts`<br>`src/instrumentation.ts`<br>`src/app/api/cron/`<br>... (+3) | 5 | 4 | low | M |
| claim-once-fanout-notifications | jobs-queues-cron | `src/lib/jobs/runner.ts`<br>`src/lib/notify.ts`<br>`src/lib/follower-notify.ts`<br>`prisma/schema.prisma (EventMessage, EventReminder)`<br>`scripts/test-follower-notify-once.ts` | 4 | 4 | medium | S |
| razorpay-gateway-client | payments-billing | `src/lib/razorpay.ts`<br>`src/lib/razorpay-client.ts`<br>`src/lib/payments-status.ts`<br>`src/app/api/checkout/verify/route.ts`<br>`src/app/api/checkout/callback/route.ts`<br>`src/app/api/webhooks/razorpay/route.ts`<br>... (+2) | 4 | 4 | low | M |
| idempotent-payment-fulfilment | payments-billing | `src/lib/fulfil.ts`<br>`src/lib/checkout-orders.ts`<br>`src/lib/promo.ts`<br>`src/lib/jobs/reconcile-payments.ts`<br>`src/lib/jobs/expire-orders.ts`<br>`src/app/api/checkout/`<br>... (+5) | 4 | 4 | high | L |
| promo-pricing-loyalty-engine | payments-billing | `src/lib/pricing.ts`<br>`src/lib/promo-math.ts`<br>`src/lib/loyalty.ts`<br>`src/lib/cover-pricing.ts`<br>`src/lib/resale-cap.ts`<br>`scripts/test-pricing.ts`<br>... (+2) | 3 | 4 | medium | M |
| payout-balance-and-finance-ledger | payments-billing | `src/lib/finance.ts`<br>`src/lib/finance-ledger.ts`<br>`src/lib/finance-reconcile.ts`<br>`src/lib/finance-export.ts`<br>`src/lib/finance-tally.ts`<br>`src/lib/finance-statement-html.ts`<br>... (+13) | 3 | 4 | high | L |
| in-app-notifications-and-web-push | messaging-notifications | `src/lib/notify.ts`<br>`src/lib/push.ts`<br>`src/lib/push-client.ts`<br>`src/components/NotificationBell.tsx`<br>`src/components/PushSubscribeButton.tsx`<br>`src/app/api/notifications/`<br>... (+4) | 5 | 4 | medium | M |
| email-sms-whatsapp-senders | messaging-notifications | `src/lib/email.ts`<br>`src/lib/sms.ts`<br>`src/lib/whatsapp.ts`<br>`src/lib/booking-whatsapp.ts`<br>`src/lib/invite-mail.ts`<br>`src/app/api/unsubscribe/`<br>... (+3) | 5 | 3 | low | M |
| cloudinary-image-upload | storage-media | `src/app/api/upload/route.ts`<br>`src/lib/image-sniff.ts`<br>`src/lib/image-hosts.ts`<br>`src/components/SmartImage.tsx`<br>`scripts/test-upload-body-cap.ts`<br>`scripts/test-claim-upload-resend.ts` | 4 | 4 | low | S |
| claude-api-wrapper-and-guardrails | ai-llm | `src/lib/ai.ts`<br>`src/lib/ai-input-limits.ts`<br>`src/app/api/events/[eventId]/ask/route.ts`<br>`src/app/api/plan-night/route.ts`<br>`scripts/test-ai-endpoint-limits.ts`<br>`scripts/test-ai-public-ceilings.ts` | 5 | 3 | low | S |
| ai-event-extraction-autofill | ai-llm | `src/lib/event-extraction.ts`<br>`src/app/api/events/ai-fill/route.ts`<br>`src/lib/quick-list.ts`<br>`src/lib/quick-create.ts`<br>`scripts/test-quick-list.ts`<br>`scripts/test-quick-create.ts` | 3 | 3 | medium | M |
| polite-scraper-framework | scraping-ingestion | `src/lib/scrape/fetch.ts`<br>`src/lib/scrape/adapters/`<br>`src/lib/scrape/jsonld.ts`<br>`src/lib/scrape/normalise.ts`<br>`src/lib/scrape/text.ts`<br>`src/lib/scrape/past.ts`<br>... (+5) | 4 | 4 | medium | L |
| discovery-review-queue-and-ingest | scraping-ingestion | `src/lib/scrape/ingest.ts`<br>`src/lib/scrape/approve.ts`<br>`src/lib/scrape/run.ts`<br>`src/lib/scrape/housekeeping.ts`<br>`src/lib/scrape/claims.ts`<br>`src/lib/scrape/contacts.ts`<br>... (+9) | 3 | 4 | high | L |
| reserved-seating-engine | domain-vertical | `src/lib/seating/`<br>`src/components/seating/`<br>`src/lib/seat-guards.ts`<br>`src/lib/seating-status.ts`<br>`src/lib/reseat.ts`<br>`src/lib/venue-floorplans.ts`<br>... (+7) | 3 | 4 | high | L |
| postgres-concurrency-guards | database-data | `src/lib/seating/locks.ts`<br>`src/lib/seating/tx.ts`<br>`src/lib/seating/invariants.ts`<br>`src/lib/jobs/runner.ts`<br>`src/lib/promo.ts`<br>`prisma/migrations/20260926000014_reserved_seating`<br>... (+4) | 4 | 4 | medium | M |
| prisma-data-layer-conventions | database-data | `prisma/schema.prisma`<br>`prisma/migrations/`<br>`prisma/seed.ts`<br>`src/lib/db.ts`<br>`railway.toml` | 5 | 4 | low | S |
| trigram-search-and-public-scope | search-filtering | `src/app/api/search/route.ts`<br>`src/app/api/search/suggestions/route.ts`<br>`src/app/api/search/trending/route.ts`<br>`prisma/migrations/20260702000002_search_trigram`<br>`src/components/SearchBar.tsx`<br>`scripts/test-public-selects.ts`<br>... (+1) | 3 | 3 | medium | S |
| admin-console-shell | admin-console | `src/app/admin/page.tsx`<br>`src/app/admin/AdminNav.tsx`<br>`src/app/admin/attention.ts`<br>`src/app/admin/ui.tsx`<br>`src/app/admin/sections/`<br>`src/app/admin/ComplianceChecklist.tsx`<br>... (+5) | 4 | 4 | medium | M |
| account-deletion-and-data-export | observability-security | `src/lib/account-deletion.ts`<br>`src/app/api/me/export/route.ts`<br>`src/app/api/me/route.ts`<br>`src/app/api/account/`<br>`scripts/test-account-deletion.ts` | 4 | 4 | high | M |
| consent-and-attribution | analytics-reporting | `src/lib/consent.ts`<br>`src/lib/attribution.ts`<br>`src/middleware.ts`<br>`src/components/CookieNotice.tsx`<br>`src/app/cookies/`<br>`scripts/test-consent.ts`<br>... (+1) | 4 | 4 | low | S |
| legal-pages-registry | content-seo-marketing | `src/lib/legal.ts`<br>`src/lib/legal-docs.ts`<br>`src/lib/security-contact.ts`<br>`src/components/legal/`<br>`src/app/.well-known/security.txt/route.ts`<br>`scripts/test-legal-pages.ts` | 4 | 3 | medium | M |
| seo-structured-data-and-real-404s | content-seo-marketing | `src/lib/structured-data.tsx`<br>`src/lib/route-gates.ts`<br>`src/lib/event-access.ts`<br>`src/app/sitemap.ts`<br>`src/app/robots.ts`<br>`src/app/llms.txt/route.ts`<br>... (+10) | 5 | 4 | medium | M |
| qr-ticket-pass-and-wallets | documents-pdf-export | `src/lib/ticket-pass.ts`<br>`src/lib/ticket-qr.ts`<br>`src/lib/wallets.ts`<br>`src/lib/wallet-assets.ts`<br>`src/app/api/tickets/[ticketId]/wallet/apple/route.ts`<br>`src/app/api/tickets/[ticketId]/wallet/google/route.ts`<br>... (+1) | 3 | 3 | medium | M |
| og-image-and-certificate-render | documents-pdf-export | `src/lib/certificate-image.tsx`<br>`src/lib/certificates.ts`<br>`src/lib/badges.ts`<br>`src/lib/og-price.tsx`<br>`src/app/api/og/route.tsx`<br>`src/app/api/badges/[ticketId]/route.tsx`<br>... (+6) | 3 | 3 | medium | M |
| door-checkin-offline-queue | realtime-sync | `src/lib/door-queue.ts`<br>`src/lib/door-result.ts`<br>`src/lib/door-roster.ts`<br>`src/lib/door-server.ts`<br>`src/lib/door.ts`<br>`src/lib/device-data.ts`<br>... (+5) | 3 | 4 | medium | M |
| pwa-service-worker-shell | app-shell-desktop-mobile | `public/sw.js`<br>`public/offline.html`<br>`src/components/ServiceWorkerRegistration.tsx`<br>`src/components/PWAInstallPrompt.tsx`<br>`src/components/OfflineBar.tsx`<br>`src/components/BottomNav.tsx`<br>... (+3) | 4 | 4 | low | S |
| ist-timezone-date-utils | other | `src/lib/dates.ts`<br>`src/instrumentation.ts`<br>`scripts/test-ist-input.ts`<br>`scripts/test-date-correctness.ts`<br>`scripts/run-tests.mjs` | 3 | 4 | low | S |
| guarded-demo-mode-and-seed | devops-deploy | `src/instrumentation.ts`<br>`src/lib/auto-seed.ts`<br>`src/lib/seed-demo.ts`<br>`src/lib/seed-festival.ts`<br>`src/app/api/seed/route.ts`<br>`prisma/seed.ts`<br>... (+3) | 4 | 4 | medium | S |
| railway-deploy-and-ci | devops-deploy | `railway.toml`<br>`.github/workflows/ci.yml`<br>`.nvmrc`<br>`package.json`<br>`.env.example`<br>`.mcp.json`<br>... (+2) | 5 | 4 | low | S |
| tsx-route-test-harness | testing-qa | `scripts/run-tests.mjs`<br>`scripts/lib/route-harness.ts`<br>`scripts/lib/gateway-stub.ts`<br>`scripts/lib/hardening-harness.ts`<br>`scripts/lib/hardening-fixtures.ts`<br>`scripts/lib/query-counter.ts`<br>... (+3) | 5 | 4 | low | M |
| invariant-guard-suites | testing-qa | `scripts/test-copy-claims.ts`<br>`scripts/test-client-bundle-safety.ts`<br>`scripts/test-legal-pages.ts`<br>`scripts/test-route-gates.ts`<br>`scripts/test-upload-body-cap.ts`<br>`scripts/test-theme.ts`<br>... (+3) | 4 | 4 | medium | M |
| dev-process-rules-and-docs | dev-process-agents | `CLAUDE.md`<br>`TODO.md`<br>`CHANGELOG.md`<br>`docs/designs/README.md`<br>`docs/designs/money-map.md`<br>`docs/payments-go-live.md`<br>... (+1) | 5 | 4 | low | S |
| theme-preference-mechanism | design-tokens-theme | `src/lib/theme.ts`<br>`src/components/ThemeSwitcher.tsx`<br>`scripts/gen-theme-css.ts`<br>`scripts/lib/theme-css.ts`<br>`scripts/theme-allowlist.ts`<br>`scripts/test-theme.ts` | 4 | 4 | low | S |
| waitlist-radar-nudge-engagement | domain-vertical | `src/lib/waitlist.ts`<br>`src/lib/radar.ts`<br>`src/lib/interests.ts`<br>`src/lib/outings.ts`<br>`src/lib/city-waitlist.ts`<br>`src/lib/demand.ts`<br>... (+7) | 2 | 3 | high | L |
| claimable-venue-artist-pages | domain-vertical | `src/lib/venues.ts`<br>`src/lib/artists.ts`<br>`src/lib/page-claims.ts`<br>`src/lib/page-enquiries.ts`<br>`src/lib/page-follow.ts`<br>`src/lib/page-profile.ts`<br>... (+10) | 3 | 3 | high | L |

## Module notes

### phone-otp-session-auth (Phone OTP sign-in with server session cookie)

Firebase phone-OTP sign-in exchanged for a 7-day httpOnly server session cookie, with a gated demo mode, suspension checks on every request and a pure edge-safe path gate for the middleware.

- **Paths:** `src/lib/auth.ts`, `src/lib/firebase-admin.ts`, `src/lib/firebase.ts`, `src/app/api/auth/sync/route.ts`, `src/app/api/auth/dummy-login/route.ts`, `src/app/api/auth/make-admin/route.ts`, `src/app/(auth)/`, `src/middleware.ts`, `src/lib/gated-paths.ts`, `src/lib/safe-redirect.ts`
- **Interface:** auth.ts: SESSION_COOKIE='__session', SESSION_MAX_AGE_SECONDS (7 days), normalizePhone, signInPhoneFromClaims (phone only from the VERIFIED token claim, exactly +91 and 10 digits), isPlaceholderUid, sessionCookieOptions, getSession, getSessionUser, requireUser, requireAdmin (401 not signed in, 403 suspended, both return a Guard that carries a ready NextResponse), suspendedResponse. firebase-admin.ts: isFirebaseConfigured, isDummyAuthAllowed, verifyFirebaseToken, mintSessionValue(idToken, expiresInMs). Routes: POST /api/auth/sync (ID token to session cookie, claims placeholder users by phone, records Terms consent), POST /api/auth/dummy-login, /api/auth/make-admin. gated-paths.ts: GATED_SECTIONS, GATED_ORGANIZER_TOOLS, isUnder, isGatedPath.
- **External deps and env var names:** firebase 11.10.0, firebase-admin 13.10.0, `NEXT_PUBLIC_FIREBASE_API_KEY`, `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN`, `NEXT_PUBLIC_FIREBASE_PROJECT_ID`, `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET`, `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID`, `NEXT_PUBLIC_FIREBASE_APP_ID`, `FIREBASE_SERVICE_ACCOUNT_KEY`, `FIREBASE_ADMIN_PROJECT_ID`, `FIREBASE_ADMIN_CLIENT_EMAIL`, `FIREBASE_ADMIN_PRIVATE_KEY`, `DUMMY_AUTH`, `ADMIN_PHONES`, `ADMIN_BOOTSTRAP_SECRET`
- **Parameterise:** The +91 / 10-digit rule in signInPhoneFromClaims and normalizePhone (make the country rule a config). The User columns (isAdmin, suspended, firebaseUid, mutedNotificationTypes, emailUnsubscribed). The session cookie value has three formats (dummy:<phone>, sc:<firebase session cookie>, raw ID token); a generic version should drop the raw-ID-token format. GATED_SECTIONS and GATED_ORGANIZER_TOOLS lists. Swap Firebase for another IdP behind verifyFirebaseToken/mintSessionValue.
- **Gotchas:** Demo sign-in is enabled when DUMMY_AUTH=true OR Firebase Admin is not configured OR NODE_ENV is not production, so a production deploy without Firebase credentials silently lets anyone sign in as any phone (boot warning in src/instrumentation.ts demoModeWarnings, admin checklist). Never take the phone from the request body (account takeover incident) and never fold the last 10 digits (+44 folded onto +91). Session cookies are not re-validated against the IdP, so suspension must be read from the DB on each request (isAdminUser checks suspended). The ID token lives 1 hour, hence the exchange for a 7-day session cookie. Gate pages in middleware AND check access inside the page (belt and braces).
- **Tests that exist:** test-auth-sync, test-middleware-gates, test-admin-power, test-admin-user-revoke, test-admin-make-admin-audit, test-prod-config
- **Evidence:** Suites test-auth-sync, test-middleware-gates, test-admin-power, test-admin-user-revoke, test-admin-make-admin-audit, test-prod-config. CHANGELOG Security entries record the incidents behind each rule. Never run against real Firebase in this repo (TODO says live auth not exercised).

### platform-admin-roles (Platform admin and super-admin power rules)

Two-tier platform admin model: any admin moderates ordinary accounts, only super-admins (phones in ADMIN_PHONES) can grant/revoke admin or act on another admin; a pure function decides refusals.

- **Paths:** `src/lib/auth.ts`, `src/lib/admin-power.ts`, `src/app/api/auth/make-admin/route.ts`, `scripts/make-admin.ts`, `src/app/api/admin/`
- **Interface:** admin-power.ts: type UserAdminAction ('suspend'|'unsuspend'|'grant-admin'|'revoke-admin'), powerRefusal(action, actor, target) returns a 403 message or null. auth.ts: hasSuperAdmins, isSuperAdmin, isAdminUser (never true when suspended), requireAdmin. Route /api/auth/make-admin guarded in production by ADMIN_BOOTSTRAP_SECRET. scripts/make-admin.ts is the CLI bootstrap.
- **External deps and env var names:** `ADMIN_PHONES`, `ADMIN_BOOTSTRAP_SECRET`
- **Parameterise:** Identify super-admins by user id or email instead of phone. Action list. Messages mention ADMIN_PHONES by name.
- **Gotchas:** A super-admin cannot be suspended by anyone (take the phone out of ADMIN_PHONES first). Nobody may suspend or revoke their own account. If ADMIN_PHONES is empty nobody can grant admin from the console (hasSuperAdmins exists to show that in the checklist). Admin writes must also run the suspension guard because a suspended admin kept power once.
- **Tests that exist:** test-admin-power, test-admin-user-revoke, test-admin-make-admin-audit, test-admin-organizer-suspension
- **Evidence:** Suites test-admin-power, test-admin-user-revoke, test-admin-make-admin-audit, test-admin-organizer-suspension.

### organizer-team-rbac (Tenant (organizer) membership with Owner/Manager/Staff roles and invites)

Multi-tenant access layer: a user belongs to one organizer through an OrganizerMember row (Owner/Manager/Staff, Pending/Active/Declined), invites grant nothing until accepted, and every tenant route resolves access through one guard with 'any'/'manage'/'owner' levels and a suspension guard for money and door actions.

- **Paths:** `src/lib/organizer-auth.ts`, `src/lib/invites.ts`, `src/lib/invite-mail.ts`, `src/lib/organizer-slugs.ts`, `src/app/api/account/invites/`, `src/app/api/organizer/`, `src/app/organizer/team/`
- **Interface:** organizer-auth.ts: OrganizerRoleName, OrganizerAccess, resolveOrganizerAccess (one Active membership per user, explicit orderBy createdAt then id), canManageEvent, isOwner, suspensionGuard(access, event), OrganizerRequirement = 'any'|'manage'|'owner', requireOrganizer(requirement), requireOrganizerEvent(eventId, req). Tenancy key is Event.organizerId. Invites: OrganizerInvite and OrganizerMember models, /api/account/invites, organizer-slugs.ts isReservedOrganizerSlug.
- **External deps and env var names:** `INVITE_FROM_EMAIL`, `INVITE_DAILY_LIMIT`, Resend (email)
- **Parameterise:** Rename Organizer to Tenant/Workspace. Role names and the can-manage matrix. The one-active-membership-per-user rule (a generic app may want many). The reserved-slug list.
- **Gotchas:** An invite must stay Pending until the invitee accepts; before the fix an invite granted access. Always order the membership lookup explicitly. Slugs that start with a tool name (events-co, payouts-pros) must not be gated or reserved by prefix, only by path segment (see GATED_ORGANIZER_TOOLS and isUnder).
- **Tests that exist:** test-organizer-role-gaps, test-organizer-dashboard-roles, test-organizer-invites, test-organizer-bodies, test-organizer-money, test-organizer-slugs
- **Evidence:** Suites test-organizer-role-gaps, test-organizer-dashboard-roles, test-organizer-invites, test-organizer-bodies, test-organizer-money, test-organizer-slugs, test-admin-organizer-suspension. Fixes recorded in CHANGELOG (invite granted access before acceptance; unordered findFirst picked a random membership).

### rate-limit-and-client-ip (In-memory rate limiter with trusted-proxy client IP)

Sliding-window limiter with chained buckets, bounded text/id/JSON helpers and a client-IP resolver that only trusts vendor or configured proxy headers, counted from the right.

- **Paths:** `src/lib/rate-limit.ts`, `scripts/test-rate-limit-hops.ts`, `scripts/test-abuse-guards.ts`
- **Interface:** rateLimit(key, limit, windowMs), LimitCheck tuple, rateLimitChain(checks) (narrowest bucket first so one IP cannot exhaust a global ceiling for everyone), firstWithin(key, windowMs), rateLimited(retryAfter?, message?) returns a 429 Response, rateLimitKeyCount, plausibleId (MAX_ID_LENGTH 100, rejects NUL), boundedText(raw, max) (MAX_SEARCH_LENGTH 100, never cuts a surrogate pair), readJsonBounded(req, maxBytes) returning a BoundedJson result, getIp(req).
- **External deps and env var names:** `TRUSTED_PROXY_HEADER`, `TRUSTED_PROXY_HOPS`
- **Parameterise:** Replace the Map store with Redis/Upstash for multi-instance (the file says so). getIp trusts x-envoy-external-address first (Railway); make the platform header a config.
- **Gotchas:** Per-process memory only: with more than one replica the effective limit multiplies (jobs are lease-safe, this is not). X-Forwarded-For is counted from the right with default 0 trusted hops, so behind an unknown proxy every client may share one bucket; set TRUSTED_PROXY_HOPS or TRUSTED_PROXY_HEADER deliberately. A global ceiling charged BEFORE the per-IP check lets one IP lock out everyone.
- **Tests that exist:** test-rate-limit-hops, test-abuse-guards, test-public-endpoint-limits, test-ai-endpoint-limits, test-ai-public-ceilings, test-public-api-bounds
- **Evidence:** Suites test-rate-limit-hops, test-abuse-guards, test-public-endpoint-limits, test-ai-endpoint-limits, test-ai-public-ceilings, test-public-api-bounds. An attacker once passed 14 of 14 requests by rotating the leftmost X-Forwarded-For (CHANGELOG).

### request-input-hardening (Request body, text, URL and output-escaping helpers)

Small dependency-free guards each born from a production-class bug: capped JSON bodies, safe numbers, URL field validators, HTML/CSV escaping, open-redirect guard and magic-byte image sniffing.

- **Paths:** `src/lib/request-body.ts`, `src/lib/url-fields.ts`, `src/lib/html.ts`, `src/lib/csv.ts`, `src/lib/safe-redirect.ts`, `src/lib/image-sniff.ts`, `src/lib/slug.ts`, `src/lib/shaped-text.ts`, `scripts/test-input-hardening.ts`, `scripts/test-url-fields.ts`, `scripts/test-html-escape.ts`
- **Interface:** request-body.ts: readJsonObject(req, maxBytes=256KB) (null for non-objects, including JSON null), readBodyCapped, CappedBody, emailAddress (MAX_EMAIL_LENGTH 254), finiteNumber, wholeNumber, optionalDate, MAX_INT32. url-fields.ts: checkImageUrl, checkWebUrl, checkImageUrlList, storedGalleryUrls, imageUrlOrNull, webUrlOrNull (MAX_URL_LENGTH 2048). html.ts: escapeHtml, singleLine, newCspNonce, printablePageHeaders(nonce). csv.ts: csvCell, csvRow (formula-injection safe). safe-redirect.ts: safeRedirect(value, fallback='/'). image-sniff.ts: sniffImageType(bytes) for PNG/JPEG/WebP/GIF. slug.ts: slugify(str, max=80).
- **External deps and env var names:** none
- **Parameterise:** Nothing domain-specific except messages. shaped-text.ts is the least generic file (not read).
- **Gotchas:** Number(NaN) survives Math.min/Math.max and once produced a NaN-total order, so use finiteNumber/wholeNumber. A NUL byte in text becomes a Postgres 500. Cutting text can leave half a surrogate pair that breaks the driver. JSON 'null' as a body used to 500. A CSV cell starting with = + - @ is formula injection.
- **Tests that exist:** test-input-hardening, test-url-fields, test-html-escape, test-upload-body-cap, test-fetch-limits, test-organizer-bodies
- **Evidence:** Suites test-input-hardening, test-url-fields, test-html-escape, test-upload-body-cap, test-fetch-limits, test-organizer-bodies. Each helper cites its incident in comments.

### ssrf-safe-outbound-fetch (DNS-pinned SSRF-safe HTTPS fetch and private-IP screen)

Resolve once, reject any private answer, dial the pinned address and re-check every redirect hop, for user-supplied URLs (AI extraction, push endpoints, scrapers).

- **Paths:** `src/lib/ssrf-agent.ts`, `src/lib/event-extraction.ts`, `src/lib/push.ts`, `scripts/test-ssrf-guard.ts`, `scripts/test-ssrf-pinning.ts`, `scripts/test-push-ssrf.ts`
- **Interface:** ssrf-agent.ts: createCheckedHttpsAgent (lookup-time DNS pinning). event-extraction.ts (the helpers live in a domain file and should be moved out): isPrivateIp (handles ::ffff: and NAT64 hex forms), isSafeUrl, requestPinned, safeFetch (redirects checked hop by hop). push.ts uses the agent for web-push endpoints.
- **External deps and env var names:** none
- **Parameterise:** Extract isPrivateIp/isSafeUrl/requestPinned/safeFetch out of event-extraction.ts into a standalone module. Size and time caps.
- **Gotchas:** A hostname string check is not enough: redirects and DNS rebinding bypass it. Check the resolved address, pin the dial, and re-check each redirect. IPv6-mapped and NAT64 forms of private addresses must be covered.
- **Tests that exist:** test-ssrf-guard, test-ssrf-pinning, test-push-ssrf, test-fetch-limits
- **Evidence:** Suites test-ssrf-guard, test-ssrf-pinning, test-push-ssrf, test-fetch-limits.

### signed-tokens-and-cron-auth (HMAC signed values and cron-endpoint authorisation)

Purpose-bound HMAC signing for one-click links and a shared-secret check for externally triggered cron routes.

- **Paths:** `src/lib/tokens.ts`, `src/lib/cron-auth.ts`, `src/app/api/cron/`
- **Interface:** tokens.ts: signValue(value, purpose), verifySignedValue(value, purpose, signature), safeEqual (timing-safe). cron-auth.ts: isCronAuthorized(request) against CRON_SECRET. Cron routes: /api/cron/discover-events, discovery, expire-orders, post-event, reminders.
- **External deps and env var names:** `JWT_SECRET`, `CRON_SECRET`
- **Parameterise:** Rename JWT_SECRET (it is an HMAC key, no JWT library is used for it).
- **Gotchas:** In production, if JWT_SECRET is unset the key is derived from DATABASE_URL with a warning (a public constant fallback was a real incident, a dev-only constant still exists in tokens.ts for non-production). Always set JWT_SECRET explicitly. jsonwebtoken 9.0.3 is listed in package.json but no import was found in src.
- **Tests that exist:** test-calendar-feed-privacy, test-calendar-feeds, test-event-jobs
- **Evidence:** Used by email unsubscribe links and calendar feeds; suites test-calendar-feed-privacy, test-calendar-feeds, test-event-jobs.

### next-security-headers-and-middleware (Next.js security headers, embed exemption and body-size config)

Production header set (nosniff, Referrer-Policy, Permissions-Policy, HSTS, X-Frame-Options with an /embed/* exemption) plus the middleware body-size knob and image remotePatterns derived from one host list.

- **Paths:** `next.config.ts`, `src/middleware.ts`, `src/lib/image-hosts.ts`, `scripts/test-embed-headers.ts`, `scripts/test-download-csp.ts`, `scripts/test-upload-body-cap.ts`
- **Interface:** next.config.ts headers(): X-Content-Type-Options nosniff, Referrer-Policy, Permissions-Policy (camera=(self) plus the Razorpay payment allowlist), HSTS, X-Frame-Options SAMEORIGIN except /embed/* (frame-ancestors *, negative-lookahead header source), experimental.middlewareClientMaxBodySize 11 MB, images.remotePatterns from image-hosts.ts. middleware.ts: isGatedPath login redirect and consent-gated eb_attr attribution cookie.
- **External deps and env var names:** none
- **Parameterise:** Permissions-Policy payment origins, the /embed path, upload cap, image host list.
- **Gotchas:** Next middleware buffers a clone of the request body (10 MB) and silently truncates, so middlewareClientMaxBodySize must exceed the biggest upload; test-upload-body-cap keeps the numbers in step. camera=() in Permissions-Policy blocks a QR scanner. A global X-Frame-Options makes an embed widget unframeable.
- **Tests that exist:** test-embed-headers, test-download-csp, test-upload-body-cap, test-middleware-gates
- **Evidence:** Suites test-embed-headers, test-download-csp, test-upload-body-cap, test-middleware-gates.

### audit-log (Append-only audit log with idempotent system entries)

One logging function for admin and system actions that never throws, plus a label sanitiser and idempotency checks for system events.

- **Paths:** `src/lib/audit.ts`, `src/app/api/webhooks/razorpay/route.ts (local auditSystem/alreadyAudited)`, `prisma/schema.prisma (AuditLog model)`, `scripts/test-admin-make-admin-audit.ts`
- **Interface:** audit.ts: logAdminAction(input) (never throws, so an audit failure cannot undo the action), auditLabel(value, max=120). The Razorpay webhook route defines its OWN local helpers auditSystem(action, entityType, entityId, metadata) and alreadyAudited(action, entityType, entityId) (src/app/api/webhooks/razorpay/route.ts lines 29-35) to write each system audit entry once; they should be lifted into audit.ts.
- **External deps and env var names:** none
- **Parameterise:** Actor model (User id), action vocabulary.
- **Gotchas:** An audit write must not be able to fail the business action. Truncate untrusted labels before storing.
- **Tests that exist:** test-admin-make-admin-audit
- **Evidence:** Used by webhook mismatch audits (payment.amount_mismatch), discovery ingest, admin routes; suite test-admin-make-admin-audit.

### leased-job-scheduler (In-process scheduler with Postgres lease so a job runs once per period across replicas)

No Redis or queue server: a 60-second in-process tick starts each registered job through a conditional-update lease on a JobRun row, with a per-job time budget, an in-flight map so a slow job is never started twice, and HTTP cron routes as an alternative trigger.

- **Paths:** `src/lib/scheduler-core.ts`, `src/lib/scheduler.ts`, `src/lib/jobs/runner.ts`, `src/lib/jobs/index.ts`, `src/instrumentation.ts`, `src/app/api/cron/`, `prisma/schema.prisma (JobRun model)`, `scripts/test-event-jobs.ts`, `scripts/test-fix3-jobs.ts`
- **Interface:** runner.ts: runLeasedJob(name, periodMs, fn) (ensureJobRow via createMany skipDuplicates, then updateMany where leaseUntil <= now sets leaseUntil = now + periodMs; count 0 means another holder; record() writes lastOk/lastResult/lastError), runJobNow, claimRecipients. scheduler-core.ts: makeTick(jobs, {runner, log, defaultBudgetMs=15s}) returns {tick, running, settled}. scheduler.ts: ticks every 60 s, first tick after 20 s, on by default in production, SCHEDULER_ENABLED overrides, started from instrumentation.ts. jobs/index.ts: registry array of 21 { name, periodMs, run } entries (withinSendHours from interests.ts gates the page-follows job).
- **External deps and env var names:** `SCHEDULER_ENABLED`, `CRON_SECRET`
- **Parameterise:** Job registry and periods. JobRun table name. Replace the 20 s boot delay and 15 s budget with config. Add per-job timeout kill if jobs must be cancellable (currently a slow job keeps running in the background).
- **Gotchas:** Jobs are offered sequentially in each tick, each with a time budget; over budget the tick moves on but the job continues tracked in inflight. The lease is the only cross-replica guard, so every job must itself be idempotent. 'Walking' jobs (venues, artists) keep a cursor in JobRun.lastResult. Jobs registered: event-reminders 10m, expire-orders 30m, reconcile-payments 5m, post-event 30m, addon-reminders 30m, badges 10m, certificates 15m, seat-holds 1m, seat-audit 24h, sales-open 5m, waitlist-offers 2m, nudges 15m, city-launch 30m, radar 10m, venues 10m, artists 10m, page-follows 10m, organizer-invites 30m, organizer-contacts 30m, interests 15m, discovery 10m.
- **Tests that exist:** test-event-jobs, test-fix3-jobs, test-sales-open, test-nudges, test-follower-notify-once, test-follower-notify-scale
- **Evidence:** Suites test-event-jobs, test-fix3-jobs, test-sales-open, test-nudges, test-follower-notify-once, test-follower-notify-scale. 21 registered jobs. A failed run retries within 2 minutes.

### claim-once-fanout-notifications (Told-once fan-out: claim row and notification in one transaction)

Pattern for 'tell each user exactly once' jobs: a unique (userId, eventId, kind) claim row written in the same db.$transaction as the notification rows, then push sent after commit.

- **Paths:** `src/lib/jobs/runner.ts`, `src/lib/notify.ts`, `src/lib/follower-notify.ts`, `prisma/schema.prisma (EventMessage, EventReminder)`, `scripts/test-follower-notify-once.ts`
- **Interface:** runner.ts claimRecipients; notify.ts mutedFor(userIds, type), createNotifications(tx, inputs, muted) returns what was written, pushNotifications(sent) fires push after commit. Model EventMessage unique (userId, eventId, kind).
- **External deps and env var names:** none
- **Parameterise:** Replace eventId with a generic subject id; kind vocabulary.
- **Gotchas:** Claim and notification MUST share one transaction; push is sent only after commit and is best effort. Respect the user's mute list before writing.
- **Tests that exist:** test-follower-notify-once, test-follower-notify-scale, test-nudges
- **Evidence:** Suites test-follower-notify-once, test-follower-notify-scale, test-nudges. Documented as a lesson: claim then notify in separate steps loses the message on a transient error.

### razorpay-gateway-client (Razorpay client, order creation, refunds and setup diagnostics)

Gateway wrapper (null when unconfigured), automatic-capture orders, idempotent refunds, HMAC verification of the browser callback and webhook, and a never-leaks-a-secret status report for the admin checklist.

- **Paths:** `src/lib/razorpay.ts`, `src/lib/razorpay-client.ts`, `src/lib/payments-status.ts`, `src/app/api/checkout/verify/route.ts`, `src/app/api/checkout/callback/route.ts`, `src/app/api/webhooks/razorpay/route.ts`, `docs/payments-go-live.md`, `scripts/lib/gateway-stub.ts`
- **Interface:** razorpay.ts: getRazorpay() (null without keys), mockPaymentsAllowed, mockSettlementAllowed (no gateway AND mock allowed), ORDER_PAYMENT_CAPTURE and GATEWAY_AUTO_CAPTURE_WINDOW_MINUTES (3 days), createGatewayOrder, gatewayErrorMessage, refundPayment(paymentId, amount, idempotencyKey) (stores the key as receipt and in notes, lists the payment's refunds first, throws for a pay_ id without a client, returns null for no id or a DOOR-/SEED- id). payments-status.ts: paymentsStatus(env) returns mode none|test|live|unknown plus issues with severity critical|required|recommended, maskKeyId, WEBHOOK_EVENTS, WEBHOOK_PATH. /api/checkout/verify: HMAC-SHA256 of order_id|payment_id with timing-safe compare. Webhook: fails closed 503 without RAZORPAY_WEBHOOK_SECRET, accepts RAZORPAY_WEBHOOK_SECRET_PREVIOUS for rotation, body capped at 1 MB.
- **External deps and env var names:** razorpay 2.9.6, `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`, `RAZORPAY_WEBHOOK_SECRET_PREVIOUS`, `ALLOW_MOCK_PAYMENTS`
- **Parameterise:** Currency (INR paise), the SEED-/DOOR- payment id conventions, the Order/Refund models, the checklist copy. A second gateway (Stripe) would sit behind the same getClient/createOrder/refund/verify interface.
- **Gotchas:** payment.captured amount and currency must equal order.total or it is audited as payment.amount_mismatch and not fulfilled. A duplicate capture is refunded under key dup-<paymentId>. An unmatched capture is audited and alerts admins. payment.failed for attempt 1 can arrive after the capture of attempt 2 (in-modal retry), so never fail an order that has a capture. Dispute events are audit-only. Webhook handlers have no try/catch so an exception is a 500 and Razorpay redelivery behaviour is unverified. A mock-paid order must never count as platform money.
- **Tests that exist:** test-razorpay-setup, test-refund-gateway, test-refund-failed, test-webhook-capture, test-verify-capture, test-checkout-gateway, test-prod-config, test-fulfil-refund-trace
- **Evidence:** Suites test-razorpay-setup, test-refund-gateway, test-refund-failed, test-webhook-capture, test-verify-capture, test-checkout-gateway, test-prod-config. docs/payments-go-live.md is the runbook. NOT yet exercised against live Razorpay (TODO).

### idempotent-payment-fulfilment (Three-path idempotent order fulfilment (verify, webhook, reconcile))

Payment confirmation by three independent paths (browser verify, webhook, 5-minute reconcile job) that all call one idempotent fulfilPaidOrder built on conditional updateMany claims, with a refund path for every way a paid order cannot be honoured.

- **Paths:** `src/lib/fulfil.ts`, `src/lib/checkout-orders.ts`, `src/lib/promo.ts`, `src/lib/jobs/reconcile-payments.ts`, `src/lib/jobs/expire-orders.ts`, `src/app/api/checkout/`, `src/app/api/webhooks/razorpay/route.ts`, `docs/designs/money-map.md`, `scripts/test-fulfil.ts`, `scripts/test-fulfil-claim-race.ts`, `scripts/test-checkout-races.ts`
- **Interface:** fulfil.ts: fulfilPaidOrder(params) returning a FulfilResult (fulfilled, duplicate, oversold, event_cancelled, not_found, not_pending, plus promo_exhausted in the money-map design), OversoldReason, sendFulfilmentNotifications(orderId), notifyAdmins(title, body), REFUND_COPY table (sold_out, addon_sold_out, addon_sold_out_booking, addon_parent_voided, addon_limit, seats_unavailable, promo_exhausted). checkout-orders.ts: order-writing halves for the gateway and free/mock paths, PromoExhaustedError. promo.ts: reservePromoUse(tx, promoCodeId) and release.
- **External deps and env var names:** Prisma transactions, Razorpay
- **Parameterise:** Everything between the claim and the refund is ticketing specific (TicketType stock, add-ons, seats, waitlist). The reusable part is the state machine: Pending to Paid by conditional updateMany, Refund row per order (Refund.orderId unique), duplicate/oversold handling, reconcile job that polls the gateway for Pending orders, expiry that waits 25 hours and skips orders with a payment id.
- **Gotchas:** Webhook-only fulfilment stranded buyers. A Pending order must NOT be failed on abandon while the gateway order is still payable (capture can still arrive). The expire job once failed Pending orders after 1 hour inside Razorpay's ~24 h webhook retry window; it now waits 25 hours and skips orders that carry a payment id. A verified capture reclaims a Failed order. Promo use is reserved at order creation (a cap was bypassed 6 uses against maxUses 2) and released only where Pending to Failed actually happened. Lock order for inventory: TicketType rows by id, EventAddon rows by id, then PromoCode (and the seating order when seats are involved).
- **Tests that exist:** test-fulfil, test-fulfil-claim-race, test-fulfil-refund-trace, test-checkout-races, test-promo-cap, test-promo-reclaim, test-void-order, test-refund-approval, test-checkout-gateway
- **Evidence:** Suites test-fulfil, test-fulfil-claim-race, test-fulfil-refund-trace, test-checkout-races, test-promo-cap, test-promo-reclaim, test-void-order, test-refund-approval. docs/designs/money-map.md (708 lines) maps every money path. Never run against real money yet.

### promo-pricing-loyalty-engine (Fee, GST, promo, group and loyalty price calculation)

Pure integer-paise pricing functions: platform fee on top of the ticket price plus GST on the fee, promo rules, group discount at 5 tickets and loyalty tiers by paid order count.

- **Paths:** `src/lib/pricing.ts`, `src/lib/promo-math.ts`, `src/lib/loyalty.ts`, `src/lib/cover-pricing.ts`, `src/lib/resale-cap.ts`, `scripts/test-pricing.ts`, `scripts/test-promo-cap.ts`, `scripts/test-cover-bands.ts`
- **Interface:** pricing.ts: PLATFORM_FEE_RATE 0.025, GST_RATE 0.18, priceWithFees(discountedSubtotal). promo-math.ts: PromoRule, promoDiscountFor(promo, subtotal), promoMinimumShortfall. loyalty.ts: LOYALTY_TIERS (3/10/25 orders = 0/5/10 percent as read), loyaltyTier, loyaltyDiscountPct, loyaltyOrderWhere(userId). Group discount 10 percent at 5 or more tickets.
- **External deps and env var names:** none
- **Parameterise:** All rates and thresholds into config; fee rate must come from pricing.ts everywhere (typed fee numbers elsewhere drifted). INR/GST to a tax-plugin interface.
- **Gotchas:** CLAUDE.md says to STOP and ask before changing the platform fee calculation, pricing tiers or refund-policy defaults. Money is integer paise throughout. Fee and GST are added on top of the ticket price (buyer pays), not deducted.
- **Tests that exist:** test-pricing, test-promo-cap, test-promo-reclaim, test-cover-bands, test-cover-credit, test-resale-cap, test-upsells
- **Evidence:** Suites test-pricing, test-promo-cap, test-promo-reclaim, test-cover-bands, test-cover-credit, test-resale-cap, test-upsells (111 checks).

### payout-balance-and-finance-ledger (Organizer payout balance, ledger, reconciliation, Tally and statements)

Single source of truth for an organizer's withdrawable balance (only gateway-collected money counts, open refunds and committed payouts are held back) with a ledger, reconciliation, accountant pack, Tally export, statements and P&L on top; payouts are a manual Pending/Processing/Completed workflow.

- **Paths:** `src/lib/finance.ts`, `src/lib/finance-ledger.ts`, `src/lib/finance-reconcile.ts`, `src/lib/finance-export.ts`, `src/lib/finance-tally.ts`, `src/lib/finance-statement-html.ts`, `src/lib/finance-period.ts`, `src/lib/finance-expenses.ts`, `src/lib/finance-disputes.ts`, `src/lib/finance-report.ts`, `src/lib/finance-admin.ts`, `src/lib/finance-admin-export.ts`, `src/lib/finance-attention.ts`, `src/app/organizer/finance/`, `src/app/api/organizer/`, `src/app/admin/sections/Money.tsx`, `src/app/admin/sections/MoneyFinance.tsx`, `docs/designs/money-map.md`, `docs/designs/payout-rules.md`
- **Interface:** finance.ts computeAvailableBalance(organizerId, client=db) returning available (clamped at 0) and shortfall (use inside a transaction holding the organizer row lock so the balance cannot move between check and insert). Payout statuses Pending, Processing, Completed, Failed. Exports and statements per finance-*.ts. Ledger and reconcile views in src/app/organizer/finance and admin Money sections.
- **External deps and env var names:** Prisma, Razorpay (reference ids only, no RazorpayX)
- **Parameterise:** Model names, release rule (TODO T-01: release 24 h after event end with promoter commissions netted), tax treatment (informational only today), Tally export is India specific.
- **Gotchas:** Payout balance once paid organizers for door/cash/import orders the platform never received: Order.paymentMethod null means platform-collected, and an online order needs a real razorpayPaymentId to count. Pending payouts count as committed so two requests cannot claim the same money. Anything that advances a payout must refuse while shortfall > 0. Payouts are manual; there is no payout API.
- **Tests that exist:** test-finance, test-organizer-money, test-payout-evidence, test-admin-commissions, test-forecast-clash
- **Evidence:** Suite test-finance (241 checks), test-organizer-money, test-payout-evidence, test-admin-commissions, test-forecast-clash. docs/designs/payout-rules.md is a design only (not built).

### in-app-notifications-and-web-push (In-app notifications plus Web Push with mute lists)

Notification rows plus VAPID web push through an SSRF-checked agent, per-user mute lists, bulk helpers and admin alerts; dead subscriptions are pruned.

- **Paths:** `src/lib/notify.ts`, `src/lib/push.ts`, `src/lib/push-client.ts`, `src/components/NotificationBell.tsx`, `src/components/PushSubscribeButton.tsx`, `src/app/api/notifications/`, `src/app/api/push/`, `prisma/schema.prisma (Notification, PushSubscription)`, `scripts/test-service-worker-push.ts`, `scripts/test-push-ssrf.ts`
- **Interface:** notify.ts: notify(input), notifyMany(inputs), mutedFor, createNotifications, pushNotifications, notifyWaitlistTopN, notifyWaitlistTop, notifyCapacityMilestone. push.ts: pushEnabled, sendPush(userId, payload), PUSH_TIMEOUT_MS 10 s, 404/410 subscriptions deleted. User.mutedNotificationTypes.
- **External deps and env var names:** web-push 3.6.7, `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`
- **Parameterise:** Notification type vocabulary; event-specific helpers (waitlist top N, capacity milestone) are domain and should be left behind.
- **Gotchas:** Send push only after the DB transaction commits. Check mute list before writing. Web-push endpoints are attacker-supplied URLs, so they go through the SSRF agent.
- **Tests that exist:** test-service-worker-push, test-push-ssrf, test-follower-notify-once
- **Evidence:** Suites test-service-worker-push, test-push-ssrf, test-follower-notify-once.

### email-sms-whatsapp-senders (Email (Resend), SMS (Twilio) and WhatsApp (Meta Cloud) senders with stub fallbacks)

Transactional channels over plain fetch that fall back to a console stub when unconfigured, with one-click unsubscribe, suppression list, CRLF flattening, per-recipient SMS limits and send-hour windows.

- **Paths:** `src/lib/email.ts`, `src/lib/sms.ts`, `src/lib/whatsapp.ts`, `src/lib/booking-whatsapp.ts`, `src/lib/invite-mail.ts`, `src/app/api/unsubscribe/`, `prisma/schema.prisma (EmailSuppression)`, `scripts/test-whatsapp.ts`, `scripts/test-announce-limits.ts`
- **Interface:** email.ts: unsubscribeUrl(userId), sendBookingConfirmation, sendEventReminder, sendEventAnnouncement, sendPostEventSummary, sendThankYouEmail, sendOrganizerPayoutNotification. sms.ts: BOOKING_TEXTS_PER_HOUR 5, BOOKING_TEXTS_PER_DAY 15, bookingTextAllowed(phone), sendBookingConfirmationSms, sendTicketTransferSms, sendAnnouncementSms, sendOtpSms. whatsapp.ts: WhatsAppKind badge|booking|reminder|certificate, whatsappConfigured(kind), waNumber, sendBadgeTemplate, sendCertificateTemplate, sendBookingWhatsApp, sendReminderWhatsApp, waShareLink. html.ts singleLine flattens CRLF in headers; withinSendHours (in interests.ts) limits sends to 8am-9pm IST.
- **External deps and env var names:** `RESEND_API_KEY`, `FROM_EMAIL`, `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_FROM`, `WHATSAPP_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_BADGE_TEMPLATE`, `WHATSAPP_BOOKING_TEMPLATE`, `WHATSAPP_REMINDER_TEMPLATE`, `WHATSAPP_CERTIFICATE_TEMPLATE`, `WHATSAPP_TEMPLATE_LANG`, resend 4.8.0 (listed; sends use fetch)
- **Parameterise:** Split into a channel-agnostic send(kind, to, template, vars) interface; move ticket-specific templates out. Send-hour window timezone. Placeholder mailboxes (@eventbridge.in defaults) must come from config.
- **Gotchas:** Provider-less environments must not crash: stubs log instead. WhatsApp business templates must be pre-approved by Meta (per-kind template env names). Opt-out and unsubscribe links are required on bulk mail; check EmailSuppression before sending.
- **Tests that exist:** test-whatsapp, test-announce-limits, test-consent
- **Evidence:** Suites test-whatsapp, test-announce-limits, test-consent. Live providers never exercised.

### cloudinary-image-upload (Authenticated, capped, byte-sniffed image upload to Cloudinary)

Upload route requiring a signed-in user, rate limited per IP (20 per minute), body read through a capped reader to 10 MB, image type decided by magic bytes, then stored on Cloudinary; host allowlist feeds Next image remotePatterns.

- **Paths:** `src/app/api/upload/route.ts`, `src/lib/image-sniff.ts`, `src/lib/image-hosts.ts`, `src/components/SmartImage.tsx`, `scripts/test-upload-body-cap.ts`, `scripts/test-claim-upload-resend.ts`
- **Interface:** POST /api/upload (requireUser, rateLimit, readBodyCapped, sniffImageType). image-hosts.ts: OPTIMIZABLE_IMAGE_HOSTS, canOptimizeImage(src).
- **External deps and env var names:** cloudinary 2.10.0, `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`
- **Parameterise:** Provider (S3/R2 behind the same interface), size cap, allowed types.
- **Gotchas:** Trust bytes, not the client-supplied Content-Type. Keep next.config middlewareClientMaxBodySize above the cap or the body is silently truncated.
- **Tests that exist:** test-upload-body-cap, test-claim-upload-resend
- **Evidence:** Suites test-upload-body-cap, test-claim-upload-resend.

### claude-api-wrapper-and-guardrails (Anthropic client wrapper, input limits and multi-ceiling AI route pattern)

Safe-by-default Claude access: client is null without a key (every AI route needs a non-AI fallback), clipped inputs, JSON extraction helper, and a route pattern with per-IP, per-user, per-resource and global ceilings plus sniffed image input.

- **Paths:** `src/lib/ai.ts`, `src/lib/ai-input-limits.ts`, `src/app/api/events/[eventId]/ask/route.ts`, `src/app/api/plan-night/route.ts`, `scripts/test-ai-endpoint-limits.ts`, `scripts/test-ai-public-ceilings.ts`
- **Interface:** ai.ts: isAiConfigured, getAnthropic() (null when ANTHROPIC_API_KEY unset), AI_MODEL='claude-haiku-4-5-20251001', clipText(text, max) (surrogate-safe), aiText(message), aiJson<T>(raw). ai-input-limits.ts: MAX_TEXT_CHARS 20000, MAX_IMAGE_BASE64_CHARS 7,000,000, MAX_BODY_BYTES, sniffBase64Image. Route pattern: rateLimitChain with narrowest bucket first, 503 when unconfigured, curated non-AI fallback (plan-night), grounded Q&A over event data (ask), review summary cached by a fingerprint.
- **External deps and env var names:** @anthropic-ai/sdk 0.98.0, `ANTHROPIC_API_KEY`
- **Parameterise:** Model id (older AI routes pin claude-haiku-4-5-20251001, TODO S-4 tracks moving off it), prompts, ceilings.
- **Gotchas:** A module-scope new Anthropic() throws without a key and made the planner always 500; build lazily. Treat any fetched or user text as data, not instructions. Cap cost with several ceilings, not one.
- **Tests that exist:** test-ai-endpoint-limits, test-ai-public-ceilings, test-input-hardening
- **Evidence:** Suites test-ai-endpoint-limits, test-ai-public-ceilings (stubbed model). Live model never run (TODO S-3).

### ai-event-extraction-autofill (Event extraction from URL, text or image with Claude (autofill))

Turns a pasted URL, text or flyer image into structured event fields with an extraction system prompt, SSRF-safe page fetch and strict input limits.

- **Paths:** `src/lib/event-extraction.ts`, `src/app/api/events/ai-fill/route.ts`, `src/lib/quick-list.ts`, `src/lib/quick-create.ts`, `scripts/test-quick-list.ts`, `scripts/test-quick-create.ts`
- **Interface:** event-extraction.ts: EXTRACTION_MODEL, system prompt, isPrivateIp, isSafeUrl, requestPinned, safeFetch, extraction entry points. Route /api/events/ai-fill (auth, rate limits, size caps).
- **External deps and env var names:** `ANTHROPIC_API_KEY`
- **Parameterise:** Output schema and prompt (the pattern 'URL or image or text in, validated JSON out, human reviews' is the reusable part). Move the SSRF helpers out.
- **Gotchas:** User-supplied URL fetches are SSRF vectors. The model output is a draft, never auto-published.
- **Tests that exist:** test-quick-list, test-quick-create, test-fetch-limits, test-ai-endpoint-limits
- **Evidence:** Suites test-quick-list, test-quick-create, test-fetch-limits, test-ai-endpoint-limits.

### polite-scraper-framework (Robots-respecting, identified web scraper with adapters and JSON-LD first)

Fetch layer with an honest bot identity, robots.txt parser/cache, per-host pacing and bot-wall detection that never disguises or works around a block, plus listing, sitemap, JSON-feed and social (official API) adapters and a Schema.org JSON-LD extractor that needs no AI.

- **Paths:** `src/lib/scrape/fetch.ts`, `src/lib/scrape/adapters/`, `src/lib/scrape/jsonld.ts`, `src/lib/scrape/normalise.ts`, `src/lib/scrape/text.ts`, `src/lib/scrape/past.ts`, `src/lib/scrape/platforms.ts`, `src/lib/scrape/types.ts`, `src/lib/scrape/sources.ts`, `scripts/test-scrape-parse.ts`, `scripts/test-discovery-feed.ts`
- **Interface:** fetch.ts: EventsNearbyBot/2.0 user agent, robots cache (1 h TTL), 600 ms per-host pacing, bot-wall regex, SourceBlockedError. adapters/{listing,sitemap,feed,social}.ts. jsonld.ts main extraction path. sources.ts: 20 built-in sources. text.ts: dayBucket, isSameEvent, qualityOf. past.ts: STALE_START_DAYS (7), hasEnded.
- **External deps and env var names:** `REDDIT_CLIENT_ID`, `REDDIT_CLIENT_SECRET`, `META_GRAPH_TOKEN`, `INSTAGRAM_BUSINESS_ID`, `META_GRAPH_VERSION`, `DISCOVERY_DETAIL_BUDGET`
- **Parameterise:** ScrapedEvent type (generalise to a record schema), source list, bot name. The ethics rules (identify, obey robots, no disguise, no bypass) should stay as hard defaults.
- **Gotchas:** Deliberately NOT scraped: BookMyShow, Eventbrite, Instagram, Facebook, Reddit pages (APIs only), Skillboxes, SortMyScene. Do not store events that are already over (a start more than 7 days ago counts as over). Use JSON-LD before any AI call.
- **Tests that exist:** test-scrape-parse, test-discovery, test-discovery-feed, test-discovery-past, test-discovery-pipeline, test-stale-start, test-fetch-limits
- **Evidence:** Suites test-scrape-parse, test-discovery, test-discovery-feed, test-discovery-past, test-discovery-pipeline, test-stale-start, test-fetch-limits.

### discovery-review-queue-and-ingest (Ingest, dedupe, human review queue, push API and housekeeping for scraped records)

Review-queue pipeline: city gate, fingerprint dedupe that merges alternate links and never overwrites admin edits, auto-rejected markers, completeness score, admin approve/publish, claim flow for the listed organizer, a push ingest API with a shared key, backoff, stale-run recovery and a past-event purge; AI only labels and never writes facts.

- **Paths:** `src/lib/scrape/ingest.ts`, `src/lib/scrape/approve.ts`, `src/lib/scrape/run.ts`, `src/lib/scrape/housekeeping.ts`, `src/lib/scrape/claims.ts`, `src/lib/scrape/contacts.ts`, `src/lib/scrape/contact-job.ts`, `src/lib/scrape/queue.ts`, `src/lib/scrape/enrich.ts`, `src/lib/scrape/ai.ts`, `src/lib/import-publish.ts`, `src/app/api/ingest/events/route.ts`, `src/app/admin/discovery/`, `src/app/admin/ImportQueue.tsx`, `prisma/schema.prisma (ScrapeSource, ScrapeRun, ImportedEvent, ListingClaim)`
- **Interface:** ingest.ts: resolveCity, AUTO='auto:', NOT_AUTO_REJECTED, notOverWhere, IngestCounts. approve.ts: readyWhere. run.ts: backoff, STALE_RUN_MS 15 min, AUTO_APPROVE_QUALITY 85 (auto-approve is off by default), DISCOVERY_ENABLED. enrich.ts: batches of 25, json_schema output_config.format, model from DISCOVERY_AI_MODEL (default claude-haiku-5-5 as read), DISCOVERY_ENRICH_CALLS budget. ai.ts: looksLikeEvent screen, extractFromPost, extractFromPageText, DISCOVERY_AI_BUDGET. POST /api/ingest/events with INGEST_API_KEY. Postgres triggers block orders on listing-only events.
- **External deps and env var names:** `DISCOVERY_ENABLED`, `DISCOVERY_AI_BUDGET`, `DISCOVERY_ENRICH_CALLS`, `DISCOVERY_AI_MODEL`, `INGEST_API_KEY`, `ANTHROPIC_API_KEY`
- **Parameterise:** ImportedEvent to a generic ImportedRecord, the city gate, quality score, claim flow wording. The first sweep after deploy purges a backlog, so preview it.
- **Gotchas:** Never queue rows that will not be used: remember them as small auto-rejected rows so the next run does not refetch; delete them when old. An event that is known over from data in hand is not stored at all. Admin edits must survive re-scrapes.
- **Tests that exist:** test-discovery-pipeline, test-admin-import, test-admin-import-limits, test-admin-import-publish, test-purge-listings, test-claim-tiers, test-free-listing, test-stale-start
- **Evidence:** Suites test-discovery-pipeline, test-admin-import, test-admin-import-limits, test-admin-import-publish, test-purge-listings, test-claim-tiers, test-free-listing, test-stale-start.

### reserved-seating-engine (Reserved seating engine with lock ordering and database-level invariants)

About 32 server files plus a pure isomorphic client kit: one writer for seat state, a global lock order, holds with 10/15/30 minute timing, a layout document (SeatLayoutV1) with floorplan editor, DB triggers/CHECKs/partial unique indexes that make oversell impossible, and an invariant auditor job.

- **Paths:** `src/lib/seating/`, `src/components/seating/`, `src/lib/seat-guards.ts`, `src/lib/seating-status.ts`, `src/lib/reseat.ts`, `src/lib/venue-floorplans.ts`, `src/lib/organizer-seating.ts`, `src/app/dev/seating-kit/`, `prisma/migrations/20260926000014_reserved_seating`, `docs/reserved-seating.md`, `docs/reserved-seating/`, `scripts/lib/seat-env.ts`, `scripts/lib/seat-fixtures.ts`
- **Interface:** seating/index.ts barrel; holds.ts, sell.ts, release.ts, checkout.ts, counters.ts, invariants.ts (checkSeatInvariants, SeatCounterCheck), locks.ts (lockUserCart advisory lock, lockHolds, lockSeats), tx.ts (SEAT_TX, withSeatTxRetry, setBuyerLockTimeout 3 s), layout/{doc,validate,diff,materialize,payload,templates,floorplan}.ts, flag.ts. Constants SEAT_SELECT_TTL_MS 10 min, SEAT_PAY_TTL_MS 15 min, SEAT_HOLD_CAP_MS 30 min, MAX_SEATS_PER_MAP 5000. Client: SeatCanvas, usePanZoom, useSeatAvailability, HoldCountdown.
- **External deps and env var names:** `RESERVED_SEATING_ENABLED`, `SEAT_HOLD_SELECT_MINUTES`, `SEAT_HOLD_PAY_MINUTES`, `SEAT_HOLD_CAP_MINUTES`
- **Parameterise:** Reusable for any reservable-slot product (seats, tables, rooms, bookable resources). The ticketing coupling is in sell.ts/checkout.ts and the Order/Ticket joins.
- **Gotchas:** Global lock order: A user advisory, L SeatMap, 0 Refund, 1 Order, 2 Ticket, 3 SeatHold, 4 Seat, 5 TicketType, 6 EventAddon, 7 PromoCode, 8 WaitlistOffer. Use SELECT ... ORDER BY id FOR NO KEY UPDATE (never FOR UPDATE) and call lockSeats ONCE per transaction with the full set. The DB guards G1-G10 live in a hand-written SQL migration; never run prisma migrate dev, db push, migrate reset or prisma format against a DB that holds them (the schema comment warns they may be dropped).
- **Tests that exist:** test-seat-constraints, test-seat-guards, test-seat-holds, test-seat-layout, test-seat-lifecycle, test-seat-pure, test-seat-setup, test-seat-static, test-seating-ui
- **Evidence:** Suites test-seat-constraints, test-seat-guards, test-seat-holds, test-seat-layout, test-seat-lifecycle, test-seat-pure, test-seat-setup, test-seat-static, test-seating-ui (104). Design docs docs/reserved-seating.md plus 8 files. Off in production by default.

### postgres-concurrency-guards (Conditional-update claims, advisory locks and DB-level guards toolkit)

The concurrency idioms the repo uses repeatedly: conditional updateMany as an atomic claim, pg_advisory_xact_lock per user, sorted row locks with FOR NO KEY UPDATE, retry wrapper, SQL triggers and CHECKs as a second line of defence, and a statement counter to keep query counts bounded.

- **Paths:** `src/lib/seating/locks.ts`, `src/lib/seating/tx.ts`, `src/lib/seating/invariants.ts`, `src/lib/jobs/runner.ts`, `src/lib/promo.ts`, `prisma/migrations/20260926000014_reserved_seating`, `prisma/migrations/20260702000002_search_trigram`, `scripts/lib/query-counter.ts`, `scripts/test-checkout-races.ts`, `scripts/test-fulfil-claim-race.ts`
- **Interface:** Idioms: prisma.updateMany({where:{id, status:'Pending'}}) and check count; $queryRaw SELECT ... ORDER BY id FOR NO KEY UPDATE; pg_advisory_xact_lock(hashtextextended(key,0)); withSeatTxRetry; Event.minPrice maintained by a trigger; scripts/lib/query-counter.ts counts SQL statements per request.
- **External deps and env var names:** PostgreSQL 16, Prisma 6.19.2
- **Parameterise:** Generic lock-level table per app; extract withTxRetry and lockRowsSorted helpers from the seating files.
- **Gotchas:** NOT(col > x) over a NULL column drops rows in Postgres; write the positive form (OR [{endAt:null},{endAt:{lte:now}}]). Counters verified by triggers at COMMIT. Any hand-written SQL in migrations is invisible to Prisma's diffing, so protect it with a rule in CLAUDE.md.
- **Tests that exist:** test-checkout-races, test-fulfil-claim-race, test-promo-cap, test-seat-constraints, test-follower-notify-scale
- **Evidence:** test-checkout-races, test-fulfil-claim-race, test-promo-cap, test-seat-* suites, test-follower-notify-scale (query counting).

### prisma-data-layer-conventions (Prisma/Postgres data-layer conventions and migration discipline)

Singleton Prisma client, timestamp-named migrations applied at boot with migrate deploy, integer paise money, enum-heavy status columns, and unique constraints used as idempotency keys.

- **Paths:** `prisma/schema.prisma`, `prisma/migrations/`, `prisma/seed.ts`, `src/lib/db.ts`, `railway.toml`
- **Interface:** db.ts: db (PrismaClient singleton kept on globalThis outside production, logs error/warn in development). Schema is 2212 lines: 77 models, 30 enums; 65 migrations from 20260525000000_init to 20261116000050_review_indexes. Boot: npx prisma migrate deploy && npm run start.
- **External deps and env var names:** `DATABASE_URL`, prisma 6.19.2, @prisma/client 6.19.2
- **Parameterise:** Start from the infrastructure models only: User, AuditLog, JobRun, EventMessage-style claim table, Notification, PushSubscription, PlatformConfig, EmailSuppression.
- **Gotchas:** Hand-written triggers/CHECKs live in migrations (see postgres-concurrency-guards). Unique columns used for idempotency: Refund.orderId, EventMessage(userId,eventId,kind). Deleted users keep rows with placeholder unique values (phone 'deleted:<id>').
- **Tests that exist:** CI migrate deploy plus test-live-cities, test-public-selects, test-prod-config
- **Evidence:** CI runs prisma migrate deploy on a Postgres 16 service then db:seed.

### trigram-search-and-public-scope (Trigram search, suggestions and public-scope query rule)

Postgres pg_trgm search index migration with search, suggestion and trending routes, plus the house rule that every public query carries the city scope (PUBLIC_CITIES).

- **Paths:** `src/app/api/search/route.ts`, `src/app/api/search/suggestions/route.ts`, `src/app/api/search/trending/route.ts`, `prisma/migrations/20260702000002_search_trigram`, `src/components/SearchBar.tsx`, `scripts/test-public-selects.ts`, `scripts/test-events-price-filter.ts`
- **Interface:** Routes /api/search, /api/search/suggestions, /api/search/trending. Rule: every new public query includes city: PUBLIC_CITIES (from src/lib/cities.ts). Bodies of these routes were not read in this survey.
- **External deps and env var names:** `PostgreSQL pg_trgm`
- **Parameterise:** City scope to a tenant/visibility scope.
- **Gotchas:** Bound search strings (MAX_SEARCH_LENGTH 100, boundedText) before they reach SQL.
- **Tests that exist:** test-public-selects, test-events-price-filter, test-public-api-bounds, test-live-cities
- **Evidence:** Suites test-public-selects, test-events-price-filter, test-public-api-bounds, test-live-cities.

### admin-console-shell (Admin console shell with attention counts and setup checklist)

Section-based admin console: one loadAttention() query set drives both the 'needs attention' inbox and the nav badges, with a compliance/setup checklist built from environment diagnostics and queues for payouts, reports, claims, imports and refunds.

- **Paths:** `src/app/admin/page.tsx`, `src/app/admin/AdminNav.tsx`, `src/app/admin/attention.ts`, `src/app/admin/ui.tsx`, `src/app/admin/sections/`, `src/app/admin/ComplianceChecklist.tsx`, `src/app/admin/AdminActions.tsx`, `src/app/admin/ReportsQueue.tsx`, `src/app/api/admin/`, `src/lib/payments-status.ts`, `src/lib/legal.ts`
- **Interface:** attention.ts: loadAttention() (parallel counts: payouts pending/processing, reports open, claims, ready imports, to-review imports, commissions, failing sources, failed refunds, unverified organisers), navBadges(attention). Sections: Overview, Events, Money, MoneyFinance, Organisers, People, Invitations, Rest. Setup checklist reads paymentsStatus and legalConfigGaps. 24 admin API route files.
- **External deps and env var names:** none
- **Parameterise:** Section list and the attention queries. The pattern (counts in one place, reused by badges and inbox) is the reusable part.
- **Gotchas:** Every admin write route needs requireAdmin plus the power rules plus an audit entry. Compute attention counts once so numbers never disagree.
- **Tests that exist:** test-admin-console-rules, test-admin-event-actions, test-admin-commissions, test-admin-organizer-suspension
- **Evidence:** Suites test-admin-console-rules, test-admin-event-actions, test-admin-commissions, test-admin-organizer-suspension.

### account-deletion-and-data-export (Account anonymisation and personal-data export)

Deletion that anonymises rather than erases (so financial history stays consistent), enumerates every table that holds personal data in one transaction, then releases seat holds; paired with a self-service export.

- **Paths:** `src/lib/account-deletion.ts`, `src/app/api/me/export/route.ts`, `src/app/api/me/route.ts`, `src/app/api/account/`, `scripts/test-account-deletion.ts`
- **Interface:** anonymiseAccount(userId) returns { holdsReleased }. In one db.$transaction: delete push subscriptions, memberships, saved items, reminders, follows, waitlist, notifications, claims, enquiries; blank order buyer fields (buyerName 'Deleted user', buyerPhone '', buyerEmail null, customAnswers DbNull) while keeping financial columns; null ticket attendee names; scrub organizer PAN/bank/UPI; set user phone and firebaseUid to deleted:<id>. Caller checks the account may be deleted (not suspended, no upcoming published events). GET /api/me/export.
- **External deps and env var names:** none
- **Parameterise:** The table list is the app's PII map; a generic module should provide a registry where each feature registers its own anonymise and export hooks.
- **Gotchas:** Orders keep their own copy of buyer name/phone/email, so nulling User alone leaves PII live. Every NEW money or PII table needs a line here and in /api/me/export. A GST number is kept because tax invoices need it. A failed seat-hold release is logged, never thrown, because the account is already gone.
- **Tests that exist:** test-account-deletion, test-legal-pages
- **Evidence:** Suite test-account-deletion. Legal pages describe this behaviour (test-legal-pages).

### consent-and-attribution (Cookie consent and last-touch UTM attribution)

Edge-safe consent cookie (all|essential) that gates an optional first-party attribution cookie (eb_attr, 30 days) recording UTM or referrer, copied onto the Order at checkout and grouped into friendly source labels.

- **Paths:** `src/lib/consent.ts`, `src/lib/attribution.ts`, `src/middleware.ts`, `src/components/CookieNotice.tsx`, `src/app/cookies/`, `scripts/test-consent.ts`, `scripts/test-attribution.ts`
- **Interface:** consent.ts: CONSENT_COOKIE 'eb_consent', parseConsent, writeConsentCookie, readConsentCookie. attribution.ts: ATTR_COOKIE 'eb_attr', ATTR_MAX_AGE, Touch, touchFromRequest(url, referer), encodeTouch, readTouch, sourceLabel(order). IGNORED_REFERRERS skips payment and sign-in hops.
- **External deps and env var names:** none
- **Parameterise:** Cookie names, friendly source table, order fields (utmSource, referrerHost, promoterLinkId).
- **Gotchas:** Choosing 'essential' must also delete an existing eb_attr. A direct visit must not overwrite a real source. Keep a cookie inventory test so the policy page matches reality.
- **Tests that exist:** test-consent, test-attribution, test-legal-pages
- **Evidence:** Suites test-consent, test-attribution, test-legal-pages (cookie inventory).

### legal-pages-registry (Config-driven legal entity and policy pages with versioning)

One source for entity name, address, GSTIN/PAN/CIN, mailboxes and grievance officer built only from environment variables (missing fields are omitted, never invented), a policy version stamped on consent records, and a gaps list for the admin checklist.

- **Paths:** `src/lib/legal.ts`, `src/lib/legal-docs.ts`, `src/lib/security-contact.ts`, `src/components/legal/`, `src/app/.well-known/security.txt/route.ts`, `scripts/test-legal-pages.ts`
- **Interface:** legal.ts: BRAND, LEGAL_VERSION, LEGAL_UPDATED, siteUrl(), legalEntity(), legalConfigGaps(). legal-docs.ts: policy text. components/legal: LegalDoc, OfficerCard. /.well-known/security.txt.
- **External deps and env var names:** `PLATFORM_LEGAL_NAME`, `PLATFORM_GST_NUMBER`, `PLATFORM_PAN`, `PLATFORM_ADDRESS`, `PLATFORM_CIN`, `SUPPORT_EMAIL`, `PRIVACY_EMAIL`, `GRIEVANCE_EMAIL`, `SECURITY_EMAIL`, `SUPPORT_PHONE`, `GRIEVANCE_OFFICER_NAME`, `GRIEVANCE_OFFICER_TITLE`, `GRIEVANCE_OFFICER_PHONE`, `GRIEVANCE_OFFICER_HOURS`, `NEXT_PUBLIC_APP_URL`, `NEXT_PUBLIC_BASE_URL`
- **Parameterise:** Policy text is India specific (Consumer Protection E-Commerce Rules 2020, IT Intermediary Rules 2021, DPDP Act 2023) and is a draft, not lawyer-reviewed; make jurisdiction a pluggable pack. Default mailboxes at eventbridge.in are placeholders.
- **Gotchas:** Bump LEGAL_VERSION when a policy changes in a way users should re-accept. Policy text must match product behaviour (copy-drift incident: Refer and Earn, 5 percent resale fee and WhatsApp delivery were promised without code).
- **Tests that exist:** test-legal-pages, test-copy-claims, test-consent
- **Evidence:** Suites test-legal-pages, test-copy-claims, test-consent.

### seo-structured-data-and-real-404s (Structured data, sitemap/robots/llms.txt and gate layouts for real 404s)

JSON-LD component that escapes script-breaking characters, sitemap/robots/llms.txt/manifest, and the layout-above-loading-boundary pattern that returns a true 404 status instead of a soft 404, with lookup tables matched on their own keys only.

- **Paths:** `src/lib/structured-data.tsx`, `src/lib/route-gates.ts`, `src/lib/event-access.ts`, `src/app/sitemap.ts`, `src/app/robots.ts`, `src/app/llms.txt/route.ts`, `src/app/manifest.ts`, `src/app/events/[slug]/layout.tsx`, `src/app/events/city/[city]/layout.tsx`, `src/app/events/category/[category]/layout.tsx`, `src/app/blog/[slug]/layout.tsx`, `src/lib/share-kit.ts`, `src/lib/ical.ts`, `src/lib/calendar-feeds.ts`, `scripts/test-route-gates.ts`, `scripts/test-seo-metadata.ts`
- **Interface:** structured-data.tsx: JsonLd({data}) (escapes <, >, &, U+2028, U+2029), orgSchema and event schemas. route-gates.ts: ownEntry(table,key) via Object.hasOwn, CITY_META, cityMeta(city) (404 unless live), category and organizer and blog gates shared by the layout and the page. A segment layout calls notFound() before the loading.tsx Suspense boundary streams.
- **External deps and env var names:** `NEXT_PUBLIC_APP_URL`
- **Parameterise:** The gated routes and their lookup sources.
- **Gotchas:** notFound() thrown from a page below a loading.tsx is a soft 404 (200 status) that search engines index; put the check in a layout above the boundary and never add a global loading.tsx above it. CITY_META['constructor'] is truthy on a plain object, hence ownEntry. JSON.stringify leaves < unescaped and made stored XSS via dangerouslySetInnerHTML.
- **Tests that exist:** test-route-gates, test-seo-metadata, test-public-pages, test-calendar-feeds
- **Evidence:** Suites test-route-gates (rules and folder shape; --http variant), test-seo-metadata, test-public-pages, test-calendar-feeds.

### qr-ticket-pass-and-wallets (QR ticket pass state machine and Apple/Google wallet passes)

Pure pass-status function shared by the ticket card, full-screen door pass, offline copy and printable sheet; static unsigned TKT-<nanoid12> QR codes; Apple pkpass via passkit-generator and Google Wallet via a signed JWT.

- **Paths:** `src/lib/ticket-pass.ts`, `src/lib/ticket-qr.ts`, `src/lib/wallets.ts`, `src/lib/wallet-assets.ts`, `src/app/api/tickets/[ticketId]/wallet/apple/route.ts`, `src/app/api/tickets/[ticketId]/wallet/google/route.ts`, `scripts/test-ticket-pass.ts`
- **Interface:** ticket-pass.ts: PassStatusKey, PassTone, passStatus(input) returning {key,label,tone,showQr,note}. wallets.ts: one rule for whether wallet buttons show. wallet-assets.ts. Routes /api/tickets/[ticketId]/wallet/apple|google.
- **External deps and env var names:** passkit-generator 3.5.7, jose 6.2.3, qrcode 1.5.4, nanoid 5.1.11, `APPLE_PASS_TYPE_ID`, `APPLE_TEAM_ID`, `APPLE_PASS_CERT`, `APPLE_PASS_KEY`, `APPLE_WWDR_CERT`, `GOOGLE_WALLET_ISSUER_ID`, `GOOGLE_WALLET_SERVICE_ACCOUNT_EMAIL`, `GOOGLE_WALLET_SERVICE_ACCOUNT_KEY`
- **Parameterise:** Ticket nouns to a generic credential; QR payload could be signed (today it is a random unsigned code looked up server-side).
- **Gotchas:** Always scope a ticket to its CURRENT holder (userId); a transfer API once leaked the recipient's new QR and listings showed the other holder's QR. A transferred ticket sets transferred=true and a new Ticket row is created on the same order.
- **Tests that exist:** test-ticket-pass, test-checkin-flow, test-badges
- **Evidence:** Suites test-ticket-pass, test-checkin-flow, test-badges. Wallet routes depend on Apple/Google credentials not present in repo.

### og-image-and-certificate-render (Server-rendered share images, badges, certificates and poster)

Image generation through next/og routes for share cards, per-ticket badges, certificates and event posters, with jobs that issue badges and certificates after events.

- **Paths:** `src/lib/certificate-image.tsx`, `src/lib/certificates.ts`, `src/lib/badges.ts`, `src/lib/og-price.tsx`, `src/app/api/og/route.tsx`, `src/app/api/badges/[ticketId]/route.tsx`, `src/app/api/icon/route.tsx`, `src/app/api/organizer/events/[id]/poster/route.tsx`, `src/app/api/certificates/`, `scripts/test-certificates.ts`, `scripts/test-badges.ts`, `scripts/test-share-images.ts`
- **Interface:** Routes under /api/og, /api/badges/[ticketId], /api/icon, /api/organizer/events/[id]/poster, /api/certificates; jobs badges (10m) and certificates (15m). Files import next/og (grep-verified). Bodies were not read in detail.
- **External deps and env var names:** sharp 0.33.5
- **Parameterise:** Fonts, templates and brand assets.
- **Gotchas:** A deleted holder's certificate must stop verifying (loadCertificate hides it) and never be issued again.
- **Tests that exist:** test-certificates, test-badges, test-share-images, test-hero-assets, test-brand
- **Evidence:** Suites test-certificates, test-badges, test-share-images, test-hero-assets, test-brand.

### door-checkin-offline-queue (Door check-in with offline queue, roster and shift tracking)

Offline-first scan queue as pure functions (never lose a scan, never double-count by per-scan ref, oldest first and one at a time), a saved roster, camera QR scanning via jsqr and server-side replay recognition.

- **Paths:** `src/lib/door-queue.ts`, `src/lib/door-result.ts`, `src/lib/door-roster.ts`, `src/lib/door-server.ts`, `src/lib/door.ts`, `src/lib/device-data.ts`, `src/app/api/organizer/`, `scripts/test-door-logic.ts`, `scripts/test-door-phone.ts`, `scripts/test-door-shift.ts`, `scripts/test-checkin-flow.ts`
- **Interface:** door-queue.ts: QueuedCheckin {qrCode,eventId,zone,buyerName,queuedAt,ref,override,attempts}, makeRef(deviceId, queuedAt, seq), legacyRef. door-result.ts, door-roster.ts, door-server.ts, door.ts.
- **External deps and env var names:** jsqr 1.4.0
- **Parameterise:** The scan item type (any offline write queue can reuse the ref + ordered-replay rules).
- **Gotchas:** An item leaves the queue only when the server answered for THAT ref (never by position). A transient failure (no signal, 5xx, 429) keeps it queued. Permissions-Policy must allow camera=(self).
- **Tests that exist:** test-door-logic, test-door-phone, test-door-shift, test-checkin-flow, test-guest-comp
- **Evidence:** Suites test-door-logic, test-door-phone, test-door-shift, test-checkin-flow, test-guest-comp.

### pwa-service-worker-shell (PWA shell: service worker, offline page, install prompt, update flow)

Versioned caches (pages, static, capped image cache of 60 entries), an offline page that shows saved tickets, never-intercept rules for API and React Server Component fetches, a timeout fallback for flaky venue networks, and user-approved updates through SKIP_WAITING.

- **Paths:** `public/sw.js`, `public/offline.html`, `src/components/ServiceWorkerRegistration.tsx`, `src/components/PWAInstallPrompt.tsx`, `src/components/OfflineBar.tsx`, `src/components/BottomNav.tsx`, `src/app/manifest.ts`, `scripts/test-service-worker.ts`, `scripts/test-service-worker-push.ts`
- **Interface:** sw.js: CACHE_NAME eventsnearby-v7, STATIC_CACHE eventsnearby-static-v5, IMAGE_CACHE eventsnearby-img-v1, IMAGE_CACHE_MAX_ENTRIES 60, TICKETS_TIMEOUT_MS 6000; message {type:'SKIP_WAITING'}; same-origin GET only; /api/ never intercepted; RSC requests never cached.
- **External deps and env var names:** none
- **Parameterise:** Cache names, offline page, which routes get a network-first-with-timeout treatment.
- **Gotchas:** Bump the cache name to purge old caches on activate. A controllerchange reload fired on first visit and jumped the scroll position. Caching React Server Component payloads caused stale pages (hence the v4 guard). The image cache once grew without limit.
- **Tests that exist:** test-service-worker, test-service-worker-push
- **Evidence:** Suites test-service-worker, test-service-worker-push. Version comments v4 to v7 record each cache bug.

### ist-timezone-date-utils (Pinned-timezone date helpers and server TZ pin)

Every user-visible date in one fixed timezone: server TZ set at boot, day-key/offset/window helpers, datetime-local round-trip helpers and a test runner that repeats the date suites under UTC, Asia/Dubai and America/New_York.

- **Paths:** `src/lib/dates.ts`, `src/instrumentation.ts`, `scripts/test-ist-input.ts`, `scripts/test-date-correctness.ts`, `scripts/run-tests.mjs`
- **Interface:** dates.ts: IST='Asia/Kolkata', istDayKey, istDayOffset, endOfDay, getWeekendWindow, getTodayWindow, getMonthWindow, istLocalInputValue(d), parseIstInput(value). instrumentation.ts sets TZ=Asia/Kolkata. run-tests.mjs runs test-ist-input and test-quick-list under three other TZs.
- **External deps and env var names:** none
- **Parameterise:** The IANA zone constant to a config value; rename IST helpers.
- **Gotchas:** toISOString().slice(0,16) into a datetime-local input shifted events by 5.5 hours; the planner date defaulted to yesterday between 00:00 and 05:30 IST; hydration errors for non-IST viewers. Pin every client formatter to the same zone.
- **Tests that exist:** test-ist-input, test-date-correctness, test-quick-list
- **Evidence:** Suites test-ist-input, test-date-correctness, test-quick-list under TZ variants.

### guarded-demo-mode-and-seed (Gated demo mode: boot warnings, guarded auto-seed and protected seed route)

Demo mode that is safe to ship: boot-time warnings when demo auth or mock payments are on in production, an auto-seed that only runs on an empty database in a production demo with no gateway, under a Postgres advisory lock, and a seed route that needs admin plus an explicit flag.

- **Paths:** `src/instrumentation.ts`, `src/lib/auto-seed.ts`, `src/lib/seed-demo.ts`, `src/lib/seed-festival.ts`, `src/app/api/seed/route.ts`, `prisma/seed.ts`, `prisma/seed-festival.ts`, `prisma/seed-promoter-demo.ts`, `scripts/test-auto-seed.ts`
- **Interface:** instrumentation.ts: demoModeWarnings({nodeEnv, demoAuth, mockPayments, gatewayConfigured}) returns warning lines; register() sets TZ, logs warnings, starts the scheduler, calls autoSeedDemoIfEmpty. auto-seed.ts: autoSeedEnabled(env) (pure), autoSeedDemoIfEmpty(deps, force) returns seeded|not-empty|locked|disabled, advisory lock key 'events-nearby:auto-seed', transaction timeout 5 min. POST /api/seed needs admin and ALLOW_SEED in production.
- **External deps and env var names:** `AUTO_SEED_DEMO`, `ALLOW_SEED`, `DUMMY_AUTH`, `ALLOW_MOCK_PAYMENTS`
- **Parameterise:** seed-demo.ts (990 lines) is the sample catalogue and is domain content; keep the guard logic only.
- **Gotchas:** seedDemoData DELETES all events, orders and tickets before inserting, so the guards (empty DB, advisory lock, never with a gateway, never outside a production demo) are the entire safety. A warning must never be the reason the server fails to start.
- **Tests that exist:** test-auto-seed, test-prod-config
- **Evidence:** Suite test-auto-seed, test-prod-config. POST /api/seed was once unauthenticated and wiped data.

### railway-deploy-and-ci (Railway deploy config, GitHub Actions CI and env-contract convention)

Nixpacks Railway service that migrates on start with a healthcheck, a CI workflow on Postgres 16 that migrates, seeds, typechecks, lints, runs every suite and builds, and .env.example as the single env-var contract.

- **Paths:** `railway.toml`, `.github/workflows/ci.yml`, `.nvmrc`, `package.json`, `.env.example`, `.mcp.json`, `eslint.config.mjs`, `tsconfig.json`
- **Interface:** railway.toml: builder nixpacks (nodejs_20), buildCommand 'npm install && npx prisma generate && npm run build', startCommand 'npx prisma migrate deploy && npm run start', healthcheckPath '/', healthcheckTimeout 300, restartPolicy on_failure max 3. ci.yml: Postgres 16 service, Node 20, npm ci, prisma migrate deploy, db:seed, typecheck, lint, npm test, build. .mcp.json points at the Railway MCP and references $RAILWAY_API_TOKEN by name only.
- **External deps and env var names:** `DATABASE_URL`, `RAILWAY_API_TOKEN (name referenced in .mcp.json)`
- **Parameterise:** App name, healthcheck path (a dedicated /api/health route is better than '/'), start command.
- **Gotchas:** Migrations run at boot, so a bad migration blocks the start (restart max 3). Every env var must appear in .env.example (rule in CLAUDE.md). Production default URL is https://eventsnearby.up.railway.app.
- **Tests that exist:** CI itself (npm test runs scripts/run-tests.mjs)
- **Evidence:** Railway deploys main itself after CI. No Dockerfile. Observability is console logs only.

### tsx-route-test-harness (Plain tsx test runner with route, gateway-stub and query-count harnesses)

No jest/vitest: each scripts/test-*.ts is a standalone tsx script printing PASS/FAIL lines against a real Postgres, run by a small runner that counts results and repeats timezone-sensitive suites under other TZs; harnesses let route handlers be called in process with a cookie jar and a stubbed Razorpay.

- **Paths:** `scripts/run-tests.mjs`, `scripts/lib/route-harness.ts`, `scripts/lib/gateway-stub.ts`, `scripts/lib/hardening-harness.ts`, `scripts/lib/hardening-fixtures.ts`, `scripts/lib/query-counter.ts`, `scripts/lib/seat-env.ts`, `scripts/lib/seat-fixtures.ts`, `scripts/lib/theme-css.ts`
- **Interface:** run-tests.mjs: runs every scripts/test-*.ts via npx tsx against DATABASE_URL, counts PASS/FAIL, TZ variants UTC, Asia/Dubai, America/New_York. route-harness.ts: patches next/headers with a cookie jar, signInAs(user), jsonRequest. gateway-stub.ts: installs a Razorpay stub onto the real client (fake test keys). query-counter.ts: counts SQL statements. Suite pattern: checks: [name, ok, detail][].
- **External deps and env var names:** tsx 4.21.0, `DATABASE_URL`
- **Parameterise:** Fixtures and the stubbed vendor. Consider adding a reporter output (JUnit) and per-suite parallelism.
- **Gotchas:** Suites hit a real database, so each must create and clean its own rows. Rule from CLAUDE.md: a new behaviour gets a suite that FAILS on the old code.
- **Tests that exist:** Self-hosting: the whole of scripts/test-*.ts
- **Evidence:** 150 suites run in CI. Sizes recorded in CHANGELOG: test-finance 241, test-seating-ui 104, test-upsells 111, test-pages-profiles 107, test-lineup 116.

### invariant-guard-suites (Repo-level guard suites: copy claims, client bundle, cookies, gates, theme, tour)

Tests that pin repo-wide invariants rather than behaviours: marketing text may not claim features that code lacks, server-only modules never reach client bundles, the cookie inventory matches the policy, route gates keep their folder shape, body limits stay in step.

- **Paths:** `scripts/test-copy-claims.ts`, `scripts/test-client-bundle-safety.ts`, `scripts/test-legal-pages.ts`, `scripts/test-route-gates.ts`, `scripts/test-upload-body-cap.ts`, `scripts/test-theme.ts`, `scripts/test-tour.ts`, `scripts/test-prod-config.ts`, `scripts/test-form-labels.ts`
- **Interface:** Each is a standalone tsx suite. test-copy-claims forbids claiming roadmap items listed in COMING_NEXT (src/app/inside-events-nearby/features.ts); test-client-bundle-safety scans client imports; test-legal-pages checks the cookie inventory; test-route-gates has an --http mode.
- **External deps and env var names:** none
- **Parameterise:** The claim list, cookie list and gated paths.
- **Gotchas:** These are cheap to write and catch whole bug classes (soft 404s, secret leaks to the client, policy drift).
- **Tests that exist:** test-copy-claims, test-client-bundle-safety, test-legal-pages, test-route-gates, test-upload-body-cap, test-theme, test-tour, test-prod-config, test-form-labels
- **Evidence:** Introduced after copy drift and client-bundle incidents; run in CI.

### dev-process-rules-and-docs (Agent-facing rules file, TODO ids, changelog-per-push and design-doc template)

A 104-line CLAUDE.md of hard rules, a TODO.md whose items have stable ids that appear in code as TODO(T-nn), a CHANGELOG [Unreleased] entry before every push, and design docs that re-check their anchors against the code before building.

- **Paths:** `CLAUDE.md`, `TODO.md`, `CHANGELOG.md`, `docs/designs/README.md`, `docs/designs/money-map.md`, `docs/payments-go-live.md`, `.claude/skills/ui-ux-pro-max/SKILL.md`
- **Interface:** Rules: add a CHANGELOG [Unreleased] entry before every push; fast-forward main to the feature branch only once typecheck, lint and build are clean; money in paise; dynamic server pages export dynamic='force-dynamic'; never hardcode secrets and list every env var in .env.example; new behaviour gets a scripts/test-*.ts suite that fails on the old code; STOP and ask before changing platform fee, pricing tiers or refund defaults; new public queries need city: PUBLIC_CITIES; never hand-write lineup JSON (use sanitiseLineup and parseLineupDoc); use the motion library for animation. No AGENTS.md, PRD or architecture/ directory exists.
- **External deps and env var names:** none
- **Parameterise:** Replace product rules; keep the shape (hard rules, stop-and-ask list, process).
- **Gotchas:** The CHANGELOG is very large; keep entries scoped. Design docs for T-01 payout rules, T-02 paid resale and T-03 referral credit exist but are NOT built (dark-flag rollout and a Razorpay test-mode rehearsal first).
- **Tests that exist:** test-copy-claims enforces part of the docs
- **Evidence:** Followed throughout CHANGELOG (1012 lines, 272 KB).

### theme-preference-mechanism (Light/dark/system theme preference by cookie with pre-paint init script)

Non-visual mechanism only: first-party eb_theme cookie (system|light|dark), server-rendered data-theme attributes, a tiny head script that sets the real value from matchMedia before first paint, and a generated CSS file guarded by an allowlist test.

- **Paths:** `src/lib/theme.ts`, `src/components/ThemeSwitcher.tsx`, `scripts/gen-theme-css.ts`, `scripts/lib/theme-css.ts`, `scripts/theme-allowlist.ts`, `scripts/test-theme.ts`
- **Interface:** theme.ts: THEME_COOKIE 'eb_theme', THEME_MAX_AGE, THEME_PREFERENCES, ThemePreference, ResolvedTheme, THEME_COLORS {light:'#faf8f4', dark:'#070711'}, parseTheme, themePreference, themeInitScript. Visual tokens belong to the design lens.
- **External deps and env var names:** none
- **Parameterise:** Cookie name and theme-color values.
- **Gotchas:** 'system' cannot be resolved on the server, so the server renders the dark default and the inline head script corrects it before paint. The cookie holds only one of three words; anything else is ignored.
- **Tests that exist:** test-theme
- **Evidence:** Suite test-theme.

### waitlist-radar-nudge-engagement (Waitlist offers, radar alerts, interests, outings and nudges)

Engagement features built on the leased jobs: waitlist with time-boxed offers, saved searches (radar) that alert on matching listings, interest profiles, group 'pick together' outings, sales-open and city-launch notifications.

- **Paths:** `src/lib/waitlist.ts`, `src/lib/radar.ts`, `src/lib/interests.ts`, `src/lib/outings.ts`, `src/lib/city-waitlist.ts`, `src/lib/demand.ts`, `src/lib/jobs/nudges.ts`, `src/lib/jobs/sales-open.ts`, `scripts/test-waitlist-offers.ts`, `scripts/test-radar.ts`, `scripts/test-interests.ts`, `scripts/test-outings.ts`, `scripts/test-nudges.ts`
- **Interface:** waitlist.ts claimOffers, claimSeatOffers (used inside checkout transactions). Jobs waitlist-offers 2m, radar 10m, interests 15m, nudges 15m, sales-open 5m, city-launch 30m.
- **External deps and env var names:** none
- **Parameterise:** Generic 'waitlist with expiring offers' and 'saved search alert' modules are possible; the event vocabulary is baked in.
- **Gotchas:** Offers are claimed inside the checkout transaction (lock level 8 in the seating order). Use the claim-once pattern for every alert.
- **Tests that exist:** test-waitlist-offers, test-radar, test-interests, test-outings, test-nudges, test-sales-open, test-demand-signals
- **Evidence:** Suites test-waitlist-offers, test-radar, test-interests, test-outings, test-nudges, test-sales-open, test-demand-signals.

### claimable-venue-artist-pages (Claimable public profile pages with moderation, enquiries and follows)

Directory-style public pages (venues, artists) that can be added by users, claimed by the owner, reviewed by an admin, followed and sent enquiries, with PageStatus moderation and release-on-account-deletion rules.

- **Paths:** `src/lib/venues.ts`, `src/lib/artists.ts`, `src/lib/page-claims.ts`, `src/lib/page-enquiries.ts`, `src/lib/page-follow.ts`, `src/lib/page-profile.ts`, `src/lib/page-self-serve.ts`, `src/lib/page-details.ts`, `src/lib/page-links.ts`, `src/lib/page-routes.ts`, `src/components/profile/`, `src/app/venues/`, `src/app/artists/`, `src/app/claim/`, `scripts/test-pages-profiles.ts`, `scripts/test-venues-artists.ts`
- **Interface:** Models Venue, Artist, VenueFollow, ArtistFollow, PageFollowAlert, PageEnquiry, ListingClaim; PageStatus enum; routes under src/app/venues, artists, claim. Claim token route /claim/[token] (creates a user with phone '' in some paths; a unique-column collision risk noted in my review, unverified).
- **External deps and env var names:** none
- **Parameterise:** Generic 'claimable directory entity' with status moderation queue.
- **Gotchas:** Deleting an owner must release the page (unclaimed, claimable again) and blank the enquiries it received, keeping only counts.
- **Tests that exist:** test-pages-profiles, test-venues-artists, test-claim-tiers, test-unlisted-page, test-takedown
- **Evidence:** Suites test-pages-profiles (107 checks), test-venues-artists, test-claim-tiers, test-unlisted-page, test-takedown.


## Not reusable

- **Ticketing domain core:** Event, TicketType, Order, OrderItem, Ticket, add-ons, resale (`resale.ts`, `resale-cap.ts`), transfers (`transfer.ts`), cover-charge tabs and bands, guestlist, box office, door shifts, festival lineups (`lineup*.ts`), series, event reports, event-specific copy. Reason: tightly bound to the product; only the patterns (state machines, claim-first updates) travel.
- **India-specific rules:** +91 phone rule, IST pin, UPI/GST/PAN/CIN fields, Tally export, DPDP and IT Rules legal text, Indian city list and `CITY_META`, WhatsApp template names. Reason: jurisdiction content; make it a pluggable region pack if reused.
- **Seed catalogue and demo content:** `seed-demo.ts` (990 lines), `seed-festival.ts`, prisma seeds, blog posts (`blog-posts.ts`), product tour page `src/app/inside-events-nearby`, `public/tour`, `shots-out`. Reason: sample data and marketing assets.
- **Engagement features:** waitlist, radar, interests, outings, city waitlist, nudges. Reason: event vocabulary baked in (kept as one low-reuse module only for reference).
- **Venue and artist pages, organizer console pages, account pages:** UI-heavy and entity-specific.
- **Design-only unbuilt features:** payout rules T-01, paid resale T-02, referral credit T-03 (docs only).
- **Third-party skill data:** `.claude/skills/ui-ux-pro-max` (CSV catalogues and Python search scripts) is a vendored design skill, not platform code.

## Risks and secrets hygiene

- **No real secret values were found** in tracked files. `.env.example` lists names with blank values. `.gitignore` excludes `.env*` and `*.pem`. `.mcp.json` references `$RAILWAY_API_TOKEN` by name. A pattern scan for `rzp_live_`, private-key blocks, Google API keys, `sk-` keys, GitHub and Slack tokens and AWS key ids matched only `scripts/test-razorpay-setup.ts`, whose strings are test fixtures (values not copied here). Entries recorded in `secrets_found` are fixtures or dev constants, not credentials.
- **Dev-only constant:** `src/lib/tokens.ts` has a public development fallback for the signing secret; production derives a key from DATABASE_URL with a warning. Always set `JWT_SECRET`.
- **Unsafe defaults to fix when reusing:** `DUMMY_AUTH` behaviour and `ALLOW_MOCK_PAYMENTS` default ON when Firebase Admin or the gateway is not configured; in-memory rate limiting (per process); webhook handlers without try/catch; no external error tracking; healthcheck on `/`; legal pages are drafts with placeholder mailboxes at `eventbridge.in`; `claim/[token]` may create a user with `phone: ""` (unique collision risk, unverified); `jsonwebtoken` is an unused dependency.
- **Unverified in production:** Razorpay live flows, Firebase live OTP, live Claude model, WhatsApp templates, Apple and Google wallet credentials.
- **Operational hazards:** migrations run at boot; hand-written SQL guards can be dropped by `prisma migrate dev`, `db push`, `migrate reset` or `prisma format`; `seedDemoData` deletes all events, orders and tickets (guarded); CHANGELOG is 272 KB.

## Coverage

READ: CLAUDE.md, TODO.md, docs/payments-go-live.md, docs/designs/README.md and money-map.md (full), docs/reserved-seating.md (full) and map-engine.md (first 100 lines), CHANGELOG.md lines 1-340 and 690-920 (Security, Fixed, Deploy notes, Known gaps), .env.example (names only), package.json, railway.toml, .github/workflows/ci.yml, next.config.ts, tsconfig.json, eslint.config.mjs, .mcp.json, .nvmrc, .gitignore. SOURCE READ (fully or partly): src/lib auth.ts, admin-power.ts, firebase-admin.ts, organizer-auth.ts, rate-limit.ts, request-body.ts, scheduler-core.ts, scheduler.ts, jobs/runner.ts, jobs/index.ts, notify.ts, push.ts, email/sms/whatsapp (heads), ssrf-agent.ts, event-extraction.ts (first 260 lines), razorpay.ts, payments-status.ts, pricing/promo/promo-math/loyalty (heads and exports), fulfil.ts (first 140 lines), checkout-orders.ts (head), finance.ts (head), db.ts, audit.ts, tokens.ts, cron-auth.ts, csv.ts, safe-redirect.ts, html.ts and url-fields.ts (exports), ai.ts, ai-input-limits.ts, scrape/fetch.ts, scrape/ai.ts, scrape/enrich.ts, scrape/run.ts (first 120 lines), scrape/ingest.ts (head), account-deletion.ts, consent.ts, attribution.ts, legal.ts (head), dates.ts (head), theme.ts (head), ticket-pass.ts (head), structured-data.tsx (head), route-gates.ts (head), gated-paths.ts, door-queue.ts (head), auto-seed.ts, seating/locks.ts (head), middleware.ts, instrumentation.ts; routes api/webhooks/razorpay (first 330 lines), api/events/ai-fill, api/events/[eventId]/ask, api/plan-night (partial), api/upload; admin/attention.ts; public/sw.js (first 60 lines); prisma/schema.prisma lines 73-250, 465-670, 758-830, 944-1065, 1357-1425 plus model and enum names for the whole file; scripts/run-tests.mjs and heads of scripts/lib/route-harness.ts, gateway-stub.ts, hardening-harness.ts, query-counter.ts, test-fulfil.ts. NAMED BUT NOT READ (listed from file names and grep only): the other 140 or so scripts/test-*.ts bodies (only names used as evidence; their check counts come from CHANGELOG), docs/designs/payout-rules.md, paid-resale.md, referral-credit.md, docs/reserved-seating/map-{door,lifecycle,organizer,purchase,surfaces,waitlist}.md and ux-buyer.md, src/lib/finance-*.ts beyond finance.ts, checkout route bodies, door-*.ts beyond door-queue.ts, search route bodies, og/badge/certificate image routes, ical/calendar-feeds, seed-demo.ts and seed-festival.ts bodies, lineup*.ts, venues/artists/page-*.ts, waitlist/radar/interests/outings bodies, scrape/adapters/* and jsonld.ts bodies. SKIPPED FOR THIS LENS (reason): src/app/organizer (122 files), src/app/account (52), src/app/events (47), src/app/inside-events-nearby (11, marketing tour page), src/app/claim, checkout, venues, blog, artists, certificates, resale, plan, together, cookies and (home)/(auth)/(profile) pages (UI pages: belong to the experience/design lens; only their gating and layout-gate files were used), src/components (about 45 files, UI; only ServiceWorkerRegistration, PWAInstallPrompt, OfflineBar, CookieNotice, NotificationBell, PushSubscribeButton, ThemeSwitcher, SmartImage and components/seating and components/legal were referenced), src/components/hero and profile (UI), src/assets (payments, hero images: binary assets), public/tour and public/brand (binary webp/png/svg), shots-out/ (about 90 screenshot files in 10 subdirectories: generated output), .claude/skills/ui-ux-pro-max (31 files: third-party design-intelligence skill with CSV data and Python scripts; design lens), package-lock.json and the 65 migration SQL files (only names and the seating and trigram migrations were looked at). DIRECTORY CHECK: git ls-files grouped to depth 3 was run at the end; every group with 2 or more files is either an inventory module path or listed above. Verified counts: 77 Prisma models, 30 enums, 65 migrations, 150 test suites, 21 registered jobs, 1305 tracked files.
