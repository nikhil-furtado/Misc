# search-filtering  (31 modules in 18 repos)

Each entry: repo / module id, scores, source paths, summary, interface, external deps, what to parameterise.

## cohost / url-driven-filter-bar  [experience]  reuse=5 maturity=4 coupling=medium effort=S
- name: URL-driven filter bar with pager
- paths: components/bookings/BookingsFilter.tsx, components/bookings/BookingsPager.tsx, components/addons/CategoryFilter.tsx, components/addons/StatusFilter.tsx
- summary: Server-side filtering through search params: useTransition, 400ms debounced search, status pills with counts, aria-busy plus opacity-60 while pending, 'Clear filters', and a pager nav (aria-label 'Bookings pages').
- interface: <BookingsFilter query properties counts>{children}</BookingsFilter>, <BookingsPager query pageCount/>
- external: next/navigation
- parameterise: Filter schema, labels, debounce delay.
- evidence: BookingsFilter and BookingsPager are used by the bookings page; the add-ons list uses its own CategoryFilter and StatusFilter built the same way. Not covered by a dedicated unit test.

## web-design / command-palette-search-index  [experience]  reuse=5 maturity=4 coupling=medium effort=M
- name: Command palette with static search index
- paths: websites/mysore-yoga/app.js, websites/mysore-yoga/search.html, websites/mysore-yoga/search-index.json, projects/mysore-yoga/search-index.json
- summary: Ctrl or Cmd+K modal (YoganagariSearch) over a static search-index.json with category pills, arrow and enter navigation, role=dialog aria-modal; GA4 event archive_search_open.
- interface: search-index.json entries; open and close; keyboard map; search.html results view.
- external: 
- parameterise: Index schema and generator; drop brand-specific categories.
- evidence: In production across 101 pages with a full search results page.

## content-machine / cm-command-palette  [experience]  reuse=4 maturity=4 coupling=medium effort=S
- name: Command palette with chords
- paths: dashboard/src/app/CommandPalette.jsx, dashboard/src/app/nav.js
- summary: cmdk palette inside a Radix Dialog with places-first scoring, nav keywords and chord hints, server-side debounced search, unique-value separator trick, and a two-step Enter to arm dangerous actions.
- interface: CommandPalette; nav entries with keywords and chord
- external: cmdk, @radix-ui/react-dialog
- parameterise: Search endpoint, groups, dangerous-action list, ranking.
- evidence: 173 lines; rendered in screenshot; cross-brand ranking weak for short queries on mocked data.

## getfit / url-driven-filter-bar  [experience]  reuse=4 maturity=4 coupling=low effort=M
- name: Toolbar/FilterBar, SearchField, DateRangeSelect, Pagination
- paths: src/ui/Toolbar.tsx, src/ui/DateRangeSelect.tsx, src/ui/dateRange.ts, src/ui/Pagination.tsx
- summary: List-page controls whose state lives in the URL (?q, ?range, ?branch, ?page): chips with counts, a search plus selects row, an IST-bounded date range resolver and link-based pagination, so every state is shareable and server-rendered.
- interface: <Toolbar>, <FilterBar>, <DateRangeSelect>, resolveRange(range), <Pagination page total hrefFor>
- external: 
- parameterise: 
- evidence: dateRange and Pagination have unit tests; filter-chip e2e case.

## getfit / command-palette  [experience]  reuse=4 maturity=4 coupling=medium effort=M
- name: Command palette (Ctrl/Cmd+K) with server search
- paths: src/components/shell/CommandPalette.tsx, src/components/shell/paletteWords.ts, src/app/api/search/route.ts
- summary: The only keyboard shortcut in the app. Built from the same NAV tree as the sidebar plus a /api/search fetch for records; focus-trapped dialog with roving results.
- interface: <CommandPalette/> mounted in the shell; GET /api/search?q=
- external: 
- parameterise: Replace NAV import and the /api/search record sources.
- evidence: paletteWords and search route have unit tests.

## gmblr / search-form-with-live-status-and-expandable-results  [experience]  reuse=4 maturity=4 coupling=medium effort=S
- name: Search form with live status and expandable results
- paths: src/ResearchView.tsx:1033-1146, src/ResearchView.tsx:1148-1254, src/research.css:696-765, src/App.tsx:1065-1134
- summary: Labelled input + submit button (56px), minimum 2 characters with an explicit hint instead of a silent no-op, status paragraph with role=status ('Searching…', 'No imported horse matches “x”.', 'The first 100 … match'), AbortController per request, retry via an attempt counter, results as expandable buttons that lazy-load a detail panel with its own loading/error states and announcements.
- interface: <HorseSearch announce/>
- external: 
- parameterise: Generic <SearchBox onSearch renderResult/> with debounce option.
- evidence: Covered by desk browser suite (search, empty meetings, offline).

## harness / bm25-search-index  [platform]  reuse=4 maturity=4 coupling=low effort=S
- name: BM25 text search index
- paths: server/engine/search.ts, server/brain/memoryIndex.ts
- summary: Small dependency-free BM25 search (153 lines) used for command search and memory.
- interface: index(docs), search(query, k).
- external: 
- parameterise: Tokeniser and stemmer language settings. GOTCHAS: words only; by-meaning matching is a separate optional local-model layer (ADR-0013).
- evidence: TESTS: tests/runtime/search.test.ts, tests/brain/memory-index.test.ts.

## stridez / search-transliteration-ladder  [platform]  reuse=4 maturity=4 coupling=medium effort=M
- name: Extension-free multi-stage search with phonetic and bounded fuzzy matching
- paths: src/lib/search/normalize.ts, src/lib/search/distance.ts, src/lib/search/query.ts, src/lib/search/index-builder.ts, src/lib/search/index.ts, src/lib/search/http.ts, src/app/api/search/route.ts, src/app/api/search/suggest/route.ts, tests/search
- summary: Normalisation ladder (plain, Indic-folded, Metaphone-style phonetic key), a search_index table with B-tree indexes only (no pg_trgm or pgvector), seven query stages (id, exact, prefix, token, numeric, phonetic, fuzzy via bounded Damerau-Levenshtein over narrowed candidates), caps per group, reindexAll, and rate-limited HTTP endpoints for suggest and full search.
- interface: SEARCH_STAGES; SEARCH_GROUPS; SUGGEST_CAPS; FULL_CAPS; MAX_QUERY_LENGTH; search; searchSuggest; searchFull; reindexAll in index-builder.ts; GET /api/search and /api/search/suggest.
- external: 
- parameterise: Parameterise the entity kinds and the Indic fold; make the phonetic key language-pluggable; consider tsvector for longer text.
- evidence: tests/search: query (45), normalize (32), api (28), index-builder (20), distance (8), performance (7).

## dd / directory-search-filter-console  [experience]  reuse=5 maturity=3 coupling=medium effort=M
- name: Sticky search + select + view toggle + tabs filter console with live count
- paths: exhibitors.html:153-249, exhibitors.html:398-425 (getFilteredData), exhibitors.html:594-670
- summary: Sticky bar (bg #171717, border-b #2A2A2A, shadow-lg): full-width search input with leading icon, clear button that appears when non-empty and a '/' kbd hint (md+); '/' focuses, Esc blurs; category select (9 options + 'All Categories (10+)'); view toggle; hall pill tabs; role chips (All, Headline Anchors Only, Exhibitors Only). getFilteredData ANDs hall, category (substring of free-text category), role and a case-insensitive substring search across brand, stall, category, description, hall; statFilteredCount and empty state update on every keystroke.
- interface: Element ids searchInput categoryFilter btnClearSearch + data-hall/data-role attributes; state vars currentHall currentCategory currentRole searchQuery
- external: Tailwind CDN
- parameterise: FilterBar({search, facets[], views[]}) with typed facets, URL sync, aria labels and a controlled category taxonomy.
- evidence: Probed: search 'A9' returns 2; dropdown counts 17/34/7/51/38/6/2/33/5; 88 of 204 records match none of the 9 dropdown options (70 distinct free-text categories). Input has no label/aria-label and no search role; filters are not reflected in the URL; no debounce (fine at 204 rows).

## planet-group / command-palette-search  [experience]  reuse=5 maturity=3 coupling=low effort=M
- name: Ctrl+K / '/' search palette over a prebuilt index
- paths: apps/site/src/layouts/Base.astro, apps/site/src/pages/search-index.json.ts, apps/site/src/styles/brisk.css
- summary: Modal palette opened by header button, Ctrl/Cmd+K, '/' (outside inputs) or any [data-search-open]; lazy-fetches /search-index.json, AND-matches whitespace terms against a lowercase text field, renders up to 14 results with type badge, ArrowUp/Down/Enter/Esc navigation and body scroll lock.
- interface: GET /search-index.json -> [{title,type,badge,url,summary,text}]; triggers [data-search-open]; .b-modal#b-search-modal
- external: 
- parameterise: Add combobox/listbox ARIA with aria-activedescendant, focus trap and focus return, fuzzy ranking and highlight, recent searches, empty-state suggestions; move script to a module.
- evidence: Works in the built site (screenshot 02); static index generated at build for guides, registries and events.

## planet-group / client-filter-toolbar  [experience]  reuse=5 maturity=3 coupling=low effort=S
- name: Client-side filter toolbar (search + pills + select + empty state)
- paths: apps/site/src/components/RegistryHub.astro, apps/site/src/pages/guides/index.astro, apps/site/src/pages/events/index.astro, apps/site/src/pages/directory/index.astro, apps/site/src/styles/brisk.css
- summary: No-framework filtering: each card carries data-search/data-cat/data-timing/data-hood, a search input and pill groups toggle display, counts shown in pill labels, empty state with reset. Implemented four separate times with near-identical inline scripts.
- interface: [data-search] [data-cat] [data-group] on items; #xx-search input; .b-pills > button[data-*]; .b-empty with reset button
- external: 
- parameterise: One generic web component or hook with filter definitions, URL-state sync, aria-pressed on pills, aria-live result count, debounced input.
- evidence: Live on guides, events, registries and directory pages.

## clinicos / smart-entity-search  [platform]  reuse=4 maturity=3 coupling=medium effort=S
- name: Smart entity search (UHID, phone, fuzzy name)
- paths: backend/src/services/patients.js, backend/migrations/003_patients_scheduling.sql, frontend/src/hooks/usePatients.js
- summary: searchPatients auto-detects identifier pattern, phone digits or fuzzy name using pg_trgm similarity over GIN indexes.
- interface: searchPatients(tenantId, q, limit, offset), searchByPhone(tenantId, rawPhone).
- external: Postgres pg_trgm
- parameterise: Entity and identifier formats, similarity threshold.
- evidence: Patient service tests in scratch; affected by the normalizePhone bug.

## isw / command-palette-search  [platform]  reuse=4 maturity=3 coupling=low effort=S
- name: Command palette with a role-filtered search endpoint
- paths: apps/web/app/api/search, apps/web/components/shell/command-palette-provider.tsx, packages/ui/src/components/command-palette.tsx, apps/web/lib/nav-config.ts
- summary: cmdk-based palette backed by /api/search that only returns entities the caller may see, plus navigation commands from nav-config.
- interface: CommandPaletteProvider, /api/search?q=.
- external: cmdk ^1.0.4
- parameterise: Searchable entity registry.
- evidence: search-access.spec.ts.

## mrko / postgres-fts-project-listing  [platform]  reuse=4 maturity=3 coupling=medium effort=M
- name: Postgres full-text search listing with filters and pagination
- paths: agency-os/src/lib/portfolio-schema.sql, agency-os/src/app/api/portfolio/projects/route.ts, agency-os/src/app/api/v1/portfolio/projects/route.ts
- summary: Generated search_vector tsvector with GIN index; list routes filter by status, type, tag, search (plainto_tsquery english) and paginate with limit clamped 1 to 100.
- interface: GET /api/portfolio/projects?status&type&search&tag&page&limit; GET /api/v1/portfolio/projects.
- external: pg
- parameterise: Weighted fields, language config, filter whitelist, ts_rank, websearch_to_tsquery.
- evidence: Both routes read; tag filter depends on drifting tag model; no ranking.

## mrko / tag-taxonomy-manager  [platform]  reuse=4 maturity=3 coupling=low effort=S
- name: Tag manager with merge, featured flag and usage counts
- paths: agency-os/src/app/api/portfolio/tags, agency-os/src/lib/portfolio-db.ts, agency-os/src/app/(dashboard)/dashboard/portfolio/tags/page.tsx
- summary: Tag CRUD, merge and featured toggles with transactional syncProjectTags maintaining usage_count and project_tags.
- interface: /api/portfolio/tags, /tags/[id], /tags/[id]/merge, /tags/[id]/featured; syncProjectTags().
- external: pg, slugify@1.6.9
- parameterise: Make taggable entity generic; pick a single tag model.
- evidence: Join-table model coexists with an incompatible jsonb tags model used by v1 routes.

## nitksaa / filter-rail-get-form  [experience]  reuse=3 maturity=4 coupling=medium effort=M
- name: Filter rail as a plain GET form with chips
- paths: src/components/queue/filter-rail.tsx, src/components/roster/filter-rail.tsx, src/components/merge-review/filter-rail.tsx, src/components/assets/filter-rail.tsx, src/lib/submissions/filters.ts
- summary: Filters are an HTML GET form so state lives in the URL and works without JS; applied filters render as removable chips. Four near-identical copies.
- interface: <FilterRail groups values/> producing ?key=value
- external: 
- parameterise: Extract with a filter schema.
- evidence: 4 copies; 16rem width wraps checkbox labels at 1440px

## planet-group / client-side-instant-search  [platform]  reuse=4 maturity=3 coupling=medium effort=S
- name: Static JSON index plus Ctrl+K modal search and in-page filters
- paths: apps/site/src/pages/search-index.json.ts, apps/site/src/layouts/Base.astro (modal markup and script), apps/site/src/components/RegistryHub.astro (filter chips), apps/site/src/pages/map/index.astro (filter)
- summary: Build-time flat index of guides, registry entities, events and directory items ({title, type, badge, url, summary, text}); Ctrl/Cmd+K or '/' opens a modal, lazily fetches /search-index.json once, AND-matches whitespace terms by substring, renders up to 14 results with arrow/enter/escape navigation, building DOM with textContent. Hub pages filter cards via data-search attributes and data-group chips. Gotchas: Substring match only (no ranking, fuzziness or stemming). The whole index ships to every visitor and grows with content. The logic is inline in the 913-line layout, so it must be extracte…
- interface: GET /search-index.json -> [{title,type,badge,url,summary,text}]; keys Ctrl+K and '/'.
- external: none
- parameterise: Extract into a component plus script; MiniSearch or Pagefind for ranking; configurable sources.
- evidence: search-index.json is an audit-required endpoint (11/11 on all tenants). Tests: audit.mjs endpoint presence only

## rolo / smart-list-rules-engine  [platform]  reuse=4 maturity=3 coupling=low effort=S
- name: Smart-list rules engine (typed rules, AND/OR groups, templates)
- paths: lib/features/lists/domain/smart_list_engine.dart, lib/features/lists/presentation/rule_editor_sheet.dart, lib/core/providers/providers.dart (resolvedListMembersProvider)
- summary: RuleField (12 fields), RuleOperator (equals, notEquals, contains, notContains, greaterThan, lessThan, greaterOrEqual, lessOrEqual, isNull, isNotNull, inList), SmartRule and SmartRuleGroup {logic AND/OR, rules[]} with JSON encode/decode, SmartListEngine.evaluate(contacts, group) in memory, six SmartListTemplates (VIPs, True Fans, At Risk, Not Contacted 30+, Tech Industry, Needs Enrichment), Riverpod family provider that resolves static, smart and built-in lists reactively.
- interface: SmartRuleGroup.fromJson/encode/decode; SmartListEngine().evaluate(List<Contact>, SmartRuleGroup)->List<Contact>; SmartListTemplates.all.
- external: 
- parameterise: Field registry (name, type, accessor) and per-type operators; nested groups and NOT; evaluate server-side in TypeScript with the same JSON for notifications. GOTCHAS: all values are strings; tags are compared as raw JSON text; daysSinceLastInteraction yields '9999' when lastInteraction is null and lastInteraction is never written by the app, so 'Not Contacted' matches everyone; the Prisma comment…
- evidence: Used by the Lists tab and rule editor in the running app. Typed, small, no tests. 'hybrid' list type is declared but not implemented (non-smart is treated as static). Tests: None.

## rolo / rule-builder-sheet  [experience]  reuse=4 maturity=3 coupling=medium effort=M
- name: Rule / query builder sheet (AND/OR + field/operator/value)
- paths: lib/features/lists/presentation/rule_editor_sheet.dart, lib/features/lists/domain/smart_list_engine.dart
- summary: Draggable sheet to edit a SmartRuleGroup: AND/OR toggle, rows of field dropdown + operator dropdown (is, is not, contains, >, <, >=, <=, is empty, is not empty, is one of) + value, add/remove, value hidden for null operators. Pairs with a pure-Dart evaluate() engine and JSON-serialisable rules.
- interface: RuleEditorSheet.show(context, initialRules) -> SmartRuleGroup?; SmartRuleGroup{logic, rules[]}, SmartRule{field, operator, value}, RuleField/RuleOperator enums
- external: 
- parameterise: Make field list and per-field operator/value editors schema-driven (type-aware: text, number, enum, date); nested groups; accessible dropdown labels; unit tests for the engine.
- evidence: Smart-list feature works end to end (engine + UI). No tests (repo has no test/ dir). Engine is pure Dart and testable.

## stridez / search-ui-surface  [experience]  reuse=4 maturity=3 coupling=medium effort=M
- name: Search surface: form, grouped results, highlight, non-list states
- paths: src/components/search/search-form.tsx, src/components/search/search-results.tsx, src/components/search/result-group.tsx, src/components/search/result-row.tsx, src/components/search/highlight.tsx, src/components/search/search-states.tsx, src/components/search/search-filters.tsx, src/components/search/search-skeleton.tsx, src/components/search/copy.ts, src/components/shell/search-entry.tsx
- summary: GET-form search that works without JS, grouped results with match highlighting, filters, and three non-list states (no query, too short, no match) that show live example rows instead of a dashed empty box.
- interface: SearchForm, SearchResults, ResultGroup, ResultRow, Highlight, SearchStates.
- external: 
- parameterise: Swap result row renderers and group definitions.
- evidence: tests/surfaces/search; search engine not examined in this lens.

## vep / pgvector-rag-pipeline  [platform]  reuse=4 maturity=3 coupling=medium effort=M
- name: Course-scoped pgvector retrieval and ingest pipeline
- paths: apps/api/src/modules/curriculum/ingest.ts, apps/api/src/modules/curriculum/library.ts, packages/db/src/schema/curriculum.ts, apps/api/src/shared/embedding.ts
- summary: chunkText (~500 tokens at 4 chars per token, paragraph based), ingestDocument (chunk by chunk, no transaction), retrieve() with pgvector cosine distance scoped to the caller's enrolled courseIds, a verified-answer library (matchL0, verifyAnswer, offlinePack) and a novel-question queue promoted after 3 helpful votes. No ANN index (sequential scan); embeddings are hashed BoW, not semantic.
- interface: chunkText, ingestDocument, retrieve(ctx,{query,courseIds,k}), matchL0, verifyAnswer, offlinePack, answerNovelQuestion, voteNovelQuestionHelpful
- external: pgvector extension
- parameterise: Embedding provider and dimension; hnsw or ivfflat index; transactional batch insert; scope key (course) to tenant or collection; chunk size.
- evidence: pilot.test.ts and features.test.ts cover retrieval and library paths

## web-design / client-search-palette  [platform]  reuse=4 maturity=3 coupling=medium effort=S
- name: Ctrl+K command palette over compiled search index
- paths: websites/mysore-yoga/app.js, websites/mysore-yoga/search-index.json, websites/mysore-yoga/search.html
- summary: Client-side palette (YoganagariSearch) that fetches a pre-compiled search-index.json and ranks by substring match; docs claim fuzzy but code uses includes().
- interface: YoganagariSearch in app.js; Ctrl/Cmd+K; search.html.
- external: 
- parameterise: Index URL, field weights, brand prefix, add a real fuzzy scorer, generated counts.
- evidence: Live on yogainmysore.com; no tests; relative fetch path.

## content-machine / fts5-embedding-recall  [platform]  reuse=3 maturity=3 coupling=medium effort=M
- name: FTS5 BM25 plus NumPy embedding recall with RRF merge
- paths: tools/lib_recall.py, tools/db.py
- summary: Semantic memory search without a vector extension: FTS5 BM25 and NumPy cosine over stored embedding vectors, merged by reciprocal-rank fusion; tables memory_notes, memory_note_vectors, memory_phrases are created lazily and repaired by repair_virtual_tables().
- interface: Index a note, query by text, return merged ranking; first-use setup path.
- external: numpy >=1.26, an embedding source (not examined in detail), SQLite FTS5
- parameterise: Embedding provider and vector dimension; table names; per-tenant scoping key.
- evidence: Tests: test_recall_setup, test_recall_first_use. Gotchas: read by docstring and outline only; no sqlite-vec by design so cost is linear in note count.

## tcktng / trigram-search-and-public-scope  [platform]  reuse=3 maturity=3 coupling=medium effort=S
- name: Trigram search, suggestions and public-scope query rule
- paths: src/app/api/search/route.ts, src/app/api/search/suggestions/route.ts, src/app/api/search/trending/route.ts, prisma/migrations/20260702000002_search_trigram, src/components/SearchBar.tsx, scripts/test-public-selects.ts, scripts/test-events-price-filter.ts
- summary: Postgres pg_trgm search index migration with search, suggestion and trending routes, plus the house rule that every public query carries the city scope (PUBLIC_CITIES).
- interface: Routes /api/search, /api/search/suggestions, /api/search/trending. Rule: every new public query includes city: PUBLIC_CITIES (from src/lib/cities.ts). Bodies of these routes were not read in this survey.
- external: PostgreSQL pg_trgm
- parameterise: City scope to a tenant/visibility scope.
- evidence: Suites test-public-selects, test-events-price-filter, test-public-api-bounds, test-live-cities.

## mrko / command-palette  [experience]  reuse=4 maturity=2 coupling=high effort=M
- name: Command palette (Cmd/Ctrl+K)
- paths: agency-os/src/components/layout/Header.tsx
- summary: Global palette opened from the header search trigger or Cmd/Ctrl+K: groups Pages, Clients, Proposals, Invoices, Contracts, Team, Deliverables (top 5 each), arrow/enter/esc navigation, hover selects, footer key hints.
- interface: Embedded inside Header.tsx (692 lines); data pulled from the Zustand store
- external: 
- parameterise: Extract <CommandPalette sources={[{id,label,items,onSelect}]}/>, render via portal (currently inside the backdrop-filter header, which makes the fixed overlay only 64 px tall and un-blurred), add role=combobox/listbox and aria-activedescendant, fuzzy match, recent items.
- evidence: Visual bug reproduced in shots/palette-dark.png: results overlap page content unreadably.

## rolo / filter-chip-row  [experience]  reuse=4 maturity=2 coupling=low effort=S
- name: Filter / choice chip row
- paths: lib/features/contacts/presentation/contacts_screen.dart, lib/features/search/presentation/search_screen.dart, lib/features/contacts/presentation/contact_detail_screen.dart
- summary: Horizontally scrolling pill chips (active = primaryContainer fill + accent text/border) for list filtering, plus an icon-chip variant for quick filters and a Material FilterChip variant (_TypeChip) for channel selection. Contains a state bug where 2 of 4 chips never appear active.
- interface: _FilterChip({label, isActive, onTap}); _FilterChip({label, icon}); _TypeChip({label, icon, isSelected, onSelected})
- external: 
- parameterise: Single FilterChipRow(options[{id,label,icon}], selected, onChanged, multi); compare by id not label; 44 dp min height; Semantics(selected).
- evidence: Used on contacts, search, interaction log. No tests (repo has no test/ dir). Active-state comparison uses different strings than the setter.

## rolo / fullscreen-search-screen  [experience]  reuse=4 maturity=2 coupling=medium effort=S
- name: Full-screen search with suggestions
- paths: lib/features/search/presentation/search_screen.dart, lib/core/providers/providers.dart
- summary: Autofocus search with back and clear, an empty state with AI suggestions, recent searches and quick-filter chips, and a live results list over an in-memory filter. Recent searches and suggestions are hard-coded; suggestion chips do nothing.
- interface: SearchScreen; searchControllerProvider (StateProvider<String>); filteredContactsProvider
- external: flutter_riverpod, flutter_animate
- parameterise: Persist recents; debounce; highlight matches; keyboard action 'search'; separate filter state from query; result sections; semantics for live result count.
- evidence: Used. No tests (repo has no test/ dir).

## clinicos / global-spotlight-search  [platform]  reuse=3 maturity=2 coupling=medium effort=S
- name: Cross-tenant spotlight search (Cmd+K)
- paths: backend/src/routes/superadmin.js, frontend/src/pages/superadmin/SuperAdminLayout.jsx
- summary: GET /api/superadmin/search/global plus a Cmd+K dialog in the superadmin layout.
- interface: GET /api/superadmin/search/global?q=
- external: 
- parameterise: Result type registry; audit-log cross-tenant lookups.
- evidence: Identified by route list and grep only; not read in detail.

## clinicos / public-directory-search  [platform]  reuse=3 maturity=2 coupling=high effort=M
- name: Public directory search with facets
- paths: backend/src/routes/public.js, backend/migrations/032_doctor_directory_enhancements.sql, backend/migrations/033_doctor_directory_more_filters.sql, backend/scripts/test-directory-filters.js
- summary: Unauthenticated marketplace search over doctors and tenants with many filters, sort and paging, plus live queue status.
- interface: GET /api/public/directory with q, specialty, city, area, minRating, telemedicine, gender, language, experience, minFee, maxFee, queueStatus, sortBy, page, limit.
- external: 
- parameterise: Entity and facets; replace ILIKE with trigram or full text; parameterise all filters.
- evidence: Filter test script exists; numeric filters are interpolated into SQL after parsing; per-row correlated subqueries.

## legalflow / filterable-list-endpoint  [platform]  reuse=3 maturity=2 coupling=low effort=S
- name: Searchable, filterable, role-scoped list endpoint + debounced UI
- paths: main.py (list_cases L242-275), static/app.js (loadCases L250-309, debouncedSearch L311-314, applyFilters L316-322)
- summary: List endpoint with free-text ilike across three columns, exact filters (status, priority, case_type), role scoping and ordering by next date with nulls last; UI with 300 ms debounced search and filter selects. Gotchas: No pagination or limit; ilike '%x%' is unindexed; LIKE wildcards in user input are not escaped. case_type is supported server-side but the UI never sends it; the request URL is built by raw string interpolation (an encoded URLSearchParams string is computed but never used) so & # % in a search term corrupt the query, and the term is interpolated unescaped into the input value a…
- interface: GET /api/cases?search=&status=&priority=&case_type=
- external: sqlalchemy ilike
- parameterise: Generic list builder (searchable columns, filter map, sort, page/limit); FTS on Postgres.
- evidence: Used in local dev; no tests.

## ecom / web-search-product-finder  [platform]  reuse=2 maturity=2 coupling=medium effort=S
- name: Product URL discovery via Google with DuckDuckGo fallback and URL scoring
- paths: search.py, app.py:642-653
- summary: search_products(query) runs two buy-intent queries through googlesearch-python then ddgs, scores URLs (product path = 2, store signal = 1, skip-listed marketplaces = 0), and returns ranked {url, title, platform, domain, snippet}.
- interface: search_products(query, max_results=10) -> list[dict]; _url_score; _platform_hint; POST /api/search {query}
- external: googlesearch-python, ddgs
- parameterise: Skip-domain list, product-path and electronics-specific store patterns, result count, caching and per-user limits
- evidence: No tests. Scraping Google is brittle; lstrip('www.') bug; blocking sleeps in a request thread; route returns str(e) on error.
