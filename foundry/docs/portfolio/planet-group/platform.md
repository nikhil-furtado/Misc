# planet-group: platform survey

Lens: PLATFORM (everything that is not visual design). Repo: /home/user/planet-group (read-only). Surveyed 2026-12-14 from a shallow single-commit clone (1582f63). Nothing in this report is a secret value; credentials are referred to by env var NAME only.

## Overview

planet-group is the repo of **City OS**, a platform for running many hyper-local editorial portals (one per city, sold through sponsorship and lead generation). A tenant is a data pack in `cities/<id>/` (city.json, guides as Markdown, five JSON registries, events, directory, sources, monetization, inbox, media manifest). A single Astro 5 template (`apps/site`) renders any tenant to static HTML selected by the `CITY` env var; a Next.js 15 admin console (`apps/dashboard`) reads and writes the same folders and shells out to 17 Node CLIs in `tools/` for scraping events, drafting guides with an LLM, harvesting licensed photos, compiling a newsletter, validating, building, auditing and deploying to Cloudflare Pages.

State as found: six tenants (goa, kochi, jaipur, bengaluru, coorg, chikmagalur), all `status: preview` (none live, so no real traffic, subscribers or revenue evidence); goa is the richest (61 events, 20 registry entries, 7 guides); coorg and chikmagalur are thin (2 events each). All 25 guides are published; 13 registry entries are held as drafts (goa 5, coorg 4, chikmagalur 4). Post-build SEO audit is 100/100 for goa on 40 pages (2026-12-12). There are no tests, no database, no queue, no payment code and no email sending. Size: 634 tracked files (527 under cities/, about 441 of them public image assets, about 72 MB), tools about 3,260 lines of .mjs, dashboard src about 5,600 lines, site src about 5,900 lines, 25 guides (about 7,650 words). One commit, by nikhil-furtado, subject 'feat(city-os): match Planet Mysuru v10.3.1 Brisk magazine UI/UX across all 6 portals'. The flagship sibling 'mysuru' (planetmysuru.com) is listed in network.json as live-external and is not part of this repo.

What is genuinely reusable for Foundry: the SEO/GEO endpoint suite and JSON-LD graph, the post-build audit gate, the draft/published editorial lifecycle with publish-only builds, the multi-source event scraper, the licensed-media harvester with an attribution manifest, the multi-provider LLM drafter pattern, the public-lead intake pattern, the tenant-matrix CI and Cloudflare/Railway deploy recipe, and the SOP docs. What must not be copied as-is: the shared-password auth (fail-open defaults), the synchronous execFileSync runner, the file-based store for anything beyond a prototype, and several confirmed bugs listed under Hard-won lessons.

## Stack

- Node.js >=20 (.nvmrc 22), ESM .mjs CLIs with zero runtime deps, npm workspaces monorepo (apps/site, apps/dashboard)
- Astro 5.18.2 static site template (marked 14.1.4, gray-matter 4.0.3), plain CSS (brisk.css, no Tailwind or UI lib)
- Next.js 15.5.29 App Router + React 19.3.1 + TypeScript 5.9.3 (dashboard, port 3100, edge middleware)
- Filesystem JSON + Markdown frontmatter as the database (no DB, no ORM, no queue)
- Cloudflare Pages (npx wrangler pages deploy) for tenant sites; Railway (RAILPACK) for the dashboard and a static site server
- GitHub Actions matrix workflow (daily cron) for refresh, build and deploy
- Raw fetch integrations, no SDKs: OpenAI gpt-4o-mini, Anthropic claude-3-5-haiku-latest, Gemini gemini-2.5-flash, Wikipedia/Wikidata/Commons, Unsplash, Pexels, Open-Meteo, Google Search Console (hand-rolled RS256 JWT), Leaflet 1.9.4 + CARTO tiles via CDN

Locked versions (from package-lock.json): astro 5.18.2, next 15.5.29, react and react-dom 19.3.1, typescript 5.9.3, gray-matter 4.0.3, marked 14.1.4, @types/node 22.20.7, @types/react 19.3.3. wrangler is not a dependency (fetched by npx at deploy time, unpinned). The root package.json declares no dependencies; npm workspaces hoist what the tools import.

## Architecture

```
cities/<id>/  (data pack = the database)         cities/_network/ (network.json, leads.json, subscribers.json, expansion-blueprint.json)
      ^  read/write (fs, gray-matter)                      ^
      |                                                    |
apps/dashboard (Next 15, :3100)  --execFileSync-->  tools/*.mjs  (scraper, draft, media, discover, newsletter, validate, assets, build, audit, gsc, deploy, fleet, new-city)
      |  cookie city_os_session                            |
      |  POST /api/public/leads  <------ CORS * ------ static sites (Cloudflare Pages)
      v                                                    v
apps/site (Astro 5, CITY=<id>) --build--> dist/<id>/ --wrangler pages deploy--> Cloudflare Pages project per tenant
```

Key properties:

- Tenant selection by environment: `astro.config.mjs` loads `cities/<CITY>/city.json`, sets `site=https://<brand.domain>`, `publicDir=cities/<CITY>/public`, `outDir=dist/<CITY>`, `trailingSlash: always`, `build.format: directory`. One tenant per build. `CITY_OS_ROOT` overrides the repo root, `PUBLISH_ONLY=1` hides non-published items, `PUBLIC_LEAD_API_URL` points forms at the dashboard.
- The dashboard and tools communicate only through the filesystem and process spawning (`execFileSync(process.execPath, [tools/<script>, id, ...flags], {cwd: REPO_ROOT, env: process.env})`); tools never import app code.
- All dashboard data access goes through one 1,139-line module (`apps/dashboard/src/lib/cities.ts`); route handlers are thin.
- Two Railway services are recorded in network.json (dashboard, and a Node static server `tools/serve-site.mjs` for multi-host preview); production tenant sites are intended for Cloudflare Pages.
- Machine-readable surface per tenant (SEO/GEO/AEO): JSON-LD @graph, sitemap.xml, registry-sitemap.xml, robots.txt (AI-bot allowances when live), llms.txt, llms-full.txt, rss.xml, search-index.json, favicon/OG SVG, `_headers`.

## Data model

There is no database. Entities are files:

| Entity | Location | Shape (as read) |
|---|---|---|
| Tenant | cities/<id>/city.json | cityId, status (preview or live), brand {name, domain, tagline, email, logoText, logoEyebrow, topbarText, logoUrl}, geo {shortName, fullName, lat, lng, region, regionCode, country, countryCode, currency, languages, altitude, wikidata, wikipedia}, hero, hubs, dishes, itineraries, social, cloudflareProject, gscProperty, updated |
| Guide | cities/<id>/guides/*.md | gray-matter frontmatter (title, category, excerpt, readTime, published, updated, status draft/published/rejected, answer, plus faqs/facts/image as authored) + Markdown body |
| Registry entry | cities/<id>/registries/{jobs,startups,industries,legends,creators}.json | arrays of {slug, name, summary, description, tag, tags, group, status, statusBadge, highlights, facts, faqs, image, photoCredit}; unique slugs enforced by validate.mjs |
| Event | cities/<id>/events.json | event_id, slug, title, venue (resolved from curated_venues with lat/lng), pricing, organizer, timing_group, provenance_sources, poster_url, publication_status (always 'published', never read) |
| Directory | cities/<id>/directory.json | sections of emergency, transit and civic info |
| Sources | cities/<id>/sources.json | scraper config: allevents, townscript, rss_feeds, ical_feeds, jsonld_pages, curated_recurring, curated_venues, rules |
| Monetization | cities/<id>/monetization.json | currency, newsletter, sponsorshipTiers[], activeSponsors[] with slot ids |
| Inbox | cities/<id>/inbox.json | discovery leads and converted submissions with status new/dismissed |
| Media manifest | cities/<id>/media-manifest.json | localPath, source, author, license, sourceUrl, credit, fetchedAt |
| Status files | scraper-status.json, audit-report.json, gsc-metrics.json (not committed), newsletters/* | machine-written run results |
| Network | cities/_network/network.json, expansion-blueprint.json (26 entries, target 150 cities, v4.0) | sibling portals and roadmap |
| Lead / subscriber | cities/_network/leads.json, subscribers.json | id 'ld-<base36>-<rand>', kind newsletter/sponsor/submission/waitlist, status new/contacted/qualified/won/archived; currently empty arrays |

Lifecycle: `status: draft | published | rejected` on guides and registry entries. Site visibility rule: PUBLISH_ONLY=1 ? status === 'published' : status !== 'rejected'. Events are not filtered. Referential integrity is not enforced (no foreign keys; hero.featuredGuideSlug is unchecked). Migrations: none; schema is documented in docs/CITY-DATA-SCHEMA.md and enforced loosely by tools/validate.mjs.

## Auth and access model

- One shared operator password (`DASHBOARD_PASSWORD`), no users, roles, tenants-per-user or audit trail. Every admin route is behind the same gate.
- Session: cookie `city_os_session` = `admin.<expiryMs>.<hex HMAC-SHA256>` signed with `SESSION_SECRET`; 7 days; httpOnly, sameSite lax, secure when NODE_ENV=production; verified in edge middleware with Web Crypto (constant-time signature compare). Logout deletes the cookie.
- Public (unauthenticated) allow-list in middleware: /login, /api/auth, /api/health, /api/public/leads, /_next, /favicon.ico. The lead endpoint is CORS * with a honeypot and an emoji gate only.
- Fail-open defaults: when DASHBOARD_PASSWORD or SESSION_SECRET is unset, auth.ts silently uses built-in dev defaults (also printed in README). The password compare is not constant-time. No rate limit.
- Tenant isolation is by folder and validated id only (`^[a-z0-9-]+$` plus resolve-and-startsWith containment); every operator can touch every tenant.
- Static sites have no auth. Preview builds are protected only by noindex plus the admin-gated /api/preview proxy.

## Integrations

All integrations use raw `fetch` with AbortController/AbortSignal timeouts and no SDKs.

| Service | Used by | Auth (env var NAME) | Notes |
|---|---|---|---|
| Wikipedia REST/Action, Wikidata, Wikimedia Commons | draft.mjs, discover.mjs, media.mjs, media route | none (descriptive User-Agent) | grounding text, topic gaps, P18 and Commons photos with licence data |
| Unsplash | media.mjs | UNSPLASH_ACCESS_KEY | optional; not listed in .env.example |
| Pexels | media.mjs | PEXELS_API_KEY | optional; not listed in .env.example |
| OpenAI chat completions (gpt-4o-mini) | draft.mjs | OPENAI_API_KEY | first in provider order |
| Anthropic messages (claude-3-5-haiku-latest, anthropic-version 2023-06-01) | draft.mjs | ANTHROPIC_API_KEY | second |
| Gemini generateContent (gemini-2.5-flash) | draft.mjs | GEMINI_API_KEY | third; key travels in the URL query string |
| Google Search Console (service account, RS256 JWT) | gsc.mjs | GSC_SERVICE_ACCOUNT_JSON (raw JSON or path) | 28-day clicks, impressions, CTR, position, top queries |
| Cloudflare Pages (wrangler) | deploy.mjs, CI | CLOUDFLARE_API_TOKEN, CLOUDFLARE_ACCOUNT_ID | project per tenant via city.json cloudflareProject |
| AllEvents, Townscript (HTML with JSON-LD), RSS, iCal | scraper.mjs | none | scraping of third-party pages; check terms |
| Open-Meteo | site client script | none | current temperature in the city-pulse bar |
| Leaflet 1.9.4 (unpkg), CARTO Voyager tiles, Google Fonts | site client | none | CDN without SRI |
| Outbound webhook | public leads route | LEAD_WEBHOOK_URL | 3 s timeout, errors swallowed; documented only in DEPLOYMENT.md |

Other env var names: CITY, CITY_OS_ROOT, PUBLISH_ONLY, PUBLIC_LEAD_API_URL, PORT, NODE_ENV. Documented in .env.example: DASHBOARD_PASSWORD, SESSION_SECRET, OPENAI_API_KEY, ANTHROPIC_API_KEY, GEMINI_API_KEY, CLOUDFLARE_API_TOKEN, CLOUDFLARE_ACCOUNT_ID, GSC_SERVICE_ACCOUNT_JSON. Undocumented there: LEAD_WEBHOOK_URL, UNSPLASH_ACCESS_KEY, PEXELS_API_KEY, PUBLIC_LEAD_API_URL, CITY, CITY_OS_ROOT, PUBLISH_ONLY, PORT.

## Background work

There is no queue, worker or scheduler inside the app. Work happens in three ways:

1. **On demand, synchronously**: dashboard buttons call POST /api/cities/[id]/action, which runs the matching tool with `execFileSync` and returns stdout/stderr. This blocks the Node event loop of the Next server for the whole run (no timeout, no lock, no job id), so a long build freezes every other request.
2. **CLI / fleet**: `npm run city:*` and `npm run fleet:*` (status, validate, scrape, media, newsletter, build, seed, launch) chain tools sequentially; the first failure aborts the whole run.
3. **Scheduled in CI**: `.github/workflows/city-os-deploy.yml` runs daily at cron `30 2 * * *` (08:00 IST) with a discover job feeding a fail-fast:false per-tenant matrix: refresh events, event media, newsletter and assets, build with --publish-only, optional GSC sync, optional deploy only for `status: live`. Refreshed data is not committed back, so scheduled refreshes do not persist.

## AI and LLM usage

Single use case: `tools/draft.mjs` drafts guides (Markdown) and registry entries (strict JSON). Flow: Wikipedia opensearch plus REST summary for grounding (5 s abort) -> first available provider (OpenAI gpt-4o-mini temperature 0.35, else Anthropic claude-3-5-haiku-latest max_tokens 1400, else Gemini gemini-2.5-flash) with a system prompt demanding a factual city-desk tone and no emojis -> emoji strip -> write as `status: draft` with an AEO 'answer' from the first two Wikipedia sentences -> human approval in the dashboard. With no key, or on any non-OK response, it falls back to a wiki-grounded or offline template (silently). Absent: structured-output enforcement or schema validation of generated JSON, retries, timeouts on LLM calls, token or cost accounting, prompt versioning, evals, caching, RAG beyond a single Wikipedia page, and any LLM triage of scraped or discovered content. Model ids are hard-coded. The human review gate (draft -> approve) is the only quality control and is the pattern worth keeping.

## Deploy and operations

- **Tenant sites**: `npm run city:deploy -- <id>` builds with --publish-only then `npx wrangler pages deploy dist/<id> --project-name <cloudflareProject>`; `--dry-run` supported; requires CLOUDFLARE_API_TOKEN. CI deploys only when city.json status is `live`; deploy.mjs itself does not check status (the dashboard 'Publish and Deploy' button therefore deploys in one click).
- **Dashboard**: Railway, `railway.json` with builder RAILPACK, buildCommand `npm run build` (every tenant build then the Next build), startCommand `npm run start` (tools/start-server.mjs -> next start -H 0.0.0.0 -p $PORT, default 3100, forwards SIGINT/SIGTERM), healthcheck /api/health 120 s, restart ON_FAILURE max 5, Node 22 via .nvmrc. Data written by the dashboard lives on the container disk: attach a Volume or commit back.
- **Static server**: tools/serve-site.mjs serves built tenants by Host header, /c/<id>/ prefix, ?city= plus cookie planet_city, and /switch/<id>.
- **Pipeline order per tenant**: assets -> validate -> astro build -> audit (score 100 - 10*issues - 2*warnings, exit 1 on any issue).
- **Observability**: none beyond console logs, /api/health, audit-report.json and scraper-status.json. No error tracking, metrics, alerts, backups or log shipping.
- **Security headers**: tenant `_headers` set nosniff, SAMEORIGIN, referrer and permissions policies, immutable /_astro/*; the dashboard sets only poweredByHeader false.

## Testing

There are no unit, integration or end-to-end tests, no test runner, no test script in any package.json and no pull-request CI. Quality is enforced by two runtime gates instead: `tools/validate.mjs` (data lint plus zero-emoji scan of data and source) and `tools/audit.mjs` (post-build crawl of dist/<id>: 11 required endpoints/assets, one h1, title, meta description, canonical, parseable JSON-LD with NewsMediaOrganization/WebSite/TouristDestination, internal href and img resolution, no emoji). All six tenants audit at 100/100 as of 2026-12-12. Defects verified during this survey that a basic test suite would have caught: the event category classifier (substring regexes), the newsletter temporal-dead-zone crash and the scraper's wipe-on-failure. Foundry should treat 'validate + audit' as a reusable gate and add real tests around every module extracted from here.

## Conventions and rules

- No emoji anywhere (data, source, built HTML): use inline SVG icons; enforced in five places.
- `brand.domain` is a bare hostname; tenant ids match `^[a-z0-9-]+$`.
- Machine-made content is always born `draft`; only a human approval makes it `published`; production builds pass --publish-only.
- No tenant-specific copy in apps/site; all tenant content lives in cities/<id>/.
- Tools: ESM `.mjs`, first positional arg is the tenant id (default goa or env CITY), flags hand-parsed, log lines prefixed with the tool name, exit 1 on failure, tools communicate through files; npm scripts namespaced `city:*` and `fleet:*`.
- Spawn child processes with an argv array (execFileSync), never a shell string; resolve-and-contain every served path.
- Every external fetch sends a descriptive User-Agent and aborts on a timeout; attribution (author, licence, source URL) is stored for every image.
- Docs: README (quick start, CLI table), LAUNCH-PLAYBOOK (6-phase SOP), CITY-DATA-SCHEMA, DEPLOYMENT. No CLAUDE.md or agent rules file exists.

## Hard-won lessons

Each is tagged with its provenance: [doc] stated in repo docs, [code comment], [code] visible in code, [inferred] my reading, [bug found in review] defect I confirmed while surveying.

- [doc] Railway container disk is ephemeral and the dashboard writes content to it: attach a Volume or commit edits back, otherwise approvals, leads and uploads vanish on redeploy (docs/DEPLOYMENT.md).
- [doc] The dashboard needs a persistent Node host (it spawns child processes and writes files); it cannot run on serverless/edge hosting. Static sites go to Cloudflare Pages, admin goes to a long-lived host.
- [doc + code comment] Always build with --publish-only before deploying and run --dry-run first; preview builds include drafts, production must not.
- [doc] status 'preview' means meta noindex plus robots Disallow: /; only status 'live' emits indexable pages and the AI-bot allow-list. Gate go-live on one field.
- [doc] Hard gates that pay off: zero-emoji content rule (use inline SVG icons) and brand.domain must be a bare hostname (no scheme, no slash); both are checked by validate.mjs.
- [code comment] AllEvents sometimes returns the organizer as a stringified Python dict; unwrap it by regex before display.
- [code comment] Materialise only the next two occurrences of a recurring event fixture, not the full series, or the calendar floods.
- [code] Wikimedia calls need a descriptive User-Agent with a contact URL, a bad-title filter (map, flag, logo, seal, emblem), Wikidata P18 as the first image source, and a short sleep between calls.
- [code] Validate downloaded images by magic bytes (JPEG, PNG, WebP, AVIF) and a minimum size, never by Content-Type; stock sites and CDNs return HTML error pages with 200.
- [inferred] Use Web Crypto (crypto.subtle) for session HMACs in Next edge middleware; node:crypto is unavailable there.
- [doc] Keep the shared template free of tenant copy: choose the tenant with an env var (CITY) at build time and keep every word of content in the data pack.
- [code] A cross-origin lead form on static pages needs CORS plus a silent honeypot (return ok:true so bots learn nothing) and a short-timeout webhook mirror that never blocks the response.
- [inferred] A preview proxy that serves a static site under a sub-path must rewrite root-relative URLs, which is fragile (srcset, CSS url(), inline JS); build previews with a base path instead.
- [inferred] The tools/*.mjs import gray-matter only through npm-workspace hoisting although the root package.json declares no dependencies: keep dependencies explicit in each package.
- [bug found in review] Substring keyword classifiers misfire ('startup' contains 'art', 'rainy' contains 'ai'): anchor with word boundaries or use a taxonomy/LLM.
- [bug found in review] A comment promising 'keep prior events on failure' was not implemented: a network blip wipes scraped data; write the fallback and test it.
- [bug found in review] newsletter.mjs uses a const (shortName) before its declaration inside a map callback: a latent crash for events without venue name or neighbourhood; no tests existed to catch it.
- [bug found in review] GitHub Actions: a step's own env is not visible to that step's if:, so the optional GSC and deploy steps probably never run; use job-level env or a prior step output.
- [bug found in review] SVG og:image cards are ignored by Facebook, LinkedIn and X; generate PNG for social previews.
- [bug found in review] Fabricated data creeps in under deadline: hash-derived map coordinates and cities x 28,000 'reach' multipliers present guesses as facts; label estimates or leave them out.
- [bug found in review] Status defaults diverge between dashboard (missing status counts as published) and site (PUBLISH_ONLY requires === 'published'); define the default once in a shared lib.

## Module inventory

Scores: reuse 1-5 (5 = drop in anywhere), maturity 1-5 (5 = battle-tested with tests; none here exceeds 4 because nothing is tested). Effort is the cost to extract and generalise into Foundry (S under a day, M a few days, L a week or more).

| id | category | paths | reuse | maturity | coupling | effort |
|---|---|---|---|---|---|---|
| shared-password-admin-auth | auth-identity | `apps/dashboard/src/lib/auth.ts`; `apps/dashboard/src/middleware.ts`; `apps/dashboard/src/app/api/auth/route.ts`; +2 more | 4 | 2 | low | S |
| path-safe-id-and-traversal-guards | observability-security | `apps/dashboard/src/lib/cities.ts (isValidCityId, isSafeSlug, deleteCityMedia)`; `apps/dashboard/src/app/api/preview/[id]/[[...slug]]/route.ts (resolveDistFile)`; `apps/dashboard/src/app/api/cities/[id]/media/route.ts (GET ?file=)`; +1 more | 5 | 3 | low | S |
| zero-emoji-content-gate | forms-validation | `apps/dashboard/src/lib/cities.ts (hasForbiddenEmoji)`; `tools/validate.mjs`; `tools/audit.mjs`; +2 more | 3 | 4 | low | S |
| file-backed-content-store-crud | database-data | `apps/dashboard/src/lib/cities.ts` | 3 | 3 | high | M |
| editorial-status-lifecycle | content-seo-marketing | `apps/site/src/lib/city.ts (visible, PUBLISH_ONLY)`; `apps/dashboard/src/lib/cities.ts (updateReviewStatus, getCityReviewItems)`; `apps/dashboard/src/app/api/cities/[id]/review/route.ts`; +3 more | 4 | 4 | low | S |
| admin-review-queue-and-cms-console | admin-console | `apps/dashboard/src/components/CityDetailClient.tsx`; `apps/dashboard/src/components/DashboardHomeClient.tsx`; `apps/dashboard/src/components/cms/ItemModal.tsx`; +5 more | 4 | 3 | high | L |
| script-action-runner-api | jobs-queues-cron | `apps/dashboard/src/app/api/cities/[id]/action/route.ts`; `apps/dashboard/src/app/api/network/fleet/route.ts`; `apps/dashboard/src/app/api/cities/route.ts`; +1 more | 4 | 2 | low | M |
| fleet-cli-orchestrator | jobs-queues-cron | `tools/fleet.mjs`; `tools/events.mjs`; `package.json (fleet:* and city:* scripts)` | 3 | 3 | high | M |
| event-scraper-engine | scraping-ingestion | `tools/scraper.mjs`; `tools/events.mjs`; `cities/<id>/sources.json`; +1 more | 4 | 3 | medium | M |
| media-harvester-attribution-manifest | storage-media | `tools/media.mjs`; `cities/<id>/media-manifest.json` | 4 | 3 | medium | M |
| media-library-admin-api | storage-media | `apps/dashboard/src/app/api/cities/[id]/media/route.ts`; `apps/dashboard/src/app/api/cities/[id]/logo/route.ts`; `apps/dashboard/src/components/cms/MediaLibraryTab.tsx` | 4 | 3 | medium | M |
| discovery-inbox-queue | scraping-ingestion | `tools/discover.mjs`; `apps/dashboard/src/app/api/cities/[id]/inbox/route.ts`; `cities/<id>/inbox.json` | 3 | 3 | medium | S |
| ai-draft-pipeline-multi-provider | ai-llm | `tools/draft.mjs`; `apps/dashboard/src/components/CityDetailClient.tsx (Generate AI Draft panel)`; `apps/dashboard/src/app/api/cities/[id]/action/route.ts (draft)` | 4 | 2 | medium | M |
| newsletter-compiler | messaging-notifications | `tools/newsletter.mjs`; `apps/dashboard/src/app/api/cities/[id]/newsletter/route.ts`; `apps/dashboard/src/components/cms/MonetizationTab.tsx`; +1 more | 3 | 2 | medium | M |
| public-lead-capture-endpoint | forms-validation | `apps/dashboard/src/app/api/public/leads/route.ts`; `apps/dashboard/src/lib/cities.ts (recordPublicLead)`; `apps/site/src/components/LeadCaptureBox.astro`; +1 more | 4 | 2 | medium | M |
| lead-crm-admin-console | admin-console | `apps/dashboard/src/app/api/network/leads/route.ts`; `apps/dashboard/src/app/api/network/subscribers/route.ts`; `apps/dashboard/src/components/CrmClient.tsx`; +1 more | 3 | 2 | medium | M |
| seo-geo-endpoint-suite | content-seo-marketing | `apps/site/src/pages/sitemap.xml.ts`; `apps/site/src/pages/registry-sitemap.xml.ts`; `apps/site/src/pages/robots.txt.ts`; +6 more | 5 | 4 | low | S |
| jsonld-graph-and-entity-schema-builder | content-seo-marketing | `apps/site/src/layouts/Base.astro (baseGraph, head meta)`; `apps/site/src/lib/registries.ts (schemaFor, faqSchema)`; `apps/site/src/pages/guides/[slug].astro`; +3 more | 4 | 4 | medium | M |
| post-build-seo-audit-gate | testing-qa | `tools/audit.mjs`; `cities/<id>/audit-report.json` | 5 | 4 | low | S |
| content-validation-gate | testing-qa | `tools/validate.mjs` | 4 | 3 | medium | S |
| og-favicon-headers-asset-generator | content-seo-marketing | `tools/assets.mjs` | 4 | 3 | medium | S |
| multi-tenant-astro-site-template | layout-page-template | `apps/site/astro.config.mjs`; `apps/site/src/lib/city.ts`; `apps/site/src/lib/registries.ts`; +3 more | 4 | 4 | medium | L |
| tenant-scaffolder-cli | other | `tools/new-city.mjs`; `apps/dashboard/src/app/api/cities/route.ts` | 3 | 3 | high | S |
| build-validate-audit-deploy-pipeline | devops-deploy | `tools/build.mjs`; `tools/build-all.mjs`; `tools/deploy.mjs`; +2 more | 4 | 3 | low | S |
| github-actions-tenant-matrix-workflow | devops-deploy | `.github/workflows/city-os-deploy.yml` | 4 | 2 | low | S |
| railway-dashboard-runtime | devops-deploy | `railway.json`; `.nvmrc`; `tools/start-server.mjs`; +3 more | 4 | 3 | low | S |
| multi-host-static-server | devops-deploy | `tools/serve-site.mjs` | 3 | 3 | low | S |
| admin-static-preview-proxy | admin-console | `apps/dashboard/src/app/api/preview/[id]/[[...slug]]/route.ts` | 3 | 2 | low | S |
| gsc-service-account-sync | analytics-reporting | `tools/gsc.mjs`; `apps/dashboard/src/lib/cities.ts (gsc summary)`; `cities/<id>/gsc-metrics.json` | 4 | 2 | low | S |
| client-side-instant-search | search-filtering | `apps/site/src/pages/search-index.json.ts`; `apps/site/src/layouts/Base.astro (modal markup and script)`; `apps/site/src/components/RegistryHub.astro (filter chips)`; +1 more | 4 | 3 | medium | S |
| shortlist-and-share-widgets | ui-component | `apps/site/src/layouts/Base.astro (PlanetShortlist, city pulse, network switcher, copy-link)`; `apps/site/src/pages/index.astro (itinerary copy, bucket list)` | 2 | 3 | medium | S |
| city-map-leaflet-page | ui-component | `apps/site/src/pages/map/index.astro` | 3 | 2 | medium | S |
| sponsorship-inventory-and-roi-estimator | domain-vertical | `cities/<id>/monetization.json`; `apps/site/src/pages/advertise/index.astro`; `apps/dashboard/src/components/cms/MonetizationTab.tsx`; +2 more | 3 | 2 | high | M |
| network-registry-and-expansion-blueprint | domain-vertical | `cities/_network/network.json`; `cities/_network/expansion-blueprint.json`; `apps/dashboard/src/components/ExpansionClient.tsx`; +3 more | 2 | 2 | high | S |
| launch-playbook-and-quality-gate-sops | dev-process-agents | `README.md`; `docs/LAUNCH-PLAYBOOK.md`; `docs/CITY-DATA-SCHEMA.md`; +1 more | 3 | 3 | medium | S |
| node-cli-tool-conventions | dev-process-agents | `tools/*.mjs`; `package.json (scripts)`; `.env.example` | 3 | 3 | low | S |
| wikimedia-grounding-clients | third-party-integrations | `tools/draft.mjs (fetchWikiResearch)`; `tools/discover.mjs`; `tools/media.mjs (lookupWikidataPhoto, searchCommonsPhoto)`; +1 more | 4 | 3 | low | S |

## Module notes

### shared-password-admin-auth

**Shared-password admin login with HMAC session cookie and edge middleware gate** (auth-identity)

Single-operator login. POST /api/auth compares the body password with DASHBOARD_PASSWORD and sets cookie city_os_session = '<user>.<expiryMs>.<hex HMAC-SHA256>' (7 days, httpOnly, sameSite lax, secure when NODE_ENV=production). The Next.js middleware verifies the token with Web Crypto (edge safe, constant-time hex compare), answers 401 JSON for /api/* or redirects to /login, and allow-lists /login, /api/auth, /api/health, /api/public/leads, /_next and /favicon.ico. Logout is POST {action:'logout'} which deletes the cookie.

- Paths: `apps/dashboard/src/lib/auth.ts`; `apps/dashboard/src/middleware.ts`; `apps/dashboard/src/app/api/auth/route.ts`; `apps/dashboard/src/app/login/page.tsx`; `apps/dashboard/src/components/TopBar.tsx`
- Interface: createSessionToken(user='admin'), verifySessionToken(token), getDashboardPassword(), SESSION_COOKIE; POST /api/auth {password} or {action:'logout'}; middleware matcher '/((?!_next/static|_next/image|favicon.ico).*)'.
- External deps and env var names: env:DASHBOARD_PASSWORD; env:SESSION_SECRET; Web Crypto subtle (no npm deps); next 15 middleware
- Parameterise: Cookie name, TTL and allow-list paths into config; refuse to boot in production unless both secrets are set and long; timing-safe password compare; login rate limit; keep verifySessionToken as the seam so a user table, OAuth or magic link can replace the password later.
- Gotchas: Both DASHBOARD_PASSWORD and SESSION_SECRET silently fall back to hard-coded dev defaults when unset (fail-open, no boot check). The password compare is a plain !== (not constant-time). No rate limit or lockout. Stateless token so there is no revocation or logout-everywhere. One shared identity: no user table, no roles. Cookie payload contains a user label but nothing else.
- Evidence: Gates the deployed Railway dashboard (dashboardUrl in cities/_network/network.json); security checklist in docs/DEPLOYMENT.md section 5.
- Tests that exist: none
- Scores: reuse 4, maturity 2, coupling low, effort S

### path-safe-id-and-traversal-guards

**Tenant id/slug validation, path-containment checks and argv-only process spawning** (observability-security)

Three small defences applied on every filesystem-touching route: a strict id/slug regex ^[a-z0-9-]+$, resolve-then-startsWith(root + path.sep) containment checks for every file served or deleted, and execFileSync with an argv array (never a shell string) when spawning tools. decodeURIComponent failure maps to a 400.

- Paths: `apps/dashboard/src/lib/cities.ts (isValidCityId, isSafeSlug, deleteCityMedia)`; `apps/dashboard/src/app/api/preview/[id]/[[...slug]]/route.ts (resolveDistFile)`; `apps/dashboard/src/app/api/cities/[id]/media/route.ts (GET ?file=)`; `tools/serve-site.mjs (resolveTarget)`
- Interface: isValidCityId(id), isSafeSlug(slug), resolveDistFile(root, segments), resolveTarget(distRoot, urlPath), deleteCityMedia(cityId, relPath).
- External deps and env var names: node:path; node:fs
- Parameterise: Rename the tenant id type; centralise into one lib with realpath containment; add a per-route test table of traversal payloads.
- Gotchas: The same helpers are copy-pasted in four places instead of one library. deleteCityEvent filters by an unvalidated slug (harmless but inconsistent). Symlinks are not resolved (no realpath). Containment check must keep the trailing separator, which all four copies do.
- Evidence: Applied across the 20 API route files plus the static server.
- Tests that exist: none
- Scores: reuse 5, maturity 3, coupling low, effort S

### zero-emoji-content-gate

**Banned-character content policy enforced at every write path and in CI** (forms-validation)

One regex, (?!(c)|(R)|(TM))\p{Extended_Pictographic} with the copyright, registered and trademark signs excluded, is enforced at five choke points: dashboard write functions (hasForbiddenEmoji returns the offending char and the route answers 400), the public lead endpoint, scraped and LLM output (stripped silently), validate.mjs (tenant JSON/MD plus all app and tool source) and audit.mjs (built HTML). The written rule is: use inline SVG icons, never emoji.

- Paths: `apps/dashboard/src/lib/cities.ts (hasForbiddenEmoji)`; `tools/validate.mjs`; `tools/audit.mjs`; `apps/dashboard/src/app/api/public/leads/route.ts`; `tools/scraper.mjs, tools/draft.mjs, tools/media.mjs, tools/discover.mjs (EMOJI_STRIP)`
- Interface: hasForbiddenEmoji(value) -> offending char | null; EMOJI_STRIP for sanitising; validate/audit exit code 1.
- External deps and env var names: Unicode property escapes (Node >=10)
- Parameterise: Make the banned-pattern list a config (emoji, profanity, brand terms); choose reject vs strip per path; ship as one shared module.
- Gotchas: The emoji regex is duplicated in eight files (six tools plus cities.ts and the media route). Public submissions containing an emoji are rejected with a 400 (hostile UX for a lead form; strip instead). Some paths reject and some strip, with no consistent policy.
- Evidence: Enforced by validate.mjs and audit.mjs on every build; audit-report.json shows 100/100 for all six tenants.
- Tests that exist: none (the gate itself is the test)
- Scores: reuse 3, maturity 4, coupling low, effort S

### file-backed-content-store-crud

**Directory-per-tenant JSON/Markdown content store with typed CRUD and fleet aggregation** (database-data)

The dashboard data layer in one 1,139-line module. Store = cities/<id>/{city,directory,events,sources,monetization,inbox,media-manifest}.json, guides/*.md (gray-matter frontmatter), registries/{jobs,startups,industries,legends,creators}.json plus cities/_network/*. Provides list/summary aggregation (counts, drafts pending, build/audit/scraper/GSC status), review items, create/update/delete for guides, registry entries, events, media and sources, and network lead/subscriber helpers. REPO_ROOT resolves from CITY_OS_ROOT or by walking to the folder that contains cities/.

- Paths: `apps/dashboard/src/lib/cities.ts`
- Interface: listCities(), getCitySummary(id), getCityReviewItems(id), updateReviewStatus, getEditableItem/saveEditableItem, createGuide, createRegistryItem, deleteItem, createManualEvent, deleteCityEvent, get/saveCitySources, get/saveCityDirectoryData, listCityMedia, get/saveCityMonetization, listNetworkLeads, recordPublicLead, getFleetAnalytics; constants REGISTRY_KEYS, REPO_ROOT, CITIES_DIR, DIST_DIR.
- External deps and env var names: gray-matter ^4.0.3; env:CITY_OS_ROOT; env:GSC_SERVICE_ACCOUNT_JSON (presence only); env:LEAD_WEBHOOK_URL
- Parameterise: Generic Collection<T> definitions with a zod schema each; atomic writes (temp file + rename) and per-file locks; swap the backing store (SQLite/Postgres/object storage) behind the same interface; remove city vocabulary and the India defaults (Asia/Kolkata, INR, lat 15 / lng 73.8).
- Gotchas: Synchronous fs everywhere; every dashboard page and /api/health re-reads every guide and registry and walks the image folders, which is O(cities x files) and will not scale to the 150-city target. Read-modify-write of whole JSON arrays is neither atomic nor locked, so concurrent writes lose data. Writes land on the container's ephemeral disk on Railway. JSON.parse of a corrupted file throws in most helpers (only some use the readJsonFile fallback). PUT of sources/directory/monetization is barely validated.
- Evidence: Drives the production dashboard; helpers carry the path guards.
- Tests that exist: none
- Scores: reuse 3, maturity 3, coupling high, effort M

### editorial-status-lifecycle

**Draft / published / rejected content lifecycle with publish-only builds** (content-seo-marketing)

Every guide (frontmatter status) and registry entry (status field) carries draft | published | rejected. Site filter visible(x) = PUBLISH_ONLY=1 ? status==='published' : status!=='rejected', so previews show drafts and production shows only approved items. All machine-made content (draft.mjs, inbox conversion, scaffolds, manual registry create) is born as draft; Approve flips to published and changes statusBadge 'Draft Review' to 'Verified'; bulk approve exists; deploy always builds with --publish-only.

- Paths: `apps/site/src/lib/city.ts (visible, PUBLISH_ONLY)`; `apps/dashboard/src/lib/cities.ts (updateReviewStatus, getCityReviewItems)`; `apps/dashboard/src/app/api/cities/[id]/review/route.ts`; `docs/CITY-DATA-SCHEMA.md`; `tools/build.mjs (--publish-only)`; `tools/deploy.mjs`
- Interface: status enum 'draft'|'published'|'rejected'; env PUBLISH_ONLY=1 or flag --publish-only; POST /api/cities/{id}/review {kind, registryKey, slug, status}.
- External deps and env var names: env:PUBLISH_ONLY
- Parameterise: Configurable status field and state machine; apply to all collections including events; add reviewer, history, scheduled publish.
- Gotchas: Events ignore the lifecycle (events() returns the raw list, publication_status is never read) so scraped events always ship. An item with no status counts as published in the dashboard but is hidden by PUBLISH_ONLY builds (strict === 'published'): inconsistent default. Bulk approve loops one HTTP call per item. No reviewer identity, timestamp history or audit trail.
- Evidence: Documented in CITY-DATA-SCHEMA.md; all 25 guides published, 13 registry drafts held back across goa (5), coorg (4), chikmagalur (4).
- Tests that exist: none
- Scores: reuse 4, maturity 4, coupling low, effort S

### admin-review-queue-and-cms-console

**Next.js admin console: review queue, item editor, brand settings, ops buttons and log pane** (admin-console)

App Router console. Home: fleet KPIs, city cards, new-city form. City page tabs: overview and review queue (filter, approve/reject, bulk approve), guides, registries, directory JSON editor, events plus scraper health table and source editor, media library, monetization plus newsletter preview, brand settings with logo upload, AI draft panel. Action buttons (Harvest Photos, Scrape Events, Validate, Build Preview, Publish and Deploy) call the action API and print script output in a log pane. ItemModal edits Markdown body, FAQ rows, tags, highlights and status.

- Paths: `apps/dashboard/src/components/CityDetailClient.tsx`; `apps/dashboard/src/components/DashboardHomeClient.tsx`; `apps/dashboard/src/components/cms/ItemModal.tsx`; `apps/dashboard/src/components/cms/DirectoryTab.tsx`; `apps/dashboard/src/components/cms/EventsScraperTab.tsx`; `apps/dashboard/src/components/cms/MonetizationTab.tsx`; `apps/dashboard/src/app/cities/[id]/page.tsx`; `apps/dashboard/src/app/api/cities/[id]/{review,item,config,directory,sources,events,inbox}/route.ts`
- Interface: Routes /, /cities/[id], /crm, /expansion, /login; JSON API under /api/cities/[id]/* and /api/network/*; all client components fetch() relative URLs.
- External deps and env var names: next ^15.1.0 (15.5.29 locked); react ^19 (19.3.1); typescript ^5.7 (5.9.3); no UI library
- Parameterise: Replace city/guide/registry vocabulary with generic collection definitions (fields, status flow); generate tabs from a manifest; schema-driven forms instead of raw JSON; confirm dialogs and roles; split the 657-line client.
- Gotchas: Directory and sources are edited as raw JSON textareas with alert() errors. CityDetailClient is 657 lines mixing concerns. No optimistic locking so two operators overwrite each other. 'Publish and Deploy' triggers a production Cloudflare deploy in one click with no confirm, and deploy.mjs does not check status==='live'. Full page reload after a draft run.
- Evidence: Deployed on Railway; about 2,900 lines of UI; reviewed and used for the six seeded tenants (README quick start).
- Tests that exist: none
- Scores: reuse 4, maturity 3, coupling high, effort L

### script-action-runner-api

**Whitelisted CLI action dispatcher exposed as authenticated HTTP routes** (jobs-queues-cron)

POST /api/cities/[id]/action {action} maps a fixed verb set (validate, assets, media, audit, gsc, discover, scrape|events, draft, build, dry-deploy, deploy, newsletter) to tools/<script>.mjs and runs execFileSync(process.execPath, [script, id, ...flags], {cwd: REPO_ROOT, env: process.env}), returning {ok, action, output, city} or {error, output: stdout+stderr}. The same pattern drives /api/network/fleet (seed, seed-batch (cap 10), launch, validate, scrape, newsletter, build, media, status) and POST /api/cities (new-city).

- Paths: `apps/dashboard/src/app/api/cities/[id]/action/route.ts`; `apps/dashboard/src/app/api/network/fleet/route.ts`; `apps/dashboard/src/app/api/cities/route.ts`; `apps/dashboard/src/app/api/cities/[id]/newsletter/route.ts`
- Interface: POST /api/cities/{id}/action {action, kind?, registry?, topic?, publishOnly?}; POST /api/network/fleet {action, cityId?, limit?}; response {ok, output, city}.
- External deps and env var names: node:child_process; process.env pass-through
- Parameterise: Replace sync exec with a job table, spawn, SSE log streaming, per-resource lock and timeout; declare actions in a manifest with arg schemas; pass children a minimal env.
- Gotchas: execFileSync is synchronous: it blocks the whole Next.js server for the duration of a run (a multi-minute build freezes every request including /api/health and logins). No timeout, no concurrency lock, no job id, no log streaming. User input flows into argv (--topic=..., --kind=..., --registry=...), so argument injection is possible though shell injection is not. The child inherits the full process.env including every API key. Errors echo err.message.
- Evidence: Core of the dashboard workflow in production.
- Tests that exist: none
- Scores: reuse 4, maturity 2, coupling low, effort M

### fleet-cli-orchestrator

**Multi-tenant fleet CLI: status, validate, scrape, build, seed from blueprint, launch autopilot** (jobs-queues-cron)

Subcommand CLI over all tenants. status prints a table (domain, status, guides, registry count, events, images, built, newsletter date); validate --all; scrape (events + media + discover per tenant); media; newsletter; build (validate all then build each); seed <id|batch N> scaffolds via new-city.mjs, enriches brand/geo/hubs from expansion-blueprint.json and registers the tenant in network.json; launch <id> is an autopilot: seed, events, media, discover, newsletter, build plus audit. Children run via execFileSync with stdio inherit.

- Paths: `tools/fleet.mjs`; `tools/events.mjs`; `package.json (fleet:* and city:* scripts)`
- Interface: node tools/fleet.mjs status|validate|scrape|media|newsletter|build|seed|launch [id|batch N|--city=id]; npm run fleet:*.
- External deps and env var names: node:child_process
- Parameterise: Command table from config; continue-on-error with per-tenant result summary; bounded concurrency; dry-run.
- Gotchas: Sequential and the first failing child aborts the run (uncaught execFileSync throw) so one bad tenant stops the fleet. seed refreshes brand and geo from the blueprint on every call and can clobber manual edits. 'India', INR and tier labels hard-coded.
- Evidence: Used to seed the six tenants per README; no run logs retained.
- Tests that exist: none
- Scores: reuse 3, maturity 3, coupling high, effort M

### event-scraper-engine

**Multi-source event ingester: JSON-LD, iCal, RSS, curated recurring, dedupe and prune** (scraping-ingestion)

Driven by per-tenant sources.json: JSON-LD Event extraction from any page (AllEvents, Townscript, custom jsonld_pages; walks @graph), an iCal VEVENT parser (line unfolding, default +05:30), RSS/Atom items, and curated weekly recurring fixtures materialised for the next 45 days (max 2 per fixture). Normalises to a rich Event (event_id, slug, venue resolved against curated_venues aliases with lat/lng, pricing, organizer, timing_group today|this_weekend|this_week|this_month|upcoming, provenance_sources), drops past events, caps the future at maxDaysAhead (90), dedupes same-day titles at Jaccard 0.72, preserves manual_cms events and existing local posters, and writes scraper-status.json with per-source ok/count/ms/error. Real run 2026-12-11: goa 61 events (45 AllEvents, 16 recurring, Townscript 0).

- Paths: `tools/scraper.mjs`; `tools/events.mjs`; `cities/<id>/sources.json`; `cities/<id>/scraper-status.json`
- Interface: node tools/scraper.mjs <cityId>; sources.json {scrapers:{allevents,townscript,rss_feeds[],ical_feeds[],jsonld_pages[],curated_recurring[]}, curated_venues[], rules:{dropPastEvents,maxDaysAhead,dedupeThreshold}}; writes events.json and scraper-status.json.
- External deps and env var names: Node >=20 global fetch; no npm deps; User-Agent CityOS-EventEngine/2.0 with repo URL
- Parameterise: Source adapters as a plugin list; timezone, currency and country from tenant config; replace the regex classifier with a taxonomy config or an LLM call; add retry/backoff, robots check and a real carry-over of prior events; vendor-neutral Event schema.
- Gotchas: A code comment promises to keep prior events when all feeds fail but the code starts from manual events only, so a network blip drops every previously scraped event (only recurring and manual survive). classifyCategory uses unanchored substring regexes in priority order: 'Startup Founders Meetup' becomes Heritage and Arts ('startup' contains 'art') and 'Rainy day brunch' becomes Tech and Startups ('rainy' contains 'ai'); verified by running the regexes. No retry, backoff, robots.txt check or rate limit; sequential fetches with a 10 s timeout. Scraping aggregator HTML may breach their terms. Organizer sometimes arrives as a stringified Python dict and is unwrapped by regex. Timezone, +05:30 and India are hard-coded.
- Evidence: scraper-status.json committed for six tenants with real run data; run daily by CI.
- Tests that exist: none
- Scores: reuse 4, maturity 3, coupling medium, effort M

### media-harvester-attribution-manifest

**Licensed photo harvester with magic-byte validation and attribution manifest** (storage-media)

Finds and localises photography for guides, registry entries, hubs, dishes and events. Per asset the order is Wikidata P18 image (when the entity has a wikidata id), then Unsplash search (UNSPLASH_ACCESS_KEY), then Pexels (PEXELS_API_KEY), then Wikimedia Commons search (min width 500; BAD_TITLE_RE rejects map/flag/logo/seal/emblem). Downloads are validated by magic bytes (JPEG, PNG, WebP, AVIF ftyp) with a 2 KB floor, saved under public/images/<kind>/<slug>.<ext>, written back as image plus photoCredit, and logged in media-manifest.json (source, author, license, sourceUrl, credit string, fetchedAt). Flags --force, --events-only, --dry-run. Event poster_url values are localised too.

- Paths: `tools/media.mjs`; `cities/<id>/media-manifest.json`
- Interface: node tools/media.mjs <cityId> [--force] [--events-only] [--dry-run]; manifest item {localPath, source, title, author, license, sourceUrl, credit, fetchedAt}.
- External deps and env var names: gray-matter; env:UNSPLASH_ACCESS_KEY; env:PEXELS_API_KEY (neither is listed in .env.example); Wikidata, Wikimedia Commons APIs
- Parameterise: Per-tenant query-hint config; pluggable providers; object storage (S3/R2) instead of git; image resizing and AVIF conversion; an attribution renderer component.
- Gotchas: GUIDE_HINTS hard-codes search phrases for 17 guide slugs of the six tenants and must be externalised. Fallback queries mention Kerala/Karnataka. Stock matches are keyword-based so editorial relevance is unchecked. Attribution strings are generated but displaying them depends on templates. 12 s timeout, no retry, sequential with 200-250 ms sleeps. Assets live in git (about 72 MB for six tenants).
- Evidence: Manifests committed for six tenants (goa has 91 items); CI runs --events-only daily.
- Tests that exist: none
- Scores: reuse 4, maturity 3, coupling medium, effort M

### media-library-admin-api

**Admin media endpoints: upload, remote import, Commons search, delete, logo upload** (storage-media)

GET lists assets merged with manifest attribution; GET ?file= streams an image only from public/images (containment check); GET ?search= runs a live Wikimedia Commons search (9 s abort); POST multipart upload (5 MB cap, folder allow-list guides|registries|hubs|dishes|events|general, magic-byte type detection including an <svg sniff, slugified name plus a 4-digit time suffix); POST JSON {importUrl} imports a remote image with attribution; DELETE with path guard. The logo route accepts svg or png up to 1 MB and updates city.json brand.logoUrl.

- Paths: `apps/dashboard/src/app/api/cities/[id]/media/route.ts`; `apps/dashboard/src/app/api/cities/[id]/logo/route.ts`; `apps/dashboard/src/components/cms/MediaLibraryTab.tsx`
- Interface: GET/POST/DELETE /api/cities/{id}/media; POST /api/cities/{id}/logo (multipart field 'logo').
- External deps and env var names: node:fs; Wikimedia Commons API
- Parameterise: Storage driver (S3/R2/local); SSRF guard; SVG sanitiser (DOMPurify or svgo); dimension and size limits; per-tenant quota; CDN URLs.
- Gotchas: importUrl fetches any http(s) URL server-side with no host allow-list, no private-IP block and no response size cap (SSRF and memory risk; admin-only). SVG uploads are stored unsanitised (script in an SVG executes if opened directly on the tenant origin). Collision risk from the 4-digit suffix. No resizing. Local disk is ephemeral on Railway.
- Evidence: Used by the production dashboard (media tab).
- Tests that exist: none
- Scores: reuse 4, maturity 3, coupling medium, effort M

### discovery-inbox-queue

**Wikipedia topic-gap finder feeding an editorial inbox** (scraping-ingestion)

Runs four Wikipedia search queries per tenant (heritage landmarks, notable people, economy and industries, cuisine), drops hits already covered by an existing guide or registry slug or previously dismissed, and writes up to 40 leads {id, title, summary, source, sourceUrl, suggestedKind, registryKey?, status:'new', discoveredAt} to inbox.json. The dashboard converts a lead into a draft guide or draft registry entry, or dismisses it (dismissed ids are remembered).

- Paths: `tools/discover.mjs`; `apps/dashboard/src/app/api/cities/[id]/inbox/route.ts`; `cities/<id>/inbox.json`
- Interface: node tools/discover.mjs <cityId>; GET/POST/DELETE /api/cities/{id}/inbox.
- External deps and env var names: Wikipedia Action API (no key); fetch
- Parameterise: Query templates and registry mapping per tenant; swap the source (news, RSS, Search Console queries); add scoring.
- Gotchas: Keyword search yields noise; no relevance score or LLM triage. Offline failures are swallowed silently. Conversion pre-fills only the snippet plus a source line.
- Evidence: inbox.json populated 2026-12-11 for goa (21 leads) and kochi (20).
- Tests that exist: none
- Scores: reuse 3, maturity 3, coupling medium, effort S

### ai-draft-pipeline-multi-provider

**Wikipedia-grounded multi-provider LLM drafter with offline fallback and human gate** (ai-llm)

Research then write. Step 1: Wikipedia opensearch plus REST summary (5 s abort) yields grounding text and a Wikidata id. Step 2: the first provider with a key wins: OPENAI_API_KEY -> gpt-4o-mini (temperature 0.35), ANTHROPIC_API_KEY -> claude-3-5-haiku-latest (max_tokens 1400, anthropic-version 2023-06-01), GEMINI_API_KEY -> gemini-2.5-flash; all via raw fetch; the system prompt demands a factual city-desk tone and no emojis. Step 3: output emoji-stripped; guides are written as Markdown with frontmatter status 'draft' and an AEO 'answer' taken from the first two sentences of the Wikipedia extract; registry entries are requested as strict JSON (fence stripped, JSON.parse, every field defaulted). With no key or on failure it falls back to a wiki-grounded or offline template. Output is always a draft awaiting human approval.

- Paths: `tools/draft.mjs`; `apps/dashboard/src/components/CityDetailClient.tsx (Generate AI Draft panel)`; `apps/dashboard/src/app/api/cities/[id]/action/route.ts (draft)`
- Interface: node tools/draft.mjs <cityId> --kind guide|registry [--registry startups|jobs|industries|legends|creators] --topic '...' [--no-research].
- External deps and env var names: env:OPENAI_API_KEY; env:ANTHROPIC_API_KEY; env:GEMINI_API_KEY; Wikipedia REST and Action APIs; no SDKs
- Parameterise: Provider interface plus model config; prompts as versioned files; zod-validated structured output; token and cost logging; timeouts and retries; grounding adapters beyond Wikipedia; a small eval set.
- Gotchas: Non-OK provider responses are swallowed (a wrong key looks like offline-template mode). No timeout or retry on LLM calls. The Gemini key travels in the URL query string (leaks into logs and proxies). No max_tokens on OpenAI/Gemini, no cost ledger or budget cap. No schema validation of generated JSON. Frontmatter is built by string concatenation (only double quotes are escaped, so a backslash in the topic breaks YAML). Model ids are hard-coded. No eval set and no fact-check beyond human review; goa has registry drafts such as 'susegad-civic-transit-pass' that need verification.
- Evidence: Documented in README and LAUNCH-PLAYBOOK phase 3; 13 registry drafts exist across goa, coorg and chikmagalur (a mix of 'Draft Review' and 'Draft Template' badges).
- Tests that exist: none
- Scores: reuse 4, maturity 2, coupling medium, effort M

### newsletter-compiler

**Weekly newsletter HTML/text compiler with sponsor slot** (messaging-notifications)

Compiles a weekly edition per tenant from the content store: latest 4 non-draft guides, next 6 upcoming events, up to 3 featured registry picks and one sponsor block (slot guide-inline, else the first active) into an email-safe table layout (600 px, inline styles), a plain-text twin and a meta JSON (subject, counts, sponsor title) plus latest.json. The dashboard previews it and can recompile. Runs in CI daily and via fleet.

- Paths: `tools/newsletter.mjs`; `apps/dashboard/src/app/api/cities/[id]/newsletter/route.ts`; `apps/dashboard/src/components/cms/MonetizationTab.tsx`; `cities/<id>/newsletters/*`
- Interface: node tools/newsletter.mjs <cityId|--all>; GET/POST /api/cities/{id}/newsletter -> {meta, html, txt}.
- External deps and env var names: gray-matter; no ESP
- Parameterise: Template engine (MJML or React Email); content-source adapters; send adapter (Resend/SES/Postmark) with unsubscribe tokens and bounce handling; per-tenant theme.
- Gotchas: Compile-only: no ESP or SMTP integration, no send queue, no unsubscribe link or preference centre (compliance gap); subscribers just sit in cities/_network/subscribers.json. Latent ReferenceError: shortName is used inside the event map (line 57) before its const is declared (line 105), so any event with neither venue.name nor venue.neighborhood crashes the compile (verified by reproducing the temporal-dead-zone behaviour). Same-day re-runs overwrite. HTML colours are hard-coded and differ from the site palette.
- Evidence: Editions dated 2026-12-11 committed for six tenants.
- Tests that exist: none
- Scores: reuse 3, maturity 2, coupling medium, effort M

### public-lead-capture-endpoint

**Cross-origin public form intake with honeypot, lead/subscriber stores and webhook mirror** (forms-validation)

Static pages (Cloudflare Pages) POST JSON to the dashboard's public route. Flow: CORS * with OPTIONS 204; honeypot field website_hp is silently acknowledged ({ok:true, ignored:true}); email regex; kind enum newsletter|sponsor|submission|waitlist; emoji gate; recordPublicLead assigns id 'ld-<base36 time>-<rand4>', prepends to cities/_network/leads.json, upserts subscribers.json for newsletters (dedupe email+cityId), mirrors submissions into the tenant inbox.json for editorial triage, and POSTs LEAD_WEBHOOK_URL if set (3 s timeout, errors swallowed). The Astro component is one configurable form (3 kinds) with inline JS, claim-your-listing prefill (?claim=&registry=) and a hidden estimatedValueInr fed by the ROI estimator.

- Paths: `apps/dashboard/src/app/api/public/leads/route.ts`; `apps/dashboard/src/lib/cities.ts (recordPublicLead)`; `apps/site/src/components/LeadCaptureBox.astro`; `apps/site/src/layouts/Base.astro (waitlist form)`
- Interface: POST /api/public/leads {cityId, kind, email, name?, company?, phone?, tierId?, category?, websiteUrl?, notes?, estimatedValueInr?, requestedCity?, sourceUrl?, website_hp?} -> 201 {ok, id, kind, cityId}; <LeadCaptureBox kind compact title subtitle ctaLabel />.
- External deps and env var names: env:LEAD_WEBHOOK_URL (dashboard; absent from .env.example); env:PUBLIC_LEAD_API_URL (site build; undocumented); AbortSignal.timeout
- Parameterise: Storage adapter (DB table); allowed-origin list; rate limit plus Turnstile/hCaptcha; consent flags; pluggable sinks (CRM, Slack, email); kind-to-schema map; drop the INR-named field.
- Gotchas: No rate limit, captcha or origin check (honeypot only) and CORS * lets any site post. Non-atomic JSON append on an ephemeral disk, so leads can vanish on redeploy. PII is designed to live in git-tracked cities/_network/*.json. No consent text, double opt-in or unsubscribe. 500 responses echo err.message. leadApiUrl falls back to a hard-coded production Railway hostname in three places.
- Evidence: Wired into all six sites (/advertise, /submit, home, network modal); leads.json and subscribers.json are empty arrays in the repo so no production traffic is evidenced.
- Tests that exist: none
- Scores: reuse 4, maturity 2, coupling medium, effort M

### lead-crm-admin-console

**Lead pipeline, subscriber ledger and CSV export console** (admin-console)

Minimal CRM over the lead files: filter by city and kind, status pipeline new|contacted|qualified|won|archived (PATCH), delete, CSV export for leads and subscribers (csvCell doubles quotes), waitlist tallies by requestedCity, sponsor pipeline value (INR 15,000 default when no estimate) and won value, subscriber delete by email.

- Paths: `apps/dashboard/src/app/api/network/leads/route.ts`; `apps/dashboard/src/app/api/network/subscribers/route.ts`; `apps/dashboard/src/components/CrmClient.tsx`; `apps/dashboard/src/app/crm/page.tsx`
- Interface: GET /api/network/leads?cityId&kind&format=csv; PATCH {id,status}; DELETE ?id=; GET/DELETE /api/network/subscribers.
- External deps and env var names: next
- Parameterise: Entity-agnostic lead model; pipeline stages and currency in config; pagination; CSV escaping; database backend.
- Gotchas: CSV export has no formula-injection guard (cells starting with = + - @ are exported raw). Hard-coded INR default value for unvalued sponsor leads inflates the pipeline figure. O(n) JSON scans, no pagination, no audit log of status changes.
- Evidence: UI and routes present; no live data.
- Tests that exist: none
- Scores: reuse 3, maturity 2, coupling medium, effort M

### seo-geo-endpoint-suite

**Sitemaps, robots with AI-bot policy, llms.txt, llms-full.txt, RSS and search index as build-time endpoints** (content-seo-marketing)

Seven machine-readable endpoints generated per tenant as Astro APIRoutes: sitemap.xml (static pages plus guides with per-guide lastmod), registry-sitemap.xml (five registry hubs plus every entity), robots.txt (preview tenants: Disallow /; live tenants: Allow plus explicit GPTBot, OAI-SearchBot, ClaudeBot, PerplexityBot, Google-Extended), llms.txt (link index with counts), llms-full.txt (guides with direct answers, FAQs, facts, directory), rss.xml (guides plus 15 events, RFC-822 dates, atom:self) and search-index.json. Meta robots flips to noindex,nofollow unless city.status is 'live'. _headers sets nosniff, SAMEORIGIN, cache rules and text/plain for llms files.

- Paths: `apps/site/src/pages/sitemap.xml.ts`; `apps/site/src/pages/registry-sitemap.xml.ts`; `apps/site/src/pages/robots.txt.ts`; `apps/site/src/pages/llms.txt.ts`; `apps/site/src/pages/llms-full.txt.ts`; `apps/site/src/pages/rss.xml.ts`; `apps/site/src/pages/search-index.json.ts`; `apps/site/src/pages/404.astro`; `apps/site/src/lib/city.ts (url, isPreview)`
- Interface: Astro APIRoute GET exports reading lib/city (city, guides(), events(), directory(), registry()) and lib/registries (REGISTRIES, load).
- External deps and env var names: astro ^5 (5.18.2 locked); marked ^14; gray-matter
- Parameterise: Tenant config object for site URL and bot allow-list; collection registry instead of hard-coded registries; per-item lastmod; sitemap index for large sites.
- Gotchas: Registry entry lastmod is the tenant's updated date (not per entity) with a hard-coded '2026-12-05' fallback; changefreq and priority are static; events appear in search, RSS and llms regardless of status; xmlEscape is duplicated in three files; the sitemap lists /map/, /advertise/, /submit/ unconditionally; no hreflang.
- Evidence: audit.mjs requires all 11 endpoints/assets and reports 11/11 for six tenants (score 100).
- Tests that exist: audit.mjs endpoint check only
- Scores: reuse 5, maturity 4, coupling low, effort S

### jsonld-graph-and-entity-schema-builder

**Per-page JSON-LD @graph, canonical/OG/geo meta and entity schema mapper** (content-seo-marketing)

One JSON-LD @graph per page: base nodes NewsMediaOrganization, WebSite and TouristDestination (Wikidata sameAs, GeoCoordinates) plus page schemas passed through Base props.schemas: NewsArticle + FAQPage + BreadcrumbList on guides, CollectionPage + ItemList on hubs, JobPosting / Person / Organization|LocalBusiness on registry entities (schemaFor), up to 30 Event objects on the calendar. Also canonical, og/twitter tags, geo.* and ICBM meta, speculationrules prerender and noindex for preview.

- Paths: `apps/site/src/layouts/Base.astro (baseGraph, head meta)`; `apps/site/src/lib/registries.ts (schemaFor, faqSchema)`; `apps/site/src/pages/guides/[slug].astro`; `apps/site/src/pages/events/index.astro`; `apps/site/src/components/RegistryHub.astro`; `apps/site/src/components/RegistryDetail.astro`
- Interface: Base props {title, description, canonicalPath, ogType, ogImage, schemas[], noindex}; schemaFor(key, entity); faqSchema(faqs, pageUrl).
- External deps and env var names: astro
- Parameterise: Replace NewsMedia/TouristDestination with tenant-declared entity types; make schemaFor a registry keyed by collection; validate output against schema.org in CI.
- Gotchas: Registry-to-schema-type is a fixed map. JobPosting datePosted falls back to city.updated or today and employmentType is hard-coded FULL_TIME; emitting JobPosting for entries that are not live vacancies risks a structured-data policy violation. audit.mjs only inspects the first ld+json block and three required types. Fonts load from Google Fonts at runtime.
- Evidence: audit.mjs verifies every page; 40 pages for goa score 100.
- Tests that exist: audit.mjs (JSON-LD parse + required types)
- Scores: reuse 4, maturity 4, coupling medium, effort M

### post-build-seo-audit-gate

**Dependency-free post-build HTML audit with score and non-zero exit** (testing-qa)

Crawls dist/<id>: requires 11 endpoints/assets to exist and be non-empty (sitemap.xml, registry-sitemap.xml, robots.txt, llms.txt, llms-full.txt, rss.xml, search-index.json, favicon.svg, og/default.svg, _headers, 404.html); per HTML page asserts exactly one h1, non-empty title and meta description, canonical (except 404), og:image (warning), parseable JSON-LD whose @graph has NewsMediaOrganization, WebSite and TouristDestination, every root-relative href and img src resolves in dist, and no emoji. Score = 100 - 10*issues - 2*warnings (floor 0); writes audit-report.json; exits 1 on any issue. Playbook requires 100/100.

- Paths: `tools/audit.mjs`; `cities/<id>/audit-report.json`
- Interface: node tools/audit.mjs <cityId>; audit-report.json {cityId, auditedAt, score, pagesChecked, endpointsOk, endpointsTotal, issuesCount, warningsCount, issues[], warnings[]}.
- External deps and env var names: node:fs; node:path
- Parameterise: Required endpoint list and JSON-LD types from config; a real HTML parser (cheerio/parse5); heading hierarchy, alt text, Lighthouse; SARIF/JUnit output.
- Gotchas: Regex HTML parsing (misses single-quoted attributes, srcset, CSS url(), different attribute order). Only href values starting with '/' are checked; external links and anchors are not. First ld+json block only. Score formula is arbitrary and any issue fails the build regardless.
- Evidence: All six tenants 100/100 as of 2026-12-12 (audit-report.json); runs on every build and in CI.
- Tests that exist: is itself the test layer; no tests of the auditor
- Scores: reuse 5, maturity 4, coupling low, effort S

### content-validation-gate

**Pre-build lint of a tenant data pack** (testing-qa)

Checks city.json required fields (cityId, brand.name, brand.domain, geo.shortName/lat/lng) and the bare-hostname rule; the five registry files exist, are arrays, have slug+name+summary and unique slugs; guide frontmatter has title+excerpt (gray-matter parse errors reported); events.json is an array; directory.json has sections; monetization arrays; then an emoji scan of tenant JSON/MD and all app and tool source. --all iterates tenants; exit 1 on any error; warnings never fail.

- Paths: `tools/validate.mjs`
- Interface: node tools/validate.mjs <cityId|--all>.
- External deps and env var names: gray-matter
- Parameterise: JSON Schema or zod per collection loaded from config; referential-integrity checks; machine-readable report.
- Gotchas: Hand-written checks rather than a schema; no field types for events or registries beyond a few keys; does not verify hero.featuredGuideSlug exists or that image files exist (audit catches broken images later); scans the whole tenant dir including public/.
- Evidence: Runs in every build and CI.
- Tests that exist: none for the validator
- Scores: reuse 4, maturity 3, coupling medium, effort S

### og-favicon-headers-asset-generator

**Zero-dependency SVG favicon, OG cards and Cloudflare _headers generator** (content-seo-marketing)

Generates per-tenant static assets: SVG favicon (four-quadrant mark plus city initial), default 1200x630 OG card (brand name, wrapped tagline, domain, coordinates), per-guide OG/cover SVG cards (category pill, read time, 3-line wrapped title, cycling four-colour palette) and Cloudflare Pages _headers (nosniff, SAMEORIGIN, referrer and permissions policy, immutable /_astro/*, cache rules for og, llms and search-index). Idempotent; --force overwrites. wrapText(maxChars, maxLines) adds an ellipsis.

- Paths: `tools/assets.mjs`
- Interface: node tools/assets.mjs <cityId> [--force]; writes public/favicon.svg, og/default.svg, og/guides/<slug>.svg, _headers.
- External deps and env var names: gray-matter
- Parameterise: Template files with design tokens; a PNG rasteriser (resvg/sharp) for OG; brand fonts.
- Gotchas: SVG og:image is not rendered by Facebook, LinkedIn or X (they need PNG/JPEG), so social previews of these cards will not show; fonts are Arial Black/Helvetica, not the brand fonts; palette hard-coded inline.
- Evidence: Generated assets committed for six tenants (audit requires favicon, og/default.svg and _headers).
- Tests that exist: audit.mjs checks file presence only
- Scores: reuse 4, maturity 3, coupling medium, effort S

### multi-tenant-astro-site-template

**One Astro 5 static template building N tenants from data folders (CITY env)** (layout-page-template)

astro.config.mjs reads CITY (default goa) and CITY_OS_ROOT, loads cities/<CITY>/city.json, sets site=https://<brand.domain>, publicDir=cities/<CITY>/public, outDir=dist/<CITY>, trailingSlash always, format directory. lib/city.ts loads JSON and Markdown at build time (readJson with fallback, guides() via gray-matter + marked, PUBLISH_ONLY filter, a tolerant registry() normaliser aliasing subtitle/tag, badge/statusBadge, facts array/record, answer/directAnswer, excerpt/description). Five registries share one hub and one detail component keyed by a REGISTRIES config; dynamic routes use getStaticPaths. Rule from the docs: no tenant-specific copy lives in apps/site.

- Paths: `apps/site/astro.config.mjs`; `apps/site/src/lib/city.ts`; `apps/site/src/lib/registries.ts`; `apps/site/src/pages/**`; `apps/site/src/components/Registry*.astro`; `apps/site/package.json`
- Interface: env CITY, CITY_OS_ROOT, PUBLISH_ONLY, PUBLIC_LEAD_API_URL; exports city, registry(key), guides(), events(), directory(), monetization(), network(), url(path), photoCreditFor(); REGISTRIES config.
- External deps and env var names: astro ^5.0.0; marked ^14.0.0; gray-matter ^4.0.3; Node >=20
- Parameterise: Collection definitions in config (name, path, schema type, noun); a tenant manifest instead of India defaults; move inline scripts into components; build matrix across tenants.
- Gotchas: One tenant per build, so six tenants mean six sequential builds; the template reads the sibling cities/ folder so tenant data is not a package; copy and the five-registry model are India/city flavoured; no i18n; tsconfig strict:false; Base.astro is 913 lines with inline scripts.
- Evidence: Six tenants build and audit at 100/100; design lineage from Planet Mysuru v10.3.1 (last commit message).
- Tests that exist: audit.mjs and validate.mjs only
- Scores: reuse 4, maturity 4, coupling medium, effort L

### tenant-scaffolder-cli

**New-tenant scaffolder that writes a full starter data pack and registers it** (other)

Creates cities/<id>/ from nothing: city.json (status preview), directory.json (emergency 112/108 plus transit placeholder), events.json [], starter draft guide, five draft registries, sources.json (AllEvents and Townscript URLs, one recurring fixture, rules), monetization.json (four sponsorship tiers at INR 3,500 / 9,000 / 15,000 / 45,000, newsletter config, two sponsor slots), registers the tenant in cities/_network/network.json and runs assets.mjs. Id is sanitised to [a-z0-9-]; refuses to overwrite.

- Paths: `tools/new-city.mjs`; `apps/dashboard/src/app/api/cities/route.ts`
- Interface: node tools/new-city.mjs <cityId> [brandName] [domain] [region]; POST /api/cities {cityId, brandName?, domain?, region?}.
- External deps and env var names: node:fs; node:child_process
- Parameterise: Template directory plus variables; per-vertical presets; remove hard-coded pricing and URLs.
- Gotchas: Everything is inline JS template literals (no template files). Defaults hard-code India, INR, placeholder lat 15 / lng 75 and a production Railway lead URL in the network doc. shortName derives from the raw id ('new-delhi' becomes 'New-delhi'). The syndicate tier text names Mysuru, Goa and Kochi.
- Evidence: Used to create the six tenants.
- Tests that exist: none
- Scores: reuse 3, maturity 3, coupling high, effort S

### build-validate-audit-deploy-pipeline

**Ordered per-tenant build, audit and Cloudflare Pages deploy scripts** (devops-deploy)

Per tenant: assets -> validate -> astro build with CITY and PUBLISH_ONLY env -> audit. build-all discovers tenants then builds the Next dashboard with CITY_OS_ROOT. deploy.mjs always builds --publish-only first, supports --dry-run, requires CLOUDFLARE_API_TOKEN, then runs npx wrangler pages deploy dist/<id> --project-name <cloudflareProject>. Windows-aware npm/npx and shell flags.

- Paths: `tools/build.mjs`; `tools/build-all.mjs`; `tools/deploy.mjs`; `apps/site/package.json (build script)`; `package.json (scripts)`
- Interface: npm run city:build|city:deploy -- <id> [--publish-only|--dry-run]; npm run build (all tenants plus dashboard).
- External deps and env var names: env:CITY; env:PUBLISH_ONLY; env:CITY_OS_ROOT; env:CLOUDFLARE_API_TOKEN; env:CLOUDFLARE_ACCOUNT_ID; wrangler via npx
- Parameterise: Step list from config; parallel matrix; pinned wrangler; status guard; upload artifacts instead of building on the host.
- Gotchas: Railway's build runs every tenant build serially before the dashboard (linear growth; about 160 pages total today). wrangler is not a dependency (npx fetches the latest at deploy time, unpinned). deploy.mjs ignores city status while CI checks status=live. CLOUDFLARE_ACCOUNT_ID is not checked locally. tools import gray-matter via npm-workspace hoisting although the root package.json declares no dependencies.
- Evidence: Used for six tenants and on Railway.
- Tests that exist: none
- Scores: reuse 4, maturity 3, coupling low, effort S

### github-actions-tenant-matrix-workflow

**Scheduled GitHub Actions matrix: discover tenants, refresh data, build, optional GSC sync and deploy** (devops-deploy)

Two jobs. discover lists tenant folders containing city.json (optionally filtered by workflow_dispatch input city) and emits a JSON array; build-and-deploy runs a fail-fast:false matrix with Node 22 and npm cache, npm ci, refreshes events, event media, newsletter and assets, runs city:build --publish-only, optional GSC sync, reads status and cloudflareProject from city.json and deploys with wrangler only when status=live and the token is present. Cron 30 2 * * * (08:00 IST).

- Paths: `.github/workflows/city-os-deploy.yml`
- Interface: workflow_dispatch input city; secrets CLOUDFLARE_API_TOKEN, CLOUDFLARE_ACCOUNT_ID, GSC_SERVICE_ACCOUNT_JSON.
- External deps and env var names: actions/checkout@v4; actions/setup-node@v4; Cloudflare Pages; secrets: CLOUDFLARE_API_TOKEN, CLOUDFLARE_ACCOUNT_ID, GSC_SERVICE_ACCOUNT_JSON
- Parameterise: Pass inputs through env; job-level env for conditions; add a pull_request job running validate+audit; commit-back or artifact step; GitHub environments.
- Gotchas: Step-level env is used in the same step's if: (env.GSC_SERVICE_ACCOUNT_JSON != '' and env.CLOUDFLARE_API_TOKEN != ''); by GitHub's context rules a step's own env is not visible to its if, so these steps likely never run (unverified: no run history in a shallow clone). The workflow_dispatch input is interpolated straight into a node -e script (script-injection pattern). No permissions: block, no concurrency group, no pull_request or push trigger so code changes are never gated by CI. Refreshed events and media are not committed back. wrangler unpinned.
- Evidence: Present in repo; all tenants are status preview so the deploy branch has never had a reason to run.
- Tests that exist: none
- Scores: reuse 4, maturity 2, coupling low, effort S

### railway-dashboard-runtime

**Railway config, signal-forwarding Next start wrapper and health endpoint** (devops-deploy)

railway.json: builder RAILPACK, buildCommand npm run build, startCommand npm run start, healthcheckPath /api/health (120 s), restartPolicyType ON_FAILURE max 5; .nvmrc 22. start-server.mjs spawns next start -H 0.0.0.0 -p $PORT (default 3100) with CITY_OS_ROOT and forwards SIGINT/SIGTERM. next.config sets poweredByHeader false and outputFileTracingRoot to the monorepo root. /api/health (force-dynamic, public) returns {ok, status, cities, timestamp}.

- Paths: `railway.json`; `.nvmrc`; `tools/start-server.mjs`; `apps/dashboard/next.config.mjs`; `apps/dashboard/src/app/api/health/route.ts`; `docs/DEPLOYMENT.md`
- Interface: railway.json; npm run start; GET /api/health.
- External deps and env var names: Railway; env:PORT; env:DASHBOARD_PASSWORD; env:SESSION_SECRET; env:CITY_OS_ROOT (set by start-server)
- Parameterise: Separate DATA_DIR (volume) from code; boot preflight; cheap health that does not scan data; add a Dockerfile.
- Gotchas: The dashboard writes data into the container filesystem so edits vanish on redeploy unless a Railway Volume is attached or changes are committed back (documented, not automated). Health does a full listCities scan. No Dockerfile or version pin beyond .nvmrc. Missing secrets do not block boot.
- Evidence: Production Railway URLs recorded in cities/_network/network.json (dashboardUrl, siteUrl); step-by-step in DEPLOYMENT.md section 4.
- Tests that exist: none
- Scores: reuse 4, maturity 3, coupling low, effort S

### multi-host-static-server

**Host-header virtual-hosting static server for built tenants** (devops-deploy)

Zero-dependency Node http server for dist/<tenant>: resolves the tenant by (1) /c/<id>/ path prefix, (2) Host header via a domain map (domain, www.domain, <id>.localhost), (3) ?city= query plus cookie, (4) planet_city cookie, else default CITY; /switch/<id> sets the cookie and redirects; /_network/health lists configured and built tenants; traversal-safe file resolution with directory index and .html fallback, per-tenant 404.html, no-cache for HTML and 1 h otherwise, nosniff and X-Planet-City headers. Builds the default tenant at boot if dist is missing.

- Paths: `tools/serve-site.mjs`
- Interface: env PORT (default 4321), CITY; routes /_network/health, /switch/<id>, /c/<id>/*.
- External deps and env var names: node:http; no deps
- Parameterise: Config-driven host map; compression and cache headers by extension; ETag.
- Gotchas: The tenant route map is rebuilt from disk on every request; no gzip/brotli, ETag, range or HEAD handling; the cookie switcher does not exist on Cloudflare Pages (Base.astro only intercepts switch links on localhost and *.up.railway.app); blocking execFileSync build at startup delays listen.
- Evidence: network.json records a Railway siteUrl service; docs/DEPLOYMENT.md section 5 describes virtual hosting.
- Tests that exist: none
- Scores: reuse 3, maturity 3, coupling low, effort S

### admin-static-preview-proxy

**Auth-gated preview of the built static site inside the dashboard** (admin-console)

Serves dist/<id> under /api/preview/<id>/ behind the admin session: traversal-safe resolution (file, dir index, .html), MIME table, 404.html fallback, no-store; for HTML it rewrites root-relative href/src values and the search-index fetch URL so the compiled site works under a sub-path.

- Paths: `apps/dashboard/src/app/api/preview/[id]/[[...slug]]/route.ts`
- Interface: GET /api/preview/{id}/{...path}.
- External deps and env var names: next
- Parameterise: Build previews with a base path instead of rewriting HTML; stream files.
- Gotchas: Regex rewriting misses srcset, CSS url(/...), other inline-script paths, and og/canonical URLs; files are read fully into memory; no range requests; previews still carry absolute canonical URLs to the live domain.
- Evidence: Documented as the way to review builds on Railway (README, LAUNCH-PLAYBOOK phase 5).
- Tests that exist: none
- Scores: reuse 3, maturity 2, coupling low, effort S

### gsc-service-account-sync

**Google Search Console sync via hand-rolled service-account JWT** (analytics-reporting)

No googleapis dependency: builds an RS256 JWT (scope webmasters.readonly, 1 h) with node:crypto, exchanges it at oauth2.googleapis.com/token, POSTs searchAnalytics/query for a 28-day summary and the top 10 queries, and writes clicks28d, impressions28d, ctr28d, avgPosition28d and topQueries. GSC_SERVICE_ACCOUNT_JSON accepts raw JSON or a file path; with it unset the tool prints setup steps and exits 0.

- Paths: `tools/gsc.mjs`; `apps/dashboard/src/lib/cities.ts (gsc summary)`; `cities/<id>/gsc-metrics.json`
- Interface: node tools/gsc.mjs <cityId>; env GSC_SERVICE_ACCOUNT_JSON.
- External deps and env var names: node:crypto; env:GSC_SERVICE_ACCOUNT_JSON; Google OAuth2 and Search Console API
- Parameterise: Extract a generic google-service-account token minter; more dimensions (page, country, device); date range args; keep history not just the last snapshot.
- Gotchas: No retry or token cache. The service account's client_email must be added as a user on the sc-domain: property. The dashboard reads indexedPages but this script never writes it. No gsc-metrics.json is committed, so the feature was not exercised on these tenants (all preview). The .env parser is duplicated.
- Evidence: Documented in DEPLOYMENT.md section 3; no run output committed.
- Tests that exist: none
- Scores: reuse 4, maturity 2, coupling low, effort S

### client-side-instant-search

**Static JSON index plus Ctrl+K modal search and in-page filters** (search-filtering)

Build-time flat index of guides, registry entities, events and directory items ({title, type, badge, url, summary, text}); Ctrl/Cmd+K or '/' opens a modal, lazily fetches /search-index.json once, AND-matches whitespace terms by substring, renders up to 14 results with arrow/enter/escape navigation, building DOM with textContent. Hub pages filter cards via data-search attributes and data-group chips.

- Paths: `apps/site/src/pages/search-index.json.ts`; `apps/site/src/layouts/Base.astro (modal markup and script)`; `apps/site/src/components/RegistryHub.astro (filter chips)`; `apps/site/src/pages/map/index.astro (filter)`
- Interface: GET /search-index.json -> [{title,type,badge,url,summary,text}]; keys Ctrl+K and '/'.
- External deps and env var names: none
- Parameterise: Extract into a component plus script; MiniSearch or Pagefind for ranking; configurable sources.
- Gotchas: Substring match only (no ranking, fuzziness or stemming). The whole index ships to every visitor and grows with content. The logic is inline in the 913-line layout, so it must be extracted before reuse. The preview proxy needs a special rewrite for the fetch URL.
- Evidence: search-index.json is an audit-required endpoint (11/11 on all tenants).
- Tests that exist: audit.mjs endpoint presence only
- Scores: reuse 4, maturity 3, coupling medium, effort S

### shortlist-and-share-widgets

**localStorage shortlist, copy-for-WhatsApp, city pulse clock/weather bar** (ui-component)

Client-only utilities: a localStorage shortlist (key planet_shortlist_<cityId>) with toggle/has/render, modal list and a copy-as-text brief for WhatsApp; a city-pulse bar (IST clock plus Open-Meteo current temperature, no key); reading-progress bar; copy-share-link buttons; itinerary copy and a bucket-list checklist in localStorage.

- Paths: `apps/site/src/layouts/Base.astro (PlanetShortlist, city pulse, network switcher, copy-link)`; `apps/site/src/pages/index.astro (itinerary copy, bucket list)`
- Interface: window.PlanetShortlist {toggle, has, render}; attributes data-shortlist-btn, data-sl-url|title|type, data-copy-url.
- External deps and env var names: Open-Meteo API (no key); localStorage
- Parameterise: Namespace the storage key, timezone and copy; escape output; ship as a framework-agnostic module.
- Gotchas: The shortlist modal builds HTML by string concatenation from stored title and url (self-XSS if a title carries markup; titles come from data attributes). The Open-Meteo fetch has no timeout or cache. IST and en-IN hard-coded.
- Evidence: Present on all six tenants.
- Tests that exist: none
- Scores: reuse 2, maturity 3, coupling medium, effort S

### city-map-leaflet-page

**Leaflet map page with grouped pins, filters and fly-to cards** (ui-component)

Leaflet 1.9.4 (unpkg CDN) with CARTO Voyager tiles: pins for hubs, the first 35 events, 8 startups/industries and 8 legends/creators, group filter chips, text search and click-card-to-fly with popup.

- Paths: `apps/site/src/pages/map/index.astro`
- Interface: Build-time pins array injected with define:vars.
- External deps and env var names: leaflet 1.9.4 (CDN); CARTO tiles
- Parameterise: Require real coordinates or hide the pin; self-host Leaflet with SRI; escape popups; add a geocoding step to the data pipeline.
- Gotchas: Hubs, registry entities and events without venue coordinates get hash-derived pseudo-random offsets around the city centre (deterministicOffset, FNV-1a), so most pins are not real locations (data-honesty risk). Popups concatenate unescaped titles into HTML. Leaflet is loaded from unpkg without SRI.
- Evidence: Route is in the sitemap and audited.
- Tests that exist: none
- Scores: reuse 3, maturity 2, coupling medium, effort S

### sponsorship-inventory-and-roi-estimator

**Data-driven sponsor slots and tiers with a discount/ROI estimator that prefills the lead form** (domain-vertical)

monetization.json = {currency, newsletter{name,cadence,subscriberPitch,senderName}, sponsorshipTiers[{id,name,priceMonthly,billingCycle,badge,summary,deliverables[]}], activeSponsors[{id,slot,title,sponsorName,badge,summary,ctaLabel,ctaUrl,active}]}; slots home-strip, events-top and guide-inline are consumed by pages and the newsletter. The advertise page has a client estimator (city-count discount 15/25/35% at 3/10/20 cities, duration discount 5/10/20% at 3/6/12 months, flat syndicate tier) that fills the sponsor form (estimatedValueInr, notes).

- Paths: `cities/<id>/monetization.json`; `apps/site/src/pages/advertise/index.astro`; `apps/dashboard/src/components/cms/MonetizationTab.tsx`; `apps/dashboard/src/app/api/cities/[id]/monetization/route.ts`; `apps/site/src/lib/city.ts (monetization)`
- Interface: slot ids; tier schema; estimator inputs (tier, cities 1-25, months).
- External deps and env var names: none
- Parameterise: Currency and price book in config; real analytics for reach; link to Stripe/Razorpay invoices.
- Gotchas: No payment processing, invoicing or contract flow exists (despite the pricing). The estimated reach figures are fabricated multipliers (cities x 28,000 readers, cities x 4,800 subscribers) while every tenant is in preview with zero subscribers. Fleet analytics assume INR 15,000 per unvalued sponsor lead. Prices are India-specific.
- Evidence: Seed data in six tenants; no payments evidence.
- Tests that exist: none
- Scores: reuse 3, maturity 2, coupling high, effort M

### network-registry-and-expansion-blueprint

**Sibling-portal registry, 26-city expansion blueprint and waitlist voting** (domain-vertical)

network.json lists sibling portals {id, brandName, domain, externalUrl, status, managedByCityOS, region, state, tier, notes} plus leadApiUrl, dashboardUrl, siteUrl; expansion-blueprint.json (version 4.0) holds 26 candidate cities toward a 150-city target {name, state, region, tier, wikidataId, coordinates, tagline, priorityScore, flagshipHubs}. The Expansion page seeds one city or the top-N unseeded by priorityScore and launches end to end; sites render a footer/network switcher and a waitlist vote form that posts kind=waitlist leads.

- Paths: `cities/_network/network.json`; `cities/_network/expansion-blueprint.json`; `apps/dashboard/src/components/ExpansionClient.tsx`; `apps/dashboard/src/app/expansion/page.tsx`; `apps/dashboard/src/app/api/network/fleet/route.ts`; `apps/site/src/layouts/Base.astro (network switcher, waitlist)`
- Interface: network.json schema; fleet seed/launch commands.
- External deps and env var names: none
- Parameterise: Generic 'sibling sites' registry; remove roadmap marketing from templates.
- Gotchas: network.json embeds production Railway URLs read by every build and used as fallbacks. External flagship 'mysuru' is listed as live-external and is not managed here. Only 7 of 150 cities exist. Blueprint facts were authored by hand or LLM and are unverified.
- Evidence: Seeded the six tenants.
- Tests that exist: none
- Scores: reuse 2, maturity 2, coupling high, effort S

### launch-playbook-and-quality-gate-sops

**Operator SOPs: six-phase launch playbook, data schema reference, deployment guide, CLI reference** (dev-process-agents)

The repo's only process docs: a six-phase launch SOP (scaffold, enrich metadata, draft, human review and logo, build preview and pass the 100/100 audit, promote to live with a dry-run first), a full data schema with an editorial lifecycle table, a deployment guide (Cloudflare Pages, Actions secrets, GSC, Railway, security checklist) and a CLI command table. Written for a human operator; no agent-instruction files exist.

- Paths: `README.md`; `docs/LAUNCH-PLAYBOOK.md`; `docs/CITY-DATA-SCHEMA.md`; `docs/DEPLOYMENT.md`
- Interface: Markdown SOPs with command blocks.
- External deps and env var names: none
- Parameterise: Convert to Foundry SOP templates (new-tenant, content-launch, deploy) with checklists; add a CLAUDE.md-style rules file.
- Gotchas: Docs mention city-os/ and a root .env while the repo root is planet-group. README claims 'tested on v22.18.0' and a 100/100 gate without CI evidence. No CLAUDE.md, AGENTS.md or task logs, so decisions and incidents are unrecorded. DEPLOYMENT.md documents LEAD_WEBHOOK_URL but .env.example omits it.
- Evidence: Docs match the code on every command checked.
- Tests that exist: none
- Scores: reuse 3, maturity 3, coupling medium, effort S

### node-cli-tool-conventions

**Shared conventions of the 17 Node tools in tools/** (dev-process-agents)

ESM .mjs run by node; root = path.resolve(import.meta.dirname, '..'); first positional arg is the tenant id (default 'goa' or env CITY); flags hand-parsed (--force, --dry-run, --publish-only, --events-only, --kind=...); log lines prefixed [tool]; exit 1 with a message on a missing tenant; tools chain through execFileSync(process.execPath, ...); optional .env loaded by a six-line loader; tools never import app code and communicate only through the filesystem; npm scripts namespaced city:* and fleet:*.

- Paths: `tools/*.mjs`; `package.json (scripts)`; `.env.example`
- Interface: npm run city:<verb> -- <id> [flags]; npm run fleet:<verb>.
- External deps and env var names: Node >=20 (22 recommended)
- Parameterise: Shared lib plus commander/cac; typed config; a tenant resolver; --help.
- Gotchas: The .env loader is copy-pasted into draft, gsc and media and ignores export syntax and quoted values with spaces. Arg parsing differs per tool (a getFlag helper exists only in draft.mjs). No shared helper lib so slugify, cleanText, readJsonSafe and the emoji regex are duplicated across several tools. No --help.
- Evidence: Consistent across all tools.
- Tests that exist: none
- Scores: reuse 3, maturity 3, coupling low, effort S

### wikimedia-grounding-clients

**Key-less Wikipedia, Wikidata and Commons API clients** (third-party-integrations)

Wikipedia opensearch plus REST page summary (extract, wikibase_item, URL); Wikipedia list=search; Wikidata wbgetclaims P18 then Commons imageinfo (url, mime, size, extmetadata Artist and LicenseShortName, descriptionurl, thumburl at 900-1200 px); Commons generator=search namespace 6. All send a descriptive User-Agent with the repo URL, use AbortController timeouts (5-12 s) and degrade to null on error.

- Paths: `tools/draft.mjs (fetchWikiResearch)`; `tools/discover.mjs`; `tools/media.mjs (lookupWikidataPhoto, searchCommonsPhoto)`; `apps/dashboard/src/app/api/cities/[id]/media/route.ts (search)`
- Interface: fetchWikiResearch(query) -> {title, extract, wikidata, url} | null; lookupWikidataPhoto(id); searchCommonsPhoto(q, minWidth).
- External deps and env var names: Wikipedia REST and Action APIs; Wikidata API; Wikimedia Commons API; no keys
- Parameterise: One typed client with caching and backoff; configurable language/project; an attribution helper.
- Gotchas: Four copy-pasted implementations instead of one client. No caching, retry or Retry-After handling. Wikipedia text is CC BY-SA and is fed to the LLM as grounding with only a 'Wikipedia Reference' link as credit. Entity matching takes the first opensearch hit, which can be the wrong article.
- Evidence: Manifests record real Commons hits for six tenants.
- Tests that exist: none
- Scores: reuse 4, maturity 3, coupling low, effort S

## Not reusable

- `cities/*` tenant data (guides, registries, events, directory copy, brand text) and the 441 public image assets (about 72 MB in git): content for six Indian cities, not framework code.
- `cities/_network/network.json` and `expansion-blueprint.json` values: Planet-brand roadmap, hand- or LLM-authored city facts, hard-coded Railway URLs and the 150-city ambition.
- The India-flavoured defaults: INR price book (3,500 / 9,000 / 15,000 / 45,000), Asia/Kolkata and +05:30, en-IN, 15,000 INR per lead, tier text naming Mysuru, Goa and Kochi.
- Fabricated or unverified figures: advertise-page reach multipliers (cities x 28,000 / x 4,800) and the map page's hash-derived pseudo-coordinates; do not port, replace with real data.
- `GUIDE_HINTS` in media.mjs (17 hard-coded guide slugs) and the Planet Mysuru brand lineage (design belongs to the design lens).
- The shared-password auth as a security solution (keep only as a prototype seam) and the synchronous execFileSync runner as a production job system.
- Docs that reference `city-os/` paths and a root `.env` from an earlier layout.

## Risks and secrets hygiene

No live credential values were found in tracked files. Findings (paths and kinds only):

- `apps/dashboard/src/lib/auth.ts`: hard-coded fallback admin password and fallback session-signing secret (dev defaults used when env vars are unset; fail-open)
- `README.md`: documents the fallback admin password in plain text (around line 89)
- `.env.example`: weak placeholder session-secret string (template value, not a live secret)
- `cities/_network/network.json`: hard-coded production Railway hostnames (dashboardUrl, siteUrl, leadApiUrl; infrastructure disclosure, not a credential)
- `tools/new-city.mjs`: hard-coded production Railway hostname used as default lead API URL (around line 297)
- `apps/site/src/lib/city.ts`: hard-coded production Railway hostnames as fallbacks (around lines 166 and 173)
- `cities/_network/leads.json`: PII store (lead emails/phones) committed to git by design; currently an empty array
- `cities/_network/subscribers.json`: PII store (subscriber emails) committed to git by design; currently an empty array

Security and reliability risks, most severe first:

1. Fail-open auth: unset DASHBOARD_PASSWORD/SESSION_SECRET leaves the admin console on documented defaults; anyone can forge a session cookie. Add a boot check that refuses to start in production.
2. SSRF in media importUrl (any http/https URL, no size cap) and unsanitised SVG uploads (script execution if opened on the tenant origin).
3. Public lead endpoint: CORS *, no rate limit or captcha, PII appended to git-tracked JSON with non-atomic writes on an ephemeral disk; no consent text or unsubscribe.
4. execFileSync blocks the Next server, has no timeout or lock, passes full process.env (all API keys) to children, and accepts user text as argv values (argument injection).
5. CI script injection pattern (`github.event.inputs.city` interpolated into `node -e`), no permissions block, unpinned wrangler, and probable never-true step conditions.
6. Data loss: Railway ephemeral disk, whole-file read-modify-write with no locking, scraper wipe-on-failure.
7. Scalability: dashboard and /api/health scan every tenant's files per request; fleet builds are serial.
8. Legal/ethical: scraping AllEvents/Townscript HTML without a robots check, CC BY-SA Wikipedia text fed to an LLM with minimal credit, stock-photo licence terms, structured-data policy for JobPosting on non-vacancy entries.
9. Data honesty: fabricated reach numbers and map coordinates presented as facts.

## Coverage

Read in full: README.md, docs/ (DEPLOYMENT, CITY-DATA-SCHEMA, LAUNCH-PLAYBOOK), .github/workflows/city-os-deploy.yml, root package.json, railway.json, .env.example, .nvmrc, .gitignore, all 17 tools/*.mjs, dashboard lib/auth.ts, lib/cities.ts (all 1,139 lines), middleware.ts, all 20 api route files, login page, layout and TopBar, and in the site lib/city.ts, lib/registries.ts, the robots/llms/sitemap/search-index/rss endpoints, LeadCaptureBox, Base.astro (head, footer, network modal, pulse/shortlist/search scripts), guides/[slug] head, the map page and the advertise ROI script. Skimmed or grepped only: dashboard UI components (CityDetailClient, CrmClient, ExpansionClient, DashboardHomeClient, MonetizationTab, ItemModal, MediaLibraryTab, EventsScraperTab, DirectoryTab), RegistryHub/RegistryDetail, index/events/directory/submit/404 pages, llms-full and registry-sitemap endpoints. Skipped on purpose: cities/*/public binary assets (about 441 images, about 72 MB; no value for platform lens), package-lock.json (read only for locked versions), apps/site brisk.css and apps/dashboard globals.css (design lens), and the bodies of city data (guides, registries, events, directory) beyond structure and samples. Not present in the repo, so not surveyed: tests, CI for pull requests, Dockerfile, DB migrations, queue/worker, payments, email provider, error tracking, CLAUDE.md/AGENTS.md or any agent-instruction, task-log or PRD files. Git history is a shallow single commit (1582f63, 'feat(city-os): match Planet Mysuru v10.3.1 Brisk magazine UI/UX across all 6 portals'), so no churn, authorship or incident history could be mined. The git ls-files directory listing was run: 634 tracked files, 527 of them under cities/ (six tenants plus _network), the rest in apps/dashboard/src, apps/site/src, tools, docs, .github and root config; every directory is covered above or named as skipped.
