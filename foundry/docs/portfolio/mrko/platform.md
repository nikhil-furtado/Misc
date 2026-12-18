# mrko — platform lens

Repo: `/home/user/mrko` (read-only survey). Single app in `agency-os/`. Surveyed through the PLATFORM lens (everything that is not visual design). All statements come from reading code and configuration; nothing in the repo was executed except one pure-node simulation of the SQL splitter in `api/portfolio/migrate` (result recorded under Hard-won lessons). Items marked "inferred" were derived by reading code and were not run.

## Overview

**What it is.** Two products merged into one Next.js app, deployed as a single service:

- **Agency OS**: an internal CRM and operations console for a small Indian digital-marketing agency. Clients, proposals, contracts, invoices, deliverables, leads and intent signals, outbound prospecting, content calendar (Postiz), knowledge base, team chat, hiring and onboarding, shoot requests, analytics. State is local-first (Zustand persisted in the browser) with a best-effort write-through to Postgres.
- **Portfolio OS**: a server-first portfolio CMS plus a public portfolio site plus an API-key-protected read/write REST API (`/api/v1/portfolio/*`). Postgres is the source of truth. Project ingest from a URL (metadata scrape, screenshot, LLM enrichment), tags, collections (public/private/password), page-view analytics, webhook on events.
- The DB helper is still called `src/lib/portfolio-db.ts` but serves both. Supabase was removed (`src/lib/supabase.ts` exports `supabase = null; isSupabaseEnabled = false`) but stale names remain: `supabase/schema.sql`, `syncFromSupabase` in the store, `POST /api/supabase/setup`.

**Status.** Working internal tool under active iteration (last commit `147ae0e` "Merge pull request #16 from nikhil-furtado/claude/keen-volta-3byc6u", 2026-06-15; surveyed branch `claude/install-best-practice-package-6ZH36`; shallow clone). Several features are stubs or fake (see Not reusable). No tests, no CI, no error tracking.

**Users.** The agency owner and employees (login), anonymous visitors to the public portfolio, careers/join/onboarding/shoot-request forms, prospects viewing a shared proposal link (`/p/[token]`), and external API consumers holding `pk_` keys. A "client portal" exists but is a local-store lookup, not a real portal.

**Domain vocabulary.** Client stages lead, proposal, negotiation, contract, onboarding, active, paused, churned. Proposal statuses draft/sent/viewed/accepted/rejected/expired. Contract statuses draft/review/approved/sent/signed/expired/terminated. Deliverable statuses pending/in_progress/review/approved/delivered/overdue. Invoice statuses draft/sent/viewed/paid/overdue/cancelled; GST 0.18 hard-coded; INR `en-IN` formatting. Intent signals (16 types with weights; hot >= 50, warm >= 20). Outbound pipeline (scrape -> enrich -> proposal -> outreach). Project types Video/Image/Design/Website/Social Media/Campaign. India specifics: Mysuru and Bengaluru city presets, AiSensy WhatsApp, PAN/Aadhaar in employee onboarding.

**Size.** 205 tracked files, about 49.8k non-binary lines (excluding lockfile, png, svg, generated sw). 177 `.ts/.tsx` files (48,479 lines); 62 API route files (4,877 lines); 57 `page.tsx`; `src/lib` about 6,041 lines; `src/components` about 2,858 lines. Largest files: `dashboard/settings/page.tsx` 2,180; `leads/outbound-tab.tsx` 1,230; `lib/mock-data.ts` 1,196; `components/research/ResearchPanel.tsx` 1,057; `lib/kb-seed.ts` 1,016; `lib/db/index.ts` 994; `types/index.ts` 816; `lib/store.ts` 706; `Header.tsx` 692.

**Deploy target.** Railway (Railway PostgreSQL; the WhatsApp card text says "Set AISENSY_API_KEY in Railway env vars"). No Dockerfile, `railway.json`, nixpacks or CI file is committed, so build settings live in the Railway dashboard. `lib/notion-config.ts` also detects Vercel/AWS Lambda (read-only filesystem), so the code tolerates serverless.

## Stack

| Layer | Choice (resolved version from `package-lock.json`, lockfileVersion 3, 601 packages) |
|---|---|
| Framework | Next.js 14.2.35, App Router, React 18.3.1 |
| Language | TypeScript 5.9.3, strict, path alias `@/*` -> `./src/*`; `@types/node ^25.3.3` |
| Styling | Tailwind CSS 3.4.19, PostCSS + autoprefixer, `darkMode: "class"` (design lens covers detail) |
| Auth | next-auth 5.0.0-beta.31 (`@auth/core` 0.41.2) Credentials, JWT sessions; bcryptjs 3.0.3 |
| DB | PostgreSQL via `pg` 8.21.0, raw SQL, no ORM, no migration tool |
| Client state | zustand 5.0.11 with `persist` |
| Email | nodemailer 7.0.13 |
| PDF | jspdf 4.2.1 + html2canvas 1.4.1 (client side) |
| Scraping | cheerio 1.2.0 (server-side HTML parse); Apify via REST |
| Notion | @notionhq/client 2.3.0 |
| PWA | next-pwa 5.6.0 (generated `public/sw.js`, `public/workbox-cb477421.js` are committed) |
| UI utils | lucide-react 0.577.0, framer-motion 12.35.0, clsx 2.1.1, slugify 1.6.9 |
| LLM | none (no SDK); raw `fetch` to Blackbox AI chat-completions |
| Not present | test runner, ESLint/Prettier config, payment SDK, queue/cron lib, logger, error tracker, Docker, CI |

Monorepo layout: not a monorepo. Root has `INSTALL.md`, `.gitignore` (ignores `.next/` and `.claude/`) and the single app `agency-os/`. A gitlink `.claude/worktrees/agent-ad45356b4633b26ba` (mode 160000, empty) is tracked, which is evidence of Claude Code subagent worktrees.

## Architecture

- **Routing.** App Router with route groups: `(dashboard)` (authenticated console, `/dashboard/**`), `(public)` (portfolio site, careers, join, onboard, shoots/request), `(viewer)` (`/p/[token]` public proposal viewer; `/preview/contracts|invoices/[id]`), `(client-portal)` (`/client/login`, `/client/dashboard`). `app/login/page.tsx`, `app/robots.ts`, `app/sitemap.ts`, `app/not-found.tsx`, `app/providers.tsx` (SessionProvider) at the top. `app/(public)/portfolio/[slug]/opengraph-image.tsx` uses `next/og`.
- **Middleware.** `src/middleware.ts` matcher is only `["/dashboard/:path*", "/api/notion/:path*"]`: unauthenticated requests redirect to `/login?callbackUrl=`. Every other `/api/*` route is default-open and relies on a per-route `await auth()`; see the auth matrix below for the routes that forgot.
- **Two persistence patterns.**
  1. *Portfolio OS (server-first):* page or client -> `/api/portfolio/*` or `/api/v1/portfolio/*` -> `portfolioQuery` (`src/lib/portfolio-db.ts`) -> Postgres. Clean request/response JSON.
  2. *Agency OS (local-first):* UI -> `useAppStore` (`src/lib/store.ts`, persist key `agency-os-store-v5`) mutates local state optimistically, then fire-and-forget calls `src/lib/db-client.ts` helpers (`dbInsertClient`, `dbUpdateInvoice`, ...) -> one action-dispatch endpoint `POST /api/crm` (`{action, id, data}` switch) -> `src/lib/db/index.ts` (snake/camel row mappers, `buildUpdate()` dynamic SET builder; every function returns null/false on error and logs `[db] ...`) -> `portfolioQuery`. On AppShell mount, `dbSyncAll` (`GET /api/crm?action=syncAll`) reads 15 tables and `syncFromSupabase` replaces the store collections wholesale. `chatMessages`, `socialMetrics`, `socialPosts` are not synced.
- **Browser-only state** (localStorage keys): `agency-os-store-v5`, `postiz-config` (Postiz URL and API key), `outbound-leads-v2`, `outbound-config-v2`, `mrko_websites`, `mrko_leads_seeded`, `mrko_ad_campaigns`, `meetings-weekly-v2`, `meetings-monthly-v2`, `agencyos-theme`, `agencyos-sidebar-default`, `agencyos-brand-color`.
- **Shell.** `components/layout/AppShell.tsx` (sync on mount), `Sidebar.tsx` (agency-wide `enabledModules[key] ?? true`), `Header.tsx` (cmd-K palette over pages, clients, proposals, invoices; notifications derived from overdue invoices and follow-ups), `QuickActions.tsx` (FAB with keyboard shortcuts).
- **Server-side outbound calls.** Direct `fetch` from route handlers to Blackbox AI, Apify, PageSpeed, Postiz, Notion SDK, ScreenshotOne, Meta Graph, Google Ads, Zoho Sign, AiSensy; SMTP via nodemailer. Browser-side PDF with html2canvas + jsPDF.
- **Config.** `src/lib/notion-config.ts` reads env first, then a runtime `.notion-config.json` file (git-ignored); serverless detection disables the file path.

## Data model

**Database.** Railway Postgres through a lazily created `pg.Pool` (`DATABASE_URL`, max 20, idle 30 s, connect timeout 5 s, `ssl: { rejectUnauthorized: false }` in production).

**Portfolio OS tables** (`src/lib/portfolio-schema.sql`, uuid keys): `portfolio_users` (roles `owner|employee`, bcrypt hash, last_login_at), `projects` (generated `search_vector` tsvector with GIN index; statuses Public/Private/Archived; `portfolio_title`, `portfolio_description`), `tags` (slug unique, `usage_count`), `project_tags`, `collections` (visibility public/private/password with bcrypt hash), `collection_projects`, `api_keys` (key_hash, prefix, scope, revoked_at, last_used_at), `agency_settings` (single row, `CHECK (id = 1)`, webhook_url, webhook_secret), `project_views`, `search_queries`.

**Agency OS tables** (created by `POST /api/supabase/setup`, `CRM_TABLES` DDL, UUID ids, JSONB arrays): `crm_clients`, `crm_team_members`, `crm_deliverables`, `crm_proposals`, `crm_contracts`, `crm_invoices`, `crm_activities`, `crm_intent_signals`, `crm_chat_channels`, `crm_chat_messages`, `crm_team_permissions`, `crm_hiring_applications`, `crm_employee_onboardings`, `crm_client_onboardings`, `crm_shoot_requests`, `crm_kb_articles`. Created at runtime on first use by `CREATE TABLE IF NOT EXISTS`: `proposal_shares` (in `api/proposals/share`; `proposal_id` is TEXT) and `client_onboardings` (in `api/public/onboard`).

**Tenancy.** None. Single agency, no `tenant_id`, no row-level security in the live schema. The stale `supabase/schema.sql` (418 lines, text ids, RLS `authenticated USING (true)`, `tax_rate numeric default 18` where the app uses 0.18) is not applied by anything.

**Migrations.** None. Three competing mechanisms: `psql` against `portfolio-schema.sql` (implied), `POST /api/portfolio/migrate` (see bug below), `POST /api/supabase/setup` (idempotent `CREATE TABLE IF NOT EXISTS` plus `GET` table-status). There is no version table and no down path.

**Schema drift found by cross-reading code and DDL (inferred, not executed against a DB):**
- Code uses a `projects.tags` column (v1 routes, `collections/[id]`, v1 collections `json_build_object`, public `portfolio/[slug]/page.tsx`, `proposals/research` select) and `status = 'published'`; the DDL has no `tags` column and statuses are Public/Private/Archived. Two incompatible tag models coexist (jsonb on project vs `tags`/`project_tags` join with `syncProjectTags`).
- `project_views` insert uses a `user_agent` column that does not exist. `analytics` reads `results_count, created_at` from `search_queries` whose columns are `result_count, searched_at`; nothing ever inserts into `search_queries`.
- `webhooks/postiz` updates `crm_deliverables.postiz_id`, not in the DDL.
- Store ids are `c${Date.now()}`, `p...`, `ct...`, `inv...` but DB ids are UUIDs and write-through omits the id (see lessons).

## Auth and access model

- **Login.** `src/auth.ts`: NextAuth v5 Credentials provider, `session.strategy: "jwt"`, `trustHost: true`, `pages.signIn: "/login"`. Two identity sources: (1) the owner from env `ADMIN_EMAIL` / `ADMIN_PASSWORD` / `ADMIN_NAME` compared with plain `===` (id "owner-1", role "owner"); (2) employees from `portfolio_users` (bcrypt compare, updates `last_login_at`, DB errors swallowed). Role and id are copied into the JWT/session with `as any` (no next-auth type augmentation). `src/lib/auth.ts` is a shim re-export; `app/api/auth/[...nextauth]/route.ts` mounts handlers.
- **Roles.** Only `owner | employee` are enforced, via `(session.user as any)?.role !== "owner"` repeated in routes. No central guard helper.
- **App-level RBAC (unenforced).** `src/types/index.ts` defines `AccessLevel` (owner, senior_manager, manager, specialist, viewer), `AppModule`, `ACCESS_LEVEL_DEFAULTS`, `TeamMemberPermissions`; settings UI `RolesPermissionsSection`; store `setTeamAccessLevel/updateTeamPermissions`; table `crm_team_permissions`. Grep confirms nothing enforces it; Sidebar only honours agency-wide `enabledModules`.
- **API keys.** `src/lib/api-key-auth.ts`: `generateApiKey()` -> `pk_` + 32 random bytes hex, SHA-256 hash stored, 10-char prefix stored, raw shown once; `validateApiKey(req, required)` requires `Authorization: Bearer`, looks up by hash, checks `revoked_at`, scope rank read < write < admin, async `last_used_at` update; `corsHeaders()` returns `Access-Control-Allow-Origin: *`.
- **Public tokens.** Proposal share token `crypto.randomBytes(12).toString("base64url")`. Collection passwords bcrypt (cost 10 on create, 12 on update).
- **Rate limiting.** None anywhere (login, password verify, public forms, API keys, LLM/Apify/SMTP routes).
- **Route protection matrix** (grep `auth()` per route handler):
  - No auth and not intended public: `email/send` (open SMTP relay), `outbound/enrich`, `outbound/proposal` (spends LLM credit), `outbound/scrape` (spends Apify credit), `postiz/{test,integrations,posts,schedule}` (take arbitrary `url` and `apiKey` from the caller, SSRF, key in query string), `research/{website,pagespeed,social}` (SSRF, no private-range guard), `public/og` (SSRF), `sign/zoho` (anyone can trigger e-sign), `ads/{google,meta}` (leak ad data and error details), `intent-webhook` (stub that only `console.log`s), `webhooks/postiz` (no signature verification).
  - Intentionally public: `auth/join`, `auth/verify-invite`, `p/[token]/respond`, `track/open/[token]`, `public/{careers,onboard,shoots}`, `portfolio/collections/[id]/verify-password` (no rate limit), `portfolio/projects/[id]/view`, and the public portfolio GETs.
  - `kb/fetch-link` has auth plus `isSafeUrl` (blocks localhost/private IPv4 ranges; incomplete: no IPv6, `0.0.0.0`, DNS rebinding, redirect handling).
  - `/api/crm` checks only that a session exists (any employee can read all 15 tables and run any write action).
- **Client-side-only gates.** `GET /api/portfolio/collections/[id]` returns the full project list for password-protected collections to unauthenticated callers with a `needs_password` flag (UI gate). `/client/login` looks the email up in the local Zustand store and redirects to `/client/dashboard?cid=<id>`: no server auth, works only on the agency's own device.
- **Session lifetime.** JWT role is never revalidated; a deleted employee keeps access until the JWT expires (NextAuth default 30 days; inferred, no override found).

## Integrations

Env var NAMES only. Values are never recorded.

| Service | Use | Env vars | Where | Webhooks / retries |
|---|---|---|---|---|
| PostgreSQL (Railway) | all persistence | `DATABASE_URL` | `lib/portfolio-db.ts` | no retry |
| NextAuth | sessions | `NEXTAUTH_SECRET`, `NEXTAUTH_URL` (v5 convention is `AUTH_*`; alias behaviour unverified) | `src/auth.ts` | n/a |
| Owner login | bootstrap owner | `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_NAME` | `src/auth.ts` | n/a |
| Blackbox AI | all LLM calls (`https://api.blackbox.ai/chat/completions`, model `blackboxai/nvidia/nemotron-nano-12b-v2-vl`) | `BLACKBOX_API_KEY` | 6 route/lib files | no retry |
| ScreenshotOne | project thumbnails | `SCREENSHOTONE_API_KEY` | `lib/portfolio-ingest.ts` | none; URL with access key is persisted (see Risks) |
| Notion | optional clients/team/deliverables/users sync | `NOTION_API_KEY`, `NOTION_CLIENTS_DB`, `NOTION_TEAM_DB`, `NOTION_DELIVERABLES_DB`, `NOTION_USERS_DB` (`.env.example` documents `NOTION_DATABASE_ID`: drift) | `lib/notion.ts`, `lib/notion-config.ts`, `api/notion/*` | none |
| SMTP | proposal/outreach/invoice email | `SMTP_USER`, `SMTP_PASS`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_FROM` | `lib/mailer.ts` | none |
| App URLs | links in email, share URLs | `NEXT_PUBLIC_APP_URL`, `NEXT_PUBLIC_BASE_URL` | share/email routes | n/a |
| PageSpeed Insights | CWV data | `PAGESPEED_API_KEY` | `api/research/pagespeed` | none |
| Apify | Google-Maps-style business scraping | `APIFY_API_TOKEN` (sent in query string) | `api/outbound/scrape` | client polls |
| AiSensy | WhatsApp send | `AISENSY_API_KEY` | `api/outbound/whatsapp` | none |
| Zoho Sign | e-sign trigger | `ZOHO_SIGN_API_TOKEN` | `api/sign/zoho` (no UI caller) | none |
| Meta Ads | read ad data | `META_APP_ID`, `META_ACCESS_TOKEN`, `META_AD_ACCOUNT_ID` (Graph v18.0 pinned) | `api/ads/meta` | none |
| Google Ads | read ad data | `GOOGLE_ADS_DEVELOPER_TOKEN`, `GOOGLE_ADS_CUSTOMER_ID`, `GOOGLE_ADS_ACCESS_TOKEN` (v14 pinned, static 1-hour token, no refresh flow) | `api/ads/google` | none |
| Signup gate | join code | `INVITE_CODE` | `api/auth/join`, `api/auth/verify-invite` | n/a |
| Postiz | social scheduling | none in env; URL and API key typed in UI and kept in browser `localStorage` (`postiz-config`) | `api/postiz/*` | inbound webhook `api/webhooks/postiz` without signature check |
| Outbound webhook | notify a customer endpoint | DB `agency_settings.webhook_url/webhook_secret`; `.env.example` lists `PORTFOLIO_WEBHOOK_SECRET` but no code reads it | `lib/webhook.ts` | HMAC-SHA256 header `X-Portfolio-Signature: sha256=<hex>`; no retry, no timeout |
| Runtime flags | environment detection | `VERCEL`, `AWS_LAMBDA_FUNCTION_NAME`, `NODE_ENV` | `lib/notion-config.ts`, `portfolio-db.ts` | n/a |

Missing from `.env.example`: `INVITE_CODE`, `APIFY_API_TOKEN`, `AISENSY_API_KEY`, `ZOHO_SIGN_API_TOKEN`, `META_*`, `GOOGLE_ADS_*`, `NOTION_*_DB`, `NEXT_PUBLIC_BASE_URL`.

## Background work

There is none server-side: no queue, cron, worker, scheduler or retry loop. The pieces that look like background jobs are browser-driven:
- Outbound "autopilot" (`leads/outbound-tab.tsx`, `AutopilotBar`, `dailyLimit` 10 to 100 in steps of 5, default 25) is a button that calls `POST /api/outbound/scrape` with `{cities, category, limit}`; the daily limit is only the request `limit` and the "today" counter is computed from localStorage leads. Nothing runs when no tab is open.
- Apify run start (POST) then a 4 s `setTimeout` poll of `GET /api/outbound/scrape?runId=` from the client.
- Proposal research UI progress steps use a 2.2 s `setInterval` (cosmetic).
- Postiz publishes on its own side; the app only receives `webhooks/postiz`.
- Open-tracking is a pixel route (`track/open/[token]`) updating a row.
- `fireWebhook` is fire-and-forget (awaited `fetch` wrapped in try/catch, no queue).

## AI and LLM usage

- **Provider.** Blackbox AI (OpenAI-style `chat/completions`) with model `blackboxai/nvidia/nemotron-nano-12b-v2-vl`. Raw `fetch`, no SDK. The provider call is copy-pasted in six places: `api/ai/generate`, `api/outbound/proposal`, `api/inbound/scan`, `api/inbound/cold-email`, `api/proposals/research`, `lib/portfolio-ingest.ts`.
- **Features.** Marketing copy for the AI Studio (`api/ai/generate`; modes caption/ad/etc. with a client-side fallback `generateContent`), outbound proposal draft, inbound intent-signal scan, cold-email sequence, proposal research summary, portfolio project enrichment (title, description, project type, service type, tags, cover rationale).
- **Prompts** are inline template strings in route files. In `lib/portfolio-ingest.ts` the constant and comments still say "Claude" (`CLAUDE_SYSTEM_PROMPT`) though the provider is Blackbox.
- **Structured output.** Ask for JSON, strip code fences or regex-extract the first `{...}`, `JSON.parse`, no schema validation, no repair loop. `max_tokens` 300 to 2048.
- **Fallbacks.** When the key is missing or the call fails the routes return deterministic mock content (`mockProposal`, `generateMockLeads`, `generateFallback`, client-side `generateContent`); `portfolio-ingest` sets a `needs_review` flag when AI is absent.
- **Guardrails.** None for cost: no per-user cap, no rate limit, no caching, no retries, no timeout except where `fetch` defaults apply, no evals, no logging of token usage. Unauthenticated routes `outbound/proposal` (and `outbound/enrich`) let anyone spend credit.
- **Human in the loop.** Proposal generation is manual; the outbound pipeline auto-enriches only; ingest returns the enriched payload for user review before saving.
- **Quality problem to avoid copying.** `api/inbound/scan` asks the LLM to invent "realistic inbound intent signals" (fabricated leads with empty `sourceUrl`), and the leads page has hard-coded `SCRAPED_TEMPLATES` for a simulated scan.

## Deploy and operations

- Railway implied (see Overview). No container or CI definition. `next build` / `next start` are the scripts in `package.json`.
- **PWA.** `next-pwa` with `runtimeCaching` `/^https?.*/` NetworkFirst, cache `agency-os-cache`, 200 entries, 24 h; this also caches authenticated GET API responses in the browser (inferred risk on shared devices). Generated `public/sw.js` (15,134 bytes) and `public/workbox-cb477421.js` (21,667 bytes) are committed; `manifest.json` theme color `#6366f1`.
- **Health, logging, monitoring.** No health route, no structured logging (30 `console.*` in api/lib with bracket prefixes like `[db]`, `[api/crm]`), no error tracker, no metrics. `app/(dashboard)/error.tsx` and `(client-portal)/error.tsx` are Next error boundaries; `components/ui/ErrorBoundary.tsx` exists.
- **Config surface.** `.env.example` documents a subset of env vars; secrets are validated nowhere at boot (no `env.ts`).
- **Setup flow.** Run SQL by hand (`portfolio-schema.sql`) or hit `POST /api/supabase/setup` (the Settings page `DatabaseStatusSection` shows table status), set env vars, log in with the env owner.
- **Docs.** `agency-os/README.md` and `INSTALL.md` (the latter is about installing an external `claude-code-best-practice` kit into `~/.claude/`, not about deploying the app).

## Testing

None. No test runner or config, no `*.test.*`/`*.spec.*`, no Playwright/Cypress, no `.github/`, no ESLint or Prettier config. The only "test" routes are integration probes (`api/notion/test`, `api/postiz/test`). Type safety is the only automated check, weakened by 51 `as any`, 53 `: any` and 46 empty `catch {` swallows.

## Conventions and rules

There is no CLAUDE.md, AGENTS.md, gemini.md, findings.md, progress.md, task_plan.md, TODO, PRD or design doc in the repo. What exists:

- **Written down.** `INSTALL.md` describes a global install of `shanraisshan/claude-code-best-practice` into `~/.claude/`: agents, commands, hooks (run through `${CLAUDE_PROJECT_DIR}/.claude/hooks/scripts/hooks.py`), skills, a `settings.json` merge (permissions allow/ask, `spinnerVerbs`, `statusLine`, `attribution`). `.gitignore` ignores `.claude/`.
- **Observed code conventions (inferred, consistent across files).**
  - Logging prefix `[scope]` (`[db]`, `[api/crm]`, `[public proposal]`).
  - JSON envelopes: `{ data, meta }` on v1 REST, `{ error }` on failures; `Cache-Control: public, s-maxage=60, stale-while-revalidate=300` on public GETs.
  - "Configured false / mock fallback" pattern when an env key is missing (routes still return 200 with sample data).
  - DAL functions never throw: return `null`/`false` and log.
  - Row mappers snake_case <-> camelCase in `lib/db/index.ts`.
  - `export const dynamic = "force-dynamic"` and `maxDuration = 60` on audit routes.
  - Comments that capture API quirks: Postiz "Authorization header has no Bearer prefix"; "every settings object MUST include `__type`".
  - Per-route auth via `await auth()` with `(session.user as any).role`.
  - Tailwind + CSS variables for theming; `cn()` from `lib/utils.ts` for class merging.
- **Not enforced.** No lint, format, commit or PR rules; no definition of done.

## Hard-won lessons

The author wrote none down. These were derived by reading code against schema and checking behaviour; each is a thing the Foundry modules should not repeat.

1. **Never let the client mint ids that the server later replaces.** Store ids like `c${Date.now()}` are sent without id on insert; Postgres assigns a UUID; later `update*/delete*` with the local id hit UUID columns and error (caught and logged), and child rows referencing a local client id fail on insert. `proposal_shares.proposal_id` being TEXT is the author's workaround. `convertProposalToContract` and `generateInvoiceFromContract` write only to local state and `syncFromSupabase` then overwrites collections wholesale (inferred, not executed).
2. **node-pg serialises JS arrays as Postgres array literals, not JSON.** `clientToRow`/`dbInsertClient`/`dbUpdateClient` pass raw arrays into JSONB columns (services_interested, services_to_pitch, platforms, assigned_team); non-empty arrays fail. Other inserts use `JSON.stringify`. `dbInsertHiringApplication` passes a raw string into the JSONB `location` column. Always `JSON.stringify` JSONB params (inferred from pg behaviour).
3. **A hand-rolled SQL splitter silently drops DDL.** `api/portfolio/migrate` splits on `;\s*\n` then filters chunks that start with `--`; simulated with node on `portfolio-schema.sql`: 19 chunks, only 7 executed (search_queries table plus 6 indexes); 12 skipped, including every table create that has a preceding comment. Use a real migration runner or run a file as one multi-statement query.
4. **Schema and code drifted because there is no migration discipline.** `projects.tags`, `user_agent`, `results_count/created_at`, `postiz_id` are used by code but absent in DDL; public project detail page `getProject` swallows the error and renders "Not found". Introduce a schema-contract check (a startup or CI query that asserts the columns the code selects).
5. **Default-open middleware matchers are dangerous.** Only `/dashboard` and `/api/notion` are matched; 17 non-public routes ended up unauthenticated (open SMTP relay, paid LLM and Apify calls, SSRF). Invert it: protect `/api/:path*` by default and allowlist public routes.
6. **UI gates are not access control.** Collection password, client-portal login and RBAC permission UI are all client-side only. Server routes must enforce.
7. **Do not put secrets in returned URLs or localStorage.** The ScreenshotOne URL embeds `access_key=...` and is persisted as `thumbnail_url`; Postiz API key lives in `localStorage` and travels in query strings; Apify token is in a query string; webhook secret is plaintext in the DB; PAN/Aadhaar/bank details sit in a browser-persisted store and plaintext columns.
8. **One LLM wrapper, not six copies.** The same fetch/parse/fallback block diverged across six files; none validates output or caps cost.
9. **Tax and currency constants belong in settings.** GST 0.18 hard-coded in at least 4 places, and `tax_rate` means 18 in one schema and 0.18 elsewhere.
10. **Document-sharing needs a server-side snapshot.** The `proposal_shares` approach (payload JSON snapshot + base64url token + view/response tracking) works on any device, whereas `/preview/invoices|contracts/[id]` read the local store and cannot be opened from a client's device; WhatsApp outreach even sends the auth-protected dashboard preview URL instead of `/p/[token]`.
11. **Do not ship fake integrations.** AiSensy/Postiz are real, but the Zoho Books and Metricool cards in settings are `setTimeout` "connect" stubs, `intent-webhook` only logs, and `dbGetSocialMetrics/Posts` are stubs returning null. They read as working in the UI.
12. **Name drift hurts.** Supabase is gone but `syncFromSupabase`, `supabase/schema.sql`, `/api/supabase/setup`; `portfolio-db.ts` serves everything; "Claude" prompt constants call Blackbox; `NOTION_DATABASE_ID` documented vs `NOTION_*_DB` read.
13. **Join/invite flow was never exercised.** `api/auth/join` inserts `password_hash` and `created_at` into `crm_team_members` (no such columns; UUID id given `tm${Date.now()}`) while login reads `portfolio_users`; `INVITE_CODE` is compared with `!==` (not constant time) and absent from `.env.example`.
14. **Tracking-pixel token mismatch (plausible).** The open route is addressed with `proposal-${id}` but updates `WHERE proposal_id = token`; if share rows store the raw id the update never matches.
15. **`(id = $1 OR slug = $1)` with a uuid id and text slug** can trigger parameter type-inference errors in Postgres (plausible, not executed).
16. **Version-pin external APIs deliberately.** Google Ads v14 and Meta Graph v18.0 are pinned and old; static access tokens without a refresh flow expire within an hour.
17. **Route handler param typing differs** (Promise-wrapped vs plain object) across files on Next 14; pick one pattern per Next major.

## Module inventory

Scores: reuse 5 = needed in nearly every app; maturity 5 = tests + production evidence + documented lessons. No module scores above 3 on maturity because the repo has zero tests and I executed nothing; 3 means "written, used by the owner, behaviour read and understood".

| id | category | paths | reuse | maturity | coupling | effort |
|---|---|---|---|---|---|---|
| nextauth-credentials-owner-employee | auth-identity | `agency-os/src/auth.ts`, `src/lib/auth.ts`, `src/middleware.ts`, `src/app/api/auth/[...nextauth]/route.ts`, `src/app/login/page.tsx`, `src/app/providers.tsx` | 5 | 2 | medium | M |
| api-key-auth | auth-identity | `src/lib/api-key-auth.ts`, `src/app/api/portfolio/api-keys/**`, `src/app/api/v1/portfolio/**`, `dashboard/portfolio/api-keys/page.tsx` | 4 | 3 | low | S |
| owner-managed-user-accounts | auth-identity | `src/app/api/portfolio/employees/route.ts`, `dashboard/portfolio/employees/page.tsx`, `src/app/api/auth/join/route.ts`, `src/app/api/auth/verify-invite/route.ts`, `src/app/(public)/join/page.tsx` | 4 | 2 | medium | M |
| rbac-access-levels-and-modules | rbac-tenancy | `src/types/index.ts` (AccessLevel, AppModule, ACCESS_LEVEL_DEFAULTS, TeamMemberPermissions), `dashboard/settings/page.tsx` (RolesPermissionsSection), `src/lib/store.ts` | 4 | 1 | medium | M |
| module-visibility-toggles | admin-console | `src/components/layout/Sidebar.tsx`, `dashboard/settings/page.tsx` (ModulesSection), `src/lib/store.ts` (enabledModules) | 3 | 3 | low | S |
| pg-pool-and-transactions | database-data | `src/lib/portfolio-db.ts` | 5 | 3 | low | S |
| crm-action-dispatch-dal | database-data | `src/app/api/crm/route.ts`, `src/lib/db/index.ts`, `src/lib/db-client.ts` | 2 | 2 | high | L |
| local-first-zustand-writethrough-store | realtime-sync | `src/lib/store.ts`, `src/lib/db-client.ts`, `src/components/layout/AppShell.tsx` | 3 | 2 | high | M |
| schema-bootstrap-endpoints | database-data | `src/app/api/supabase/setup/route.ts`, `src/app/api/portfolio/migrate/route.ts`, `src/lib/portfolio-schema.sql`, `supabase/schema.sql` | 2 | 1 | medium | S |
| outbound-webhook-dispatcher | third-party-integrations | `src/lib/webhook.ts`, `src/app/api/portfolio/settings/route.ts` | 4 | 2 | low | S |
| shareable-proposal-links-with-tracking | documents-pdf-export | `src/app/api/proposals/share/route.ts`, `src/app/api/p/[token]/respond/route.ts`, `src/app/api/track/open/[token]/route.ts`, `src/app/(viewer)/p/[token]/page.tsx`, `src/app/(viewer)/p/[token]/respond-buttons.tsx` | 4 | 3 | medium | M |
| smtp-mailer-and-email-templates | messaging-notifications | `src/lib/mailer.ts`, `src/lib/emailTemplates.ts`, `src/app/api/email/send/route.ts` | 5 | 3 | low | S |
| whatsapp-aisensy-sender | messaging-notifications | `src/app/api/outbound/whatsapp/route.ts` | 3 | 2 | low | S |
| postiz-social-scheduler-client | third-party-integrations | `src/app/api/postiz/**`, `src/app/api/webhooks/postiz/route.ts`, `dashboard/calendar/plan/page.tsx`, `dashboard/calendar/page.tsx` | 3 | 3 | medium | M |
| notion-sync-adapter | third-party-integrations | `src/lib/notion.ts`, `src/lib/notion-config.ts`, `src/lib/data.ts`, `src/app/api/notion/**` | 3 | 3 | medium | M |
| ads-and-esign-thin-adapters | third-party-integrations | `src/app/api/ads/google/route.ts`, `src/app/api/ads/meta/route.ts`, `src/app/api/sign/zoho/route.ts` | 2 | 1 | low | S |
| llm-json-call-with-mock-fallback | ai-llm | pattern in `src/app/api/ai/generate/route.ts`, `api/outbound/proposal`, `api/inbound/scan`, `api/inbound/cold-email`, `api/proposals/research`, `src/lib/portfolio-ingest.ts` | 5 | 2 | low | S |
| ai-marketing-copy-generator | ai-llm | `src/app/api/ai/generate/route.ts`, `dashboard/creative/page.tsx` | 3 | 2 | medium | S |
| ai-sales-drafting | ai-llm | `src/app/api/inbound/cold-email/route.ts`, `src/app/api/outbound/proposal/route.ts`, `src/app/api/proposals/research/route.ts`, `src/app/api/outbound/enrich/route.ts` | 3 | 2 | medium | M |
| apify-run-poll-scraper | scraping-ingestion | `src/app/api/outbound/scrape/route.ts` | 4 | 2 | low | S |
| outbound-lead-pipeline | scraping-ingestion | `dashboard/leads/outbound-tab.tsx`, `dashboard/leads/page.tsx`, `src/app/api/outbound/**`, `src/app/api/inbound/**` | 2 | 2 | high | L |
| prospect-audit-engine | content-seo-marketing | `src/app/api/research/website/route.ts`, `api/research/pagespeed/route.ts`, `api/research/social/route.ts`, `src/lib/research.ts`, `src/components/research/ResearchPanel.tsx` | 3 | 3 | medium | L |
| portfolio-ingest-pipeline | scraping-ingestion | `src/lib/portfolio-ingest.ts`, `src/app/api/portfolio/ingest/route.ts`, `src/app/api/public/og/route.ts` | 4 | 3 | medium | M |
| ssrf-guarded-link-preview | observability-security | `src/app/api/kb/fetch-link/route.ts` | 4 | 2 | low | S |
| postgres-fts-project-listing | search-filtering | `src/lib/portfolio-schema.sql` (search_vector), `src/app/api/portfolio/projects/route.ts`, `src/app/api/v1/portfolio/projects/route.ts` | 4 | 3 | medium | M |
| tag-taxonomy-manager | search-filtering | `src/app/api/portfolio/tags/**`, `src/lib/portfolio-db.ts` (syncProjectTags), `dashboard/portfolio/tags/page.tsx` | 4 | 3 | low | S |
| seo-sitemap-robots-og | content-seo-marketing | `src/app/robots.ts`, `src/app/sitemap.ts`, `src/app/(public)/portfolio/[slug]/opengraph-image.tsx` | 4 | 3 | low | S |
| portfolio-cms-and-v1-rest-api | content-seo-marketing | `src/app/api/portfolio/projects/**`, `src/app/api/portfolio/collections/**`, `src/app/api/v1/portfolio/**`, `src/app/(public)/portfolio/**`, `dashboard/portfolio/**`, `src/components/portfolio/PortfolioNav.tsx` | 3 | 2 | medium | L |
| collection-visibility-gate | rbac-tenancy | `src/app/api/portfolio/collections/[id]/route.ts`, `.../verify-password/route.ts`, `src/app/(public)/portfolio/collections/[slug]/page.tsx` | 2 | 2 | medium | S |
| page-view-analytics | analytics-reporting | `src/app/api/portfolio/projects/[id]/view/route.ts`, `src/app/api/portfolio/analytics/route.ts`, `dashboard/portfolio/analytics/page.tsx` | 3 | 2 | low | S |
| agency-settings-singleton | admin-console | `src/app/api/portfolio/settings/route.ts`, `dashboard/portfolio/settings/page.tsx`, table `agency_settings` | 4 | 3 | low | S |
| invoice-numbering-and-gst-billing | payments-billing | `src/lib/utils.ts` (nextInvoiceNumber, formatCurrency), `dashboard/invoices/page.tsx`, `dashboard/invoices/[id]/preview/page.tsx`, `src/lib/emailTemplates.ts` (invoiceEmailHtml) | 4 | 2 | medium | M |
| sales-pipeline-lifecycle | domain-vertical | `src/lib/store.ts` (convertProposalToContract, generateInvoiceFromContract, addActivity), `src/types/index.ts`, `dashboard/{clients,proposals,contracts,deliverables,activity}/**` | 3 | 2 | high | L |
| lead-intent-scoring | domain-vertical | `src/types/index.ts` (intent weights), `dashboard/leads/page.tsx`, `src/app/api/inbound/scan/route.ts`, `src/app/api/intent-webhook/route.ts` | 3 | 2 | medium | M |
| contract-derived-analytics-and-health-score | analytics-reporting | `dashboard/analytics/page.tsx`, `dashboard/page.tsx` | 2 | 2 | high | M |
| public-intake-forms | forms-validation | `src/app/api/public/{careers,onboard,shoots}/route.ts`, `src/app/(public)/{careers,onboard/[id],shoots/request}/page.tsx` | 3 | 2 | medium | M |
| print-and-pdf-documents | documents-pdf-export | `dashboard/proposals/[id]/preview/page.tsx`, `dashboard/contracts/[id]/preview/page.tsx`, `dashboard/invoices/[id]/preview/page.tsx`, `src/styles/globals.css` (@media print) | 4 | 3 | medium | M |
| csv-json-export-utils | analytics-reporting | `src/lib/export.ts` | 4 | 3 | low | S |
| toast-notification-store | ui-component | `src/lib/toast-store.ts`, `src/components/ui/Toaster.tsx` | 4 | 3 | low | S |
| theme-toggle-hook | design-tokens-theme | `src/hooks/useTheme.ts`, `src/styles/globals.css`, `tailwind.config.ts` | 4 | 3 | low | S |
| next-pwa-setup | app-shell-desktop-mobile | `next.config.js`, `public/manifest.json`, `public/sw.js`, `public/workbox-cb477421.js`, `public/icons/**` | 3 | 2 | low | S |
| app-shell-sidebar-header-cmdk | layout-page-template | `src/components/layout/{AppShell,Sidebar,Header,QuickActions}.tsx`, `src/app/(dashboard)/layout.tsx` | 3 | 3 | medium | M |
| kb-knowledge-base | domain-vertical | `dashboard/knowledge/**`, `src/lib/kb-seed.ts`, `src/app/api/kb/fetch-link/route.ts` | 3 | 2 | medium | M |
| client-portal-lite | domain-vertical | `src/app/(client-portal)/**` | 2 | 1 | high | M |
| hiring-and-onboarding | domain-vertical | `dashboard/team/{hire,onboarding}/page.tsx`, `dashboard/clients/[id]/onboarding/page.tsx`, `src/app/api/public/onboard/route.ts`, `src/app/api/public/careers/route.ts` | 2 | 2 | high | L |
| claude-code-best-practice-bootstrap | dev-process-agents | `INSTALL.md`, `.gitignore`, `.claude/worktrees/` | 3 | 2 | low | S |

## Module notes

Common to every module: **Tests that exist: none.** All paths are relative to `agency-os/` unless they start with a different root.

### nextauth-credentials-owner-employee
- **Interface.** `src/auth.ts` exports NextAuth v5 `handlers`, `auth`, `signIn`, `signOut`; Credentials provider (email, password). Session carries `user.role` and `user.id` via `jwt`/`session` callbacks. `middleware.ts` matcher `["/dashboard/:path*", "/api/notion/:path*"]` redirects to `/login?callbackUrl=...`.
- **External.** `next-auth@5.0.0-beta.31`, `bcryptjs`, `pg`; env `NEXTAUTH_SECRET`, `NEXTAUTH_URL`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_NAME`.
- **Parameterise.** Move owner password to a hash; module augmentation for `Session`/`JWT` (remove `as any`); role list and `portfolio_users` table name as config; matcher from a `PUBLIC_ROUTES` allowlist and protect `/api/*` by default; add login rate limit and constant-time compare.
- **Gotchas.** v5 is a beta; env naming `AUTH_*` vs `NEXTAUTH_*` unverified; DB errors during employee lookup are swallowed (looks like wrong password); JWT role never revalidated; `trustHost: true`.

### api-key-auth
- **Interface.** `generateApiKey() -> {raw, hash, prefix}`; `validateApiKey(req, "read"|"write"|"admin") -> {ok, scope} | {ok:false, status, error}`; `corsHeaders()`. Routes `api/portfolio/api-keys` (list/create, raw returned once) and `[id]` (revoke) are owner-only; v1 REST routes call the validator.
- **External.** `pg`, Node `crypto`; table `api_keys` (key_hash, prefix, scope, revoked_at, last_used_at).
- **Parameterise.** Key prefix (`pk_`), table name, scope list, CORS origin allowlist instead of `*`, add per-key rate limit and expiry.
- **Gotchas.** Header must be `Authorization: Bearer ...`; `last_used_at` update is fire-and-forget; only SHA-256 (no salt, acceptable for 256-bit random keys).

### owner-managed-user-accounts
- **Interface.** `api/portfolio/employees` GET/POST/PATCH/DELETE (owner-only, bcrypt hash into `portfolio_users`); `dashboard/portfolio/employees/page.tsx` UI; `auth/verify-invite` checks `INVITE_CODE`; `auth/join` is the self-signup attempt.
- **External.** `bcryptjs`, `pg`; env `INVITE_CODE`.
- **Parameterise.** Table name, role enum, password policy, email invite instead of shared code.
- **Gotchas.** `auth/join` is broken (inserts non-existent columns into `crm_team_members`, writes a different table than login reads); no password reset; code comparison not constant time.

### rbac-access-levels-and-modules
- **Interface.** Types `AccessLevel`, `AppModule`, `TeamMemberPermissions {access_level, modules[], can_edit}`, constant `ACCESS_LEVEL_DEFAULTS`; store actions `setTeamAccessLevel`, `updateTeamPermissions`; table `crm_team_permissions`.
- **External.** none beyond the store.
- **Parameterise.** Module list and level names; add a server-side `can(user, module, action)` helper and use it in every route and in the sidebar.
- **Gotchas.** Never enforced anywhere; treat as a data model and UI only. Do not copy as "RBAC" without enforcement.

### module-visibility-toggles
- **Interface.** Store `enabledModules: Record<string, boolean>`; Sidebar filters with `enabledModules[key] ?? true`; Settings `ModulesSection` toggles.
- **External.** zustand.
- **Parameterise.** Module registry (key, label, icon, route) instead of literals in Sidebar.
- **Gotchas.** Hidden is not forbidden (routes remain reachable); persisted in browser only, so per-device.

### pg-pool-and-transactions
- **Interface.** `portfolioQuery<T>(sql, params) -> T[]`, `portfolioQueryOne<T>(sql, params) -> T | null`, internal lazy `Pool`; `syncProjectTags(projectId, tagNames)` shows the transaction pattern (BEGIN, decrement usage counts, delete links, bulk upsert, bulk insert, COMMIT).
- **External.** `pg@8.21.0`; env `DATABASE_URL`, `NODE_ENV`.
- **Parameterise.** Pool size/timeouts from env; proper TLS CA instead of `rejectUnauthorized: false`; export a `withTransaction(fn)` helper; rename file (not "portfolio").
- **Gotchas.** Lazy singleton is per-lambda/process; no retry; no statement timeout.

### crm-action-dispatch-dal
- **Interface.** `POST /api/crm {action, id?, data?}` (switch over about 40 actions: insert/update/delete for 12 entities, plus `GET ?action=syncAll`); `db-client.ts` thin wrappers (`dbInsertClient`, ...); `db/index.ts` row mappers and `buildUpdate()`.
- **External.** `pg`.
- **Parameterise.** Generate the dispatcher and mappers from one entity registry (table, columns, JSON columns) instead of 994 lines of hand-written pairs; per-entity authorisation.
- **Gotchas.** Session-exists-only auth; JSONB array serialisation bug; id divergence; errors swallowed so the UI never learns a write failed. Extract the `buildUpdate` and mapper ideas, not the file.

### local-first-zustand-writethrough-store
- **Interface.** `useAppStore` (persist key `agency-os-store-v5`), per-entity add/update/delete actions that mutate locally then call `db*` helpers, `syncFromSupabase()` bulk pull.
- **External.** zustand 5 persist middleware.
- **Parameterise.** Server-assigned ids returned and merged back; an outbox queue with retry and conflict policy; do not persist PII.
- **Gotchas.** Last-write-wins by wholesale replace; local-only derived writes are lost on sync; multi-device inconsistency; sensitive onboarding data persisted in browser storage.

### schema-bootstrap-endpoints
- **Interface.** `POST /api/supabase/setup` runs `CRM_TABLES` DDL (`CREATE TABLE IF NOT EXISTS`); `GET` returns table existence; `POST /api/portfolio/migrate` runs `portfolio-schema.sql` split by regex.
- **External.** `pg`.
- **Parameterise.** Replace with a real migration tool (versioned SQL, applied table).
- **Gotchas.** Migrate splitter drops 12 of 19 chunks (simulated). `migrate` is owner-only; `supabase/setup` (POST DDL and GET status) only requires any session, so an employee can run DDL. Treat both as dev tools only.

### outbound-webhook-dispatcher
- **Interface.** `fireWebhook(event, payload)` POSTs `{event, data, timestamp}` to `agency_settings.webhook_url` with header `X-Portfolio-Signature: sha256=<hmac>` when a secret is set.
- **External.** Node `crypto`, `fetch`; table `agency_settings`.
- **Parameterise.** Multiple endpoints, event filter, retries with backoff and a delivery log, timeout, SSRF guard on the URL, secret stored encrypted, signature includes timestamp for replay protection.
- **Gotchas.** No retry or timeout; secret in plaintext; `.env.example` lists an unused `PORTFOLIO_WEBHOOK_SECRET`.

### shareable-proposal-links-with-tracking
- **Interface.** `POST api/proposals/share {proposalId, payload}` (session) stores a JSON snapshot `{proposal, client, researchData, agency}` in `proposal_shares` and returns a `base64url(12 bytes)` token; `GET api/proposals/share?proposalId=` or `?proposalIds=` (session) returns share status; `/p/[token]` server page renders it (not-found, expired state, grouped line items by frequency); `respond-buttons.tsx` plus `api/p/[token]/respond` validates `response` is `accepted` or `declined` and runs `UPDATE proposal_shares SET response, responded_at = NOW() WHERE token`; `api/track/open/[token]` is a tracking pixel that updates `proposal_shares WHERE proposal_id = $1` (its own comment says the proposal_id may not match).
- **External.** `pg`, `nodemailer` (for send); tables `proposal_shares` (created lazily), `crm_proposals`.
- **Parameterise.** Document type (proposal/contract/invoice), expiry, branding from settings, view log table instead of a counter, noindex meta.
- **Gotchas.** Table created at request time; pixel token form (`proposal-${id}`) vs stored `proposal_id` may not match (plausible); `respond` is unauthenticated with no rate limit or CSRF; WhatsApp flow sends the wrong (dashboard) URL.

### smtp-mailer-and-email-templates
- **Interface.** `getTransport()` (cached nodemailer; Gmail shorthand when host unset, else custom SMTP), `fromAddress()`; `proposalEmailHtml`, `outreachEmailHtml`, `invoiceEmailHtml`, `buildOutreachBody`; `POST /api/email/send`.
- **External.** `nodemailer@7.0.13`; env `SMTP_USER`, `SMTP_PASS`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_FROM`, `NEXT_PUBLIC_APP_URL`.
- **Parameterise.** Brand name/colours/logo from settings, template registry, HTML-escape all interpolated values (currently none), provider abstraction (SES/Resend), plain-text part.
- **Gotchas.** `email/send` has no auth (open relay), no rate limit; templates inject raw strings into HTML.

### whatsapp-aisensy-sender
- **Interface.** `POST /api/outbound/whatsapp` calls the AiSensy campaign API with campaign name and template params; returns `configured:false` mock when the key is absent.
- **External.** `fetch`; env `AISENSY_API_KEY`.
- **Parameterise.** Provider adapter (Twilio/Meta Cloud), template ids from settings, opt-in tracking.
- **Gotchas.** Route requires a session (one of the few outbound routes that does); the calling UI passes the auth-protected dashboard preview URL (`/dashboard/proposals/${id}/preview`) rather than the public `/p/[token]` share URL; no rate limit or opt-in tracking.

### postiz-social-scheduler-client
- **Interface.** `api/postiz/{test,integrations,posts,schedule}` proxy to a user-supplied Postiz base URL with raw `Authorization` header (no `Bearer` prefix); `webhooks/postiz` receives status updates; planner UI in `dashboard/calendar/plan`. Postiz URL and key stored in `localStorage` key `postiz-config`.
- **External.** Postiz REST (self-hosted or cloud); no env vars.
- **Parameterise.** Store credentials server-side per agency; fixed base URL allowlist; signature check on the webhook; every settings object must include `__type` (author comment).
- **Gotchas.** SSRF (caller-supplied URL), no auth on the proxy routes, API key in query string, `crm_deliverables.postiz_id` column missing.

### notion-sync-adapter
- **Interface.** `lib/notion.ts` (383 lines; list/map clients, team, deliverables, users), `lib/notion-config.ts` (`getNotionConfig`, `isNotionConfigured`, `isEnvConfigured`, `saveNotionConfig`, `clearNotionConfig`; env first, then `.notion-config.json`), `lib/data.ts` DAL (`getClients`, `getDashboardStats`, ... Notion-or-mock), routes `api/notion/{route,setup,sync,test}`.
- **External.** `@notionhq/client@2.3.0`; env `NOTION_API_KEY`, `NOTION_CLIENTS_DB`, `NOTION_TEAM_DB`, `NOTION_DELIVERABLES_DB`, `NOTION_USERS_DB`.
- **Parameterise.** Property-name mapping config; drop the file-config path or move to DB for serverless.
- **Gotchas.** `.env.example` documents `NOTION_DATABASE_ID` (not read); middleware protects `/api/notion/*` (the only API prefix covered); the Notion path is separate from the Postgres path, so there are two sources of truth.

### ads-and-esign-thin-adapters
- **Interface.** `GET api/ads/google` (Google Ads v14), `GET api/ads/meta` (Graph v18.0), `POST api/sign/zoho` (Zoho Sign document send).
- **External.** `fetch`; env `GOOGLE_ADS_DEVELOPER_TOKEN`, `GOOGLE_ADS_CUSTOMER_ID`, `GOOGLE_ADS_ACCESS_TOKEN`, `META_APP_ID`, `META_ACCESS_TOKEN`, `META_AD_ACCOUNT_ID`, `ZOHO_SIGN_API_TOKEN`.
- **Parameterise.** OAuth refresh flows, current API versions, auth on every route.
- **Gotchas.** All unauthenticated; expose error detail; zoho route has no UI caller; treat as sketches.

### llm-json-call-with-mock-fallback
- **Interface (derived; no single implementation exists).** The repeated pattern: build prompt, `fetch` chat-completions with `max_tokens`, read `choices[0].message.content`, strip fences or regex-extract JSON, `JSON.parse`, on missing key or failure return a deterministic mock and flag `configured:false`/`needs_review`.
- **External.** Blackbox AI endpoint; env `BLACKBOX_API_KEY`.
- **Parameterise.** Provider/model/base URL from env; one `callLlmJson(schema, prompt)` with zod validation, timeout, retry with jitter, token and cost accounting, per-user quota, response cache; prompt files out of route handlers.
- **Gotchas.** Six divergent copies; no validation; mock fallback hides outages from users unless the flag is surfaced.

### ai-marketing-copy-generator
- **Interface.** `POST /api/ai/generate` (session required) with body `{contentType, platform, tone, clientName, industry, topic, agencyName}` returning `{result}`; when the key is missing or the body is bad it returns a generic "Content generation failed" `result`; client fallback `generateContent`; UI in `dashboard/creative/page.tsx` (AI Studio).
- **External.** Blackbox; env `BLACKBOX_API_KEY`.
- **Parameterise.** Brand voice profile from settings; platform specs table.
- **Gotchas.** Output not moderated and not persisted; the failure text is returned as if it were content (HTTP 200).

### ai-sales-drafting
- **Interface.** `api/inbound/cold-email` (sequence), `api/outbound/proposal` (proposal draft with `mockProposal`), `api/proposals/research` (summary from DB projects plus research data), `api/outbound/enrich` (lead enrichment).
- **External.** Blackbox; `pg` (research reads `projects`); env `BLACKBOX_API_KEY`.
- **Parameterise.** Service catalogue and pricing tiers (hard-coded `SERVICE_CATALOG` in `outbound-tab.tsx` with INR prices), tone, sender identity, city presets.
- **Gotchas.** `outbound/proposal` and `outbound/enrich` are unauthenticated; `proposals/research` selects `tags`/`status='published'` which do not exist in the DDL.

### apify-run-poll-scraper
- **Interface.** `POST api/outbound/scrape {cities, category, limit}` starts an Apify actor run and returns `runId`; `GET ?runId=` returns status and mapped results; client polls every 4 s.
- **External.** Apify REST; env `APIFY_API_TOKEN`.
- **Parameterise.** Actor id and input mapping from config; webhook-based completion instead of polling; result normaliser.
- **Gotchas.** No auth (spends credit), token in query string, daily cap is client-side only.

### outbound-lead-pipeline
- **Interface.** Leads page "Outbound" tab: onboarding wizard (cities, categories, daily limit), `AutopilotBar`, scrape -> enrich -> proposal -> email/WhatsApp, review queue, `outbound-leads-v2` in localStorage.
- **External.** Apify, Blackbox, SMTP, AiSensy.
- **Parameterise.** Everything: verticals, geography, service catalogue, pricing, sender.
- **Gotchas.** Browser-driven (no server job), state in localStorage, 1,230-line component; only the pipeline shape is reusable.

### prospect-audit-engine
- **Interface.** `GET/POST api/research/website` (15 s fetch timeout; extracts title, meta description, H1, viewport, OG tags, schema.org, favicon, analytics/FB pixel, WhatsApp link, map, email capture, image alt coverage, links, word count, page size, tech stack, marketplaces, social links; checks `sitemap.xml`/`robots.txt`; `buildIssuesAndScore` severity/category/penalty scoring from 100), `api/research/pagespeed` (Core Web Vitals), `api/research/social`; `lib/research.ts` pure functions (`engagementBenchmark`, `computeSocialInsight`, `rateCwv`, `buildPresenceMatrix`, `buildOpportunities`, `buildResearchNarrative`, `buildOutreachHooks`, `researchSummaryStats`); `ResearchPanel.tsx`.
- **External.** `cheerio@1.2.0`, `fetch`; env `PAGESPEED_API_KEY`; routes use `dynamic = "force-dynamic"` and `maxDuration = 60`.
- **Parameterise.** Benchmarks by industry (regex-matched table), scoring weights, narrative templates; SSRF guard (none today); auth.
- **Gotchas.** Unauthenticated SSRF-capable routes; `lib/research.ts` is pure and easiest to lift.

### portfolio-ingest-pipeline
- **Interface.** `ingestUrl(sourceUrl) -> EnrichedProject` (fetch HTML, extract `RawMetadata`, ScreenshotOne thumbnail, LLM enrichment to title/description/project type/service type/tags; `needs_review` without AI); `POST api/portfolio/ingest`; `POST api/public/og {url}` metadata fetcher (unauthenticated).
- **External.** `cheerio`, ScreenshotOne, Blackbox; env `SCREENSHOTONE_API_KEY`, `BLACKBOX_API_KEY`.
- **Parameterise.** Project/service type enums, prompt, screenshot provider; store screenshots in object storage instead of a keyed URL.
- **Gotchas.** Returned `thumbnail_url` embeds the API key; `public/og` has no auth or SSRF guard; "Claude" naming leftovers.

### ssrf-guarded-link-preview
- **Interface.** `GET api/kb/fetch-link?url=` (session required) with `isSafeUrl` (http(s) only; rejects localhost and private IPv4 ranges), returns page metadata for a knowledge-base link.
- **External.** `fetch`.
- **Parameterise.** Resolve DNS and re-check the IP, block IPv6/`0.0.0.0`/link-local/metadata IPs, follow redirects manually with re-validation, response size and time caps. Extract as a shared `safeFetch` and use it in the audit, og, Postiz and webhook routes.
- **Gotchas.** Guard is incomplete (rebinding, redirects).

### postgres-fts-project-listing
- **Interface.** Generated `search_vector tsvector` on `projects` with GIN index `projects_search_idx`; `GET api/portfolio/projects` (session) with query params `status`, `type`, `search`, `tag`, `page`, `limit` (limit clamped 1 to 100, default 20) and `GET api/v1/portfolio/projects` (API key) both use `p.search_vector @@ plainto_tsquery('english', $n)`; paginated `{data, meta}`.
- **External.** `pg`.
- **Parameterise.** Weighted fields, language config, filter whitelist, ranking (`ts_rank` is not used today), `websearch_to_tsquery`.
- **Gotchas.** Tag filter relies on the drifting tag model; `search_queries` logging is never written; no ranking, so results are unranked.

### tag-taxonomy-manager
- **Interface.** `api/portfolio/tags` list/create, `[id]` rename/delete, `[id]/merge`, `[id]/featured`; `syncProjectTags`; `usage_count` maintenance; UI `dashboard/portfolio/tags`.
- **External.** `pg`, `slugify@1.6.9`.
- **Parameterise.** Entity-agnostic (`taggables`) instead of projects; a single tag model.
- **Gotchas.** Usage count drift if links are edited outside `syncProjectTags`; v1 routes use a different jsonb tag representation.

### seo-sitemap-robots-og
- **Interface.** `app/robots.ts`, `app/sitemap.ts` (DB-driven project/collection URLs), `(public)/portfolio/[slug]/opengraph-image.tsx` via `next/og` `ImageResponse`.
- **External.** Next.js metadata API; `pg`; env `NEXT_PUBLIC_APP_URL`/`NEXT_PUBLIC_BASE_URL`.
- **Parameterise.** Base URL, entity list, revalidate interval, brand template for OG.
- **Gotchas.** Two base-URL env names; sitemap includes only what the (drifting) schema returns.

### portfolio-cms-and-v1-rest-api
- **Interface.** CRUD `api/portfolio/projects[/id]`, collections (visibility public/private/password), v1 read API `api/v1/portfolio/{projects,projects/[slug],collections,collections/[slug],tags}` protected by `validateApiKey`, public site pages, edit UI.
- **External.** `pg`, `bcryptjs`, `slugify`; `fireWebhook`.
- **Parameterise.** Fix the schema first (single tag model, status vocabulary); then generalise "project" to any content type.
- **Gotchas.** Code/DDL drift (`tags`, `status = 'published'`, `portfolio_title`), `(id = $1 OR slug = $1)` typing, wide-open CORS.

### collection-visibility-gate
- **Interface.** Collection `visibility` public|private|password; `POST .../verify-password` compares bcrypt; `GET collections/[id]` returns `needs_password`.
- **External.** `bcryptjs`.
- **Parameterise.** Issue a signed, short-lived cookie after password success; enforce on every read.
- **Gotchas.** Server returns the project list before the password check (gate is UI-only); no rate limit; cost 10 on create vs 12 on update.

### page-view-analytics
- **Interface.** `POST api/portfolio/projects/[id]/view` inserts into `project_views`; `GET api/portfolio/analytics` aggregates views and search queries; UI page.
- **External.** `pg`.
- **Parameterise.** Dedup window, bot filter, retention, privacy (no raw IP).
- **Gotchas.** Insert uses `user_agent` column not in DDL; analytics selects wrong `search_queries` columns; unauthenticated writes can be inflated.

### agency-settings-singleton
- **Interface.** Table `agency_settings` with `CHECK (id = 1)`; `GET/PUT api/portfolio/settings` (owner); UI `dashboard/portfolio/settings`; fields include `webhook_url`, `webhook_secret`, branding.
- **External.** `pg`.
- **Parameterise.** Column set; encrypt secrets; per-tenant key if multi-tenant later.
- **Gotchas.** Plaintext secret; store `agencyProfile` in Zustand duplicates it with hard-coded defaults.

### invoice-numbering-and-gst-billing
- **Interface.** `nextInvoiceNumber(invoices, offset)` -> `INV-0001` (max-parse + 1), `formatCurrency` (INR `en-IN`), GST 0.18 line math, status flow draft->sent->viewed->paid/overdue/cancelled, `invoiceEmailHtml`, printable preview.
- **External.** none (pure) plus SMTP for send.
- **Parameterise.** Tax rate(s) and currency from settings, per-line tax, numbering series per year, rounding rule; payment gateway does not exist (no Razorpay/Stripe code).
- **Gotchas.** 18 vs 0.18 `tax_rate` meaning; not collision-safe under concurrency (max+1 on client list); invoices generated from contracts exist only locally.

### sales-pipeline-lifecycle
- **Interface.** Store actions that move a client through stages and generate downstream records (`convertProposalToContract`, `generateInvoiceFromContract`, `addActivity`); pages for clients, proposals, contracts, deliverables, activity timeline.
- **External.** zustand.
- **Parameterise.** Stage names, status enums, document templates; do it in server transactions rather than client state.
- **Gotchas.** Derived writes never reach the DB; stage enums duplicated in types and UI.

### lead-intent-scoring
- **Interface.** 16 intent-signal types with weights; score thresholds hot >= 50, warm >= 20; `crm_intent_signals`; `api/inbound/scan` (LLM-generated signals), `api/intent-webhook` (stub).
- **External.** Blackbox (scan).
- **Parameterise.** Signal catalogue and weights from config; real ingestion (webhook with signature, RSS/Reddit/X APIs).
- **Gotchas.** The scan fabricates leads; the webhook only logs.

### contract-derived-analytics-and-health-score
- **Interface.** Revenue trend computed from contracts; client health score (>= 70 healthy, >= 40 at risk) in `dashboard/analytics/page.tsx`; KPI cards in `dashboard/page.tsx`.
- **External.** none.
- **Parameterise.** Score inputs and thresholds; compute server-side with SQL.
- **Gotchas.** Computed in the browser from the local store; not reproducible across devices.

### public-intake-forms
- **Interface.** Public POST routes `public/careers`, `public/onboard` (creates `client_onboardings` lazily), `public/shoots`; public pages for each; admin pages list them.
- **External.** `pg`; optional SMTP.
- **Parameterise.** Field schema driven forms with server-side validation (none today), spam protection (honeypot/captcha), rate limiting, file upload (none today).
- **Gotchas.** No validation library or rate limit; `social_credentials` stored in plaintext; onboarding collects PAN/Aadhaar/bank details in plaintext.

### print-and-pdf-documents
- **Interface.** Preview pages render documents; PDF export with `html2canvas` (scale 2) + `jsPDF` per child element, A4 portrait/landscape, JPEG 0.95; `@media print` utilities in `styles/globals.css`.
- **External.** `jspdf@4.2.1`, `html2canvas@1.4.1`.
- **Parameterise.** Page size and margins, per-page splitting, server-side PDF (Playwright/Chromium) for fidelity.
- **Gotchas.** Raster PDFs (no text selection); client-only; large documents slow; page breaks computed by child element.

### csv-json-export-utils
- **Interface.** `downloadCSV(filename, headers, rows)`, `downloadJSON(filename, data)`.
- **External.** none (Blob + anchor).
- **Parameterise.** Escape/quote policy, BOM for Excel, formula-injection guard (none today).
- **Gotchas.** Cells beginning with `= + - @` are not neutralised.

### toast-notification-store
- **Interface.** `useToastStore` (zustand), `useToast()` helper returning `success/error/info/warning`; `components/ui/Toaster.tsx` renders.
- **External.** zustand, framer-motion.
- **Parameterise.** Duration, position, max visible.
- **Gotchas.** None significant.

### theme-toggle-hook
- **Interface.** `useTheme()` toggles `dark` class on `<html>`, persists `agencyos-theme` in localStorage; brand colour override key `agencyos-brand-color`.
- **External.** none.
- **Parameterise.** Storage key, system-preference default, no-flash inline script (none today).
- **Gotchas.** Possible flash of wrong theme before hydration (inferred).

### next-pwa-setup
- **Interface.** `next.config.js` wraps config with `next-pwa` (dest `public`, runtimeCaching NetworkFirst `agency-os-cache`), `manifest.json`, icons.
- **External.** `next-pwa@5.6.0`.
- **Parameterise.** Do not cache authenticated API GETs; exclude `/api/**`; do not commit generated `sw.js` and `workbox-*.js`.
- **Gotchas.** next-pwa 5.x was written for the Pages Router era (App Router fit not verified here); cache-all regex also caches authenticated API GETs.

### app-shell-sidebar-header-cmdk
- **Interface.** `AppShell` (sync on mount, layout), `Sidebar` (module toggles, collapsible), `Header` (cmd-K palette across pages/clients/proposals/invoices, derived notifications), `QuickActions` (FAB with shortcuts).
- **External.** lucide-react, framer-motion, next/navigation, zustand store.
- **Parameterise.** Navigation registry, searchable-entity providers, notification rules.
- **Gotchas.** `Header.tsx` is 692 lines and bound to the CRM store.

### kb-knowledge-base
- **Interface.** Articles in `crm_kb_articles` plus store; list/detail pages; `lib/kb-seed.ts` agency handbook seed (1,016 lines); link unfurl via `api/kb/fetch-link`.
- **External.** `pg`.
- **Parameterise.** Remove seed content; add search (FTS) and markdown rendering.
- **Gotchas.** Seed is agency-specific.

### client-portal-lite
- **Interface.** `/client/login` (email lookup in the local persisted store) -> `/client/dashboard?cid=<id>`.
- **External.** zustand.
- **Parameterise.** Replace with real magic-link or password auth and server-side data scoping.
- **Gotchas.** No server auth; works only on the agency's device; IDOR by changing `cid`.

### hiring-and-onboarding
- **Interface.** Hiring applications (`crm_hiring_applications`), employee onboarding (`crm_employee_onboardings`: PAN, Aadhaar, bank), client onboarding (`client_onboardings`), public forms and admin pages.
- **External.** `pg`.
- **Parameterise.** Field sets by country; encrypt PII at rest; remove from the browser store.
- **Gotchas.** `location` JSONB inserted as raw string; PII in localStorage.

### claude-code-best-practice-bootstrap
- **Interface.** `INSTALL.md` steps to copy agents, commands, hooks (`hooks.py` via `${CLAUDE_PROJECT_DIR}`), skills and merge `settings.json` (permissions allow/ask, `spinnerVerbs`, `statusLine`, `attribution`) from `shanraisshan/claude-code-best-practice` into `~/.claude/`.
- **External.** Claude Code; the upstream repo.
- **Parameterise.** Pin to a commit of the upstream repo; make the merge script idempotent.
- **Gotchas.** The repo has no CLAUDE.md of its own; `.claude/` is git-ignored but a stray worktree gitlink is tracked.

## Not reusable

- **Agency vertical content.** Service catalogue and INR price tiers (`SERVICE_CATALOG` in `outbound-tab.tsx`), city presets (Mysuru, Bengaluru), preset categories (Restaurant, Cafe, ...), agency handbook (`lib/kb-seed.ts`), seed data with personal-looking names (`lib/mock-data.ts`, 1,196 lines), store defaults for `agencyProfile`/`currentUser` with the owner's agency details.
- **Fake or stub features.** Zoho Books and Metricool cards (timer-faked "connect"), `intent-webhook` (log only), `dbGetSocialMetrics/Posts` stubs, `chat` (single-device, not in sync), `sign/zoho` (no caller), `social-analytics`, `social-meetings`, `ad-campaigns`, `web-design` pages (UI-only, localStorage).
- **Supabase leftovers.** `lib/supabase.ts` stub, `supabase/schema.sql`, `syncFromSupabase` name.
- **Generated artefacts.** `public/sw.js`, `public/workbox-cb477421.js`.
- **LLM-fabricated lead scan** (`api/inbound/scan`, `SCRAPED_TEMPLATES`) should not be reproduced.
- **India-specific compliance.** GST 0.18, PAN/Aadhaar fields, AiSensy.

## Risks and secrets hygiene

- **Committed secrets: none found.** A regex scan (sk-/AKIA/ghp_/xox/PEM headers, Postgres URLs with credentials, `KEY=` assignments) matched only placeholder values in `agency-os/.env.example` (`DATABASE_URL`, `BLACKBOX_API_KEY`, `NOTION_API_KEY` placeholders). `.gitignore` excludes `.env`, `.env*.local`, `.notion-config.json`. No values are reproduced here.
- **Unauthenticated, costly or abusable routes.** `email/send`, `outbound/{enrich,proposal,scrape}`, `postiz/*`, `research/*`, `public/og`, `sign/zoho`, `ads/*`; `webhooks/postiz` and `intent-webhook` unauthenticated. No rate limits anywhere.
- **SSRF.** Caller-supplied URLs in `postiz/*`, `research/*`, `public/og`, admin-supplied `webhook_url`; `kb/fetch-link` guard is incomplete.
- **Credential exposure.** ScreenshotOne key embedded in a persisted URL; Postiz key in `localStorage` and URLs; Apify token in query; webhook secret plaintext; `social_credentials`, PAN/Aadhaar/bank plaintext; persisted PII in browser storage; PWA cache stores authenticated GET responses.
- **TLS.** `rejectUnauthorized: false` for Postgres in production.
- **Auth weaknesses.** Plain `===` owner password compare, no lockout, JWT role not revalidated, `INVITE_CODE` non-constant-time, `CORS *` on API keys, client portal without server auth.
- **Data integrity.** Id divergence, JSONB array serialisation, schema drift, silent error swallowing (46 empty `catch {`).
- **Supply chain.** `next-auth` is a beta; `next-pwa` 5.x; Google Ads v14 and Meta Graph v18 pinned old.
- **Secrets recorded in `secrets_found`:** none real; only the `.env.example` placeholders are noted.

## Coverage

Verification command run at the end: `git -C /home/user/mrko ls-files | cut -d/ -f1-3 | sort | uniq -c | sort -rn | head -60`. Result: 135 files in `agency-os/src/app`, 21 in `src/lib`, 18 in `src/components`, 2 in `public/icons`, and single files (tsconfig, tailwind config, postcss, next config, package.json, package-lock.json, supabase schema, types, styles, middleware, hooks, auth.ts, public assets, README, `.env.example`, `.gitignore`, `INSTALL.md`, root `.gitignore`, `.claude/worktrees/...`).

**Read in full or in the parts that matter:** `src/auth.ts`, `middleware.ts`, `lib/auth.ts`, all 62 API route files, `lib/{portfolio-db,db/index,db-client,store,api-key-auth,webhook,mailer,emailTemplates,research,portfolio-ingest,notion,notion-config,data,utils,export,toast-store,supabase}.ts`, `lib/portfolio-schema.sql`, `supabase/schema.sql`, `types/index.ts`, `hooks/useTheme.ts`, `styles/globals.css`, config files (`package.json`, lockfile versions, `next.config.js`, `tsconfig.json`, `tailwind.config.ts`, `postcss.config.js`, `.env.example`, `.gitignore` x2), `README.md`, `INSTALL.md`, layouts and the shell and UI components, `ResearchPanel.tsx`.

**Read selectively (sampled or grepped, not line by line):** the very large pages `dashboard/settings/page.tsx` (cards, DB status, modules, portfolio settings), `leads/outbound-tab.tsx` (config, catalogue, polling, notifications), `dashboard/proposals` (PDF export), invoices, contracts, analytics, clients, team, chat, knowledge, shoots, portfolio CMS pages, public pages, viewer pages and the client portal; UI-only pages `ad-campaigns`, `reports`, `social-analytics`, `social-meetings`, `web-design`, `deliverables`, `activity`, `calendar/preview`, `clients/[id]/dna` were only checked by grep for env use, API calls and store use.

**Skimmed as seed/static content:** `lib/mock-data.ts`, `lib/kb-seed.ts`.

**Skipped and why:** `package-lock.json` (only resolved versions extracted); png/svg logos and icons (design lens); generated `public/sw.js` and `public/workbox-cb477421.js` (generated by next-pwa; only cache config noted); `.claude/worktrees/agent-ad45356b4633b26ba` (empty gitlink); visual design details (palette, typography, glass styling) are left to the design lens beyond the summary in the structured answer.

**Checks run:** secrets regex scan; per-route `auth()` grep matrix; schema-vs-code drift cross-reads; node simulation of the migrate SQL splitter (19 chunks, 7 executed); absence checks for tests, CI, Docker, lint, agent docs; counts of `as any`, `: any`, `console.*`, `catch {`.

**Not done:** no app run, no DB, no build, no network calls; every behavioural claim marked "inferred" is from reading code only.
