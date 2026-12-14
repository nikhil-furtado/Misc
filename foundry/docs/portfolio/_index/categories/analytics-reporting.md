# analytics-reporting  (50 modules in 16 repos)

Each entry: repo / module id, scores, source paths, summary, interface, external deps, what to parameterise.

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

## web-design / ga4-single-tag-and-live-verifier  [platform]  reuse=4 maturity=4 coupling=medium effort=S
- name: GA4 single-tag enforcer and live propagation verifier
- paths: tools/update_ga4_tag.py, tools/verify_live_ga4.py
- summary: Ensures exactly one gtag/js and one gtag config per page (raises on unexpected IDs) and polls live URLs with a cache-buster until the new tag is served.
- interface: python tools/update_ga4_tag.py; python tools/verify_live_ga4.py.
- external: requests, GA4_MEASUREMENT_ID (public)
- parameterise: Measurement ID, URL list from sitemap, poll timeout (about 60s).
- evidence: Used after the placeholder-ID incident; URL list still lists .html paths after clean-URL migration.

## gmblr / grouped-forecast-evaluation-calibration  [platform]  reuse=3 maturity=5 coupling=low effort=S
- name: Grouped probabilistic-forecast evaluation, calibration and clustered bootstrap
- paths: engine/evaluation.py, engine/calibration.py, engine/tests/test_evaluation.py, engine/tests/test_calibration.py
- summary: Pure standard-library. evaluate(): race-weighted log loss and Brier, skill versus a uniform-within-group baseline, top-choice strike rate, coverage; compare_by_meeting(): paired percentile bootstrap that resamples whole meetings (blocks) with a fixed seed (default 2,000 repetitions, seed 42) and reports absolute and relative improvement with 95% interval; by_segment(); coverage(eligible, scored, excluded) so nothing is dropped silently; validate_cutoff() leakage check. calibration: temperature scaling on a disjoint period, equal-mass reliability bins, expected calibration error, exact five-te…
- interface: ForecastResult(race_id, meeting_id, probabilities, winner); evaluate, meeting_block_bootstrap, compare_by_meeting, by_segment, coverage, validate_cutoff; fit_temperature, reliability, brier_decomposition.
- external: none (stdlib: math, random, dataclasses)
- parameterise: Rename race/meeting to group/cluster, allow non-winner-take-all outcomes, vectorise with numpy if large.
- evidence: 30 evaluation tests and 17 calibration tests with enumerated examples; numbers re-run and reproduced exactly by independent reviewers (backtest note); used on a real 538-race corpus.

## planet-group / kpi-stat-tile  [experience]  reuse=5 maturity=3 coupling=low effort=S
- name: KPI / stat tile
- paths: apps/site/src/styles/brisk.css, apps/dashboard/src/app/globals.css, apps/dashboard/src/components/DashboardHomeClient.tsx
- summary: Small bordered tile with a large display-font number and an uppercase micro-label; background tint cycles by nth-child on the site, set inline on the dashboard. Used in page-header KPI grids and the admin KPI strip.
- interface: .b-kpi > strong + span; .kpi > strong + span; .kpis grid auto-fit minmax(170px,1fr)
- external: 
- parameterise: Add trend delta, loading skeleton, tabular-nums, tint prop instead of nth-child and inline background; fix orphan wrap (7th tile on its own row).
- evidence: Seen on every list page and all dashboard screens.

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

## evntx / reporting-registers-exports  [platform]  reuse=3 maturity=4 coupling=high effort=L
- name: Reporting registers with filters, scoped access, GST registers and async export
- paths: packages/core/src/reporting, apps/web/src/server/routers/reporting.ts, apps/web/src/server/reporting.ts, apps/web/src/lib/reporting.ts
- summary: Typed register definitions (columns, filters, scopes) read through RLS and role scoping (own events or clients), rendered as tables and charts, exported as CSV or XLSX through the reporting.export job
- interface: core/reporting: REGISTERS, registerCatalogue, registerRows, countRegisterRows, buildRegisterExport
- external: recharts ^3.10, exceljs, jobs runtime
- parameterise: Register catalogue; keep the spec shape and the scoped-read pattern.
- evidence: Three core reporting test files plus e2e reporting.spec.ts; docs/modules/reporting.md

## getfit / holdout-lift-attribution  [platform]  reuse=4 maturity=3 coupling=medium effort=M
- name: Holdout cohorting and lift attribution statistics
- paths: src/modules/retention/cohort.ts, src/modules/retention/attribution.ts, src/modules/retention/outcomes.ts, src/modules/retention/run.ts, src/lib/hash.ts, src/modules/retention/cohort.test.ts, src/modules/retention/outcomes.test.ts, src/modules/retention/run.test.ts
- summary: Arm assignment by pure hash of (salt, tenant, experiment, member) via stableUnitInterval; attribution uses a two-proportion z-test with a self-written erf, MINIMUM_ARM_SIZE 30, MINIMUM_PER_OUTCOME 5, ALPHA 0.05 and reports no point estimate unless significant.
- interface: assignArm, twoProportionTest, attributionReport
- external: 
- parameterise: Outcome definitions and thresholds.
- evidence: Tests for cohort, outcomes and run (which exercises attribution); there is no attribution.test.ts.

## gmblr / walk-forward-prospective-evidence-pipeline  [platform]  reuse=3 maturity=4 coupling=high effort=L
- name: Walk-forward evaluation, prospective forecast archive and evidence-gate endpoint
- paths: scripts/evaluate_model.py, scripts/publish_forecasts.py, scripts/race_day.py, api/app.py (_scorecard, _evidence, EVIDENCE_FLOORS, /meetings/{id}/scorecard, /venues/{venue}/evidence), docs/runbooks/prospective-forecasts.md, docs/research/walk-forward-evaluation.md, docs/research/model-candidates-backtest.md
- summary: A method, not just code: chronological train/dev/holdout, first 20 days train only, each day predicted by a model fitted on earlier days and calibrated on earlier out-of-sample predictions, paired meeting-block bootstrap versus uniform and versus the closing market, segment and sensitivity analyses, Benter log-linear pool with the market and a retrospective value-bet ledger; adoption rule written before the holdout look (Holm); publisher refuses any race whose time has passed, history on or after the meeting day, too little history or a non-converged fit, and forecasts are immutable; /venues/…
- interface: python scripts/evaluate_model.py HISTORY_DIR [--closing-odds DIR] [--out report.json]; python scripts/publish_forecasts.py --history DIR --meeting FILE --api URL; GET /venues/{venue}/evidence?model&baseline&max_gap_minutes.
- external: none beyond stdlib; engine/*
- parameterise: Abstract the domain into an entity/event/forecast triple, keep the leakage guards, pre-registration and gate wording; make floors and bar configuration.
- evidence: test_evaluate_model.py (14), test_publish_forecasts.py (17), test_evidence.py (7), test_race_day.py (14); independent reviewers re-ran backtest numbers; research harness code lives outside the repository so the 8-method study is not reproducible from it.

## isw / saved-views-exports-digests  [platform]  reuse=4 maturity=3 coupling=medium effort=M
- name: Saved views, CSV export and scheduled email digests
- paths: apps/web/lib/actions/saved-views.ts, apps/web/lib/queries/saved-views.ts, apps/web/lib/services/saved-view-digests.ts, apps/web/lib/services/exports.ts, apps/web/lib/csv.ts, apps/web/lib/services/daily-digest.ts, apps/web/lib/services/weekly-digest.ts, apps/web/app/api/internal/send-saved-view-digests, packages/db/prisma/schema.prisma (SavedView)
- summary: Users save filters as views, export to CSV, and subscribe to emailed digests. Authorization is re-checked for the recipient at send time. Daily and weekly digests share the same job pattern.
- interface: saveView, runSavedViewDigests(now), exportCsv(entity, filters).
- external: DIGEST_RECIPIENTS
- parameterise: View schema per entity from a registry; CSV column sets as data.
- evidence: saved-view-digest-authz.spec.ts, finance-today-export.spec.ts.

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

## web-design / wp-mu-plugin-ga4-injector  [platform]  reuse=3 maturity=3 coupling=medium effort=S
- name: WordPress MU-plugin GA4 injector over SSH
- paths: tools/deploy_analytics.py, architecture/analytics_seo_sop.md, architecture/wordpress_integration_sop.md
- summary: Pushes a GA4 MU-plugin (option investtoday_ga4_id, anonymize_ip) to a WordPress host via ssh/scp and sets the option with wp-cli.
- interface: python tools/deploy_analytics.py <site_id> <ga_id>; POST /api/deploy-analytics, /api/deploy-analytics-bulk.
- external: ssh, scp, sshpass (optional), wp-cli.phar, SSH_KEY_PATH, SSH_PASSWORD
- parameterise: Plugin slug and option name (investtoday-branded), key-based SSH with pinned host keys, quote web_root, check exit status.
- evidence: Used for 3 Hostinger sites via /api/deploy-analytics(-bulk); StrictHostKeyChecking=no, password on command line, final wp-cli status ignored.

## evntx / finance-charts  [experience]  reuse=2 maturity=4 coupling=high effort=M
- name: Finance charts (ageing, cashflow, pipeline, funnel)
- paths: apps/web/src/components/charts.tsx
- summary: Four domain charts built on the chart kit: ordinal ageing ledger, cashflow bars with cumulative net line and emphasis form, pipeline bars, funnel ledger; NBSP and true-minus tick formatters.
- interface: AgeingChart, CashflowChart, PipelineChart, FunnelLedger
- external: recharts 3
- parameterise: Use as worked examples only.
- evidence: 522 lines; reports pages.

## gmblr / conditional-logit-fitter  [platform]  reuse=2 maturity=4 coupling=low effort=S
- name: Conditional logit (Bolton-Chapman) fitter by ridge Newton
- paths: engine/model.py, engine/tests/test_model.py
- summary: RaceObservation(features, winner) lists; fit_conditional_logit by ridge-regularised Newton-Raphson with Cholesky solve, asymptotic standard errors and a converged flag (a fit with converged=False must not be published); predict/utilities/log_likelihood; strict validation of dimensions and observations. Stdlib only so it runs anywhere. Gotcha: O(n d^2) pure Python, fine for hundreds of races not millions.
- interface: fit_conditional_logit(observations, ridge, ...) -> Fit(weights, log_likelihood, standard_errors, converged); predict(weights, features).
- external: none
- parameterise: Generic choice-model naming; optional numpy backend; add regularisation path selection by inner walk-forward.
- evidence: 20 tests in test_model.py; powers the published research model cl-asof-1 on 538 races.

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

## nitksaa / coverage-contactability-metrics  [platform]  reuse=2 maturity=3 coupling=high effort=M
- name: Materialised contactability ladder and coverage grid
- paths: src/lib/coverage/contactability.ts, src/lib/coverage/grid.ts, src/app/(app)/coverage/, src/components/coverage/, tests/unit/coverage/
- summary: Four-state ladder (unknown, identified, reachable, reached) materialised nightly onto the record so the coverage grid is one grouped aggregate (under 1.5 s at 50,000 rows); 'delivered' deliberately has no touchpoint kind so deliveries cannot count as being reached. Lesson: materialised value versus live count disagreed on four screens (D18).
- interface: recomputeContactability(), coverage grid query, reached_window_months setting.
- external: cron task contactability 03:30 IST
- parameterise: Domain-specific; reuse the idea of materialise-then-aggregate with an enum that makes the wrong metric unrepresentable.
- evidence: tests/unit/coverage and coverage-ui (7 files); only file headers and the grid query were read, not the full implementation.

## isw / cohort-bar-chart  [experience]  reuse=2 maturity=2 coupling=high effort=S
- name: Cohort bar chart (recharts)
- paths: apps/web/components/club/cohort-chart.tsx, apps/web/components/club/cohort-chart-loader.tsx
- summary: The only chart in the repo: a recharts bar chart with hardcoded hex (grid #E2DED2, tick #7C8794, bar #F47B20) and token-matching tooltip; lazy-loaded through a loader.
- interface: <CohortRetentionChart rows/> (CohortChartRow)
- external: recharts ^2.15.0
- parameterise: Needs a chart theme (series palette, axis, tooltip) before it is reusable.
- evidence: No shared chart theme, palette or axis components exist.

## clinicos / practice-health-index-autofix  [platform]  reuse=2 maturity=1 coupling=high effort=M
- name: Practice health index and auto-fix actions
- paths: backend/src/services/analytics.js
- summary: Owner scorecard with self-improvement auto-fix actions that write a non-existent column, an invalid status and fabricated counts.
- interface: executeSelfImprovementAutoFix(action).
- external: 
- parameterise: Keep only the scorecard idea; do not copy the auto-fix.
- evidence: Defects verified by reading, not executed.

## web-design / analytics-metrics-adapter-stub  [platform]  reuse=2 maturity=1 coupling=low effort=M
- name: Analytics metrics adapter (mock only)
- paths: tools/fetch_analytics_metrics.py
- summary: Interface for fetching GA4 and Search Console metrics per site; currently generates seeded-random mock data with placeholder Google client code.
- interface: python tools/fetch_analytics_metrics.py; POST /api/trigger-metrics.
- external: GOOGLE_APPLICATION_CREDENTIALS, GA4 Data API v1beta (planned), Search Console API v3 (planned)
- parameterise: Implement runReport and searchanalytics.query behind the same interface.
- evidence: Mock only, though docs describe it as live; the dashboard presents the numbers as data.
