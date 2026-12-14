# cc - platform survey (Foundry portfolio)

Repo: `/home/user/cc` (read-only). Lens: platform (everything except visual design). Surveyed 2026-12-14.

## Overview

Two apps in one repo: a generic Express + TypeScript starter and agencyos, a Next.js 16 / Auth.js v5 / Prisma-Postgres operations dashboard for a digital marketing agency (clients, retainers, content-calendar approvals, tasks, shoots, CRM) that is half live data and half mock, with no jobs, AI or integrations built and with permissions enforced only in the browser.

- **What it is.** `cc` holds two unrelated apps with no workspace tooling (separate package.json files; only agencyos has a lockfile). (1) The repo root is a generic Express 4 + TypeScript starter (health route, in-memory users CRUD, Docker, jest/supertest) and is not the product. (2) `agencyos/` is the real product: AgencyOS, an operations platform for a digital marketing agency (Merako Media, India) covering clients, monthly retainers and deliverable quotas, social content calendars with client approval, task boards, photo/video shoots, a sales CRM, ad campaigns and leads, team chat, reports and analytics.
- **Status.** Working prototype deployed to Vercel (region bom1). Roughly half the screens read and write Postgres through Prisma (clients, tasks, shoots, retainers, CRM leads, leads, campaigns, users, chat); the rest run on local state or mock data (calendar approvals, retainers editing, clients/new wizard, reports, parts of the dashboard, header notifications, analytics trend). WORK_LOG.md shows an AI-assisted build across sessions (branches `claude/...`, merge of PR #18 `claude/add-live-data-pages-EFtAd`).
- **Users.** The agency's internal team (admins, project managers, creatives) and a CLIENT role that exists in the permission model; single tenant, one agency.
- **Domain vocabulary.** client, retainer (monthly, with deliverable quotas), content calendar and calendar approval, post, shoot (workflow stages), task (auto-generated from calendar approval), CRM lead and pipeline stage, ad campaign, lead, chat channel, report, manifesto (brand microcopy). Money is INR with GST, locale en-IN.
- **Size.** 103 tracked files, about 28.5k lines excluding the lockfile (22,756 under the src directories, about 3.4k lines of markdown), 1.7 MB. agencyos has 15 dashboard pages plus /login and /, 16 API route files (15 with handlers, 36 handlers; one is the Auth.js re-export), a 553-line Prisma schema with 16 models, and 9 components and 7 lib files.
- **Deploy target.** Vercel with `regions: ["bom1"]` (agencyos/vercel.json); database is PostgreSQL (prisma/setup.sql is written for Supabase). The root Docker files target a generic Node host and were never shown to build.
- **Documentation.** README.md, WORK_LOG.md (200 lines, root) and docs/WORK_LOG.md (215), docs/PRD.md (853 lines, 30-row changelog), 7 SOPs under docs/sops/, docs/social-media-api-research.md (258 lines).

## Stack

- Next.js 16.1.6 App Router (Turbopack), React 19.2.3, TypeScript 5.9.3 (agencyos/)
- Tailwind CSS 4.1.18 via @tailwindcss/postcss, lucide-react 0.563.0, clsx 2.1.1, tailwind-merge 3.4.0
- next-auth 5.0.0-beta.30 (Auth.js v5, @auth/core 0.41.1), JWT sessions, Google + demo Credentials providers
- Prisma 5.22.0 + @prisma/client 5.22.0 on PostgreSQL (Supabase-oriented setup.sql); @auth/prisma-adapter installed but not wired
- ESLint 9 + eslint-config-next 16.1.6; tsx 4.21 for seeding; class-variance-authority installed but never imported
- Vercel (agencyos/vercel.json: framework nextjs, region bom1)
- Root starter: Express 4.22 (^4.21), helmet 7.2, cors 2.8, dotenv 16.6, TypeScript ^5.4.5 (5.9.3 resolved), ts-node-dev
- Root tooling: jest 29.7 + ts-jest + supertest 7.3, ESLint 8.57 + Prettier 3.10, Docker node:20-alpine + compose 3.8
- Absent: queue or cron runner, payments library, AI SDK, email or WhatsApp SDK, object storage, error tracking, CI config, Next middleware

Environment variable names (values never recorded):
- agencyos: `DATABASE_URL`, `NEXTAUTH_URL`, `NEXTAUTH_SECRET`, `AUTH_SECRET` (code accepts either secret name), `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `NODE_ENV`.
- Root starter: `NODE_ENV`, `PORT`, `CORS_ORIGIN` (the root .env.example also lists commented placeholders for DATABASE_URL, JWT_SECRET, API_KEY that nothing reads).
- Proposed only, in docs/social-media-api-research.md: `AYRSHARE_API_KEY`.

agencyos npm scripts: `dev` next dev; `build` = `prisma generate && next build`; `start`; `lint` eslint; `postinstall` prisma generate; `db:push`; `db:seed` = `npx tsx prisma/seed.ts`; `db:reset` = `prisma db push --force-reset && npm run db:seed`.

## Architecture

- **Layout.** Two independent packages in one git repo. Root: `src/app.ts` (Express app, exported for tests), `src/index.ts` (listen + graceful shutdown), `src/config/index.ts`, `src/middleware/errorHandler.ts`, `src/routes/{index,userRoutes}.ts`, `src/__tests__/`. Product: `agencyos/` (Next.js App Router).
- **agencyos/src/app.** `(dashboard)/` route group with a shared `layout.tsx` and 15 page files (ads, analytics, calendar, chat, clients, clients/[id], clients/new, crm, dashboard, reports, retainers, settings, shoots, tasks, team); `login/page.tsx`; `page.tsx` root; `api/*` with 16 route files; `globals.css` (design system tokens, design lens).
- **agencyos/src/lib.** `auth.ts` (Auth.js config), `auth-context.tsx` (client role and permission context), `theme-context.tsx`, `db.ts` (Prisma client singleton), `store.ts` (pure helpers: generateTasksFromCalendar, calculateRetainerDeliverables, filterBySearch), `utils.ts` (formatters, status colours), `manifesto.ts` (brand microcopy).
- **agencyos/src/components.** `layout/{sidebar,header}`, `ui/{modal,glass-card,social-icons}`, `approvals/approval-review-modal`, `calendar/post-editor`, `manifesto/quote-of-day`, `providers.tsx` (SessionProvider > ThemeProvider > AuthProvider).
- **Request flow.** Browser page (large single-file client components, up to 2048 lines) -> `fetch('/api/...')` -> route handler (`NextResponse.json`) -> `db` Prisma singleton -> PostgreSQL. No service layer, no shared validation, no API client wrapper: each page owns its fetch calls and types.
- **Access guard.** `(dashboard)/layout.tsx` is an async server component that calls `auth()` and `redirect('/login')`. There is no `middleware.ts`, so an unauthenticated GET /dashboard answers HTTP 200 with a streamed NEXT_REDIRECT payload (verified), and API routes are guarded one by one (or not at all).
- **State.** Server state is fetched per page; workflow state (calendar approval, shoot stages, CRM stage, chat DMs and reactions) is mostly held in React state and only partially persisted. `lib/store.ts` holds pure helper logic, not a store, despite its name.
- **Build output.** `next build` (Turbopack) yields 33 routes; only /login and /_not-found are static, everything else is dynamic server-rendered.
- **Rendering caveat.** ThemeProvider renders null until mounted, so server HTML is empty of visible text (verified on /login).

## Data model

Prisma 5.22 schema (`agencyos/prisma/schema.prisma`, 553 lines) on PostgreSQL; applied with `prisma db push` plus a hand-run `prisma/setup.sql` (16 CREATE TABLE); there is no `prisma/migrations` directory.

- **Auth.js tables:** User, Account, Session, VerificationToken (adapter-shaped, but the adapter is not wired and sessions are JWT, so Account, Session and VerificationToken are never queried).
- **Agency tables:** Client, Contract, RetainerMonth, SocialMediaCalendar, CalendarPost, Shoot, Task, Campaign, Lead, CRMLead, ChatChannel, ChatMessage.
- **Used by code:** 11 of 16 models are queried via `db.*` (user, client, task, shoot, retainerMonth, cRMLead, lead, campaign, chatChannel, contract, chatMessage). SocialMediaCalendar and CalendarPost are never queried: `api/calendars` serves an in-memory mock array.
- **Tenancy:** single tenant; no organisation or workspace id on any model.
- **Constraints:** unique (clientId, month, year) on RetainerMonth and SocialMediaCalendar; deleting a Client cascades to many child tables; optional FKs (assignees) use ON DELETE SET NULL (confirmed in setup.sql), so deleting a user silently unassigns work.
- **Weak spots:** JSON arrays and objects stored in String columns (default "[]", an SQLite-era choice), no indexes on foreign-key columns, there are no Prisma enum types (status and role columns are plain Strings), and the onboarding form's PAN, Aadhaar and bank fields appear only in the team-page form UI (not in the saved payload), with JSON-in-String columns that would store them in plaintext if wired.
- **Seeding:** `prisma/seed.ts` (873 lines) and an unauthenticated `api/seed` route (468 lines) both create demo users and sample agency data.

## Auth and access model

- **Library.** Auth.js v5 (next-auth 5.0.0-beta.30), JWT sessions with a 30-day maxAge, `trustHost: true` (auth.ts:17), handlers re-exported at `api/auth/[...nextauth]/route.ts`.
- **Secret.** `AUTH_SECRET` or `NEXTAUTH_SECRET`, with a hard-coded fallback literal at auth.ts:21 (see Risks).
- **Providers.** Google OAuth (auth.ts:35-45) and a Credentials provider named `demo` (auth.ts:25-33) that is registered unconditionally and has no password check; verified that demo login works with no auth env vars at all and that /api/auth/providers lists demo and google.
- **Session shape.** jwt callback (auth.ts:54-63) copies the Google access token into the JWT and hard-codes `token.role = 'CREATIVE'` (line 57); session user carries id and role. DEMO_USER declares ADMIN but the live session reports CREATIVE (verified). redirect callback at auth.ts:71-76.
- **Server guards.** Dashboard layout `auth()` + redirect. API routes: 20 handlers across 7 files check `auth()` for a session only; 16 handlers across 8 files (analytics, campaigns, chat/channels, chat/messages, crm-leads, leads, debug, seed) have no check. Verified live: /api/clients returns 401 unauthenticated while analytics, campaigns, leads, crm-leads, chat/channels and debug return 200.
- **RBAC.** Client-only. `lib/auth-context.tsx` defines ROLE_PERMISSIONS (lines 10-51) over 8 permissions: viewFinancials, editClients, manageTeam, viewAnalytics, exportData, manageSettings, viewRetainerValues, viewInvoices; `hasPermission` at 89-92. The role defaults to ADMIN when unknown (auth-context.tsx:77, retainers/page.tsx:366), i.e. fail-open.
- **Role vocabularies.** Three different sets (Prisma ADMIN|PROJECT_MANAGER|CREATIVE; auth-context ADMIN|MANAGER|TEAM_MEMBER|CLIENT; team page ACCOUNT_MANAGER and others) with duplicated mapping code (settings/page.tsx:132, team/page.tsx:1416-1461).
- **Mass assignment.** PATCH handlers for tasks (api/tasks/route.ts:114-160), retainers, users and shoots spread `...updates` into Prisma update calls, so any session can change any field including a user's role.
- **Missing:** no middleware, no per-resource ownership checks, no rate limiting, no CSRF beyond Auth.js defaults, no audit log, no password or invite flow (the settings invite modal cannot send).

## Integrations

- **Built:** Google OAuth sign-in (Auth.js provider) only. Google access token is copied into the JWT but nothing calls a Google API.
- **Planned in docs, not built:** WhatsApp Business, Telegram, Notion, Zoho, Blotato, Meta and Google Ads, Google Workspace, OpenAI or Claude, image AI, Ayrshare or Late for multi-platform publishing, Cloudflare R2 or S3 storage, Inngest or Trigger.dev, tRPC, shadcn/ui (PRD sections and docs/social-media-api-research.md).
- **Placeholders in UI:** reports share links point at a fake host (`https://app.agencyos.com/reports/view/${report.id}`, reports/page.tsx:385) and email send is an `alert()`.
- **Research asset:** docs/social-media-api-research.md (258 lines) compares social publishing APIs and proposes AYRSHARE_API_KEY; reusable as a decision record.

## Background work

- None. No queue, cron, webhook receiver, scheduled function or worker exists in code; the PRD plans Inngest or Trigger.dev but nothing imports them.
- Automation that exists runs synchronously in the browser: `generateTasksFromCalendar` (lib/store.ts:153-216) creates tasks on calendar approval (design -3 days, content -2 days, schedule on the day) and is invoked from calendar/page.tsx `generateTasksFromApproval` (line 975), not from a server job.
- `calculateRetainerDeliverables` (store.ts:219-238) is computed on read, not by a monthly rollover job; the hard-coded month 2 / year 2026 on the calendar and retainers pages shows no rollover exists.

## AI and LLM usage

- None implemented: no AI SDK, no prompt files, no model calls, no AI env vars.
- The visible 'AI insights' are static mock strings (`aiInsights` in clients/[id]/page.tsx) and Sparkles icons; the PRD lists OpenAI or Claude and image generation as future work.
- AI is used in the development process instead: WORK_LOG.md 'Rules for Claude' and the `claude/...` branch names show Claude Code authored most of the repo (see dev-process modules).

## Deploy and operations

- **agencyos:** Vercel, `agencyos/vercel.json` {framework nextjs, regions [bom1]}; `npm run build` = `prisma generate && next build`; `postinstall` also runs prisma generate. Database schema is pushed manually (`npm run db:push`, or run setup.sql in the Supabase SQL editor). No migrations, no CI, no preview-environment config in the repo.
- **Verified build:** `npm ci`, `prisma generate`, `tsc --noEmit` (0 errors) and `next build` (33 routes) succeed in a scratch copy with a dummy DATABASE_URL; `next build` does not need a live database.
- **Root starter:** multi-stage `Dockerfile` (node:20-alpine, non-root user, wget HEALTHCHECK on /health), `Dockerfile.dev`, `docker-compose.yml` (prod `app` and hot-reload `dev` services). The prod Dockerfile uses `npm ci` but there is no root lockfile, so it cannot build as committed.
- **Operations surface:** `GET /health` on the Express starter; on agencyos an unauthenticated `GET /api/debug` that reports env and DB state (and leaks prefixes of DATABASE_URL and GOOGLE_CLIENT_ID plus Prisma error text). No logger, no metrics, no error tracking, no alerting, no backups documented.
- **Secrets handling:** Vercel env vars; .env.example files hold placeholders only (no real secret found by pattern scan of tracked files).

## Testing

- **Root starter:** jest 29 + ts-jest + supertest; 12 tests (app.test.ts 3: /health, /api, 404; users.test.ts 9). Verified `npm test` passes 12/12. `npm run test:coverage` FAILS: branch coverage 63.63% under the 70% global threshold (errorHandler.ts lines 21-26 untested); statements 92.3, functions 91.66, lines 91.78.
- **Lint:** root `npm run lint` fails (3 errors: 2 parser, 1 prefer-const); agencyos eslint reports 24 errors and 140 warnings (132 no-unused-vars, 11 no-explicit-any, 5 react-hooks/set-state-in-effect, 4 no-unescaped-entities, 3 alt-text, 3 no-img-element, 2 exhaustive-deps, 2 purity). `tsc --noEmit` is clean for both.
- **agencyos:** no test runner, no test files, no e2e setup. Verification in this survey was by build plus live probing, not by repo tests.
- **Process-level QA:** SOP checklists (docs/sops) and WORK_LOG.md 'Build verified' notes are the only quality gates.

## Conventions and rules

- **WORK_LOG.md 'Rules for Claude':** Save First, Work Second; read the log first; update statuses; commit often; before ending, document feedback and blockers.
- **PRD policy:** docs/PRD.md is the single source of truth, updated before implementation, with a dated changelog (30 entries). In practice it drifted (see lessons).
- **SOPs:** 7 files in docs/sops/ (1,749 lines) mostly share one template: Purpose, Trigger, Owner, Timeline, Checklist, Quality Checkpoints, Escalation, AgencyOS Integration, Templates, and a closing manifesto line (SOPs 05 and 07 are shorter variants).
- **Git:** conventional-commit prefixes (`feat: ...`), branches named `claude/...`, PRs merged from those branches (PR #18).
- **Code style:** Prettier + ESLint at the root (strict TS); agencyos uses eslint-config-next, strict TS, `@/` import alias, Tailwind utility classes, dark glass design via CSS variables in globals.css, lucide-react icons, `cn()`-style class merging (clsx + tailwind-merge) in lib/utils.ts, en-IN / INR formatting helpers.
- **Absent:** CLAUDE.md, AGENTS.md, gemini.md, findings.md, progress.md, task_plan.md, TODO.md, PRODUCT.md, DESIGN.md and an architecture/ directory do not exist in this repo; the process rules live in WORK_LOG.md and the PRD.

## Hard-won lessons

Tags: [DOC] stated in repo documents; [CODE] observed in code; 'verified' means checked by running a build, tests or live probes in a scratch copy.

1. [DOC] Feedback and context were lost between sessions, which produced the WORK_LOG.md 'Save First, Work Second' protocol (WORK_LOG.md session of 2026-02-04): read the log first, update statuses, commit often, record feedback and blockers before ending.
2. [DOC] Login failed on the first Vercel deploy, so a demo Credentials provider was added, `trustHost: true` was set ('Required for Vercel'), both AUTH_SECRET and NEXTAUTH_SECRET were accepted, and the login page gained a Configuration-error message. Auth.js v5 on Vercel needs trustHost and a secret under either name.
3. [DOC] The 'Clients page not opening' report was closed as 'Build verified - links work, may need deployment sync': when a fix looks absent in production, first check that the deployed commit matches the branch.
4. [DOC] The first build shipped every API route on mock data ('Connect to real PostgreSQL / Replace mock data' stayed pending); live-data wiring landed later in PR #18 (claude/add-live-data-pages-EFtAd). Mock-only screens still remain: calendar approvals, retainers, clients/new, reports, parts of dashboard, header notifications.
5. [CODE] The PRD says it is the single source of truth and must be updated before implementation, yet it still describes Next 14, tRPC, shadcn/ui, Inngest, Cloudflare R2 and a blue-and-white theme, while the code is Next 16.1.6, plain route handlers, a dark glass theme (#050810) and has no jobs or storage. A doc policy without a check drifts.
6. [CODE] Several Prisma columns hold JSON in String fields (default "[]", e.g. schema.prisma:300 hashtags) and api/debug still prints 'Using default (SQLite)' while `*.db` is gitignored: an SQLite-era hangover on Postgres that blocks querying inside those fields.
7. [CODE] Three incompatible role vocabularies coexist (Prisma ADMIN|PROJECT_MANAGER|CREATIVE; auth-context ADMIN|MANAGER|TEAM_MEMBER|CLIENT; team page ACCOUNT_MANAGER and others) and the mapping code is duplicated in settings/page.tsx:132 and team/page.tsx:1416-1461. Define one role enum and one mapper.
8. [CODE, verified by running a build] The jwt callback hard-codes role 'CREATIVE' (auth.ts:57), so every signed-in session, including the demo user declared ADMIN, reports CREATIVE and the admin-only UI never renders.
9. [CODE, verified by probing a build] Authorization lives in the browser: ROLE_PERMISSIONS in auth-context.tsx is client-only, API routes at most check that a session exists, 8 of 15 route files have no auth() call (analytics, campaigns, chat/channels, chat/messages, crm-leads, leads, debug, seed), and PATCH handlers for tasks, retainers, users and shoots spread `...updates` straight into Prisma. Enforce permissions in the handler or a middleware, never only in the UI.
10. [CODE] UI workflow vocabularies are written into DB status columns that use a different vocabulary (shoot workflow stages and calendar approval statuses are mapped lossy via mapStatusToWorkflow, shoots/page.tsx:1416-1426), so state is lost on reload. The UI state machine and the schema enum must be one definition.
11. [CODE] The calendar and retainers pages hard-code useState(2) / useState(2026) for month and year (calendar/page.tsx:832-833, retainers/page.tsx), so the planner is frozen to one month.
12. [CODE] The analytics API fabricates numbers: Math.random at api/analytics/route.ts:80 and :99, previous = 0.9x and target = 1.1x at :105-107, on-time = 0.9x at :119. Mock-derived metrics must be labelled or removed before real users see them.
13. [CODE, verified by running a build] ThemeProvider returns null until mounted (theme-context.tsx:41-43), so server-rendered HTML for /login contains zero visible text: no SSR content, flash of blank page, bad for first paint and any crawler.
14. [CODE, verified by running scratch copies] Root starter is red on its own gates: Dockerfile `npm ci` cannot work (no root lockfile is committed), `npm run test:coverage` fails the 70% branch gate (63.63%), and `npm run lint` fails (2 parser errors because src/__tests__ is excluded from tsconfig, 1 prefer-const; the unquoted `src/**/*.ts` glob also skips app.ts and index.ts). agencyos has 24 lint errors and 140 warnings but tsc and `next build` pass.
15. [CODE, verified] List handlers swallow errors and answer 200 with [] or zeros (analytics, crm-leads, chat/channels, campaigns, leads), so a dead database is indistinguishable from an empty one; api/debug additionally echoes the raw Prisma error text including host:port.
16. [CODE] Several screens look finished but are not wired: CRM drag-and-drop is local-only (crm/page.tsx:361-392), the onboarding wizard submit is a console.log plus redirect (clients/new/page.tsx:210-214), settings Save/Export/Delete have no handlers, shoot creation is local-only (shoots/page.tsx:1524), the approval modal comment box only console.logs, and crm-leads uses `probability: body.probability || 20` which turns an explicit 0 into 20. Track UI-only features explicitly so demos do not over-promise.

## Module inventory

35 candidate modules. Scores: reuse (how useful elsewhere) and maturity (how complete and proven) are 1-5; coupling is to this repo's domain and styling; effort is the extraction cost (S, M, L).

| id | category | paths | reuse | maturity | coupling | effort |
|---|---|---|---|---|---|---|
| express-ts-service-skeleton | other | `src/app.ts`; `src/index.ts`; `src/config/index.ts`; `src/middleware/errorHandler.ts`; `src/routes/index.ts`; `tsconfig.json`; `.eslintrc.json`; `.prettierrc`; `.prettierignore`; `package.json` | 3 | 3 | low | S |
| node-docker-multistage-healthcheck | devops-deploy | `Dockerfile`; `Dockerfile.dev`; `docker-compose.yml`; `.env.example`; `.gitignore` | 4 | 2 | low | S |
| ts-jest-supertest-harness | testing-qa | `jest.config.js`; `src/__tests__/app.test.ts`; `src/__tests__/users.test.ts` | 4 | 3 | low | S |
| nextjs-vercel-prisma-deploy | devops-deploy | `agencyos/vercel.json`; `agencyos/package.json`; `agencyos/.env.example`; `agencyos/next.config.ts`; `agencyos/tsconfig.json`; `agencyos/eslint.config.mjs`; `agencyos/postcss.config.mjs`; `agencyos/.gitignore` | 5 | 3 | low | S |
| health-and-env-diagnostics | observability-security | `src/app.ts`; `Dockerfile`; `docker-compose.yml`; `agencyos/src/app/api/debug/route.ts` | 5 | 2 | low | S |
| authjs-v5-session-auth | auth-identity | `agencyos/src/lib/auth.ts`; `agencyos/src/app/api/auth/[...nextauth]/route.ts`; `agencyos/src/app/login/page.tsx`; `agencyos/src/app/(dashboard)/layout.tsx`; `agencyos/src/app/page.tsx`; `agencyos/src/components/providers.tsx` | 5 | 2 | low | M |
| client-side-rbac-permission-gate | rbac-tenancy | `agencyos/src/lib/auth-context.tsx`; `agencyos/src/app/(dashboard)/settings/page.tsx`; `agencyos/src/app/(dashboard)/retainers/page.tsx` | 4 | 2 | medium | S |
| prisma-postgres-data-layer | database-data | `agencyos/src/lib/db.ts`; `agencyos/prisma/schema.prisma`; `agencyos/prisma/seed.ts`; `agencyos/prisma/setup.sql`; `agencyos/package.json` | 5 | 3 | low | S |
| next-route-handler-crud-pattern | database-data | `agencyos/src/app/api/clients/route.ts`; `agencyos/src/app/api/clients/[id]/route.ts`; `agencyos/src/app/api/tasks/route.ts`; `agencyos/src/app/api/shoots/route.ts`; `agencyos/src/app/api/users/route.ts`; `agencyos/src/app/api/retainers/route.ts`; `agencyos/src/app/api/crm-leads/route.ts`; `agencyos/src/app/api/campaigns/route.ts`; `agencyos/src/app/api/leads/route.ts` | 3 | 2 | medium | M |
| dashboard-app-shell | layout-page-template | `agencyos/src/app/(dashboard)/layout.tsx`; `agencyos/src/components/layout/sidebar.tsx`; `agencyos/src/components/layout/header.tsx`; `agencyos/src/components/providers.tsx`; `agencyos/src/lib/theme-context.tsx`; `agencyos/src/app/layout.tsx` | 5 | 3 | medium | M |
| modal-dialog-primitive | ui-component | `agencyos/src/components/ui/modal.tsx` | 4 | 3 | low | S |
| inline-editable-cell | ui-component | `agencyos/src/app/(dashboard)/calendar/page.tsx`; `agencyos/src/app/(dashboard)/crm/page.tsx` | 3 | 2 | low | S |
| kanban-status-board-dnd | ui-component | `agencyos/src/app/(dashboard)/tasks/page.tsx`; `agencyos/src/app/(dashboard)/shoots/page.tsx`; `agencyos/src/app/(dashboard)/crm/page.tsx` | 4 | 2 | medium | M |
| notification-bell-dropdown | messaging-notifications | `agencyos/src/components/layout/header.tsx` | 4 | 1 | low | M |
| multi-step-wizard-form | forms-validation | `agencyos/src/app/(dashboard)/clients/new/page.tsx` | 4 | 2 | medium | M |
| approval-review-modal | ui-component | `agencyos/src/components/approvals/approval-review-modal.tsx` | 4 | 2 | low | M |
| multi-stage-content-approval-workflow | other | `agencyos/src/app/(dashboard)/calendar/page.tsx`; `docs/sops/03-content-approval-workflow.md`; `agencyos/prisma/schema.prisma` | 4 | 2 | medium | M |
| task-management-board | other | `agencyos/src/app/(dashboard)/tasks/page.tsx`; `agencyos/src/app/api/tasks/route.ts`; `agencyos/src/lib/store.ts`; `agencyos/prisma/schema.prisma` | 4 | 2 | medium | M |
| crm-sales-pipeline | domain-vertical | `agencyos/src/app/(dashboard)/crm/page.tsx`; `agencyos/src/app/api/crm-leads/route.ts`; `agencyos/prisma/schema.prisma` | 4 | 3 | medium | M |
| content-calendar-planner | domain-vertical | `agencyos/src/app/(dashboard)/calendar/page.tsx`; `agencyos/src/components/calendar/post-editor.tsx`; `agencyos/src/app/api/calendars/route.ts`; `agencyos/src/lib/store.ts`; `agencyos/prisma/schema.prisma` | 3 | 2 | high | L |
| retainer-quota-tracker | domain-vertical | `agencyos/prisma/schema.prisma`; `agencyos/src/app/api/retainers/route.ts`; `agencyos/src/app/(dashboard)/retainers/page.tsx`; `agencyos/src/lib/utils.ts`; `agencyos/src/lib/store.ts` | 3 | 2 | high | M |
| shoot-production-workflow | domain-vertical | `agencyos/src/app/(dashboard)/shoots/page.tsx`; `agencyos/src/app/api/shoots/route.ts`; `agencyos/prisma/schema.prisma`; `docs/sops/04-shoot-planning-execution.md` | 2 | 2 | high | M |
| ads-campaign-lead-tracker | domain-vertical | `agencyos/src/app/(dashboard)/ads/page.tsx`; `agencyos/src/app/api/campaigns/route.ts`; `agencyos/src/app/api/leads/route.ts`; `agencyos/prisma/schema.prisma` | 2 | 2 | high | M |
| team-chat-channels | realtime-sync | `agencyos/src/app/(dashboard)/chat/page.tsx`; `agencyos/src/app/api/chat/channels/route.ts`; `agencyos/src/app/api/chat/messages/route.ts`; `agencyos/prisma/schema.prisma` | 3 | 2 | medium | L |
| analytics-kpi-rollup-and-reports | analytics-reporting | `agencyos/src/app/api/analytics/route.ts`; `agencyos/src/app/(dashboard)/analytics/page.tsx`; `agencyos/src/app/(dashboard)/reports/page.tsx`; `agencyos/src/app/(dashboard)/dashboard/page.tsx` | 3 | 1 | high | M |
| admin-settings-console | admin-console | `agencyos/src/app/(dashboard)/settings/page.tsx` | 3 | 1 | medium | M |
| team-directory-and-allocation | admin-console | `agencyos/src/app/(dashboard)/team/page.tsx`; `agencyos/src/app/api/users/route.ts` | 3 | 2 | high | L |
| social-platform-icon-set | ui-component | `agencyos/src/components/ui/social-icons.tsx` | 3 | 3 | low | S |
| app-utils-formatters | other | `agencyos/src/lib/utils.ts`; `agencyos/src/lib/store.ts` | 4 | 3 | low | S |
| manifesto-microcopy-engine | other | `agencyos/src/lib/manifesto.ts`; `agencyos/src/components/manifesto/quote-of-day.tsx` | 2 | 2 | high | S |
| worklog-save-first-protocol | dev-process-agents | `WORK_LOG.md`; `docs/WORK_LOG.md` | 5 | 3 | low | S |
| prd-maintenance-policy-and-changelog | dev-process-agents | `docs/PRD.md` | 4 | 3 | low | S |
| sop-template-library | dev-process-agents | `docs/sops/01-client-onboarding.md`; `docs/sops/02-monthly-calendar-creation.md`; `docs/sops/03-content-approval-workflow.md`; `docs/sops/04-shoot-planning-execution.md`; `docs/sops/05-daily-execution.md`; `docs/sops/06-monthly-reporting.md`; `docs/sops/07-team-handoff-protocols.md` | 3 | 3 | medium | S |
| social-publishing-integration-research | third-party-integrations | `docs/social-media-api-research.md` | 3 | 1 | low | L |
| agency-domain-schema | domain-vertical | `agencyos/prisma/schema.prisma`; `agencyos/prisma/setup.sql`; `agencyos/prisma/seed.ts` | 2 | 2 | high | M |

## Module notes

### express-ts-service-skeleton - Express + TypeScript service skeleton

Express 4 + TS service skeleton: helmet + cors(origin from env), json/urlencoded parsing, /api router with a discovery root, GET /health, notFound + error middleware (AppError.statusCode, stack only in development), dotenv config object, graceful SIGTERM/SIGINT shutdown, strict tsconfig, ESLint + Prettier.

- **Interface:** default export `app` (src/app.ts) kept separate from listen() in src/index.ts so supertest can import it; config {nodeEnv, port, corsOrigin}; errorHandler/notFoundHandler; AppError {statusCode?}; npm scripts dev/build/start/test/test:coverage/lint/lint:fix/format
- **External deps and env vars:** express ^4.21.0 (resolved 4.22.3); cors ^2.8.5; helmet ^7.1.0 (7.2.0); dotenv ^16.4.5; typescript ^5.4.5 (resolved 5.9.3); ts-node-dev ^2.0.0; env: NODE_ENV, PORT, CORS_ORIGIN
- **Parameterise:** Drop the in-memory users demo (src/routes/userRoutes.ts); add request validation, auth, rate limiting, structured logger + request id; CORS_ORIGIN must not default to '*' in production; add a force-exit timer to shutdown; pin a lockfile; fix lint script quoting/tsconfig for tests
- **Evidence:** 12 supertest tests pass (verified by running in a scratch copy); tsc build passes; no production-use evidence; no CI
- **Tests that exist:** src/__tests__/app.test.ts (3 tests: /health, /api, 404) and src/__tests__/users.test.ts (9 tests)
- **Gotchas:**
  - Verified: `npm run lint` fails with 3 errors (2 parser errors because src/__tests__ is excluded from tsconfig while .eslintrc parserOptions.project points at it; 1 prefer-const at src/routes/userRoutes.ts:13).
  - lint script is `eslint src/**/*.ts` unquoted, so sh expands it without globstar (src/*/*.ts) and skips src/app.ts and src/index.ts.
  - Verified: `npm run test:coverage` exits non-zero: global branch coverage 63.63% < 70% threshold; errorHandler.ts 500-path (lines 21-26) untested.
  - Shutdown handlers for SIGTERM and SIGINT are copy-pasted and have no timeout, so a hung connection blocks exit.
  - errorHandler always console.error's err.stack and returns err.message to the client (leaks internal messages for 5xx).
  - No root package-lock.json is committed, so versions drift (TS ^5.4.5 resolved to 5.9.3 at survey time) and the Dockerfile `npm ci` cannot work.

### node-docker-multistage-healthcheck - Node multi-stage Dockerfile + compose with healthcheck

node:20-alpine two-stage build (npm ci + tsc, then prod-only deps), non-root user nodejs:1001, HEALTHCHECK via wget on /health, docker-compose with `app` (prod) and `dev` (bind mount + hot reload) services and a ${PORT:-3000} mapping.

- **Interface:** docker build -t cc-app .; docker-compose up app | dev; HEALTHCHECK GET http://localhost:3000/health
- **External deps and env vars:** node:20-alpine; env: NODE_ENV, PORT
- **Parameterise:** Commit a lockfile (npm ci needs it), replace deprecated `npm ci --only=production` with `--omit=dev`, parameterise the port in HEALTHCHECK/EXPOSE, add .dockerignore, drop obsolete compose `version: '3.8'`
- **Evidence:** No evidence it was ever built: the repo has no root lockfile so `npm ci` in the builder stage cannot succeed
- **Tests that exist:** none (not built in CI)
- **Gotchas:**
  - Root package-lock.json is not tracked (only agencyos/package-lock.json is), so `RUN npm ci` fails at the first stage; Dockerfile.dev uses `npm install` and would work.
  - No .dockerignore, so `COPY . .` copies node_modules/.git/agencyos into the builder context.
  - HEALTHCHECK port is hard-coded 3000 even though PORT is configurable.
  - docker-compose bind-mounts `.:/app` with an anonymous /app/node_modules volume; fine for dev, stale-volume prone.

### ts-jest-supertest-harness - ts-jest + supertest API test harness

Jest 29 + ts-jest preset, node environment, supertest against the exported Express app (no port binding), 70% global coverage threshold, lcov/html reports, @/ path alias.

- **Interface:** `npx jest`; tests `import request from 'supertest'; import app from '../app'`; coverageThreshold.global 70 for branches/functions/lines/statements
- **External deps and env vars:** jest ^29.7.0; ts-jest ^29.1.5; supertest ^7.0.0; @types/jest; @types/supertest
- **Parameterise:** Per-module coverage thresholds, test DB/setup hooks, isolation of module-level state between tests, a tsconfig.test.json so ESLint can lint tests
- **Evidence:** 12/12 passing when run; threshold gate fails on branches (63.63%) so the gate is real but currently red
- **Tests that exist:** This module is the tests (12)
- **Gotchas:**
  - users.test.ts relies on module-level in-memory state shared across tests and test order (PUT /api/users/1 mutates user 1).
  - Tests exist only for the Express scaffold; agencyos (22.7k lines of src) has zero tests.
  - moduleNameMapper maps @/ but tests use relative imports, so the alias is untested.

### nextjs-vercel-prisma-deploy - Next.js + Prisma + Vercel deploy baseline

Vercel project config (framework nextjs, region bom1) plus the scripts that make Prisma work on Vercel: `postinstall: prisma generate` and `build: prisma generate && next build`; db:push/db:seed/db:reset scripts; path alias @/* -> src/*; ESLint 9 flat config with eslint-config-next.

- **Interface:** npm run dev|build|start|lint|db:push|db:seed|db:reset; vercel.json {framework, regions}; .env.example lists DATABASE_URL, NEXTAUTH_URL, NEXTAUTH_SECRET, GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET
- **External deps and env vars:** next 16.1.6; react 19.2.3; prisma/@prisma/client 5.22.0; tsx ^4.21.0 (seed runner); eslint ^9 + eslint-config-next 16.1.6; tailwindcss ^4 + @tailwindcss/postcss; env: DATABASE_URL, NEXTAUTH_URL, NEXTAUTH_SECRET/AUTH_SECRET, GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET
- **Parameterise:** regions (bom1 = Mumbai) per app, project name, env var set per generated app, add engines/node version and CI
- **Evidence:** Verified in a scratch copy: `npm ci`, `prisma generate`, `tsc --noEmit` (clean) and `next build` (Next 16.1.6 Turbopack, 33 routes) all succeed; deployed to Vercel per WORK_LOG (PR #18 'add-live-data-pages')
- **Tests that exist:** none
- **Gotchas:**
  - `next build` succeeds but `eslint` reports 24 errors and 140 warnings (132 unused-vars, 11 no-explicit-any, 5 react-hooks/set-state-in-effect); lint is not a build gate.
  - next.config.ts is empty; no security headers, no `output` config, no image domains.
  - Two db bootstrap paths (db:push and hand-run prisma/setup.sql) with no drift check; no prisma/migrations directory.
  - Mixed env names: AUTH_SECRET (Auth.js v5) vs NEXTAUTH_SECRET (v4) both read; .env.example documents only the legacy NEXTAUTH_*.

### health-and-env-diagnostics - Health endpoint and env diagnostics

Two patterns: (1) GET /health -> {status:'ok', timestamp} wired into Docker HEALTHCHECK/compose healthcheck (good, tested); (2) a Next route /api/debug that reports DB connectivity + row counts + which env vars are set (useful idea, unsafe as written).

- **Interface:** GET /health -> 200 {status, timestamp}; GET /api/debug -> {database:{connected,message,counts}, env:{VAR:'Set'|'Missing'}}
- **External deps and env vars:** env names checked: AUTH_SECRET, NEXTAUTH_SECRET, NEXTAUTH_URL, GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, DATABASE_URL, NODE_ENV
- **Parameterise:** Admin-only (or build-time secret header) env diagnostics that reports only set/unset; separate liveness vs readiness (DB ping); version/commit field
- **Evidence:** /health has tests; /api/debug verified on a running build: unauthenticated 200
- **Tests that exist:** Express /health covered in src/__tests__/app.test.ts; /api/debug none
- **Gotchas:**
  - Verified: /api/debug has no auth and returns Prisma error text (including DB host:port) when the DB is down.
  - By code: it prints the first 30 chars of DATABASE_URL and the first 20 chars of GOOGLE_CLIENT_ID (route.ts lines 45 and 47); its own comment says REMOVE IN PRODUCTION.
  - /health does not check the DB, so it is liveness only.

### authjs-v5-session-auth - Auth.js v5 session auth (Google + demo credentials, JWT)

Auth.js v5 (next-auth 5.0.0-beta.30) config exporting {handlers, signIn, signOut, auth}: Google OAuth (prompt=consent, access_type=offline), a Credentials 'demo' provider, JWT sessions (30 days), trustHost for Vercel, same-origin redirect callback, custom /login page with error-code mapping, server-layout guard that redirect()s unauthenticated users, session type augmentation (id, role).

- **Interface:** server: `const session = await auth()`; route file re-exports `handlers` (GET, POST); client: <SessionProvider>, signIn('google'|'demo', {callbackUrl}), signOut({callbackUrl}); login page maps ?error=Configuration|AccessDenied|Verification
- **External deps and env vars:** next-auth 5.0.0-beta.30 (@auth/core 0.41.1); @auth/prisma-adapter 2.11.1 (installed, NOT wired); env: AUTH_SECRET or NEXTAUTH_SECRET, NEXTAUTH_URL, GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET
- **Parameterise:** Gate the demo provider behind an explicit env flag and remove the literal secret fallback (throw at boot if no secret in production); load role from the DB (PrismaAdapter or jwt-callback lookup) instead of constant; email/domain allow-list; provider list and brand copy from config; typed role enum shared with RBAC
- **Evidence:** Verified on a local production build with no auth env vars: demo login succeeds (302) and /api/auth/session returns a session; used by 7 authenticated route files and the dashboard layout
- **Tests that exist:** none
- **Gotchas:**
  - Verified: the demo provider authorize() always returns the demo user and is registered unconditionally, so any deployment is one click from a session; with no AUTH_SECRET it signs with the hard-coded fallback secret literal (auth.ts line 21; value deliberately not copied here).
  - Verified: jwt callback sets token.role = 'CREATIVE' for every sign-in (auth.ts line 57), so the demo user declared role 'ADMIN' gets session role 'CREATIVE'; admin UI never appears.
  - No email/domain allow-list: any Google account can sign in; there is no User row lookup, so DB users and sessions are unrelated (Account/Session/VerificationToken tables unused).
  - callbacks.jwt copies the Google access_token into the session JWT (encrypted cookie) although nothing reads it; offline access is requested but refresh tokens are not stored.
  - Unauthenticated page access is a streamed NEXT_REDIRECT inside an HTTP 200 (verified), there is no middleware/proxy file.
  - Login page 'Quick Demo Login' button is always rendered.

### client-side-rbac-permission-gate - Role -> permission map with React gates

Static ROLE_PERMISSIONS matrix (ADMIN, MANAGER, TEAM_MEMBER, CLIENT x 8 permissions such as viewFinancials, manageTeam, exportData) exposed through AuthProvider/useAuth (hasPermission, isAdmin, isManager) and the <PermissionGate> and <AdminOnly> components; used to hide financial data and admin tabs.

- **Interface:** type UserRole = 'ADMIN'|'MANAGER'|'TEAM_MEMBER'|'CLIENT'; ROLE_PERMISSIONS[role][permission]; useAuth(): {user,isLoading,hasPermission(p),isAdmin,isManager}; <PermissionGate permission fallback>; <AdminOnly fallback>
- **External deps and env vars:** next-auth/react useSession
- **Parameterise:** Move the matrix to a shared typed module imported by BOTH client gates and a server `requirePermission(session, p)` used in every route handler; fail closed when role is missing; permission names from app config; add tenant scoping
- **Evidence:** Used on settings (admin tabs), retainers (financial columns); WORK_LOG item 17 marks it done; enforcement is UI-only
- **Tests that exist:** none
- **Gotchas:**
  - UI-only: API routes only check that a session exists (verified), so any signed-in user can PATCH /api/users with {id, role:'ADMIN'} (route spreads body into prisma update).
  - Fail-open default: role falls back to 'ADMIN' when the session has no role (auth-context.tsx line 77; retainers/page.tsx line 366).
  - Three role vocabularies in one app: Prisma User.role ADMIN|PROJECT_MANAGER|CREATIVE, auth-context ADMIN|MANAGER|TEAM_MEMBER|CLIENT, team page ADMIN|ACCOUNT_MANAGER|CONTENT_CREATOR|DESIGNER|...; mapping code is duplicated in settings/page.tsx:132 and team/page.tsx:1416-1461.
  - Because the jwt callback writes role 'CREATIVE', `ROLE_PERMISSIONS['CREATIVE'][p]` would throw a TypeError if hasPermission were called (latent; only isAdmin is used today).
  - `as any` casts on session.user (2 ESLint errors).

### prisma-postgres-data-layer - Prisma + Postgres data layer (client singleton, Auth.js tables, seed, SQL export)

PrismaClient globalThis singleton (dev hot-reload safe, error-only logging in prod), Auth.js adapter-compatible User/Account/Session/VerificationToken models, cuid ids, createdAt/updatedAt on every model, composite uniques for (clientId, month, year), idempotent upsert seed script (tsx), and a generated setup.sql for pasting into the Supabase SQL editor.

- **Interface:** import { db } from '@/lib/db' (also exported as `prisma`); npm run db:push | db:seed | db:reset; prisma/setup.sql
- **External deps and env vars:** @prisma/client 5.22.0; prisma 5.22.0; @auth/prisma-adapter 2.11.1; tsx; env: DATABASE_URL
- **Parameterise:** Use Json/jsonb or relations instead of String JSON; real migrations (prisma migrate) plus CI drift check against setup.sql; add @@index on FK columns; tenant id on every model; separate demo seed from production bootstrap
- **Evidence:** 11 of 16 models queried by 14 route files in a deployed app; schema generates cleanly (verified: prisma generate 5.22.0)
- **Tests that exist:** none (no DB tests)
- **Gotchas:**
  - Arrays/objects are stored as JSON strings in TEXT columns (contacts, goals, platforms, hashtags, checklist, reactions...) and JSON.parse'd on every read; the /api/debug fallback text 'Using default (SQLite)' and `*.db` in .gitignore show this is an SQLite-era choice kept after moving to Postgres.
  - No @@index on any foreign-key column (Postgres does not auto-index FKs); only unique constraints exist.
  - No prisma/migrations directory: db push + hand-run setup.sql, so there is no migration history and no drift guard.
  - Two seed implementations with different identities (prisma/seed.ts upserts demo@agencyos.app; api/seed/route.ts creates nikhil@merako.in and others).
  - Account, Session, VerificationToken, SocialMediaCalendar and CalendarPost are never queried by code (grep of db.<model>).
  - setup.sql is a generated artifact (16 CREATE TABLE, FK statements) that can drift from schema.prisma.

### next-route-handler-crud-pattern - Next.js route-handler CRUD pattern over Prisma

Repeated shape for every resource: `auth()` -> 401, parse query filters, prisma findMany with `select` includes, map to a view shape (ISO dates, JSON.parse'd arrays, nested {id,name}), try/catch -> JSON error with 500; POST/PATCH build data explicitly or spread the body. Dynamic segment uses Next 15+ `params: Promise<{id}>`.

- **Interface:** GET/POST/PATCH/PUT/DELETE exports per route.ts; filters via searchParams (status, clientId, assigneeId, month, year, stage, source)
- **External deps and env vars:** next/server NextRequest/NextResponse; @/lib/auth; @/lib/db
- **Parameterise:** Generate handlers from a resource config (model, filters, view mapper, zod schema, permission) instead of copy-paste; uniform error envelope; pagination; ownership/tenant scoping; allow-list updatable fields
- **Evidence:** 36 handlers across 15 files; live against Postgres in the deployed app per WORK_LOG; no tests
- **Tests that exist:** none
- **Gotchas:**
  - 8 of 15 route files have no auth() call (analytics, campaigns, chat/channels, chat/messages, crm-leads, leads, debug, seed): 16 handlers are open. Probed on a running build: analytics, campaigns, leads, crm-leads, chat/channels and debug all return 200 without a session, while /api/clients returns 401.
  - Mass assignment: tasks PATCH (`...updates`), retainers PATCH (`data: updates`), users PATCH (`data: updates`), shoots PATCH (`...updates`) pass client-supplied fields straight into prisma update, including users.role.
  - Several GET handlers swallow errors and return 200 with [] or zeros (campaigns, leads, crm-leads, chat/*, analytics), which hides outages (verified with the DB unreachable).
  - Probable bug (code reading, not executed against a DB): tasks edit sends tags as an array and dueDate as 'YYYY-MM-DD' or '' into Prisma String/DateTime fields -> save would 500 (tasks/page.tsx:763-778 vs api/tasks/route.ts:122-129).
  - crm-leads POST uses `probability: body.probability || 20`, so an explicit 0 becomes 20.
  - Response shaping duplicated per verb; casing is inconsistent (crm/campaign/lead status lowercased on output, uppercased on input).
  - DELETE /api/clients/[id] hard-deletes and cascades to contracts, retainers, calendars, posts, shoots, tasks, campaigns, leads.

### dashboard-app-shell - Authenticated dashboard shell (sidebar, header, theme, providers)

Server layout that guards on auth() then renders a fixed collapsible sidebar (state in localStorage 'sidebar-collapsed', mobile drawer with overlay, active-link detection, sign-out) and per-page <Header title description action> with search box, light/dark toggle (localStorage 'agencyos-theme', `.light` class on <html>) and notification bell. Providers chain: SessionProvider > ThemeProvider > AuthProvider.

- **Interface:** navigation[] = {name, href, icon}; <Sidebar/>; <Header title description? action?/>; useTheme(); useSidebarState(); <Providers>
- **External deps and env vars:** lucide-react 0.563.0; next/navigation usePathname/useRouter; next-auth/react; tailwindcss 4
- **Parameterise:** Nav items and brand/tagline from config; per-role nav filtering; localStorage keys namespaced per app; move <Header> into the layout; real search
- **Evidence:** Wraps all 15 dashboard pages in a deployed app; no tests
- **Tests that exist:** none
- **Gotchas:**
  - Verified: ThemeProvider returns null until mounted (theme-context.tsx lines 41-43), so the server HTML of every page, including /login, contains zero visible text; content only appears after hydration.
  - setState inside useEffect in ThemeProvider and sidebar triggers 5 react-hooks/set-state-in-effect lint errors.
  - Header search input has no handler; notification list is a hard-coded mock (see notification-bell-dropdown).
  - Sidebar width classes (w-20/w-64) are duplicated in the spacer div; keep in sync manually.
  - Each page imports its own <Header> instead of the layout owning it.

### modal-dialog-primitive - Modal dialog primitive

Controlled modal: isOpen/onClose/title/size (sm..full), Escape-to-close, backdrop click, body scroll lock, scrollable body, header with close button.

- **Interface:** <Modal isOpen onClose title? size?='md'>{children}</Modal>
- **External deps and env vars:** lucide-react
- **Parameterise:** Theme classes (glass-strong), focus trap + return focus, aria-modal/role=dialog/labelledby, portal, stacking for nested modals
- **Evidence:** Imported by calendar page, post-editor, approval-review-modal, settings page; other pages re-implement overlays inline
- **Tests that exist:** none
- **Gotchas:**
  - No focus trap, no aria attributes, rendered in place (no portal).
  - Cleanup sets document.body.style.overflow = 'unset', which clobbers any other scroll lock when modals nest.
  - reports ShareReportModal and the crm LeadModal do not import Modal and hand-roll their own overlays, so behaviour is inconsistent.

### inline-editable-cell - Click-to-edit table cell

EditableCell: shows text, click turns it into input/textarea, Enter saves (single line), Escape cancels, blur saves, placeholder 'Click to edit...'. Implemented twice (calendar/page.tsx:259-326, crm/page.tsx:84-125).

- **Interface:** <EditableCell value onChange(value) type='text' multiline? className?/>
- **External deps and env vars:** 
- **Parameterise:** Type variants (number, select, date), validation hook, async save with pending/error state, a11y (role, aria-label), controlled external value sync
- **Evidence:** Defined in the calendar and crm pages (PRD changelog also claims retainers/ads tables); duplicated code
- **Tests that exist:** none
- **Gotchas:**
  - editValue is initialised once from props and never re-synced if `value` changes from outside while not editing.
  - Both Enter and blur call the save path, so onChange can fire twice for one edit.
  - Two copies exist (calendar and crm); extract one.

### kanban-status-board-dnd - Kanban status board with HTML5 drag and drop

Three kanban boards built on native draggable/dataTransfer: columns from a stage list, dragged id state, dragOver highlight, drop -> PATCH status -> local state update (tasks, shoots) or local-only (crm). Stage config objects carry label/color/icon.

- **Interface:** handlers: handleDragStart(e,id), handleDragOver(e,stage), handleDragLeave, handleDrop(e,stage); config: stageOrder[], stageConfig{label,color,icon}; PATCH /api/<res> {id|shootId, status}
- **External deps and env vars:** lucide-react; native HTML5 DnD (no library)
- **Parameterise:** One generic <KanbanBoard columns items onMove renderCard> with optimistic update + rollback; touch/keyboard support (dnd-kit); WIP limits; column ordering within a stage
- **Evidence:** Tasks and shoots persist moves via API; crm does not
- **Tests that exist:** none
- **Gotchas:**
  - crm drop only calls setLeads (crm/page.tsx:382-392): stage changes are lost on reload.
  - shoots drop PATCHes a workflow-stage value (e.g. 'SHOT', 'EDITING', 'POSTED') into Shoot.status whose schema vocabulary is SCHEDULED|CONFIRMED|IN_PROGRESS|COMPLETED|CANCELLED|RESCHEDULED; mapStatusToWorkflow (shoots/page.tsx:1416-1426) only knows the schema values, so reloaded shoots fall back to SCHEDULED.
  - Error handling is alert() with no rollback of optimistic state; HTML5 DnD does not fire on touch devices.
  - Board code is embedded in 1,100-1,800 line page files, which makes extraction costly.

### notification-bell-dropdown - Notification bell dropdown

Bell icon with unread badge, dropdown list with per-type icon/color (task, deadline, feedback, collaboration, review), mark one/all read, clear, click-through navigation via router.push(link). Data is a static mockNotifications array with manifesto subtext.

- **Interface:** notifications[] = {id,type,title,message,subtext,time,read,link}; markAsRead, markAllAsRead, clearNotification
- **External deps and env vars:** lucide-react; next/navigation
- **Parameterise:** Notification table + API (list, mark read), delivery channels (email/WhatsApp/Telegram/push), per-user preferences, realtime or polling, relative-time formatting
- **Evidence:** UI only; no persistence or sender anywhere in the repo; PRD lists WhatsApp/Telegram as unbuilt
- **Tests that exist:** none
- **Gotchas:**
  - State is local to the component and resets on navigation/reload.
  - SOP 03 describes notification triggers (PM notified on INTERNAL_REVIEW etc.) but nothing emits them.

### multi-step-wizard-form - Multi-step onboarding wizard form

6-step wizard (Basic Info, Services, Business, Content, Contacts, Commercial): step tabs with completed state, per-step canProceed() gate, array fields with add/remove (competitors, USPs, goals, do-not-post), repeatable contacts with a single primary toggle, service/platform multi-select chips.

- **Interface:** steps[]; formData state; canProceed(step) switch; addToList/removeFromList(field,value); contact add/update/remove/setPrimary
- **External deps and env vars:** lucide-react; next/navigation
- **Parameterise:** Declarative step schema (fields, validators via zod) driving render + gating; persisted draft; inline field errors; async submit with API call
- **Evidence:** UI only; draft state is local
- **Tests that exist:** none
- **Gotchas:**
  - handleSubmit is a stub: console.log + router.push('/clients'); the client is never saved (clients/new/page.tsx:210-214).
  - Validation is a boolean gate with no messages; emails and phone are unvalidated.
  - Team members for the account-manager select are a hard-coded array, not loaded from /api/users.

### approval-review-modal - Approval review modal (media carousel + comments + decision)

Modal for reviewing a submitted item: image/video carousel with prev/next, metadata, comment thread (client vs internal), and three decisions (approve with optional comment, reject and request-revision both requiring a comment).

- **Interface:** <ApprovalReviewModal isOpen onClose approval onApprove(id, comment?) onReject(id, comment) onRequestRevision(id, comment)/>; ApprovalData {id, client, type, title, media[], comments[], status: pending|approved|rejected|revision_requested}
- **External deps and env vars:** components/ui/modal; lucide-react
- **Parameterise:** Backing API + persisted comments, attachment storage, reviewer identity from session, notification on decision
- **Evidence:** Wired on the dashboard with mock data; handlers only console.log (dashboard/page.tsx:397-410)
- **Tests that exist:** none
- **Gotchas:**
  - All three decision handlers are console.log placeholders ('In real app, this would call an API').
  - Adding a comment only console.logs and clears the box (approval-review-modal.tsx:115-118); it is not appended or saved.

### multi-stage-content-approval-workflow - Two-stage (internal then client) approval workflow

State machine for a calendar: DRAFT -> INTERNAL_REVIEW -> INTERNAL_APPROVED -> CLIENT_REVIEW -> CLIENT_APPROVED (+ CHANGES_REQUESTED), with approver name/date audit fields, visual progress indicator, 'Send to Client' share step, and auto-generation of design/content/schedule tasks when the client approves. Documented as SOP 03 with timeboxes (internal 24h, client 48h, revisions 24h, 2 included rounds).

- **Interface:** CalendarApprovalStatus union; handleCalendarApproval(calendarId, 'internal'|'client'); handleSendToClient(calendar); CalendarApprovalModal
- **External deps and env vars:** 
- **Parameterise:** Generic stage list + transition table + role-per-transition; persisted audit log (who/when/note); reminders (escalate after 48h per SOP); notifications; server-side transition guard
- **Evidence:** SOP written in detail; UI implemented on mock state; DB model only has single-stage approvedById/approvedAt
- **Tests that exist:** none
- **Gotchas:**
  - Status vocabularies disagree: Prisma SocialMediaCalendar.status is DRAFT|PENDING_APPROVAL|APPROVED|IN_PROGRESS|COMPLETED while UI/SOP use the five-stage names; neither side maps to the other.
  - Approver identity is hard-coded 'Current User' / 'Client Representative' (calendar/page.tsx:948,953).
  - Task auto-generation only console.logs and shows alert('... tasks auto-generated') (calendar/page.tsx:968-970); nothing is saved.
  - No server-side transition guard and no audit table; /api/calendars is an in-memory array that resets per server instance.
  - Hard-coded currentMonth=2, currentYear=2026 (calendar/page.tsx:832-833) so the page is frozen on Feb 2026.

### task-management-board - Task board with departments, priorities and filters

Task model (priority LOW..URGENT, status TODO|IN_PROGRESS|REVIEW|COMPLETED|BLOCKED, department, assignee, client, due date, tags) with list/kanban views, department tabs, client/assignee/priority/search filters, attachments, edit modal, random completion micro-copy, and generateTasksFromCalendar(posts) that makes design (-3d), content review (-2d) and schedule (0d) tasks per post.

- **Interface:** GET/POST/PATCH /api/tasks (filters status, clientId, assigneeId); generateTasksFromCalendar(posts, clientName, clientId); filterBySearch(items, query, fields); getUniqueValues(items, key)
- **External deps and env vars:** @prisma/client; lucide-react
- **Parameterise:** Department list and default assignees from config; due-date offsets; subtasks/dependencies (PRD asks, schema lacks); real attachment storage; audit trail
- **Evidence:** DB-backed list/create/status-drag; edit path likely broken (see crud pattern); no tests
- **Tests that exist:** none
- **Gotchas:**
  - Edit-modal save likely fails (tags array and dueDate string sent into Prisma String/DateTime columns).
  - BLOCKED exists in schema comments but not in the UI TaskStatus union (tasks/page.tsx:43).
  - completedAt is set on COMPLETED but never cleared when a task is reopened; createdById is never set.
  - Attachments use URL.createObjectURL (lost on reload; no storage).
  - generateTasksFromCalendar defaults assignees to hard-coded names in store.ts:169,187,204.

### crm-sales-pipeline - CRM sales pipeline (kanban/table/cards)

CRMLead model (company, contact, source, stage PROSPECT..WON|LOST, value, probability, nextFollowUp, assignedTo) with full CRUD API, kanban/table/card views, search + stage filter, and pipeline metrics (active leads, pipeline value, weighted pipeline = value x probability, won value).

- **Interface:** GET/POST/PATCH/DELETE /api/crm-leads (?stage, ?source, ?id); stageOrder[], stageConfig; metrics reducers in page
- **External deps and env vars:** @prisma/client
- **Parameterise:** Stage list + default probability per stage (PRD: 20/30/50/60/75/100/0) as config; owner = User FK; activity log; multi-tenant; unauthenticated API must be protected
- **Evidence:** DB-backed CRUD in a deployed app; stage drag not persisted; no tests
- **Tests that exist:** none
- **Gotchas:**
  - All four handlers are unauthenticated (no auth() call).
  - Drag-and-drop stage change is local-only (lost on reload).
  - `body.probability || 20` turns an explicit 0 into 20; per-stage default probabilities from the PRD are not applied by the server.
  - assignedTo is free text, not a User FK; stage is stored uppercase and returned lowercase.

### content-calendar-planner - Social content calendar planner

Monthly calendar per client: Google-Sheet-style list view with inline editing, month grid with click-to-add, post editor modal (type, platform, concept suggestions, photo copy, caption, hashtags, media files, status), share-calendar modal, and the approval workflow. Prisma models SocialMediaCalendar/CalendarPost exist but are unused.

- **Interface:** CalendarPost {id,date,day,type,platform,concept,photoCopy,description,hashtags,status,clientId,mediaFiles?}; PostEditorModal {isOpen,onClose,post,onSave,isNew}
- **External deps and env vars:** lucide-react; components/ui/modal
- **Parameterise:** Use the Prisma models; platform list from config; posting adapter (see social-publishing-integration-research); month/year from today instead of constants
- **Evidence:** UI-complete on mock data; /api/calendars is an in-memory array; no DB calls for calendars/posts anywhere
- **Tests that exist:** none
- **Gotchas:**
  - Not persisted anywhere: mockPosts/mockCalendars live in component state; /api/calendars uses module-level arrays that reset per serverless instance.
  - Hard-coded month=2/year=2026 and selectedClient='1'.
  - Two incompatible CalendarPost types (store.ts vs post-editor.tsx) and a third in the Prisma schema (postType/scheduledDate/caption).
  - Media upload uses object URLs; share link is generated client-side.

### retainer-quota-tracker - Retainer quota vs delivered tracker (with contract terms)

RetainerMonth (unique per client+month+year) holds quotas vs delivered per deliverable type (posts, stories, reels, shoots, ad campaigns), five team-role FKs, ad budget/spent, invoice status (NOT_SENT|SENT|PAID|OVERDUE); Contract holds monthly fee, GST, auto-renewal, hike %, notice days and ownership terms. Progress = round(delivered/quota*100); at-risk below 40% (retainers page) and health bands excellent >=85, at_risk <60 (analytics API).

- **Interface:** GET/POST/PATCH /api/retainers (?clientId ?month ?year ?status); calculateProgress(delivered, quota); calculateRetainerDeliverables(posts, clientId, month, year)
- **External deps and env vars:** @prisma/client
- **Parameterise:** Generalise to 'entitlement period' (subject, period, quota lines JSON, delivered counters, billing status); thresholds from config; derive delivered from published items instead of manual counters
- **Evidence:** API is DB-backed but the retainers page uses mockRetainers and never fetches; only the dashboard reads /api/retainers
- **Tests that exist:** none
- **Gotchas:**
  - Retainers page ignores the API (const [retainers] = useState(mockRetainers)) and has hard-coded Feb 2026.
  - Financial visibility check defaults to ADMIN when role is missing (page.tsx:366).
  - PATCH spreads arbitrary fields into prisma update (mass assignment).
  - Two different at-risk thresholds (40 vs 60) in different files.

### shoot-production-workflow - Photo/video shoot production workflow

7-stage workflow REQUESTED -> APPROVED -> SCHEDULED -> SHOT -> EDITING -> POSTED -> PORTFOLIO with kanban + month calendar views, schedule/mark-shot/details modals, checklist (JSON) with progress, equipment/props/team JSON arrays, deliverables (photos, reels) and drive link.

- **Interface:** GET/POST/PATCH /api/shoots (PATCH {shootId, status|checklistIndex+completed|...})
- **External deps and env vars:** @prisma/client
- **Parameterise:** Stage list as config (any production pipeline), checklist templates, asset storage link
- **Evidence:** DB-backed list/PATCH; the stage vocabulary is not stored faithfully (see kanban gotchas)
- **Tests that exist:** none
- **Gotchas:**
  - UI stage names are written into Shoot.status which the schema defines with a different vocabulary; reload maps unknown values to SCHEDULED.
  - handleAddShoot creates the shoot only in local state (status REQUESTED) and never POSTs.
  - checklistTotal falls back to 8 when the checklist is empty; deliverables/driveLink are not persisted.

### ads-campaign-lead-tracker - Ad campaign and lead tracker

Campaign (platform, objective, budget/spent, reach, impressions, clicks, conversions, ctr, costPerResult, conversionRate) and Lead (source, status NEW..WON|LOST, value, campaign link) models with list APIs, totals cards and per-client lead grouping for sharing to chat.

- **Interface:** GET/POST /api/campaigns, GET/POST /api/leads (?clientId ?campaignId ?status)
- **External deps and env vars:** @prisma/client
- **Parameterise:** Ad-platform API sync (Meta/Google/LinkedIn) instead of manual metric entry; derive ctr/cpr/conversionRate from raw counts
- **Evidence:** Read paths DB-backed; ads page performs no writes (no POST/PATCH fetch in ads/page.tsx); APIs unauthenticated
- **Tests that exist:** none
- **Gotchas:**
  - ctr, costPerResult and conversionRate are stored columns rather than computed from clicks/impressions/spend, so they can disagree.
  - Unauthenticated; errors return 200 with [].
  - No integration with any ad platform; PRD Tier 2 lists Meta/Google Ads API as future.

### team-chat-channels - Slack-style team and client chat

Channels (TEAM|CLIENT|DM), messages with reactions, threads (parentMessageId), @mentions, emoji picker, file attach UI, and 'shared content' cards (calendar/report/post with status and link) posted via URL params ?channel=&share=&title=. Persists channels and channel messages through two REST routes.

- **Interface:** GET/POST /api/chat/channels; GET /api/chat/messages?channelId=; POST /api/chat/messages {channelId, senderId, senderName, content, contentType, sharedContent, reactions, parentMessageId}
- **External deps and env vars:** @prisma/client; lucide-react
- **Parameterise:** Realtime transport (SSE/WebSocket/Pusher or polling), membership model + authorization per channel, sender from session, attachment storage, unread counts, search
- **Evidence:** Channels and channel messages persist; everything else is client state
- **Tests that exist:** none
- **Gotchas:**
  - Both chat routes are unauthenticated and trust senderId/senderName from the request body (spoofable).
  - No realtime: data is fetched once on mount (N+1: one request per channel), no polling or socket, so other users' messages never appear until reload.
  - currentUser is apiTeam[0], i.e. the first user returned by /api/users, not the signed-in user; online/away status is faked by index.
  - handleSendMessage POSTs only channelId/senderId/senderName/content: DM messages, reactions, thread replies, attachments (object URLs) and the shared-content cards are kept in local state only.
  - ChatChannel.clientId and ChatMessage.senderId are plain strings, not foreign keys.

### analytics-kpi-rollup-and-reports - Agency analytics rollup and client reports

One endpoint aggregates clients, retainers, campaigns and tasks into revenue, deliverables, engagement, per-client performance (health good/excellent/at_risk) and per-platform metrics; the analytics page renders agency vs client views; reports page generates/shares client report documents; the dashboard computes live stats (active clients, open tasks, month progress) from three APIs.

- **Interface:** GET /api/analytics -> {revenue, clients, deliverables, engagement, campaigns, tasks, clientPerformance[], platformMetrics[]}
- **External deps and env vars:** @prisma/client
- **Parameterise:** Real period filtering (timeRange state is ignored), snapshot tables for trends, no random numbers, auth + role gate, cache
- **Evidence:** Mixed: real sums from DB plus fabricated values (see gotchas); reports are mock data
- **Tests that exist:** none
- **Gotchas:**
  - Fabricated numbers in the API: growth uses Math.random (analytics/route.ts lines 80 and 99), revenue.previous = 0.9 x current, target = 1.1 x current, onTime = 0.9 x delivered (lines 105-119).
  - analytics/page.tsx builds the 6-month revenue trend by multiplying current revenue (0.78, 0.85, 0.9...), so the chart is synthetic; the timeRange selector is never sent to the API.
  - On any error the API returns HTTP 200 with zeros, hiding failures; the endpoint is unauthenticated.
  - reports/page.tsx uses mockReports and a share link on a non-existent host (https://app.agencyos.com/reports/view/<id>); 'send by email' is alert().
  - Dashboard attention items and pending approvals are hard-coded arrays (dashboard/page.tsx:25, 230).

### admin-settings-console - Admin settings console (tabs, invite, role overview)

Settings page with General, Team, Agency, Data tabs (last three admin-only via isAdmin): profile/notification toggles, team list from /api/users with role badges and an invite modal, agency info/billing/branding form, data export and 'delete all data' buttons.

- **Interface:** tabs[] with adminOnly flag; <SettingSection icon title description adminOnly>; role badge map
- **External deps and env vars:** next-auth/react; lib/auth-context
- **Parameterise:** Wire save endpoints (settings table / org profile), invite flow (email token), real export (CSV/JSON streaming), audit log, typed-confirm for destructive actions
- **Evidence:** Only the team list is data-backed
- **Tests that exist:** none
- **Gotchas:**
  - Export buttons and 'Delete All Data' have no onClick; 'Save Changes' has no handler (settings/page.tsx:422, 489-536); the page makes no write calls at all (only GET /api/users), so the invite modal cannot send anything.
  - Agency form uses defaultValue (uncontrolled, never read).
  - Because the session role is always 'CREATIVE', isAdmin is false and the admin tabs never render for anyone (verified via session probe).
  - Local role mapping duplicates team/page.tsx (PROJECT_MANAGER -> MANAGER).

### team-directory-and-allocation - Team directory, employee onboarding and client allocation

Employee CRUD over /api/users (create, PATCH, delete), role filter/search, a 4-section onboarding modal (personal, bank, contact, employment), a role-permissions tab, and a client-allocation matrix that assigns SMM/designer/photographer etc. per client with toast notifications.

- **Interface:** GET/POST/PATCH/DELETE /api/users (?status ?role ?department; DELETE ?id); mapApiRoleToRole(); TeamAllocationView
- **External deps and env vars:** @prisma/client
- **Parameterise:** Role model shared with RBAC, soft delete, field-level encryption or exclusion for PII, allocation persisted to RetainerMonth role FKs
- **Evidence:** Member CRUD persists; allocation uses hard-coded clientAllocations; PII sections are collected but not sent
- **Tests that exist:** none
- **Gotchas:**
  - Onboarding form collects PAN, Aadhaar, bank account and IFSC, but handleSaveEmployee posts only name/email/phone/role/department/status (team/page.tsx:1456-1487), so those fields are silently dropped.
  - The User schema has personalDetails/bankDetails/contactDetails as plain JSON text, so if wired they would be stored unencrypted.
  - PATCH /api/users passes the body straight to prisma: any signed-in user can change any user's role.
  - DELETE hard-deletes a user; assignments in Task/RetainerMonth/SocialMediaCalendar are ON DELETE SET NULL (setup.sql), so work silently becomes unassigned.
  - assignedClients is always [] ('Would need a separate query').

### social-platform-icon-set - Social platform icon set

Inline SVG path map for 8 platforms (Instagram, Facebook, YouTube, LinkedIn, Twitter/X, TikTok, Pinterest, Threads) with brand colors and a <SocialIcon platform size className/> component plus PlatformIcon export.

- **Interface:** <SocialIcon platform size? className?/>; SocialPlatform union
- **External deps and env vars:** 
- **Parameterise:** Brand-color map and platform list from config; confirm brand-asset licensing
- **Evidence:** Used on clients, client detail, reports and analytics pages
- **Tests that exist:** none
- **Gotchas:**
  - `showColor` prop is declared but unused (lint warning).
  - Brand glyph paths are third-party trademarks; check usage terms.

### app-utils-formatters - App utilities (cn, formatters, status colors)

cn (clsx + tailwind-merge), formatDate and formatCurrency via Intl en-IN/INR, getMonthName, getInitials, slugify, calculateProgress, getStatusColor (maps ~20 status strings to success/warning/error/info/neutral), plus store.ts helpers getUniqueValues and filterBySearch.

- **Interface:** cn(...classes); formatDate(d); formatCurrency(amount, currency='INR'); getMonthName(1-12); getInitials(name); slugify(text); calculateProgress(delivered, quota); getStatusColor(status)
- **External deps and env vars:** clsx ^2.1.1; tailwind-merge ^3.4.0; class-variance-authority ^0.7.1 (installed, never imported)
- **Parameterise:** Locale and currency from app config; status->tone map per domain
- **Evidence:** Imported across most pages; no tests
- **Tests that exist:** none
- **Gotchas:**
  - Locale 'en-IN' and INR are hard-coded defaults.
  - getStatusColor merges client, retainer, post and invoice vocabularies in one flat map, so a status string shared by two entities cannot have two meanings.
  - filterBySearch is typed with `any` (lint error).

### manifesto-microcopy-engine - Values/manifesto microcopy engine

Deterministic quote-of-the-day (day-of-year modulo list), random task-completion and quality-check prompts, value-driven notification messages. Pattern is reusable (microcopy catalogue + selectors); content is the Merako manifesto.

- **Interface:** getQuoteOfTheDay(); getCompletionMessage(); getQualityPrompt(); MANIFESTO_TAGLINE, MANIFESTO_VALUES, NOTIFICATION_PROMPTS
- **External deps and env vars:** 
- **Parameterise:** Replace content with per-brand copy file (JSON); keep selector functions
- **Evidence:** Used on login, sidebar, tasks completion toast
- **Tests that exist:** none
- **Gotchas:**
  - Content is brand-specific and must not leak into other apps (brand scan: 'Meraki', 'Merako', 'Crafted with Soul. Delivered with Fire.').
  - getQuoteOfTheDay uses the local date, so server and browser time zones can pick different quotes near midnight.

### worklog-save-first-protocol - WORK_LOG save-first session protocol

A repo-root ledger that gives an AI agent continuity across sessions: Current Status (what is built / pending), numbered user-feedback items with status markers, per-session notes, and a 'Rules for Claude' block: (1) save user feedback to the file, commit and push BEFORE working, (2) read the file first each session, (3) update statuses after each item and commit often, (4) before ending: document all feedback, update statuses, note blockers. docs/WORK_LOG.md is the companion engineering log (features, file tree, commits, design decisions).

- **Interface:** Markdown template: Current Status / User Feedback (numbered, DONE|pending) / Session Notes / Rules for Claude
- **External deps and env vars:** 
- **Parameterise:** Project name, branch convention; optionally machine-checkable status markers; a CLAUDE.md pointer telling agents to read it first
- **Evidence:** Created because a prior session lost user feedback (WORK_LOG.md 'Session: 2026-02-04'); then kept updated through 19 numbered feedback items
- **Tests that exist:** n/a (process)
- **Gotchas:**
  - Two WORK_LOG files with overlapping purpose and inconsistent dates (docs/WORK_LOG.md says February 2025, root says 2026-02-04).
  - The protocol is advisory only: nothing enforces the read-first/commit-first steps (no hook, no CLAUDE.md).

### prd-maintenance-policy-and-changelog - PRD as single source of truth with changelog

PRD structure (exec summary, values, pain points with P0-P2 priority, goals, users, workflow, modules with data models, integration tiers, stack, SOP list, MVP scope, NFRs, roadmap, confirmed decisions, design system) plus a maintenance policy ('MUST be documented here before implementation', change-type process table), a dated changelog, 'Removed features' section and an approval checklist.

- **Interface:** docs/PRD.md sections 1-17; Changelog table (Date | Change | Reason); Approval table
- **External deps and env vars:** 
- **Parameterise:** Replace domain sections; keep the maintenance policy, changelog and decisions-confirmed table
- **Evidence:** 853 lines; changelog has 30 entries; but the policy was not followed for stack and design changes (see lessons)
- **Tests that exist:** n/a (process)
- **Gotchas:**
  - Documented vs built drift: PRD says Next.js 14, tRPC, shadcn/ui, Inngest/Trigger.dev, R2/S3, blue-and-white theme; code is Next 16.1.6, plain route handlers, no shadcn, no jobs, no storage, dark glass theme.
  - All nine items in the Approval table are still 'Pending'; header says 'Draft - Pending Review' and dated February 2025 while later changelog rows say Feb 2026.

### sop-template-library - SOP template and agency SOP set

Seven SOPs sharing one template (Purpose, Trigger, Owner, Timeline, Checklist with checkbox steps, Quality Checkpoints table, Escalation, '<App> Integration' mapping to screens, Templates, closing manifesto line). Each SOP maps process steps to app screens and statuses, which makes the docs double as feature specs.

- **Interface:** docs/sops/NN-name.md; PRD section 10 template (Purpose, Roles, Trigger, Steps, Checkpoints, Escalation, Tools Used, Related SOPs)
- **External deps and env vars:** 
- **Parameterise:** Keep the template and 'App Integration' section; replace content per vertical
- **Evidence:** 1,749 lines across 7 files; several SOP statuses (INTERNAL_REVIEW etc.) were implemented in UI
- **Tests that exist:** n/a (process)
- **Gotchas:**
  - The SOP template in PRD section 10 differs slightly from the template the SOPs actually use.
  - Content is agency-specific (retainers, shoots, calendars).

### social-publishing-integration-research - Social publishing/analytics integration research

Decision record comparing unified APIs (Ayrshare from $49/mo for 3 profiles, Late, Sociality.io, Outstand) with direct APIs (Meta Graph v22.0 two-step publish ~25 posts/24h, LinkedIn Posts API with Linkedin-Version YYYYMM header and 60-day tokens and w_organization_social scope, YouTube 10,000 units/day with 1,600 per upload, TikTok approval flow), brand-monitoring tools (Awario, Brandwatch, Mention), and a 3-phase plan (unified API MVP, direct APIs, ORM).

- **Interface:** Design input only; sample `new Ayrshare(process.env.AYRSHARE_API_KEY)` post/analytics calls
- **External deps and env vars:** proposed env: AYRSHARE_API_KEY
- **Parameterise:** Build a provider-agnostic SocialPublisher adapter (post, schedule, analytics) with Ayrshare as first driver
- **Evidence:** Research only; no code in repo calls any social API
- **Tests that exist:** n/a
- **Gotchas:**
  - Pricing and API versions are dated February 2026 and need re-verification.
  - Next step 5 in the doc (OAuth for client social accounts) is unsolved in code.

### agency-domain-schema - Agency operations domain schema

The 16-model Prisma schema: User(+Auth.js tables), Client, Contract, RetainerMonth, SocialMediaCalendar, CalendarPost, Shoot, Task, Campaign, Lead, CRMLead, ChatChannel, ChatMessage, with relations, cascade rules and uniques.

- **Interface:** prisma/schema.prisma (553 lines)
- **External deps and env vars:** env: DATABASE_URL
- **Parameterise:** Strip to a generic core (User, Organization, Client/Account, Task, Lead) with tenant id; replace JSON strings with Json
- **Evidence:** Generates and pushes cleanly; 5 of 16 models never queried
- **Tests that exist:** none
- **Gotchas:**
  - Single tenant: no organisation id on any table (white-labelling is a PRD Q3 goal).
  - Client deletion cascades to ten child tables.
  - Role/status values are free-form strings with comments instead of enums.


## Not reusable

- **Brand and PII strings to scrub:** 'Merako', 'Meraki', 'AgencyOS', 'Crafted with Soul. Delivered with Fire.', nikhil@merako.in, priya@/rahul@/sneha@/arjun@merako.in, 'Nikhil Furtado', hello@merako.co, merako.co, demo@agencyos.dev, demo@agencyos.app, app.agencyos.com (found in lib/manifesto.ts, prisma/seed.ts, api/seed/route.ts, lib/auth.ts, reports/page.tsx, docs).
- **Hard-coded team names:** lib/store.ts, shoots/page.tsx and clients/new/page.tsx embed real team member names as assignees and defaults.
- **Locale and tax defaults:** INR, GST, en-IN formatting and Vercel region bom1 are baked into utils.ts, pages and vercel.json.
- **The seven large dashboard pages as pages** (team, clients/[id], shoots, chat, calendar, tasks, reports): single 900-2000 line files mixing types, fetch calls, mock data and UI; extract the patterns (see modules) rather than lifting the files.
- **api/seed, api/debug and prisma/seed.ts content:** unauthenticated, agency-specific demo data and a diagnostics endpoint that leaks env prefixes; do not carry over.
- **Mock-only subsystems:** api/calendars (in-memory array), the analytics trend and AI insight text, reports share and email actions, header notifications data.
- **Root Express users CRUD** (src/routes/userRoutes.ts): an in-memory demo, not a pattern to copy.
- **PRD content itself:** product requirements are Merako-specific and partly out of date; keep the policy, not the text.

## Risks and secrets hygiene

- **Committed secrets:** none found. A `git grep` for common key, token and connection-string patterns matched only `.env.example` and `agencyos/.env.example`, which contain placeholders. Real values must live only in Vercel env vars.
- **Fallback signing secret (auth.ts:21):** a known literal is used when AUTH_SECRET and NEXTAUTH_SECRET are unset. Combined with the unconditional demo provider, an env misconfiguration yields a deployment where anyone can log in and forge sessions. Fail closed instead.
- **Open demo login:** the `demo` Credentials provider has no guard and is listed by /api/auth/providers in every environment.
- **Unauthenticated data endpoints:** 8 route files (16 handlers) lack auth(); /api/seed can write demo users and data, /api/debug leaks env prefixes and DB errors, and chat, CRM, leads and campaigns data are readable and writable without a session.
- **Server-side authorisation gap:** roles are enforced only in the browser and the jwt role is hard-coded; PATCH handlers mass-assign request bodies (including user role).
- **PII and compliance:** the team form models PAN, Aadhaar and bank details and the schema stores JSON in plain String columns; if wired, this is sensitive personal data with no encryption, access control or audit trail.
- **Data integrity:** list endpoints swallow DB errors into 200 [] or zeros; fabricated analytics; calendar approval vocabulary lost on reload; `probability || 20` coerces 0.
- **Supply chain and drift:** next-auth is a beta (5.0.0-beta.30); root has no lockfile (TypeScript floated from ^5.4.5 to 5.9.3); agencyos eslint is red (24 errors).
- **Operational:** no CI, no migrations, no backups or monitoring documented, Docker prod build cannot run as committed.

## Coverage

Surveyed all 103 git-tracked files at path level and read the load-bearing ones fully: both package.json files, agencyos/prisma/schema.prisma (553 lines, all 16 models), agencyos/vercel.json, next.config.ts, .env.example files (variable names only), every agencyos/src/lib file, every api route handler (16 route files, 36 handlers), components/ui, layout, providers and manifesto, the whole Express starter under src/, README.md, WORK_LOG.md, docs/WORK_LOG.md, docs/PRD.md (853 lines) and docs/social-media-api-research.md, and SOPs 01, 03, 06, 07 fully. Read partially: SOP 04 and 05 (first 120 lines), SOP 02 (grepped), agencyos/prisma/seed.ts (first 60 of 873), api/seed/route.ts (first 120 of 468), prisma/setup.sql (head and tail; 16 CREATE TABLE confirmed), components/calendar/post-editor.tsx (first 90 of 580), approval-review-modal.tsx (first 110 of 508), globals.css (first 120 of 778, design lens), package-lock.json (resolved versions only). The nine largest dashboard pages (clients/[id] 2048 lines, team 1934, shoots 1813, chat 1468, calendar 1202, tasks 1126, reports 1071, crm 962, ads 921) were studied through symbol greps and targeted slices, not line by line; behavioural claims about them cite line numbers and may miss secondary handlers. Skipped as non-informative: agencyos/public/*.svg (default create-next-app assets), favicon.ico, next-env.d.ts. Verification was by running, not only reading, in scratch copies outside the repo (the repo stays read-only and git status is clean): root npm test passed 12/12, test:coverage failed its 70% gate, lint failed, tsc passed; agencyos npm ci, prisma generate, tsc --noEmit (0 errors), eslint (24 errors, 140 warnings) and `next build` (33 routes) ran, then a production server was started on a scratch port and probed unauthenticated and with a demo login, and stopped. Not verified: any behaviour against a live PostgreSQL database (none was available, so authenticated CRUD results are from code reading), chat/messages and seed endpoints were not probed, the Vercel deployment itself was not inspected, and git history beyond the commit style and PR #18 mention was not mined.

Directory coverage (output of `git -C /home/user/cc ls-files | cut -d/ -f1-3 | sort | uniq -c | sort -rn | head -60`, abridged to the directory-level rows):

```
     37 agencyos/src/app          pages, API routes, globals.css
      9 agencyos/src/components   layout, ui, approvals, calendar, manifesto, providers
      7 agencyos/src/lib          auth, auth-context, db, manifesto, store, theme-context, utils
      8 src/* and src/__tests__   Express starter (app, index, config, middleware, routes, 2 test files)
      7 docs/sops                 SOP set
      3 docs/*.md                 PRD, WORK_LOG, social-media-api-research
      3 agencyos/prisma           schema.prisma, setup.sql, seed.ts
      5 agencyos/public           skipped (default create-next-app svg assets)
   rest: root and agencyos config (package.json, tsconfig, eslint, prettier, jest, Docker, compose,
         vercel.json, next.config.ts, postcss, .env.example, .gitignore, READMEs, WORK_LOG.md)
```

Which modules cite each directory:

- `agencyos/src/app`: health-and-env-diagnostics, authjs-v5-session-auth, client-side-rbac-permission-gate, next-route-handler-crud-pattern, dashboard-app-shell, inline-editable-cell, kanban-status-board-dnd, multi-step-wizard-form, multi-stage-content-approval-workflow, task-management-board, crm-sales-pipeline, content-calendar-planner, retainer-quota-tracker, shoot-production-workflow, ads-campaign-lead-tracker, team-chat-channels, analytics-kpi-rollup-and-reports, admin-settings-console, team-directory-and-allocation
- `agencyos/src/components`: authjs-v5-session-auth, dashboard-app-shell, modal-dialog-primitive, notification-bell-dropdown, approval-review-modal, content-calendar-planner, social-platform-icon-set, manifesto-microcopy-engine
- `agencyos/src/lib`: authjs-v5-session-auth, client-side-rbac-permission-gate, prisma-postgres-data-layer, dashboard-app-shell, task-management-board, content-calendar-planner, retainer-quota-tracker, app-utils-formatters, manifesto-microcopy-engine
- `src/`: express-ts-service-skeleton, ts-jest-supertest-harness, health-and-env-diagnostics
- `docs/sops`: multi-stage-content-approval-workflow, shoot-production-workflow, sop-template-library
- `docs/`: multi-stage-content-approval-workflow, shoot-production-workflow, worklog-save-first-protocol, prd-maintenance-policy-and-changelog, sop-template-library, social-publishing-integration-research
- `agencyos/prisma`: prisma-postgres-data-layer, multi-stage-content-approval-workflow, task-management-board, crm-sales-pipeline, content-calendar-planner, retainer-quota-tracker, shoot-production-workflow, ads-campaign-lead-tracker, team-chat-channels, agency-domain-schema
- `Dockerfile`: node-docker-multistage-healthcheck, health-and-env-diagnostics
- `agencyos/vercel.json`: nextjs-vercel-prisma-deploy
