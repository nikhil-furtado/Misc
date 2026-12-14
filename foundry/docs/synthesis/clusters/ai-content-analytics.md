# Cluster synthesis: AI and LLM, content and SEO, analytics and reporting

Cluster id: `ai-content-analytics`. Machine-readable twin: `ai-content-analytics.json` (same candidates with full interface, generalisation steps, dependencies, verification, lessons and risks).

## Narrative

This cluster covers 223 surveyed modules with reuse of 3 or more, drawn from 23 of the 25 repos, and condenses them into 74 candidates (6 P0, 41 P1, 27 P2) with 21 modules deferred and each deferral explained. AI and LLM work is the most duplicated: at least ten repos hand-rolled a provider client, and the best parts are scattered, namely nitksaa's never-throws client contract, content-machine's failover with cooldown and priced usage ledger, isw's forced-tool structured output with a confidence floor and degrade envelope, picasso's pure spend-cap arithmetic, stridez's blocking eval gate and vep's blocking guardrails. Foundry fuses these into a gateway, structured-output runner, pricing registry, usage ledger, controls (kill switch and caps), guardrails, grounding checker, eval harness and review queue, with Python twins only where content-machine's pipelines need them. The recurring hard lessons are that no driver has ever been run against a live key in CI, that isw shipped a nonexistent model id which silently degraded 7 of 11 features, and that mrko copied six unauthenticated JSON routes; the doctrine candidate turns these into a mechanical boundary check. Content and SEO plumbing (JSON-LD, sitemap, robots with named AI crawlers, llms.txt, legal pages, OG images) was re-implemented in at least nine repos at very different safety levels; cohost has the strictest serializer, URL caps and a linear-time markdown scanner, tcktng has the best legal document model and real-404 gating, planet-group has the best static endpoints, and web-dashboard has the only audit with honest AEO weighting. The shared rule across them is that nothing is invented: unset legal facts are omitted and surfaced as gaps, ratings are never synthesised and landing claims need evidence, which is why site-identity and seo-jsonld are P0. Analytics is strongest at the visual layer: ten repos hand-built SVG or CSS charts and only four (clinicos, content-machine, evntx, isw) use Recharts, stridez has the only tested pure chart maths and spoken summaries, edubuddy has the best component API, web-dashboard the only keyboard-operable line chart, and isw and getfit independently converged on a metric registry whose results can say 'not captured' instead of zero. The weakest areas are chart colour validation (evntx's palette validator is missing from its repo), end-to-end streaming, a real retrieval module, first-party product analytics, structured-data validation in CI and any measurement of whether AEO work gets cited. Several candidates are Python or cross-language because content-machine, vep, gmblr and web-design are Python-first; shared JSON packs for pricing, guardrails and banned phrases keep the TypeScript and Python sides from drifting.

Dependency ids that are not candidates in this file (`config-env`, `errors-core`, `logger`, `ssrf-safe-fetch`, `rate-limit`, `jobs-queue`, `feature-flags`, `audit-log`, `tokens-core`, `ui-primitives`, `db-postgres`, `email-send`, `file-storage-signed-urls`) are conventional names for foundation and platform modules owned by other clusters and must be reconciled against their canonical ids when the cluster files are merged.

## Candidates

| id | layer | primary source | priority | effort | why this source |
|---|---|---|---|---|---|
| `llm-gateway` | platform | nitksaa: src/lib/ai/client.ts, src/lib/ai/types.ts (+7) | P0 | M | nitksaa has the cleanest contract (typed result union, never throws, kill switch fail-closed, 11 test files) and is the only TypeScript implementation whose tests exercise the failure paths. |
| `seo-jsonld` | platform | cohost: lib/json-ld.ts | P0 | S | cohost has the strictest serializer (all five dangerous characters) and tests; |
| `site-identity` | foundation | tcktng: src/lib/legal.ts, src/lib/legal-docs.ts (+4) | P0 | S | tcktng's version is the best documented and already has the gaps function; |
| `dataviz-math` | foundation | stridez: src/lib/dataviz, tests/dataviz (+9) | P0 | M | stridez is the only tested, pure, typed charting maths layer (16 test files) and the only one that generates a spoken description of the data; |
| `chart-frame` | ui | edubuddy: src/components/charts/index.tsx | P0 | M | edubuddy's frame has the right API (series metadata, legend, table fallback) but a toggle bug; |
| `stat-tile` | ui | edubuddy: src/components/charts/index.tsx | P0 | S | Eight repos have a stat tile. |
| `llm-drivers` | platform | nitksaa: src/lib/ai/drivers/bedrock.ts, src/lib/ai/drivers/sarvam.ts (+1) | P1 | M | nitksaa's drivers are the only ones structured as interchangeable adapters with lazy SDK import; |
| `llm-structured-output` | platform | isw: packages/ai/src/client.ts, packages/ai/src/output-schemas.ts (+2) | P1 | M | isw is the only implementation with forced tool-call structured output, schema validation, a confidence floor and an honest degrade state; |
| `llm-pricing` | foundation | content-machine: tools/lib_usage.py | P1 | S | content-machine is the only table that records where each price came from and when it was checked, and the only one that refuses to guess; |
| `llm-usage-ledger` | platform | harness: server/engine/ledger.ts, server/engine/bgBudget.ts (+3) | P1 | M | harness's choke-point design guarantees nothing escapes the ledger, which no other repo does; |
| `ai-controls` | platform | picasso: src/lib/ledger/caps.ts, src/lib/ledger/decide.ts (+9) | P1 | M | picasso's decide.ts is the only pure, tested cap calculation and it encodes the zero-ceiling lesson; |
| `llm-gateway-py` | platform | content-machine: tools/lib_llm.py | P1 | M | Only one mature Python gateway exists; |
| `llm-usage-ledger-py` | platform | content-machine: tools/lib_usage.py, tools/api_usage.py | P1 | M | Single mature implementation. |
| `llm-guardrails` | platform | stridez: src/lib/ai/guards/index.ts, src/lib/ai/guards/input-guard.ts (+2) | P1 | M | stridez has the cleaner TypeScript API and the neutralise-never-drop principle; |
| `ai-fact-grounding` | platform | nitksaa: src/lib/ai/extract-fields.ts, src/lib/ai/draft-copy.ts (+5) | P1 | M | nitksaa's checker is domain-light and has the recombination rule (the failure mode simple substring checks miss); |
| `ai-eval-harness` | tooling | stridez: src/lib/ai/evals/types.ts, src/lib/ai/evals/run.ts (+5) | P1 | M | stridez has the only gate wired as a blocking CI step with thresholds as data; |
| `ai-run-review-queue` | platform | isw: apps/web/app/(dashboard)/admin/ai-runs, apps/web/components/admin/ai-runs-client.tsx (+4) | P1 | M | isw has the most complete run model and queue UI; |
| `ai-assist-ui` | ui | nitksaa: src/components/queue/ai-panel.tsx, src/components/merge-review/ai-explain.tsx | P1 | S | nitksaa's panel encodes the right product rule (manual path first, AI optional); |
| `ai-feature-doctrine` | process | gmblr: src/research.ts, api/app.py (+1) | P1 | S | These repos independently arrived at the same doctrine from different incidents; |
| `ai-honesty-gate-py` | platform | content-machine: tools/lib_honesty.py, tools/lib_critic.py (+3) | P1 | M | Only implementation; |
| `copy-lint` | tooling | harness: server/site/qa/, server/brain/site/slots.ts (+2) | P1 | M | Five repos each wrote a banned-word checker with a different list and different blind spots. |
| `copy-registry` | platform | gmblr: src/copy.ts, src/SiteNotice.tsx (+2) | P1 | S | gmblr has the working single-source mechanism used by both app and static page; |
| `seo-discovery-routes` | platform | cohost: app/sitemap.ts, app/robots.ts (+8) | P1 | M | cohost's version is the only one with a URL cap, a build-stable lastModified, a tested site-url resolver and a named AI-crawler policy; |
| `seo-next-metadata` | platform | nitksaa: src/app/layout.tsx, src/app/robots.ts | P1 | S | Three near-identical root layouts; |
| `seo-static-site-kit` | platform | planet-group: apps/site/src/pages/sitemap.xml.ts, apps/site/src/pages/registry-sitemap.xml.ts (+7) | P1 | M | planet-group generates every endpoint from data and switches policy on a preview flag; |
| `seo-html-parsers` | platform | web-dashboard: src/collectors/html.js, src/collectors/robots.js (+2) | P1 | M | Only implementation; |
| `seo-audit` | tooling | web-dashboard: src/collectors/seo.js, src/collectors/aeo.js (+5) | P1 | M | web-dashboard has the best fetch hygiene (SSRF guard, capped reads) and the only intellectually honest AEO scoring; |
| `og-brand-assets` | tooling | cohost: scripts/generate-brand-assets.mjs, public/manifest.json (+8) | P1 | S | cohost's sharp-based script is simplest and produces the PNGs that matter; |
| `og-image-routes` | platform | tcktng: src/app/api/og/route.tsx, src/app/api/icon/route.tsx (+2) | P1 | S | tcktng has the abuse controls (clipping and rate limit) that a public image endpoint needs and the only Indic text handling; |
| `markdown-lite-renderer` | ui | cohost: lib/public-site/inline-markup.ts, app/blog/[slug]/page.tsx (+1) | P1 | S | cohost's scanner is the only linear-time implementation and has an adversarial test; |
| `blog-engine` | ui | cohost: app/blog/(index)/page.tsx, app/blog/(index)/loading.tsx (+13) | P1 | M | cohost has the full pipeline (index, article, admin, slug safety, image handling); |
| `legal-pages-kit` | ui | tcktng: src/components/legal/LegalDoc.tsx, src/lib/legal-docs.ts (+7) | P1 | M | tcktng's Block-union document model and test script is the most complete and keeps policies as data; |
| `i18n-core` | foundation | stridez: src/lib/i18n/config.ts, src/lib/i18n/index.ts (+4) | P1 | M | stridez has the catalogue machinery and tests; |
| `marketing-sections` | ui | clinicos: frontend/src/pages/marketing/LandingPage.jsx | P1 | M | No single implementation is complete; |
| `marketing-shell` | ui | clinicos: frontend/src/components/marketing/Navbar.jsx, frontend/src/components/marketing/Footer.jsx | P1 | S | Only implementation; |
| `pricing-surface` | ui | clinicos: frontend/src/pages/marketing/LandingPage.jsx, frontend/src/pages/marketing/PricingPage.jsx | P1 | S | clinicos has the toggle; |
| `consent-attribution` | platform | tcktng: src/lib/consent.ts, src/lib/attribution.ts (+5) | P1 | M | Only implementation, with scripted tests. |
| `public-site-template` | template | isw: apps/site/src, apps/site/app (+4) | P1 | M | isw's site is the only complete example of a public site decoupled from the platform database with e2e tests against a mock API. |
| `chart-line-area` | ui | edubuddy: src/components/charts/index.tsx | P1 | M | edubuddy has the richest API; |
| `chart-bars` | ui | edubuddy: src/components/charts/index.tsx | P1 | M | edubuddy's three components share one API and the frame; |
| `chart-micro` | ui | picasso: src/components/ui/sparkline.tsx, src/components/ui/sparkline-path.ts (+6) | P1 | S | picasso separates the pure path function from the component; |
| `meters-gauges` | ui | evntx: packages/ui/src/components/readout.tsx, packages/ui/src/components/meter.tsx (+2) | P1 | S | evntx's set is the most complete and typed; |
| `chart-palette-tokens` | design | evntx: packages/ui/src/components/chart.tsx, apps/web/src/app/globals.css (+1) | P1 | S | evntx's token set is the only one validated against a documented method, but its validator is missing, so the validator must be written. |
| `metric-registry` | platform | isw: packages/metrics/src, apps/web/lib/queries/leadership.ts (+2) | P1 | M | isw and getfit independently built the same idea; |
| `report-ranges` | platform | getfit: src/modules/reporting/metrics.ts, src/modules/reporting/views.ts (+8) | P1 | S | getfit's range module is the only one with a span cap and future-date clamping and is covered by tests; |
| `csv-export` | platform | getfit: src/modules/reporting/reports/csv.ts | P1 | S | getfit and isw both neutralise formula injection; |
| `report-page-kit` | ui | getfit: src/components/reports/MetricGrid.tsx, src/components/reports/MetricRow.tsx (+3) | P1 | M | getfit's report parts are typed and consume the metric registry results; |
| `prompt-kit` | platform | harness: server/engine/prompts.ts, server/brain/promptEvidence.ts (+17) | P2 | M | Only harness has any of this; |
| `bm25-memory` | platform | harness: server/brain/memory.ts, server/brain/memoryIndex.ts (+6) | P2 | M | Single implementation; |
| `experiment-stats` | platform | getfit: src/modules/retention/cohort.ts, src/modules/retention/attribution.ts (+6) | P2 | M | getfit has the cleanest and best-tested holdout and lift math; |
| `ai-media-adapters` | platform | picasso: src/lib/adapters/types.ts, src/lib/adapters/base.ts (+11) | P2 | M | picasso's contract (estimate before submit, guard, store results) is the most complete and priced; |
| `agent-runtime-kit` | tooling | harness: server/adapters/process.ts, server/adapters/env.ts (+26) | P2 | M | Only harness does this; |
| `llm-cascade-router` | platform | vep: apps/ai-gateway/gateway/cascade.py, apps/ai-gateway/gateway/config.py (+8) | P2 | M | Only implementation. |
| `intent-router` | platform | getfit: src/modules/conversations/intent.ts, src/modules/conversations/reply-mode.ts (+2) | P2 | S | Single implementation with tests. |
| `ai-copy-critic-humanizer` | platform | content-machine: tools/lib_humanizer.py, tools/lib_honesty.py (+4) | P2 | M | Only implementation. |
| `llm-extraction-jobs` | platform | tcktng: src/lib/event-extraction.ts, src/app/api/events/ai-fill/route.ts (+4) | P2 | M | tcktng handles three input kinds and has scripted tests; |
| `explainable-score` | platform | getfit: src/modules/retention/risk.ts, src/modules/retention/risk.test.ts (+1) | P2 | S | getfit is tested and pure; |
| `forecast-scoring-py` | platform | gmblr: engine/evaluation.py, engine/calibration.py (+4) | P2 | S | Only implementation; |
| `a11y-static-audit` | tooling | web-dashboard: src/collectors/seo.js, src/collectors/aeo.js (+5) | P2 | M | Only implementation, and its refusal to invent a score is the right design. |
| `public-static-pages-kit` | platform | gmblr: public/about.html, public/404.html (+9) | P2 | M | Only implementation of operator-driven static pages; |
| `editorial-lifecycle` | platform | planet-group: apps/site/src/lib/city.ts (visible, PUBLISH_ONLY), apps/dashboard/src/lib/cities.ts (updateReviewStatus, getCityReviewItems) (+4) | P2 | M | planet-group has the review workflow; |
| `lead-magnet-tools` | ui | cohost: components/marketing/ToolPage.tsx, components/marketing/CalcSlider.tsx (+7) | P2 | M | cohost's shell is clean and SEO-wired; |
| `marketing-page-templates` | ui | clinicos: frontend/src/pages/marketing/CompetitorHub.jsx, frontend/src/pages/marketing/CompetitorDetail.jsx | P2 | M | No overlap; |
| `directory-monetisation-kit` | vertical | planet-group: apps/site/src/styles/brisk.css, apps/site/src/pages/guides/[slug].astro (+6) | P2 | M | Only implementation; |
| `ga4-tag-tools` | tooling | web-design: tools/update_ga4_tag.py, tools/verify_live_ga4.py | P2 | S | Only implementation. |
| `gsc-search-analytics` | tooling | planet-group: tools/gsc.mjs | P2 | S | planet-group's client is small, dependency-free and complete for the API call; |
| `static-article-generator` | tooling | web-design: tools/build_gap_articles.py, tools/gap_articles_data_1.py (+2) | P2 | M | Only implementation; |
| `chart-heatmap-grid` | ui | nitksaa: src/components/coverage/coverage-grid.tsx, src/components/coverage/grid-keyboard.tsx (+2) | P2 | M | nitksaa has the keyboard model (a heatmap without it is mouse-only); |
| `chart-insight-engine` | platform | harness: server/report/studio/chart/, scripts/studio-charts.ts | P2 | L | Only implementation, with tests; |
| `report-registers` | platform | evntx: packages/core/src/reporting, apps/web/src/server/routers/reporting.ts (+2) | P2 | M | Only implementation with scoped access, size policy and audit; |
| `saved-views-digests` | platform | isw: apps/web/lib/actions/saved-views.ts, apps/web/lib/queries/saved-views.ts (+7) | P2 | M | Only implementation. |
| `series-forecast` | platform | clinicos: backend/src/services/analytics.js, backend/src/routes/superadmin.js (+1) | P2 | S | Only implementation; |
| `social-metrics-sync` | platform | content-machine: tools/lib_metrics_sync.py, tools/lib_direct_metrics.py (+4) | P2 | M | Only implementation; |
| `flutter-dataviz-kit` | ui | rolo: lib/features/dashboard/presentation/dashboard_screen.dart, lib/features/analytics/presentation/analytics_screen.dart (+2) | P2 | M | Only Flutter implementation in the portfolio. |

Track and absorbed modules per candidate are in the JSON. Priority P0 is the short list every new app needs: `llm-gateway`, `seo-jsonld`, `site-identity`, `dataviz-math`, `chart-frame`, `stat-tile`.

## Gaps: capabilities every new app needs that no repo implements well

- First-party, consent-aware product analytics (event tracking, funnels, retention) with a privacy-friendly default: the portfolio has only an unauthenticated page-view counter (mrko) and tcktng's attribution cookie.
- End-to-end LLM streaming (token streaming to the browser with cancellation, backpressure and partial display): stridez has the only provider-level SSE reader and it has never run against a live key; vep wraps a finished result in SSE frames.
- Live provider contract tests and a model/price refresh routine: no portfolio repo runs its drivers against real keys in CI, model ids and prices are maintained by hand and isw's nonexistent model id went unnoticed.
- Prompt-injection and output defence beyond regex pattern packs (a classifier tier, tool-use sandboxing, secret and PII scanning of outputs).
- A reusable retrieval module: harness has an optional local-embedding path inside its memory, picasso has pgvector knowledge tables and vep has hashed bag-of-words; none is a general embedder plus vector store with evals.
- LLM-as-judge evaluation with calibration against human labels: every eval harness in the portfolio is deterministic.
- Per-tenant and per-plan AI quotas tied to entitlements: caps today are global or per-brand, not driven by a billing plan.
- A runnable chart palette validator (contrast against surfaces and colour-vision-deficiency simulation) and visual regression tests for charts; evntx documents a validator that is not in its repository.
- Structured-data validation against schema.org in CI and rich-result checks; no repo validates its JSON-LD beyond parsing it.
- Measurement of AEO/GEO outcomes (actual citations in AI answers); the audit tools measure readiness only, and the benefit of llms.txt is unproven.
- A single kit of honest async states (loading, empty, not captured, stale, failed) with shared copy; pieces exist in vep microcopy, edubuddy ChartFrame and isw MetricTile but no one packages them.
- Consent management beyond a cookie notice: region-aware defaults, a consent record store and data-subject export.
- Report delivery beyond CSV: XLSX/PDF templates, scheduled report packs and a print or PDF rendering pipeline with tested page breaks.
- A currency-aware money and number formatting module shared by reports, pricing and cost displays (currently re-implemented as integer minor-unit helpers in getfit, picasso and evntx).

## Deferred modules

- `harness/creative-engine-knowledge`: Brand- and domain-specific data tables for post and image direction, licence unchecked; no generic API to extract.
- `mrko/ai-marketing-copy-generator`: Unauthenticated domain route that duplicates the llm-json pattern; replaced by llm-structured-output plus copy-lint; nothing to extract.
- `mrko/ai-sales-drafting`: Domain-specific sales prompts behind unauthenticated routes; the pattern is superseded by llm-structured-output.
- `picasso/scorer-http-service-and-client`: Domain-specific asset scorer service; the fail-closed remote client pattern is captured in ai-feature-doctrine.
- `clinicos/ai-endpoint-contracts-soap-scribe`: Heuristic stubs with no model behind them; contract shapes are domain-specific clinical notes.
- `edubuddy/ai-guardrails-copilot-governance`: Schema-only governance (agent permission ceiling, session log, usage budget) bound to edubuddy's RBAC; belongs to the auth/RBAC cluster; budget part covered by ai-controls.
- `rolo/business-card-ocr-gemini-pipeline`: Flutter client with ML Kit OCR and a client-side hard-coded model key (unsafe pattern); extraction lessons live in llm-extraction-jobs.
- `mrko/ai-studio-panel`: Two-panel generator UI that POSTs to the unauthenticated generate route and falls back to a hard-coded caption bank; replaced by ai-assist-ui and llm-structured-output.
- `content-machine/brand-discovery-profile`: Content-engine vertical (brand discovery and versioned profile) tightly coupled to content-machine's pipeline; belongs in a content-engine vertical, not the core library.
- `content-machine/cm-public-share-pages`: Brand-coloured public bio, report and calendar pages specific to content-machine's product; revisit when a share-page need appears in two apps.
- `harness/brand-book-and-health`: Large unread brand-book UI and deterministic health scoring (brandLexicon, logoGeometry) coupled to harness's brand model; extract only if the design cluster adopts a brand-book feature.
- `harness/site-generator-engine`: Code-driven site generator is about 26k lines, coupled to harness's engine and brain; too large to generalise in a day and overlaps the template layer.
- `mrko/portfolio-cms-and-v1-rest-api`: Portfolio CMS with API-key REST v1 is a domain feature; the API-key part belongs to the platform/API cluster.
- `web-dashboard/prospect-site-preview-families`: Category-themed mock site generator used for sales previews; niche tool of one product.
- `web-dashboard/public-portfolio-page`: Public filterable portfolio page specific to web-dashboard's product; covered by blog-engine/marketing patterns if needed.
- `mrko/brand-voice-design-rules-kb`: Agency-specific brand voice and design principles seeded as knowledge-base articles (typeface, type-size, 8pt grid rules); design principles belong to the design-system cluster and the voice rules are covered by copy-lint packs.
- `cc/analytics-kpi-rollup-and-reports`: Agency analytics rollup with fabricated numbers (Math.random placeholders); anti-pattern, nothing safe to extract.
- `mrko/page-view-analytics`: Unauthenticated page-view tracking route and dashboard; a first-party analytics module needs to be designed fresh (listed as a gap) rather than copied.
- `vep/set-based-analytics-dashboards`: Education-specific mastery and at-risk dashboards; the set-based SQL lesson is captured in metric-registry.
- `gmblr/walk-forward-prospective-evidence-pipeline`: Racing-specific pipeline coupled to gmblr's data; the scoring core lives in forecast-scoring-py.
- `web-design/wp-mu-plugin-ga4-injector`: WordPress MU-plugin deployed over SSH with insecure host-key checking disabled; rejected on security grounds, ga4-tag-tools covers the need.
