# content-seo-marketing  (94 modules in 18 repos)

Each entry: repo / module id, scores, source paths, summary, interface, external deps, what to parameterise.

## cohost / seo-jsonld-sitemap-kit  [experience]  reuse=5 maturity=5 coupling=low effort=S
- name: JSON-LD escaping, sitemap, robots and llms.txt
- paths: lib/json-ld.ts, app/sitemap.ts, app/robots.ts, public/llms.txt, lib/public-site/site-url.ts, lib/public-site/sitemap-limits.ts
- summary: jsonLdScript() serialises structured data safely for <script> tags (escapes <, >, &, U+2028/9 so a guest review cannot break out); sitemap and robots routes with listing caps; llms.txt for AI crawlers. Used for Organization, SoftwareApplication, FAQPage, BlogPosting and BreadcrumbList schemas.
- interface: jsonLdScript(data: unknown): string; sitemap(), robots() route handlers
- external: 
- parameterise: Site URL, indexable route list, schema publisher details.
- evidence: Security-motivated and tested: public-seo-wiring.test.ts, public-sitemap-limits.test.ts, public-site-url.test.ts.

## gmblr / public-static-page-kit-inline-css  [experience]  reuse=5 maturity=5 coupling=low effort=S
- name: Static public pages with inline CSS (about/privacy, 404, boot, noscript)
- paths: public/about.html, public/404.html, index.html:41-77, server.mjs:84-100, server.mjs:228-240, public/robots.txt, public/sitemap.xml, public/.well-known/security.txt
- summary: Zero-JS pages whose CSS is inline so they work when everything else has failed: system-ui 18px/1.6, 44rem measure, TOC of 44px links, h2 sections with aria-labelledby, an outlined notice card, 56px button, comment-marker blocks (<!--origin-->, <!--contact-->) the server removes or fills from env vars, canonical link, CSP allowing the inline blocks by sha256. About page states exactly what is stored/sent and is checked against source by a test.
- interface: {{origin}}, {{contact}}, {{expires}} placeholders; data-page='about' marker
- external: 
- parameterise: Parameterise brand name, sections and legal copy; keep the test that compares claims to code; add Privacy/Terms variants.
- evidence: verify-server.mjs asserts the about page claims still match src/copy.ts and the code; launch-readiness 'Public pages' section.

## cohost / seo-metadata-kit  [platform]  reuse=5 maturity=4 coupling=low effort=S
- name: SEO and discovery kit: sitemap, robots, JSON-LD, share metadata, llms.txt
- paths: app/sitemap.ts, app/robots.ts, lib/json-ld.ts, lib/share-metadata.ts, lib/public-site/site-url.ts, lib/public-site/sitemap-limits.ts, lib/public-site/skip-link.ts, app/.well-known/security.txt/route.ts, public/llms.txt, public/manifest.json
- summary: Bounded sitemap (49,000 URL cap, DB blog posts plus static articles, demo excluded), robots with private-path disallows and named AI crawlers, JSON-LD serialiser that escapes <, >, & and U+2028/9, share-metadata builder, security.txt route, llms.txt, PWA manifest.
- interface: jsonLdScript(obj), buildShareMetadata(...), getPublicSiteUrl(), normalizeSiteUrl, sitemap and robots default exports.
- external: env NEXT_PUBLIC_APP_URL
- parameterise: Site URL default (https://www.hostivate.in), private-path list, AI crawler list, brand strings.
- evidence: Tests: public-seo-wiring, public-site-url, public-sitemap-limits, public-content.

## cohost / root-layout-font-metadata  [experience]  reuse=5 maturity=4 coupling=low effort=S
- name: Root layout: Inter font, metadata and viewport
- paths: app/layout.tsx, lib/site.ts
- summary: Inter via next/font/google (latin, display swap, preload, adjustFontFallback, variable --font-inter) applied as body className; title template '%s — Hostivate', OG/Twitter metadata, en_IN locale, viewport themeColor #E8441A, WebSite JSON-LD, skip link, preconnect to images.unsplash.com.
- interface: export metadata, viewport; RootLayout({children}); SITE_NAME, getAppUrl(), OPERATOR, CONTACT from lib/site.ts
- external: next/font/google
- parameterise: SITE_NAME, locale, font family, theme colour, JSON-LD publisher; wire the CSS variable into Tailwind; add a Devanagari subset if Hindi is needed.
- evidence: Production root layout; metadata and JSON-LD guarded by public-seo-wiring.test.ts. The --font-inter variable is declared but not mapped into tailwind fontFamily (unused).

## cohost / blog-article-engine  [experience]  reuse=5 maturity=4 coupling=medium effort=M
- name: Blog index and article template
- paths: app/blog/(index)/page.tsx, app/blog/(index)/loading.tsx, app/blog/[slug]/page.tsx, app/blog/error.tsx, lib/blog-articles.ts, lib/blog-articles-extra.ts, lib/public-site/blog-image.ts, lib/public-site/blog-slug.ts, components/marketing/BlogImagePlaceholder.tsx, app/admin/blog
- summary: Typed Article records (keyTakeaways, isoDate, etc.) rendered with breadcrumb, key-takeaways box, CTA aside, related guides, BlogPosting and BreadcrumbList JSON-LD and a brand-gradient image placeholder; admin blog editor for authoring.
- interface: Article interface; postImageUrl(), shareImageFor(); route /blog and /blog/[slug]
- external: 
- parameterise: Article store (file vs DB), brand placeholder, CTA copy.
- evidence: public-blog-route.test.ts, public-blog-image.test.ts, public-blog-slug.test.ts. The blog index has the repo's only loading.tsx and the blog has its own error.tsx.

## cohost / markdown-lite-renderer  [experience]  reuse=4 maturity=5 coupling=low effort=S
- name: Linear-time markdown-lite renderer
- paths: lib/public-site/inline-markup.ts, app/blog/[slug]/page.tsx
- summary: Zero-import tokeniser (tokenizeInline, stripInlineMarkup, headingId, matchHeadingLine, matchBulletLine, matchOrderedLine) with linear-time scanners instead of regexes, consumed by ArticleBody for headings, tables, blockquotes, lists and paragraphs.
- interface: tokenizeInline(text): InlineToken[]; headingId(text); match*Line(line)
- external: 
- parameterise: Extend token set; move ArticleBody out of the page file.
- evidence: public-inline-markup.test.ts, public-block-markup.test.ts, public-blog-route.test.ts; written to avoid regex backtracking (ReDoS).

## gmblr / site-meta-icons-and-share-card-generator  [experience]  reuse=4 maturity=5 coupling=low effort=S
- name: Site metadata, PWA manifest and icon/share-card generator
- paths: index.html:1-40, public/manifest.webmanifest, public/icon.svg, scripts/render-icons.mjs, public/og-image.png, public/apple-touch-icon.png, public/icon-192.png, public/icon-512.png, public/icon-maskable-512.png
- summary: Head metadata (theme-color, color-scheme light, description, canonical, og:*, twitter:card, og:image alt text, og:locale en_IN), a manifest with scope, standalone display, shortcuts (race desk, demo) and any/maskable icons, and a Playwright script that renders 192/512/maskable/apple icons from one SVG plus a 1200x630 share card using the embedded Manrope woff2 so output does not depend on installed fonts.
- interface: npm run icons; manifest shortcuts[]
- external: @playwright/test (chromium)
- parameterise: Accept brand config (name, colours, tagline) and a glyph SVG; add favicon.ico and splash images.
- evidence: Installability reported clean in Chrome (README); script is deterministic.

## gmblr / site-notice-and-copy-registry  [experience]  reuse=4 maturity=5 coupling=medium effort=S
- name: Shared site notice component and single-source copy constants
- paths: src/copy.ts, src/SiteNotice.tsx, src/notice.css
- summary: Five exported constants (tagline, 'not a betting service' statement, help-line notice, source notice, evidence summary) rendered by one <SiteNotice source/> section on every public screen and re-used by about.html; the CSS uses var() with fallbacks so it works in any shell. Overlaps the platform lens id compliance-copy-registry-with-claim-tests.
- interface: <SiteNotice source?/>; constants SITE_TAGLINE, NOT_A_BETTING_SERVICE, HELP_NOTICE, SOURCE_NOTICE, WHAT_WE_KNOW
- external: 
- parameterise: Turn into a typed copy registry per app with required-statements checklist (legal footer, helpline, data source).
- evidence: Tests assert the about page and screens match copy.ts; browser suite scans for advice vocabulary.

## harness / site-generator-engine  [experience]  reuse=4 maturity=5 coupling=medium effort=L
- name: Code-driven website generator (sections, personalities, plates, SEO)
- paths: server/site/, shared/site.ts, shared/siteSections.ts, server/brain/site/, docs/specs/websites.md
- summary: About 26k lines: 23 section kinds, 15 archetypes, 12 personalities, slot schema driving prompt, validation, WordPress patterns and Shopify schema; procedural SVG plates, seo, og card, favicon, font embedding, static and token targets. Code decides layout, CSS and SEO; the model fills text slots only (about 73% less output).
- interface: compile.ts, targets/static.ts, targets/tokensOut.ts, section renderers under server/site/sections/
- external: 
- parameterise: Decouple from the harness job and model-routing layer (server/brain/site/slots.ts).
- evidence: spec doc, 85 golden files under tests/site/golden, fixtures, variants/tokens/type tests

## harness / site-qa-tells-copy-lint  [experience]  reuse=4 maturity=5 coupling=low effort=M
- name: Anti-AI-tells and copy linter
- paths: server/site/qa/, server/brain/site/slots.ts, shared/pageChecks.ts, shared/deckChecks.ts
- summary: Tells ST01-ST17 (e.g. violet/blue gradient, small label over most headings, three equal cards, centred hero with two buttons, cream plus warm accent, pill buttons, fade-up everywhere, hedging copy) with weights; copy lint with BANNED phrases and HEDGES, no emoji or exclamation marks, headlines at most 8 words, claim lint for unsupported numbers and credentials.
- interface: qa/tells.ts, qa/copy.ts, qa/lint.ts, BANNED_PHRASES
- external: 
- parameterise: Make phrase lists and weights configurable per brand voice.
- evidence: golden and unit tests in tests/site; phrase lists maintained in code

## isw / seo-jsonld-sitemap-llms-ics  [experience]  reuse=5 maturity=4 coupling=medium effort=M
- name: SEO plumbing (JSON-LD, sitemap, robots, llms.txt, .ics, OG routes)
- paths: apps/site/src/components/ui/json-ld.tsx, apps/site/src/lib/llms.ts, apps/site/src/lib/calendar.ts, apps/site/app/sitemap.ts, apps/site/app/robots.ts, apps/site/app/llms.txt/route.ts, apps/site/app/llms-full.txt/route.ts, apps/site/app/editions/[slug]/calendar.ics/route.ts
- summary: JsonLd component with breadcrumbLd and faqLd (escapes '<'), sitemap and robots route handlers, an llms.txt and llms-full.txt for AI crawlers generated from content, and a per-edition calendar.ics download.
- interface: <JsonLd data/>, breadcrumbLd(base, trail), faqLd(items), llmsIndex(base), llmsFull(base), editionCalendarEvent(e), toIcs(ev), googleCalendarUrl(ev)
- external: next metadata routes
- parameterise: Site name, URL base and content sources.
- evidence: Public-pages e2e; README SEO notes.

## planet-group / seo-geo-endpoint-suite  [platform]  reuse=5 maturity=4 coupling=low effort=S
- name: Sitemaps, robots with AI-bot policy, llms.txt, llms-full.txt, RSS and search index as build-time endpoints
- paths: apps/site/src/pages/sitemap.xml.ts, apps/site/src/pages/registry-sitemap.xml.ts, apps/site/src/pages/robots.txt.ts, apps/site/src/pages/llms.txt.ts, apps/site/src/pages/llms-full.txt.ts, apps/site/src/pages/rss.xml.ts, apps/site/src/pages/search-index.json.ts, apps/site/src/pages/404.astro, apps/site/src/lib/city.ts (url, isPreview)
- summary: Seven machine-readable endpoints generated per tenant as Astro APIRoutes: sitemap.xml (static pages plus guides with per-guide lastmod), registry-sitemap.xml (five registry hubs plus every entity), robots.txt (preview tenants: Disallow /; live tenants: Allow plus explicit GPTBot, OAI-SearchBot, ClaudeBot, PerplexityBot, Google-Extended), llms.txt (link index with counts), llms-full.txt (guides with direct answers, FAQs, facts, directory), rss.xml (guides plus 15 events, RFC-822 dates, atom:self) and search-index.json. Meta robots flips to noindex,nofollow unless city.status is 'live'. Gotchas…
- interface: Astro APIRoute GET exports reading lib/city (city, guides(), events(), directory(), registry()) and lib/registries (REGISTRIES, load).
- external: astro ^5 (5.18.2 locked), marked ^14, gray-matter
- parameterise: Tenant config object for site URL and bot allow-list; collection registry instead of hard-coded registries; per-item lastmod; sitemap index for large sites.
- evidence: audit.mjs requires all 11 endpoints/assets and reports 11/11 for six tenants (score 100). Tests: audit.mjs endpoint check only

## stridez / seo-sitemap-robots-metadata  [platform]  reuse=5 maturity=4 coupling=low effort=S
- name: Sitemap, robots, manifest and root metadata from a brand config
- paths: src/app/sitemap.ts, src/app/robots.ts, src/app/manifest.ts, src/app/layout.tsx, tests/deployment/sitemap.test.ts
- summary: sitemap.ts is force-dynamic with a one-hour app cache and a bound on entries, robots.ts blocks the private surfaces, the manifest and root layout metadata resolve through BRAND and APP_URL.
- interface: Next metadata route files: sitemap(), robots(), manifest(); metadata in layout.tsx.
- external: env: APP_URL
- parameterise: Make the sitemap a list of providers each module registers; add JSON-LD helpers.
- evidence: tests/deployment/sitemap.test.ts (3 cases).

## tcktng / seo-structured-data-and-real-404s  [platform]  reuse=5 maturity=4 coupling=medium effort=M
- name: Structured data, sitemap/robots/llms.txt and gate layouts for real 404s
- paths: src/lib/structured-data.tsx, src/lib/route-gates.ts, src/lib/event-access.ts, src/app/sitemap.ts, src/app/robots.ts, src/app/llms.txt/route.ts, src/app/manifest.ts, src/app/events/[slug]/layout.tsx, src/app/events/city/[city]/layout.tsx
- summary: JSON-LD component that escapes script-breaking characters, sitemap/robots/llms.txt/manifest, and the layout-above-loading-boundary pattern that returns a true 404 status instead of a soft 404, with lookup tables matched on their own keys only.
- interface: structured-data.tsx: JsonLd({data}) (escapes <, >, &, U+2028, U+2029), orgSchema and event schemas (more: platform.md)
- external: NEXT_PUBLIC_APP_URL
- parameterise: The gated routes and their lookup sources.
- evidence: Suites test-route-gates (rules and folder shape; --http variant), test-seo-metadata, test-public-pages (more: platform.md)

## tcktng / legal-doc-renderer  [experience]  reuse=5 maturity=4 coupling=low effort=M
- name: Data-driven legal / FAQ document renderer
- paths: src/components/legal/LegalDoc.tsx, src/lib/legal-docs.ts, src/lib/legal.ts, src/app/help/page.tsx, src/app/accessibility/page.tsx
- summary: Block = string / {ul} / {ol} / {note, tone?} / {table} / {dl} / {node}; inline() parses **bold**, `code` and [label](href) with a safe scheme allowlist (/, mailto:, tel:, https:). Registry (LEGAL_DOCS, LEGAL_HUB) and legalEntity() / siteUrl() drive terms, privacy, refunds, accessibility and FAQ pages.
- interface: <LegalDoc doc />, LEGAL_DOCS, LEGAL_HUB, legalEntity(), LEGAL_UPDATED.
- external: 
- parameterise: Entity details, document list; add tests for link allowlist.
- evidence: Registry lists 14 documents plus the /legal hub (terms, privacy, cookies, refund-policy, fees, resale-policy, community-guidelines, copyright, security, data-rights, grievance, accessibility, organizer-terms, contact); also renders the help FAQ.

## web-design / seo-static-article-generator  [platform]  reuse=5 maturity=4 coupling=high effort=M
- name: Data-driven SEO/GEO article generator
- paths: tools/build_gap_articles.py, tools/gap_articles_data_1.py, tools/gap_articles_data_2.py, tools/verify_gap_articles.py
- summary: Generates static HTML articles from Python data with title (30-65) and description (70-165) validation and a JSON-LD @graph (WebSite, Organization/LocalBusiness, WebPage, BreadcrumbList, Article, FAQPage); updates search-index.json, sitemap.xml, llms.txt and guide counts.
- interface: python tools/build_gap_articles.py consuming gap_articles_data_*.py; outputs HTML, search-index.json, sitemap.xml, llms.txt.
- external: Python stdlib
- parameterise: Domain, brand/org/person, GA4 ID, HTML template, output dir, extensionless URL policy, data format (YAML/JSON), JSON-LD contact fields.
- evidence: Produced about 100 live pages on yogainmysore.com; built-in length validator plus verify_gap_articles.py; brand, domain and placeholder phone/email hard-coded.

## web-design / ai-crawler-feeds  [platform]  reuse=5 maturity=4 coupling=low effort=S
- name: AI crawler allowlist and llms.txt feeds
- paths: websites/mysore-yoga/robots.txt, websites/mysore-yoga/llms.txt, websites/mysore-yoga/llms-full.txt, websites/brev-theme/functions.php, websites/brev-theme/llms.txt
- summary: robots.txt allowing GPTBot, OAI-SearchBot, ChatGPT-User, ClaudeBot, PerplexityBot, Google-Extended, Google-CloudVertexBot, Applebot-Extended and CCBot, plus generated llms.txt/llms-full.txt and PHP /sitemap.xml and /llms.txt routes.
- interface: Static files and WordPress rewrite routes.
- external: 
- parameterise: Brand, sitemap source, bot list.
- evidence: Live in production; covered by the SEO audit gate; static robots.txt bypasses WP filter.

## web-design / seo-geo-head-kit  [experience]  reuse=5 maturity=4 coupling=low effort=M
- name: SEO, GEO and SXO head kit
- paths: websites/mysore-yoga/llms.txt, websites/mysore-yoga/llms-full.txt, websites/mysore-yoga/robots.txt, websites/mysore-yoga/sitemap.xml, websites/mysore-yoga/vercel.json, websites/brev-theme/llms.txt, architecture/mobile_first_interactive_seo_aeo.md, architecture/analytics_seo_sop.md, tools/optimize_seo_geo_sxo.py, tools/verify_seo_geo_sxo.py
- summary: Title 30-65 and description 70-165 gate, skip link, heading outline, Schema.org JSON-LD @graph, AI-crawler robots Allow rules, llms.txt and llms-full.txt, sitemap, extensionless canonical rule for Vercel cleanUrls, GA4 events.
- interface: Head template, robots and llms generators, verifier script.
- external: 
- parameterise: Site facts (name, address, sameAs) as config.
- evidence: Docs and files in production; the two tools scripts were identified by name only.

## cohost / blog-cms-markdown-lite  [platform]  reuse=4 maturity=4 coupling=low effort=M
- name: Blog CMS with linear-time markdown-lite
- paths: app/admin/blog, app/api/admin/blog/route.ts, app/blog, lib/public-site/inline-markup.ts, lib/public-site/links.ts, lib/public-site/blog-slug.ts, lib/public-site/blog-image.ts, prisma/schema.prisma
- summary: blog_posts table with an admin editor, public /blog and /blog/[slug] (force-dynamic so a 404 is never cached), and a linear-time inline markup tokenizer plus classifyHref that blocks javascript: links.
- interface: tokenizeInline, stripInlineMarkup, headingId, matchHeadingLine/BulletLine/OrderedLine, classifyHref, slug validators.
- external: 
- parameterise: Brand, categories, image hosts.
- evidence: Tests: public-inline-markup, public-blog-slug, public-blog-image, public-blog-route, public-block-markup.

## cohost / tool-page-shell-calculators  [experience]  reuse=4 maturity=4 coupling=low effort=M
- name: SEO tool-page shell and calculators
- paths: components/marketing/ToolPage.tsx, components/marketing/CalcSlider.tsx, components/marketing/CommissionCalculator.tsx, components/marketing/GstCalculator.tsx, components/marketing/OccupancyCalculator.tsx, app/tools/page.tsx, app/tools/commission-calculator/page.tsx, app/tools/gst-calculator/page.tsx, app/tools/occupancy-calculator/page.tsx
- summary: Lead-gen page template: kicker pill, h1, interactive calculator, details-based FAQ with FAQPage JSON-LD and related-tool cards. CalcSlider is a labelled range with aria-valuetext and a dark prop; CommissionCalculator has section and card variants.
- interface: <ToolPage title kicker intro path faqs related>{children}</ToolPage>; <CalcSlider label value min max step onChange display hint dark/>; <CommissionCalculator variant='section'/'card'/>
- external: 
- parameterise: Calculator logic, FAQ list, related tool list, brand text.
- evidence: Rendered in a scratch dev server (HTTP 200) and screenshotted (commission-calculator.jpg); GST slabs are date-dependent.

## gmblr / operator-settings-templated-public-pages  [platform]  reuse=4 maturity=4 coupling=low effort=S
- name: Operator-settings templated public pages that vanish when unset
- paths: server.mjs, index.html, public/about.html, public/robots.txt, public/sitemap.xml, public/.well-known/security.txt, scripts/verify-server.mjs
- summary: Public SEO and trust files (canonical/og tags, about page, robots Sitemap line, sitemap.xml, RFC 9116 security.txt with a rolling Expires) are templated from validated env settings CONTACT_EMAIL and PUBLIC_ORIGIN using <!--name-->...<!--/name--> blocks; a missing or invalid setting removes the block or answers 404 rather than guessing, values are HTML-escaped and never logged.
- interface: fill(text, name, value); optional(name, validator); rendered{} map of path -> renderer returning text or null (404)
- external: env: CONTACT_EMAIL, PUBLIC_ORIGIN
- parameterise: Move the template map into config, add more settings (brand name, social handles) and a build-time prerender option.
- evidence: Five dedicated checks (set, unset, invalid, replacement-pattern-safe, no embedded e-mail); documented in launch runbook.

## gmblr / plain-language-voice-and-banned-vocabulary-rules  [experience]  reuse=4 maturity=4 coupling=low effort=S
- name: Plain-language voice rules and banned-vocabulary gate
- paths: PRODUCT.md, DESIGN.md, docs/product/proposed-design.md, scripts/verify-browser.mjs:23-24, scripts/verify-browser.mjs:297-316, src/copy.ts
- summary: Voice rules extracted from the copy and enforced in tests: short declarative sentences, uncertainty before numbers, no hype, no 'tip'/'advice'/'stake'/'best bet' vocabulary, practice words ('example amount', 'practice plan'), reasons next to disabled controls. A regex gate fails the build if advice vocabulary or the real venue name appears on a demo screen.
- interface: regex lint + style guide
- external: 
- parameterise: Ship a configurable banned-term list and a copy-lint script for every Foundry app; supply a generic tone guide template.
- evidence: ADVICE_WORDS = /hear advice/wait for (a )?verified/good-value/breakeven/considered decisions/maximum loss/actual bets/i; src/research.test.ts asserts spoken text never matches /stake/i.

## harness / brand-book-and-health  [experience]  reuse=4 maturity=4 coupling=medium effort=L
- name: Brand book UI and deterministic brand health
- paths: src/features/brand/, shared/brandHealth.ts, shared/brandLexicon.ts, shared/logoGeometry.ts, src/pages/BrandBook.tsx, tests/pages/brand-model.test.ts, tests/pages/brand-slots.test.ts
- summary: Brand book with colour, type, logo, voice, rules, imagery, health and export sections; about 35 deterministic health checks; voice lexicon; logo geometry with clear-space defaults.
- interface: brandHealth checks, BrandBook sections, ExportMenu
- external: 
- parameterise: BrandKit type shared with domain.ts; split UI from checks.
- evidence: brand-model and brand-slots tests; brand.css is 2294 lines

## isw / public-website-app  [platform]  reuse=4 maturity=4 coupling=medium effort=M
- name: Public marketing site app that reads the platform API (no DB)
- paths: apps/site/src, apps/site/app, apps/site/e2e, apps/site/e2e/mock-api, apps/site/scripts, apps/site/README.md
- summary: Separate Next app with no database: zod-typed client over the public read API (ISR and tags), signed write client for forms, a mock ISW API for e2e and local dev, llms.txt, calendar and share-card helpers. Content pages and a government schemes dataset are domain content.
- interface: isw-api.ts typed fetchers, isw-write.ts signed writers, dev-mock script.
- external: ISW_API_URL, ISW_API_KEY, ISW_API_HMAC_SECRET, ISW_PUBLIC_READ_KEY, SITE_REVALIDATE_SECRET
- parameterise: API base and typed schemas generated from the platform's OpenAPI or zod.
- evidence: 11 e2e specs including a11y, sync, writes, backend-content and contact-form against the mock API; README.

## isw / site-copy-externalisation  [experience]  reuse=4 maturity=4 coupling=low effort=S
- name: Centralised editorial copy and data (content/*)
- paths: apps/site/src/content/site.ts, apps/site/src/content/cities.ts, apps/site/src/content/tools.ts, apps/site/src/content/glossary.ts, apps/site/src/content/press.ts, apps/site/src/content/legal.ts
- summary: All marketing copy lives in typed constants (SEASON_ONE, PLAN, CONTACT, HOME, EDITION incl. empty-state copy and FAQ, FOOTER, SPONSOR_PAGE, AWARDS_PAGE, PITCH_PAGE, CONTACT_PAGE, FORM_OFFLINE) so pages hold layout only; copy rules are enforced by tests (no em dash, no 'ISW OS', no mailto).
- interface: import { HOME, EDITION, FOOTER, ... } from '@/content/site'
- external: 
- parameterise: This is the pattern to copy; the content is ISW-specific.
- evidence: founder-resources.spec.ts and site-pages.spec.ts assert the copy rules.

## nitksaa / public-copy-voice-guide  [experience]  reuse=4 maturity=4 coupling=low effort=S
- name: Plain-language voice and failure-copy centralisation
- paths: src/components/public/token-problem.tsx, src/lib/submissions/info-token.ts, src/lib/submissions/prefill-token.ts, docs/BUILD-CONVENTIONS.md
- summary: Voice rules (say what happened and what to do, never 'invalid', 'forbidden' or 'error', no stack traces, sentence-case instructions) plus the two constants that centralise service failure copy (TOKEN_FAILURE_COPY, PREFILL_FAILURE_COPY).
- interface: 
- external: 
- parameterise: 
- evidence: 

## planet-group / editorial-status-lifecycle  [platform]  reuse=4 maturity=4 coupling=low effort=S
- name: Draft / published / rejected content lifecycle with publish-only builds
- paths: apps/site/src/lib/city.ts (visible, PUBLISH_ONLY), apps/dashboard/src/lib/cities.ts (updateReviewStatus, getCityReviewItems), apps/dashboard/src/app/api/cities/[id]/review/route.ts, docs/CITY-DATA-SCHEMA.md, tools/build.mjs (--publish-only), tools/deploy.mjs
- summary: Every guide (frontmatter status) and registry entry (status field) carries draft / published / rejected. Site filter visible(x) = PUBLISH_ONLY=1 ? status==='published' : status!=='rejected', so previews show drafts and production shows only approved items. All machine-made content (draft.mjs, inbox conversion, scaffolds, manual registry create) is born as draft; Approve flips to published and changes statusBadge 'Draft Review' to 'Verified'; bulk approve exists; deploy always builds with --publish-only. Gotchas: Events ignore the lifecycle (events() returns the raw list, publication_status is…
- interface: status enum 'draft'/'published'/'rejected'; env PUBLISH_ONLY=1 or flag --publish-only; POST /api/cities/{id}/review {kind, registryKey, slug, status}.
- external: env:PUBLISH_ONLY
- parameterise: Configurable status field and state machine; apply to all collections including events; add reviewer, history, scheduled publish.
- evidence: Documented in CITY-DATA-SCHEMA.md; all 25 guides published, 13 registry drafts held back across goa (5), coorg (4), chikmagalur (4). Tests: none

## planet-group / jsonld-graph-and-entity-schema-builder  [platform]  reuse=4 maturity=4 coupling=medium effort=M
- name: Per-page JSON-LD @graph, canonical/OG/geo meta and entity schema mapper
- paths: apps/site/src/layouts/Base.astro (baseGraph, head meta), apps/site/src/lib/registries.ts (schemaFor, faqSchema), apps/site/src/pages/guides/[slug].astro, apps/site/src/pages/events/index.astro, apps/site/src/components/RegistryHub.astro, apps/site/src/components/RegistryDetail.astro
- summary: One JSON-LD @graph per page: base nodes NewsMediaOrganization, WebSite and TouristDestination (Wikidata sameAs, GeoCoordinates) plus page schemas passed through Base props.schemas: NewsArticle + FAQPage + BreadcrumbList on guides, CollectionPage + ItemList on hubs, JobPosting / Person / Organization/LocalBusiness on registry entities (schemaFor), up to 30 Event objects on the calendar. Also canonical, og/twitter tags, geo.* and ICBM meta, speculationrules prerender and noindex for preview. Gotchas: Registry-to-schema-type is a fixed map. JobPosting datePosted falls back to city.updated or tod…
- interface: Base props {title, description, canonicalPath, ogType, ogImage, schemas[], noindex}; schemaFor(key, entity); faqSchema(faqs, pageUrl).
- external: astro
- parameterise: Replace NewsMedia/TouristDestination with tenant-declared entity types; make schemaFor a registry keyed by collection; validate output against schema.org in CI.
- evidence: audit.mjs verifies every page; 40 pages for goa score 100. Tests: audit.mjs (JSON-LD parse + required types)

## planet-group / seo-head-and-jsonld-graph  [experience]  reuse=4 maturity=4 coupling=medium effort=M
- name: SEO head + linked JSON-LD @graph builder
- paths: apps/site/src/layouts/Base.astro, apps/site/src/lib/registries.ts
- summary: Title/description/canonical/robots (noindex while status != live), OG + Twitter, geo meta, alternate links, and an @graph with NewsMediaOrganization, WebSite, TouristDestination plus per-page schemas linked by @id; schemaFor() maps registries to JobPosting, Person, Organization/LocalBusiness.
- interface: <Base schemas={[...]}/>; schemaFor(k, entity); faqSchema(faqs, url)
- external: 
- parameterise: Replace hard-coded en-IN, TouristDestination and geo meta with config; per-page schema registry.
- evidence: Gate in tools/audit.mjs fails builds on missing h1, title, description, canonical or invalid JSON-LD.

## planet-group / seo-geo-machine-endpoints  [experience]  reuse=4 maturity=4 coupling=medium effort=M
- name: Machine-readable endpoints (robots, llms.txt, sitemaps, rss, search index)
- paths: apps/site/src/pages/robots.txt.ts, apps/site/src/pages/llms.txt.ts, apps/site/src/pages/llms-full.txt.ts, apps/site/src/pages/sitemap.xml.ts, apps/site/src/pages/registry-sitemap.xml.ts, apps/site/src/pages/rss.xml.ts, apps/site/src/pages/search-index.json.ts
- summary: Seven build-time endpoints: robots flips between Disallow-all (preview) and explicit allows for GPTBot, OAI-SearchBot, ClaudeBot, PerplexityBot, Google-Extended (live); llms.txt and llms-full.txt briefs; sitemap + registry sitemap; RSS 2.0; search-index.json.
- interface: GET /robots.txt /llms.txt /llms-full.txt /sitemap.xml /registry-sitemap.xml /rss.xml /search-index.json
- external: astro
- parameterise: Generic collection registry feeds all endpoints; configurable bot allow-list.
- evidence: audit.mjs requires 11 endpoint/asset files per build (all present on 6 cities, 11/11).

## planet-group / svg-brand-asset-generator  [experience]  reuse=4 maturity=4 coupling=low effort=S
- name: SVG favicon, OG card and per-article cover generator
- paths: tools/assets.mjs
- summary: Node script that writes a 4-quadrant favicon with city initial, a 1200x630 default OG card (offset ink shadow, sticker, tagline wrapped to 2 lines) and a per-guide cover SVG cycling four colour palettes, plus Cloudflare _headers.
- interface: node tools/assets.mjs <cityId> [--force]
- external: gray-matter
- parameterise: Take brand tokens and font stack from a config; add PNG rasterisation (SVG OG images are not accepted by several social crawlers).
- evidence: 37 generated SVG files are tracked across 6 cities; idempotent unless --force; city:build runs it first.

## stridez / i18n-cookie-catalogue  [platform]  reuse=4 maturity=4 coupling=low effort=S
- name: Cookie-based locale negotiation with flat catalogues and review gating
- paths: src/lib/i18n/config.ts, src/lib/i18n/index.ts, src/lib/i18n/messages, tests/i18n/i18n.test.ts
- summary: Locales en and hi, a stridez-locale cookie rather than a URL prefix, negotiateLocale from Accept-Language, flat message catalogues with plural keys (key_one, key_other) via Intl.PluralRules, a review gate (I18N_SHOW_UNREVIEWED) so unreviewed Hindi is not shown, per-locale number and date helpers, a coverage() report, and a locale_hi flag.
- interface: LOCALES; DEFAULT_LOCALE; LOCALE_COOKIE; LOCALE_META; isLocale; negotiateLocale; translatorFor(locale); getLocale(); getTranslator(); localeNumber; localeDate; localeAttributes; coverage.
- external: env: I18N_SHOW_UNREVIEWED, flag: locale_hi
- parameterise: Rename the cookie; make the locale list per app; consider URL-prefix routing if SEO per language matters.
- evidence: tests/i18n/i18n.test.ts (12 cases).

## tcktng / marketing-hero-home  [experience]  reuse=4 maturity=4 coupling=high effort=L
- name: Marketing hero (backdrop, stage, category rail)
- paths: src/components/HomeHero.tsx, src/components/hero/HeroBackdrop.tsx, src/components/hero/HeroStage.tsx, src/components/hero/CategoryRail.tsx, src/components/hero/icons.tsx, src/components/hero/art.ts, src/components/hero/Motion.tsx
- summary: Hero with clamp-sized headline (clamp(2.25rem,7.4vw+0.5rem,3.4rem) up to lg:clamp(2.6rem,4.4vw,4.25rem), letter-spacing -0.035em), gradient word with hand-drawn orange SVG underline, one-shot sheen CTA, trust badges, layered radial/conic backdrop with 64px grid at 3.5% opacity, poster-fan stage with parallax, and a snap-x category rail with mask-image fade edges and 44px tinted chips.
- interface: <HomeHero>, <HeroBackdrop>, <HeroStage>, <CategoryRail>.
- external: motion/react
- parameterise: Headline, art, trust badges, categories.
- evidence: Home hero in production.

## tcktng / product-tour-page  [experience]  reuse=4 maturity=4 coupling=medium effort=M
- name: Product tour page (phone and browser frames)
- paths: src/app/inside-events-nearby/page.tsx, src/app/inside-events-nearby/features.ts, src/app/inside-events-nearby/shots.ts, src/app/inside-events-nearby/Frames.tsx, src/app/inside-events-nearby/Showcase.tsx, src/app/inside-events-nearby/Reveal.tsx, src/app/inside-events-nearby/SectionNav.tsx, src/app/inside-events-nearby/ShotZoom.tsx, src/app/inside-events-nearby/tour.css, scripts/test-tour.ts
- summary: Data-driven tour (features.ts sections, shots.ts WebP manifest with a 4 MB budget, phone 600x1298, desktop 1440 wide) rendered in PhoneFrame/BrowserFrame; unlisted and noindex; 41-check test. Copy rule: only what the app does today, roadmap goes in COMING_NEXT.
- interface: features.ts section schema; <PhoneFrame>, <BrowserFrame>, <Showcase>.
- external: 
- parameterise: Replace features and screenshots.
- evidence: scripts/test-tour.ts (41 checks).

## tcktng / og-image-icon-routes-shaped-text  [experience]  reuse=4 maturity=4 coupling=medium effort=M
- name: Open Graph image, icon routes and Indic text shaping
- paths: src/app/api/og/route.tsx, src/app/api/icon/route.tsx, src/lib/shaped-text.ts, src/lib/certificate-image.tsx
- summary: Edge ImageResponse 1200x630 with gradient #0f0f0f to #1a0b2e, clipped params (MAX_TITLE 200), 120 req/min/IP rate limit; shaped-text.ts renders Indic scripts through Pango with Noto fonts because Satori mis-shapes them (used by certificate, badge and organiser poster routes, not by the OG route).
- interface: /api/og?title=..., /api/icon, shapedText().
- external: next/og, sharp, pango (system)
- parameterise: Brand gradient and logo; keep param clipping and rate limit.
- evidence: Default OG image for every page.

## tcktng / structured-data-seo  [experience]  reuse=4 maturity=4 coupling=medium effort=M
- name: Structured data, robots, sitemap and llms.txt
- paths: src/lib/structured-data.tsx, src/app/robots.ts, src/app/sitemap.ts, src/app/llms.txt/route.ts, src/app/layout.tsx
- summary: JsonLd component with orgSchema, websiteSchema, eventSchema, breadcrumbSchema, eventListSchema; exact-form private-path robots; sitemap; llms.txt route; title template '%s / Events Nearby'; og:locale en_IN.
- interface: <JsonLd data>, schema builders.
- external: 
- parameterise: Entity type and base URL.
- evidence: Covered by copy-claims scan of structured data.

## web-dashboard / html-robots-sitemap-extractors  [platform]  reuse=4 maturity=4 coupling=low effort=S
- name: Dependency-free HTML, robots.txt and sitemap extractors
- paths: src/collectors/html.js, src/collectors/robots.js, src/collectors/sitemap.js
- summary: Regex-light HTML tag extraction that never throws, a linear-time robots.txt parser with correct group boundaries and a 512 KB cap (replacing a quadratic regex that blocked the event loop for minutes), and a sitemap reader.
- interface: html: getTitle, getMeta, getAllTags, decodeEntities; robots: parseRobots, isPathAllowed
- external: 
- parameterise: None.
- evidence: About 20 smoke titles mention crawl or robots.

## clinicos / seo-geo-static-assets  [platform]  reuse=5 maturity=3 coupling=low effort=S
- name: SEO and AI-crawler static assets
- paths: frontend/public/robots.txt, frontend/public/sitemap.xml, frontend/public/llms.txt, frontend/index.html
- summary: robots.txt allowing AI crawlers, sitemap, llms.txt, JSON-LD (SoftwareApplication, MedicalOrganization, WebSite, FAQPage), OpenGraph, Twitter and canonical tags.
- interface: Static files and head tags.
- external: 
- parameterise: Brand, URLs, FAQ content; generator template.
- evidence: Production; JSON-LD contains a fabricated aggregateRating (must not be copied); llms.txt overstates catalogue size.

## clinicos / landing-section-kit  [experience]  reuse=5 maturity=3 coupling=medium effort=L
- name: Landing page section kit
- paths: frontend/src/pages/marketing/LandingPage.jsx
- summary: 3679-line page with reusable section patterns: hero with interactive terminal mock and stat boxes, marquee strip, bento feature grid, tabbed feature showcase, case studies, resource library, testimonials, FAQ, final CTA. Landing uses its own C token object (hero #0B132B, heroMid #1C2541, primary #2563EB, primaryBright #3B82F6, primaryDark #1E40AF, emerald #10B981).
- interface: Single default export composed of inline section components.
- external: framer-motion, lucide-react
- parameterise: Split into <Hero/>, <Bento/>, <FeatureTabs/>, <Testimonials/>, <CTA/> with content config objects; replace hard-coded stats.
- evidence: Rendered in shots/landing-hero.jpg and shots/landing-pricing.jpg; section order read from source.

## clinicos / pricing-table-with-billing-toggle  [experience]  reuse=5 maturity=3 coupling=low effort=S
- name: Pricing section with monthly/annual toggle
- paths: frontend/src/pages/marketing/LandingPage.jsx, frontend/src/pages/marketing/PricingPage.jsx
- summary: PLANS array (Starter 1,499 / 1,199, Pro 2,999 / 2,399, Enterprise Custom), spring-animated toggle, highlighted card with border-2 border-blue-600 ring-4 ring-blue-500/10. Plans are duplicated between LandingPage and PricingPage.
- interface: Inline component reading a PLANS array.
- external: framer-motion
- parameterise: <Pricing plans currency interval onSelect/> fed from one shared config.
- evidence: Rendered in shots/landing-pricing.jpg; duplicate PLANS verified in both files.

## clinicos / seo-aeo-geo-bundle  [experience]  reuse=5 maturity=3 coupling=low effort=S
- name: SEO, AEO and GEO bundle (JSON-LD, robots with AI crawlers, llms.txt, sitemap)
- paths: frontend/index.html, frontend/public/robots.txt, frontend/public/llms.txt, frontend/public/sitemap.xml
- summary: Open Graph and Twitter tags, JSON-LD @graph (SoftwareApplication with AggregateOffer, MedicalOrganization, WebSite with SearchAction, FAQPage with 4 Q&As), robots.txt allowing GPTBot, ChatGPT-User, ClaudeBot and others while disallowing app routes, llms.txt and a 10-URL sitemap. Contains fabricated aggregateRating 4.9/540 and the default Vite favicon used as the logo.
- interface: Static files; head block in index.html.
- external: 
- parameterise: Template variables for brand, host, offers, FAQ; generate sitemap from route table; remove unverifiable rating.
- evidence: All four files read; canonical host clinic-os.up.railway.app.

## cohost / legal-layout  [experience]  reuse=5 maturity=3 coupling=low effort=S
- name: Legal document layout kit
- paths: components/legal/LegalLayout.tsx, lib/legal.ts, lib/legal-meta.ts
- summary: LegalLayout plus Section, List, A, Note and Table helpers and a LEGAL_DOCS registry that drives about 15 pages (terms, privacy, refund, shipping, cookies, DPA, sub-processors, acceptable use, grievance, data request, accessibility, security and more). Content is draft text.
- interface: <LegalLayout title intro updated>{children}</LegalLayout>; exports Section, List, A, Note, Table; LEGAL_DOCS
- external: 
- parameterise: Operator name, jurisdiction, doc registry; regenerate copy.
- evidence: India-specific policy set (grievance, foreign guest registration); marked as drafts needing counsel review.

## edubuddy / root-layout-meta-viewport  [experience]  reuse=5 maturity=3 coupling=low effort=S
- name: Root layout metadata, viewport and head baseline
- paths: src/app/layout.tsx, public/robots.txt
- summary: Next metadata with title default plus '%s · Sahayak' template, description, applicationName, formatDetection telephone false; viewport width=device-width, initialScale 1, maximumScale 5 (pinch-zoom is never blocked), themeColor per prefers-color-scheme; html lang='en' with suppressHydrationWarning; body min-h-dvh bg-canvas text-ink antialiased. robots.txt is only `User-agent: *`.
- interface: export const metadata; export const viewport; RootLayout.
- external: next ^16.3.1
- parameterise: Parametrise name/description/theme colours from one brand config; add OG/Twitter, icons, manifest, sitemap and JSON-LD helpers; set lang from locale.
- evidence: Present and rendered; no Open Graph, icons, manifest/PWA, sitemap or structured data (the PRD plans a PWA and public verify page).

## stridez / brand-config-legal-pages  [platform]  reuse=5 maturity=3 coupling=medium effort=M
- name: Brand configuration with footer, terms and generated privacy page
- paths: src/lib/brand.ts, src/components/shell/footer.tsx, src/app/(main)/terms/page.tsx, src/app/(main)/privacy/page.tsx
- summary: A BRAND object (name, wordmark, tagline, legalEntity, support, privacy and grievance emails, domain) consumed by the footer, terms, privacy, manifest, root layout, ops layout and AI disclosure, so a rename is mostly one file. The privacy page is generated from CONSENT_NOTICES and RETENTION_SCHEDULE.
- interface: BRAND; legal pages as server components.
- external: 
- parameterise: Extract the white-label contract; replace the PROGA non-transactional statement and the ISF and domain terms sections with a template slot; make the footer link labels and SHELL_ROUTES data.
- evidence: No dedicated test beyond shell tests.

## web-design / copy-voice-and-banned-vocabulary-rules  [experience]  reuse=5 maturity=3 coupling=low effort=S
- name: Copy voice and banned vocabulary rules
- paths: gemini.md, KNOWLEDGE_BASE.md, architecture/award_winning_site_analysis.md
- summary: Banned AI words (Revolutionize, Seamless, Unlock, Leverage, Empower, Transform and others), no dashes, no emojis, no decorative quotes, no jargon, microcopy swaps (Let's talk, See the work), eyebrow density limit, Sacred Copy Mandate.
- interface: Word list and checklist.
- external: 
- parameterise: Make brand-specific; add CI copy lint.
- evidence: Rules are documented; code violates several (emoji, dashes).

## clinicos / marketing-navbar-footer  [experience]  reuse=4 maturity=3 coupling=low effort=S
- name: Marketing navbar (mega-dropdowns) and footer
- paths: frontend/src/components/marketing/Navbar.jsx, frontend/src/components/marketing/Footer.jsx
- summary: Fixed header with Compare and Resources mega-dropdowns (hover and outside-click), mobile accordion menu and gradient CTA; 6-column footer with legal links (to='#' placeholders) and company line ClinicOS Technologies Inc.
- interface: <Navbar/>, <Footer/> with link arrays inside the file.
- external: react-router-dom, framer-motion, lucide-react
- parameterise: Move link groups and brand into a site config; add aria-expanded and keyboard support.
- evidence: Read in full; shared by 15 marketing pages.

## clinicos / competitor-comparison-pages  [experience]  reuse=4 maturity=3 coupling=medium effort=M
- name: Competitor hub and detail comparison pages
- paths: frontend/src/pages/marketing/CompetitorHub.jsx, frontend/src/pages/marketing/CompetitorDetail.jsx
- summary: Data-driven comparison pages: CompetitorHub exports COMPETITORS (4 entries with slug), MASTER_FEATURE_MATRIX and FAQS and renders a hub grid; CompetitorDetail reads an in-file COMPETITOR_DETAILS map and renders side-by-side cards, a 3-step migration strip, FAQ and CTA, injecting per-page JSON-LD via dangerouslySetInnerHTML; linked from the navbar Compare dropdown.
- interface: Routes /compare and /compare/:competitorSlug reading in-file datasets (COMPETITORS, COMPETITOR_DETAILS).
- external: react-router-dom
- parameterise: Move dataset to JSON, add head management (react-helmet or React 19 metadata) and sanitised JSON-LD builder.
- evidence: CompetitorDetail.jsx is 598 lines; routes /compare and /compare/:competitorSlug confirmed in App.jsx; JSON-LD injection verified.

## cohost / legal-pages-and-site-identity  [platform]  reuse=4 maturity=3 coupling=medium effort=M
- name: Legal page registry and single-source site identity
- paths: lib/legal.ts, lib/legal-meta.ts, lib/site.ts, app/privacy, app/terms, app/refund-policy, app/shipping-policy, app/dpa, app/sub-processors, app/security, app/grievance, app/guest-privacy, app/foreign-guest-registration, app/legal, components/legal
- summary: LEGAL_DOCS registry that drives hub, footer and sitemap; lib/site.ts as the one place for brand, operator and contact facts (getAppUrl, OPERATOR, CONTACT) read from literal NEXT_PUBLIC_* env access, with pages omitting facts that are unset.
- interface: LEGAL_DOCS, LEGAL_UPDATED, SITE_NAME, getAppUrl(), OPERATOR, CONTACT.
- external: env NEXT_PUBLIC_LEGAL_ENTITY, env NEXT_PUBLIC_REGISTERED_ADDRESS, env NEXT_PUBLIC_GSTIN, env NEXT_PUBLIC_CIN, env NEXT_PUBLIC_GST_BASIS, env NEXT_PUBLIC_JURISDICTION, env NEXT_PUBLIC_SUPPORT_EMAIL, env NEXT_PUBLIC_PRIVACY_EMAIL, env NEXT_PUBLIC_SECURITY_EMAIL, env NEXT_PUBLIC_GRIEVANCE_OFFICER_NAME, env NEXT_PUBLIC_GRIEVANCE_OFFICER_EMAIL, env NEXT_PUBLIC_GRIEVANCE_OFFICER_PHONE, env NEXT_PUBLIC_…
- parameterise: Entity, jurisdiction and policy text. The page bodies are India-specific drafts (IT Act grievance officer, GSTIN, foreign-guest registration) and the owner still lists them as drafts.
- evidence: Covered through public-seo-wiring and public-site-honesty tests; legal drafts are an open owner decision.

## cohost / brand-asset-generator-pwa  [experience]  reuse=4 maturity=3 coupling=medium effort=S
- name: Brand asset generator and PWA manifest
- paths: scripts/generate-brand-assets.mjs, public/manifest.json, public/icon-192.png, public/icon-512.png, public/icon-maskable-512.png, app/icon.svg, app/apple-icon.png, app/opengraph-image.png, app/twitter-image.png, app/favicon.ico
- summary: One sharp-based script renders the logo mark (roof over an H), favicons, apple icon, PWA icons (incl. maskable) and the 1200x630 OG/Twitter card from BRAND #E8441A and BRAND_DARK #B8300F using Inter 800/600/500. manifest.json is standalone with theme #E8441A and two shortcuts.
- interface: node scripts/generate-brand-assets.mjs; public/manifest.json fields
- external: sharp 0.34.5
- parameterise: BRAND colours, wordmark, logo path; emit a single exported Logo component instead of inlining the SVG.
- evidence: Assets are committed and served in production; no automated test of the script. The logo SVG path is duplicated inline in 18 files.

## content-machine / brand-discovery-profile  [platform]  reuse=3 maturity=4 coupling=medium effort=L
- name: Brand discovery and versioned Brand Profile
- paths: tools/lib_brand_discovery.py, tools/lib_brand_profile.py, tools/lib_brand.py, tools/lib_brand_style.py, tools/api_brand.py
- summary: Fetches a website through the SSRF guard, extracts voice, colours and facts, runs a questionnaire, and stores a versioned profile (brand_versions with draft, locked, archived). Downstream generation reads the locked version.
- interface: discover(url), profile create/lock/archive endpoints, brand kit tokens.
- external: beautifulsoup4, lib_ssrf_guard, lib_llm, env: none specific
- parameterise: Profile schema; discovery prompts; rate limit 'discovery' 6/min.
- evidence: Tests: test_brand_discovery_ssrf, test_brand_questionnaire, test_brand_kit_tokens, test_brand_brain, test_brain_seed, test_brand_social_import. Gotchas: draft to locked versioning is the reusable idea; read by docstring and outline only.

## content-machine / cm-public-share-pages  [experience]  reuse=3 maturity=4 coupling=medium effort=M
- name: Public brand-coloured pages and share links
- paths: dashboard/src/PublicBioPage.jsx, dashboard/src/PublicReportPage.jsx, dashboard/src/SharedCalendar.jsx, tools/lib_brand_style.py
- summary: Shell-less pages (link-in-bio, shareable performance report with 'what these numbers do not prove', client approval calendar) styled from tenant brand colours via a safe-to-publish brand style slice; SharedCalendar has its own focus trap and live region.
- interface: 
- external: 
- parameterise: Footer attribution, fallback colours, contrast guard, shared initials helper.
- evidence: Files read; brand_style_for() documented as the single public slice.

## dd / seo-meta-jsonld-head  [experience]  reuse=4 maturity=3 coupling=low effort=S
- name: SEO head: title/description, Open Graph, Twitter, JSON-LD WebSite and Organization
- paths: index.html:1-58
- summary: Title and description, og:title/description/url/site_name/type, twitter:card summary_large_image with title/description, favicon (SVG), two JSON-LD blocks: WebSite with SearchAction (target /search?q={search_term_string}) and Organization (name, url, logo, sameAs Instagram + YouTube).
- interface: Static head tags
- external: 
- parameterise: Head({title, description, image, canonical, jsonld[]}) with Event/Organization/WebSite builders.
- evidence: No og:image or twitter:image (so summary_large_image has no image), no canonical, no Event schema (the highest value type for a festival), SearchAction points at a page that does not exist, directory page has only title and description (no OG, no JSON-LD).

## getfit / landing-page-scrollytelling  [experience]  reuse=3 maturity=4 coupling=medium effort=L
- name: Marketing landing page /welcome
- paths: src/app/welcome/page.tsx, src/app/welcome/welcome.css, src/app/welcome/Scoreboard.tsx, src/app/welcome/HealthMeter.tsx, src/app/welcome/ConsentSwitch.tsx, src/app/welcome/DoorDecision.tsx, src/app/welcome/Walkthrough.tsx
- summary: Dark, photographed, scoped-token page: looping video hero, live-figure scoreboard, mandate-health meter, consent switch, offline-door decision card, full-bleed leakage band, pinned screenshot walkthrough and a close. No pricing, testimonials or FAQ by brand rule.
- interface: 
- external: 
- parameterise: All copy and the five demo widgets are product-specific; the structure (hero, proof widgets, walkthrough, close) and [data-board] tokens are reusable.
- evidence: welcome.spec.ts e2e; media provenance is in public/welcome/CREDITS.md. Stale marigold comments remain in welcome.css and page.tsx.

## getfit / public-gym-page-seo  [experience]  reuse=3 maturity=4 coupling=medium effort=M
- name: Public branch page with JSON-LD, OG and enquiry CTA
- paths: src/app/g/[slug]/page.tsx, src/app/g/[slug]/layout.tsx
- summary: Server-rendered public profile with ExerciseGym JSON-LD, OG and Twitter metadata, plan cards, open-now hours, photos, map and WhatsApp CTA and the enquiry form.
- interface: 
- external: 
- parameterise: Schema type and fields.
- evidence: 

## gmblr / compliance-copy-registry  [platform]  reuse=3 maturity=4 coupling=medium effort=S
- name: Single-source compliance copy registry and shared site notice component
- paths: src/copy.ts, src/SiteNotice.tsx, src/notice.css, public/about.html
- summary: All legally or ethically sensitive wording (not a betting service, helpline, source attribution, evidence summary) lives in one constants file rendered by one component on every public screen and mirrored in the about page, with a test that the copies agree.
- interface: NOT_A_BETTING_SERVICE, HELP_NOTICE, SOURCE_NOTICE, WHAT_WE_KNOW, ABOUT_PATH; <SiteNotice source? />
- external: React
- parameterise: Replace constants per product; keep one-registry/one-component/parity-test.
- evidence: Used on demo and desk; parity test in verify-server; wording awaits legal and Kannada review.

## gmblr / bilingual-lang-scoped-i18n  [experience]  reuse=4 maturity=3 coupling=low effort=M
- name: Lightweight bilingual i18n with run-level lang attributes
- paths: src/App.tsx:84, src/App.tsx:157-161, src/App.tsx:183-198, src/styles.css:63-65, src/preferences.ts, src/main.tsx:26-37, scripts/verify-browser.mjs:93-100, scripts/verify-browser.mjs:731-838
- summary: No i18n library: t(en, kn) returns plain English or <span lang='kn'>…</span>, the page stays lang='en', so screen readers switch voice only for Kannada runs; Kannada font loads lazily; letter-spacing reset for [lang=kn]; draft-review note on every Kannada screen; the test fails if Kannada text sits under a non-kn lang or English under a kn lang. Kannada coverage is partial (nav, headlines, Hear this race) and unreviewed.
- interface: t(en, kn): ReactNode; savedPreferences().kannada
- external: 
- parameterise: Replace with a typed message catalogue (ICU/i18next-lite) keeping the per-run lang wrapper, script-font lazy loading and the lang-mismatch test.
- evidence: Browser suite matrix runs every screen at 390 and 320 in en and kn; Kannada human review still pending (launch-readiness).

## isw / site-home-marketing-sections  [experience]  reuse=3 maturity=4 coupling=high effort=M
- name: Marketing home sections (stats band, city rail, recap, press strip, speaker and logo walls)
- paths: apps/site/src/components/home/sections.tsx, apps/site/src/components/home/extras.tsx, apps/site/src/components/home/words.ts
- summary: Composable landing sections: StatsBand with CountUp, CityRail, Recap, ResourcesTeaser, PressStrip, SpeakerWall, LogoWall, hero with rotating words.
- interface: Section components fed from apps/site/src/content/site.ts
- external: 
- parameterise: Copy and imagery come from content/site.ts.
- evidence: 593-line sections.tsx; audited by a11y.spec.ts.

## isw / og-share-card-renderers  [experience]  reuse=4 maturity=3 coupling=medium effort=M
- name: OG and share-card image renderers (ImageResponse)
- paths: apps/site/src/lib/share-card.tsx, apps/site/app/opengraph-image.tsx, apps/site/app/editions/[slug]/opengraph-image.tsx, apps/web/app/api/social-card/[qrToken]/route.ts, apps/club/app/opengraph-image.png
- summary: 1200x630 OG card with title size by length (190/150/112/84) and an 18px tricolor bar; a 1080x1080 attendee share card whose headline is chosen by priority pitcher, speaker, award winner, attendee.
- interface: shareCard({...}) returning an ImageResponse tree with SHARE_CARD_SIZE 1200x630; GET /api/social-card/[qrToken]
- external: next/og ImageResponse
- parameterise: Load brand fonts into Satori; token-driven colours.
- evidence: Both use the default typeface, not Plex; the share card still says 'ISW OS' (noted in docs/prd-conformance.md).

## isw / club-editorial-landing  [experience]  reuse=3 maturity=4 coupling=high effort=L
- name: Editorial landing sections (hero, benefits, how it works, tiers, season band, final CTA)
- paths: apps/club/src/components/home/hero.tsx, apps/club/src/components/home/benefits.tsx, apps/club/src/components/home/how-it-works.tsx, apps/club/src/components/home/tiers.tsx, apps/club/src/components/home/season-band.tsx, apps/club/src/components/home/final-cta.tsx, apps/club/src/components/home/art.tsx, apps/club/app/page.tsx
- summary: 'Bold editorial' membership landing: photo under navy wash with rings and a CSS member card, numbered benefit tiles with drawn UI illustrations (aria-hidden), tier cards (one open, others 'Opening soon' dashed), saturated orange season band with ink text at 6.6:1, final CTA, per-section focus ring colour.
- interface: Section components composed in app/page.tsx
- external: framer-motion, next/image
- parameterise: Copy, photography, tier list.
- evidence: landing-page.spec.ts; shots/club-hero.png is a specimen of the hero.

## isw / legal-document-templates  [experience]  reuse=4 maturity=3 coupling=medium effort=M
- name: Legal page templates (markdown renderer, legal document layout)
- paths: apps/club/src/components/legal/legal-document.tsx, apps/club/src/components/legal/markdown.tsx, apps/club/content/legal/refunds.md, apps/club/app/(legal)/privacy/page.tsx, apps/site/src/components/legal/legal-page.tsx, apps/site/src/content/legal.ts
- summary: Prose layout for Terms/Privacy/Refunds/Contact with a small in-house markdown renderer; the site rule is that legal pages never invent an operator name.
- interface: <LegalDocument/> with Prose, Notice, MissingNotices, ContactCard, SeeAlso helpers
- external: 
- parameterise: Legal text per project (needs counsel review).
- evidence: legal-pages.spec.ts in apps/club/e2e.

## mrko / seo-sitemap-robots-og  [platform]  reuse=4 maturity=3 coupling=low effort=S
- name: DB-driven sitemap, robots and OG image
- paths: agency-os/src/app/robots.ts, agency-os/src/app/sitemap.ts, agency-os/src/app/(public)/portfolio/[slug]/opengraph-image.tsx
- summary: Next metadata routes generating sitemap from the database, robots and per-project OG image via next/og.
- interface: default exports of robots.ts, sitemap.ts, opengraph-image.tsx.
- external: next/og, pg, NEXT_PUBLIC_APP_URL, NEXT_PUBLIC_BASE_URL
- parameterise: Base URL, entity list, revalidate interval, OG brand template.
- evidence: Uses two base-URL env names; sitemap depends on the drifting schema.

## mrko / portfolio-seo-bundle  [experience]  reuse=4 maturity=3 coupling=medium effort=S
- name: Page SEO bundle (metadata, OG image, sitemap, robots, JSON-LD)
- paths: agency-os/src/app/(public)/portfolio/[slug]/page.tsx, agency-os/src/app/(public)/portfolio/[slug]/opengraph-image.tsx, agency-os/src/app/sitemap.ts, agency-os/src/app/robots.ts
- summary: generateMetadata with canonical and OG, opengraph-image.tsx via next/og ImageResponse, sitemap.ts, robots.ts and a JSON-LD CreativeWork block.
- interface: 
- external: next/og
- parameterise: Take site name, base URL and image template from config; add Organization/WebSite JSON-LD; root layout still has the generic 'Agency OS' title and indigo themeColor.
- evidence: Source-read.

## nitksaa / metadata-title-template-noindex  [experience]  reuse=4 maturity=3 coupling=low effort=S
- name: Metadata title template and noindex robots
- paths: src/app/layout.tsx, src/app/robots.ts
- summary: Root metadata with title template '%s · NITKAA Operations', a viewport that does not disable zoom, TooltipProvider, Inter via next/font and the Sonner Toaster; robots disallows everything. No sitemap, OpenGraph or favicon exist.
- interface: 
- external: 
- parameterise: 
- evidence: 

## picasso / vocabulary-registry-copy-governance  [experience]  reuse=4 maturity=3 coupling=low effort=S
- name: Vocabulary registry and retired-term lint
- paths: src/lib/vocabulary.ts, tests/unit/architecture.test.ts
- summary: A Term registry (one, many, lower, lowerMany, gloss) mapping internal names to plain-English labels, plus a test that fails if a retired word appears in reader-facing text and requires a replacement for each retired term.
- interface: VOCABULARY (keyed by ConceptKey, each a Term with one, many, lower, lowerMany, gloss), RETIRED_TERMS (was/now pairs)
- external: 
- parameterise: Replace the term list; strengthen the lint, which misses single-line JSX text (Client DNA still appears in about a dozen files).
- evidence: Test present but leaky; leftover retired words documented under Inconsistencies.

## planet-group / og-favicon-headers-asset-generator  [platform]  reuse=4 maturity=3 coupling=medium effort=S
- name: Zero-dependency SVG favicon, OG cards and Cloudflare _headers generator
- paths: tools/assets.mjs
- summary: Generates per-tenant static assets: SVG favicon (four-quadrant mark plus city initial), default 1200x630 OG card (brand name, wrapped tagline, domain, coordinates), per-guide OG/cover SVG cards (category pill, read time, 3-line wrapped title, cycling four-colour palette) and Cloudflare Pages _headers (nosniff, SAMEORIGIN, referrer and permissions policy, immutable /_astro/*, cache rules for og, llms and search-index). Idempotent; --force overwrites. wrapText(maxChars, maxLines) adds an ellipsis. Gotchas: SVG og:image is not rendered by Facebook, LinkedIn or X (they need PNG/JPEG), so social p…
- interface: node tools/assets.mjs <cityId> [--force]; writes public/favicon.svg, og/default.svg, og/guides/<slug>.svg, _headers.
- external: gray-matter
- parameterise: Template files with design tokens; a PNG rasteriser (resvg/sharp) for OG; brand fonts.
- evidence: Generated assets committed for six tenants (audit requires favicon, og/default.svg and _headers). Tests: audit.mjs checks file presence only

## planet-group / native-sponsor-slot-card  [experience]  reuse=4 maturity=3 coupling=medium effort=S
- name: Native sponsor slot card
- paths: apps/site/src/pages/index.astro, apps/site/src/pages/guides/[slug].astro, apps/site/src/pages/events/index.astro, cities/goa/monetization.json
- summary: Tinted horizontal card (sticker badge, title, summary, CTA) rendered when monetization.json has an active sponsor for a named slot (home-strip, guide-inline, events-top); inline-styled and copy-pasted on three pages.
- interface: activeSponsors[{slot,badge,title,summary,ctaLabel,ctaUrl,active}]
- external: 
- parameterise: Single <SponsorSlot name/> component; labelled 'Sponsored' for ad disclosure; tracking.
- evidence: Slot editor exists in the dashboard.

## planet-group / pricing-tier-cards-media-kit  [experience]  reuse=4 maturity=3 coupling=medium effort=M
- name: Media-kit pricing tier cards
- paths: apps/site/src/pages/advertise/index.astro
- summary: Advertise page: yellow-tint hero panel, four stat cards, grid of tier cards (badge chip, monthly INR price in display font, summary, deliverables list, Book CTA) from monetization.sponsorshipTiers.
- interface: sponsorshipTiers[{id,name,priceMonthly,billingCycle,badge,summary,deliverables[]}]
- external: 
- parameterise: Generic pricing section (monthly/annual toggle, highlight tier, feature checklist); remove 'Mysuru' text.
- evidence: Data-driven for 6 cities.

## stridez / content-immutable-publish-ledger  [platform]  reuse=3 maturity=4 coupling=medium effort=M
- name: Immutable publish-before-event ledger with integrity hash, plus article lifecycle
- paths: src/lib/content/selections.ts, src/lib/content/ledger.ts, src/lib/content/hash.ts, src/lib/content/articles.ts, src/lib/content/auth.ts, src/lib/content/db-errors.ts, src/lib/content/exists.ts, src/app/api/content/articles/route.ts, src/app/api/content/articles/[id]/route.ts, src/app/api/content/articles/[id]/publish/route.ts, src/app/api/content/ledger/route.ts, src/app/api/content/selections/route.ts, tests/content
- summary: Selections are published before the race goes off and become immutable by a database trigger and by the repository, each carrying a SHA-256 integrity hash over canonical JSON (versioned v1 and v2, with a verify function), settlement writes only outcome fields, the public ledger exposes strike and place rate only (never returns), and articles move draft, in_review, published, archived through a TRANSITIONS table with an AI-label check at publish.
- interface: SELECTION_HASH_ALGORITHM; SELECTION_HASH_VERSION; canonicalJson; selectionIntegrityHash; checkSelectionIntegrity; publishSelection; attemptEdit; attemptDelete; settleSelections; verifyIntegrity; verifyLedgerIntegrity; article lifecycle functions; /api/content/* routes.
- external: 
- parameterise: Extract a generic 'publish once, seal with hash, verify later' primitive from the selections vocabulary; parameterise the article lifecycle and its AI-label rule.
- evidence: tests/content: selections, settlement, ledger, articles, preview, desk, api (7 test files and a fixture).

## stridez / i18n-locale-catalogue  [experience]  reuse=4 maturity=3 coupling=low effort=M
- name: Locale catalogue with plural rules, review gating and Devanagari support
- paths: src/lib/i18n/config.ts, src/lib/i18n/index.ts, src/lib/i18n/messages/en.ts, src/lib/i18n/messages/hi.ts, tests/i18n/i18n.test.ts
- summary: Cookie-based locale (stridez-locale, no URL prefix so shared URLs stay canonical); flat dot-namespaced catalogue with {name} interpolation and CLDR plural suffixes via Intl.PluralRules; a Hindi set gated by a feature flag and a hiReviewed list, so unreviewed strings fall back to English; coverage() report; locale attributes (lang, script, leading) for Devanagari.
- interface: translatorFor(locale), getTranslator(), localeAttributes(), localeNumber(), localeDate(), coverage(), LOCALES.
- external: 
- parameterise: Rename the cookie; decide URL-prefix versus cookie per app; fix the catalogue bypass by folding every copy.ts file into the catalogue; add RTL if needed.
- evidence: tests/i18n/i18n.test.ts; documented consequence D11 (cookie locale makes the main route group dynamic, so cache data rather than pages).

## stridez / premium-pricing-surface  [experience]  reuse=4 maturity=3 coupling=medium effort=M
- name: Pricing and premium gate surface
- paths: src/components/premium/plan-card.tsx, src/components/premium/capability-table.tsx, src/components/premium/proof.tsx, src/components/premium/copy.ts, src/app/(main)/premium/page.tsx, src/components/racing/card/premium-gate.tsx, src/components/racing/profile/premium-gate.tsx
- summary: Pricing page with a gold-rule header and oversized serif title, PlanCard with a metallic gold header for the featured plan, CapabilityTable generated from a CAPABILITIES list, live proof exhibits, and an in-page PremiumGate teaser that says what is behind it and what stays free.
- interface: PlanCard, CapabilityTable, PremiumGate, CAPABILITIES.
- external: 
- parameterise: Replace plans, capabilities and proof exhibits; billing wiring is outside this lens.
- evidence: Screenshot 06; tests/surfaces/premium; honest-gate copy rules.

## stridez / copy-voice-and-content-guard  [experience]  reuse=4 maturity=3 coupling=medium effort=S
- name: Copy voice rules and CI content guard
- paths: ci/content-guard.ts, ci/denylist.ts, tests/content-guard.test.ts, docs/prd.md, src/components/account/copy.ts, src/components/premium/copy.ts, src/components/search/copy.ts, src/components/ledger/copy.ts, src/components/content/copy.ts
- summary: A documented tone (plain, specific, non-promotional, errors name the problem then the recovery, no urgency or scarcity) plus a build-time guard that fails on denylisted operator domains and phrases even inside comments (FR-29); per-surface copy.ts files hold strings outside the catalogue.
- interface: npm run guard; denylist entries; copy.ts convention.
- external: 
- parameterise: Replace the denylist with the next product compliance list; keep the guard mechanism; fold copy.ts into the catalogue.
- evidence: tests/content-guard.test.ts and the CI step.

## tcktng / legal-pages-registry  [platform]  reuse=4 maturity=3 coupling=medium effort=M
- name: Config-driven legal entity and policy pages with versioning
- paths: src/lib/legal.ts, src/lib/legal-docs.ts, src/lib/security-contact.ts, src/components/legal/, src/app/.well-known/security.txt/route.ts, scripts/test-legal-pages.ts
- summary: One source for entity name, address, GSTIN/PAN/CIN, mailboxes and grievance officer built only from environment variables (missing fields are omitted, never invented), a policy version stamped on consent records, and a gaps list for the admin checklist.
- interface: legal.ts: BRAND, LEGAL_VERSION, LEGAL_UPDATED, siteUrl(), legalEntity(), legalConfigGaps(). legal-docs.ts: policy text. components/legal: LegalDoc, OfficerCard. /.well-known/security.txt.
- external: PLATFORM_LEGAL_NAME, PLATFORM_GST_NUMBER, PLATFORM_PAN, PLATFORM_ADDRESS, PLATFORM_CIN, SUPPORT_EMAIL, PRIVACY_EMAIL, GRIEVANCE_EMAIL, SECURITY_EMAIL
- parameterise: Policy text is India specific (Consumer Protection E-Commerce Rules 2020, IT Intermediary Rules 2021, DPDP Act 2023) and is a draft, not lawyer-reviewed (more: platform.md)
- evidence: Suites test-legal-pages, test-copy-claims, test-consent.

## tcktng / host-landing-page  [experience]  reuse=4 maturity=3 coupling=high effort=M
- name: Organiser / host landing page
- paths: src/app/organizer/HostLanding.tsx
- summary: Hero (text-5xl sm:text-6xl lg:text-7xl), features, 'Live in 4 steps', event types, FAQ and final CTA. Worked examples are computed from priceWithFees(100_000), PLATFORM_FEE_PERCENT_LABEL and GST_PERCENT_LABEL so copy cannot drift from checkout.
- interface: <HostLanding />
- external: lib/pricing
- parameterise: Content arrays; keep the computed-from-code pattern.
- evidence: Copy-claims tests cover it.

## vep / landing-marketing-sections  [experience]  reuse=4 maturity=3 coupling=medium effort=M
- name: Landing page section kit: hero, proof figures, product cards, principles, moments
- paths: apps/web/src/app/page.tsx, apps/web/src/components/ui.tsx
- summary: Server-rendered marketing page: pill badge, balanced gradient h1 (3.6rem), lede, primary + secondary CTA, code-drawn illustration, four Figure proof cards, 2x2 product cards with accent top bar/icon tile/eyebrow/bullets/arrow CTA, ladder chart card, three time-stamped 'moments' cards with gradient edge, dl principles grid, rule-soft divider. No pricing, FAQ or testimonial sections exist.
- interface: const PRODUCTS, PRINCIPLES, LADDER, MOMENTS arrays rendered by Home(); SectionTitle; Figure; LinkButton
- external: lucide-react, next/link
- parameterise: Move content to a typed content file; add pricing/FAQ/testimonial/CTA-band/footer-links sections; add JSON-LD and OG image.
- evidence: Rendered in screenshots 01-02; dt/dd structure fixed after axe findings (comment).

## vep / microcopy-honesty-patterns  [experience]  reuse=4 maturity=3 coupling=low effort=S
- name: Honest, never-blank microcopy patterns
- paths: apps/ai-gateway/gateway/cascade.py, apps/ai-gateway/gateway/guardrails.py, apps/web/src/app/pilot/page.tsx, apps/web/src/components/sso-button.tsx, apps/web/src/components/audit-trail.tsx
- summary: Reusable message rules: say what happened and what still works ('your question wasn't lost'), say what is not wrong ('your key is fine'), blocked actions offer a next step (tutor fallback asks the student to try step one), stubs explain state (SSO popover), empty states say how to fill them, AI involvement always labelled, safety information (helplines) always on screen.
- interface: constants ABSTENTION_PREFIX/OFFER, RATE_LIMIT_MESSAGE, DEGRADED_MESSAGE, KILLED_MESSAGE, TUTOR_FALLBACK, GENERIC_FALLBACK; web inline strings
- external: 
- parameterise: Move into a catalogue keyed by message id with locale variants and a lint that every error path has a message.
- evidence: Guardrail tests assert fallbacks; PRD rule 'never a blank screen'.

## web-dashboard / seo-aeo-accessibility-audits  [platform]  reuse=3 maturity=4 coupling=medium effort=L
- name: SEO, AEO and accessibility audit suite
- paths: src/collectors/seo.js, src/collectors/aeo.js, src/collectors/accessibility.js, src/collectors/platform.js, src/seo.js, src/seoAdvice.js, src/seoReportHtml.js
- summary: On-page SEO checks, answer-engine readiness (AI-crawler access in robots.txt weighs 6 of 12 points, llms.txt and FAQ schema reported unscored), accessibility findings with no score because automation settles about 15 of 50 WCAG criteria, CMS platform fingerprint, and the SEO report and advice renderers.
- interface: Audit functions per collector; seoReportHtml renders the client report
- external: OPENPAGERANK_KEY (separate collector), SEO_*
- parameterise: Scoring weights and advice copy are agency voice; honesty rules (no invented metrics, no legal claims) are the reusable part.
- evidence: Bodies not read by this survey; counts come from file sizes and MONITORING.md.

## clinicos / readiness-scorecard-quiz  [experience]  reuse=3 maturity=3 coupling=medium effort=M
- name: Readiness scorecard quiz (lead magnet)
- paths: frontend/src/pages/marketing/LandingPage.jsx, frontend/src/pages/marketing/ABDMScorecardPage.jsx
- summary: Multi-question scorecard that produces a score and recommendation as a lead-generation tool for ABDM readiness.
- interface: Question array plus scoring function.
- external: framer-motion
- parameterise: Question/score config, result bands and CTA as props.
- evidence: Present both embedded and as a dedicated page; read in slices.

## mrko / prospect-audit-engine  [platform]  reuse=3 maturity=3 coupling=medium effort=L
- name: Prospect website, PageSpeed and social audit with scoring
- paths: agency-os/src/app/api/research/website/route.ts, agency-os/src/app/api/research/pagespeed/route.ts, agency-os/src/app/api/research/social/route.ts, agency-os/src/lib/research.ts, agency-os/src/components/research/ResearchPanel.tsx
- summary: Server fetch with 15 s timeout extracts SEO/UX/tech signals and sitemap/robots presence, scores issues from 100 with severity penalties; pure helpers compute engagement benchmarks, CWV ratings, presence matrix, opportunities and outreach hooks.
- interface: POST/GET /api/research/{website,pagespeed,social}; research.ts exports engagementBenchmark, computeSocialInsight, rateCwv, buildPresenceMatrix, buildOpportunities, buildResearchNarrative, buildOutreachHooks.
- external: cheerio@1.2.0, PAGESPEED_API_KEY
- parameterise: Industry benchmarks, scoring weights, narrative templates, SSRF guard and auth.
- evidence: 448-line route and 424-line pure lib; routes are unauthenticated and SSRF-capable; no tests.

## picasso / landing-page-sections  [experience]  reuse=3 maturity=3 coupling=high effort=L
- name: Landing page sections (paper, ink, client chapters)
- paths: src/app/(marketing)/page.tsx, src/app/(marketing)/_sections/hero.tsx, src/app/(marketing)/_sections/chapters.tsx, src/app/(marketing)/_sections/gallery.tsx, src/app/(marketing)/_sections/product-bento.tsx, src/app/(marketing)/_sections/refusals.tsx, src/app/(marketing)/_sections/section.tsx, src/app/(marketing)/_data/frames.ts, src/app/(marketing)/_data/signature.ts
- summary: Set-on-paper landing: display hero, three full-bleed client-colour chapters, gallery, product bento of four screenshots, refusals list and an inverted-ink footer. A Section template provides a rule plus a 12-column heading and lede.
- interface: page.tsx composing _sections/*; data in _data/*
- external: 
- parameterise: Kanva, Auralite and Meridian colours and copy are hard-coded; move to a content file.
- evidence: Rendered at 1440x900 and 390x844 (shots/landing-hero-light.png, landing-chapter-kanva.png, landing-mobile.png); hero print is cut by the fold.

## picasso / landing-motion-patterns  [experience]  reuse=3 maturity=3 coupling=medium effort=M
- name: Landing motion patterns with reduced-motion fallbacks
- paths: src/components/marketing/shutter-image.tsx, src/app/(marketing)/_sections/gate-sequence.tsx, src/app/(marketing)/_sections/prompt-to-controls.tsx, src/app/(marketing)/_sections/moves.tsx, src/app/(marketing)/_sections/refusals.tsx
- summary: Clip-path image reveal (0.9s, default state visible), a 467-line scroll-pinned framer-motion sequence with SVG overlays, words fading in on view, IntersectionObserver-gated video with a poster fallback and strike-through reveals; each degrades under prefers-reduced-motion.
- interface: ShutterImage, GateSequence, PromptToControls, Moves, Refusals
- external: framer-motion ^12.4.7
- parameterise: Landing uses easing [0.16,1,0.3,1] while the app uses cubic-bezier(0.22,1,0.36,1); unify.
- evidence: Rendered; no motion tests.

## picasso / landing-claims-and-assets  [experience]  reuse=3 maturity=3 coupling=high effort=M
- name: Evidence-backed landing claims and asset script
- paths: tests/unit/marketing/landing-claims.test.ts, scripts/landing-assets.mts, scripts/contact-sheet.mts, public/landing
- summary: The page may state only counts derived from data (16-test guard) and all imagery is product output regenerated by a script (frames, rendered video via ffmpeg, optional screenshots). Pattern: marketing claims are checkable.
- interface: npm run landing:assets [-- --shots / --shots-only / --no-video]; npm run render:sheet
- external: sharp, ffmpeg (FFMPEG env var or PATH), drizzle seed database
- parameterise: Script depends on the seed database and renderer; the claims-guard idea ports directly.
- evidence: 16 claims tests; 1.8MB of regenerated assets in public/landing.

## planet-group / answer-callout  [experience]  reuse=3 maturity=3 coupling=low effort=S
- name: Direct-answer / executive-brief callout
- paths: apps/site/src/styles/brisk.css, apps/site/src/pages/guides/[slug].astro, apps/site/src/components/RegistryDetail.astro
- summary: Green-tint boxed summary with tiny uppercase label placed above the prose: a 2-sentence AEO answer from frontmatter 'answer' (guides) or description (registries). A content pattern designed for AI and snippet extraction.
- interface: .b-answer > b + p
- external: 
- parameterise: Variants (tip, warning, note) and an icon slot.
- evidence: Used on every guide and profile.

## planet-group / claim-listing-and-trust-badge  [experience]  reuse=3 maturity=3 coupling=medium effort=S
- name: Claim listing panel and embeddable trust badge
- paths: apps/site/src/components/RegistryDetail.astro, apps/site/src/components/LeadCaptureBox.astro
- summary: Sidebar panels: 'Claim and Upgrade This Profile' linking to /submit/?claim=&registry= (prefills the form) and a copyable HTML 'Featured on <brand>' badge (backlink).
- interface: /submit/?claim=<name>&registry=<key>
- external: 
- parameterise: Verification workflow, badge variants and SVG.
- evidence: Flow works end to end through the lead API.

## stridez / editorial-longform-kit  [experience]  reuse=3 maturity=3 coupling=medium effort=M
- name: Long-form editorial kit for methodology and explainer pages
- paths: src/app/methodology/layout.tsx, src/app/methodology/page.tsx, src/app/methodology/_components/editorial.tsx, src/app/methodology/_components/chapter-nav.tsx, src/app/methodology/_components/scale-rule.tsx, src/app/methodology/_components/worked-example.tsx, src/app/methodology/_components/parameters.tsx, src/app/methodology/_components/absence-table.tsx, src/app/methodology/_components/backtest-panel.tsx
- summary: Reading layout with Deck, ChapterMark, PullQuote and Body, a chapter navigator, a scale ruler, a worked-example block, parameter tables, an absence table, and a backtest panel that renders a generated report.
- interface: Deck, ChapterMark, PullQuote, Body, ChapterNav, ScaleRule, WorkedExample.
- external: 
- parameterise: Move shared chrome into a layout slot instead of the duplicated shell; swap domain tables.
- evidence: Part of the a11y e2e route list (Methodology).

## tcktng / blog-prose-and-index  [experience]  reuse=3 maturity=3 coupling=medium effort=S
- name: Blog index and prose styling
- paths: src/app/blog/(list)/page.tsx, src/app/blog/[slug]/page.tsx, src/app/blog/[slug]/layout.tsx, src/lib/blog-posts.ts
- summary: Category-chip index, .prose-eb inline style block for article body, notFound gate in layout, dynamicParams=false, 9 posts in a TS array.
- interface: blog-posts.ts array; /blog, /blog/[slug].
- external: 
- parameterise: Move prose styles into globals as a .prose token set.
- evidence: 9 published posts.

## web-dashboard / public-portfolio-page  [experience]  reuse=3 maturity=3 coupling=medium effort=M
- name: Public filterable portfolio page
- paths: src/portfolioPage.js
- summary: 527-line server-rendered light page: Manrope, h1 clamp(32px,4.4vw,44px)/800, aria-pressed filter chips with gradient pressed state, repeat(auto-fill,minmax(280px,1fr)) card grid with 168px top-anchored screenshots, IntersectionObserver reveal, reduced-motion handling, WhatsApp contact block. Rule: a portfolio is marketing, never a status page.
- interface: portfolio page renderer taking projects and agency settings
- external: /fonts route for Manrope
- parameterise: Consume shared tokens, make filters data-driven, generalise the project card fields.
- evidence: Own :root (--brand #2f80ed, --radius 16px) duplicated from the dashboard.

## web-dashboard / prospect-site-preview-families  [experience]  reuse=3 maturity=3 coupling=medium effort=L
- name: Category-themed mock site generator
- paths: src/sitePreview.js
- summary: 1,885-line generator that renders a per-business mock site from a Google listing: eleven category families (health, beauty, food, drinks, fitness, education, retail, home, lodging, studio, default), each a palette (primary, deep, tint, accent, optional dark) plus a look (hero, type, shape, ground, pattern); no script, CSP default-src 'none'; facts only from the listing with labelled 'Sample' slots; contrast held at 5:1 (white on primary) and 6:1 (white on deep).
- interface: FAMILIES, TYPE, shape and pattern tables, render function taking a place listing
- external: Google Places listing data (src/collectors/places.js)
- parameterise: Move palettes into design tokens, abstract the listing schema, expose families as a theme-pack format.
- evidence: Palettes and looks verified in source; strict CSP set in server.js (SITE_PREVIEW_CSP).

## harness / static-site-compiler  [platform]  reuse=2 maturity=4 coupling=high effort=L
- name: Static site compiler and QA
- paths: server/site, server/brain/site, shared/site.ts, shared/siteOps.ts, shared/siteSections.ts, server/engine/siteJob.ts, server/engine/siteFiles.ts, tests/site
- summary: Compiles a plan of sections and personalities into a static website with QA checks, merge and edit operations; about 26k lines plus 1,205 tests and 85 golden files. Intent detection was tuned from 51 of 204 false positives to 0 of 204.
- interface: compileSite(plan) returning files.
- external: 
- parameterise: Domain-specific; consider for the content-seo lens. GOTCHAS: golden files must be regenerated deliberately.
- evidence: TESTS: tests/site (1,205 declarations), tests/runtime/site-*.test.ts, tests/brain/site-*.test.ts, golden files in tests/site/golden.

## clinicos / roi-calculator  [experience]  reuse=3 maturity=2 coupling=medium effort=S
- name: ROI calculator widget
- paths: frontend/src/pages/marketing/LandingPage.jsx, frontend/src/pages/marketing/PricingPage.jsx
- summary: LandingPage ROICalculator: sliders for daily patients (default 35), average bill (600) and staff (2) feeding hard-coded assumptions (26 working days, 12% no-show, 8,500 per staff, 320 per patient Rx savings, 80% and 65% recovery rates, 2,999 plan price). Bug: roi = round(recovered/2999*100) is a percent but is displayed as 'x ROI' (2116 with defaults). PricingPage carries a second, different calculator (dailyPatients 40, consultationFee 500, 10% no-show, 3.5 min per patient) so the two disagree.
- interface: Inline component with useState inputs.
- external: 
- parameterise: Config of inputs, formulas and plan price; fix unit; show assumptions.
- evidence: Formulas read from source and the default-input result recomputed by hand (63,466 recovered, roi 2116).

## cohost / whats-new-changelog  [experience]  reuse=3 maturity=2 coupling=low effort=S
- name: What's New release-notes page
- paths: app/(dashboard)/whats-new/page.tsx
- summary: In-app release notes grouped by 'Wave N' with colour-coded tag pills.
- interface: Static data array rendered by the page
- external: 
- parameterise: Move entries to a data file; add RSS or dismissible dot in nav.
- evidence: Audit UI-desktop-28 (stale) and REV-dashboard-analytics-honesty-14 (overclaims).

## mrko / portfolio-cms-and-v1-rest-api  [platform]  reuse=3 maturity=2 coupling=medium effort=L
- name: Portfolio CMS with public site and API-key REST v1
- paths: agency-os/src/app/api/portfolio/projects, agency-os/src/app/api/portfolio/collections, agency-os/src/app/api/v1/portfolio, agency-os/src/app/(public)/portfolio, agency-os/src/app/(dashboard)/dashboard/portfolio, agency-os/src/components/portfolio/PortfolioNav.tsx
- summary: Projects, collections, tags and public pages with Cache-Control public s-maxage=60 swr=300 and v1 read API behind scoped keys; fires webhooks on events.
- interface: /api/portfolio/*, /api/v1/portfolio/{projects,projects/[slug],collections,collections/[slug],tags}, public /portfolio pages.
- external: pg, bcryptjs, slugify, fireWebhook
- parameterise: Fix the schema first, unify tag model and status vocabulary, generalise project to content type, restrict CORS.
- evidence: Code/DDL drift: projects.tags, status 'published', portfolio_title naming, user_agent; public detail page swallows the error and shows Not found.

## mrko / brand-voice-design-rules-kb  [experience]  reuse=3 maturity=2 coupling=high effort=S
- name: Agency brand voice and design-principles content
- paths: agency-os/src/lib/kb-seed.ts
- summary: The only written design and copy rules in the repo, seeded as knowledge-base articles: brand voice ('Professional + Inspirational. Modern + Futuristic. Direct + Crisp. Bold + Confident'), eight manifesto values, design principles (max 2 typefaces, max 3 type sizes per layout, 8pt grid, body min 14 px, line-height 1.4-1.6, never all-caps body, 1-2 primary colours), social image specs, client communication standards and response times.
- interface: 
- external: 
- parameterise: Brand-specific; lift the rule structure (voice pillars, type/spacing rules, response SLAs) as a template and enforce the rules in lint/tokens.
- evidence: The app itself violates its own rules (text down to 7 px, many sizes, 3+ palettes).

## planet-group / sponsor-roi-estimator  [experience]  reuse=3 maturity=2 coupling=medium effort=S
- name: Sponsorship ROI / price estimator
- paths: apps/site/src/pages/advertise/index.astro
- summary: Calculator: tier select, 1-25 range slider, duration pills (3/6/12 months = 5/10/20 percent off), city-volume discount (15/25/35 percent), outputs monthly, total, reach and newsletter views; 'Apply Estimate' fills the sponsor form.
- interface: #roi-tier #roi-cities #roi-months -> #roi-*-out; latestEstimate
- external: 
- parameterise: Pure function with tests, config for discounts and reach, currency formatting from Intl.
- evidence: Reach multipliers (28000, 4800 per city) are hard-coded guesses.

## dd / cta-kicker-copy-conventions  [experience]  reuse=2 maturity=2 coupling=medium effort=S
- name: Event-site copy conventions (uppercase CTAs, category kickers, metric shorthand)
- paths: index.html (visible copy), exhibitors.html (visible copy), data/exhibitors_master_directory.md
- summary: Sentence-case body copy, UPPERCASE headings and CTAs ('VIEW ALL TALKS', 'READ ALL ARTICLES', 'SUBSCRIBE ON YOUTUBE'), kicker = series name ('DD TALKS', 'SPECIAL EXHIBITIONS'), meta = 'YEAR, SERIES' ('2025, DD Talks'), metrics as 'NN+' ('15K+ Visitors', '204+ Exhibitors ->'), tagline 'Design for the People. Powered by the Community.', date 'September 18-19-20, 2026'. No exclamation marks anywhere in the visible copy.
- interface: Copy deck
- external: 
- parameterise: Copy tokens file with voice rules, CTA verb list and date/number formatters.
- evidence: Counted from the rendered DOM text. Directory page uses a different register ('Telemetry Counters', 'Verified On-Ground Layout Database', 'Headline Anchors') and a different date format ('Sept 18-20, 2026').
