# getfit (Akhara) - platform survey

Survey date 2026-12-14. Repo `/home/user/getfit` (read-only), HEAD 8479076 ("Merge pull request #6 from nikhil-furtado/claude/app-rework-competitive-uvfqhj", shallow clone, single commit). Lens: PLATFORM (everything except visual design). Companion data: `platform.json` in this directory.

## Overview

Akhara (package `akhara`, v0.1.0, private) is an India-focused gym ERP and CRM: member lifecycle, UPI autopay and eNACH mandates, GST invoicing, offline door access, a retention programme with a measured holdout, and DPDP consent. docs/COMPETITIVE_COVERAGE.md tracks 81 competitive-feature rows with statuses Have / Partial / Not built / Skip, verification dates and build hashes.

Size: 1,314 tracked files and roughly 220.8K lines excluding `.claude`, `public` and the lockfile. By area: `src/modules` 84.4K, `src/components` 46.3K, `src/app` 33.9K, `src/server` 26.5K, `e2e` 12.6K, `src/ui` 5.1K, `drizzle` 2.4K, `src/lib` 1.9K, `scripts` 0.8K, `edge` 0.65K. There are 240 unit test files (about 2,646 `it(` cases) and 21 e2e specs (about 502 `test(` calls).

What a reader must know before reusing anything:

1. The running app does not use a database. All data lives in an in-process in-memory store seeded at boot (`src/server/db/store.ts`, `src/server/seed.ts`). A restart resets data and ends all sessions. The Postgres model of record (`drizzle/schema.ts`, `drizzle/0001_rls.sql`) is designed and statically tested but has never run against a real Postgres.
2. There is no LLM anywhere in the code. The "AI" surface is a deterministic guardrail, a deterministic intent router and a feature flag that defaults to off. `gemini.md` is a development-agent constitution, not runtime AI.
3. Nothing external is live. Razorpay is a simulated adapter, the WhatsApp/SMS gateways are operator-supplied URLs that nothing here connects to, Tally and e-invoice are file/JSON builders, and the edge door agent has no HTTP sync endpoint.
4. `@sentry/nextjs`, `@opentelemetry/api` and the `postgres` driver are declared in `package.json` and imported nowhere.
5. A Railway API token is committed in six scripts (see Risks).
6. Verified absent: CLAUDE.md, AGENTS.md, findings.md, task_plan.md, WORK_LOG.md, TODO.md, PRD files, an `architecture/` dir, a `tools/` dir, a Dockerfile, railway or vercel config, `.github` CI, a health endpoint, a logging library and any error tracking. Development conventions live in `gemini.md`, `docs/ARCHITECTURE.md`, `README.md`, `PRODUCT.md`, `progress.md`, `docs/COMPETITIVE_COVERAGE.md` and the `.claude/` and `.impeccable/` folders.

Where the real value is: the platform patterns that are small, tested and domain-free (money, RBAC, action wrapper, auth, secrets policy, rate limiting, consent, tenancy store and RLS SQL, export bundle, test discipline). The 25 domain modules under `src/modules` are mostly gym-specific and are listed so they can be mined for patterns, not lifted.

## Stack

- Next.js 15.5.23 App Router: Server Components read, Server Actions write (47 non-test entries in src/app/actions), middleware pinned to the nodejs runtime
- React 19.2.8; TypeScript 5.9.3 strict with path alias @/* -> src/*
- Tailwind CSS 4.3.3 via @tailwindcss/postcss; clsx + tailwind-merge (cn); @phosphor-icons/react; motion 13.1.1
- zod 3.25.76 for input validation
- drizzle-orm 0.38.4 + drizzle-kit 0.30.6 model the Postgres schema (70 pgTable declarations, 69 tenant-keyed tables) with hand-written RLS SQL; postgres 3.4.9 driver is declared but imported nowhere
- Runtime store is an in-process in-memory ScopedDatabase on globalThis seeded at boot; no database connection at runtime (DATABASE_URL is read only by drizzle-kit)
- @simplewebauthn/server 14.0.3 + @simplewebauthn/browser 14.0.0 for passkeys; node:crypto HMAC-SHA256/SHA-256 for OTP, session, link and snapshot secrets
- pdf-lib 1.17.1 (pinned) for invoice PDFs; QR encoder and store-only zip are written in-repo with zero dependencies
- Vitest 2.1.9 (240 unit test files, about 2,646 it() cases), Playwright 1.62.1 (21 e2e specs), axe-core 4.13.0; ESLint with eqeqeq and no-console
- WhatsApp and SMS delivery through two operator-supplied HTTPS gateways (URL + bearer token env vars); no SDK
- Railway GraphQL v2 helper scripts are the only deploy tooling (no Dockerfile, no CI, no vercel/railway config file)
- @sentry/nextjs 8.55.2 and @opentelemetry/api 1.9.1 are in package.json but imported nowhere in source; no LLM SDK exists in the repo

Commands: `npm test` = `check:money` then `vitest run`; `npm run verify` = `check:money`, `typecheck`, `lint`, `vitest run`, `check:fr`. Config of note: `next.config.ts` sets `distDir: process.env.NEXT_DIST_DIR ?? '.next'`, `devIndicators: false` and `serverActions.bodySizeLimit: '2mb'`.

## Architecture

Layering (docs/ARCHITECTURE.md, the "build contract"): `app -> components -> server/views -> modules -> server -> lib`. `src/ui` imports only `lib`. Components never import `modules` or `server`; they take view models whose money is a paise string. This is a convention backed by tests, not by an ESLint rule (`eslint.config.mjs` has no restricted-imports rule).

- `src/lib` (17 files): pure helpers with no framework imports: money, dates, hash, ids, link secrets, permission presets, discount approval, sale numbering and GST back-out, member codes, languages.
- `src/modules/<domain>` (25 folders): pure business logic as functions of (data, now). They do not read the clock or the database on their own, which is why the 240 unit tests need no mocks.
- `src/server`: the store (`db/`), request context (`session.ts`, `scope.ts`), the `action()` wrapper, auth (`auth/`, 21 non-test files), signed-link surfaces (`portal.ts`, `kiosk.ts`), the owner summary and `views/` (17 view-model builders).
- `src/app`: Next.js routes. `(console)` has 127 files; `actions/` has 63 files (47 non-test) of Server Actions; `m/` is the member portal, `kiosk/` the door kiosk, `g/` the public branch page and enquiry form, `signin/` and `api/` (`auth/session`, `search`).
- `edge/agent`: the offline branch door agent (`agent.ts`, `queue.ts`), a node program independent of Next.
- `drizzle/`: schema, hand-written RLS SQL, parity test and README.

Request flow for a write: a form posts to a Server Action built with `action(permission, handler, {kind, revalidate})`. The wrapper resolves the session, checks `allowed(subject, permission, kind)`, gives the handler a tenant-and-branch-scoped database, runs it, revalidates paths and returns `ActionResult<T>` (ok or fail). Reads happen in Server Components through view-model builders. Middleware only gates by cookie shape; the real session check runs when the action or page resolves the session.

Hard rules recorded as invariants (docs/ARCHITECTURE.md invariants I1-I17 each have an "Enforced by" column; `gemini.md` has 7 architectural invariants, but the SQL sketch in it is not authoritative):

- No model decides access, money, tax, membership state or commission (I9).
- Every table is tenant keyed and every read is scoped.
- Ledgers are append-only and corrections are new rows.
- All money is integer paise; a lint blocks floats.
- Bearer links are built from `PUBLIC_ORIGIN`, never from the Host header.

Drift to know about: `gemini.md` and a comment in `retention/templates.ts` refer to `src/ai/guardrails` (real path `src/modules/ai/guardrails.ts`), gemini invariant 7 (India-only infrastructure, Bedrock ap-south-1 or Sarvam) has no implementation, and ARCHITECTURE.md names a `seedTestDatabase()` that does not exist (real: `seedDatabase(handle, now)` in `src/server/seed.ts` and `resetDb()` in `src/server/db/index.ts`).

## Data model

Authoritative model: `drizzle/schema.ts` (1,841 lines, 70 `pgTable` declarations, 69 tenant-keyed tables plus `tenants` keyed on its own id). Every table carries `tenant_id`. Tables, by group:

- Tenancy and staff: tenants, branches, staffUsers, staffSessions, staffOtps, staffPasskeys, staffShifts, staffAttendance, staffCertifications, staffTasks, kioskDevices.
- Members and commercial: members, familyGroups, corporateAccounts, memberships, plans, batches, referrals, loyaltyLedger, leadProfiles, followUps, bodyMeasurements.
- Money: charges, invoices, receipts, mandates, preDebitNotifications, paymentAttempts, discounts, discountRequests, expenses, budgets, cashCloses, payrollRuns, commissionRulesets, commissionEvents, commissionPayouts.
- Retail: products, stockLevels, stockMovements, sales.
- Access and consent: accessCredentials, accessDevices, policySnapshots, checkins, consentNotices, consentEntries, rightsRequests.
- Scheduling and training: classTemplates, classSessions, bookings, trainerAvailability, ptAppointments, exercises, workoutPlans, dietPlans, planAssignments.
- Messaging and retention: conversations, messages, messageQuota, messageTemplates, broadcasts, automations, riskScores, interventions, interventionTemplates.
- Other: auditEvents, branchPages, checklistTicks.

Design rules visible in the schema and SQL:

- Tenant isolation: `ScopedDatabase` filters every read by tenant; owner and accountant see every branch, other roles the union of their `branchIds`; `TENANT_ONLY` tables skip branch scope; a cross-tenant write throws `TenantIsolationError`. In Postgres: role `app_user`, fail-closed `app_current_tenant()` and `app_require_tenant()`, transaction-local `set_config('app.tenant_id', $1, true)`, `FORCE ROW LEVEL SECURITY` and `WITH CHECK` on every table.
- Append-only: `consentEntries`, `auditEvents`, `discounts`, `stockMovements`, `loyaltyLedger`. Updates and deletes throw `AppendOnlyViolationError`; Postgres uses REVOKE UPDATE/DELETE plus an `app_reject_mutation` trigger.
- Audit chain: `store.audit()` writes SHA-256 `hash` and `previousHash`; `verifyAuditChain()` checks it; unique index on the hash column.
- Documents: `invoices_immutable` trigger; gapless counters via `app_next_invoice_number(p_financial_year)` and `app_next_sale_number` using a counter row locked `FOR UPDATE`.
- Pre-tenant lookups (SECURITY DEFINER, revoked from PUBLIC, granted to `app_user`): `app_published_branch_page`, `app_resolve_kiosk`, `app_resolve_staff_phone`, `app_resolve_staff_passkey`.
- Money: bigint paise only; a catalogue check in the SQL asserts no money column is float.
- Export: `docs/EXPORT_SCHEMA.md` (generated, version 1.5.0) lists 59 exported tables and 10 excluded ones with reasons.
- Seed: relative-to-now, PRNG seeded (mulberry32), 2 tenants, 4 branches, 884 members, more than 500 mandates, two years of invoices, more than 20,000 check-ins.

Status of the Postgres path: `drizzle/parity.test.ts` (20 cases) reads the SQL as text and asserts these rules; nothing connects to a database. `drizzle/README.md` explains why the SQL is hand-written rather than generated.

## Auth and access model

Staff sign-in (`src/server/auth/*`):

- 6-digit OTP, stored as an HMAC keyed with `AUTH_SECRET`; 5 minute TTL, 5 wrong tries, single use, one live code per user; delivered over WhatsApp first then SMS (`gateway.ts`, `transport.ts`).
- Rate limits (in-process `SlidingWindowLimiter`, maxKeys 20,000): send 3 per number per 15 minutes, 10 per address per hour, 200 per install per hour; wrong tries 10 per number-address pair per 15 minutes and 30 per address per hour. There is deliberately no per-number try budget, so a stranger cannot lock someone out.
- Unknown numbers are indistinguishable: same words and limits, timing-equalised hashing, send not awaited, a decoy code on screen in demo mode and decoy passkey credentials.
- Client address: `TRUSTED_PROXY_HOPS` picks which X-Forwarded-For entry counts; the audit log stores only a keyed (HMAC) address tag.
- Phone normaliser `normaliseIndianMobile`: +91, `[6-9]\d{9}`.
- Passkeys through `@simplewebauthn` 14: platform authenticator, userVerification required, single-use in-process challenges, counter-must-rise, RP origin bound to `PUBLIC_ORIGIN`.
- First owner: `AKHARA_OWNER_SETUP_KEY` (24 or more characters) entered at `/signin?setup=1`, consumed once, audited by keyed fingerprint.
- Session: cookie `akhara_session` = `<tenant>.<43-char token>.<hmac signature>` (shape regex in `constants.ts`), httpOnly, sameSite lax, Secure on https; only the token's SHA-256 is stored; 30-day expiry; last-seen written at most once per 60 seconds; device list with revoke at `/settings/security`.
- Modes (`AKHARA_AUTH`): `demo` (default, anyone acts as owner and may switch staff) or `required` (middleware wall; `isConsolePath` treats everything non-public as protected; open prefixes `/signin`, `/m`, `/kiosk`, `/g`, `/_next`, `/fonts`, `/icons`; `safeNextPath` guards open redirects). Middleware runs on the nodejs runtime.

Authorisation (`src/modules/tenancy`, `src/lib/permission-preset.ts`, `src/server/action.ts`):

- 30 permissions such as `members:read`; `ROLE_MATRIX` over five roles (owner, branch_manager, front_desk, trainer, accountant); `PERMISSION_CLASS` maps read/create/update/delete to ChangeKind view/add/edit/delete.
- Five presets (full, no_delete, add_only, edit_only, view_only) only narrow.
- Custom roles (max 12 per tenant, stored in tenant settings) only narrow from a base role and never from owner.
- `allowed(subject, permission, kind)` = `roleHolds(subject, permission) && presetAllows(presetOf(subject), kind)` is the one check. `can()` exists for the matrix screen only; `call-sites.test.ts` fails the build if app or server code calls `can()` or `assertCan()`.
- Navigation, command palette and per-page refusal share `DESTINATION_RULES` (`src/components/shell/navAccess.ts`); `/api/search` filters each hit through `allowed()`; per-person report visibility uses `reportKeys`.

Non-staff surfaces:

- Member portal `/m/<token>`: HMAC of the member id, no login, re-verified on every call.
- Kiosk `/kiosk/<token>`: signed device id (payload `kiosk:<id>`), hash stored. Poster check-in uses a different purpose string (`kiosk-poster:<id>`), needs the member code plus the last 4 phone digits and answers only "Checked in" or "see the desk".
- Public branch page `/g/<slug>` and enquiry form (honeypot, zod, per-address, per-phone and per-page windows).

Secret policy (`src/lib/link-secret.ts`, `src/server/auth/secret.ts`, `src/modules/access/snapshot-secret.ts`): a missing or short (under 32 character) secret in production becomes a per-process random key with a boot warning (sessions and links die on restart); for `EDGE_SNAPSHOT_SECRET` there is no random fallback and snapshots are simply not signed; a retired public development default is rejected in production. Warnings are emitted from `src/instrumentation.ts` and `src/server/auth/startup.ts`.

Consent and privacy (`src/modules/consent`): append-only ledger with a per-member `sequence`, a purpose registry (never bundled) with withdrawal effects, versioned immutable notices per language (2026.1, 2026.2, 2026.3), a rule that an entry requires a published notice, a degradation rule (withdrawing biometric consent issues a QR credential before revoking the biometric one), a 24-hour cessation window and DPDP rights requests (30 days, grievance 7 days).

## Integrations

Everything below is a seam, not a live connection.

| Integration | Where | State |
| --- | --- | --- |
| WhatsApp and SMS gateways | `src/server/auth/gateway.ts`, `transport.ts` | Contract: POST `{channel, to, text, category:"transactional"}`, Bearer token, 8 second timeout, `redirect:'error'`, https or loopback http only. Env `WHATSAPP_GATEWAY_URL/TOKEN`, `SMS_GATEWAY_URL/TOKEN`. Unit tested, never connected. |
| Razorpay (mandates, debits, refunds, webhooks) | `src/modules/payments/razorpay.ts`, `rail.ts` | Adapter with injected transport and a simulated aggregator; HMAC webhook verification and event-id dedupe exist but there is no webhook route and no credentials. |
| Tally | `src/modules/billing/tally.ts` | XML and CSV voucher builder. |
| GST e-invoice (IRP) | `src/modules/billing/einvoice.ts` | JSON payload builder only; no submission. |
| Railway | `scripts/*.js` | GraphQL v2 helper scripts; contain a committed token. |
| Browser BarcodeDetector | `src/components/kiosk/QrScanner.tsx` | QR scan with no library. |
| Playwright Chromium | `scripts/make-app-icons.mjs` | Renders PWA icons. |

No Sentry, OpenTelemetry, analytics, email, storage or search service is wired.

## Background work

- `src/instrumentation.ts` `register()` starts a 60-second `setInterval` guarded by a `globalThis` Symbol and a `running` flag and `unref()`'d. Each tick calls `runScheduledWork` (`src/app/actions/broadcasts-scheduler.ts`) and `runDueOwnerSummaries` (`src/server/owner-summary.ts`). `AKHARA_SCHEDULER=off` disables it; `AUTOMATIONS_DAILY_AT=HH:MM` (IST) sets the daily time. Single process only; no external queue and no cron.
- Durable debit queue (`src/modules/payments/queue.ts`): rows, backoff 5 minutes doubling to a 240 minute cap, 6 attempts, then a dead letter that raises a staff task.
- Billing run (`billingRun.ts`, 1,157 lines): ordered gates, idempotent per (membershipId, billingPeriod), designed for 5,000 memberships in under 10 minutes by indexing tables once.
- Broadcast scheduler: acts as the scheduling person with their preset still checked; the tick uses a system session.
- Edge agent (`edge/agent`): verifies the HMAC-signed policy snapshot on every punch, fails closed, uploads at-least-once with deterministic event ids and a JSONL queue with acks and compaction.

## AI and LLM usage

None at runtime. No Anthropic, OpenAI, Bedrock, Sarvam or Gemini SDK or call exists in `src`. What exists is the boundary for when one is added:

- `src/modules/ai/guardrails.ts` (176 lines, 19 tests): `checkOutbound` never-do list (medical_advice, refund_promise, guaranteed_result, data_deletion_promise, credential_request), `checkNumericClaims` (every rupee figure must appear in this turn's ground truth) and `checkDateClaims`. It also runs on templated messages.
- `src/modules/conversations/intent.ts`: deterministic multilingual router (English, Devanagari, Hinglish); out-of-scope first; no match means handoff.
- Feature flag `ai_conversation` defaults to false and `reply-mode.ts` makes the flag the single source of truth.
- `retention/templates.ts` has `COPY_RULES` and a once-per-variant approval gate; `retention/neverDo.ts` is the shared rule list.
- `conversations/outbound.ts`: guardrail, opt-out (STOP), marketing consent, rolling 30-day cap (default 8; transactional exempt), then write to the member's thread. `delivery.ts` `messagesCarried()` is false, so the UI says "Recorded for N".

## Deploy and operations

- Deploy target is inferred as Railway only from six helper scripts calling `backboard.railway.com/graphql/v2` (`serviceInstanceRedeploy`, deployments query, `buildLogs`, `serviceDomainCreate`, a probe query). Each script duplicates its own `sendGraphQL`.
- Missing: Dockerfile, `railway.json`, vercel config, CI, health endpoint, logging library, error tracking, migrations runner. Logging is `console.warn` and `console.error` (eslint allows only those).
- Build side-by-side with `NEXT_DIST_DIR` so a rebuild does not take down the server being served. `tsconfig.json` still lists stale `.next-rc2`, `.next-rc3`, `.next-verify` type dirs.
- PWA: `src/app/manifest.ts`, a per-member manifest route (`Cache-Control: private, no-store`), `scripts/make-app-icons.mjs`; no service worker by design.
- Restart behaviour: data, sessions, rate limits, passkey challenges and the once-only setup key are all in memory, so every restart resets them.

Environment variable names (values never recorded; `.env.example` has empty values):

| Name | Purpose |
| --- | --- |
| `AKHARA_AUTH` | `demo` (default) or `required` |
| `AKHARA_AUTH_SHOW_CODE` | show the OTP on screen (demo and e2e only) |
| `AKHARA_OWNER_SETUP_KEY` | one-time first-owner key (24+ characters) |
| `AUTH_SECRET` | keys OTP hashes and session signatures |
| `PORTAL_LINK_SECRET` | signs member portal links |
| `KIOSK_LINK_SECRET` | signs kiosk device tokens |
| `EDGE_SNAPSHOT_SECRET` | signs door policy snapshots (no fallback) |
| `PUBLIC_ORIGIN` | origin for bearer links and WebAuthn |
| `WHATSAPP_GATEWAY_URL`, `WHATSAPP_GATEWAY_TOKEN` | WhatsApp gateway |
| `SMS_GATEWAY_URL`, `SMS_GATEWAY_TOKEN` | SMS gateway |
| `TRUSTED_PROXY_HOPS` | which X-Forwarded-For entry is the client |
| `AKHARA_SCHEDULER` | `off` disables the tick |
| `AUTOMATIONS_DAILY_AT` | daily automation time, HH:MM IST |
| `DATABASE_URL` | read only by drizzle-kit |
| `NEXT_DIST_DIR` | alternate build directory |
| `NODE_ENV`, `NEXT_RUNTIME` | runtime mode checks |
| `PLAYWRIGHT_BASE_URL`, `PLAYWRIGHT_CHROMIUM_PATH`, `AUTH_REQUIRED_URL`, `AUTH_SETUP_URL`, `AUTH_SETUP_KEY`, `AUTH_E2E_PORT`, `CI` | test only |

## Testing

- Vitest 2.1.9: `vitest.config.ts` includes `src/**/*.test.ts(x)` and `drizzle/**/*.test.ts`, aliases `@`, stubs `server-only` with `test/server-only-stub.ts`. 240 files, about 2,646 cases (COMPETITIVE_COVERAGE.md recorded 239 files and 2,776 tests on 2026-10-20).
- Per-folder files/cases: membership 25/303, access 17/236, billing 15/134, server/auth 8/136, training 10/122, finance 9/119, broadcasts 10/114, reporting 8/88, tenancy 8/82, enquiries 9/75, payroll 5/69, scheduling 6/68, payments 4/62, retention 6/60, portability 5/52, inventory 4/51, mandate 5/49, consent 5/47, lib 9/43, dashboard 5/38, app/g 4/38, conversations 4/35, leakage 2/30, referrals 2/22, ai 1/19, summary 2/18, checklist 1/15, server/db 1/14, commission 1/10, drizzle parity 1/20.
- Source-reading architecture tests: `call-sites.test.ts`, `export.test.ts`, `gates.test.ts`, `nav-pages.test.ts`, `shell-access.test.tsx`, `parity.test.ts`.
- Playwright 1.62.1: 21 specs; `accessibility.spec.ts` runs axe over about 60 routes in both themes; `design-system.spec.ts` enforces DESIGN.md. `playwright.config.ts` starts no dev server when `PLAYWRIGHT_BASE_URL` is set; CI uses 2 retries and 1 worker.
- `scripts/e2e-auth.sh` starts three fresh servers (demo; required with show-code; required with setup key) with random secrets.
- Traceability: `scripts/traceability.js` regenerates `docs/TRACEABILITY.md` from `FR-<n>` ids in test titles; `--check` (npm run check:fr) fails if any P0 FR lacks a test. 81 FRs (P0 48, P1 30, P2 3); five lack a test reference (FR-35, 49, 73, 74, 75; FR-74 and 75, the yield forecast, are not built).
- Gaps: no test has run against real Postgres or a real gateway or payment aggregator; no CI runs any of this. Nothing was executed in this survey.

## Conventions and rules

- Money: integer paise (`bigint`), `allocate()` for any split, `// zero-float-allow: <reason>` as the only escape, INR formatted with Indian grouping.
- One permission check (`allowed`) and one wrapper (`action`) for every mutation.
- Modules are pure functions of (data, now); anything time-dependent takes `now`.
- Keep rule lists in one file (`neverDo.ts`, `permissions.ts`); duplicate lists drift.
- A feature flag is the single source of truth for what the UI claims.
- Be honest in UI copy ("Recorded for N" vs "Sent to N"); return `not_measured` instead of zero.
- Product timezone is fixed-offset IST arithmetic, never `Date.getHours()`.
- Every invariant gets an "Enforced by" test or lint (ARCHITECTURE.md I1-I17).
- ESLint: `eqeqeq`, `no-console` (warn and error allowed), unused vars must start with `_`.
- Docs vocabulary: README env table, COMPETITIVE_COVERAGE status key (Have / Partial / Not built / Skip), `progress.md` status table, PRODUCT.md in impeccable product-schema 1.
- Dev agents: four `.claude/agents/impeccable-*` agents, 15 skills (impeccable v4.1.2, Apache-2.0, 163 files; 13 taste skills from Leonxlnx/taste-skill pinned in `skills-lock.json` with computedHash), `.impeccable/surfaces/{console,landing}.md`.

## Hard-won lessons

1. Compact money format: truncating 11,09,042.55 printed 11L and 99,95,000 printed 100L because the unit was chosen before rounding; round with mulDivRound first, then promote with CRORE_PROMOTION_PAISE and LAKH_PROMOTION_PAISE.
2. Date.getHours() depends on the server timezone (UTC on hosts, IST on dev machines) and put evening classes in the afternoon, a 5.5 hour error; compute minutesOfDay in the product timezone with fixed-offset arithmetic.
3. Two never-do rule lists drifted with different ids so three named rules could never fail on the approval screen; keep one definition with no imports (retention/neverDo.ts).
4. The Inbox derived its reply-mode badge from message data and contradicted Settings; make the ai_conversation flag the only source of truth (reply-mode.ts).
5. The billing preview counted debits the run would refuse; make the preview reuse the run's own helpers and add a test that runs the real run over the whole seeded gym and compares.
6. Report presets disagreed (this month ran to the 31st and drew empty bars; this FY stopped at today); every preset now stops at today except dues (wholeMonth).
7. A palette redesign produced 632 axe contrast failures on 18 routes that looked fine in screenshots; run axe on rendered pages in both themes in e2e.
8. Rebuilding into .next while serving takes the server down mid-request, hence NEXT_DIST_DIR side-by-side builds; with a named PLAYWRIGHT_BASE_URL do not start a dev server at all.
9. Sign-in e2e cannot run twice against the same servers (in-memory limits and the once-only setup key), so scripts/e2e-auth.sh starts three fresh servers per run.
10. e2e defects to avoid: assuming the first roster row is on page 1, sending one invoice 8 times and tripping a 10 minute repeat guard, and reading shared inventory stock (flaked 3 vs 9); make tests own their data.
11. Screen-reader-only text in a table slid a phone page 16px sideways, and extra headings in a panel broke a messaging suite that counts headings.
12. A default secret written in source is public, so reject the retired default in production; a random per-process key is right for links and sessions but wrong for snapshots (it would sign what no agent can verify), so leave snapshots unsigned and say so in the console.
13. Phone numbers are not identity in India (shared handsets, recycled numbers): never merge on a phone match; findMembersByPhone returns everyone.
14. Do not give a per-number wrong-try budget (a stranger could lock the person out); bound guessing with the send limit and per-code attempts.
15. Make unknown-number responses indistinguishable: same words and limits, a decoy code in demo, passkey decoy credentials, timing-equalised hashing, and do not await the send.
16. Never build bearer links from the request Host header; use PUBLIC_ORIGIN only.
17. middleware.ts must run on the nodejs runtime because instrumentation.ts imports node:crypto and an edge middleware would compile it for the edge.
18. A simulated payment aggregator must honour idempotency keys or tests hide double charging; map unknown aggregator reasons to a retryable technical_decline since being wrong that way is cheaper.
19. Waitlists should take credits at join (not promotion) so promotion cannot fail halfway; compact positions; keep a cancelled booking's number as a demand signal.
20. Dedupe work-queue tasks by dedupeKey and escalate in place or the queue stops being read; index tables once per run to avoid quadratic scans in bulk jobs.
21. A consent ledger needs a per-member sequence because several writes can share one millisecond timestamp.
22. Tally sign convention: a negative amount is a debit, so store credit notes as negative amounts and one expression is correct for both.
23. Helvetica has no rupee sign: draw it as a vector mark, free-text rupee prints as 'Rs.', non-Latin-1 prints '?' and Devanagari does not render in the PDF without an embedded font.
24. A guardrail that only runs when inference is enabled is a guardrail nobody tested, so run it on templated messages as well.
25. Omit the service worker deliberately: an offline copy of a signed-in page is a risk.
26. Be honest in the UI while no sender exists: 'Recorded for N' rather than 'Sent to N' (messagesCarried() is false).
27. Return not_measured with a reason from a metric rather than a fabricated zero.
28. A source-reading test is a cheap, effective way to enforce architecture (no can() call sites, no account-standing check in export, every page has a nav rule).
29. Dead dependencies and doc drift accumulate when the runtime is in-memory: @sentry/nextjs, @opentelemetry/api and postgres are declared but unused, and ARCHITECTURE.md names a seedTestDatabase() that does not exist.

## Module inventory

74 modules. Scores: reuse = usefulness in a different future app; maturity = tests plus production evidence plus documented lessons (no module here has production evidence, so 5 means a heavily tested, domain-free unit); coupling = entanglement with this repo; effort S = hours, M = a day, L = several days. Full path lists are in the notes and in `platform.json`.

| id | category | paths | reuse | maturity | coupling | effort |
| --- | --- | --- | --- | --- | --- | --- |
| money-engine-paise | payments-billing | `src/lib/money.ts`<br>`src/lib/money.test.ts`<br>`src/modules/billing/money.test.ts` | 5 | 5 | low | S |
| zero-float-money-lint | testing-qa | `scripts/check-zero-float.js`<br>`package.json` | 4 | 4 | low | S |
| gst-invoicing-core | payments-billing | `src/modules/billing/invoice.ts`<br>`src/modules/billing/pricing.ts`<br>`src/modules/billing/proration.ts`<br>(+7 more) | 4 | 4 | medium | L |
| invoice-pdf-renderer | documents-pdf-export | `src/modules/billing/invoice-pdf.ts`<br>`src/modules/billing/pdf-text.ts`<br>`src/modules/billing/invoice-document.ts` | 4 | 4 | medium | M |
| tally-einvoice-export | third-party-integrations | `src/modules/billing/tally.ts`<br>`src/modules/billing/einvoice.ts`<br>`src/modules/billing/tally.test.ts`<br>(+1 more) | 3 | 3 | medium | M |
| payment-rail-adapter | third-party-integrations | `src/modules/payments/rail.ts`<br>`src/modules/payments/razorpay.ts`<br>`src/modules/payments/stub.ts`<br>(+2 more) | 4 | 3 | medium | M |
| durable-retry-queue | jobs-queues-cron | `src/modules/payments/queue.ts`<br>`src/modules/payments/queue.test.ts` | 4 | 4 | medium | M |
| exception-task-queue | jobs-queues-cron | `src/modules/payments/tasks.ts`<br>`src/server/db/types.ts` | 4 | 4 | medium | S |
| recurring-billing-run-engine | payments-billing | `src/modules/payments/billingRun.ts`<br>`src/modules/payments/predebit.ts`<br>`src/modules/billing/run-preview.ts`<br>(+1 more) | 3 | 4 | high | L |
| mandate-health-headroom | payments-billing | `src/modules/mandate/health.ts`<br>`src/modules/mandate/headroom.ts`<br>`src/modules/mandate/forecast.ts`<br>(+5 more) | 2 | 4 | high | L |
| tenant-scoped-store | database-data | `src/server/db/store.ts`<br>`src/server/db/index.ts`<br>`src/server/db/types.ts`<br>(+3 more) | 5 | 4 | medium | M |
| postgres-rls-migration-kit | database-data | `drizzle/0001_rls.sql`<br>`drizzle/schema.ts`<br>`drizzle/parity.test.ts`<br>(+2 more) | 5 | 3 | medium | M |
| append-only-ledger-guard | database-data | `src/server/db/store.ts`<br>`drizzle/0001_rls.sql` | 5 | 4 | low | S |
| audit-hash-chain-log | observability-security | `src/server/db/store.ts`<br>`src/server/db/types.ts`<br>`drizzle/schema.ts` | 5 | 4 | low | S |
| gapless-document-numbering | database-data | `drizzle/0001_rls.sql`<br>`src/lib/sale.ts`<br>`src/modules/billing/invoice.ts` | 4 | 3 | medium | S |
| feature-flags-tenant-settings | admin-console | `src/server/db/types.ts`<br>`src/modules/conversations/reply-mode.ts` | 4 | 4 | medium | S |
| portable-export-import-bundle | database-data | `src/modules/portability/export.ts`<br>`src/modules/portability/import.ts`<br>`src/modules/portability/schema.ts`<br>(+9 more) | 4 | 4 | medium | L |
| csv-rfc4180-formula-safe | documents-pdf-export | `src/modules/portability/csv.ts`<br>`src/modules/portability/csv.test.ts` | 5 | 4 | low | S |
| seeded-demo-dataset-generator | testing-qa | `src/server/seed.ts`<br>`src/server/seed-daily.ts`<br>`src/server/db/seed-catalogue.ts`<br>(+3 more) | 3 | 4 | high | M |
| rbac-permission-matrix | rbac-tenancy | `src/modules/tenancy/permissions.ts`<br>`src/modules/tenancy/access.ts`<br>`src/modules/tenancy/gates.ts`<br>(+6 more) | 5 | 5 | medium | M |
| custom-roles-narrowing | rbac-tenancy | `src/modules/tenancy/custom-roles.ts`<br>`src/modules/tenancy/custom-roles.test.ts`<br>`src/modules/tenancy/staff-access.actions.test.ts`<br>(+2 more) | 4 | 4 | medium | S |
| server-action-wrapper | rbac-tenancy | `src/server/action.ts`<br>`src/server/session.ts`<br>`src/app/actions/auth.test.ts`<br>(+1 more) | 5 | 4 | medium | S |
| nav-access-and-search-filter | rbac-tenancy | `src/components/shell/navAccess.ts`<br>`src/components/shell/nav-pages.test.ts`<br>`src/components/shell/shell-access.test.tsx`<br>(+2 more) | 4 | 4 | medium | M |
| auth-wall-middleware | auth-identity | `src/middleware.ts`<br>`src/server/auth/constants.ts`<br>`src/server/auth/mode.ts` | 5 | 4 | low | S |
| staff-otp-signin | auth-identity | `src/server/auth/otp.ts`<br>`src/server/auth/otp-flow.ts`<br>`src/server/auth/phone.ts`<br>(+6 more) | 5 | 4 | medium | M |
| webauthn-passkeys | auth-identity | `src/server/auth/passkeys.ts`<br>`src/server/auth/challenges.ts`<br>`src/server/auth/webauthn-config.ts`<br>(+1 more) | 5 | 4 | medium | M |
| session-cookie-and-device-list | auth-identity | `src/server/auth/sessions.ts`<br>`src/server/auth/cookie.ts`<br>`src/server/auth/device.ts`<br>(+6 more) | 5 | 4 | medium | M |
| owner-setup-key-bootstrap | auth-identity | `src/server/auth/setup-key.ts`<br>`src/server/auth/setup-key.test.ts` | 4 | 4 | low | S |
| secret-resolution-policy | observability-security | `src/lib/link-secret.ts`<br>`src/server/auth/secret.ts`<br>`src/modules/access/snapshot-secret.ts`<br>(+5 more) | 5 | 4 | low | S |
| signed-link-access | auth-identity | `src/lib/kiosk-token.ts`<br>`src/lib/staff-session.ts`<br>`src/server/portal.ts`<br>(+7 more) | 4 | 4 | medium | M |
| sliding-window-rate-limiter | observability-security | `src/server/auth/rate-limit.ts`<br>`src/app/g/_lib/rate-store.ts`<br>`src/server/auth/rules.test.ts` | 5 | 4 | low | S |
| public-enquiry-form-guard | forms-validation | `src/app/actions/website-enquiry.ts`<br>`src/app/g/_lib/enquiry.ts`<br>`src/app/g/_lib/rate-store.ts`<br>(+5 more) | 4 | 4 | medium | M |
| whatsapp-sms-gateway-transport | third-party-integrations | `src/server/auth/gateway.ts`<br>`src/server/auth/transport.ts`<br>`src/server/auth/gateway.test.ts` | 5 | 3 | low | S |
| outbound-message-guard | messaging-notifications | `src/modules/conversations/outbound.ts`<br>`src/modules/conversations/cap.ts`<br>`src/modules/conversations/optout.ts`<br>(+4 more) | 4 | 4 | medium | M |
| llm-grounding-guardrail | ai-llm | `src/modules/ai/guardrails.ts`<br>`src/modules/ai/guardrails.test.ts`<br>`src/modules/retention/neverDo.ts` | 4 | 3 | low | S |
| deterministic-intent-router | ai-llm | `src/modules/conversations/intent.ts`<br>`src/modules/conversations/reply-mode.ts`<br>`src/modules/conversations/intent.test.ts`<br>(+1 more) | 3 | 3 | medium | S |
| message-template-approval-gate | messaging-notifications | `src/modules/retention/templates.ts`<br>`src/modules/broadcasts/templates.ts`<br>`src/modules/broadcasts/variables.ts`<br>(+4 more) | 4 | 4 | medium | M |
| broadcast-automation-engine | messaging-notifications | `src/modules/broadcasts/audience.ts`<br>`src/modules/broadcasts/automations.ts`<br>`src/modules/broadcasts/scheduler.ts`<br>(+5 more) | 4 | 4 | high | L |
| owner-morning-summary | messaging-notifications | `src/modules/summary/owner-summary.ts`<br>`src/modules/summary/settings.ts`<br>`src/server/owner-summary.ts`<br>(+4 more) | 3 | 4 | medium | M |
| consent-ledger | observability-security | `src/modules/consent/ledger.ts`<br>`src/modules/consent/purposes.ts`<br>`src/modules/consent/notices.ts`<br>(+3 more) | 4 | 4 | medium | M |
| data-rights-requests | observability-security | `src/modules/consent/rights.ts`<br>`src/modules/consent/rights.test.ts` | 4 | 3 | medium | S |
| in-process-scheduler-tick | jobs-queues-cron | `src/instrumentation.ts`<br>`src/instrumentation.test.ts`<br>`src/app/actions/broadcasts-scheduler.ts` | 4 | 3 | low | S |
| offline-edge-agent | realtime-sync | `edge/agent/agent.ts`<br>`edge/agent/queue.ts`<br>`src/modules/access/snapshot.ts`<br>(+5 more) | 3 | 3 | high | L |
| jsonl-ack-queue | jobs-queues-cron | `edge/agent/queue.ts`<br>`src/modules/access/agent.test.ts` | 3 | 3 | low | S |
| qr-encoder-zero-dep | other | `src/modules/access/qr.ts`<br>`src/modules/access/qr.test.ts` | 4 | 4 | low | S |
| rotating-credential-and-pin-store | auth-identity | `src/modules/access/credentials.ts`<br>`src/modules/access/credentials.test.ts` | 3 | 3 | medium | S |
| door-access-decision-engine | domain-vertical | `src/modules/access/policy.ts`<br>`src/modules/access/attendance.ts`<br>`src/modules/access/desk.ts`<br>(+8 more) | 2 | 4 | high | L |
| metric-registry-and-reports | analytics-reporting | `src/modules/reporting/metrics.ts`<br>`src/modules/reporting/views.ts`<br>`src/modules/reporting/reports/catalogue.ts`<br>(+7 more) | 4 | 4 | medium | L |
| holdout-lift-attribution | analytics-reporting | `src/modules/retention/cohort.ts`<br>`src/modules/retention/attribution.ts`<br>`src/modules/retention/outcomes.ts`<br>(+5 more) | 4 | 3 | medium | M |
| churn-risk-decision-stumps | analytics-reporting | `src/modules/retention/risk.ts`<br>`src/modules/retention/risk.test.ts`<br>`src/modules/retention/view.test.ts` | 3 | 3 | medium | M |
| leakage-reconciliation | domain-vertical | `src/modules/leakage/ledger.ts`<br>`src/modules/leakage/reconcile.ts`<br>`src/modules/leakage/quantify.ts`<br>(+3 more) | 2 | 3 | high | M |
| commission-rules-engine | domain-vertical | `src/modules/commission/rules.ts`<br>`src/modules/commission/evaluate.ts` | 3 | 2 | medium | M |
| ist-date-utils | other | `src/lib/dates.ts`<br>`src/lib/dates.test.ts`<br>`src/modules/dashboard/ist.ts`<br>(+1 more) | 4 | 4 | low | S |
| membership-lifecycle-state-machine | domain-vertical | `src/modules/membership/stateMachine.ts`<br>`src/modules/membership/enrolment.ts`<br>`src/modules/membership/grouping.ts`<br>(+5 more) | 2 | 5 | high | L |
| discount-approval-policy | domain-vertical | `src/lib/discount-approval.ts`<br>`src/lib/discount-approval.test.ts`<br>`src/modules/finance/discount-policy.ts`<br>(+3 more) | 3 | 4 | medium | S |
| cash-close-pnl-budgets | domain-vertical | `src/modules/finance/cash-close.ts`<br>`src/modules/finance/cash-count.ts`<br>`src/modules/finance/pnl.ts`<br>(+4 more) | 2 | 4 | high | M |
| pos-inventory-stock-ledger | domain-vertical | `src/modules/inventory/ledger.ts`<br>`src/modules/inventory/pos.ts`<br>`src/modules/inventory/cart.ts`<br>(+4 more) | 3 | 4 | high | L |
| class-scheduling-waitlist | domain-vertical | `src/modules/scheduling/classes.ts`<br>`src/modules/scheduling/booking.ts`<br>`src/modules/scheduling/calendar.ts`<br>(+3 more) | 3 | 4 | high | L |
| payroll-engine | domain-vertical | `src/modules/payroll/compute.ts`<br>`src/modules/payroll/run.ts`<br>`src/modules/payroll/attendance.ts`<br>(+3 more) | 2 | 3 | high | M |
| lead-crm-followups | domain-vertical | `src/modules/enquiries/leads.ts`<br>`src/modules/enquiries/followups.ts`<br>`src/modules/enquiries/duplicates.ts`<br>(+6 more) | 3 | 3 | high | M |
| referral-loyalty-ledger | domain-vertical | `src/modules/referrals/apply.ts`<br>`src/modules/referrals/rewards.ts` | 2 | 3 | medium | S |
| training-plans-library | domain-vertical | `src/modules/training/library.ts`<br>`src/modules/training/workout.ts`<br>`src/modules/training/diet.ts`<br>(+5 more) | 1 | 3 | high | M |
| daily-checklist | domain-vertical | `src/modules/checklist/checklist.ts`<br>`src/modules/checklist/limits.ts` | 3 | 3 | medium | S |
| dashboard-figures | domain-vertical | `src/modules/dashboard/figures.ts`<br>`src/modules/dashboard/birthdays.ts`<br>`src/modules/dashboard/expiry.ts`<br>(+1 more) | 2 | 3 | high | M |
| pwa-manifest-no-service-worker | app-shell-desktop-mobile | `src/app/manifest.ts`<br>`src/app/m/[token]/manifest.webmanifest/route.ts`<br>`src/components/shell/appIdentity.ts`<br>(+1 more) | 4 | 4 | low | S |
| view-model-layer | layout-page-template | `src/server/views`<br>`docs/ARCHITECTURE.md` | 4 | 4 | medium | M |
| browser-barcode-scanner | ui-component | `src/components/kiosk/QrScanner.tsx` | 3 | 2 | low | S |
| traceability-requirements-check | dev-process-agents | `scripts/traceability.js`<br>`docs/requirements.json`<br>`docs/TRACEABILITY.md` | 4 | 4 | low | S |
| source-reading-invariant-tests | testing-qa | `src/modules/tenancy/call-sites.test.ts`<br>`src/modules/portability/export.test.ts`<br>`src/modules/tenancy/gates.test.ts`<br>(+3 more) | 5 | 5 | low | S |
| playwright-e2e-axe-suite | testing-qa | `playwright.config.ts`<br>`e2e/accessibility.spec.ts`<br>`e2e/design-system.spec.ts`<br>(+3 more) | 5 | 5 | medium | M |
| vitest-quality-gate-config | testing-qa | `vitest.config.ts`<br>`test/server-only-stub.ts`<br>`eslint.config.mjs`<br>(+2 more) | 5 | 5 | low | S |
| railway-deploy-api-scripts | devops-deploy | `scripts/trigger-deploy.js`<br>`scripts/check-deploy-status.js`<br>`scripts/poll-status.js`<br>(+3 more) | 2 | 2 | medium | S |
| agent-and-skill-setup | dev-process-agents | `.claude/agents`<br>`.claude/skills`<br>`skills-lock.json`<br>(+3 more) | 4 | 3 | low | S |
| project-constitution-docs | dev-process-agents | `gemini.md`<br>`docs/ARCHITECTURE.md`<br>`README.md`<br>(+3 more) | 5 | 4 | low | S |

## Module notes

Each entry: interface, external deps and env var names, what to parameterise, gotchas, tests that exist.

### money-engine-paise - Paise money engine (bigint, allocation, GST, INR formatting)

All money is bigint paise. Provides largest-remainder allocate(), half-up mulDivRound, day and plan-change proration, versioned GST splitting (SAC 999723, 500 bp), inclusive-price back-out, interstate detection, Indian-grouped formatINR with lakh/crore compaction, and rupee-string parsing. Zero dependencies.

- Paths: `src/lib/money.ts`, `src/lib/money.test.ts`, `src/modules/billing/money.test.ts`
- Interface: allocate, mulDivRound, prorateDays, proratePlanChange, splitGst, gstFromInclusive, isInterstate, TAX_RATE_VERSIONS, formatINR (+compact), paiseFromRupeeString, toDecimalString, CRORE_PROMOTION_PAISE, LAKH_PROMOTION_PAISE
- External deps and env vars: none
- Parameterise: Move currency symbol, digit grouping and the GST/SAC constants behind a TaxRegime/Locale object so a non-India app can supply its own; keep allocate/mulDivRound/proration as-is.
- Gotchas: Choose the compact unit only after rounding (99,95,000 must not print 100L). bigint cannot go through JSON, so view models pass paise as a string. mulDivRound rounds half away from zero, which matters for negative credit-note amounts.
- Tests that exist: src/lib/money.test.ts and src/modules/billing/money.test.ts; the compact-format rounding bug and its fix are documented in code comments; wired into npm test via the zero-float lint.

### zero-float-money-lint - Zero-float money lint

A 111-line Node script that scans src, edge and drizzle for float operations on lines containing money tokens, with a per-line escape hatch '// zero-float-allow: <reason>'. It is the first step of npm test.

- Paths: `scripts/check-zero-float.js`, `package.json`
- Interface: npm run check:money; escape comment 'zero-float-allow: <reason>'
- External deps and env vars: none
- Parameterise: Make the money-token list, scanned directories and the allow marker configurable (a small JSON config).
- Gotchas: It is a line heuristic on money tokens, so it can miss a float on a line with no token and can flag harmless lines; use the allow comment with a reason rather than weakening the pattern.
- Tests that exist: Runs on every npm test and npm run verify; no dedicated unit test of the script was seen.

### gst-invoicing-core - GST invoicing core (numbering, credit notes, place of supply, notes frozen at issue)

Issues financial-year-numbered tax invoices (AKH/2026-27/000123) and a separate credit-note series with negative amounts, freezes issued documents with Object.freeze, derives CGST/SGST vs IGST from place of supply (PlaceOfSupplyMismatchError), writes amounts in words and freezes notes at issue time.

- Paths: `src/modules/billing/invoice.ts`, `src/modules/billing/pricing.ts`, `src/modules/billing/proration.ts`, `src/modules/billing/place-of-supply.ts`, `src/modules/billing/gst-states.ts`, `src/modules/billing/amount-words.ts`, `src/modules/billing/invoice-notes.ts`, `src/modules/billing/carry.ts`, `src/modules/billing/receipts.ts`, `src/modules/billing/errors.ts`
- Interface: invoice.ts issue/credit-note builders and series numbering; place-of-supply resolver; amount-words; receipts
- External deps and env vars: none
- Parameterise: Series prefix, financial-year start, seller GSTIN/state, SAC/HSN code and line-item shape; pricing.ts is membership-specific (tax-inclusive plan prices backed out of gross, family and corporate payers, add-on plans on one invoice, statutory rate from TAX_RATE_VERSIONS beating the plan's configured rate).
- Gotchas: The statutory rate (TAX_RATE_VERSIONS) beats the plan's configured rate and the invoice carries a note when they disagree. A place-of-supply mismatch throws. Issued documents are frozen and Postgres makes invoices immutable; numbering must stay gapless per financial year.
- Tests that exist: src/modules/billing has 15 test files and 134 cases (invoice, pricing, proration, place-of-supply, gst-states, amount-words, invoice-notes, receipts).

### invoice-pdf-renderer - Deterministic invoice PDF renderer (pdf-lib)

A4 invoice and credit-note PDFs in Helvetica, deterministic output, a vector-drawn rupee mark and a drawable() sanitiser for text the font cannot encode.

- Paths: `src/modules/billing/invoice-pdf.ts`, `src/modules/billing/pdf-text.ts`, `src/modules/billing/invoice-document.ts`
- Interface: invoice-pdf.ts renders an InvoiceDocument to PDF bytes; pdf-text.ts sanitises and wraps text
- External deps and env vars: pdf-lib 1.17.1 (pinned)
- Parameterise: Letterhead, fonts (embed a Unicode font to get Devanagari), seller block and column layout; keep drawable() fallback.
- Gotchas: Helvetica has no rupee sign (drawn as a vector mark); a rupee sign in free text prints 'Rs.'; characters outside Latin-1 print '?'; Devanagari does not render without an embedded font. pdf-lib is pinned at 1.17.1.
- Tests that exist: src/modules/billing/invoice-pdf.test.ts and invoice-document.test.ts.

### tally-einvoice-export - Tally voucher export and GST e-invoice (IRP) payload builder

Builds Tally XML and CSV vouchers (negative amount = debit, so negative credit notes need no special case) and an IRP-shaped e-invoice JSON payload. No network call is made; the 5 crore turnover threshold and the 16-character document-number cap are assumptions in code.

- Paths: `src/modules/billing/tally.ts`, `src/modules/billing/einvoice.ts`, `src/modules/billing/tally.test.ts`, `src/modules/billing/einvoice.test.ts`
- Interface: tally.ts voucher builders; einvoice.ts payload builder
- External deps and env vars: none
- Parameterise: Ledger names, voucher types, threshold, document-number rule; add IRP submission and signed-QR handling separately.
- Gotchas: Sign convention: a negative amount is a debit, so credit notes stored negative work with one expression. The IRP document number is capped at 16 characters and the 5 crore threshold is an assumption in code. Nothing is submitted to an IRP.
- Tests that exist: Unit tests exist; payload never submitted to a real IRP.

### payment-rail-adapter - Payment rail interface plus Razorpay adapter with simulated aggregator

PaymentRail interface (createMandate, verifyMandate, revokeMandate, executeDebit, refund, synchronous parseWebhook) with a closed RailFailureReason set mapped to retry/stop/requeue dispositions; RailUnreachableError means requeue, not dunning. The Razorpay adapter takes an injected transport, honours idempotency keys in a simulated aggregator, maps NACH return codes and verifies HMAC webhooks with event-id dedupe.

- Paths: `src/modules/payments/rail.ts`, `src/modules/payments/razorpay.ts`, `src/modules/payments/stub.ts`, `src/modules/payments/rail.test.ts`, `src/modules/payments/razorpay.test.ts`
- Interface: PaymentRail, railRegistry, RailFailureReason disposition map, RailUnreachableError, createRazorpayRail(transport)
- External deps and env vars: no runtime package; credentials not wired (no Razorpay env var exists in the repo)
- Parameterise: Replace mandate vocabulary with generic subscription/charge nouns; add a webhook route and a real transport.
- Gotchas: parseWebhook is synchronous by design. Unknown aggregator reasons map to a retryable technical_decline. RailUnreachableError must requeue, not count as a failed debit. There is no webhook route and no live transport, so the live path is untested. A simulated aggregator that ignores idempotency keys would hide double charging.
- Tests that exist: 62 payments tests across rail, razorpay, queue and billingRun. There is no webhook HTTP route and no live credentials in the repo, so the live path is untested.

### durable-retry-queue - Durable row-based debit queue with backoff and dead letter

A queue stored as table rows: backoff 5 min x2 capped at 240 min, 6 attempts, then a dead letter that raises a staff task. Unreachable-rail failures requeue without counting as dunning.

- Paths: `src/modules/payments/queue.ts`, `src/modules/payments/queue.test.ts`
- Interface: enqueue/claim/complete/fail over payment-attempt rows; QUEUE_BACKOFF { firstDelayMinutes: 5, factor: 2, maxDelayMinutes: 240, maxAttempts: 6 }
- External deps and env vars: none
- Parameterise: Decouple the row type from payment attempts (generic job row + handler registry) and persist in Postgres with SELECT ... FOR UPDATE SKIP LOCKED.
- Gotchas: Rows live in the in-memory store today; a multi-worker deploy needs an atomic claim (SELECT ... FOR UPDATE SKIP LOCKED is the usual way, not implemented here). Dead letters raise a staff task rather than disappearing.
- Tests that exist: src/modules/payments/queue.test.ts; QUEUE_BACKOFF constant is the single policy.

### exception-task-queue - Deduplicated exception work queue (staff tasks with dedupeKey)

raisePaymentTask raises a StaffTask keyed by dedupeKey and escalates an existing open task in place instead of creating a duplicate, so the work queue stays readable. Used for dead letters, unknown check-ins and reconciliation exceptions.

- Paths: `src/modules/payments/tasks.ts`, `src/server/db/types.ts`
- Interface: raisePaymentTask(db, {dedupeKey, ...}); StaffTask type in src/server/db/types.ts
- External deps and env vars: none
- Parameterise: Generalise the task kind enum and severity, and add assignment/SLA fields.
- Gotchas: Without the dedupeKey escalate-in-place rule the queue fills with duplicates and staff stop reading it.
- Tests that exist: Covered through payments and access reconcile tests; the dedupe lesson is documented in code.

### recurring-billing-run-engine - Recurring billing run with ordered gates and idempotent debits

1,157-line engine with ordered gates: skip non-billable, require a live mandate, require a delivered pre-debit notice at least 24 hours old, headroom check, idempotent debit keyed on (membershipId, billingPeriod), retry/grace, then invoice. Tables are indexed once per run to avoid quadratic scans (target 5,000 memberships in under 10 minutes). run-preview reuses the run's own helpers.

- Paths: `src/modules/payments/billingRun.ts`, `src/modules/payments/predebit.ts`, `src/modules/billing/run-preview.ts`, `src/modules/payments/billingRun.test.ts`
- Interface: runBillingRun(db, now, rail); previewBillingRun; MIN_NOTICE_HOURS
- External deps and env vars: none
- Parameterise: Turn the gate list into an ordered array of gate functions per product; replace the membership noun with a subscription.
- Gotchas: Gate order is part of the contract (notice before headroom before debit). Idempotency key is (membershipId, billingPeriod). Index tables once per run; naive per-membership scans are quadratic. The preview must call the same helpers as the run or it overcounts.
- Tests that exist: billingRun.test.ts plus a test that runs the real run over the seeded gym and compares to the preview.

### mandate-health-headroom - Mandate health, headroom and forecast (UPI autopay / eNACH rules as data)

Deterministic, decomposable signals for mandate health, per-debit headroom against RBI/NPCI ceilings (rules held as dated data, framework effective 2026-04-21), debit forecast and re-mandate/revocation handling.

- Paths: `src/modules/mandate/health.ts`, `src/modules/mandate/headroom.ts`, `src/modules/mandate/forecast.ts`, `src/modules/mandate/rails.ts`, `src/modules/mandate/bands.ts`, `src/modules/mandate/debits.ts`, `src/modules/mandate/remandate.ts`, `src/modules/mandate/revocation.ts`
- Interface: health.ts signals, headroom.ts, forecast.ts, rails.ts limits table
- External deps and env vars: none
- Parameterise: Only useful for Indian recurring-debit products; keep the 'rules as dated data' shape.
- Gotchas: RBI/NPCI limits are dated data (framework effective 2026-04-21) and must be reviewed when the rules change. Signals are deterministic and decomposable on purpose so staff can see why a score moved.
- Tests that exist: src/modules/mandate has 5 test files and 49 cases.

### tenant-scoped-store - Tenant- and branch-scoped data store with isolation errors

ScopedDatabase/ScopedTable filter every read by tenant; branch scope applies except on TENANT_ONLY tables (owner and accountant see all branches, others the union of their branchIds); cross-tenant writes throw TenantIsolationError. Held on globalThis via Symbol.for('akhara.db').

- Paths: `src/server/db/store.ts`, `src/server/db/index.ts`, `src/server/db/types.ts`, `src/server/db/store.test.ts`, `src/server/scope.ts`, `src/server/scope.test.ts`
- Interface: getDb(), resetDb(), db.scoped(session), ScopedTable read/write, TenantIsolationError, AppendOnlyViolationError, unsafeRaw
- External deps and env vars: none
- Parameterise: Replace the table registry in types.ts with the new app's tables; swap the in-memory engine for the drizzle/postgres driver behind the same ScopedTable interface.
- Gotchas: Data is process-local: a restart resets everything and ends all sessions. unsafeRaw bypasses tenant scoping and has 40 non-test call sites (seed, auth, portal, kiosk, owner-summary, fixtures); audit each use when porting. TENANT_ONLY tables skip branch scope.
- Tests that exist: store.test.ts (14 cases) and scope.test.ts; the same contract is repeated as RLS SQL in drizzle/0001_rls.sql. unsafeRaw is an escape hatch used at 40 non-test call sites (seed, auth, portal, kiosk, owner-summary, fixtures).

### postgres-rls-migration-kit - Postgres RLS migration and schema parity test

Hand-written RLS: app_user role, fail-closed app_current_tenant()/app_require_tenant(), transaction-local set_config('app.tenant_id', $1, true), FORCEd policies with WITH CHECK on every table, REVOKE UPDATE/DELETE plus app_reject_mutation triggers for append-only tables, an invoices_immutable trigger, four SECURITY DEFINER pre-tenant lookups, and a catalogue check that no money column is float. schema.ts is 1,841 lines (70 pgTable).

- Paths: `drizzle/0001_rls.sql`, `drizzle/schema.ts`, `drizzle/parity.test.ts`, `drizzle/README.md`, `drizzle.config.ts`
- Interface: SQL functions app_current_tenant, app_require_tenant, app_reject_mutation; per-table policies; pre-tenant lookups app_published_branch_page, app_resolve_kiosk, app_resolve_staff_phone, app_resolve_staff_passkey
- External deps and env vars: drizzle-orm 0.38.4, drizzle-kit 0.30.6, postgres 3.4.9 (declared, unused), DATABASE_URL (drizzle-kit only)
- Parameterise: Table list and the four SECURITY DEFINER lookups; generate the policy block from a table list rather than hand-copying.
- Gotchas: Never executed against a real Postgres. A driver must be wired and every request must run set_config('app.tenant_id', $1, true) inside a transaction; the four SECURITY DEFINER lookups need a security review. The Gemini constitution's SQL sketch is not authoritative; drizzle/schema.ts is.
- Tests that exist: drizzle/parity.test.ts (20 cases) statically checks the SQL text. It has never been run against a real Postgres, so treat the SQL as designed, not proven.

### append-only-ledger-guard - Append-only table enforcement (store and Postgres)

A single APPEND_ONLY set (consentEntries, auditEvents, discounts, stockMovements, loyaltyLedger) makes updates and deletes throw AppendOnlyViolationError in the app and REVOKE plus trigger in SQL, so ledgers cannot be edited, only corrected by new rows.

- Paths: `src/server/db/store.ts`, `drizzle/0001_rls.sql`
- Interface: APPEND_ONLY set, AppendOnlyViolationError, app_reject_mutation trigger
- External deps and env vars: none
- Parameterise: The table names only.
- Gotchas: The in-memory set and the SQL REVOKE/trigger list must stay identical; parity.test.ts is what keeps them aligned.
- Tests that exist: store.test.ts and parity.test.ts cover both halves.

### audit-hash-chain-log - Hash-chained audit log

store.audit() appends an AuditEvent carrying a SHA-256 hash and previousHash; verifyAuditChain() detects tampering or gaps; the audit_events table has a unique index on the hash column. Auth events carry only a keyed (HMAC) address tag, never the raw address.

- Paths: `src/server/db/store.ts`, `src/server/db/types.ts`, `drizzle/schema.ts`
- Interface: store.audit(event), verifyAuditChain(), AuditEvent type
- External deps and env vars: none
- Parameterise: Event kind enum and the fields hashed; add a periodic verifier job and an anchor (external timestamp) for stronger guarantees.
- Gotchas: Chain verification is a function you must call; no job runs it. Under concurrent writers a real database needs serialised appends (inference, not tested here).
- Tests that exist: store.test.ts; used by owner-setup, sign-in, door and consent flows.

### gapless-document-numbering - Gapless per-financial-year document counters

app_next_invoice_number(p_financial_year) and app_next_sale_number use a counter row locked FOR UPDATE (not a sequence) so numbers never skip on rollback; invoices are immutable after issue via trigger.

- Paths: `drizzle/0001_rls.sql`, `src/lib/sale.ts`, `src/modules/billing/invoice.ts`
- Interface: SQL functions app_next_invoice_number, app_next_sale_number; invoices_immutable trigger
- External deps and env vars: none
- Parameterise: Counter scope (tenant, series, financial year) and the number format.
- Gotchas: A sequence would skip numbers on rollback; the counter row is locked FOR UPDATE so concurrent issuers serialise. The financial year is a parameter, not derived inside SQL.
- Tests that exist: Text checked by parity.test.ts; not run against a real database.

### feature-flags-tenant-settings - Per-tenant feature flags and settings defaults

FeatureFlags and DEFAULT_TENANT_SETTINGS live on the tenant row (including custom roles, caps and the ai_conversation flag defaulting to false); consumers derive state from the flag so there is one source of truth.

- Paths: `src/server/db/types.ts`, `src/modules/conversations/reply-mode.ts`
- Interface: tenant.settings, FeatureFlags, DEFAULT_TENANT_SETTINGS
- External deps and env vars: none
- Parameterise: Flag and settings keys; add a settings screen generator.
- Gotchas: ai_conversation defaults to false; any badge or screen that reflects reply mode must read the flag, not message data.
- Tests that exist: reply-mode.test.ts documents the single-source-of-truth fix.

### portable-export-import-bundle - Tenant data export/import bundle (JSON + CSV + manifest, all-or-nothing import)

Exports a JSON bundle plus a CSV per table plus a manifest with sha256 (59 tables exported, 10 excluded with stated reasons). schema.ts is the single source for exporter, importer and the generated EXPORT_SCHEMA.md (version 1.5.0). The importer does a dry-run plan then applies all or nothing, writing append-only tables last with content-derived ids for idempotency; redact.ts strips bearer tokens from /m/ links; a store-only zip with CRC32 is built in the browser.

- Paths: `src/modules/portability/export.ts`, `src/modules/portability/import.ts`, `src/modules/portability/schema.ts`, `src/modules/portability/docs.ts`, `src/modules/portability/redact.ts`, `src/modules/portability/errors.ts`, `src/components/settings/zip.ts`, `src/components/settings/books.ts`, `src/components/settings/import-bundle.ts`, `src/components/settings/member-sheet.ts`, `scripts/export-schema.ts`, `docs/EXPORT_SCHEMA.md`
- Interface: buildExport, planImport/applyImport, schema.ts table descriptors, npm script that regenerates docs/EXPORT_SCHEMA.md
- External deps and env vars: none
- Parameterise: Table descriptors and exclusion reasons; manifest version.
- Gotchas: Every excluded table must carry a stated reason (10 are excluded). Import is dry-run then all-or-nothing, with append-only tables written last and ids derived from content so a re-import is idempotent. The exporter must not check account standing (a test reads the source to enforce it). Bearer links are stripped by redact.ts.
- Tests that exist: src/modules/portability has 5 test files and 52 cases (csv, export, import, redact, custom-role-export); export.test.ts reads source to forbid account-standing checks on export.

### csv-rfc4180-formula-safe - RFC 4180 CSV writer with spreadsheet-formula neutralisation

RFC 4180 quoting and parsing; cells beginning with = + - @ are neutralised with a leading apostrophe so exports cannot execute in Excel or Sheets.

- Paths: `src/modules/portability/csv.ts`, `src/modules/portability/csv.test.ts`
- Interface: toCsv/parseCsv helpers in csv.ts
- External deps and env vars: none
- Parameterise: None; lift as is.
- Gotchas: Formula neutralisation changes the cell text with a leading apostrophe; confirm importer behaviour before relying on exact round trips (not verified).
- Tests that exist: csv.test.ts.

### seeded-demo-dataset-generator - Deterministic relative-to-now seed (no DB required)

seedDatabase(handle, now) builds 2 tenants, 4 branches, 884 members, over 500 mandates, 2 years of invoices and over 20,000 check-ins using a mulberry32 PRNG (seededRandom) and dates relative to now, so demos, unit tests and e2e share one realistic world with no Postgres.

- Paths: `src/server/seed.ts`, `src/server/seed-daily.ts`, `src/server/db/seed-catalogue.ts`, `src/server/seed.test.ts`, `src/server/seed-daily.test.ts`, `src/server/seed-daily-dates.test.ts`
- Interface: seedDatabase(handle, now?), seededRandom(seed), resetDb()
- External deps and env vars: none
- Parameterise: Reuse the PRNG and relative-date pattern; the 5,624-line domain content must be rewritten per app.
- Gotchas: Dates are relative to now, so snapshots that embed absolute dates will drift. seed.ts is 5,624 lines of domain content. The documented test helper name seedTestDatabase() does not exist; use seedDatabase(handle, now) and resetDb().
- Tests that exist: seed.test.ts, seed-daily.test.ts, seed-daily-dates.test.ts. docs/ARCHITECTURE.md names a seedTestDatabase() helper that does not exist; the real exports are seedDatabase() in seed.ts and resetDb() in src/server/db/index.ts.

### rbac-permission-matrix - Permission matrix, role matrix and narrowing presets

30 permissions (e.g. 'members:read'), a ROLE_MATRIX over 5 roles, PERMISSION_CLASS mapping to a ChangeKind (view/add/edit/delete) and five presets (full, no_delete, add_only, edit_only, view_only) that only narrow. allowed(subject, permission, kind) is the single check; can() exists for the matrix screen only. gates.ts holds derived gates with checkedBy and a drift test.

- Paths: `src/modules/tenancy/permissions.ts`, `src/modules/tenancy/access.ts`, `src/modules/tenancy/gates.ts`, `src/lib/permission-preset.ts`, `src/modules/tenancy/permissions.test.ts`, `src/modules/tenancy/access.test.ts`, `src/modules/tenancy/gates.test.ts`, `src/modules/tenancy/call-sites.test.ts`, `src/lib/permission-preset.test.ts`
- Interface: ROLE_MATRIX, PERMISSIONS, PERMISSION_CLASS, allowed(subject, permission, kind), assertAllowed, presetOf, gates.ts
- External deps and env vars: none
- Parameterise: Permission list, role names and the ChangeKind set; keep the narrowing-only rule and the call-site test.
- Gotchas: App and server code must call allowed(), never can() or assertCan(); call-sites.test.ts fails otherwise. Presets only narrow. can() exists solely for the permission-matrix screen.
- Tests that exist: src/modules/tenancy has 8 test files and 82 cases; call-sites.test.ts fails the build if app or server code calls can() or assertCan(); e2e/permissions.spec.ts.

### custom-roles-narrowing - Tenant custom roles (narrowing only, capped)

Up to 12 custom roles per tenant stored in tenant settings; each derives from a base role and can only remove permissions, never grant, and never derive from owner.

- Paths: `src/modules/tenancy/custom-roles.ts`, `src/modules/tenancy/custom-roles.test.ts`, `src/modules/tenancy/staff-access.actions.test.ts`, `src/app/actions/custom-roles.test.ts`, `e2e/custom-roles.spec.ts`
- Interface: custom-roles.ts create/update/resolve helpers
- External deps and env vars: none
- Parameterise: Cap and base-role exclusions.
- Gotchas: Capped at 12 per tenant, narrow-only, never based on the owner role.
- Tests that exist: Unit, action and e2e tests exist.

### server-action-wrapper - action() wrapper: session, permission, scoped db, revalidate

action(permission, handler, {kind, revalidate}) runs getSession, resolves the change kind, assertAllowed, hands the handler a tenant-scoped db and revalidatePath, returning a typed ActionResult<T> ok/fail so no action can forget its permission or scope.

- Paths: `src/server/action.ts`, `src/server/session.ts`, `src/app/actions/auth.test.ts`, `src/app/actions/billing.test.ts`
- Interface: action<Input, Output>(permission, handler(db, input), options) -> ActionResult<Output>
- External deps and env vars: next/cache (revalidatePath)
- Parameterise: Session shape and default revalidate paths (default is '/' and '/(console)').
- Gotchas: The permission is checked before the scoped db is created, so a handler cannot see unscoped data. Default revalidation is '/' and '/(console)'; override per action.
- Tests that exist: 16 files under src/app/actions have tests; the pattern is used by every one of the 47 action entries.

### nav-access-and-search-filter - Permission-driven navigation, page refusal and filtered search API

DESTINATION_RULES is the one table that drives the sidebar, the command palette and the per-page destinationRefusal(); the search route filters every hit through allowed() so search cannot leak what navigation hides.

- Paths: `src/components/shell/navAccess.ts`, `src/components/shell/nav-pages.test.ts`, `src/components/shell/shell-access.test.tsx`, `src/app/api/search/route.ts`, `src/app/api/search/route.test.ts`
- Interface: DESTINATION_RULES, destinationRefusal(path, subject), GET /api/search
- External deps and env vars: none
- Parameterise: Destination table and the searchable entity list.
- Gotchas: Adding a page without a DESTINATION_RULES entry fails nav-pages.test.ts; search results are filtered by allowed() so they cannot leak hidden destinations.
- Tests that exist: nav-pages.test.ts and shell-access.test.tsx read source and fail when a page lacks a rule; route.test.ts.

### auth-wall-middleware - Auth wall middleware with open-redirect guard

In AKHARA_AUTH=required mode the middleware treats every non-public path as protected (isConsolePath), leaves /signin, /m, /kiosk, /g, /_next, /fonts and /icons open, checks only the cookie shape (a regex) and redirects with a safeNextPath-sanitised next parameter. Demo mode (default) lets anyone act as owner.

- Paths: `src/middleware.ts`, `src/server/auth/constants.ts`, `src/server/auth/mode.ts`
- Interface: config.matcher, isConsolePath, safeNextPath, SESSION_COOKIE shape regex in constants.ts
- External deps and env vars: `AKHARA_AUTH`
- Parameterise: Cookie name, open prefixes and mode variable name.
- Gotchas: Middleware only checks the cookie shape; real validation happens when the session is resolved. It must run on the nodejs runtime. Everything not on the open list is protected by default (isConsolePath).
- Tests that exist: src/server/auth/rules.test.ts; e2e/auth.spec.ts runs against three fresh servers via scripts/e2e-auth.sh. Middleware must run on the nodejs runtime because instrumentation.ts imports node:crypto.

### staff-otp-signin - Phone OTP sign-in with enumeration-safe responses and rate limits

6-digit codes stored as an HMAC (keyed with AUTH_SECRET), 5 minute TTL, 5 wrong tries, single use, one live code per user. Send limits are 3 per number per 15 minutes, 10 per address per hour and 200 per install per hour; wrong tries 10 per pair per 15 minutes and 30 per address per hour, deliberately with no per-number try budget so a stranger cannot lock someone out. Unknown numbers get an indistinguishable response (same words, limits, timing-equalised hashing, send not awaited, decoy code in demo).

- Paths: `src/server/auth/otp.ts`, `src/server/auth/otp-flow.ts`, `src/server/auth/phone.ts`, `src/server/auth/address.ts`, `src/server/auth/rate-limit.ts`, `src/server/auth/otp-flow.test.ts`, `src/app/actions/auth.ts`, `src/app/signin/page.tsx`, `src/app/signin/SignInForm.tsx`
- Interface: requestOtp, verifyOtp (otp-flow.ts), normaliseIndianMobile, client address resolver using TRUSTED_PROXY_HOPS
- External deps and env vars: `AUTH_SECRET`, `AKHARA_AUTH_SHOW_CODE`, `TRUSTED_PROXY_HOPS`, `WHATSAPP_GATEWAY_URL`, `WHATSAPP_GATEWAY_TOKEN`, `SMS_GATEWAY_URL`, `SMS_GATEWAY_TOKEN`
- Parameterise: Phone normaliser (India +91 [6-9]\d{9} is hard-coded), message wording, limit constants in constants.ts.
- Gotchas: Never add a per-number wrong-try budget (lockout abuse). Unknown numbers must be indistinguishable in words, limits and timing. AKHARA_AUTH_SHOW_CODE exists for demo and e2e and must stay unset in production. Limiters are in-process and reset on restart.
- Tests that exist: src/server/auth has 8 test files and 136 cases; e2e/auth.spec.ts. Never exercised against a real gateway.

### webauthn-passkeys - Passkey (WebAuthn) registration and sign-in

Platform authenticator with userVerification required, single-use challenges, a counter-must-rise check, decoy credentials for unknown numbers and a relying-party origin bound to PUBLIC_ORIGIN.

- Paths: `src/server/auth/passkeys.ts`, `src/server/auth/challenges.ts`, `src/server/auth/webauthn-config.ts`, `src/server/auth/passkeys.test.ts`
- Interface: begin/finish registration and authentication in passkeys.ts; challenge store in challenges.ts
- External deps and env vars: @simplewebauthn/server 14.0.3, @simplewebauthn/browser 14.0.0, `PUBLIC_ORIGIN`
- Parameterise: RP name and id, challenge store (swap in Redis or a DB table), credential table.
- Gotchas: Challenges are single-use and held in process memory; multi-instance deploys need a shared store. The signature counter must increase. Decoy credentials for unknown numbers keep the response shape identical.
- Tests that exist: passkeys.test.ts. Challenges are held in process memory, so a multi-instance deploy needs a shared store.

### session-cookie-and-device-list - Opaque session tokens, hashed storage and device revoke list

Cookie akhara_session = <tenant>.<43-char token>.<hmac signature> (httpOnly, sameSite lax, Secure on https); only the SHA-256 of the token is stored; 30-day expiry with last-seen written at most once per 60 seconds; a device list with revoke at /settings/security.

- Paths: `src/server/auth/sessions.ts`, `src/server/auth/cookie.ts`, `src/server/auth/device.ts`, `src/server/auth/devices.ts`, `src/server/auth/context.ts`, `src/server/auth/demo-devices.ts`, `src/app/api/auth/session/route.ts`, `src/server/auth/sessions.test.ts`, `src/server/auth/devices.test.ts`
- Interface: createSession, resolveSession, revokeSession, cookie set/clear helpers, GET /api/auth/session
- External deps and env vars: `AUTH_SECRET`
- Parameterise: Cookie name, tenant prefix, TTL and last-seen interval.
- Gotchas: Only the token's SHA-256 is stored, so a database leak does not yield cookies. Sessions are in memory today and end on restart. Last-seen is throttled to one write per 60 seconds.
- Tests that exist: sessions.test.ts and devices.test.ts.

### owner-setup-key-bootstrap - First-owner bootstrap via one-time setup key

A key of at least 24 characters in AKHARA_OWNER_SETUP_KEY, entered at /signin?setup=1, creates the first owner once; use is audited by a keyed fingerprint and the key never appears in logs.

- Paths: `src/server/auth/setup-key.ts`, `src/server/auth/setup-key.test.ts`
- Interface: setup-key.ts verify/consume functions
- External deps and env vars: `AKHARA_OWNER_SETUP_KEY`
- Parameterise: Env var name and the object created.
- Gotchas: The once-only state is in memory, so unset the key after first use (after a restart it would be accepted again; inference from the in-memory design). It must be at least 24 characters and its use is audited by keyed fingerprint.
- Tests that exist: setup-key.test.ts; e2e/auth.spec.ts starts a dedicated server for it because the once-only state is in memory.

### secret-resolution-policy - Secret resolution policy (random fallback vs no-sign, retired default rejected)

In production a missing or short (under 32 characters) secret becomes a per-process random key with a boot warning for sessions and links, which die on restart; for EDGE_SNAPSHOT_SECRET there is no random fallback and snapshots are simply left unsigned; a retired public development default is rejected in production. Boot warnings come from instrumentation.ts and startup.ts.

- Paths: `src/lib/link-secret.ts`, `src/server/auth/secret.ts`, `src/modules/access/snapshot-secret.ts`, `src/server/auth/startup.ts`, `src/instrumentation.ts`, `src/lib/link-secret.test.ts`, `src/modules/access/snapshot-secret.test.ts`, `src/server/auth/startup.test.ts`
- Interface: resolveSecret-style helpers in link-secret.ts, auth/secret.ts, snapshot-secret.ts; startup warnings
- External deps and env vars: `AUTH_SECRET`, `PORTAL_LINK_SECRET`, `KIOSK_LINK_SECRET`, `EDGE_SNAPSHOT_SECRET`, `NODE_ENV`
- Parameterise: Secret names and which ones may fall back to random.
- Gotchas: A random per-process fallback is deliberate for sessions and links but forbidden for snapshots. Set real secrets of 32 or more characters in production or every restart logs everyone out and invalidates links.
- Tests that exist: link-secret.test.ts, snapshot-secret.test.ts, startup.test.ts.

### signed-link-access - Signed-token public surfaces (member portal, kiosk, poster check-in)

/m/<token> is an HMAC of the member id with per-call re-verification and no login; /kiosk/<token> carries a signed device id (payload kiosk:<id>) with its hash stored; poster check-in uses a different purpose string (kiosk-poster:<id>) and answers only 'Checked in' or 'see the desk'. Links are built from PUBLIC_ORIGIN, never the request Host header.

- Paths: `src/lib/kiosk-token.ts`, `src/lib/staff-session.ts`, `src/server/portal.ts`, `src/server/kiosk.ts`, `src/modules/access/posterCheckin.ts`, `src/components/portal/link-origin.ts`, `src/components/portal/link-request.ts`, `src/lib/staff-session.test.ts`, `src/modules/access/posterCheckin.test.ts`, `src/components/portal/link-origin.test.ts`
- Interface: token mint/verify per purpose string; portal.ts and kiosk.ts resolvers
- External deps and env vars: `PORTAL_LINK_SECRET`, `KIOSK_LINK_SECRET`, `PUBLIC_ORIGIN`
- Parameterise: Purpose strings, token payload and what the portal exposes.
- Gotchas: Each surface has its own purpose string (kiosk:<id> vs kiosk-poster:<id>) so tokens cannot be replayed across surfaces. Bearer URLs leak through logs and referrers, so exports redact them. Build links from PUBLIC_ORIGIN only.
- Tests that exist: Unit tests listed; e2e/portal.spec.ts and e2e/door-and-portal-2.spec.ts.

### sliding-window-rate-limiter - In-process sliding-window rate limiter

SlidingWindowLimiter with bounded key count (maxKeys 20,000) held on globalThis; used for OTP send/verify limits and the public enquiry form.

- Paths: `src/server/auth/rate-limit.ts`, `src/app/g/_lib/rate-store.ts`, `src/server/auth/rules.test.ts`
- Interface: new SlidingWindowLimiter({windowMs, max, maxKeys}).hit(key)
- External deps and env vars: none
- Parameterise: Add a storage adapter (Redis or a Postgres table) for multi-instance deploys.
- Gotchas: Per-process memory with a 20,000 key cap: limits reset on restart and are not shared across instances.
- Tests that exist: rules.test.ts. State is per process, so limits reset on restart and do not span instances.

### public-enquiry-form-guard - Public branch page and abuse-guarded enquiry form

Unauthenticated enquiry and callback forms behind a honeypot, zod validation, per-address, per-phone and per-page windows, with the client address taken from a trusted-hops X-Forwarded-For entry; the public page /g/<slug> reads a published branch through a SECURITY DEFINER lookup.

- Paths: `src/app/actions/website-enquiry.ts`, `src/app/g/_lib/enquiry.ts`, `src/app/g/_lib/rate-store.ts`, `src/app/g/_lib/callback.ts`, `src/app/g/_lib/record.ts`, `src/app/g/_lib/branch-page.ts`, `src/app/g/_lib/enquiry.test.ts`, `src/app/g/_lib/branch-page.test.ts`
- Interface: submitEnquiry server action; enquiry.ts guard helpers
- External deps and env vars: `TRUSTED_PROXY_HOPS`, zod 3.25.76
- Parameterise: Form fields, the lead target table and the published-page query.
- Gotchas: The client address comes from the trusted-hops X-Forwarded-For entry (TRUSTED_PROXY_HOPS); a wrong value lets spoofed addresses dodge limits or lumps all users together.
- Tests that exist: src/app/g has 4 test files and 38 cases.

### whatsapp-sms-gateway-transport - WhatsApp/SMS gateway transport with transactional-only guard

Contract: POST {channel, to, text, category:'transactional'} with a Bearer token, 8 second timeout, redirect:'error' and https-or-loopback-only URLs. transport.ts tries WhatsApp then SMS, accepts only the transactional category and runs the outbound guardrail. deliverStaffText is reused for the owner's morning summary.

- Paths: `src/server/auth/gateway.ts`, `src/server/auth/transport.ts`, `src/server/auth/gateway.test.ts`
- Interface: gateway.ts send({channel,to,text,category}); transport.ts deliverStaffText
- External deps and env vars: `WHATSAPP_GATEWAY_URL`, `WHATSAPP_GATEWAY_TOKEN`, `SMS_GATEWAY_URL`, `SMS_GATEWAY_TOKEN`
- Parameterise: Gateway wire format (own operator service) and the category set.
- Gotchas: URLs must be https or loopback http; redirects are an error; 8 second timeout; only the transactional category passes. The gateway wire format is the operator's own service, not a vendor API.
- Tests that exist: gateway.test.ts; no real gateway has been connected in this repo.

### outbound-message-guard - Outbound message pipeline (opt-out, consent, frequency cap, honest delivery)

Every outbound text passes guardrail, then STOP opt-out, then marketing consent, then a rolling 30-day cap (default 8, transactional exempt) before it is written to the member's thread. messagesCarried() returns false while no sender exists so the UI says 'Recorded for N' instead of 'Sent to N'.

- Paths: `src/modules/conversations/outbound.ts`, `src/modules/conversations/cap.ts`, `src/modules/conversations/optout.ts`, `src/modules/conversations/delivery.ts`, `src/modules/conversations/index.ts`, `src/modules/conversations/outbound.test.ts`, `src/modules/conversations/cap.test.ts`
- Interface: outbound.ts send pipeline; cap.ts; optout.ts; delivery.ts messagesCarried()
- External deps and env vars: none
- Parameterise: Cap size and window, consent purpose names, channel set.
- Gotchas: Order matters: guardrail, opt-out, marketing consent, then the 30-day cap (transactional is exempt). Until a sender exists the UI must say 'Recorded for N'.
- Tests that exist: src/modules/conversations has 4 test files and 35 cases.

### llm-grounding-guardrail - Never-do and numeric/date grounding guardrail for model or template text

checkOutbound() applies a never-do list (medical_advice, refund_promise, guaranteed_result, data_deletion_promise, credential_request), checkNumericClaims() requires every rupee figure to appear in this turn's ground truth, and checkDateClaims() does the same for dates. It runs on templated messages too so it is never an untested path.

- Paths: `src/modules/ai/guardrails.ts`, `src/modules/ai/guardrails.test.ts`, `src/modules/retention/neverDo.ts`
- Interface: checkOutbound(text, groundTruth), checkNumericClaims, checkDateClaims, neverDo rule list
- External deps and env vars: none
- Parameterise: Rule list and currency/date regexes.
- Gotchas: Regex based and limited to rupee figures and dates; it is a backstop and not a replacement for evaluating model output. Run it on templated text too.
- Tests that exist: guardrails.test.ts (19 cases). No LLM is wired anywhere in the repo, so it has never faced model output.

### deterministic-intent-router - Deterministic multilingual intent router with handoff default

Keyword/phrase routing across English, Devanagari and Hinglish where the out-of-scope check runs first and no match means human handoff; the ai_conversation flag is the single source of truth for reply mode.

- Paths: `src/modules/conversations/intent.ts`, `src/modules/conversations/reply-mode.ts`, `src/modules/conversations/intent.test.ts`, `src/modules/conversations/reply-mode.test.ts`
- Interface: intent.ts classify(text) -> intent | handoff
- External deps and env vars: none
- Parameterise: Intent table and languages; a swap point for an LLM classifier behind the same guardrail.
- Gotchas: Out-of-scope is checked before any intent, and no match means handoff to a person.
- Tests that exist: intent.test.ts and reply-mode.test.ts.

### message-template-approval-gate - Template variables, copy rules and one-time approval gate

Message templates with typed variables, COPY_RULES, never-do checks and a once-per-variant approval gate before a template can be sent.

- Paths: `src/modules/retention/templates.ts`, `src/modules/broadcasts/templates.ts`, `src/modules/broadcasts/variables.ts`, `src/modules/broadcasts/values.ts`, `src/modules/retention/templates.test.ts`, `src/modules/broadcasts/templates.test.ts`, `src/modules/broadcasts/values.test.ts`
- Interface: template render with variable table; approval state per variant
- External deps and env vars: none
- Parameterise: Variable catalogue and the rule list.
- Gotchas: Approval is required once per variant; keep one rule list shared with the guardrail (earlier duplicate lists drifted).
- Tests that exist: Tests in retention and broadcasts (broadcasts has 10 test files and 114 cases).

### broadcast-automation-engine - Broadcast audiences, date-offset automations and scheduler

Audience planning, automations as pure functions of data and date with day offsets, outcome tracking, and a scheduler that acts as the scheduling person (their preset still checked) with a system session for the unattended tick.

- Paths: `src/modules/broadcasts/audience.ts`, `src/modules/broadcasts/automations.ts`, `src/modules/broadcasts/scheduler.ts`, `src/modules/broadcasts/run.ts`, `src/modules/broadcasts/outcome.ts`, `src/modules/broadcasts/scope.ts`, `src/modules/broadcasts/days.ts`, `src/app/actions/broadcasts-scheduler.ts`
- Interface: runScheduledWork (broadcasts-scheduler.ts), audience and automation definitions
- External deps and env vars: `AUTOMATIONS_DAILY_AT`, `AKHARA_SCHEDULER`
- Parameterise: Audience filters and automation catalogue; message sender is a stub (Recorded, not Sent).
- Gotchas: The scheduler acts as the scheduling person and still checks their preset; the unattended tick uses a system session. Automations are pure functions of data and date so they can be previewed.
- Tests that exist: 10 test files and 114 cases in src/modules/broadcasts; e2e/messages.spec.ts.

### owner-morning-summary - Owner morning summary message

Builds a short daily WhatsApp/SMS summary from existing figures and sends it once per local day through the staff transport; the tick calls runDueOwnerSummaries.

- Paths: `src/modules/summary/owner-summary.ts`, `src/modules/summary/settings.ts`, `src/server/owner-summary.ts`, `src/server/views/owner-summary.ts`, `src/server/owner-summary.test.ts`, `src/app/actions/owner-summary.test.ts`, `e2e/owner-summary.spec.ts`
- Interface: runDueOwnerSummaries(now), summary builders
- External deps and env vars: `AUTOMATIONS_DAILY_AT`
- Parameterise: Figures included and the send time per tenant.
- Gotchas: Reuses deliverStaffText. Extra headings in the summary panel broke a messaging suite that counts headings.
- Tests that exist: Unit, action and e2e tests (summary has 2 test files and 18 cases).

### consent-ledger - DPDP consent ledger with versioned notices and degradation

Append-only per-member ledger with a monotonically increasing sequence (several writes can share a millisecond); the latest entry by sequence is the state. A purpose registry (never bundled) lists withdrawal effects; notices are versioned and immutable per language; an entry requires a published notice; withdrawing biometric consent first issues a QR credential, then revokes the biometric one; a 24-hour cessation window is enforced.

- Paths: `src/modules/consent/ledger.ts`, `src/modules/consent/purposes.ts`, `src/modules/consent/notices.ts`, `src/modules/consent/degradation.ts`, `src/modules/consent/enforcement.ts`, `src/modules/consent/index.ts`
- Interface: recordConsent, currentState(member, purpose), purposes registry, notices by language/version
- External deps and env vars: none
- Parameterise: Purpose registry and notice texts; legal wording is India (DPDP) specific.
- Gotchas: Use the per-member sequence, not timestamps, to find the latest entry. A ledger entry requires a published notice. Withdrawing biometric consent must issue a QR credential first so the member is not locked out.
- Tests that exist: src/modules/consent has 5 test files and 47 cases.

### data-rights-requests - Data-subject rights requests with deadlines

Tracks access, correction and erasure requests with a 30-day response clock and 7-day grievance clock, and states honestly what must be retained (e.g. tax records).

- Paths: `src/modules/consent/rights.ts`, `src/modules/consent/rights.test.ts`
- Interface: rights.ts create/resolve and deadline helpers
- External deps and env vars: none
- Parameterise: Deadlines and retention list per jurisdiction.
- Gotchas: Deadlines are 30 days (and 7 for grievances); the retention list is India and tax specific.
- Tests that exist: rights.test.ts.

### in-process-scheduler-tick - Single-process scheduler tick via instrumentation.register()

register() starts a 60-second setInterval guarded by a globalThis Symbol and a running flag and unref()'d, calling runScheduledWork and runDueOwnerSummaries; also logs boot-time secret warnings. AKHARA_SCHEDULER=off disables it. It is single-process only: no external queue, no cron.

- Paths: `src/instrumentation.ts`, `src/instrumentation.test.ts`, `src/app/actions/broadcasts-scheduler.ts`
- Interface: export async function register()
- External deps and env vars: `AKHARA_SCHEDULER`, `AUTOMATIONS_DAILY_AT`, `NEXT_RUNTIME`
- Parameterise: Job list and interval; add a Postgres advisory lock for multi-instance.
- Gotchas: Single process only: two instances would double-run jobs. It is guarded by a globalThis Symbol and a running flag and unref()'d so it never keeps the process alive.
- Tests that exist: instrumentation.test.ts. Needs a lock or an external scheduler before running two instances.

### offline-edge-agent - Offline branch agent with signed policy snapshot and reconciliation

createBranchAgent(loadSnapshot, setOnline, noteServerTime, status, evaluate, punch, override, flush, confirmUploaded) verifies the HMAC-signed snapshot on every punch and fails to staffed_override or deny_all, never open; PIN lockout 5 wrong in 10 minutes; two clocks (device and server) with drift tracking; checkinEventId is a deterministic sha256 id so at-least-once upload is safe; reconcile.ts records offline-grant-vs-revoked exceptions and raises a staff task for unknown members.

- Paths: `edge/agent/agent.ts`, `edge/agent/queue.ts`, `src/modules/access/snapshot.ts`, `src/modules/access/reconcile.ts`, `src/modules/access/drivers.ts`, `src/modules/access/agent.test.ts`, `src/modules/access/snapshot.test.ts`, `src/modules/access/reconcile.test.ts`
- Interface: createBranchAgent(options) -> { loadSnapshot, setOnline, noteServerTime, status, evaluate, punch, override, flush, confirmUploaded }; compileSnapshot, verifySnapshot, decideFromSnapshot
- External deps and env vars: `EDGE_SNAPSHOT_SECRET`
- Parameterise: Snapshot contents and decision rules; the sync transport.
- Gotchas: It fails closed (staffed_override or deny_all) when the snapshot is missing, unsigned or fails verification. It tracks two clocks. Event ids are deterministic so at-least-once upload is safe. No HTTP endpoint exists to sync it with the server.
- Tests that exist: src/modules/access has 17 test files and 236 cases. There is no HTTP sync endpoint for the agent, so the edge-to-server path is untested end to end.

### jsonl-ack-queue - Append-only JSONL event queue with acks and atomic compaction

QueueStore port with a JSONL file implementation: append events, record acks, compact through a temp file (path.compacting) after compactAfterAcks (default 256) acknowledgements.

- Paths: `edge/agent/queue.ts`, `src/modules/access/agent.test.ts`
- Interface: QueueStore port, createJsonlQueue(path, {compactAfterAcks})
- External deps and env vars: none
- Parameterise: Event type; storage backend behind the port (SQLite).
- Gotchas: Compaction writes through a temp file then renames; keep compactAfterAcks large enough to avoid churn (default 256).
- Tests that exist: Exercised by agent.test.ts; 215 lines.

### qr-encoder-zero-dep - Zero-dependency ISO 18004 QR encoder (SVG)

586-line QR Code encoder emitting SVG, tested against a reference encoder.

- Paths: `src/modules/access/qr.ts`, `src/modules/access/qr.test.ts`
- Interface: qr.ts text -> matrix/SVG
- External deps and env vars: none
- Parameterise: None.
- Gotchas: SVG output only; verified against a reference encoder rather than a scanner.
- Tests that exist: qr.test.ts compares with a reference implementation.

### rotating-credential-and-pin-store - Rotating QR tokens and peppered PIN storage

Rotating QR credential tokens and PINs stored as pin:v2:<salt>:<hmac> with a pepper derived from the snapshot secret, plus a weak-PIN check.

- Paths: `src/modules/access/credentials.ts`, `src/modules/access/credentials.test.ts`
- Interface: credentials.ts issue/verify QR token and hash/verify PIN
- External deps and env vars: `EDGE_SNAPSHOT_SECRET`
- Parameterise: Token TTL and the pepper source.
- Gotchas: PIN format pin:v2:<salt>:<hmac> with a pepper derived from the snapshot secret, so rotating that secret invalidates stored PINs (inference from the derivation).
- Tests that exist: credentials.test.ts.

### door-access-decision-engine - Door access policy, desk reasons, kiosk and occupancy

decideAccess() and the surrounding gym-specific desk, kiosk and occupancy logic (policy.ts, desk reasons, biometrics enrolment, check-in list).

- Paths: `src/modules/access/policy.ts`, `src/modules/access/attendance.ts`, `src/modules/access/desk.ts`, `src/modules/access/deskReasons.ts`, `src/modules/access/reach.ts`, `src/modules/access/kiosk.ts`, `src/modules/access/kioskAdmin.ts`, `src/modules/access/occupancy.ts`, `src/modules/access/biometrics.ts`, `src/modules/access/enrolment.ts`, `src/modules/access/checkinList.ts`
- Interface: decideAccess, desk and kiosk helpers
- External deps and env vars: none
- Parameterise: Only the decision-table pattern is reusable.
- Gotchas: Domain logic; reuse the decision-table-plus-reason-code idea only.
- Tests that exist: 17 test files and 236 cases in src/modules/access.

### metric-registry-and-reports - Metric registry, report catalogue, URL ranges and CSV exports

Each metric declares id, label, unit, group, definition, formula in words, sources, caveats, higherIsBetter, periodScoped and a compute that returns rupees, count, ratio or not_measured (never a fabricated zero). Reports are a catalogue of 8 keys with URL-addressable ranges (MAX_REPORT_DAYS 400), CSV export and per-person visibility.

- Paths: `src/modules/reporting/metrics.ts`, `src/modules/reporting/views.ts`, `src/modules/reporting/reports/catalogue.ts`, `src/modules/reporting/reports/range.ts`, `src/modules/reporting/reports/exports.ts`, `src/modules/reporting/reports/builders.ts`, `src/modules/reporting/reports/csv.ts`, `src/modules/reporting/reports/ledger.ts`, `src/modules/reporting/reports/request.ts`, `src/modules/reporting/reports/reach.ts`
- Interface: metric definition shape, report catalogue entries, range parser, CSV exporters
- External deps and env vars: none
- Parameterise: Metric list and report keys; keep the registry shape.
- Gotchas: Return not_measured with a reason instead of zero. MAX_REPORT_DAYS is 400. Presets stop at today except dues (wholeMonth). A person-level visibility rule applies to staff reports.
- Tests that exist: src/modules/reporting has 8 test files and 88 cases; e2e/reports.spec.ts.

### holdout-lift-attribution - Holdout cohorting and lift attribution statistics

Arm assignment by pure hash of (salt, tenant, experiment, member) via stableUnitInterval; attribution uses a two-proportion z-test with a self-written erf, MINIMUM_ARM_SIZE 30, MINIMUM_PER_OUTCOME 5, ALPHA 0.05 and reports no point estimate unless significant.

- Paths: `src/modules/retention/cohort.ts`, `src/modules/retention/attribution.ts`, `src/modules/retention/outcomes.ts`, `src/modules/retention/run.ts`, `src/lib/hash.ts`, `src/modules/retention/cohort.test.ts`, `src/modules/retention/outcomes.test.ts`, `src/modules/retention/run.test.ts`
- Interface: assignArm, twoProportionTest, attributionReport
- External deps and env vars: none
- Parameterise: Outcome definitions and thresholds.
- Gotchas: Arms come from a pure hash so assignment is stable across runs. No point estimate is reported unless significant (ALPHA 0.05, arms of at least 30, at least 5 per outcome).
- Tests that exist: Tests for cohort, outcomes and run (which exercises attribution); there is no attribution.test.ts.

### churn-risk-decision-stumps - Additive decision-stump churn risk with single-pass index

648-line explainable risk score built from additive decision stumps with a RiskIndex that builds all members in one pass.

- Paths: `src/modules/retention/risk.ts`, `src/modules/retention/risk.test.ts`, `src/modules/retention/view.test.ts`
- Interface: risk.ts score and RiskIndex
- External deps and env vars: none
- Parameterise: Feature definitions and stump thresholds.
- Gotchas: Explainable additive model; build the RiskIndex once per pass instead of per member.
- Tests that exist: risk.test.ts; src/modules/retention has 6 test files and 60 cases.

### leakage-reconciliation - Revenue leakage ledger (billed vs entered)

Reconciles what should have been billed against what was entered; recoverable and at-risk amounts are shown separately and never summed.

- Paths: `src/modules/leakage/ledger.ts`, `src/modules/leakage/reconcile.ts`, `src/modules/leakage/quantify.ts`, `src/modules/leakage/metrics.ts`, `src/modules/leakage/overrides.ts`, `src/modules/leakage/proxy.ts`
- Interface: reconcile, quantify, ledger
- External deps and env vars: none
- Parameterise: Domain-specific; reuse the never-sum rule.
- Gotchas: Recoverable and at-risk amounts must never be summed.
- Tests that exist: 2 test files and 30 cases.

### commission-rules-engine - Declarative versioned commission rules with dry-run simulator

Rules as data with versions and a dry-run simulator, evaluated into commission events.

- Paths: `src/modules/commission/rules.ts`, `src/modules/commission/evaluate.ts`
- Interface: rules.ts schema, evaluate.ts
- External deps and env vars: none
- Parameterise: Rule vocabulary and the event types.
- Gotchas: Only 10 tests; add cases before trusting it with payouts.
- Tests that exist: Only 10 test cases; commission is under-tested relative to money handled.

### ist-date-utils - Fixed-offset IST date and day-bucket helpers

Fixed UTC+5:30 arithmetic and minutesOfDay in the product timezone so results do not depend on the host timezone. Three overlapping implementations exist and should be merged into one.

- Paths: `src/lib/dates.ts`, `src/lib/dates.test.ts`, `src/modules/dashboard/ist.ts`, `src/modules/broadcasts/days.ts`
- Interface: dates.ts exports (minutesOfDay, day helpers), ist.ts, days.ts
- External deps and env vars: none
- Parameterise: Timezone offset becomes a parameter; consolidate the three files.
- Gotchas: Three overlapping helpers (lib/dates.ts, dashboard/ist.ts, broadcasts/days.ts) should be one. Never use Date.getHours() for product-time logic.
- Tests that exist: dates.test.ts; the Date.getHours() server-timezone bug (5.5 hour error) is documented.

### membership-lifecycle-state-machine - Membership lifecycle state machine and enrolment

LEGAL_TRANSITIONS table: activation needs a waiver and PAR-Q, lapse needs a lapse kind, and lapsed to active is absent so it goes through won_back. Plus enrolment, freeze, grace, cancel and renewal flows.

- Paths: `src/modules/membership/stateMachine.ts`, `src/modules/membership/enrolment.ts`, `src/modules/membership/grouping.ts`, `src/modules/membership/lifecycle.ts`, `src/modules/membership/freeze.ts`, `src/modules/membership/grace.ts`, `src/modules/membership/cancel.ts`, `src/modules/membership/renewal.ts`
- Interface: LEGAL_TRANSITIONS and transition guard
- External deps and env vars: none
- Parameterise: States and guards; the explicit transition table is the reusable idea.
- Gotchas: Activation needs a waiver and PAR-Q; lapse needs a lapse kind; lapsed to active is deliberately absent and goes through won_back.
- Tests that exist: 25 test files and 303 cases in src/modules/membership; only stateMachine, enrolment and grouping were read in depth.

### discount-approval-policy - Discount policy and approval thresholds

Approval needed above a basis-point threshold decided with a cross-multiplied integer comparison (no float) and an append-only discounts table.

- Paths: `src/lib/discount-approval.ts`, `src/lib/discount-approval.test.ts`, `src/modules/finance/discount-policy.ts`, `src/modules/finance/discount-decision.ts`, `src/modules/finance/discount-requests.ts`, `src/modules/finance/discount.ts`
- Interface: discount-approval.ts helpers and request/decision functions
- External deps and env vars: none
- Parameterise: Threshold source and approver roles.
- Gotchas: The threshold comparison cross-multiplies integers (basis points), no division or float. The discounts table is append-only.
- Tests that exist: discount-approval.test.ts; src/modules/finance has 9 test files and 119 cases.

### cash-close-pnl-budgets - Till cash close, P&L and budgets

End-of-day cash count and close, profit and loss and budgets for a gym.

- Paths: `src/modules/finance/cash-close.ts`, `src/modules/finance/cash-count.ts`, `src/modules/finance/pnl.ts`, `src/modules/finance/budget.ts`, `src/modules/finance/ledger.ts`, `src/modules/finance/collections.ts`, `src/modules/finance/expense.ts`
- Interface: cash-close, pnl and budget builders
- External deps and env vars: none
- Parameterise: Heavily domain-bound.
- Gotchas: Cash-close table screen-reader text once slid the phone page 16px sideways (UI detail).
- Tests that exist: 9 test files and 119 cases in src/modules/finance.

### pos-inventory-stock-ledger - POS sales and stock ledger

Stock level is the sum of append-only stock movements; sale numbering and GST backed out of MRP using allocate().

- Paths: `src/modules/inventory/ledger.ts`, `src/modules/inventory/pos.ts`, `src/modules/inventory/cart.ts`, `src/modules/inventory/stock.ts`, `src/modules/inventory/product.ts`, `src/modules/inventory/receipt.ts`, `src/lib/sale.ts`
- Interface: ledger, cart, pos, stock
- External deps and env vars: none
- Parameterise: Product model; the movements-as-ledger idea is the reusable core.
- Gotchas: Stock level is the sum of append-only movements, never an editable number. An e2e test that read shared stock flaked (3 vs 9).
- Tests that exist: 4 test files and 51 cases; e2e/inventory.spec.ts (one test read shared stock and flaked once).

### class-scheduling-waitlist - Class templates, bookings and waitlist

Templates are materialised into sessions idempotently; credits are taken at waitlist join (not promotion) so promotion cannot fail halfway; positions are compacted; a cancelled booking keeps its number as a demand signal.

- Paths: `src/modules/scheduling/classes.ts`, `src/modules/scheduling/booking.ts`, `src/modules/scheduling/calendar.ts`, `src/modules/scheduling/manage.ts`, `src/modules/scheduling/appointments.ts`, `src/modules/scheduling/candidates.ts`
- Interface: classes.ts, booking.ts
- External deps and env vars: none
- Parameterise: Session and credit model.
- Gotchas: Take credits at waitlist join, compact positions, keep cancelled booking numbers as a demand signal, and materialise templates idempotently.
- Tests that exist: 6 test files and 68 cases.

### payroll-engine - Staff payroll computation and runs

Computes pay from attendance, clock and activity and records payroll runs. Only the header and tests were skimmed.

- Paths: `src/modules/payroll/compute.ts`, `src/modules/payroll/run.ts`, `src/modules/payroll/attendance.ts`, `src/modules/payroll/clock.ts`, `src/modules/payroll/activity.ts`, `src/modules/payroll/forms.ts`
- Interface: compute.ts, run.ts
- External deps and env vars: none
- Parameterise: Pay rules.
- Gotchas: Only headers and test counts were reviewed.
- Tests that exist: 5 test files and 69 cases.

### lead-crm-followups - Enquiries, leads and follow-up tasks

Lead capture, duplicate detection that never merges on a phone match alone (phones are shared and recycled), follow-ups, timeline and calls.

- Paths: `src/modules/enquiries/leads.ts`, `src/modules/enquiries/followups.ts`, `src/modules/enquiries/duplicates.ts`, `src/modules/enquiries/timeline.ts`, `src/modules/enquiries/calls.ts`, `src/modules/enquiries/messages.ts`, `src/modules/enquiries/schemas.ts`, `src/modules/enquiries/list.ts`, `src/modules/enquiries/export.ts`
- Interface: leads, followups, duplicates
- External deps and env vars: none
- Parameterise: Stages and lead sources.
- Gotchas: Never merge people on a phone match; findMembersByPhone returns everyone.
- Tests that exist: 9 test files and 75 cases; only headers read.

### referral-loyalty-ledger - Referral rewards and loyalty ledger

Referral reward application and an append-only loyalty ledger.

- Paths: `src/modules/referrals/apply.ts`, `src/modules/referrals/rewards.ts`
- Interface: apply.ts, rewards.ts
- External deps and env vars: none
- Parameterise: Reward rules.
- Gotchas: Loyalty ledger is append-only.
- Tests that exist: 2 test files and 22 cases.

### training-plans-library - Workout and diet plans, exercise library, measurements

Fitness-specific plan authoring and assignment. Only headers were skimmed.

- Paths: `src/modules/training/library.ts`, `src/modules/training/workout.ts`, `src/modules/training/diet.ts`, `src/modules/training/assign.ts`, `src/modules/training/coverage.ts`, `src/modules/training/measurements.ts`, `src/modules/training/access.ts`, `src/modules/training/schemas.ts`
- Interface: library, workout, diet, assign
- External deps and env vars: none
- Parameterise: Gym domain only.
- Gotchas: Gym-only domain; only headers were reviewed.
- Tests that exist: 10 test files and 122 cases; e2e/training.spec.ts.

### daily-checklist - Daily opening/closing checklist with ticks

Per-branch recurring checklist with per-day ticks stored in checklistTicks.

- Paths: `src/modules/checklist/checklist.ts`, `src/modules/checklist/limits.ts`
- Interface: checklist.ts
- External deps and env vars: none
- Parameterise: Item templates and cadence.
- Gotchas: Small and self-contained; ticks are per day per item.
- Tests that exist: 1 test file and 15 cases; src/server/views/checklist.ts and checklist.test.ts.

### dashboard-figures - Dashboard figures, birthdays and expiry lists

Owner dashboard numbers bucketed by IST day.

- Paths: `src/modules/dashboard/figures.ts`, `src/modules/dashboard/birthdays.ts`, `src/modules/dashboard/expiry.ts`, `src/modules/dashboard/ist.ts`
- Interface: figures.ts
- External deps and env vars: none
- Parameterise: Figure definitions.
- Gotchas: Day buckets are IST; consolidate with the shared date helper.
- Tests that exist: 5 test files and 38 cases; e2e/dashboard.spec.ts.

### pwa-manifest-no-service-worker - Installable PWA manifests with deliberately no service worker

Console manifest, a per-member manifest route with Cache-Control private, no-store, app identity constants and a script that renders icons through Playwright Chromium. No service worker by design because an offline copy of a signed-in page is a risk.

- Paths: `src/app/manifest.ts`, `src/app/m/[token]/manifest.webmanifest/route.ts`, `src/components/shell/appIdentity.ts`, `scripts/make-app-icons.mjs`
- Interface: manifest.ts default export; manifest route handler
- External deps and env vars: @playwright/test (icon rendering)
- Parameterise: Names, colours and icon set.
- Gotchas: No service worker on purpose. The per-member manifest is Cache-Control private, no-store because it embeds a bearer token path.
- Tests that exist: e2e/portal.spec.ts exercises the portal; manifest route is small.

### view-model-layer - Server view-model layer and enforced layering

Dependency direction app to components to server/views to modules to server to lib; components import neither modules nor server and receive view models with money as a paise string; ui imports only lib. 17 view builders under src/server/views shape module data per page.

- Paths: `src/server/views`, `docs/ARCHITECTURE.md`
- Interface: one view builder per page returning serialisable props
- External deps and env vars: none
- Parameterise: Add an import-boundary lint (eslint no-restricted-imports) to enforce the layer table; eslint.config.mjs has no restricted-import rule, so the layering is held only by convention and the source-reading tests.
- Gotchas: Components must not import modules or server; money crosses the boundary as a paise string. This layering is not lint-enforced.
- Tests that exist: attendance.test.ts, billing.test.ts, checklist.test.ts, commission.test.ts, dashboard.test.ts, reports.guardrails.test.ts, staff.test.ts under src/server/views.

### browser-barcode-scanner - Camera QR scan via BarcodeDetector

A client component that scans QR codes with the browser BarcodeDetector API and no library.

- Paths: `src/components/kiosk/QrScanner.tsx`
- Interface: QrScanner React component
- External deps and env vars: none
- Parameterise: Callback and styling.
- Gotchas: BarcodeDetector is missing in some browsers and needs HTTPS and camera permission; add a fallback decoder.
- Tests that exist: Only the head was read; BarcodeDetector is not available in all browsers (add a fallback decoder).

### traceability-requirements-check - Requirement-to-test traceability check

81 functional requirements (15 areas; P0=48, P1=30, P2=3) in requirements.json; the script finds FR ids in test titles, regenerates TRACEABILITY.md and, with --check (npm run check:fr), fails if a P0 requirement has no test.

- Paths: `scripts/traceability.js`, `docs/requirements.json`, `docs/TRACEABILITY.md`
- Interface: npm run check:fr; FR-<n> in test titles
- External deps and env vars: none
- Parameterise: Requirement file path and priority rule.
- Gotchas: Requirement ids live in test titles (FR-<n>). FR-74 and FR-75 are not built and FR-35, 49, 73 have no test reference.
- Tests that exist: Runs in npm run verify. Five FRs currently have no test reference (FR-35, 49, 73, 74, 75); FR-74 and FR-75 are not built.

### source-reading-invariant-tests - Tests that read source to enforce architecture

Vitest tests that read source files and SQL as text to enforce rules: no app code may call can() or assertCan(), exports must not check account standing, every page needs a nav rule, derived gates cannot drift, and the SQL contains the RLS and append-only statements.

- Paths: `src/modules/tenancy/call-sites.test.ts`, `src/modules/portability/export.test.ts`, `src/modules/tenancy/gates.test.ts`, `src/components/shell/nav-pages.test.ts`, `src/components/shell/shell-access.test.tsx`, `drizzle/parity.test.ts`
- Interface: pattern: glob source, assert on text
- External deps and env vars: none
- Parameterise: The rules; copy the helper that walks files.
- Gotchas: They depend on file paths and text patterns, so moving files requires updating the tests; keep the shared file-walking helper small.
- Tests that exist: All six files run on every npm test.

### playwright-e2e-axe-suite - Playwright e2e with axe accessibility and design-system enforcement

21 specs; accessibility.spec.ts runs axe over about 60 routes in both themes, design-system.spec.ts enforces docs/DESIGN.md, and scripts/e2e-auth.sh starts three fresh servers (demo, required with SHOW_CODE, required with setup key) with random secrets because limits and the once-only setup key live in memory.

- Paths: `playwright.config.ts`, `e2e/accessibility.spec.ts`, `e2e/design-system.spec.ts`, `e2e/permissions.spec.ts`, `e2e/auth.spec.ts`, `scripts/e2e-auth.sh`
- Interface: npx playwright test; bash scripts/e2e-auth.sh
- External deps and env vars: @playwright/test 1.62.1, axe-core 4.13.0, `PLAYWRIGHT_BASE_URL`, `PLAYWRIGHT_CHROMIUM_PATH`, `AUTH_REQUIRED_URL`, `AUTH_SETUP_URL`, `AUTH_SETUP_KEY`, `AUTH_E2E_PORT`, `CI`
- Parameterise: Route list, theme switch and seeded identities.
- Gotchas: With PLAYWRIGHT_BASE_URL set no dev server starts. Never rebuild into the directory being served (use NEXT_DIST_DIR). Run sign-in e2e on fresh servers every time. Own your test data.
- Tests that exist: 21 specs with about 502 test() calls (docs/COMPETITIVE_COVERAGE.md reports 1,175 browser tests as of 2026-10-20). When PLAYWRIGHT_BASE_URL is set no dev server is started; CI uses 2 retries and 1 worker.

### vitest-quality-gate-config - Vitest config, server-only stub and one-command quality gate

vitest includes src/**/*.test.ts(x) and drizzle/**/*.test.ts, aliases @ and stubs server-only; npm run verify = check:money, typecheck, lint, vitest run, check:fr. ESLint enforces eqeqeq, no-console (warn and error allowed) and unused-vars with an underscore prefix.

- Paths: `vitest.config.ts`, `test/server-only-stub.ts`, `eslint.config.mjs`, `tsconfig.json`, `package.json`
- Interface: npm test, npm run verify
- External deps and env vars: vitest 2.1.9
- Parameterise: Include globs and the verify step list.
- Gotchas: There is no CI to run npm run verify. tsconfig.json still includes stale .next-rc2, .next-rc3 and .next-verify type dirs.
- Tests that exist: Used daily; but no CI workflow runs it (.github is absent) and tsconfig.json still lists stale .next-rc2, .next-rc3 and .next-verify type dirs.

### railway-deploy-api-scripts - Railway GraphQL deploy helper scripts

Six Node scripts calling the Railway GraphQL v2 API (serviceInstanceRedeploy, deployments, buildLogs, serviceDomainCreate, a projects/services/domains probe). Each duplicates its own sendGraphQL and each hardcodes a Railway API token and project/service/environment identifiers (see secrets).

- Paths: `scripts/trigger-deploy.js`, `scripts/check-deploy-status.js`, `scripts/poll-status.js`, `scripts/fetch-build-log.js`, `scripts/manage-getfit.js`, `scripts/test-railway.js`
- Interface: node scripts/<name>.js
- External deps and env vars: Railway GraphQL v2 (backboard.railway.com/graphql/v2)
- Parameterise: Token, project, service and environment ids must come from env vars; share one client.
- Gotchas: Contains a committed API token in all six files; sendGraphQL is copy-pasted six times. Rotate the token, purge history, and read it from an env var.
- Tests that exist: No tests; committed credential. Rewrite as one script reading the token from an env var.

### agent-and-skill-setup - Claude agents, vendored skills and surface notes

4 impeccable-* agents, 15 skills (impeccable v4.1.2 Apache-2.0 with 163 files and 13 taste skills from Leonxlnx/taste-skill pinned by computedHash in skills-lock.json) and per-surface design notes; PRODUCT.md follows impeccable product-schema 1.

- Paths: `.claude/agents`, `.claude/skills`, `skills-lock.json`, `.impeccable/surfaces/console.md`, `.impeccable/surfaces/landing.md`, `PRODUCT.md`
- Interface: .claude/agents/*.md, .claude/skills/*/SKILL.md
- External deps and env vars: none
- Parameterise: Pin and install by lock file rather than copying the tree.
- Gotchas: Vendored third-party skills (impeccable v4.1.2 under Apache-2.0, 13 taste skills from Leonxlnx/taste-skill) are about 5.4 MB; install by pinned lock file instead of copying.
- Tests that exist: Vendored third-party content (about 5.4 MB); check licences before copying. Not read in depth.

### project-constitution-docs - Constitution, invariant table and status-key documentation pattern

gemini.md is a constitution with 7 architectural invariants; ARCHITECTURE.md carries invariants I1-I17 each with an 'Enforced by' column pointing at a test or lint; the README holds the env-var table; COMPETITIVE_COVERAGE.md has 81 rows with Have/Partial/Not built/Skip and verification dates with build hashes. There is no CLAUDE.md or AGENTS.md.

- Paths: `gemini.md`, `docs/ARCHITECTURE.md`, `README.md`, `docs/COMPETITIVE_COVERAGE.md`, `progress.md`, `docs/DESIGN.md`
- Interface: Markdown templates
- External deps and env vars: none
- Parameterise: Replace invariants and keep the Enforced-by discipline.
- Gotchas: Docs drifted from code in three places (src/ai path, SQL sketch, seedTestDatabase); give each doc claim a test or mark it aspirational.
- Tests that exist: Docs drift exists: gemini.md refers to src/ai/guardrails (real: src/modules/ai/guardrails.ts), its SQL sketch differs from drizzle/schema.ts, and ARCHITECTURE.md names a seedTestDatabase() that does not exist.


## Not reusable

Domain-specific parts and why (do not lift; mine them for patterns only):

- Gym membership domain: plans, freeze/grace/cancel/renewal, PAR-Q and waiver gates (`src/modules/membership`, 54 files). The explicit transition table is the idea worth copying.
- Door access policy, desk reasons, occupancy, biometrics enrolment, kiosk administration (`src/modules/access` outside qr, credentials, snapshot, reconcile).
- Mandate headroom and RBI/NPCI limits (`src/modules/mandate`) and the billing run built around them.
- Fitness content: workouts, diets, exercise library, body measurements (`src/modules/training`, `src/components/training`).
- Class and PT scheduling, trainer availability, commissions, payroll, referrals and loyalty, inventory and POS.
- Gym copy and numbering: the `AKH/` invoice series, owner morning-summary wording, DPDP notice texts, retention message variants.
- `src/server/seed.ts` content (5,624 lines) and `src/server/db/seed-catalogue.ts`: the data is gym specific, only the PRNG and relative-date pattern transfers.
- The 127-page console, the portal and kiosk UIs and `src/components` (about 46K lines): presentational and owned by the experience lens.
- `.claude/skills/impeccable` and the 13 taste skills: vendored third-party content.

## Risks and secrets hygiene

- Committed credential: a hardcoded Railway API token (a 36-character literal assigned to a `token` constant) in `scripts/trigger-deploy.js`, `check-deploy-status.js`, `poll-status.js`, `fetch-build-log.js`, `manage-getfit.js` and `test-railway.js`, alongside Railway project, service, environment and deployment identifiers. Treat it as compromised: rotate it in Railway, remove it from git history, and read it from an env var. The value is intentionally not recorded here.
- `e2e/accessibility.spec.ts` hardcodes a member-portal link signed with the development secret. Low risk (not a production secret), but a link built from a default secret must never be valid in production; the retired default is rejected there.
- Default local Postgres connection string with default credentials appears in `.env.example`, `README.md` and `drizzle.config.ts`; it is a development default, not a secret, but should not be reused anywhere real.
- `.env.example` contains empty values only. `.gitignore` excludes `.env`, `.env*.local`, `.vercel` and `.railway`.
- Pattern scans for private keys, AWS, OpenAI/`sk-`, GitHub, Slack, Google, Razorpay (`rzp_`) and Bearer literals found nothing else.
- Operational risks: in-memory state loses everything on restart; rate limits, passkey challenges and the once-only setup key are per process and do not span instances; the scheduler tick is single process; `unsafeRaw` bypasses tenant scoping at 40 non-test call sites; RLS SQL is unproven against a real database; no CI; Sentry, OTel and the postgres driver are dead dependencies; `AKHARA_AUTH` defaults to `demo`, in which anyone acts as owner, so production must set `required`.
- Licences: vendored skills (Apache-2.0 impeccable, taste-skill) and `public/welcome/CREDITS.md` assets need review before reuse.

## Coverage

Every directory in the `git ls-files | cut -d/ -f1-3 | sort | uniq -c | sort -rn | head -60` output is either an inventory module (see paths in the inventory) or named here.

| Directory (tracked files) | Treatment |
| --- | --- |
| `.claude/skills/impeccable` (163), `.claude/skills/stitch-design-taste` (2) | Skipped: vendored third-party skills; only the head of `SKILL.md` and `skills-lock.json` read. Inventory: `agent-and-skill-setup`. |
| `src/app/(console)` (127), `src/app/welcome` (10), `src/app/kiosk` (6), `src/app/m` (20, manifest route only) | Skipped for page content: presentational routes owned by the experience lens. Platform bits inventoried (`pwa-manifest-no-service-worker`, `signed-link-access`). |
| `src/app/actions` (63) | Read `auth`, `website-enquiry`, `broadcasts-scheduler`; 16 test files named; inventoried through `server-action-wrapper` and consumers. Other action files skimmed by name only. |
| `src/app/g` (15), `src/app/signin` (4), `src/app/api` (3) | Read and inventoried (`public-enquiry-form-guard`, `staff-otp-signin`, `nav-access-and-search-filter`). |
| `src/components/*` (about 46K lines: members, shell, portal, finance, training, inbox, settings, staff, reports, door, schedule, enquiries, inventory, money, dashboard, retention, kiosk, website, today, commission, checklist) and `src/ui` (31 files, 5.1K lines) | Skipped as presentational and owned by the experience lens. Read only: `shell/navAccess.ts`, `settings/{zip,member-sheet}.ts`, `portal/link-origin.ts`, head of `kiosk/QrScanner.tsx`. |
| `src/modules/*` (25 folders) | Platform modules read in depth (tenancy, ai, payments, mandate, access core, consent, portability, reporting, conversations, broadcasts, retention, leakage, commission, billing). Header-skimmed only: membership (stateMachine, enrolment, grouping read), finance, inventory, scheduling, payroll, checklist, enquiries, summary, referrals, training, dashboard. |
| `src/server` (auth 29, views 24, db 5) | Read in depth except views (only `owner-summary.ts`) and `seed.ts` (architecture only). |
| `drizzle`, `edge`, `scripts`, `e2e`, `test`, `docs`, root configs | Read as described in the JSON coverage string; `docs/EXPORT_SCHEMA.md` (generated, 1,320 lines) skipped; 19 of 21 e2e specs not opened. |
| `public` (3.3 MB), `package-lock.json`, `node_modules`, build output | Skipped: binaries, assets, lockfile. Versions were taken from the lockfile only. |

Full coverage statement (same text as `platform.json`):

Read in depth: package.json, next.config.ts, tsconfig.json, eslint/vitest/playwright/drizzle/postcss configs, .env.example, .gitignore, skills-lock.json, gemini.md, PRODUCT.md, README.md, progress.md, docs/ARCHITECTURE.md, docs/COMPETITIVE_COVERAGE.md, docs/requirements.json, drizzle/README.md, the schema/RLS/parity files, src/server (db, action, session, scope, auth/*, portal, kiosk, owner-summary, views/owner-summary), src/middleware.ts, src/instrumentation.ts, src/lib (money, dates, hash, ids, link-secret, kiosk-token, staff-session, permission-preset, discount-approval, sale), src/modules tenancy, ai, payments, mandate, access (snapshot, reconcile, credentials, qr, posterCheckin), consent, portability, reporting, conversations, broadcasts, retention, leakage, commission, billing and edge/agent; all 11 files in scripts/ (Railway token literals redacted when read); e2e heads for accessibility and permissions. Header-skimmed only: membership (only stateMachine, enrolment, grouping), finance, inventory, scheduling, payroll, checklist, enquiries, summary, referrals, training, dashboard, src/server/seed.ts content (architecture only), docs/TRACEABILITY.md head, docs/DESIGN.md structure. Skipped with reason: .claude/skills (163 vendored impeccable files plus 13 third-party taste skills) and .claude/agents beyond one agent file; src/components (about 46K lines) and src/ui (31 files, 5.1K lines) and src/app/(console) (127 page files) and src/app/welcome as presentational code owned by the experience lens (only navAccess.ts, zip/member-sheet helpers, link-origin and QrScanner head were read); public/ assets (3.3 MB) and package-lock.json; docs/EXPORT_SCHEMA.md (generated, 1,320 lines); 21 e2e specs beyond the two heads; node_modules and build output. Verified absent: CLAUDE.md, AGENTS.md, findings.md, task_plan.md, WORK_LOG.md, TODO.md, PRD files, Dockerfile, railway/vercel config, CI workflows, health endpoint, webhook and edge-sync HTTP routes, Sentry/OTel wiring, any LLM SDK. No tests, typecheck or build were run (read-only survey); test counts come from grep and from docs/COMPETITIVE_COVERAGE.md (unit suite 239 files and 2,776 tests as of 2026-10-20 vs 240 files and about 2,646 it() calls counted now).
