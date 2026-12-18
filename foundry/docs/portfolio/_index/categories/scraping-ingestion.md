# scraping-ingestion  (30 modules in 13 repos)

Each entry: repo / module id, scores, source paths, summary, interface, external deps, what to parameterise.

## gmblr / idempotent-bulk-importer-cli  [platform]  reuse=4 maturity=4 coupling=medium effort=M
- name: Idempotent dependency-ordered bulk importer with 0/1/2 exit codes
- paths: scripts/import_meeting.py, api/tests/test_import_meeting.py, docs/runbooks/import-meeting.md
- summary: import_meeting(payload, post) posts horses, races, books, events and results in dependency order through the operator API, treats known 409 codes as 'present' so reruns are safe, reports created/present counts, lists review items without stopping, supports --dry-run, reads the token only from OPERATOR_TOKEN, and exits 0 (done), 1 (done but needs review) or 2 (stopped).
- interface: python scripts/import_meeting.py FILE --api URL [--dry-run]; import_meeting(payload, post) -> report dict; Post = Callable[[path, row], (status, body)]
- external: stdlib urllib/http.client, env: OPERATOR_TOKEN
- parameterise: Make SECTIONS (endpoint, 'present' codes) configuration, keep the injected post() seam for tests, reuse the exit-code convention for every operator CLI.
- evidence: 17 importer tests; used to import 328 horses, 34 races and 34 results from five real meetings into a local database; runbook documents every refusal.

## gmblr / paced-fetcher-evidence-cache  [platform]  reuse=4 maturity=4 coupling=low effort=S
- name: Polite serial fetcher with content-hashed evidence cache
- paths: scripts/fetch_mysore.py, api/tests/test_fetch_mysore.py
- summary: Fetcher issues serial GETs with a pause (default 2 s), identifying User-Agent, 30 s timeout and 3 attempts with 2.0*2^n backoff retrying only 5xx, connection errors, timeouts and truncated bodies (never 4xx); Cache stores each page under its sha256 with url, first-seen and last-checked times, keeps superseded versions beside the new one and supports --offline rebuilds, so every imported record traces to retained evidence.
- interface: Fetcher(delay, attempts, sleep, opener)(url) -> str; Cache(root).read/store(route, url, text, now, kept, keep_versions); load_page(route, cache, fetch/None, now)
- external: stdlib urllib, hashlib, json
- parameterise: Extract Fetcher and Cache with a configurable User-Agent and base URL; keep sha256/first-seen semantics and --offline.
- evidence: 47 adapter tests with fictional fixtures; 76 real race days fetched and rebuilt offline; documented cache semantics.

## nitksaa / csv-import-engine  [platform]  reuse=4 maturity=4 coupling=high effort=L
- name: Resumable CSV import engine with per-row transactions, provenance and reconciliation report
- paths: src/lib/csv/parse.ts, src/lib/csv/index.ts, src/lib/imports/process.ts, src/lib/imports/mapping.ts, src/lib/imports/conflicts.ts, src/lib/imports/fields.ts, src/lib/imports/file-rules.ts, src/lib/imports/report.ts, src/lib/imports/upload.ts, src/lib/imports/jobs.ts, src/server/actions/imports.ts, tests/unit/imports/
- summary: Encoding detection (UTF-8, BOM, UTF-16 LE/BE, windows-1252), delimiter sniffing, ragged rows, title rows above the header, duplicate headers and incremental iteration over papaparse batches; the engine runs as a background job, every row in its own transaction inside its own try/catch so one bad row cannot abort a 50,000-row import, outcomes matched/new/ambiguous/conflicting/errored, per-field provenance rows, conflicts recorded with both sides and never silently applied.
- interface: decodeCsv, inspectCsv, iterateCsvRows, countDataRows; processImport(runId); decodeMapping/mapRow; ROW_OUTCOMES.
- external: papaparse ^5.4.1, pg-boss job process-import
- parameterise: src/lib/csv is generic and reusable on its own (effort S). The engine in imports/ is welded to the alumnus roster, identity scorer and Vaave read-only rule; extract the row-transaction + outcome + provenance skeleton.
- evidence: tests/unit/imports (5 files), e2e acceptance/import-dedupe.spec.ts, 50,000-row perf suite. Open: report undercounts ambiguous rows that create records (D16), absorb path writes no merge_log (D17).

## nitksaa / csv-import-mapping-wizard-ui  [experience]  reuse=4 maturity=4 coupling=medium effort=L
- name: CSV column-mapping wizard UI
- paths: src/components/imports/mapping-screen.tsx, src/components/imports/upload-form.tsx, src/components/imports/conflict-fields.tsx, src/components/imports/report.tsx
- summary: Upload then map columns with sample rows shown under each header, a batch-year basis panel, conflict-field picker and a run report. Domain field list is hard-wired.
- interface: <MappingScreen headers samples targets onSubmit/>
- external: 
- parameterise: Target fields and validators become props.
- evidence: tests/unit/imports covers the mapping engine and parser, not the screen

## stridez / ingestion-adapter-pipeline  [platform]  reuse=4 maturity=4 coupling=high effort=L
- name: Source-adapter ingestion pipeline with SLA run records and manual fallback
- paths: src/lib/ingestion/types.ts, src/lib/ingestion/pipeline.ts, src/lib/ingestion/parse.ts, src/lib/ingestion/raw-shape.ts, src/lib/ingestion/adapters/index.ts, src/lib/ingestion/write.ts, src/lib/ingestion/manual.ts, src/lib/ingestion/amend.ts, scripts/ingest.ts, src/app/api/ops/ingest/route.ts, tests/ingestion/pipeline.test.ts, tests/ingestion/adapters.test.ts, tests/ingestion/parse.test.ts, tests/ingestion/manual.test.ts, tests/ingestion/amend.test.ts
- summary: A ClubAdapter contract (fetch, parse, fingerprint, a declared shape, alternateShapes, quirks) driven by runIngestion in a fixed order: fetch, fingerprint, drift check, idempotency by payload checksum, parse, resolve entities, write, provenance, cache invalidation, with an ingestion_runs row measuring the 15-minute p95 SLA. Per-source kill flags (ingest_<club>), a manual-entry console that arms when a source fails, amendments that archive the old version first, and a CLI with --simulate-outage for outage drills. Adapters here read fixtures/clubs/*.json and make no HTTP calls.
- interface: interface ClubAdapter; FR2_SLA_MS; ensureSource; isManualEntryArmed; armedSources; runIngestion; runAllIngestions; scripts/ingest.ts --simulate-outage; POST /api/ops/ingest.
- external: env: none (adapters read fixtures); flags ingest_<club>
- parameterise: Split the generic runner (fetch, fingerprint, idempotency, run record, SLA, kill switch) from racing write.ts (791 lines); add an HTTP fetcher with politeness, retries and robots handling, which this repo does not need and so does not have.
- evidence: tests/ingestion: pipeline (13), adapters (21), parse (31), manual (10), amend (11), resilience (7), ops (18).

## stridez / source-drift-snapshots-alerts  [platform]  reuse=4 maturity=4 coupling=medium effort=M
- name: Structural drift detection, last-good snapshots and ops alerts
- paths: src/lib/ingestion/drift.ts, src/lib/ingestion/snapshot.ts, src/lib/ingestion/alerts.ts, tests/ingestion/resilience.test.ts
- summary: fingerprintPayload hashes the structural path set of a payload and detectDrift compares asymmetrically (a missing required path or an unknown path is drift, values are invisible); accepted shapes are stored and an ops user can acceptShape; the last good payload is kept in source_snapshots and served with its fetchedAt so the UI can show a staleness banner; raiseAlert keeps a 200-entry in-process ring buffer.
- interface: fingerprintPayload; contractHash; detectDrift; snapshotKey; putSnapshot; getLastGood; getLastGoodForKind; serveLastGood; listSnapshots; getAcceptedShape; acceptShape; raiseAlert; recentAlerts; alertsForSource; clearAlerts.
- external: 
- parameterise: Make the shape contract a generic JSON-schema-like fingerprint, send alerts to a real channel (Slack, email) instead of a ring buffer.
- evidence: tests/ingestion/resilience.test.ts (7) and tests/ingestion/pipeline.test.ts.

## tcktng / polite-scraper-framework  [platform]  reuse=4 maturity=4 coupling=medium effort=L
- name: Robots-respecting, identified web scraper with adapters and JSON-LD first
- paths: src/lib/scrape/fetch.ts, src/lib/scrape/adapters/, src/lib/scrape/jsonld.ts, src/lib/scrape/normalise.ts, src/lib/scrape/text.ts, src/lib/scrape/past.ts, src/lib/scrape/platforms.ts, src/lib/scrape/types.ts, src/lib/scrape/sources.ts
- summary: Fetch layer with an honest bot identity, robots.txt parser/cache, per-host pacing and bot-wall detection that never disguises or works around a block, plus listing, sitemap, JSON-feed and social (official API) adapters and a Schema.org JSON-LD extractor that needs no AI.
- interface: fetch.ts: EventsNearbyBot/2.0 user agent, robots cache (1 h TTL), 600 ms per-host pacing, bot-wall regex, SourceBlockedError. adapters/{listing,sitemap,feed,social}.ts. jsonld.ts main extraction path. sources.ts: 20 built-in sources (more: platform.md)
- external: REDDIT_CLIENT_ID, REDDIT_CLIENT_SECRET, META_GRAPH_TOKEN, INSTAGRAM_BUSINESS_ID, META_GRAPH_VERSION, DISCOVERY_DETAIL_BUDGET
- parameterise: ScrapedEvent type (generalise to a record schema), source list, bot name. The ethics rules (identify, obey robots, no disguise, no bypass) should stay as hard defaults.
- evidence: Suites test-scrape-parse, test-discovery, test-discovery-feed, test-discovery-past, test-discovery-pipeline (more: platform.md)

## content-machine / scraping-trend-ingestion  [platform]  reuse=3 maturity=4 coupling=medium effort=M
- name: Scraping and trend ingestion (Apify, RSS, Reddit)
- paths: tools/lib_apify_scrapers.py, tools/lib_trend_radar.py, tools/lib_rss_curation.py, tools/lib_competitors.py, tools/lib_mentions.py, tools/api_competitors.py, tools/api_mentions.py, tools/api_rss.py, tools/fetch_seo_insights.py
- summary: Apify over plain REST (no SDK) covering 11 platforms through 18 actors; a three-tier trend radar (RSS, Reddit anonymous JSON/RSS via feedparser, Apify); RSS curation with rss_sources/rss_items; competitor posts and benchmarks; brand mentions.
- interface: Scraper functions returning normalised post/item dicts; REST routers per feature.
- external: env: APIFY_API_TOKEN, feedparser, requests, beautifulsoup4
- parameterise: Actor table and platform list; item schema.
- evidence: Tests: test_rss_curation, test_competitors, test_competitor_scrape_alert, test_competitor_benchmark, test_mentions, test_apify_color_ssrf. Gotchas: actors drift as vendors change input schemas; a failed scrape raises an alert instead of silently returning empty; read by docstring only.

## ecom / playwright-stealth-apify-fetch  [platform]  reuse=4 maturity=3 coupling=low effort=M
- name: Stealth Playwright page fetch with Cloudflare wait and Apify Actor fallback
- paths: scrapers/base.py:171-304, scrapers/__init__.py:63-130
- summary: Headless Chromium with automation-flag patching and playwright-stealth, challenge-title detection and wait, then Apify playwright-scraper Actor with residential proxy, then an honest Turnstile error; also an Apify proxy helper for robu.in.
- interface: BaseScraper._get_page_html(url, timeout=30000) -> html or RuntimeError; __playwright_fetch; __apify_fetch(url, api_key); scrapers/robu._apify_proxies()
- external: playwright, playwright-stealth, apify-client, env: APIFY_API_KEY, APIFY_API_TOKEN, PLAYWRIGHT_BROWSERS_PATH
- parameterise: Challenge phrases, timeouts, proxy provider, one env var name (base.py and robu.py disagree), shared browser with per-job contexts, ignore_https_errors, non-root sandboxed Chromium
- evidence: No tests. Cloudflare challenge handling and the Turnstile admission are recorded in code; a new browser is launched per fetch.

## gmblr / source-rights-register-authorisation-gate  [platform]  reuse=4 maturity=3 coupling=low effort=S
- name: Source-rights register and refuse-without-authorisation ingestion gate
- paths: docs/product/source-register.md, docs/product/source-permission-request.md, docs/runbooks/mysore-race-club.md, scripts/fetch_mysore.py
- summary: A register of every data source (access method, fields, retention and redistribution rights, owner, status) plus a draft permission-request letter, enforced in code: the adapter refuses to write any file unless --authorisation names the permission, records that reference in the output note, and the register distinguishes an operator attestation from written permission.
- interface: --authorisation '<reference>' required by fetch_mysore.py, race_day.py; register table columns: Source, Access method, Fields, Update frequency, Retention rights, Redistribution rights, Contact owner, Status
- external: none (documents plus an argparse flag)
- parameterise: Lift the register and letter into a Foundry template; make the gate a shared CLI helper.
- evidence: Used for five fetches and 76 backfilled days; only an operator attestation is on file, so launch is documented as blocked on written permission.

## mrko / portfolio-ingest-pipeline  [platform]  reuse=4 maturity=3 coupling=medium effort=M
- name: URL to enriched portfolio project ingest (scrape, screenshot, LLM)
- paths: agency-os/src/lib/portfolio-ingest.ts, agency-os/src/app/api/portfolio/ingest/route.ts, agency-os/src/app/api/public/og/route.ts
- summary: ingestUrl fetches HTML metadata, builds a ScreenshotOne thumbnail, asks the LLM for title, description, project type, service type and tags, and flags needs_review without AI; human review before save.
- interface: ingestUrl(sourceUrl): Promise<EnrichedProject>; POST /api/portfolio/ingest; POST /api/public/og {url}.
- external: cheerio, SCREENSHOTONE_API_KEY, BLACKBOX_API_KEY
- parameterise: Type enums, prompt, screenshot provider, object storage for screenshots.
- evidence: 259-line module; thumbnail URL embeds the API key and is persisted; public/og is unauthenticated; Claude naming leftovers.

## planet-group / event-scraper-engine  [platform]  reuse=4 maturity=3 coupling=medium effort=M
- name: Multi-source event ingester: JSON-LD, iCal, RSS, curated recurring, dedupe and prune
- paths: tools/scraper.mjs, tools/events.mjs, cities/<id>/sources.json, cities/<id>/scraper-status.json
- summary: Driven by per-tenant sources.json: JSON-LD Event extraction from any page (AllEvents, Townscript, custom jsonld_pages; walks @graph), an iCal VEVENT parser (line unfolding, default +05:30), RSS/Atom items, and curated weekly recurring fixtures materialised for the next 45 days (max 2 per fixture). Gotchas: A code comment promises to keep prior events when all feeds fail but the code starts from manual events only, so a network blip drops every previously scraped event (only recurring and manual survive).
- interface: node tools/scraper.mjs <cityId>; sources.json {scrapers:{allevents,townscript,rss_feeds[],ical_feeds[],jsonld_pages[],curated_recurring[]}, curated_venues[], rules:{dropPastEvents,maxDaysAhead,dedupeThreshold}}; writes events.json and scraper-status.json.
- external: Node >=20 global fetch, no npm deps, User-Agent CityOS-EventEngine/2.0 with repo URL
- parameterise: Source adapters as a plugin list; timezone, currency and country from tenant config; replace the regex classifier with a taxonomy config or an LLM call; add retry/backoff, robots check and a real carry-over of prior events; vendor-neutral Event schema.
- evidence: scraper-status.json committed for six tenants with real run data; run daily by CI. Tests: none

## stridez / entity-resolution-queue  [platform]  reuse=3 maturity=4 coupling=high effort=L
- name: Entity resolution with confidence thresholds and a human queue
- paths: src/lib/canon/resolve.ts, src/lib/canon/queue.ts, src/lib/canon/names.ts, src/lib/canon/upsert.ts, src/lib/canon/index.ts, src/app/ops/resolution-queue, src/app/api/ops/queue/route.ts, tests/canon/resolve.test.ts, tests/canon/names.test.ts, tests/canon/upsert.test.ts
- summary: Scores candidates for horses, people and courses, auto-resolves only at AUTO_RESOLVE_CONFIDENCE 0.86 with an AMBIGUITY_MARGIN of 0.08, never auto-creates an entity (FR-3), and instead writes a resolution_queue item that a human settles with one of three verbs (resolve, create, reject), all audited.
- interface: AUTO_RESOLVE_CONFIDENCE; AMBIGUITY_MARGIN; CANDIDATE_FLOOR; MAX_CANDIDATES; scoreHorseCandidate; scorePersonCandidate; decide; resolveHorse; resolvePerson; resolveCourse; listResolutionQueue; getQueueItem; queueDepthBySource; openQueueDepth; resolveQueueItem; createEntityForQueueItem; rejectQueueItem.
- external: 
- parameterise: Generalise to a pluggable scorer per entity type; only the queue, the thresholds and the audit pattern carry over.
- evidence: tests/canon: resolve, names, upsert (3 files).

## tcktng / discovery-review-queue-and-ingest  [platform]  reuse=3 maturity=4 coupling=high effort=L
- name: Ingest, dedupe, human review queue, push API and housekeeping for scraped records
- paths: src/lib/scrape/ingest.ts, src/lib/scrape/approve.ts, src/lib/scrape/run.ts, src/lib/scrape/housekeeping.ts, src/lib/scrape/claims.ts, src/lib/scrape/contacts.ts, src/lib/scrape/contact-job.ts, src/lib/scrape/queue.ts, src/lib/scrape/enrich.ts
- summary: Review-queue pipeline: city gate, fingerprint dedupe that merges alternate links and never overwrites admin edits, auto-rejected markers, completeness score, admin approve/publish, claim flow for the listed organizer, a push ingest API with a shared key, backoff, stale-run recovery and a past-event purge (more: platform.md)
- interface: ingest.ts: resolveCity, AUTO='auto:', NOT_AUTO_REJECTED, notOverWhere, IngestCounts. approve.ts: readyWhere. run.ts: backoff, STALE_RUN_MS 15 min, AUTO_APPROVE_QUALITY 85 (auto-approve is off by default), DISCOVERY_ENABLED (more: platform.md)
- external: DISCOVERY_ENABLED, DISCOVERY_AI_BUDGET, DISCOVERY_ENRICH_CALLS, DISCOVERY_AI_MODEL, INGEST_API_KEY, ANTHROPIC_API_KEY
- parameterise: ImportedEvent to a generic ImportedRecord, the city gate, quality score, claim flow wording. The first sweep after deploy purges a backlog, so preview it.
- evidence: Suites test-discovery-pipeline, test-admin-import, test-admin-import-limits, test-admin-import-publish (more: platform.md)

## web-dashboard / bounded-site-crawl  [platform]  reuse=3 maturity=4 coupling=medium effort=M
- name: Bounded same-site crawler with cross-page findings
- paths: src/collectors/crawl.js
- summary: A 30-page, depth-3, 4-concurrent crawl honouring robots.txt as Googlebot, producing findings only visible across pages (broken links, duplicate titles, orphan pages, redirect chains), reading server HTML only.
- interface: Crawl function and finding derivation called weekly from runner.js
- external: CRAWL_MAX_PAGES, CRAWL_MAX_DEPTH, CRAWL_CONCURRENCY, CRAWL_PAGE_TIMEOUT_MS, CRAWL_MAX_PAGE_BYTES, SITE_CRAWL_*
- parameterise: User-agent string and limits.
- evidence: About 20 smoke titles on crawl and robots.

## assetbot / playwright-cookie-session-downloader  [platform]  reuse=3 maturity=3 coupling=medium effort=M
- name: Playwright logged-in-session downloader (cookie injection, download capture, signed-URL fallback)
- paths: assetbot.py
- summary: EnvatoDownloader (lines 134-326): launches headful Chromium with injected cookies, navigates to the item page, clicks Download through role/text selectors, clicks through the licence modal, and captures the file either as a native browser download or by intercepting the signed CDN URL that the page requests (then fetching it with requests). Raises an actionable error naming expired or IP-bound cookies when neither path yields a file.
- interface: EnvatoDownloader().download(url, out_dir) -> (Path, title); extract_slug(url) via r'elements\.envato\.com/(?:[^/]+/)*([^/?#]+)$'; _load_json_cookies(); _click_through_download(page) -> Path / None. Launch: pw.chromium.launch(headless=False, args=['--no-sandbox','--disable-setuid-sandbox','--disable-blink-features=AutomationControlled']); context UA Chrome/120 Linux, viewport 1920x1080, ignore_htt…
- external: playwright==1.50.0 (chromium via 'playwright install --with-deps chromium'), requests, xvfb, cookies/envato.json (secret, gitignored)
- parameterise: Extract a SiteProfile (url regex, download button selectors, modal labels, CDN host substrings, cookie file, UA) so the flow serves any cookie-gated portal (vendor invoices, stock sites you own accounts on); prefer Playwright storage_state over a hand-converted cookie list; wrap the browser in try/finally; capture a screenshot and HTML on failure into a debug dir; add a login-page detector that r…
- evidence: Deployed; README and docstrings record the IP-binding, cookie-expiry and Cloudflare findings; selectors deliberately text/role-based; no tests, no screenshot or trace capture on failure.

## assetbot / browser-cookie-export-to-playwright-converter  [platform]  reuse=3 maturity=3 coupling=low effort=S
- name: Browser cookie export (EditThisCookie JSON) to Playwright cookie converter
- paths: assetbot.py, /home/user/nikhil-furtado/oc/assetbot.py
- summary: EnvatoDownloader._load_json_cookies (lines 158-203) normalises a cookie export for Playwright add_cookies: maps sameSite (lax/strict/none/no_restriction/unspecified) to Lax/Strict/None, defaults path to '/', secure to True and httpOnly to False, maps expirationDate to an integer expires (-1 for session cookies), and drops the id field Playwright rejects. The oc variant instead reduces the export to a {name: value} dict for requests and opens the file with encoding utf-8-sig to tolerate a BOM.
- interface: _load_json_cookies() -> list[dict] with keys name, value, domain, path, secure, httpOnly, sameSite, expires. _VALID_SAME_SITE = {'strict':'Strict','lax':'Lax','none':'None'} (line 43). oc: load_cookies(path) -> {name: value}.
- external: cookies/envato.json path (gitignored), EditThisCookie Chrome extension (export source)
- parameterise: Make it a pure function convert_cookie_export(raw: list[dict]) -> list[PlaywrightCookie] with the file path supplied by the caller (currently Path('cookies') relative to the working directory); also accept Netscape cookies.txt (.gitignore already ignores cookies/*.txt, which suggests that format was considered); output Playwright storage_state; report the earliest expiry so /status can warn befor…
- evidence: Docstring documents the two format problems found in practice (sameSite casing, id field); used on every Envato download; no tests.

## cohost / listing-url-importer  [platform]  reuse=3 maturity=3 coupling=medium effort=M
- name: Listing URL importer with allow-list and opt-in headless fallback
- paths: app/api/properties/import-url/route.ts, lib/host-input/import-guard.ts, lib/host-input/import-fields.ts, lib/host-input/slots.ts
- summary: Fetches a public listing page through safeGetText with an OTA host allow-list (a security list) checked on the first URL and every redirect, optionally falls back to playwright-core for client-rendered pages (opt-in, every request held to the allow-list, per-request abort), bounded by createSlots (MAX_CONCURRENT_IMPORTS) and 20 requests per 10 min.
- interface: route POST; isUrlAllowed predicate; createSlots(); import-fields parsers.
- external: playwright-core@1.61.1, env PLAYWRIGHT_BROWSERS_PATH, env PLAYWRIGHT_CHROMIUM_PATH
- parameterise: Allow-list hosts and per-site field extractors.
- evidence: Tests: misc-import-guard, misc-import-fields, misc-import-safe-fetch, misc-slots.

## ecom / scraper-core-product-model  [platform]  reuse=3 maturity=3 coupling=medium effort=M
- name: Product model, scraper base class, text utilities and platform registry
- paths: scrapers/base.py:1-168, scrapers/__init__.py
- summary: Product dataclass (url, title, brand, price, descriptions, tags, images, specs, slug, sku, category, platform, scraped_at), abstract BaseScraper, html_to_text, absolutize for protocol/root-relative asset URLs, breadcrumb category extraction, and get_scraper/_detect registry (host override, Shopify .json probe, HTML fingerprints, Playwright for Cloudflare).
- interface: Product(...).finalize()/to_dict(); BaseScraper.scrape(url) -> Product; html_to_text(markup); absolutize(src, page_url); extract_breadcrumb_category(soup); get_scraper(url)
- external: requests, beautifulsoup4, lxml
- parameterise: Pluggable output schema, declarative (matcher, scraper) registry, UA/timeouts, drop to_row coupling to db.DEFAULT_FIELDS
- evidence: No tests. Bugs found: host.lstrip('www.') strips characters (verified), to_dict truncates descriptions to 300 chars (also feeds API and client CSV), _detect fetches the page that the scraper then fetches again.

## ecom / structured-data-product-extractor  [platform]  reuse=3 maturity=3 coupling=medium effort=M
- name: JSON-LD / OpenGraph / selector-ladder product extractor
- paths: scrapers/generic.py, scrapers/base.py:91-168
- summary: GenericScraper._parse tries JSON-LD (@graph, offers list, brand dict or string, image variants), OpenGraph and product:* meta, then ordered CSS selector lists for title, price, descriptions, images (with noise filter), specs from ul/table/dl, SKU, category via breadcrumbs, meta and a Zoho Commerce API lookup.
- interface: GenericScraper().scrape(url) / _parse(url, soup) -> Product; class attributes TITLE_SELECTORS, PRICE_SELECTORS, DESC_SELECTORS, IMAGE_SELECTORS, _IMAGE_NOISE
- external: beautifulsoup4, lxml, requests
- parameterise: Selector lists as config, output model, currency formatting; de-duplicate the JSON-LD block copied into about six scrapers
- evidence: No tests, no recorded-HTML fixtures. Image-noise regex and absolutize fix are recorded production lessons.

## ecom / ecommerce-platform-scrapers  [platform]  reuse=3 maturity=3 coupling=high effort=L
- name: Per-platform scrapers (Shopify, WooCommerce, OpenCart, Magento, PrestaShop, BigCommerce, Robu.in, IndianRoboStore)
- paths: scrapers/shopify.py, scrapers/woocommerce.py, scrapers/opencart.py, scrapers/magento.py, scrapers/prestashop.py, scrapers/bigcommerce.py, scrapers/robu.py, scrapers/indianrobostore.py, scrapers/__init__.py:23-60
- summary: One class per engine following API-or-JSON first, HTML parse second, Playwright last: Shopify .json plus /meta.json currency, WooCommerce Store API enrichment, BigCommerce Storefront GraphQL, Robu GraphQL with Apify proxy retry, IndianRoboStore regex over Next.js RSC payload.
- interface: XScraper().scrape(url) -> Product for each class; platform detection via _platform_from_html substring signatures
- external: requests, beautifulsoup4, env: APIFY_API_TOKEN (Robu)
- parameterise: Selectors, endpoint templates and platform signatures as data; single-store scrapers are one-offs
- evidence: No tests. Bugs: OpenCart scraper strips the query string (breaks index.php?route=product/product&product_id=N, verified); Robu stub product is billed as a success; unbounded process-local currency cache; substring fingerprints.

## ecom / category-crawler  [platform]  reuse=3 maturity=3 coupling=medium effort=M
- name: Category / collection page crawler with pagination
- paths: scrapers/category.py
- summary: Discovers product URLs from a category page: Shopify collection products.json pagination, WooCommerce listing selectors and /page/N/, OpenCart route=product/product links, generic same-domain product-path heuristics, Playwright fallback with next-link following, capped at 50 pages and de-duplicated.
- interface: CategoryCrawler().get_product_urls(url) -> list[str]; _MAX_PAGES = 50
- external: requests, beautifulsoup4, playwright
- parameterise: Page cap, per-job URL cap (none; up to 12,500 Shopify URLs), host overrides, selectors; meter or limit discovery
- evidence: No tests. Discovery is unmetered and runs before the first job heartbeat; lstrip('www.') bug; excludes URLs whose query contains category or filter.

## planet-group / discovery-inbox-queue  [platform]  reuse=3 maturity=3 coupling=medium effort=S
- name: Wikipedia topic-gap finder feeding an editorial inbox
- paths: tools/discover.mjs, apps/dashboard/src/app/api/cities/[id]/inbox/route.ts, cities/<id>/inbox.json
- summary: Runs four Wikipedia search queries per tenant (heritage landmarks, notable people, economy and industries, cuisine), drops hits already covered by an existing guide or registry slug or previously dismissed, and writes up to 40 leads {id, title, summary, source, sourceUrl, suggestedKind, registryKey?, status:'new', discoveredAt} to inbox.json. The dashboard converts a lead into a draft guide or draft registry entry, or dismisses it (dismissed ids are remembered). Gotchas: Keyword search yields noise; no relevance score or LLM triage. Offline failures are swallowed silently. Conversion pre-fill…
- interface: node tools/discover.mjs <cityId>; GET/POST/DELETE /api/cities/{id}/inbox.
- external: Wikipedia Action API (no key), fetch
- parameterise: Query templates and registry mapping per tenant; swap the source (news, RSS, Search Console queries); add scoring.
- evidence: inbox.json populated 2026-12-11 for goa (21 leads) and kochi (20). Tests: none

## web-dashboard / places-budgeted-sweep  [platform]  reuse=3 maturity=3 coupling=medium effort=M
- name: Google Places prospecting sweep with budget, cursor and debt list
- paths: src/collectors/places.js, src/prospect.js, src/discovery.js, src/collectors/contacts.js
- summary: Weekly (off by default, never on boot) sweep that counts request attempts against a budget, persists a resumable cursor before auditing, keeps a debt list, stops on the first request if the key is bad or the API is not enabled, and skips or silences closed businesses.
- interface: Sweep entry points called from the prospect job
- external: PLACES_API_KEY, PLACES_API_URL
- parameterise: Query model and the lead record shape.
- evidence: About 7 smoke titles on Places.

## assetbot / downloader-registry-url-router  [platform]  reuse=4 maturity=2 coupling=medium effort=S
- name: Downloader contract and URL-to-platform router
- paths: assetbot.py
- summary: The implicit plug-in contract of the bot: every source is a class with download(url, out_dir) -> (Path, title), selected by anchored regexes in detect_platform(url) ('freepik' for freepik.com and magnific.ai/.com, 'envato' for elements.envato.com), instantiated once as module singletons, dispatched by an if/else in handle_message, with the first http(s) URL pulled out of the message text. Foundry should formalise it as a registry. Lines 365-393, 499-523.
- interface: detect_platform(url) -> 'freepik' / 'envato' / None; _freepik = FreepikDownloader(); _envato = EnvatoDownloader(); URL extraction: re.search(r'https?://\S+', text) then .rstrip('.,)>'); unsupported URL reply 'Unsupported URL. Send a Freepik or Envato Elements link.'
- external: 
- parameterise: Define a Downloader protocol (name, url_patterns, requires_credentials, download() -> DownloadResult(path, title, size, mime), status() for /status); register instances in a list; per-downloader timeout and concurrency limit (semaphore); a progress callback for status-message updates; generate the 'Supported URLs' help text from the registry.
- evidence: Two working implementations share the signature in production; the routing is plain if/else, not a registry; no tests.

## mrko / apify-run-poll-scraper  [platform]  reuse=4 maturity=2 coupling=low effort=S
- name: Apify actor run start and poll for business scraping
- paths: agency-os/src/app/api/outbound/scrape/route.ts
- summary: POST starts an Apify run for cities/category/limit and returns runId; GET ?runId= polls status and maps results; client polls every 4 s.
- interface: POST /api/outbound/scrape {cities,category,limit}; GET /api/outbound/scrape?runId=.
- external: APIFY_API_TOKEN, Apify REST
- parameterise: Actor id and input mapping, webhook completion instead of polling, auth, server-side quotas.
- evidence: Unauthenticated (spends Apify credit); token in query string; daily limit enforced only in the browser.

## rolo / qr-vcard-mecard-parser  [platform]  reuse=3 maturity=2 coupling=low effort=S
- name: QR scanner with vCard / MeCard / URL / text classification
- paths: lib/features/scanner/presentation/qr_scanner_screen.dart
- summary: mobile_scanner controller (DetectionSpeed.noDuplicates, back camera, one-shot guard). Classifies payload: vCard (FN, EMAIL*, TEL*, ORG, TITLE, URL* line prefixes), MeCard (N, TEL, EMAIL, ORG split on ';'), http(s) URL, plain text; returns a map to the caller via Navigator.pop.
- interface: Navigator result Map {type: vcard/mecard/url/text, name?, email?, phone?, company?, title?, website?, url?, text?}.
- external: mobile_scanner 7.2.0, ProGuard keep for com.google.zxing
- parameterise: Extract parsers into pure functions with unit tests (vCard line unfolding, escapes, N: structured name, multiple TEL/EMAIL; MeCard 'Last,First' names). GOTCHAS: only the first matching line wins for each field; CRLF handled only by trim().
- evidence: Screen is reachable from the scanner. Parsing lives inside widget state. No tests. Tests: None.

## web-design / event-scraping-engine-blueprint  [platform]  reuse=5 maturity=1 coupling=low effort=L
- name: Event scraping engine blueprint (documented only)
- paths: gemini.md, task_plan.md, findings.md, progress.md
- summary: Spec for a multi-city event pipeline: tiered adapters, raw harvest, claims, normaliser, Jaccard dedup, confidence gate (0.85 / 0.50) and AI-distribution outputs; code is absent from this repo.
- interface: config/cities/{city}.json profiles; events.json v2.0.0 {events:[...]}.
- external: 
- parameterise: City profile, adapters, venue alias dictionary, thresholds.
- evidence: Spec in gemini.md lines 3744-4103; documented result 121 events across 3 cities is unverifiable here; no code or tests.

## mrko / outbound-lead-pipeline  [platform]  reuse=2 maturity=2 coupling=high effort=L
- name: Browser-driven outbound lead pipeline (scrape, enrich, propose, outreach)
- paths: agency-os/src/app/(dashboard)/dashboard/leads/outbound-tab.tsx, agency-os/src/app/(dashboard)/dashboard/leads/page.tsx, agency-os/src/app/api/outbound, agency-os/src/app/api/inbound
- summary: 1,230-line wizard plus autopilot bar, review queue and outreach actions; state in localStorage outbound-leads-v2; nothing runs without an open tab.
- interface: Leads page Outbound tab; routes under /api/outbound/*.
- external: APIFY_API_TOKEN, BLACKBOX_API_KEY, SMTP_*, AISENSY_API_KEY
- parameterise: Verticals, geography, services, pricing, sender; move orchestration to a server job.
- evidence: Hard-coded service catalogue, cities and categories; only the pipeline shape is reusable.

## assetbot / envato-browserless-signed-url-download  [platform]  reuse=2 maturity=1 coupling=high effort=M
- name: Browserless Envato download via internal download.data endpoint (prototype)
- paths: /home/user/nikhil-furtado/oc/assetbot.py
- summary: The oc prototype's Envato path without a browser: look up itemUuid from https://elements.envato.com/api/v1/items/{id}.json, then POST form data itemUuid and itemType to https://app.envato.com/download.data once per candidate item type (13 guesses) with the exported cookies until a response contains an envatousercontent.com signed URL, then stream it to /tmp with a MAX_FILE_MB cap. Lighter than Playwright but depends on undocumented internal endpoints and brute-forces the item type.
- interface: envato_item_uuid(item_id) -> str; envato_download(url, cookies_path, max_mb) -> (tmp_path, filename); ENVATO_ITEM_RE = r'https?://(?:www\.)?elements\.envato\.com/[^\s/]+-([A-Z0-9]{6,})'; candidate_types = video-templates, wordpress, graphics, presentation-templates, fonts, photos, stock-video, music, sound-effects, add-ons, web-templates, cms-templates, 3d.
- external: requests==2.32.3, ENVATO_COOKIES_JSON, MAX_FILE_MB, TELEGRAM_BOT_TOKEN, ALLOWED_CHAT_IDS
- parameterise: Keep only as a documented alternative strategy ('HTTP first, browser fallback'); the endpoint, form fields and type list are Envato specific. If revived, derive itemType from the item page instead of guessing, add retries, and use asyncio.to_thread as already done.
- evidence: Only in the oc prototype, whose assetbot.py is a shell installer (mkdir, cat > requirements.txt, cat > assetbot.py <<'PY') that is not valid Python as stored and has a mis-indented reply line; its own text says Freepik is 'not wired yet (Envato live)'; the main repo later chose Playwright instead.
