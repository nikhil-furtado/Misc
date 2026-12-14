# web-design: platform survey

Lens: PLATFORM (everything that is not visual design). Repo: `web-design` at `/home/user/web-design` (read-only). Remote `https://github.com/nikhil-furtado/web-design`, branch main, shallow clone. Surveyed 2026-12-14.

Convention in this report: "documented only" means the system is described in `gemini.md`, `progress.md`, `findings.md` or `KNOWLEDGE_BASE.md` but no code for it exists in this repo. Nothing documented-only has been verified.

## Overview

web-design is an agency/personal workspace of mostly static client websites and WordPress/Shopify themes (839 tracked files, about 233 HTML files, about 208MB mostly images), plus one small genuine platform app at the repo root: an Express "Linear Ops" monitoring and ops server (`server.js` + `dashboard.html`) that watches site uptime, SSL expiry, domain expiry and (mock) analytics for a portfolio of WordPress sites, alerts through Telegram, and can push a GA4 MU-plugin to WordPress hosts over SSH.

The strongest reusable assets, in order:

1. The SEO / GEO / AEO static-site toolchain in `tools/` (data-driven article generator with a JSON-LD `@graph`, static + Playwright audit gate, clean-URL migrator and verifier, single-GA4-tag enforcer and live propagation verifier, mobile overflow audit).
2. The agent operating protocol (B.L.A.S.T. 5 phases, 3-layer build, protocol files, mandates) and the SOPs in `architecture/`.
3. Deploy config patterns: `vercel.json` (cleanUrls, security headers), `.htaccess`, `Dockerfile` + `railway.json` for Node + Python on Railway.
4. The monitoring pipeline (uptime + SSL, registrar sync, Telegram alerts) as a small ops module, once its security holes are fixed.
5. A large body of documented-only design for an event scraping/normalising/deduplicating engine, a FastAPI + SQLite CMS and a WordPress programmatic-SSR registry. These are specs, not code, in this repo.

Structure of the repo (from `git ls-files`):

- Root: `server.js`, `dashboard.html`, `inventory.json`, `Dockerfile`, `railway.json`, `docker-compose.yml`, `entrypoint.sh`, `.htaccess`, `vercel.json`, `package.json`, `requirements.txt`, root static pages (`index.html`, `app.js`, `styles.css` which are byte-identical to `websites/aiui-forex-landing/*`, plus `mysore-yoga.html`, `prettyu.html`, `contact.html`, policy pages, `thank-you.html`), and the protocol docs (`gemini.md` 4103 lines, `KNOWLEDGE_BASE.md` 851 lines, `task_plan.md`, `findings.md`, `progress.md` about 1646 lines).
- `tools/`: 47 Python scripts, 6436 lines total, a mix of reusable pipelines and one-off patchers.
- `architecture/`: 18 SOP markdown files plus `schema/inventory_schema.json` and `wp_audit_remediation_schema.json`.
- `websites/`: `mysore-yoga` (111 entries including 101 HTML pages, about 100 of them articles, admin demo, search index, llms files), `aiui-forex-landing`, `brev-theme` (WooCommerce child theme of Astra), `restaurant-theme` (WP), `prettyumakeovers` (WP theme + assets), `HOR` (Shopify OS 2.0 saree theme), `demo-site` (stock Astro starter), and four `.zip` theme archives.
- `projects/mysore-yoga`: a manual mirror of `websites/mysore-yoga` (identical apart from 2 extra screenshot PNGs).
- `design-systems/`: `README.md` and `registry.json` only; the cloned OSS UI repos are gitignored.

Honest caveats: documentation overstates what the code does in three places (search is called "fuzzy" but is substring `includes()`; analytics are described as live GA4/GSC but `fetch_analytics_metrics.py` generates seeded-random mock data; monitoring SOP says 5-minute checks but the server runs them every 24h). The repo has no CLAUDE.md, no README at the root, and no automated test runner; verification is done by ad-hoc Python scripts.

## Stack

- Runtime: Node >=18 (Dockerfile uses `node:20-alpine`), Express `^4.19.2` (package name `aiui-forex-wealth-landing`, a leftover from the first landing page). Python 3 in a venv inside the image.
- Python libs: `requests==2.31.0`, `urllib3==2.0.7` pinned in `requirements.txt`. Tools additionally import Playwright (sync API), BeautifulSoup and Pillow, which are not pinned in `requirements.txt`.
- Front end (all pages): vanilla HTML/CSS/JS, GSAP 3.12.5 and Lenis 1.0.42 from CDN in the WP themes, FontAwesome CDN, Inter / Outfit / JetBrains Mono fonts in the dashboard.
- WordPress themes: PHP, WooCommerce child of Astra (`brev-theme`), Tailwind `^3.4.1` built with `tailwindcss -i ./src/input.css -o ./style.css --minify`, wp-cli (phar), docker-compose local stack (`mysql:8.0`, `wordpress:latest`, unpinned).
- Shopify: Liquid OS 2.0 theme in `websites/HOR`.
- Astro `^6.4.6`, gsap `^3.15.0`, three `^0.184.0`, `@studio-freight/lenis ^1.0.42`, node >=22.12.0 in `websites/demo-site`: a stock Astro starter, unused.
- Hosting: Railway (Dockerfile builder, `/health` healthcheck, ON_FAILURE restart max 5), Vercel (static sites, `cleanUrls`), Hostinger LiteSpeed VPS (WordPress, via SSH/SCP/WP-CLI), local docker-compose.
- External APIs: Telegram Bot API, GoDaddy API (`api.godaddy.com/v1/domains`), Namecheap XML API (`namecheap.domains.getList`), GA4 (public gtag measurement ID; GA4 Data API v1beta and Search Console API v3 are planned only), IndexNow (documented), Razorpay payment links (`rzp.io`, redirect only).
- Documented only: FastAPI + SQLite (`backend/app.py`, `data/yoganagari.db`), Windows Task Scheduler / WP-Cron for event scraping, Codex CLI for image generation.
- Not present: no auth library, no ORM, no queue, no AI SDK in code, no test framework, no CI config, no lockfile for the root app.

## Architecture

There is no single application. There are four independent surfaces.

1. Ops/monitoring app (root). One Node process: `server.js` serves the repo root as static files (`express.static(__dirname, {maxAge:'1h'})`), a JSON REST API over `inventory.json`, `/health`, `/dashboard` (serves `dashboard.html`), and a `*` fallback to `index.html`. Work is delegated to Python scripts launched through `child_process.exec`. State is a single JSON file. `DATA_DIR = fs.existsSync('/app/data') ? '/app/data' : __dirname` lets a Railway volume at `/app/data` hold the file.
2. Monitoring pipeline (Python, `tools/`). `check_uptime.py` (HTTP status + SSL expiry + GA4 ID auto-detect, 10-thread pool, 8s timeout, status 200-399 is up), `check_domains.py` (GoDaddy + Namecheap sync, alert under 14 days), `fetch_analytics_metrics.py` (mock), `telegram_alerts.py`, `deploy_analytics.py`. They read and write `inventory.json` directly.
3. Static content sites (Vercel). Hand-written HTML pages generated and verified by Python tools in `tools/`. Site-level data files: `search-index.json` (pre-compiled for the client palette), `sitemap.xml`, `llms.txt`, `llms-full.txt`, `robots.txt`. Client logic in one 61KB `app.js` with named init functions (`bootYogaApp`, `initMobileNav`, `initShalaFilter`, `initSadhanaFinderQuiz`, `initBudgetCalculator`, `YoganagariSearch`, `YoganagariAudio`, `initMoonDayEngine`, `exportMoonDaysICS`, `initMobileQuickDock`, `YoganagariTanpura`, `initChantingStudio`). A static admin demo at `websites/mysore-yoga/admin/`.
4. WordPress/Shopify themes. Code-first themes with auto-seeding, CPTs, AJAX, hand-rolled sitemap/llms/JSON-LD in PHP. Built and zipped by Python helpers, deployed manually by SSH/WP-CLI or the WordPress admin.

Process layer (not code): `gemini.md` is the "Project Constitution" read by the AI agent; B.L.A.S.T. phases (Blueprint, Link, Architect, Stylize, Trigger) and a 3-layer build (1 Architecture = SOPs in `architecture/`, 2 Navigation, 3 Tools = `tools/`). The rule: update the SOP before changing code.

Documented-only architecture worth knowing about (spec in `gemini.md` lines 3744-4103):

- Event scraping engine: per-city profiles `config/cities/{city}.json`; tiered adapters (feeds/JSON-LD, ticketing directories, search dorks, social, headless CDP fallback); pipeline of immutable raw harvest, extraction claims, normaliser (Asia/Kolkata, venue alias dictionary), Jaccard-similarity deduplicator (title similarity above 0.75 plus same date and venue), confidence gate (0.85 or above auto-publish, 0.50 to 0.85 review queue, below 0.50 archive), and an `ai_distributor` that emits `llms.txt`, `llms-full.txt`, `events.json`, schema `@graph`, RSS, ICS, `sitemap-events.xml`, `robots.txt`. Documented result: 121 events across 3 cities, run daily 05:00 IST via Windows Task Scheduler with WP-Cron every 12h.
- WordPress programmatic SSR registry pattern: `inc-registry-*.php`, `/<hub>/<slug>/` rewrite rules, `redirect_canonical` guard.

## Data model

No database in code. Persistence is flat files.

`inventory.json` (schema: `architecture/schema/inventory_schema.json`, draft-07 "MonitorInventorySchema"):

- `api_credentials`: `godaddy_key`, `godaddy_secret`, `namecheap_user`, `namecheap_key`, `google_analytics_credentials_json`, `google_search_console_credentials_json`, `telegram_bot_token`, `telegram_chat_id`, `global_ga4_id`. Values are empty strings in the committed file. The credentials live next to the data, in the same file that the server serves and returns over the API.
- `sites[]`: id, domain, url, hosting block (type, SSH host/port/user and a password; see Risks), GA4 id, uptime status, response time, SSL expiry, mock analytics values, last-checked timestamps. Three real WordPress sites on Hostinger are present.
- `domains[]`: three entries. Known mismatch: committed data uses the key `expires` while the tools and the schema use `expiration_date`.

Other data shapes in the repo:

- `websites/mysore-yoga/search-index.json`: array of page records compiled by `build_gap_articles.py`, consumed by `YoganagariSearch`.
- `STATIC_SHALAS` seed array in `websites/mysore-yoga/admin/admin.js` plus localStorage collections under the `yoganagari_` prefix (`yoganagari_leads` and others).
- WordPress options: `brev_waitlist_leads` (single autoloaded array in `wp_options`, unbounded; violates the repo's own autoload rule), `investtoday_ga4_id` (set by the MU-plugin deploy).
- WordPress CPTs: `menu_item` + sections taxonomy (`restaurant-theme`), `portfolio_item` and `client_testimonial` (`prettyumakeovers/wordpress-theme`).
- `architecture/wp_audit_remediation_schema.json`: report schema for WordPress audit and cleanup.
- `design-systems/registry.json`: registry of about 20 OSS UI repos (`last_updated` 2026-06-15).
- Documented-only: SQLite `data/yoganagari.db` behind a FastAPI CMS; HypeMyFriend app schemas (duel engine, WhatsApp scout passport, syndicate pledge ledger, creator dossier) in `gemini.md` lines 300-526; event registry JSON v2.0.0 `{"events":[...]}`.

## Auth and access model

There is effectively none.

- `server.js` has no authentication or authorisation on any route. `GET /api/inventory` returns the entire inventory including `api_credentials` and the hosting SSH block. `POST /api/credentials` merges `req.body` into `api_credentials`. `DELETE /api/sites/:id` and `/api/domains/:domainName` are open.
- `express.static(path.join(__dirname))` serves the entire repo root, so `/inventory.json`, `/server.js` and `/tools/*.py` are downloadable.
- `dashboard.html` has no login screen.
- `websites/mysore-yoga/admin/` is a static localStorage "CMS" with no login. The only access control is that the URL is a rewrite in `vercel.json`.
- WordPress side: standard WP capabilities; AJAX waitlist and mini-cart use WP nonces (`brev-theme/functions.php`).
- Hosting access to Hostinger is by SSH password (optionally via `sshpass -p`) with `StrictHostKeyChecking=no`.
- Third-party API auth: GoDaddy `Authorization: sso-key key:secret` header, Namecheap user plus key query parameters with a hard-coded client IP, Telegram bot token in the URL path.

No multi-tenancy, no roles, no sessions. For Foundry, treat this repo as a negative example for auth and a positive example only for the SOP-level hardening rules in `wordpress_audit_and_cleanup_sop.md`.

## Integrations

| Integration | Where | Notes |
| --- | --- | --- |
| Telegram Bot API | `tools/telegram_alerts.py`, `check_uptime.py`, `check_domains.py`, `server.js` `/api/test-telegram` | Markdown parse_mode; alert only on status change; alert text contains emojis despite the zero-emoji mandate |
| GoDaddy REST | `tools/check_domains.py` | `sso-key key:secret` header, `GET /v1/domains` |
| Namecheap XML | `tools/check_domains.py` | `namecheap.domains.getList`; `auto_renew` wrongly derived from `IsExpired`; client IP hard-coded |
| GA4 gtag | all static pages, `update_ga4_tag.py`, `verify_live_ga4.py`, `tools/check_uptime.py` (ID auto-detect by regex) | Exactly one `gtag/js?id=` and one `gtag('config'` per page |
| GA4 Data API v1beta, GSC API v3 | `architecture/analytics_seo_sop.md`, `tools/fetch_analytics_metrics.py` | Planned; code returns seeded-random mock data |
| Hostinger SSH/SCP/WP-CLI | `tools/deploy_analytics.py` | MU-plugin push; `StrictHostKeyChecking=no`, `sshpass -p`; final wp-cli exit status ignored |
| Vercel | `vercel.json`, `websites/mysore-yoga/vercel.json`, `websites/HOR/vercel.json` | `cleanUrls: true`, security headers, immutable cache |
| Railway | `railway.json`, `Dockerfile` | Dockerfile builder, healthcheck `/health` |
| Razorpay payment link | root and `websites/aiui-forex-landing/app.js` | Redirect to `rzp.io/...` on form submit; no server-side order, no webhook |
| WooCommerce | `websites/brev-theme/` | AJAX mini-cart, India-only, INR-only, guest checkout |
| Shopify OS 2.0 | `websites/HOR/` | Currency selector with hard-coded static rates (INR 1, USD 0.012, GBP 0.0095, EUR 0.011, AED 0.044) |
| Codex CLI image generation | `gemini.md` mandate | `tools/generate_image_codex.py` is documented and absent |
| IndexNow, GSC export | `findings.md`, `progress.md` | `tools/gsc_performance_data.json` and sync scripts referenced, not present |

## Background work

- In-process scheduler in `server.js`: `setInterval` every 24h for the uptime job, every 7 days for the metrics job, and an initial run 5 seconds after boot. Each job is `exec('python tools/<script>.py ...')`. No queue, no retry, no locking, no persistence of job state, and a restart re-runs everything.
- Manual triggers: `POST /api/trigger-uptime`, `/api/trigger-domains`, `/api/trigger-metrics`, `/api/deploy-analytics`, `/api/deploy-analytics-bulk`, `/api/test-telegram`.
- Documented drift: `architecture/monitoring_sop.md` specifies an uptime cron every 5 minutes with alert de-duplication and SSL thresholds (more than 30 days valid, 14-30 warning, under 14 critical); code runs every 24h, de-duplicates on status change only, and uses 14 days for domains.
- Documented only: daily event scraping via Windows Task Scheduler at 05:00 IST plus WP-Cron every 12h; a legacy v1 `auto_event_engine.py` cron that once overwrote the registry (see lessons).

## AI and LLM usage

No AI SDK is called anywhere in this repo's code. AI is used at the workflow level:

- `gemini.md` is an agent constitution (behavioural rules 0-6, mandates, schemas) read by an AI coding agent. The repo credits the "Antigravity" IDE agent and references `.gemini/antigravity` brain paths in `progress.md`.
- Protocol 0: ask discovery questions before building anything.
- Anti-Slop design dials `DESIGN_VARIANCE`, `MOTION_INTENSITY`, `VISUAL_DENSITY` (design lens; not detailed here).
- Image generation: a mandate to use Codex CLI (`codex.cmd exec` with the `image_gen__imagegen` tool under a ChatGPT subscription) via `tools/generate_image_codex.py`, which is absent from the repo.
- Content: articles and fact-check remediation rounds 3-8 over hundreds of WordPress posts were agent-authored; data lives in `tools/gap_articles_data_1.py` and `gap_articles_data_2.py` (prose is hard-coded as Python data).
- Documented only: an extraction stage in the event engine ("llm_structurer", OCR) and a confidence-gated human review queue at `.tmp/review_backlog.json`.

Foundry takeaway: the reusable asset is the agent protocol and the human-in-the-loop gating pattern, not any LLM integration code.

## Deploy and operations

- Railway: `Dockerfile` = `node:20-alpine` + `python3` + a venv (`VIRTUAL_ENV`, `PATH` set), `npm install`, `pip install -r requirements.txt`, start `node server.js`. `railway.json`: Dockerfile builder, healthcheck path `/health`, restart policy ON_FAILURE max 5. `PORT` is the only environment variable the app reads. All other configuration lives in `inventory.json`; there is no env-var wiring. A `/app/data` volume is auto-detected for persistence.
- Vercel (static): per-site `vercel.json`. `websites/mysore-yoga/vercel.json` sets `X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`, `Referrer-Policy`, `cleanUrls: true`, `trailingSlash: false`, rewrites for `/admin`, and `Cache-Control: public, max-age=31536000, immutable` on `styles.css`, `app.js`, `assets` without fingerprinting (stale-asset risk). Incident: a Vercel project had Root Directory `.` and a Git repo connected to the wrong project, so the wrong site deployed. Fix: Root Directory `websites/mysore-yoga`, reconnect the right repo (2026-11-20 per `progress.md`). After a deploy, poll live URLs with a cache-buster (`verify_live_ga4.py`).
- Hostinger / WordPress: `.htaccess` (force HTTPS, no-cache for `index.html`, gzip, expires headers). Deploy by SFTP/SSH plus `wp post update <id> file.html` rather than inline shell quoting; back up `post_title` and `post_content` to `.tmp/` first. Purge LiteSpeed after changes. A static `robots.txt` in `/public_html/` bypasses the WP `robots_txt` filter, so sync static robots/llms files on each deploy.
- Local WordPress: `docker-compose.yml` (`mysql:8.0`, `wordpress:latest`), `entrypoint.sh` (apache `mod_rewrite`, AllowOverride All, prefork MPM, theme sync), `tools/setup_wordpress.py` (wp-cli through `docker exec restaurant_wp_site php wp-cli.phar`), `tools/start_docker.py`.
- Theme packaging: `tools/build_theme.py`, `build_brev_theme.py`, `zip_theme.py`, `websites/HOR/package_theme.py`; zips are committed (`websites/brev-theme.zip`, `restaurant-theme.zip`, `HOR/HOR-luxury-saree-shopify-theme.zip`, `prettyumakeovers/pretty-u-makeovers-theme.zip`).
- Observability: none beyond the uptime job and Telegram. No logs shipping, no error tracking.
- WordPress ops protocol (`architecture/wordpress_audit_and_cleanup_sop.md`): 5 phases; backup with `wp db export`; `wp core verify-checksums`; keep autoload under 800KB (target 400KB); never string-replace `_elementor_data` (decode, mutate, `wp_slash(json_encode(...))`, flush CSS); update plugins one at a time; use WP recovery mode; rename the plugin directory to fix a white screen of death; wp-config hardening flags.
- Mirroring: `projects/mysore-yoga` mirrors `websites/mysore-yoga`; some root `*.html` copies mirror site pages. This "Dual Directory Synchronization" mandate is a manual drift source.

## Testing

No test framework, no CI, no unit tests. Verification is by purpose-built Python scripts, which are the closest thing to a test suite and are themselves reusable:

- `tools/verify_seo_geo_sxo.py` (161 lines): static audit per page (title, meta, canonical, JSON-LD, headings) plus Playwright runs at 390x844 and 1280x800 checking horizontal overflow and console errors.
- `tools/verify_clean_urls.py`: a `CleanUrlHandler` subclass of `http.server` that emulates Vercel cleanUrls locally, then crawls internal links.
- `tools/verify_live_ga4.py`: polls the live site until the new tag is served, with a cache-buster, up to about 60 seconds.
- `tools/verify_full_site_http.py`, `verify_full_site_mobile.py`, `test_mobile_pages.py`: HTTP status sweep and mobile viewport checks.
- `tools/verify_gap_articles.py`: checks generated articles.
- `build_gap_articles.py` has a built-in validator: title length 30-65, description length 70-165.
- Zero-emoji regex gate (documented mandate; the repo itself violates it in `check_uptime.py` alert text and `brev-theme/functions.php`).
- Manual 100% pixel replication checks via Playwright bundle mining (design lens).

## Conventions and rules

From `gemini.md` and the SOPs (these are process rules, reusable as-is):

- B.L.A.S.T. phases: Blueprint, Link, Architect, Stylize, Trigger. 3-layer build: Architecture (SOPs), Navigation, Tools.
- Protocol 0: ask discovery questions before building.
- Protocol files: `gemini.md` (constitution), `task_plan.md`, `findings.md`, `progress.md`, `KNOWLEDGE_BASE.md`.
- Global Scope Mutation Mandate: when a global fact changes, do a repo-wide regex replacement, not a single-file edit.
- Git On-Demand Mandate: never commit or push unless asked.
- Dual Directory Synchronization: keep `websites/<x>/`, `projects/<x>/` and a root `<x>.html` in 1:1 sync (manual; a drift risk).
- Sacred Copy Mandate: preserve company information, phone numbers, emails, prices and legal text verbatim when replicating a site.
- Zero Emojis Mandate: enforced by regex gate in docs, violated in some code.
- Image generation only through the Codex CLI mandate.
- 100% pixel-for-pixel replication via Playwright bundle mining (design lens).
- SEO conventions: one GA4 tag per page; extensionless canonical/og:url/sitemap/search-index/llms URLs on Vercel clean-URL sites; JSON-LD `@graph` with WebSite, Organization/LocalBusiness, WebPage, BreadcrumbList, Article, FAQPage; titles 30-65 chars, descriptions 70-165 chars; `<main>` and skip link on every page; image width/height from Pillow; AI crawler allowlist in `robots.txt` (GPTBot, OAI-SearchBot, ChatGPT-User, ClaudeBot, PerplexityBot, Google-Extended, Google-CloudVertexBot, Applebot-Extended, CCBot).
- Mobile: 390x844 and 1280x800 are the audit viewports; a 1201-1360px intermediate breakpoint prevents nav overflow at 1280px.
- Naming: tool scripts are `verb_noun.py` (`build_`, `verify_`, `fix_`, `update_`, `check_`, `fetch_`, `deploy_`).

## Hard-won lessons

1. Vercel `cleanUrls: true` turns every `.html` URL into a 308. Canonicals, `og:url`, JSON-LD, sitemap, search-index, `llms.txt` and internal links must all be extensionless or crawl budget drains on redirects. Fix tool: `tools/fix_clean_urls.py` (101 pages, 2026-12-03). Emulate cleanUrls locally by subclassing `http.server`.
2. A Vercel project whose Root Directory is `.` while the Git repo is connected to a different project deploys the wrong site. Set Root Directory to the site folder and reconnect the correct repo (2026-11-20).
3. Single GA4 tag hygiene. A placeholder ID (`G-YOGAMYSORE`) shipped on pages; a GTM tag must not co-exist with gtag. Exactly one `gtag/js?id=` and one `gtag('config'` per page; the pre-scan should raise on unexpected IDs.
4. Version registry schemas and normalise on read. The events page showed 0 cards (2026-11-19) because legacy v1 `auto_event_engine.py` overwrote the registry with a flat array while `page-events.php` only read `$decoded['events']` (v2.0.0). Cron was repointed to `EventsScraperWorker` and the reader now accepts both shapes.
5. Field-name mismatches (`poster_url` vs `poster_img`) rendered empty `src=""`. Hotlinked `.avif` posters from allevents.in were low-res or blocked: self-host images.
6. Do not bake text into images with PIL; it conflicted with HTML overlays. Keep images clean, render text in HTML.
7. CSS grid `1fr` defaults to `minmax(auto,1fr)`, so a `<select>` with long options or `white-space: nowrap` blew past 390px (452px scrollWidth observed). Fix: `min-width:0; max-width:100%` plus single-column collapse below 640px; `display:none` for off-canvas drawers.
8. A hero taller than 550px pushed CTAs below the fold on laptops (budget formula in `findings.md`).
9. WordPress `redirect_canonical` 301s `/<hub>/<slug>/` back to `/<hub>/` unless filtered off when a custom query var is present. Return a real 404 for invalid slugs.
10. FAQ extraction: never use lazy-optional regex such as `(.*?)` that can match empty; strip svg and tags, and run `html_entity_decode(ENT_QUOTES|ENT_HTML5)` before `wp_json_encode` to avoid `&#8377;` artifacts.
11. A static `robots.txt` in `/public_html/` bypasses the WP `robots_txt` filter; sync static robots/llms files on every deploy.
12. Elementor: never string-replace `_elementor_data`; decode, mutate, then `wp_slash(json_encode(...))`, then flush CSS. Keep autoload under 800KB (target 400KB).
13. Update WordPress plugins one at a time after `wp db export`; use WP recovery mode; rename the plugin folder to cure a white screen.
14. Move HTML into WordPress with SFTP plus `wp post update <id> file.html`, not inline shell quoting; back up post_title and post_content to `.tmp/` first.
15. Global mobile `h2/p` colour rules overrode dark-card text; dark cards need an explicit high-contrast guard. An intermediate 1201-1360px breakpoint fixed nav overflow at 1280px.
16. Hard-coded counts in templates and strings ("97 verified guides", "85 Guides") must be updated by string replace on every content change; generate them instead.
17. GSC analysis (160,879 impressions / 2,332 clicks over 90 days, 2026-11-19) showed single-entity guides with timings + prices + route + parking win. The service-account JSON was missing so the analysis used a saved export (`tools/gsc_performance_data.json`, not committed).
18. A change to a global fact needs a repo-wide regex pass (Global Scope Mutation Mandate); remediation rounds 3-8 over hundreds of posts show what happens without one.
19. Technical SEO cleanliness does not produce organic growth without off-page authority (backlinks).
20. After a Vercel deploy, poll with a cache-buster for up to 60 seconds before declaring a change live.
21. Static-host lead capture silently loses leads: the form POSTs to `/api/leads` (which does not exist on Vercel), swallows the error, and saves only to the visitor's own localStorage while the UI claims the lead is registered. The contact form `onsubmit` calls `event.preventDefault()` and submits nowhere.
22. Docs drift from code: monitoring SOP says 5-minute cron (code is 24h); search "fuzzy" (code is `includes()`); analytics "live" (code is mock); event engine "fully operational" (code absent). Any Foundry module copied from this repo must be re-verified against its code, not its docs.
23. `immutable` 1-year cache on non-fingerprinted `app.js` / `styles.css` means returning visitors get stale assets after a deploy; fingerprint or shorten.
24. The root-level static handler pattern (`express.static(__dirname)`) is a data-leak: it publishes the inventory file and the server source.

## Module inventory

| id | category | paths | reuse | maturity | coupling | effort |
| --- | --- | --- | --- | --- | --- | --- |
| uptime-ssl-monitor | observability-security | `tools/check_uptime.py`, `architecture/monitoring_sop.md` | 4 | 3 | low | S |
| domain-expiry-registrar-sync | third-party-integrations | `tools/check_domains.py`, `architecture/schema/inventory_schema.json` | 3 | 2 | low | S |
| telegram-alert-dispatcher | messaging-notifications | `tools/telegram_alerts.py`, `tools/check_uptime.py`, `tools/check_domains.py` | 5 | 3 | low | S |
| ops-control-api-and-dashboard | admin-console | `server.js`, `dashboard.html` | 3 | 2 | medium | M |
| json-file-inventory-store | database-data | `server.js`, `inventory.json`, `architecture/schema/inventory_schema.json` | 2 | 2 | low | S |
| interval-exec-scheduler | jobs-queues-cron | `server.js` | 3 | 2 | low | S |
| wp-mu-plugin-ga4-injector | analytics-reporting | `tools/deploy_analytics.py`, `architecture/analytics_seo_sop.md`, `architecture/wordpress_integration_sop.md` | 3 | 3 | medium | S |
| analytics-metrics-adapter-stub | analytics-reporting | `tools/fetch_analytics_metrics.py` | 2 | 1 | low | M |
| seo-static-article-generator | content-seo-marketing | `tools/build_gap_articles.py`, `tools/gap_articles_data_1.py`, `tools/gap_articles_data_2.py`, `tools/verify_gap_articles.py` | 5 | 4 | high | M |
| seo-geo-sxo-audit-gate | testing-qa | `tools/verify_seo_geo_sxo.py`, `tools/optimize_seo_geo_sxo.py` | 5 | 4 | medium | M |
| clean-urls-migrator-verifier | devops-deploy | `tools/fix_clean_urls.py`, `tools/verify_clean_urls.py` | 4 | 4 | medium | S |
| ga4-single-tag-and-live-verifier | analytics-reporting | `tools/update_ga4_tag.py`, `tools/verify_live_ga4.py` | 4 | 4 | medium | S |
| playwright-mobile-overflow-audit | testing-qa | `tools/verify_full_site_mobile.py`, `tools/test_mobile_pages.py`, `tools/verify_full_site_http.py` | 5 | 4 | low | S |
| client-search-palette | search-filtering | `websites/mysore-yoga/app.js`, `websites/mysore-yoga/search-index.json`, `websites/mysore-yoga/search.html` | 4 | 3 | medium | S |
| dual-mode-lead-capture-crm | forms-validation | `websites/mysore-yoga/shala-matchmaker.html`, `websites/mysore-yoga/admin/admin.js`, `websites/mysore-yoga/admin/index.html`, `websites/mysore-yoga/contact.html` | 3 | 2 | medium | M |
| ai-crawler-feeds | content-seo-marketing | `websites/mysore-yoga/robots.txt`, `websites/mysore-yoga/llms.txt`, `websites/mysore-yoga/llms-full.txt`, `websites/brev-theme/functions.php`, `websites/brev-theme/llms.txt` | 5 | 4 | low | S |
| wp-theme-bootstrap-kit | devops-deploy | `tools/build_theme.py`, `tools/build_brev_theme.py`, `tools/zip_theme.py`, `tools/setup_wordpress.py`, `tools/start_docker.py`, `docker-compose.yml`, `entrypoint.sh` | 3 | 3 | medium | M |
| wp-theme-auto-seed-and-cpt-patterns | layout-page-template | `websites/brev-theme/functions.php`, `websites/restaurant-theme/functions.php`, `websites/prettyumakeovers/wordpress-theme/functions.php` | 3 | 3 | medium | M |
| woocommerce-ajax-minicart-waitlist | payments-billing | `websites/brev-theme/functions.php`, `websites/brev-theme/woocommerce/`, `websites/brev-theme/js/` | 3 | 3 | high | M |
| shopify-os2-theme-kit | layout-page-template | `websites/HOR/` | 2 | 2 | medium | M |
| razorpay-payment-link-redirect | payments-billing | `app.js`, `websites/aiui-forex-landing/app.js` | 2 | 1 | low | S |
| event-scraping-engine-blueprint | scraping-ingestion | `gemini.md` (lines 3744-4103), `task_plan.md`, `findings.md`, `progress.md` | 5 | 1 | low | L |
| procedural-web-audio | ui-component | `websites/mysore-yoga/app.js` (`YoganagariAudio`, `YoganagariTanpura`, `initChantingStudio`) | 2 | 3 | medium | S |
| svg-map-commute-engine | ui-component | `websites/mysore-yoga/app.js`, `websites/mysore-yoga/gokulam-mysore-yoga-interactive-map.html` | 3 | 3 | high | M |
| moon-day-ics-export | other | `websites/mysore-yoga/app.js` (`initMoonDayEngine`, `exportMoonDaysICS`), `websites/mysore-yoga/mysore-moon-days.html` | 2 | 3 | medium | S |
| blast-protocol-and-agent-docs | dev-process-agents | `gemini.md`, `task_plan.md`, `findings.md`, `progress.md`, `KNOWLEDGE_BASE.md`, `architecture/` | 5 | 4 | low | S |
| design-systems-registry-cloner | dev-process-agents | `tools/setup_design_systems.py`, `design-systems/registry.json`, `architecture/setup_design_systems_sop.md` | 2 | 3 | low | S |
| wp-audit-remediation-sop | observability-security | `architecture/wordpress_audit_and_cleanup_sop.md`, `architecture/wp_audit_remediation_schema.json` | 3 | 3 | low | S |
| vercel-static-deploy-config | devops-deploy | `websites/mysore-yoga/vercel.json`, `vercel.json`, `websites/HOR/vercel.json` | 5 | 4 | low | S |
| hostinger-htaccess-static-hosting | devops-deploy | `.htaccess` | 3 | 3 | low | S |
| railway-docker-node-python-deploy | devops-deploy | `Dockerfile`, `railway.json`, `requirements.txt`, `package.json` | 4 | 3 | low | S |

## Module notes

Env var names listed are suggested Foundry names; the repo itself reads only `PORT` and keeps everything else in `inventory.json`.

### uptime-ssl-monitor
- Interface: `python tools/check_uptime.py` reads `inventory.json` sites, GETs each URL (8s timeout, ThreadPoolExecutor 10 workers, 200-399 is up), reads SSL expiry by TLS handshake, auto-detects a GA4 ID by regex, writes results back, sends Telegram on status change. Also reachable via `POST /api/trigger-uptime`.
- External: `requests`, `ssl`, `socket`, `concurrent.futures`; env names `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID`.
- Parameterise: inventory path, timeout, worker count, thresholds (the SOP says more than 30 days ok, 14-30 warn, under 14 critical), alert sink (make it pluggable), result store (swap JSON for a DB).
- Gotchas: uses `verify=False` for the GET and a `CERT_NONE` first connect, so cert errors are invisible; alert text contains emojis; SOP says 5-minute checks, code is 24h; state-change de-dup only.
- Tests: none; `monitoring_sop.md` is the spec.

### domain-expiry-registrar-sync
- Interface: `python tools/check_domains.py`; GoDaddy `GET /v1/domains` with `sso-key` header; Namecheap `namecheap.domains.getList` XML; alerts under 14 days to expiry.
- External: `requests`, `xml.etree`; env names `GODADDY_KEY`, `GODADDY_SECRET`, `NAMECHEAP_USER`, `NAMECHEAP_KEY`, plus a client IP value.
- Parameterise: registrar adapters behind a common interface, client IP, alert threshold, store.
- Gotchas: Namecheap `auto_renew` is derived from `IsExpired` (wrong); hard-coded client IP; key mismatch `expires` (data) vs `expiration_date` (code and schema).
- Tests: none.

### telegram-alert-dispatcher
- Interface: `python tools/telegram_alerts.py <token> <chat_id> <message>` (CLI); `send_telegram_alert` helper duplicated in `check_uptime.py` and `check_domains.py`; `POST /api/test-telegram`.
- External: Telegram Bot API `sendMessage`; env names `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID`.
- Parameterise: take token and chat id from env, not argv (argv leaks to process lists and the `exec` call is shell-interpolated); one shared function; escape Markdown; rate limit; channel abstraction (Telegram, email, Slack).
- Gotchas: server builds the command string by interpolating request body into `exec` (shell injection). Alert only on state change is a good pattern to keep.
- Tests: none; test endpoint exists.

### ops-control-api-and-dashboard
- Interface: Express routes GET `/api/inventory`; POST `/api/credentials`, `/api/sites`, `/api/domains`, `/api/trigger-uptime`, `/api/trigger-domains`, `/api/trigger-metrics`, `/api/test-telegram`, `/api/deploy-analytics`, `/api/deploy-analytics-bulk`; DELETE `/api/sites/:id`, `/api/domains/:domainName`; GET `/health`, `/dashboard`.
- External: `express ^4.19.2`; env `PORT`; front end uses FontAwesome CDN and Inter/Outfit/JetBrains Mono fonts.
- Parameterise: add auth middleware (Foundry auth module), restrict static serving to a `public/` folder, strip credentials from `GET /api/inventory`, replace `exec` with `execFile`/`spawn` and an argument array, escape output in the dashboard.
- Gotchas: no auth on any route, entire repo root served statically, shell injection through `exec`, XSS via `innerHTML` with unescaped `site.domain` and `site.id` inside `onclick='...'`; the "mock speed score" in the dashboard is derived from response time.
- Tests: none.

### json-file-inventory-store
- Interface: `getInventory()` / `saveInventory()` in `server.js`; `DATA_DIR` falls back to the `/app/data` volume.
- Parameterise: path, schema, atomic write (write temp then rename), lock for concurrent Python writers; swap for SQLite.
- Gotchas: credentials, hosting secrets and monitoring data share one file; Python tools and Node both write it with no locking; the file is committed with live data and served over HTTP.
- Tests: schema only (`architecture/schema/inventory_schema.json`).

### interval-exec-scheduler
- Interface: `setInterval(24h)` uptime, `setInterval(7d)` metrics, `setTimeout(5s)` first run, each `exec('python tools/...')`.
- Parameterise: cron expression source, job registry, overlap guard, failure alert; replace with a real scheduler (Railway cron, node-cron, or the Foundry jobs module).
- Gotchas: every restart re-runs jobs; no overlap lock; exec output is not captured to a log.
- Tests: none.

### wp-mu-plugin-ga4-injector
- Interface: `python tools/deploy_analytics.py <site_id> <ga_id>`; writes a PHP MU-plugin `investtoday-analytics.php` (option `investtoday_ga4_id`, `anonymize_ip`) via ssh/scp (optional `sshpass`), then runs `wp option update` via `wp-cli.phar`.
- External: `ssh`, `scp`, `sshpass` (optional), wp-cli on the host; reads SSH host/port/user/password from the site's hosting block. Suggested env names `SSH_PASSWORD` or key file path `SSH_KEY_PATH`.
- Parameterise: plugin slug and option name (currently `investtoday`-branded), key-based SSH, known_hosts pinning, quote `web_root`.
- Gotchas: `StrictHostKeyChecking=no`; password on the `sshpass -p` command line; unquoted `web_root` in remote commands; the final wp-cli exit status is ignored and the function returns True regardless.
- Tests: none.

### analytics-metrics-adapter-stub
- Interface: `python tools/fetch_analytics_metrics.py` writes seeded-random mock analytics and GSC values into the inventory; the real Google client code is a placeholder.
- Parameterise: implement GA4 Data API v1beta (`runReport`) and GSC API v3 behind the same interface (`GOOGLE_APPLICATION_CREDENTIALS`).
- Gotchas: output is fake but the dashboard presents it as data; docs say live.
- Tests: none.

### seo-static-article-generator
- Interface: `python tools/build_gap_articles.py` consumes data modules (`gap_articles_data_1.py`, `gap_articles_data_2.py`), validates title length 30-65 and description length 70-165, emits one HTML page per article with a JSON-LD `@graph` (WebSite, Organization/LocalBusiness, WebPage, BreadcrumbList, Article, FAQPage), then updates `search-index.json`, `sitemap.xml`, `llms.txt` and guide counts.
- External: Python stdlib; none at runtime.
- Parameterise: domain `https://www.yogainmysore.com`, brand/org/person, GA4 ID, template HTML, output dir `websites/mysore-yoga`, placeholder telephone/email in JSON-LD, extensionless URL policy, data format (move to YAML/JSON).
- Gotchas: brand and domain hard-coded; placeholder phone and email in structured data would ship if not replaced; counts are string-replaced; article prose is Python data.
- Tests: built-in length validation; `verify_gap_articles.py`.

### seo-geo-sxo-audit-gate
- Interface: `python tools/verify_seo_geo_sxo.py` (static audit + Playwright at 390x844 and 1280x800, overflow and console errors); `python tools/optimize_seo_geo_sxo.py` (title/meta compression, `<main>` and skip-link injection, Pillow image dimensions, heading-hierarchy fix, Person/E-E-A-T JSON-LD, sitemap lastmod).
- External: `playwright`, `beautifulsoup4`, `Pillow` (not pinned in `requirements.txt`).
- Parameterise: site directory, expected page count ("101 pages" hard-coded), domain, GA4 ID, author/Person data.
- Gotchas: needs `playwright install chromium`; hard-coded site path; the optimiser rewrites HTML in place (run on a clean git tree).
- Tests: the verify script is the test.

### clean-urls-migrator-verifier
- Interface: `tools/fix_clean_urls.py` rewrites canonicals, `og:url`, JSON-LD, sitemap, search-index, llms and internal links to extensionless; `tools/verify_clean_urls.py` serves the site through `CleanUrlHandler` (Vercel cleanUrls emulation) and crawls.
- Parameterise: site dir, domain, whether `trailingSlash` is on.
- Gotchas: domain and site path hard-coded; `verify_live_ga4.py` still lists `.html` URLs (works via redirect).
- Tests: `verify_clean_urls.py`.

### ga4-single-tag-and-live-verifier
- Interface: `tools/update_ga4_tag.py` enforces exactly one `gtag/js?id=` and one `gtag('config'` per page (pre-scan raises on unexpected IDs); `tools/verify_live_ga4.py` polls the live URLs with a cache-buster until the new ID appears.
- Parameterise: measurement ID (public, not a secret), URL list (read it from the sitemap), timeout.
- Gotchas: URL list stale after the clean-URL migration.
- Tests: the verifier.

### playwright-mobile-overflow-audit
- Interface: `tools/verify_full_site_mobile.py`, `tools/test_mobile_pages.py` (390x844 and 1280x800, assert no horizontal overflow, collect console errors), `tools/verify_full_site_http.py` (status sweep).
- External: `playwright`.
- Parameterise: viewports, URL source (sitemap), local vs live base.
- Gotchas: hard-coded site paths; no CI wiring.
- Tests: these are tests.

### client-search-palette
- Interface: `YoganagariSearch` in `websites/mysore-yoga/app.js`; Ctrl/Cmd+K opens the palette; fetches relative `search-index.json`; ranks by `String.includes` over title/description/keywords; `search.html` is the full-page version.
- Parameterise: index URL, field weights, brand prefix (`Yoganagari`), result count text; add a real fuzzy scorer (docs claim "fuzzy, sub-5ms"; code is substring).
- Gotchas: relative fetch path breaks under nested clean URLs; counts like "97 verified guides" are hard-coded strings.
- Tests: none.

### dual-mode-lead-capture-crm
- Interface: form POSTs to `/api/leads` then falls back to localStorage key `yoganagari_leads`; `admin/admin.js` renders a CRM over `STATIC_SHALAS` plus localStorage; `fetch('/api/dashboard/stats')`, `/api/shalas`, `/api/leads` with localStorage fallback.
- Parameterise: storage key prefix, endpoint, real backend (serverless function or the Foundry forms/CRM modules), auth on the admin.
- Gotchas: leads are lost on static hosts while the UI says they were registered; `.catch(()=>{})` swallows errors; contact form submits nowhere; the admin has no auth; "Draft New Article" is an `alert(...)`.
- Tests: none.

### ai-crawler-feeds
- Interface: `robots.txt` with the AI-bot allowlist; `llms.txt` and `llms-full.txt` generated by `build_gap_articles.py`; PHP `/sitemap.xml` and `/llms.txt` routes in `brev-theme/functions.php`.
- Parameterise: brand, site map source, bot list.
- Gotchas: a static `robots.txt` in `/public_html/` bypasses the WP `robots_txt` filter.
- Tests: covered by `verify_seo_geo_sxo.py`.

### wp-theme-bootstrap-kit
- Interface: `tools/build_theme.py` / `build_brev_theme.py` (Tailwind build + file assembly), `tools/zip_theme.py`, `tools/setup_wordpress.py` (wp-cli through `docker exec restaurant_wp_site`), `tools/start_docker.py`, `docker-compose.yml`, `entrypoint.sh`.
- External: Docker, `tailwindcss ^3.4.1`; env names for DB: `WORDPRESS_DB_PASSWORD`, `MYSQL_ROOT_PASSWORD` (the repo hard-codes dev values).
- Parameterise: container name `restaurant_wp_site`, theme slug, admin user (currently hard-coded dev defaults), pin `wordpress` image tag.
- Gotchas: unpinned `wordpress:latest`; hard-coded dev passwords.
- Tests: none.

### wp-theme-auto-seed-and-cpt-patterns
- Interface: `init` hook that seeds pages/posts via `get_page_by_path`, forces `/%postname%/` permalinks, sets `woocommerce_coming_soon=no`; CPT `menu_item` + taxonomy; CPTs `portfolio_item`, `client_testimonial`; Customizer settings.
- Parameterise: page list, slugs, CPT names, schema JSON-LD data.
- Gotchas: 10+ `get_page_by_path` lookups run on every request (seed once behind a version option); hard-coded `aggregateRating` 4.9 / 128 reviews and a hard-coded Product price in JSON-LD (fake structured data, a policy risk); emojis in PHP; dequeues Astra parent styles.
- Tests: none.

### woocommerce-ajax-minicart-waitlist
- Interface: AJAX actions with nonce for the mini-cart drawer and fragments; waitlist signup stored in option `brev_waitlist_leads`; INR-only, India-only restrictions; guest checkout.
- External: WooCommerce, Astra; Razorpay mentioned.
- Parameterise: currency, country list, option name, storage (use a custom table or CPT).
- Gotchas: waitlist is one autoloaded option that grows without bound; admin notice if WooCommerce or Astra is missing.
- Tests: none.

### shopify-os2-theme-kit
- Interface: sections, snippets, templates, config, locales; blouse customizer; currency selector in `assets/theme.js` with static rates; `package_theme.py` zips the theme.
- Parameterise: currency rates (fetch live), brand strings.
- Gotchas: hard-coded rates will go stale; static HTML mock pages (`index.html`, `collections.html`) sit beside the theme.
- Tests: none.

### razorpay-payment-link-redirect
- Interface: on form submit, client redirects to a `rzp.io` payment link.
- Parameterise: link, success URL.
- Gotchas: no server-side order creation, no webhook, no verification of payment; a fake countdown timer that resets to 24h sits beside it (a trust/compliance risk).
- Tests: none.

### event-scraping-engine-blueprint
- Interface: documented only in `gemini.md` lines 3744-4103 (10 invariants, schema), `task_plan.md`, `findings.md`, `progress.md`. Code is absent: no `tools/event_engine`, `events_scraper_worker.py`, `auto_event_engine.py`, `daily_events_cron.py`, `sync_events_to_remote.py`, `audit_legacy_wordpress.py`, `build_ecosystem_registries.py`.
- Parameterise: city profile JSON, adapter list, venue alias dictionary, confidence thresholds.
- Gotchas: treat as a spec; claims of "121 events across 3 cities" are unverifiable here; version the registry and normalise on read.
- Tests: none in repo.

### procedural-web-audio
- Interface: `YoganagariAudio` (OM 136.1 / 272.2 Hz, bell 432 / 864 Hz), `YoganagariTanpura`, `initChantingStudio` using Web Audio API oscillators.
- Gotchas: browsers need a user gesture before AudioContext starts; brand-prefixed class names.
- Tests: none.

### svg-map-commute-engine
- Interface: SVG vector map of Gokulam with a Haversine commute matrix in `app.js`; page `gokulam-mysore-yoga-interactive-map.html`.
- Parameterise: coordinates, nodes, travel speeds.
- Gotchas: data embedded in the script.
- Tests: none.

### moon-day-ics-export
- Interface: `initMoonDayEngine` computes moon days; `exportMoonDaysICS` downloads an ICS file.
- Gotchas: niche; the ICS generator is separable and generic.
- Tests: none.

### blast-protocol-and-agent-docs
- Interface: a documentation scaffold, not code: constitution (`gemini.md`), `task_plan.md`, `findings.md`, `progress.md`, `KNOWLEDGE_BASE.md`, SOP-first workflow, mandates (Global Scope Mutation, Git On-Demand, Dual Directory Sync, Sacred Copy, Zero Emojis), Protocol 0 discovery questions.
- Parameterise: strip client-specific schemas (Goa, Yoganagari, HypeMyFriend, Brandigo, etc.) from `gemini.md` (4103 lines) and keep the rules (lines 1-~178); rename to `CLAUDE.md` or `AGENTS.md` for Claude Code.
- Gotchas: `gemini.md` is bloated with replication logs; Dual Directory Sync causes drift.
- Tests: none.

### design-systems-registry-cloner
- Interface: `python tools/setup_design_systems.py` shallow-clones the repos listed in `design-systems/registry.json` into gitignored folders.
- Parameterise: registry entries, target dir.
- Gotchas: requires network and git; registry date 2026-06-15 may be stale.
- Tests: none.

### wp-audit-remediation-sop
- Interface: 5-phase SOP plus JSON report schema `wp_audit_remediation_schema.json`.
- Gotchas: SOP is not backed by code in this repo (`audit_legacy_wordpress.py` is absent).
- Tests: none.

### vercel-static-deploy-config
- Interface: `cleanUrls: true`, `trailingSlash: false`, security headers (nosniff, SAMEORIGIN, Referrer-Policy), rewrite for `/admin`, cache rules.
- Parameterise: asset cache lifetime; add CSP.
- Gotchas: `immutable` on unhashed assets; clean URLs require extensionless canonicals everywhere.
- Tests: `verify_clean_urls.py`.

### hostinger-htaccess-static-hosting
- Interface: force HTTPS redirect, no-cache for `index.html`, gzip, expires headers.
- Gotchas: Apache/LiteSpeed only.
- Tests: none.

### railway-docker-node-python-deploy
- Interface: `Dockerfile` (`node:20-alpine`, `python3`, venv, `requirements.txt`), `railway.json` (Dockerfile builder, `/health`, ON_FAILURE max 5), `package.json` (`express ^4.19.2`, node >=18).
- External: env `PORT`; optional volume `/app/data`.
- Parameterise: package name (currently `aiui-forex-wealth-landing`), entry file, health route.
- Gotchas: no env-var wiring; no lockfile; no non-root user.
- Tests: none.

## Not reusable

- AIUI Forex workshop landing page (`index.html`, `app.js`, `styles.css`, `websites/aiui-forex-landing/`): domain copy and a fake countdown timer; the Razorpay redirect is flagged above. Visual layer belongs to the design lens.
- Yoganagari / Mysore yoga content (about 100 article pages, `shala-matchmaker.html`, shala and moon-day data, Sanskrit chanting content): domain content. The generators and gates that built them are reusable, the content is not.
- `projects/mysore-yoga/`: duplicate mirror.
- `websites/prettyumakeovers`, `websites/restaurant-theme`, `websites/brev-theme` templates and images, `websites/HOR` Liquid templates: client designs; only the functions/PHP patterns are in the inventory.
- `websites/demo-site/`: stock Astro starter (README is the stock Astro README).
- One-off patchers in `tools/` that edit a single client page or asset (`fix_comma.py`, `fix_logo.py`, `remove_singer_row.py`, `restore_president_message.py`, `replace_location.py`, `add_gst_extra.py`, `refine_gst_asterisk.py`, `apply_collage_layout.py`, `apply_exact_collage_html.py`, `apply_doc_feedback.py`, `apply_updates.py`, `rebuild_gallery.py`, `rebuild_no_duplicates.py`, `crop_exact_photos.py`, `build_full_logo.py`, `fix_engagement.py`, `fix_faq_email.py`, `fix_gallery_hires.py`, `fix_gallery_images.py`, `fix_group_booking.py`, `remove_duplicate_signature.py`, `package_standalone_html.py`, `optimize_html.py`): skimmed by name only.
- Root `global-alumni-convention-2026.html` (3.2MB static page) and the root policy/contact/thank-you pages: client content.
- The HypeMyFriend, Goa city OS and replication-target sections of `gemini.md`: client or product specs (some are design-lens material).
- `inventory.json` live data (3 sites, 3 domains): client data; keep only the schema.

## Risks and secrets hygiene

Secret values are deliberately not reproduced here. See `secrets_found` in `platform.json`.

- `inventory.json` commits an SSH password plus SSH host, port and user for Hostinger hosting (3 sites) in plaintext. During this survey the value appeared once in a tool output; it must be treated as exposed. Rotate it, move it to a secret store, and purge it from git history.
- The same file is served over HTTP by `express.static(__dirname)` and returned by `GET /api/inventory` with no auth.
- `POST /api/credentials` allows anyone to overwrite API credentials. The Telegram bot token, once entered, would be stored in plaintext JSON and echoed to the browser.
- Shell injection: `server.js` builds `exec` strings by interpolating `site_id`, `ga_id`, `token`, `chat_id` and message text from the request body.
- XSS: `dashboard.html` and `websites/mysore-yoga/admin/admin.js` write unescaped values with `innerHTML` and inline `onclick`.
- `check_uptime.py` disables TLS verification; `deploy_analytics.py` disables host key checking and passes the password on the command line.
- `docker-compose.yml` hard-codes MySQL root and WordPress DB passwords (dev defaults); `tools/setup_wordpress.py` hard-codes a default WordPress admin username and password. `wordpress:latest` is unpinned.
- `.tmp/` is in `.gitignore` but `.tmp/extract.py`, `.tmp/scraped_lp.html` (531KB) and `.tmp/scraped_lp.txt` are committed; `scraped_lp.html` is a scraped third-party page that contains one `"token":"` entry (low risk).
- Fake structured data: `aggregateRating` 4.9 / 128 reviews and a fixed Product price in `brev-theme/functions.php`; placeholder phone and email in `build_gap_articles.py` JSON-LD; a fake countdown timer. These risk search-engine penalties.
- Stale assets from `immutable` caching on non-fingerprinted files.
- Static-host leads lost silently (see lesson 21).
- Documentation drift (see lesson 22) can mislead downstream builders.
- No lockfile at root and unpinned Playwright/BeautifulSoup/Pillow.
- Scans run: no private-key blocks, `AKIA`, `sk-`, `AIza`, `xox` or `ghp` patterns in tracked files; no `.env`, service-account JSON, pem or key files tracked.

## Coverage

Read in full or substantially: `server.js` (321 lines), `inventory.json` (structure; one field value was printed in a tool output and is not reproduced), `architecture/schema/inventory_schema.json`, `dashboard.html` (about 1350 lines), `Dockerfile`, `railway.json`, `docker-compose.yml`, `entrypoint.sh`, `.htaccess`, `.gitignore`, `vercel.json`, `requirements.txt`, `package.json`, root `app.js`, `websites/aiui-forex-landing/*`, `websites/mysore-yoga/app.js` (key functions), `admin/admin.js`, `admin/index.html`, `shala-matchmaker.html` (lead form region), `contact.html` (form handler), `vercel.json` and `robots.txt` for mysore-yoga, `tools/check_uptime.py`, `check_domains.py`, `telegram_alerts.py`, `fetch_analytics_metrics.py`, `deploy_analytics.py`, `build_gap_articles.py` (689 lines), `verify_seo_geo_sxo.py` (161 lines), `verify_clean_urls.py`, `verify_live_ga4.py`, `update_ga4_tag.py`, `fix_clean_urls.py`, `verify_full_site_mobile.py`, `setup_wordpress.py`, `start_docker.py`, `websites/brev-theme/functions.php` (all 986 lines), `websites/restaurant-theme/functions.php` (322 lines, skimmed), `websites/prettyumakeovers/wordpress-theme/functions.php` (skimmed), `websites/HOR/README.md`, `assets/theme.js` (currency section), `package_theme.py`, `websites/demo-site/package.json`, `design-systems/registry.json` (first 60 lines). Docs: `KNOWLEDGE_BASE.md` (851 lines, sections 1-15 read or skimmed), `gemini.md` (4103 lines: rules 0-6, Event Scraping Engine lines 3744-4103, Yoganagari 2246-2500, Goa 3598-3650, HypeMyFriend 300-526, maintenance logs, partial others), `task_plan.md` (240 lines, full), `findings.md` (about 490 lines, full), `progress.md` (about 1646 lines, about 60%: 1-130, 340-465, 705-905, 1186-1206, 1400-1650), and the SOPs `wordpress_integration_sop.md`, `wordpress_audit_and_cleanup_sop.md`, `wp_audit_remediation_schema.json`, `yoganagari_master_platform_sop.md`, `mysore_yoga_sop.md`, `analytics_seo_sop.md`, `setup_design_systems_sop.md`, `tech_stack_and_design_standards.md`, `monitoring_sop.md`, `prettyu_luxury_beauty_portfolio_sop.md`, `agent_optimized_interface_architecture.md` (first 120 lines).

Verification checks run: file count (839), top-level directory counts, secret pattern scans, byte-identity of root files with `websites/aiui-forex-landing/`, mirror diff of `websites/mysore-yoga` vs `projects/mysore-yoga`, and a check of which documented files are absent.

Skipped, with reasons:

- Images, fonts and binaries: `assets/` (about 54 images), `websites/mysore-yoga/assets` (56), `projects/mysore-yoga/assets` (56), `websites/prettyumakeovers/assets` (74), `websites/brev-theme/images` (20), `websites/restaurant-theme/images` (7), `websites/aiui-forex-landing/assets` (10), `websites/HOR/assets` (13), `websites/demo-site/public` (3): binary or design material.
- Zip theme archives (`websites/brev-theme.zip`, `websites/restaurant-theme.zip`, `websites/HOR/HOR-luxury-saree-shopify-theme.zip`, `websites/prettyumakeovers/pretty-u-makeovers-theme.zip`): duplicates of source folders.
- `package-lock.json` files: lockfiles.
- `websites/prettyumakeovers/wordpress-theme` (86 files): only `functions.php` read; templates are design material.
- `websites/HOR/sections` (14), `snippets` (9), `templates` (5), `config`, `locales`, `layout`: Liquid design files, sampled by README only.
- `websites/brev-theme` templates (`page-*.php`, `woocommerce/`, `js/`, `src/`), `websites/restaurant-theme` templates and `js/`: design/template files; not read.
- About 100 article HTML pages in `websites/mysore-yoga/` and their mirror in `projects/mysore-yoga/`: content; `search-index.json`, `sitemap.xml`, `llms*.txt` known by generator only.
- Root `global-alumni-convention-2026.html` (3.2MB) and root policy/contact pages: client content.
- `websites/demo-site/`: stock Astro starter (package.json only).
- 23 one-off patch/rebuild scripts in `tools/` (listed under Not reusable): skimmed by name only.
- Design-focused architecture docs: `award_winning_site_analysis.md`, `motion_and_webgl_choreography.md`, `reusable_design_blueprints.md` (1991 lines), `tutorial_3d_scroll_effects.md`, `tutorial_framer_motion_scroll.md`, `webgl_performance_optimization_sop.md`, `core_web_vitals_mobile_spec.md`, `mobile_first_interactive_seo_aeo.md`: owned by the design lens.
- Unread parts of `progress.md` (lines 130-340, 465-705, 905-1186, 1206-1400, about 1510-1560) and the replication schemas in `gemini.md` for Brandigo, Design Democracy, TBD Studio, Quadro, MIT xPRO, RxPro, Mysuru homepage, Ayur Drink, Bankiva, Heal Fit Zone and Prettyumakeovers (design/content).
- `.tmp/` committed files: only checked by size and a token-pattern grep, not read in full.
- `design-systems/README.md`: not read; the cloned repos are gitignored and absent.
