# analytics-reporting  (84 modules in 22 repos)

Each entry: repo / module id, scores, source paths, summary, interface, external deps, what to parameterise.

## edubuddy / stat-tile-and-hero-figure  [experience]  reuse=5 maturity=4 coupling=low effort=S
- name: StatTile (KPI card) and HeroFigure (one number per view)
- paths: src/components/charts/index.tsx
- summary: StatTile: label (12px ink-3), value (26px/600, -0.02em), optional delta with triangle glyph coloured by (direction x upIsGood) so a rising withdrawal rate is bad, optional deltaPeriod, sparkline trend and hint; tone good/warning/critical recolours the value with -ink tokens. HeroFigure: uppercase label, 48px/600/1.05 value with -0.03em tracking, caption; documented rule of exactly one per screen.
- interface: StatTile({label, value: string, delta?, deltaPeriod?, upIsGood?, trend?, hint?, tone?, className?}); HeroFigure({label, value, caption?, tone?}).
- external: react ^19.2.8, tailwindcss ^4.3.3, clsx ^2.1.1, tailwind-merge ^3.6.0
- parameterise: Constrain caption width (max-w-prose, min-w-0) so the stat grid cannot be crushed; accept a delta formatter/unit; widen tone to the shared Tone type; add loading skeleton and link variant.
- evidence: StatTile and HeroFigure appear on all three pages in both themes (screenshots exp-01..04). Defects: HeroFigure's long caption squeezes the sibling StatTile grid on /fees at 1440 (tiles overlap, exp-03); delta prints a bare number with toFixed(1) and no unit; tone does not support 'serious'.

## evntx / readout-instruments  [experience]  reuse=5 maturity=4 coupling=low effort=M
- name: Readouts, meters and micro-charts
- paths: packages/ui/src/components/readout.tsx, packages/ui/src/components/meter.tsx, packages/ui/src/components/metric-delta.tsx, packages/ui/src/components/kpi-card.tsx
- summary: Readout and container-query ReadoutStrip (hero figures with units, deltas, sparkline), Gauge, MicroBars, SplitBar, 20-segment SegmentMeter with over-budget segments and UtilisationBar with reference tick, all in SVG/CSS with role=meter.
- interface: Readout, ReadoutStrip, Sparkline, Gauge, MicroBars, SplitBar, SegmentMeter, UtilisationBar
- external: 
- parameterise: Units and tone mapping.
- evidence: 337-line readout; used on dashboard and all report pages; specimen Instruments section (shots/02).

## evntx / chart-panel-kit  [experience]  reuse=5 maturity=4 coupling=low effort=M
- name: Accessible chart panel kit
- paths: packages/ui/src/components/chart.tsx, apps/web/src/app/globals.css
- summary: Recharts wrapper with ChartContainer, tooltip and legend, ChartPanel with a Chart / Table toggle (accessible twin), legend-to-live-readout bridge, a validated 8-slot categorical palette and a 4-step sequential ramp (reversed in dark), flat bars, no load animation.
- interface: ChartContainer, ChartPanel({title,headline,table}), ChartReadoutBridge, --viz-1..8, --viz-seq-1..4
- external: recharts 3
- parameterise: Series slot colours; keep the table twin mandatory.
- evidence: 479 lines; Charts section in specimen (shots/04); DESIGN.md section 10 rules.

## harness / chart-engine-insight  [experience]  reuse=5 maturity=4 coupling=low effort=M
- name: Chart engine with form selection and no-model insights
- paths: server/report/studio/chart/, scripts/studio-charts.ts
- summary: 16 chart kinds (column, bar, stacked, line, area, slope, dumbbell, waterfall, bullet, small multiples, scatter, heat-table, part-to-whole, donut, pie); select.ts chooses the form from the data; insight.ts computes action-title headline and alt text with en-IN and en-US number locales; colour-blind-safe series colours.
- interface: ChartKind (spec.ts), select.ts, insight.ts, SVG emit
- external: 
- parameterise: Expose theme tokens from the app CSS so dashboards can reuse the same engine.
- evidence: chart behaviour exercised through the tests/brain report and deck tests (a dedicated chart test file was not confirmed); used in deck output and sheet export

## picasso / cost-ledger-and-spend-caps  [platform]  reuse=4 maturity=5 coupling=medium effort=L
- name: Integer-minor-unit cost ledger, reservations and caps
- paths: src/lib/ledger/caps.ts, src/lib/ledger/decide.ts, src/lib/ledger/record.ts, src/lib/ledger/snapshot.ts, src/lib/ledger/period.ts, src/lib/ledger/report.ts, src/lib/ledger/economics.ts, src/lib/ledger/errors.ts, src/lib/ledger/index.ts, src/lib/db/schema/governance.ts, src/lib/db/rls.sql
- summary: cost_ledger stores integer minor units with three CHECK constraints (non-negative). computeCostMinor is the only place cost is derived (half-up) ...
- interface: computeCostMinor(units, unitPriceMinor), estimateCall, sumEstimates, recordCall, recordCallOnce, recordCancelledCall, capState, capSnapshot ...
- external: tenant-rls-scoped-db, alerts-dedupe-sweep, tenants.monthly_cap_minor, per_asset_ceiling_minor, currency and timezone settings
- parameterise: Call kinds (orchestration, generation, evaluation, repair, finishing) and the brand scope; currency and period rules ...
- evidence: tests/unit/ledger/{caps.db,record.db,snapshot.db,alerts.db,economics.db}.test.ts plus decide, period, report, reporting-period ...

## stridez / dataviz-svg-foundation  [experience]  reuse=5 maturity=4 coupling=low effort=M
- name: Dependency-free SVG chart foundation with accessible descriptions
- paths: src/components/dataviz/primitives.tsx, src/components/dataviz/index.ts, src/lib/dataviz/, tests/dataviz/primitives.test.tsx, tests/dataviz/scales.test.ts, tests/dataviz/path.test.ts, tests/dataviz/geometry.test.ts, tests/dataviz/palette.test.ts, tests/dataviz/describe.test.ts
- summary: VizFigure, VizEmpty, VizLegend, VizNote, VizScroller and TrendMark primitives with a library of scales, nice ticks, path and arc geometry, series helpers, a palette that wraps after six series and a heat-level function, plus describe.ts that generates screen-reader sentences for each chart. Server components, no chart library (D5).
- interface: VizFigure, VizEmpty, VizLegend, VizNote, VizScroller, TrendMark, vizVar, heatLevel, heatFill, niceTicks, arcPath, stadiumPath.
- external: 
- parameterise: Rename racing helpers (goingVar, classBandVar, gradeVar) into a generic status-colour map.
- evidence: Eight dataviz unit tests for math and descriptions; chart components tested separately.

## tcktng / charts-svg-lite  [experience]  reuse=5 maturity=4 coupling=low effort=S
- name: Dependency-free SVG chart set
- paths: src/app/organizer/charts.tsx
- summary: Server components: BarChart (3 y labels, optional peak in accent, projected bars dashed), LineChart (viewBox 100x40, solid #a78bfa plus dashed accent projection, capacity line), HBars, HeatStrip (rgba(124,58,237, 0.14 + v/max*0.62)), Sparkline, and AsTable ('View as table' details) for non-visual access.
- interface: BarChart, LineChart, HBars, HeatStrip, Sparkline, AsTable.
- external: 
- parameterise: Series colours to tokens; add legend and more axis ticks.
- evidence: All organiser analytics.

## web-dashboard / svg-line-chart-a11y  [experience]  reuse=5 maturity=4 coupling=low effort=M
- name: Dependency-free accessible SVG line chart
- paths: dashboard/app.js, dashboard/styles.css
- summary: lineChart() with niceScale snapping steps to 1/2/2.5/5 x 10^n, HTML axis labels so type does not scale with the viewBox, named formats (ms, position, count, plain) and granularities (day, month), options invert, gaps, partialLast (dashed tail to hollow dot), references, point note and mark, unique gradient ids via chartSeq, tooltip and crosshair, arrow/Home/End/Esc keyboard stepping on a tabindex=0 role=img SVG, and an sr-only data table per chart.
- interface: lineChart({series, format, granularity, invert, gaps, partialLast, references, ...}), bindCharts(scope), niceScale(min, max, {target, zeroBased})
- external: 
- parameterise: Extract from app.js globals, inject locale, add bar and area types, add formats beyond ms/position/count.
- evidence: app.js niceScale ~1250, lineChart ~1376, bindCharts ~1637; static twin of the chart in src/seoReportHtml.js; day labels use browser locale while month labels pin en-GB (inconsistency).

## content-machine / cm-analytics-charts  [experience]  reuse=4 maturity=4 coupling=low effort=M
- name: Analytics charts, KPI tiles and heatmap
- paths: dashboard/src/pages/analytics/charts.jsx, dashboard/src/pages/analytics/Heatmap.jsx, dashboard/src/ui/primitives.jsx, dashboard/src/styles/pages.css
- summary: Recharts small multiples with synced hover and bar fallback under 10 points, a platform comparison table with inline bars, a 7x24 best-times heatmap with role=img and table fallback, StatTile KPI grid, chart palette from tokens, and observational wording rules.
- interface: 
- external: recharts, date-fns
- parameterise: Metric names, caution copy, series colours.
- evidence: Charts read var(--chart-*); accessible table-view fallback; copy 'Too few posts to compare'.

## getfit / metric-registry-and-reports  [platform]  reuse=4 maturity=4 coupling=medium effort=L
- name: Metric registry, report catalogue, URL ranges and CSV exports
- paths: src/modules/reporting/metrics.ts, src/modules/reporting/views.ts, src/modules/reporting/reports/catalogue.ts, src/modules/reporting/reports/range.ts, src/modules/reporting/reports/exports.ts, src/modules/reporting/reports/builders.ts, src/modules/reporting/reports/csv.ts, src/modules/reporting/reports/ledger.ts, src/modules/reporting/reports/request.ts, src/modules/reporting/reports/reach.ts
- summary: Each metric declares id, label, unit, group, definition, formula in words, sources, caveats, higherIsBetter, periodScoped and a compute that returns rupees, count, ratio or not_measured (never a fabricated zero). Reports are a catalogue of 8 keys with URL-addressable ranges (MAX_REPORT_DAYS 400), CSV export and per-person visibility.
- interface: metric definition shape, report catalogue entries, range parser, CSV exporters
- external: 
- parameterise: Metric list and report keys; keep the registry shape.
- evidence: src/modules/reporting has 8 test files and 88 cases; e2e/reports.spec.ts.

## getfit / svg-chart-kit  [experience]  reuse=4 maturity=4 coupling=low effort=M
- name: Hand-drawn SVG BarChart, LineChart, HeatGrid with data-table fallback
- paths: src/ui/charts/shared.tsx, src/ui/charts/BarChart.tsx, src/ui/charts/LineChart.tsx, src/ui/charts/HeatGrid.tsx, src/ui/charts/index.ts
- summary: No chart library. Charts are role=img SVG using the chart-1..5 tokens (5 series max), niceScale axes, a halo behind marks, a legend, native tooltips and a visually hidden data table carrying the same numbers; bar-in clip-path entrance.
- interface: <BarChart series data>, <LineChart>, <HeatGrid>, niceScale()
- external: 
- parameterise: 
- evidence: Charts are checked by axe; tokens are shared with the print rules.

## gmblr / definition-list-facts-and-metric-grid  [experience]  reuse=4 maturity=4 coupling=low effort=S
- name: Definition-list facts and metric grid
- paths: src/styles.css:1280-1299, src/styles.css:1377-1397, src/research.css:631-646, src/research.css:820-838, src/research.css:899-944, src/ResearchView.tsx:837-908
- summary: dl-based key/value presentation in four densities: .facts (rows with hairlines, bold right-aligned dd), .payoff (large 1.8rem amounts, tabular), .research-quote-result (two-column label/value), .research-scorecard dl (auto-fit minmax(150px,1fr) grid; uppercase 0.75rem letter-spaced dt, 1.375rem 800 dd with small caption). Evidence dl collapses to one column at <=700px.
- interface: dl.facts, dl.payoff, dl.research-scorecard, dl.research-evidence
- external: 
- parameterise: Create <StatGrid items/> and <KeyValueList/>; add trend/delta slot and a Skeleton state.
- evidence: Semantic dl/dt/dd throughout; numbers use tabular-nums.

## harness / confidence-gauge-sparkline  [experience]  reuse=4 maturity=4 coupling=medium effort=S
- name: Segmented gauge, progress bar, sparkline, factor bars
- paths: src/components/ui/Gauge.tsx, src/components/ui/Charts.tsx, tests/pages/theme-css.test.ts
- summary: 20-segment capacity Gauge with four confidence encodings (solid, hatched, desaturated plus clock, dotted) distinguishable in grayscale; 24-segment ProgressBar with indeterminate scan; SVG Sparkline with gaps, step and markers; signed FactorBars for 'Why?' explanations.
- interface: Gauge, ProgressBar, Sparkline, sparkPaths, gaugeSegments, FactorBars, FactorBar
- external: 
- parameterise: Confidence state names are domain terms; rename to estimated/stale generic data-quality states.
- evidence: pure gaugeSegments() and sparkPaths(); light-theme gauge specificity guarded by test; screenshots shots/sg-gauges-dark.png

## isw / metrics-semantic-layer  [platform]  reuse=4 maturity=4 coupling=medium effort=M
- name: Semantic metrics layer with memoised queries and documented formulas
- paths: packages/metrics/src, apps/web/lib/queries/leadership.ts, apps/web/app/(dashboard)/leadership, apps/web/lib/api/public-metrics.ts
- summary: Rule: no ad-hoc SQL in components; each metric is defined once with a description, formula and caveats. createQueryMemo shares identical sub-queries across a registry pass. Edition, club (lifecycle, usage, cohort), leadership, analytics, data-quality, gate-health and lead-score metrics, plus a public allowlist.
- interface: Metric result type with label, unit, value, notCaptured, asOf, definition, formula, source and caveats (types.ts); createQueryMemo()/noMemo (memo.ts); sumByCurrency and currency helpers (money.ts); edition, gate-health, analytics, club-lifecycle, club-metrics, club-usage, data-quality, lead-score and leadership metric functions.
- external: @isw/db
- parameterise: Move generic types, memo and money to a base package; per-app metrics register themselves.
- evidence: club-card-analytics.spec.ts, leadership and analytics specs; 5.4k lines; PRD section 10.

## isw / metric-tile-provenance  [experience]  reuse=4 maturity=4 coupling=low effort=S
- name: MetricTile with provenance tooltip and 'Not captured' state
- paths: packages/ui/src/components/metric-tile.tsx
- summary: KPI tile (plain or card variant, accents orange/green/navy/gold/red/blue) whose tooltip shows definition, formula, source and as-of; renders 'Not captured' rather than zero or blank; optional progress bar (role=progressbar) and auto-toned delta.
- interface: <MetricTile label value delta deltaTone provenance notCaptured size variant icon accent progress/>
- external: 
- parameterise: None.
- evidence: Implements PRD rule 'numbers carry provenance'; used by the Today view and impact grids.

## picasso / dependency-free-charts  [experience]  reuse=4 maturity=4 coupling=medium effort=M
- name: Dependency-free charts with spoken summaries
- paths: src/components/ui/sparkline.tsx, src/components/ui/sparkline-path.ts, src/components/cost/stacked-bar.tsx, src/components/cost/trend-chart.tsx, src/components/cost/cap-meter.tsx, src/components/ui/meter.tsx, src/components/ui/stat.tsx, tests/unit/ui/sparkline-path.test.ts
- summary: SVG and div-based charts with no chart library: Sparkline (pure path builder), StackedBar with a hatched provisional segment and spoken summary, TrendChart with dashed baseline, null gaps and a visually hidden data table, Meter and Stat. All carry role=img or role=meter with a text alternative.
- interface: Sparkline, buildSparkline, StackedBar, TrendChart, CapMeter, Meter, Stat
- external: 
- parameterise: StackedBar and TrendChart take cost row shapes; generalise inputs. Add tooltip and crosshair interaction if needed.
- evidence: 8 sparkline-path tests; StackedBar and TrendChart rendered in shots/system-light.png and shots/system-dark.png.

## stridez / dataviz-series-charts  [experience]  reuse=4 maturity=4 coupling=medium effort=M
- name: Series charts: RatingCurve line, FormSpark micro-bars, LedgerBadge donut
- paths: src/components/dataviz/rating-curve.tsx, src/components/dataviz/form-spark.tsx, src/components/dataviz/ledger-badge.tsx, tests/dataviz/rating-curve.test.tsx, tests/dataviz/form-spark.test.tsx, tests/dataviz/ledger-badge.test.tsx
- summary: RatingCurve is a 720x240 line chart with a sparkline mode, line breaks at absent values, hollow dashed provisional points, CSS-only hover and focus readout and a wipe reveal; FormSpark is a six-bar micro chart in three sizes coloured by class band; LedgerBadge is a deliberately plain donut in three sizes.
- interface: RatingCurve({points,variant}), FormSpark({runs,size}), LedgerBadge({won,lost,size}).
- external: 
- parameterise: Generalise the field names (rating, class band) into series and category props.
- evidence: Component tests plus a live RatingCurve exhibit on /premium in the screenshots.

## tcktng / consent-and-attribution  [platform]  reuse=4 maturity=4 coupling=low effort=S
- name: Cookie consent and last-touch UTM attribution
- paths: src/lib/consent.ts, src/lib/attribution.ts, src/middleware.ts, src/components/CookieNotice.tsx, src/app/cookies/, scripts/test-consent.ts, scripts/test-attribution.ts
- summary: Edge-safe consent cookie (all/essential) that gates an optional first-party attribution cookie (eb_attr, 30 days) recording UTM or referrer, copied onto the Order at checkout and grouped into friendly source labels.
- interface: consent.ts: CONSENT_COOKIE 'eb_consent', parseConsent, writeConsentCookie, readConsentCookie. attribution.ts: ATTR_COOKIE 'eb_attr', ATTR_MAX_AGE, Touch, touchFromRequest(url, referer), encodeTouch, readTouch, sourceLabel(order) (more: platform.md)
- external: 
- parameterise: Cookie names, friendly source table, order fields (utmSource, referrerHost, promoterLinkId).
- evidence: Suites test-consent, test-attribution, test-legal-pages (cookie inventory).

## web-dashboard / micro-charts-sparkline-strip-rail  [experience]  reuse=4 maturity=4 coupling=low effort=S
- name: Sparkline, uptime strip, band rail, histogram and mini-bar
- paths: dashboard/app.js, dashboard/styles.css
- summary: sparkline(series, {width,height}) SVG, uptimeStrip(series, days=30) with data-state up/partial/down/none cells (22px, 2px gaps), bandRail position bands with legend, .histo, .mini-bar and .cannibal-rail CSS bars.
- interface: sparkline(series, opts), uptimeStrip(series, days), bandRail(bands, total, unread)
- external: 
- parameterise: Accept generic state maps and labels instead of monitoring vocabulary.
- evidence: app.js sparkline ~3135, uptimeStrip ~1756, bandRail ~3230; a static variant exists in src/clientPortal.js.

## web-design / ga4-single-tag-and-live-verifier  [platform]  reuse=4 maturity=4 coupling=medium effort=S
- name: GA4 single-tag enforcer and live propagation verifier
- paths: tools/update_ga4_tag.py, tools/verify_live_ga4.py
- summary: Ensures exactly one gtag/js and one gtag config per page (raises on unexpected IDs) and polls live URLs with a cache-buster until the new tag is served.
- interface: python tools/update_ga4_tag.py; python tools/verify_live_ga4.py.
- external: requests, GA4_MEASUREMENT_ID (public)
- parameterise: Measurement ID, URL list from sitemap, poll timeout (about 60s).
- evidence: Used after the placeholder-ID incident; URL list still lists .html paths after clean-URL migration.

## edubuddy / chart-line-area  [experience]  reuse=5 maturity=3 coupling=low effort=M
- name: LineChart (line/area with crosshair and shared tooltip)
- paths: src/components/charts/index.tsx
- summary: Multi-series SVG line chart: 2px round-joined strokes, optional single-series area fill at 10% opacity, dashed series, 4px end markers with a 2px surface ring, hover crosshair with per-series dots, a shared tooltip list, x labels every ceil(n/8), y nice ticks with yZero default, one-axis only (no dual axis by design).
- interface: LineChart({categories, series: {name, values, color?, dashed?}[], formatAs?, height?, title?, subtitle?, area?, yZero?}).
- external: react ^19.2.8, tailwindcss ^4.3.3, clsx ^2.1.1, tailwind-merge ^3.6.0
- parameterise: Guard empty series with an empty state; add touch/keyboard crosshair (arrow keys), responsive width, time-axis support, threshold line and annotation slots.
- evidence: Used on /dashboard and /fees ('Daily collection'). Both render an empty plot in the live run because collectionCurve filters on DB now() while the seed sits in Aug 2026, and the empty case emits an invalid SVG path (Chromium console error 'Expected moveto path command'). Tooltip is mouse-only (onMo…

## planet-group / kpi-stat-tile  [experience]  reuse=5 maturity=3 coupling=low effort=S
- name: KPI / stat tile
- paths: apps/site/src/styles/brisk.css, apps/dashboard/src/app/globals.css, apps/dashboard/src/components/DashboardHomeClient.tsx
- summary: Small bordered tile with a large display-font number and an uppercase micro-label; background tint cycles by nth-child on the site, set inline on the dashboard. Used in page-header KPI grids and the admin KPI strip.
- interface: .b-kpi > strong + span; .kpi > strong + span; .kpis grid auto-fit minmax(170px,1fr)
- external: 
- parameterise: Add trend delta, loading skeleton, tabular-nums, tint prop instead of nth-child and inline background; fix orphan wrap (7th tile on its own row).
- evidence: Seen on every list page and all dashboard screens.

## vep / stat-tile-sparkline-meter  [experience]  reuse=5 maturity=3 coupling=low effort=S
- name: StatTile, Sparkline, Meter and dataviz constants
- paths: apps/web/src/components/viz.tsx
- summary: StatTile (label, display-face value, optional CountUp, delta good/bad, hint, icon, 12-point sparkline with history in grey and current segment + 8px ring end marker); Meter (role=meter, aria-valuenow, 2px track); VIZ constants (series #2a78d6, status good/warning/serious/critical). Rules in header: single series, 2px lines, text never in series colour, table fallback.
- interface: <StatTile label value delta deltaGood trend hint icon count suffix>; <Sparkline points>; <Meter value label>; VIZ
- external: lucide-react, motion.tsx CountUp
- parameterise: Pull series/status colours from tokens (3 different blues are hard-coded today); add aria-label to sparkline; drive from a chart palette module.
- evidence: Used on admin and maestro dashboards; colour constants inconsistent (#2a78d6 vs token #1f6ac4).

## clinicos / linear-regression-forecasting  [platform]  reuse=4 maturity=3 coupling=low effort=S
- name: Linear regression forecasting
- paths: backend/src/services/analytics.js, backend/src/routes/superadmin.js, scratch/test-forecasting.js
- summary: Pure least-squares projection helpers used for MRR forecasting.
- interface: Forecast functions over a numeric series; GET /superadmin/forecasting.
- external: 
- parameterise: Series source and horizon.
- evidence: scratch/test-forecasting.js; MRR input wrong while plan names mismatch.

## clinicos / analytics-dashboard-queries  [platform]  reuse=4 maturity=3 coupling=medium effort=M
- name: Analytics dashboard queries
- paths: backend/src/services/analytics.js, backend/src/routes/analytics.js, frontend/src/hooks/useAnalytics.js, frontend/src/pages/Analytics.jsx
- summary: Tenant and platform aggregations with generate_series zero-fill and whitelisted ranges 7, 30, 90, 365 days.
- interface: GET /api/analytics/*, GET /superadmin/analytics/platform-deep.
- external: recharts
- parameterise: Metric registry; Redis caching.
- evidence: Analytics tests in scratch; hardcoded benchmarks violate the measured-not-assumed rule.

## clinicos / chart-theme-and-wrappers  [experience]  reuse=4 maturity=3 coupling=medium effort=M
- name: Chart theme and wrappers (recharts)
- paths: frontend/src/pages/Analytics.jsx, frontend/src/pages/PatientProfile.jsx, frontend/src/pages/superadmin/SuperAdminDashboard.jsx, frontend/vite.config.js
- summary: Dark blurred CustomTooltip, tone-keyed color maps (appointment type: appointment #3b82f6, telemedicine #8b5cf6, walk_in #10b981; status: scheduled #64748b, arrived #3b82f6, in_consultation #8b5cf6, completed #10b981, cancelled #f43f5e, no_show #f97316), gridlines #e2e8f0 and axis text #64748b, ComposedChart bar+line with dual axis and radius [6,6,0,0], donut with centred total, area wait-time chart, vitals LineChart.
- interface: Inline chart components inside 1546-line page.
- external: recharts ^3.8
- parameterise: chartTheme tokens, <ChartCard title range>, <Donut total/>, tooltip formatter prop instead of name sniffing; lazy-load the chart chunk.
- evidence: Hex values read from Analytics.jsx; tooltip hard-codes the rupee sign when series name contains revenue and ' min' for wait. vendor-charts chunk is 502KB (140KB gzip) in a real vite build.

## cohost / india-gst-fy-and-occupancy-metrics  [platform]  reuse=3 maturity=4 coupling=medium effort=S
- name: GST slabs, Indian financial year and occupancy metrics
- paths: lib/gst/calc.ts, lib/analytics/metrics.ts, lib/analytics/fy.ts, lib/analytics/commission.ts, lib/analytics/sources.ts, app/api/analytics, app/api/gst
- summary: Date-dependent Indian GST slab calculation, April-March financial-year helpers, OTA commission maths and a single definition of occupancy, ADR and RevPAR computed without walking nights.
- interface: gst calc functions, fy helpers, metrics (occupancy, ADR, RevPAR), commission.
- external: 
- parameterise: Tax regime tables and the revenue definition.
- evidence: Tests: gst, dashboard-metrics, dashboard-metrics-ranges, dashboard-fy-notes, dashboard-commission.

## cohost / css-bar-charts  [experience]  reuse=4 maturity=3 coupling=medium effort=M
- name: Hand-rolled CSS/SVG charts
- paths: app/(dashboard)/dashboard/page.tsx, app/(dashboard)/analytics/page.tsx, app/(dashboard)/expenses/page.tsx, app/admin/page.tsx, app/admin/forecasting/page.tsx, app/(dashboard)/billing/page.tsx
- summary: Monthly bar chart with rupee labels, confirmed vs projected 12-week forecast with hatched projected bars, source progress bars, occupancy heatmap, length-of-stay and lead-time histograms, segmented plan bar, activation funnel, spend-by-category bars and an SVG trial countdown ring (r=28). No chart library, axes, tooltips or legends.
- interface: Inline; data shape is arrays of {label, value} with max-normalised heights
- external: 
- parameterise: Extract <BarChart>, <ProgressBar>, <Heatmap>, <Ring> with axis, tooltip, legend, data-table fallback and token-driven series colours.
- evidence: Production dashboards; open audit UI-mobile-4 (monthly chart clipped), RV-dashboard-analytics-D8. Wide chart sits in a role=region tabIndex=0 scroller.

## content-machine / metrics-null-vs-zero-sync  [platform]  reuse=3 maturity=4 coupling=medium effort=L
- name: Metrics sync with NULL-vs-zero rule and per-age read ladders
- paths: tools/lib_metrics_sync.py, tools/lib_direct_metrics.py, tools/lib_analytics.py, tools/api_analytics.py, tools/api_metrics_sync.py, tools/metrics_fixtures.py
- summary: A post is measured by exactly one reader (a direct network reader or Postiz). MetricsReading carries only the fields the network reported; the merge rule overlays them on the previous snapshot so a fast poll cannot blank a field a slower poll filled; unreported stays NULL, never 0 (one documented omitted-means-zero case records extra_json.zero_by_omission). Ladders set how often a post of each age is read; reads count against channel budgets and a network-requested pause is remembered. lib_analytics turns snapshots into overview, top posts, best-times grid, distribution, learning, CSV import …
- interface: MetricsReader.read(channel, post, ctx), register_reader, record_reading/merge, Ladder, set_reading_enabled; analytics overview/top/best_times/learning/parse_metrics_csv.
- external: env: METRICS_SYNC_ENABLED, METRICS_SYNC_INTERVAL_MINUTES, METRICS_MAX_REQUESTS, METRICS_MAX_DIRECT_READS, METRICS_TICK_SECONDS, METRICS_START_DELAY, DIRECT_SYNC_SECONDS, DIRECT_SYNC_START_DELAY
- parameterise: The metric column set and per-network ladders; the NULL-vs-0 rule itself is fully generic.
- evidence: Tests: test_metrics_sync, test_metrics_meta, test_metrics_x, test_metrics_youtube, test_metrics_watch, test_analytics_not_reported, test_analytics_periods, test_analytics_csv_import. Gotchas: invented zeros (int(r.get(k) or 0)) were a real defect; best-times built-in windows are a labelled prior, n…

## edubuddy / chart-frame-table-fallback  [experience]  reuse=4 maturity=3 coupling=medium effort=S
- name: ChartFrame (figure, legend rule, accessible table view)
- paths: src/components/charts/index.tsx
- summary: Wrapper every chart renders inside: <figure>/<figcaption> with h3 title, subtitle, optional action and a 'Chart'/'Table' toggle (aria-expanded/aria-controls) that swaps the SVG for a real <table> built from a required tableView {columns, rows}. Legend is rendered only when legend.length >= 2 (one series is named by its title). Also holds the ValueFormat resolver (number, inr, inrCompact, percent, decimal) so Server Components pass a token, not a function.
- interface: ChartFrame({title?, subtitle?, legend?, tableView, children, className?, action?}); formatter(kind: ValueFormat).
- external: react ^19.2.8, tailwindcss ^4.3.3, clsx ^2.1.1, tailwind-merge ^3.6.0
- parameterise: Render the toggle always; add an empty/loading state slot; replace the INR-specific formatter with an injected format registry keyed by token; add download-CSV action from tableView.
- evidence: Used by BarChart, LineChart and directly by the 'Realisation by class' bars on /fees; the toggle is the documented relief for light hues below 3:1. Bug: the toggle only renders when title or action is passed, despite tableView being 'required'. Formatter imports formatINR from lib/money (India-spec…

## edubuddy / chart-bar-horizontal  [experience]  reuse=4 maturity=3 coupling=low effort=S
- name: BarChart (horizontal ranked bars)
- paths: src/components/charts/index.tsx
- summary: Hand-built SVG horizontal bars on a 640-wide viewBox: row height 30, bar max 24px, 4px radius at the data end only (square baseline), label column (default 148px, truncated at 22 chars), value label to the right, optional per-datum colour and meta in the <title> tooltip, single-hue `tone` or slot colours.
- interface: BarChart({data: ChartDatum[], formatAs?, height?, title?, subtitle?, labelWidth?, tone?, max?}).
- external: react ^19.2.8, tailwindcss ^4.3.3, clsx ^2.1.1, tailwind-merge ^3.6.0
- parameterise: Measure container width (ResizeObserver) instead of fixed 640 viewBox so type stays 12px; add keyboard focus per bar; support stacked/negative values.
- evidence: Used twice on /fees (ageing buckets with a sequential severity ramp, fee heads). Verified at 390px: viewBox scaling shrinks the 12px labels to about 5.2px effective. Zero-value rows still render a label and an axis-less '₹0'.

## evntx / reporting-registers-exports  [platform]  reuse=3 maturity=4 coupling=high effort=L
- name: Reporting registers with filters, scoped access, GST registers and async export
- paths: packages/core/src/reporting, apps/web/src/server/routers/reporting.ts, apps/web/src/server/reporting.ts, apps/web/src/lib/reporting.ts
- summary: Typed register definitions (columns, filters, scopes) read through RLS and role scoping (own events or clients), rendered as tables and charts, exported as CSV or XLSX through the reporting.export job
- interface: core/reporting: REGISTERS, registerCatalogue, registerRows, countRegisterRows, buildRegisterExport
- external: recharts ^3.10, exceljs, jobs runtime
- parameterise: Register catalogue; keep the spec shape and the scoped-read pattern.
- evidence: Three core reporting test files plus e2e reporting.spec.ts; docs/modules/reporting.md

## expenseflow / css-bar-list-chart  [experience]  reuse=4 maturity=3 coupling=low effort=S
- name: Dependency-free horizontal bar list chart with aggregators
- paths: dashboard/index.html:288-296, dashboard/index.html:1310-1368
- summary: renderBars draws label (150px, ellipsis), 6px track with fill width proportional to max (0.4s transition), value and count (Nx); groupBy helpers for category, top 8 employees, last 12 months and status in fixed order. Two fills only: red and #555.
- interface: renderBars(elId, entries, useRed), groupBy(data, key), groupByEmployee, groupByMonth, groupByStatus
- external: 
- parameterise: Series palette tokens, value formatter via Intl, accessible summary, optional real time-series and chart-library wrapper with this as the no-JS-chart fallback; move aggregation to the API.
- evidence: Rendered in exp-03. Monthly Spend Trend is a bar list not a time series (single month fills full width), no legend, axis, tooltip or text alternative, only two series colours.

## getfit / holdout-lift-attribution  [platform]  reuse=4 maturity=3 coupling=medium effort=M
- name: Holdout cohorting and lift attribution statistics
- paths: src/modules/retention/cohort.ts, src/modules/retention/attribution.ts, src/modules/retention/outcomes.ts, src/modules/retention/run.ts, src/lib/hash.ts, src/modules/retention/cohort.test.ts, src/modules/retention/outcomes.test.ts, src/modules/retention/run.test.ts
- summary: Arm assignment by pure hash of (salt, tenant, experiment, member) via stableUnitInterval; attribution uses a two-proportion z-test with a self-written erf, MINIMUM_ARM_SIZE 30, MINIMUM_PER_OUTCOME 5, ALPHA 0.05 and reports no point estimate unless significant.
- interface: assignArm, twoProportionTest, attributionReport
- external: 
- parameterise: Outcome definitions and thresholds.
- evidence: Tests for cohort, outcomes and run (which exercises attribution); there is no attribution.test.ts.

## gmblr / grouped-forecast-evaluation-calibration  [platform]  reuse=3 maturity=4 coupling=low effort=S
- name: Grouped probabilistic-forecast scoring, meeting-block bootstrap and temperature calibration
- paths: engine/evaluation.py, engine/calibration.py, engine/tests/test_evaluation.py, engine/tests/test_calibration.py
- summary: Race-weighted log loss and Brier with skill against a uniform baseline, a seeded paired meeting-block percentile bootstrap, per-segment reports, coverage accounting that forces scored + excluded = eligible, cutoff validation, golden-section temperature scaling, equal-mass reliability bins, ECE and the exact Murphy decomposition.
- interface: evaluate(rows), compare_by_meeting(a, b, repetitions=2000, seed=42), meeting_block_bootstrap(blocks), by_segment(rows, key), coverage(eligible, scored, excluded), validate_cutoff(...), fit_temperature(scored_races), reliability(rows, bins)
- external: stdlib only
- parameterise: Rename ForecastResult/meeting to generic (group, block) fields; keep seeds and the 'do not report zero loss' guards; useful for any grouped prediction or A/B comparison with clustered errors.
- evidence: 30 + 17 unit tests; used in the API scorecard and evidence endpoints and in a 392-race walk-forward; independent reviewers re-ran numbers and reproduced them.

## gmblr / walk-forward-prospective-evidence-pipeline  [platform]  reuse=3 maturity=4 coupling=high effort=L
- name: Walk-forward evaluation, immutable prospective forecasts and evidence-gate report
- paths: scripts/evaluate_model.py, scripts/publish_forecasts.py, api/app.py, api/tests/test_evaluate_model.py, api/tests/test_publish_forecasts.py, api/tests/test_evidence.py, docs/runbooks/prospective-forecasts.md, docs/research/*.md
- summary: A pipeline that fits only on earlier days, calibrates on earlier out-of-sample predictions, scores against uniform and a closing market with paired block bootstrap, publishes immutable forecasts before each race, and exposes /meetings/{id}/scorecard and /venues/{venue}/evidence whose gate status (insufficient_evidence, criteria_met_pending_review, criteria_not_met) restates pre-registered floors without enabling advice.
- interface: python scripts/evaluate_model.py HISTORY_DIR [--closing-odds DIR] --out report.json; python scripts/publish_forecasts.py --history DIR --meeting FILE --api URL; GET /meetings/{id}/scorecard; GET /venues/{venue}/evidence?model=&baseline=&max_gap_minutes=
- external: stdlib engine, env: OPERATOR_TOKEN
- parameterise: Extract the 'pre-registered gate + prospective archive + paired block bootstrap' pattern for any model-claims product (fraud, ranking, forecasting); keep model, baseline, window and floors as config.
- evidence: 14 + 17 + 7 tests; results reproducible from a documented command; 76-day corpus; independent backtest of eight methods with a pre-registered adoption rule; rehearsed on 73 days, not yet live.

## gmblr / probability-meter-and-natural-frequency  [experience]  reuse=3 maturity=4 coupling=medium effort=S
- name: Big-number chance display with meter and natural-frequency copy
- paths: src/styles.css:610-650, src/App.tsx:782-809, src/research.ts:509-512, src/ResearchView.tsx:1562-1598
- summary: Hero stat: 2.85rem/750 percentage with a smaller % glyph, a 5px aria-hidden bar underneath, and a sentence in natural frequency ('Even at 28 in 100, this horse would lose more often than it wins.'). On the desk each chance is a percent plus 'N in 100 to win' (inHundred(), '<1 in 100' floor) so low-numeracy readers have a second cue.
- interface: inHundred(p) -> string; .chance, .chance-scale
- external: 
- parameterise: Generalise as <Stat value unit caption bar/>; centralise the percent/natural-frequency formatter.
- evidence: PRD: 'Explain probability through natural frequencies when the user requests it'; participant-study task T2 (loss and no guarantee) tests the resulting understanding, but no session has been run.

## gmblr / evidence-first-claims-panels  [experience]  reuse=4 maturity=3 coupling=high effort=M
- name: Evidence-first claims panels (caution before numbers)
- paths: src/ResearchView.tsx:773-908, src/research.css:899-1005, src/copy.ts:16-19, src/App.tsx:1585-1687
- summary: Panel pattern where plain-language limits come first ('A few races say very little. Do not read this as a track record.'), the headline finding is bold, and detailed numbers/meters/provenance appear only under 'Show evidence'. Gate rows (numbered circles + status text) list what is ready, simulated and unproven.
- interface: <EvidencePanel/>, <ScorecardPanel/>, .gate-row
- external: 
- parameterise: Generic <ClaimPanel caution finding details provenance/> for any app that reports model or metric performance.
- evidence: Strings asserted in verify-research.mjs and tests; also shown on the demo 'Model & data' screen.

## isw / saved-views-exports-digests  [platform]  reuse=4 maturity=3 coupling=medium effort=M
- name: Saved views, CSV export and scheduled email digests
- paths: apps/web/lib/actions/saved-views.ts, apps/web/lib/queries/saved-views.ts, apps/web/lib/services/saved-view-digests.ts, apps/web/lib/services/exports.ts, apps/web/lib/csv.ts, apps/web/lib/services/daily-digest.ts, apps/web/lib/services/weekly-digest.ts, apps/web/app/api/internal/send-saved-view-digests, packages/db/prisma/schema.prisma (SavedView)
- summary: Users save filters as views, export to CSV, and subscribe to emailed digests. Authorization is re-checked for the recipient at send time. Daily and weekly digests share the same job pattern.
- interface: saveView, runSavedViewDigests(now), exportCsv(entity, filters).
- external: DIGEST_RECIPIENTS
- parameterise: View schema per entity from a registry; CSV column sets as data.
- evidence: saved-view-digest-authz.spec.ts, finance-today-export.spec.ts.

## mrko / csv-json-export-utils  [platform]  reuse=4 maturity=3 coupling=low effort=S
- name: CSV and JSON download helpers
- paths: agency-os/src/lib/export.ts
- summary: downloadCSV(filename, headers, rows) and downloadJSON(filename, data) via Blob and anchor.
- interface: downloadCSV, downloadJSON.
- external: 
- parameterise: Quoting policy, BOM for Excel, formula-injection neutralisation.
- evidence: Small pure browser helpers; no CSV formula-injection guard; no tests.

## nitksaa / kpi-tiles-guardrail-dashboard  [experience]  reuse=3 maturity=4 coupling=high effort=M
- name: KPI tiles and guardrail table
- paths: src/components/dashboard/headline.tsx, src/components/dashboard/guardrails.tsx, src/components/dashboard/queue-health.tsx, src/components/dashboard/deliverability.tsx, src/components/dashboard/spend.tsx, src/components/dashboard/coverage-summary.tsx, src/components/dashboard/switches.tsx, src/components/dashboard/metrics.ts
- summary: Two brand-soft headline tiles ('The two numbers that matter') with an explicit Goodhart note, a guardrails table with three states (within, breached, unmeasured), and queue-health, deliverability, spend, coverage and switch cards. Uses Stat; no chart library at all.
- interface: <Headline/>, <Guardrails/>
- external: 
- parameterise: Keep the three-state guardrail pattern and the unmeasured state; metrics registry becomes config.
- evidence: screenshot 03; tests/unit/dashboard/page.test.tsx, metrics.test.ts

## nitksaa / coverage-heatmap-grid-roving-tabindex  [experience]  reuse=4 maturity=3 coupling=medium effort=M
- name: Heat grid with roving tabindex
- paths: src/components/coverage/coverage-grid.tsx, src/components/coverage/grid-keyboard.tsx, src/components/coverage/controls.tsx, src/components/coverage/definitions.tsx
- summary: Year by branch grid with a five-step single-hue ramp (bg-surface, bg-brand/10, /22, /36, /52), the figure printed in every cell, marks for no records, nobody identified and no registrar figure, every cell a link with a full aria-label, and arrow/Home/End/PageUp/PageDown navigation.
- interface: <CoverageGrid rows cols cells/> + useGridKeyboard()
- external: 
- parameterise: Row, column and measure definitions become props.
- evidence: tests/unit/coverage-ui/grid.test.tsx

## nitksaa / progress-meters-and-threshold-scale  [experience]  reuse=4 maturity=3 coupling=low effort=S
- name: Progress meters and threshold scale
- paths: src/components/merge-review/score-panel.tsx, src/components/merge-review/bands.ts, src/components/dashboard/spend.tsx, src/components/batches/completeness.tsx, src/components/campaigns/warming-panel.tsx
- summary: Since recharts is unused, quantitative display is Progress bars, a ThresholdScale bar (role=img with a text alternative), completeness meters and warm-up ramps.
- interface: 
- external: 
- parameterise: 
- evidence: tests/unit/merge-review/screen.test.tsx; Progress used in 11 places

## stridez / dataviz-pure-maths  [platform]  reuse=3 maturity=4 coupling=medium effort=M
- name: Pure chart maths: scales, ticks, paths, series
- paths: src/lib/dataviz, tests/dataviz
- summary: Dependency-free geometry for hand-built SVG charts (D5, no chart library): scales, nice ticks, path builders, series and split helpers, descriptions for accessibility, and a palette module. The React components that use them belong to the design and experience lens.
- interface: scales.ts, ticks.ts, path.ts, geometry.ts, series.ts, splits.ts, describe.ts, num.ts, palette.ts; barrel index.ts.
- external: 
- parameterise: Separate racing-specific form.ts, ledger.ts and splits.ts from the generic scale, tick and path code.
- evidence: tests/dataviz (16 files).

## web-dashboard / gsc-keyword-rank-history  [platform]  reuse=3 maturity=4 coupling=medium effort=M
- name: Search Console keyword ranking history
- paths: src/collectors/seoRank.js, src/collectors/openPageRank.js
- summary: Month-by-month tracked keyword position from the property's own Search Console data with a 16-month backfill, explicit null for not ranking, and a rule that a property returning nothing means not measured rather than not ranking; Open PageRank score as a keyless-ish extra.
- interface: Monthly ranking collector and history writer into seo-history.json
- external: GOOGLE_SERVICE_ACCOUNT_JSON, OPENPAGERANK_KEY, SEO_RANK_CONCURRENCY, MAX_SEO_KEYWORDS
- parameterise: Keyword model.
- evidence: Header read in full; body not read.

## rolo / stat-card  [experience]  reuse=5 maturity=2 coupling=low effort=S
- name: Stat / KPI card
- paths: lib/features/dashboard/presentation/dashboard_screen.dart, lib/features/analytics/presentation/analytics_screen.dart, lib/features/lists/presentation/list_detail_screen.dart
- summary: Three private variants of the same KPI tile: uppercase label + icon + Space Grotesk value + optional subtitle ('/ 1,000') + delta chip (green/red); a 2x2 grid card with icon, trend and caption; and a centred value/label strip. Deltas are hard-coded '+0'.
- interface: _StatCard({label, value, icon, subtitle, change, changePositive, onPressed}); _StatGridCard({title, value, trend, icon, color}); _SummaryStat({label, value})
- external: phosphor_flutter
- parameterise: Merge into one StatCard with layout variants (compact, tile, strip), loading skeleton, delta with direction icon (not colour only), tabular numerals, tap target; drive from a data model.
- evidence: Used on dashboard, analytics, list detail; deltas are placeholders. No tests (repo has no test/ dir).

## getfit / churn-risk-decision-stumps  [platform]  reuse=3 maturity=3 coupling=medium effort=M
- name: Additive decision-stump churn risk with single-pass index
- paths: src/modules/retention/risk.ts, src/modules/retention/risk.test.ts, src/modules/retention/view.test.ts
- summary: 648-line explainable risk score built from additive decision stumps with a RiskIndex that builds all members in one pass.
- interface: risk.ts score and RiskIndex
- external: 
- parameterise: Feature definitions and stump thresholds.
- evidence: risk.test.ts; src/modules/retention has 6 test files and 60 cases.

## getfit / report-metric-grid-trend  [experience]  reuse=3 maturity=3 coupling=medium effort=M
- name: Report page parts: MetricGrid, MetricRow, TrendChart, ReportRangePicker
- paths: src/components/reports/MetricGrid.tsx, src/components/reports/MetricRow.tsx, src/components/reports/TrendChart.tsx, src/components/reports/ReportRangePicker.tsx, src/components/reports/ReportParts.tsx
- summary: Reporting layer composed over the ui primitives. TrendChart is a second, separate SVG implementation with monochrome ink series (not the chart tokens), which is an inconsistency to resolve on adoption.
- interface: 
- external: 
- parameterise: Fold TrendChart into svg-chart-kit before reuse.
- evidence: 

## gmblr / threshold-progress-meters  [experience]  reuse=3 maturity=3 coupling=medium effort=S
- name: Progress-toward-threshold meters
- paths: src/research.css:965-1001, src/ResearchView.tsx:773-833, src/research.ts:1250-1296
- summary: Native <progress value max> with an aria-label ('Races: 12 of 500'), 8px high, accent-color cobalt, followed by tabular figures and 'of 500, met' text; used to show how far an evidence record is toward its release floors (500 races, 30 meeting days). No JS chart library anywhere in the repo.
- interface: <progress> + <dl.research-record-meters>
- external: 
- parameterise: Generalise to <Meter label value max/>; add danger/ok colour tokens and compact variant.
- evidence: Rendered in Show-evidence mode; verified by desk browser suite.

## isw / impact-metric-grid-print  [experience]  reuse=3 maturity=3 coupling=high effort=M
- name: Impact metric grid, publish banner and print layout
- paths: apps/web/components/impact/metric-grid.tsx, apps/web/components/impact/publish-banner.tsx, apps/web/app/impact/editions/[id]/print/page.tsx, apps/web/app/impact/season/[id]/print/page.tsx, apps/web/app/impact/sponsors/[organisationId]/print/page.tsx
- summary: Grouped MetricTile sections with provenance for impact reports, a publish banner, and print pages using break-inside-avoid and a 3-column grid for PDF export.
- interface: <ImpactMetricGrid .../>
- external: 
- parameterise: Metric definitions come from packages/metrics.
- evidence: 2353 lines of impact components (sampled).

## tcktng / analytics-panels-kit  [experience]  reuse=3 maturity=3 coupling=medium effort=M
- name: Analytics panels
- paths: src/app/organizer/AnalyticsPanels.tsx, src/app/organizer/events/[id]/checkin/CheckinVelocityChart.tsx, src/app/admin/AdminRevenueChart.tsx, src/app/organizer/page.tsx
- summary: SalesOverTime, SourcesPanel, TicketTypesPanel, PromosPanel, TimingPanel, BuyersPanel, RefundsPanel, AddonsPanel, overview with 5 KPIs and sparklines, range filter chips 7/30/90.
- interface: Panel components taking pre-aggregated rows.
- external: 
- parameterise: Domain labels and aggregations.
- evidence: Organiser overview screenshot in shots/.

## vep / ops-cost-dashboard  [platform]  reuse=3 maturity=3 coupling=medium effort=M
- name: Ops dashboard: route mix, cost, p95 latency
- paths: apps/api/src/modules/ops/dashboard.ts, apps/web/src/app/admin, apps/api/test/consoles.test.ts
- summary: opsDashboard aggregates model_calls (route mix, cost, percentile_cont p95) and academicDashboard reads eval tables that nothing writes, so last eval is always empty. Web admin page holds readiness, audit trail and kill switches.
- interface: opsDashboard(ctx), academicDashboard(ctx); GET /api/admin/dashboard
- external: 
- parameterise: Metric definitions; wire eval writes; window parameters.
- evidence: consoles.test.ts

## vep / set-based-analytics-dashboards  [platform]  reuse=3 maturity=3 coupling=high effort=M
- name: Set-based class mastery, mentor digest and at-risk sweep
- paths: apps/api/src/modules/maestro/dashboards.ts, apps/api/src/modules/identity/parent.ts, apps/api/test/dashboards.test.ts
- summary: classMastery, mentorDigest and runAtRiskSweep (INACTIVITY_DAYS_AT_RISK 11) written as a handful of aggregate queries; suspectedIntegrityViolations with a plus-or-minus 2-turn evidence window and audited reads. parent.ts gives aggregates only but still has per-ward N+1 queries.
- interface: classMastery, mentorDigest, runAtRiskSweep, suspectedIntegrityViolations
- external: 
- parameterise: Metric definitions and thresholds; use as the set-based pattern reference.
- evidence: dashboards.test.ts and performance.test.ts budgets

## vep / heatmap-matrix-chart  [experience]  reuse=3 maturity=3 coupling=medium effort=S
- name: Single-hue magnitude heatmap with hatched no-data
- paths: apps/web/src/components/viz.tsx
- summary: Table-based matrix (students x units): alpha ramp 0.14 + v*0.86 of --viz-series via color-mix, 2px surface gaps, hatched cell for not-assessed, weak (<40%) cells print their number, title tooltips, legend that wraps, rows fade in with capped delay, scope=row/col headers.
- interface: <MasteryHeatmap units rows={{name, values:(number/null)[]}[]}>
- external: avatar.tsx
- parameterise: Rename to Heatmap(rowLabels, colLabels, values, format); make scroll container focusable (axe scrollable-region-focusable).
- evidence: Rendered in my screenshot 04; accessibility by table semantics; no tests.

## web-design / wp-mu-plugin-ga4-injector  [platform]  reuse=3 maturity=3 coupling=medium effort=S
- name: WordPress MU-plugin GA4 injector over SSH
- paths: tools/deploy_analytics.py, architecture/analytics_seo_sop.md, architecture/wordpress_integration_sop.md
- summary: Pushes a GA4 MU-plugin (option investtoday_ga4_id, anonymize_ip) to a WordPress host via ssh/scp and sets the option with wp-cli.
- interface: python tools/deploy_analytics.py <site_id> <ga_id>; POST /api/deploy-analytics, /api/deploy-analytics-bulk.
- external: ssh, scp, sshpass (optional), wp-cli.phar, SSH_KEY_PATH, SSH_PASSWORD
- parameterise: Plugin slug and option name (investtoday-branded), key-based SSH with pinned host keys, quote web_root, check exit status.
- evidence: Used for 3 Hostinger sites via /api/deploy-analytics(-bulk); StrictHostKeyChecking=no, password on command line, final wp-cli status ignored.

## edubuddy / chart-column-grouped-stacked  [experience]  reuse=4 maturity=2 coupling=low effort=S
- name: ColumnChart (grouped or stacked columns)
- paths: src/components/charts/index.tsx
- summary: Vertical columns with y-axis nice ticks (niceMax/axisTicks), grouped or stacked, 24px max bar, 2px surface gap between stacked segments, cap-only rounding, legend when >= 2 series, table view.
- interface: ColumnChart({categories, series: {name, values, color?}[], formatAs?, height?, title?, subtitle?, stacked?}).
- external: react ^19.2.8, tailwindcss ^4.3.3, clsx ^2.1.1, tailwind-merge ^3.6.0
- parameterise: Clean the stacking maths, add negative values and per-segment labels, responsive width.
- evidence: Not used by any page. Stacked branch has dead assignments (stackTop = y - (si > 0 ? 0 : 0)); Math.max(...spread) will throw on very large arrays; rounded cap applies only to the last series even if its value is zero.

## edubuddy / chart-sparkline  [experience]  reuse=4 maturity=2 coupling=low effort=S
- name: Sparkline
- paths: src/components/charts/index.tsx
- summary: 96x28 axis-less trend line with 2px stroke at 75% opacity and an end dot ringed in surface colour; renders an empty svg for fewer than 2 points.
- interface: Sparkline({values, width?, height?, color?, showEnd?}).
- external: react ^19.2.8, tailwindcss ^4.3.3, clsx ^2.1.1, tailwind-merge ^3.6.0
- parameterise: Add aria-label summarising min/max/last, area variant, colour by delta direction.
- evidence: Only reachable through StatTile's `trend` prop; no page passes trend, so it has never rendered in the app.

## edubuddy / chart-funnel  [experience]  reuse=4 maturity=2 coupling=medium effort=S
- name: Funnel (ordinal stages with drop-off)
- paths: src/components/charts/index.tsx
- summary: Ordered stage bars using the ordinal sequential ramp (starts one step in so the lightest stage stays visible), shows conversion % from the previous stage (critical-ink when below 40%) and an explicit 'N did not advance from <stage>' line because the drop is the insight.
- interface: Funnel({stages: {label, value}[], title?, subtitle?}).
- external: react ^19.2.8, tailwindcss ^4.3.3, clsx ^2.1.1, tailwind-merge ^3.6.0
- parameterise: Inject number formatter and warning threshold; add click-through per stage.
- evidence: Unused by any page (built for the admissions pipeline). Uses toLocaleString('en-IN') directly instead of formatCount; the 40% threshold is hard-coded.

## evntx / finance-charts  [experience]  reuse=2 maturity=4 coupling=high effort=M
- name: Finance charts (ageing, cashflow, pipeline, funnel)
- paths: apps/web/src/components/charts.tsx
- summary: Four domain charts built on the chart kit: ordinal ageing ledger, cashflow bars with cumulative net line and emphasis form, pipeline bars, funnel ledger; NBSP and true-minus tick formatters.
- interface: AgeingChart, CashflowChart, PipelineChart, FunnelLedger
- external: recharts 3
- parameterise: Use as worked examples only.
- evidence: 522 lines; reports pages.

## expenseflow / client-csv-export-print  [experience]  reuse=4 maturity=2 coupling=low effort=S
- name: Client-side CSV export and print buttons
- paths: dashboard/index.html:297-311, dashboard/index.html:790-793, dashboard/index.html:1370-1384
- summary: Builds a CSV from the fetched rows, downloads via Blob and temporary anchor named expenses_YYYY-MM-DD.csv; adjacent outline button calls window.print().
- interface: exportCSV()
- external: 
- parameterise: Column spec, RFC 4180 quoting, BOM option, shared export helper, print stylesheet.
- evidence: Only the narration field is quoted, so names or attendees containing commas or quotes corrupt rows; no BOM for Excel; no print CSS.

## gmblr / conditional-logit-fitter  [platform]  reuse=2 maturity=4 coupling=low effort=S
- name: Ridge-regularised conditional logit by Newton-Raphson (stdlib)
- paths: engine/model.py, engine/tests/test_model.py
- summary: fit_conditional_logit() maximises the ridge-penalised multinomial/conditional logit likelihood over groups by damped Newton with Cholesky solves and step-halving, reports convergence, gradient norm and asymptotic standard errors, and never raises on non-convergence (callers must refuse to publish).
- interface: RaceObservation(features, winner); fit_conditional_logit(races, ridge=0, max_iterations=200, tolerance=1e-9) -> Fit; predict(weights, features); log_likelihood(...)
- external: stdlib only
- parameterise: Rename to generic choice-set observations; worth keeping as a no-numpy fallback; otherwise use statsmodels/scikit-learn.
- evidence: 20 unit tests; fitted in the walk-forward over 76 race days.

## mrko / chart-primitives-handrolled  [experience]  reuse=4 maturity=2 coupling=medium effort=M
- name: Hand-rolled chart primitives
- paths: agency-os/src/app/(dashboard)/dashboard/analytics/page.tsx, agency-os/src/app/(dashboard)/dashboard/social-analytics/page.tsx, agency-os/src/app/(dashboard)/dashboard/page.tsx
- summary: No chart library. CSS vertical bars animated with framer-motion, horizontal bars, stacked progress bars, funnel, 3/6/12M range toggle, SVG area/line chart (viewBox 0..N x 0..100, preserveAspectRatio none, vectorEffect non-scaling-stroke, gradient #8b5cf6) and CSS group-hover tooltips.
- interface: Inline per page; no shared component
- external: 
- parameterise: Extract BarChart, HBar, StackedBar, AreaChart, Sparkline, Funnel with explicit-height grid layout and aria-label/table fallback; tooltip by pointer and focus, not only CSS group-hover; take colours from a categorical series token.
- evidence: Verified in browser: Revenue Trend and Monthly Completion bars collapse to 4 px (parent flex items-end h-40 with content-height columns); social-analytics chart (h-full) renders correctly.

## planet-group / gsc-service-account-sync  [platform]  reuse=4 maturity=2 coupling=low effort=S
- name: Google Search Console sync via hand-rolled service-account JWT
- paths: tools/gsc.mjs, apps/dashboard/src/lib/cities.ts (gsc summary), cities/<id>/gsc-metrics.json
- summary: No googleapis dependency: builds an RS256 JWT (scope webmasters.readonly, 1 h) with node:crypto, exchanges it at oauth2.googleapis.com/token, POSTs searchAnalytics/query for a 28-day summary and the top 10 queries, and writes clicks28d, impressions28d, ctr28d, avgPosition28d and topQueries. GSC_SERVICE_ACCOUNT_JSON accepts raw JSON or a file path; with it unset the tool prints setup steps and exits 0. Gotchas: No retry or token cache. The service account's client_email must be added as a user on the sc-domain: property. The dashboard reads indexedPages but this script never writes it. No gsc-…
- interface: node tools/gsc.mjs <cityId>; env GSC_SERVICE_ACCOUNT_JSON.
- external: node:crypto, env:GSC_SERVICE_ACCOUNT_JSON, Google OAuth2 and Search Console API
- parameterise: Extract a generic google-service-account token minter; more dimensions (page, country, device); date range args; keep history not just the last snapshot.
- evidence: Documented in DEPLOYMENT.md section 3; no run output committed. Tests: none

## planet-group / progress-meter-bar  [experience]  reuse=4 maturity=2 coupling=low effort=S
- name: Progress meter bar
- paths: apps/site/src/styles/brisk.css, apps/dashboard/src/components/ExpansionClient.tsx
- summary: Bordered 12px track with a green fill and numeric caption: used for the home bucket-list completion (width transition .25s) and the dashboard 'n / 150 cities' network scale meter. The only data-visualisation primitive in the repo (there are no chart components).
- interface: .bucket-progress-track > .bucket-progress-fill[style=width:%]
- external: 
- parameterise: role=progressbar with aria-valuenow, colour tokens (success/warning), segmented and circular variants, reduced-motion guard.
- evidence: Site: .bucket-progress-track/.bucket-progress-fill; dashboard: inline-styled div with var(--line), which is undefined there.

## web-design / kpi-table-chart-telemetry-widgets  [experience]  reuse=4 maturity=2 coupling=medium effort=M
- name: KPI, table, chart and telemetry widgets
- paths: dashboard.html
- summary: KPI stat cards, badge tables, keyword rank list, speed progress bar, telemetry dots and an inline SVG area chart.
- interface: HTML and CSS only; JS fills numbers.
- external: 
- parameterise: Data-driven chart component with accessible labels and tooltips.
- evidence: Chart is a hard-coded SVG path that overshoots the right edge; speed and telemetry are derived from response time.

## edubuddy / chart-heatmap  [experience]  reuse=3 maturity=2 coupling=low effort=S
- name: Heatmap (sequential grid with gap marker)
- paths: src/components/charts/index.tsx
- summary: 30px cells, 2px inset gap (not a stroke), rx 3, sequential ramp from normalised 0..1 values, optional gapThreshold that overlays a visible marker so 'gap' is not signalled by pale colour alone, row labels truncated at 20 chars, column labels clipped to 4 chars, table view.
- interface: Heatmap({rows, columns, values: number[][], formatAs?, title?, subtitle?, rowLabelWidth?, gapThreshold?}).
- external: react ^19.2.8, tailwindcss ^4.3.3, clsx ^2.1.1, tailwind-merge ^3.6.0
- parameterise: Make cell size responsive, add a colour legend, remove the 4-char clip, accept row/column header formatters.
- evidence: Unused by any page (planned for competency mastery and attendance patterns). Column label truncation to 4 chars would break Indic-script and long labels; fixed pixel width does not scale to phones.

## edubuddy / chart-distribution-strip  [experience]  reuse=3 maturity=2 coupling=medium effort=S
- name: DistributionStrip (percentile box with budget line)
- paths: src/components/charts/index.tsx
- summary: Single-row distribution: p10-p90 whisker, p25-p75 box at 22% opacity, median tick, optional dashed critical budget line with label, and a p10/median/p90 caption row that turns critical when the median exceeds budget. Designed so leadership sees shape, never individuals.
- interface: DistributionStrip({values, formatAs?, budget?, title?, subtitle?}).
- external: react ^19.2.8, tailwindcss ^4.3.3, clsx ^2.1.1, tailwind-merge ^3.6.0
- parameterise: Generalise labels (currently 'budget'), accept units and thresholds array.
- evidence: Unused by any page; encodes PRD 10.11 (workload meter, budget < 8 min/day) and uses utils.percentile.

## expenseflow / expense-reports-and-csv-export  [platform]  reuse=3 maturity=2 coupling=medium effort=S
- name: Server summary stats plus client-side grouped reports and CSV export
- paths: tools/expense_crud.py, app.py, dashboard/index.html
- summary: get_summary_stats does one grouped count query and two sums; the browser groups loaded rows by category, employee, month and status into pure-CSS bar charts and exports CSV or prints.
- interface: GET /api/summary; groupBy, groupByEmployee, groupByMonth, groupByStatus, renderBars, exportCSV. expense_crud.py lines 125-140; app.py lines 511-515; dashboard lines 789-849, 1276-1384.
- external: sqlite3
- parameterise: Server-side aggregation with date filters; chart component; server CSV endpoint with RFC 4180 quoting and formula-injection guard.
- evidence: Live dashboard; no tests; reports use only the 500 loaded rows while KPI cards are server totals; CSV quotes only one column and does not neutralise formulas.

## isw / explainable-learning  [platform]  reuse=2 maturity=3 coupling=high effort=M
- name: Explainable learning from the app's own data (default off)
- paths: apps/web/lib/learning, apps/web/lib/actions/learning.ts, apps/web/app/(dashboard)/admin/learning, docs/decisions/0013-explainable-learning-from-our-own-data.md
- summary: Fits deal-stage chances and lead-score lift from the app's own history, blended n/(n+10), clamped to +/-15 and +/-10 points with minimum sample sizes (20, 30, 10), shows a preview and an explanation, default off, with LEARNING_AUTO_REFRESH and a daily lazy refresh.
- interface: refreshModel(), describeModel(), applyBlend(prior, stats).
- external: LEARNING_AUTO_REFRESH
- parameterise: Only the shrinkage-and-clamp pattern is reusable; model inputs are domain specific.
- evidence: learning.spec.ts and learning-library.spec.ts (pure-logic specs live in the e2e folder); ADR 0013.

## legalflow / role-scoped-dashboard-stats  [platform]  reuse=3 maturity=2 coupling=medium effort=S
- name: Role-scoped KPI + upcoming-list dashboard endpoint
- paths: main.py (dashboard L186-237), static/app.js (loadDashboard L137-217, renderDashboardCharts L219-247)
- summary: One endpoint returns KPI counts (total, active, upcoming 30 days, high priority), a status distribution and an upcoming list, scoped by role; the frontend renders stat cards and a Chart.js doughnut (findings.md also plans bar and radar charts). Gotchas: Loads all cases into Python and counts in memory (fine at ~20 cases, not at scale). N+1 query per upcoming hearing; status_distribution keys hard-coded; days_away uses naive local time. Chart.js is loaded unpinned from jsDelivr.
- interface: GET /api/dashboard -> {stats{total_cases, active_cases, upcoming_hearings, high_priority, status_distribution}, upcoming[]}
- external: Chart.js (CDN)
- parameterise: Declarative KPI definitions (entity, filter, group-by); SQL aggregation; configurable window.
- evidence: Used in local dev; no tests.

## mrko / page-view-analytics  [platform]  reuse=3 maturity=2 coupling=low effort=S
- name: Project page-view and search analytics
- paths: agency-os/src/app/api/portfolio/projects/[id]/view/route.ts, agency-os/src/app/api/portfolio/analytics/route.ts, agency-os/src/app/(dashboard)/dashboard/portfolio/analytics/page.tsx
- summary: Unauthenticated view logging into project_views and an owner analytics aggregate; insert and select use columns missing from the DDL and search_queries is never written.
- interface: POST /api/portfolio/projects/[id]/view; GET /api/portfolio/analytics.
- external: pg
- parameterise: Dedup window, bot filter, retention, no raw IP storage.
- evidence: Drift found by cross-reading code and schema (not executed).

## nitksaa / coverage-contactability-metrics  [platform]  reuse=2 maturity=3 coupling=high effort=M
- name: Materialised contactability ladder and coverage grid
- paths: src/lib/coverage/contactability.ts, src/lib/coverage/grid.ts, src/app/(app)/coverage/, src/components/coverage/, tests/unit/coverage/
- summary: Four-state ladder (unknown, identified, reachable, reached) materialised nightly onto the record so the coverage grid is one grouped aggregate (under 1.5 s at 50,000 rows); 'delivered' deliberately has no touchpoint kind so deliveries cannot count as being reached. Lesson: materialised value versus live count disagreed on four screens (D18).
- interface: recomputeContactability(), coverage grid query, reached_window_months setting.
- external: cron task contactability 03:30 IST
- parameterise: Domain-specific; reuse the idea of materialise-then-aggregate with an enum that makes the wrong metric unrepresentable.
- evidence: tests/unit/coverage and coverage-ui (7 files); only file headers and the grid query were read, not the full implementation.

## rolo / health-donut-chart-legend  [experience]  reuse=3 maturity=2 coupling=medium effort=S
- name: Donut chart with centre label and legend
- paths: lib/features/dashboard/presentation/dashboard_screen.dart
- summary: fl_chart PieChart donut (radius 16, centre 50, gap 2) with centre score + 'AVG SCORE' caption and a coloured-dot legend with counts. Zero-valued segments are clamped to 1, so empty stages still draw.
- interface: _NetworkDonutChart({avgScore, stats: Map<String,int>}), _LegendItem({color, label, value})
- external: fl_chart ^0.70.2
- parameterise: Take generic series [{label, value, colour}]; remove clamp; add loading/empty states and Semantics summary; make colours come from a chart-series token list.
- evidence: Used on dashboard. No tests (repo has no test/ dir). Clamp(1,1000) misrepresents zero and large values.

## rolo / funnel-progress-bars  [experience]  reuse=3 maturity=2 coupling=medium effort=S
- name: Pipeline funnel bars
- paths: lib/features/analytics/presentation/analytics_screen.dart
- summary: Rows of label + 12 px track + gradient fill (share of total clamped 0.05-1) + count, with a looping shimmer on every bar. Good compact funnel/stage distribution view.
- interface: _PipelineVisualization({stats: Map<String,int>}) with stages list [{label,key,color}]
- external: flutter_animate ^4.5.2
- parameterise: Pass stages as data; unique colour per stage from series tokens; shimmer only on load; label + percent for accessibility.
- evidence: Used on analytics. No tests (repo has no test/ dir). Two stages share the same colour; the always-on shimmer is decorative motion.

## isw / cohort-bar-chart  [experience]  reuse=2 maturity=2 coupling=high effort=S
- name: Cohort bar chart (recharts)
- paths: apps/web/components/club/cohort-chart.tsx, apps/web/components/club/cohort-chart-loader.tsx
- summary: The only chart in the repo: a recharts bar chart with hardcoded hex (grid #E2DED2, tick #7C8794, bar #F47B20) and token-matching tooltip; lazy-loaded through a loader.
- interface: <CohortRetentionChart rows/> (CohortChartRow)
- external: recharts ^2.15.0
- parameterise: Needs a chart theme (series palette, axis, tooltip) before it is reusable.
- evidence: No shared chart theme, palette or axis components exist.

## mrko / contract-derived-analytics-and-health-score  [platform]  reuse=2 maturity=2 coupling=high effort=M
- name: Revenue trend and client health score
- paths: agency-os/src/app/(dashboard)/dashboard/analytics/page.tsx, agency-os/src/app/(dashboard)/dashboard/page.tsx
- summary: Browser-side revenue trend from contracts and a client health score (>= 70 healthy, >= 40 at risk) plus KPI cards.
- interface: Page-level computations.
- external: 
- parameterise: Score inputs and thresholds; compute in SQL on the server.
- evidence: Computed from the local store, so not reproducible across devices.

## rolo / derived-stats-riverpod-providers  [platform]  reuse=2 maturity=2 coupling=high effort=S
- name: Derived dashboard statistics providers
- paths: lib/core/providers/providers.dart (pipelineStatsProvider, averageHealthProvider, trueFansCountProvider, todayEventsProvider, aiSuggestionsProvider, smartListMemberCountProvider), lib/features/analytics/presentation/analytics_screen.dart, lib/features/dashboard/presentation/dashboard_screen.dart
- summary: Derived AsyncValue providers over the single contacts stream: counts per fan stage, average health, tier-1 count, built-in smart-list counts, today's special days (month/day match over JSON specialDays) and outreach suggestions; fl_chart screens render them.
- interface: Providers returning AsyncValue<int/Map<String,int>/List<Contact>/List<Map>>.
- external: fl_chart 0.70.2, flutter_riverpod 2.6.1
- parameterise: Server-side aggregate endpoints for larger data; configurable stage list. GOTCHAS: today's events ignore time zones and Feb 29; JSON parse errors are swallowed; suggestions depend on lastInteraction that is never set.
- evidence: Drives the dashboard and analytics tabs. Computed in Dart over the full list on each stream emission. No tests. Tests: None.

## rolo / line-area-trend-chart  [experience]  reuse=4 maturity=1 coupling=low effort=S
- name: Line + area trend chart
- paths: lib/features/analytics/presentation/analytics_screen.dart
- summary: fl_chart LineChart: curved 3 px gradient stroke (primary to secondary), area fill gradient 20% to 1%, horizontal 8%-white grid, percent y labels, string x labels, no dots. Data and dates are hard-coded sample values.
- interface: _HealthTrendChart() (no props)
- external: fl_chart ^0.70.2
- parameterise: Accept series, x labels, formatter; add tooltips/touch, multi-series with series tokens, empty/loading, reduced-motion, Semantics summary.
- evidence: Renders sample data only. No tests (repo has no test/ dir).

## vep / answer-routing-ladder-chart  [experience]  reuse=2 maturity=2 coupling=high effort=S
- name: Horizontal ladder bar chart of routing tiers (L0-L5)
- paths: apps/web/src/app/page.tsx
- summary: Ordered list of five rungs with label gutter, track bar whose width encodes share, colour stepping from teal (cheap/instant) to red to maroon to slate (rare/premium), inside/outside labels, speed column.
- interface: const LADDER: {layer,name,speed,share,width,fill,ink,inside}[]
- external: 
- parameterise: Generic <TierLadder tiers> with value 0-1; widths are hard-coded percentages not data.
- evidence: Static marketing figure; widths are not computed from data.

## cc / analytics-kpi-rollup-and-reports  [platform]  reuse=3 maturity=1 coupling=high effort=M
- name: Agency analytics rollup and client reports
- paths: agencyos/src/app/api/analytics/route.ts, agencyos/src/app/(dashboard)/analytics/page.tsx, agencyos/src/app/(dashboard)/reports/page.tsx, agencyos/src/app/(dashboard)/dashboard/page.tsx
- summary: One endpoint aggregates clients, retainers, campaigns and tasks into revenue, deliverables, engagement, per-client performance (health good/excellent/at_risk) and per-platform metrics; the analytics page renders agency vs client views; reports page generates/shares client report documents; the dashboard computes live stats (active clients, open tasks, month progress) from three APIs.
- interface: GET /api/analytics -> {revenue, clients, deliverables, engagement, campaigns, tasks, clientPerformance[], platformMetrics[]}
- external: @prisma/client
- parameterise: Real period filtering (timeRange state is ignored), snapshot tables for trends, no random numbers, auth + role gate, cache
- evidence: Mixed: real sums from DB plus fabricated values (see gotchas); reports are mock data

## edubuddy / explainable-scores-and-benchmarks  [platform]  reuse=3 maturity=1 coupling=medium effort=M
- name: Explainable score tables and k-anonymous benchmark cohorts
- paths: src/db/schema/intelligence.ts
- summary: ScoreFactor{key,label,contribution,direction,evidence} with factors summing to the score, modelVersion and horizon on every score, actualOutcome for calibration, six-pillar operating_scores, benchmark cohorts guarded by k >= 20 and recorded Laplace noise epsilon, and tracked interventions.
- interface: tables retention_scores, default_risk_scores, operating_scores, benchmark_contributions, benchmark_cohorts, interventions; ScoreFactor type.
- external: 
- parameterise: Replace school-specific pillars; implement scorers and the k-anonymity writer.
- evidence: Schema only. The claimed computation-time k-anonymity enforcement and its test do not exist.

## clinicos / practice-health-index-autofix  [platform]  reuse=2 maturity=1 coupling=high effort=M
- name: Practice health index and auto-fix actions
- paths: backend/src/services/analytics.js
- summary: Owner scorecard with self-improvement auto-fix actions that write a non-existent column, an invalid status and fabricated counts.
- interface: executeSelfImprovementAutoFix(action).
- external: 
- parameterise: Keep only the scorecard idea; do not copy the auto-fix.
- evidence: Defects verified by reading, not executed.

## rolo / relationship-health-scoring  [platform]  reuse=2 maturity=1 coupling=high effort=S
- name: Relationship health score, fan stage and outreach cadence
- paths: lib/features/contacts/domain/health_score_calculator.dart
- summary: Weighted 0-100 score: recency 40% (step table then exponential decay after 90 days), frequency 30% (interactions per month over 90 days), channel diversity 15%, depth 15% (meeting 4, call 3, message 1, other 0.5; 20 weighted points = 100). Fan stage ladder from score + interaction count, tier from score, labels (Thriving..Cold), getNurtureList, getDailyOutreach with tier cadences 7/14/30/60 days.
- interface: HealthScoreCalculator().calculateHealthScore(contact, interactions)->int and helpers.
- external: 
- parameterise: Generalise into a 'decay-weighted engagement score' with configurable signals/weights; wire it to interaction writes (recompute on insert) and persist lastInteraction/interactionCount.
- evidence: Verified by grep: calculateHealthScore, calculateFanStage and calculateTier are never called; contact.lastInteraction and interactionCount are never written anywhere, so getDailyOutreach (which needs lastInteraction) always returns an empty list. Weights differ from the PRD (25/20/15/15/10/15) and …

## web-design / analytics-metrics-adapter-stub  [platform]  reuse=2 maturity=1 coupling=low effort=M
- name: Analytics metrics adapter (mock only)
- paths: tools/fetch_analytics_metrics.py
- summary: Interface for fetching GA4 and Search Console metrics per site; currently generates seeded-random mock data with placeholder Google client code.
- interface: python tools/fetch_analytics_metrics.py; POST /api/trigger-metrics.
- external: GOOGLE_APPLICATION_CREDENTIALS, GA4 Data API v1beta (planned), Search Console API v3 (planned)
- parameterise: Implement runReport and searchanalytics.query behind the same interface.
- evidence: Mock only, though docs describe it as live; the dashboard presents the numbers as data.
