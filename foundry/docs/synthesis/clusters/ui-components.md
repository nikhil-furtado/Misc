# Cluster synthesis: UI primitives, composite components and forms

Cluster id: `ui-components` (categories `ui-component` and `forms-validation`). Generated 2026-12-14 from the per-repo surveys in docs/portfolio and reads of the source repositories under /home/user. Structured twin: `ui-components.json`.

## Narrative

This cluster covers 384 surveyed modules (reuse 3 or more) from 22 repos, folded into 56 candidates (10 P0, 34 P1, 12 P2) plus 36 deferred modules that are domain-bound, decorative or belong to other clusters. The strongest sources are evntx (a real packages/ui with a cn() that survives custom classes, a link seam, a full Radix overlay set, a TanStack DataTable and the only tested CSV formula-injection escape), picasso (tone registry with the label-stays-ink invariant, a dependency-free table with 13 sort tests, type-enforced accessible names), getfit (context-wired Field, two-live-region toasts, self-explaining metrics, India money formatters), stridez (the only tested overlay hooks, correct under reduced motion), harness (toast store, shortcut registry with keyboard reorder) and isw (the return-focus fix for controlled Radix dialogs and the server-action error humaniser with its lint rule). The same component was usually rebuilt many times, often inside one repo (nitksaa has six useAction hooks and five tab bars, isw four tab strips, clinicos 64 hand-rolled overlays with no role="dialog" and 146 native alert/confirm calls), so most candidates pick one primary source and fuse the missing behaviour from the others. Accessibility floors the repos encode as tests or fail on became hard requirements: 16px input text, 44px targets, 3:1 control-border contrast (isw, nitksaa and gmblr all measured below it), status never by colour alone, errors as role="alert", and content visible without JavaScript. The Radix-plus-cva-plus-tailwind shadcn style (evntx, isw, picasso, nitksaa) is the primary ts-next track because it gives focus trapping and ARIA for free, with a dependency-free overlay and table path kept for apps that avoid Radix, a static CSS and vanilla-DOM track (web-dashboard, expenseflow, planet-group, web-design) that mirrors the same variant and state names, and a small Flutter track from Rolo that is untested and kept at P2. P0 is deliberately short: the package scaffold, button, form field, form controls, overlays, toast, feedback states, status tones, the accessibility kit and the server-action result contract. Reads of the actual code (Field, Button, overlays, toast, tables, command palette, server-action and error helpers, request-body readers, CSV helpers) back the choices for those; wizard, calendar, intake, lightbox, Flutter and most static modules rest on survey evidence and say so. The largest gaps are an accessible async combobox and multi-select, a form error summary and schema-driven form renderer, virtualised grids, rich text and upload UX, i18n and RTL, and a component gallery with axe and token-derived contrast tests in CI.

## How candidates were chosen

- Counted scope: all 384 surveyed modules with reuse 3 or more in the two categories (314 ui-component, 70 forms-validation). Every one is either in a candidate's `absorbs` or in `deferred`; the completeness script reports 0 unaccounted.
- Where code was read, the `best_of_breed_reason` says so. Where it says 'survey' or 'survey-derived', the choice rests on the survey record (maturity, reuse, evidence) and the first build task is a read-through.
- Foreign dependencies: `tokens-core` and `config-env` come from the design and platform clusters, `ui-conventions-contract` and `component-gallery` from dev-process. All other `depends_on` ids are inside this cluster and the graph has no cycles.

## Candidates

| id | layer | primary source | priority | effort | why this source |
|---|---|---|---|---|---|
| `ui-package-scaffold` | foundation | evntx: packages/ui/src/lib/utils.ts | P0 | M | evntx is the only repo that solved both halves of the package problem: a cn() that does not silently drop custom classes (read utils.ts: extendTailwindMerge with custom text-size and label groups) and a link seam that keeps the package framework-agnostic (read link.tsx). |
| `ui-button` | ui | picasso: src/components/ui/button.tsx | P0 | S | Fifteen repos define their own button and only four (evntx, isw, nitksaa, picasso) use cva. |
| `ui-form-field` | ui | getfit: src/ui/Field.tsx | P0 | M | Ten repos define a Field and most converge on the same shape, and the best parts are scattered: getfit's context wiring means a developer cannot forget aria-invalid (read in source), nitksaa's alert-with-glyph error and describedby joining is the most correct, harness writes... |
| `ui-form-controls` | ui | evntx: packages/ui/src/components/checkbox.tsx | P0 | M | evntx wraps the full Radix control set with one consistent token vocabulary and is the only package that also ships toggle-group and progress (read the file list in source). |
| `ui-form-rhf-zod` | ui | evntx: packages/ui/src/components/form.tsx | P1 | S | evntx's form.tsx (read in source) is the cleanest binding and already renders errors as role='alert' with a glyph; isw's join form is the only worked example that maps server errors back to fields and handles consent checkboxes. |
| `ui-specialised-inputs` | ui | evntx: packages/ui/src/components/money-input.tsx | P1 | M | evntx has the broadest set wired to the same Field contract; picasso's FileDrop is the only one that offers a keyboard path; cohost's password pattern is the only one with a strength meter; nitksaa's parser is a pure, testable function. |
| `ui-date-time-pickers` | ui | cohost: components/booking/DateRangePicker.tsx | P1 | M | cohost's range picker is the only maturity-4 range implementation in the portfolio; evntx's calendar shows the v9 integration; clinicos supplies slot bucketing. |
| `ui-form-wizard` | ui | content-machine: dashboard/src/pages/brands/NewBrandWizard.jsx | P1 | M | Six repos hand-roll a wizard; only content-machine pairs the wizard with draft autosave and a completeness meter at maturity 4, so it is the base. |
| `ui-form-composition-patterns` | ui | picasso: src/components/dna/editor-controls.tsx | P2 | M | No single repo has more than maturity 3 here, so this is a synthesis candidate: picasso supplies the cleanest pattern set, nitksaa the keyboard-first behaviour, mrko the most-reused line-item shape. |
| `server-action-result-contract` | platform | nitksaa: src/server/actions/types.ts | P0 | M | nitksaa's types.ts is the cleanest result contract and has the right control-flow escape (read in source); isw's errors.ts solves a production-only failure the others will hit (Next redacts thrown messages in production builds) and is paired with a lint rule (read in source). |
| `public-form-kit` | ui | isw: apps/site/src/components/ui/form-bits.tsx | P1 | M | isw's site-form-kit is the only complete kit (honeypot, idempotency, offline and sent panels) rated 5/4 in the survey; nitksaa adds the no-JS path and stridez the auth-form variant. |
| `public-intake-endpoint` | platform | getfit: src/app/actions/website-enquiry.ts | P1 | M | Four repos accept anonymous submissions and each guards a different subset; getfit's guard and nitksaa's resilience rules are the most complete, planet-group adds cross-origin handling and webhook mirroring. |
| `request-input-guards` | platform | tcktng: src/lib/request-body.ts | P1 | S | tcktng's body reader is the most careful (read in source: size cap by declared and actual bytes, stream cancel, never throws); stridez adds the typed zod parsing and same-origin check (read in source). |
| `schema-validation-kit` | platform | harness: shared/api.ts | P1 | M | harness's route table is the only end-to-end typed contract at maturity 5; gmblr's parsers are the right model for third-party data where zod schemas would hide drift; picasso's enum mirroring removes a whole class of mismatch bugs. |
| `python-strict-input-models` | platform | gmblr: api/app.py | P1 | S | Only gmblr implements strict input models in Python; no competing variant exists. |
| `csv-import-export` | platform | evntx: apps/web/src/lib/csv.ts | P1 | M | evntx has the only tested formula-injection escape and a full pipeline (read csv.ts and csv.test.ts in source); clinicos supplies the wizard UI. |
| `ui-overlays` | ui | evntx: packages/ui/src/components/dialog.tsx | P0 | M | Radix gives focus trap, scroll lock, aria wiring and escape handling that hand-rolled overlays keep getting wrong (clinicos has 64 hand-rolled overlays with zero role='dialog'). |
| `ui-overlays-headless` | ui | stridez: src/components/ui/dialog.tsx | P1 | M | stridez has the only overlay set with tests for sheet behaviour and a transition hook that is correct under reduced motion (read use-modal-layer.ts, use-layer-transition.ts and dialog.tsx in source). |
| `ui-confirm-consequence-dialogs` | ui | evntx: packages/ui/src/components/consequence.tsx | P1 | M | evntx makes consequences explicit before the click; picasso makes reason codes structured; nitksaa's typed-count confirmation is the right friction for irreversible bulk actions. |
| `ui-toast` | ui | harness: src/lib/toast.ts | P0 | M | harness's store has every behaviour the others lack (coalescing, cap, severity durations, pause on hover and focus; read toast.ts and Toast.tsx in source), getfit's two always-mounted live regions are the correct announcement strategy (read Feedback.tsx), and web-dashboard... |
| `ui-feedback-states` | ui | picasso: src/components/ui/empty-state.tsx | P0 | M | Eleven repos have an empty state and most omit the action. |
| `ui-query-state-freshness` | ui | content-machine: dashboard/src/ui/query.jsx | P1 | S | content-machine is the only repo with a single contract mapping query status to UI (survey maturity 4, reuse 5); gmblr's freshness bar is the best answer to 'is this data current'. |
| `ui-table-primitives` | ui | picasso: src/components/ui/data-table.tsx | P1 | M | picasso's table is the only one with the sort logic extracted, tested and with required caption and empty (read data-table.tsx and data-table-sort.ts in source); getfit's primitives bring the scroll-region and row-pitch rules; stridez and nitksaa add required caption and... |
| `ui-data-table` | ui | evntx: packages/ui/src/components/data-table.tsx | P1 | M | evntx's wrapper has the most complete feature set at maturity 5 (read data-table.tsx and csv.ts in source); isw adds progressive disclosure and the best mobile card accessibility; picasso contributes the table contract (caption, empty). |
| `ui-status-tones` | ui | picasso: src/components/ui/tones.ts | P0 | M | Thirteen repos have a badge system and each has its own colour map. |
| `ui-stat-metric` | ui | getfit: src/ui/StatCard.tsx | P1 | S | getfit's two metric modules are rated 5/5 and add the one thing the others omit: an in-place explanation of how each number is computed, plus the no-data rule for percentages. |
| `ui-money-display` | ui | getfit: src/ui/Money.tsx | P1 | S | getfit's formatters are the only bigint-safe, grouping-correct implementation; evntx adds a money strip but its tax trace is domain-specific and is deferred. |
| `ui-surface-layout` | ui | picasso: src/components/ui/panel.tsx | P1 | M | Eleven repos implement Card and PageHeader. |
| `ui-avatar-icons-brand` | ui | vep: apps/web/src/components/avatar.tsx | P1 | S | vep's name-hashed hue gives stable colours per person and AvatarStack is the only overlap-safe stack; stridez and getfit supply icon wrappers that handle accessible naming. |
| `ui-navigation-tabs` | ui | stridez: src/components/ui/tabs.tsx | P1 | M | nitksaa has five copies of link tab bars and isw four tab strips, so the portfolio needs one. |
| `ui-navigation-structure` | ui | getfit: src/ui/Pagination.tsx | P1 | S | Native <details>/<summary> needs no JavaScript and is accessible by default (nitksaa and planet-group both use it); planet-group is the only repo that pairs breadcrumbs and FAQ with structured data for SEO. |
| `ui-command-palette-core` | ui | evntx: packages/ui/src/components/command.tsx | P1 | M | evntx and isw both wrap cmdk (it provides the aria wiring, read in source); nitksaa's contribution is the policy (sources derive from the role-filtered nav; every command is reachable another way) and a deterministic scoring function that does not depend on a library. |
| `ui-app-shell-sidebar` | ui | evntx: packages/ui/src/components/sidebar.tsx | P1 | S | Only evntx ships a reusable sidebar primitive; others embed navigation in layouts. |
| `ui-small-utilities` | ui | evntx: packages/ui/src/components/copy-button.tsx | P1 | S | nitksaa's fallback chain is the one that works on insecure origins and old webviews; evntx's version is the cleanest wrapper. |
| `ui-keyboard-shortcuts` | ui | harness: src/lib/shortcuts.ts | P1 | M | harness's registry pairs the cheat sheet with the bindings, so it cannot drift, and its reorder hook gives drag users a keyboard path. |
| `ui-a11y-kit` | ui | gmblr: src/App.tsx:162-182 | P0 | S | All the overlay, toast and form candidates need the same four primitives; gmblr's kit is the most complete announcer plus focus management (survey 5/5), and the best parts of the return-focus code are in isw and content-machine. |
| `ui-preferences-speech` | ui | gmblr: src/App.tsx:104 | P2 | S | Only gmblr built these; no competing variants. |
| `ui-motion-primitives` | ui | isw: apps/site/src/components/ui/reveal.tsx | P1 | M | Six repos animate on scroll; isw's primitives are the only ones designed so content is visible if JavaScript or animation fails, and stridez has tests for its arming logic. |
| `ui-kanban-dnd` | ui | evntx: apps/web/src/app/(app)/pipeline/_components/pipeline-board.tsx | P1 | M | evntx is the only one with a keyboard sensor (verified: KeyboardSensor imported from @dnd-kit/core); isw, cc and clinicos use HTML5 drag events that offer no keyboard path, and mrko's board is read-only. |
| `ui-timeline-history` | ui | evntx: packages/ui/src/components/timeline.tsx | P1 | S | evntx's pair is the most reusable; nitksaa adds a public status timeline with an audit trail. |
| `ui-media-lightbox-gallery` | ui | cohost: components/properties/DirectBookingPage.tsx | P2 | M | No single repo is strong here (maturity 3 to 4); build on ui-overlays' Dialog for the lightbox, take isw's facades for resilience and tcktng's allowlist for safety. |
| `ui-carousel-scroller` | ui | web-design: index.html | P2 | S | web-design's scroll-snap approach needs no JavaScript for the core behaviour; dd's modules are broken and supply styling ideas only. |
| `ui-markdown-lite` | ui | vep: apps/web/src/components/markdown.tsx | P1 | S | vep's renderer avoids innerHTML by construction; mrko's accepts javascript: URLs, the defect the kit must test for. |
| `ui-marketing-blocks` | ui | cohost: app/page.tsx | P2 | M | cohost has the widest set, isw the most disciplined primitives. |
| `static-editorial-kit` | ui | planet-group: apps/site/src/styles/brisk.css | P2 | M | planet-group's brisk.css is the most coherent static kit (14 of its modules live in one stylesheet); web-design adds surface effects. |
| `static-overlay-toast-kit` | ui | web-dashboard: dashboard/app.js | P1 | M | web-dashboard's implementation is the only vanilla one that handles stacked traps, fallback focus targets and promise-returning confirmations (read app.js lines 690 to 830); the others are simple show/hide. |
| `static-css-controls` | ui | web-dashboard: dashboard/styles.css | P1 | M | web-dashboard's buttons separate busy from disabled and its forms have inline validation UX; content-machine's stylesheet is the most complete CSS-only set. |
| `static-css-data-display` | ui | web-dashboard: dashboard/styles.css | P1 | M | web-dashboard's table has the broadest feature set but a known 1440px sticky-clip defect; expenseflow's CSS-only collapse is the simplest reliable mobile pattern. |
| `static-forms-kit` | ui | planet-group: apps/site/src/components/LeadCaptureBox.astro | P2 | M | No variant is rated above 3 in maturity; planet-group's suite is the only one backed by a real endpoint (see public-intake-endpoint). |
| `static-motion-rig` | ui | web-design: websites/restaurant-theme/js/animations.js | P2 | M | Only web-design has it; effects must be opt-in and gated. |
| `flutter-core-widgets` | ui | rolo: lib/core/widgets/glass_card.dart | P2 | M | Rolo is the only Flutter app in the portfolio, so there is no comparison. |
| `flutter-feedback-sheets-forms` | ui | rolo: lib/main.dart | P2 | M | Only Rolo has these; maturity 1 to 4, untested. |
| `ui-chart-kit-a11y` | ui | edubuddy: src/components/charts/index.tsx | P1 | M | edubuddy is the only chart kit designed for accessibility (table twin); rings from clinicos and mrko are small. |
| `ui-qr-code-scanner` | ui | getfit: src/components/door/QrCode.tsx | P2 | S | Only getfit has it. |
| `consent-and-cookie-ui` | ui | tcktng: src/components/CookieNotice.tsx | P1 | S | tcktng's notice gives refusal equal weight; vep supplies purpose-level control. |
| `ui-calendar-grids` | ui | cohost: components/calendar/CalendarView.tsx | P2 | M | Three modest implementations, none above maturity 3; keep P2. |

## Best-of-breed decisions (what was compared)

- **Button**: picasso's contract (type='button' default, label kept while loading, IconButton unbuildable without aria-label) on evntx's cva and Slot structure; isw's non-client buttonVariants file so links can share styles; gmblr's aria-disabled-with-reason. mrko, tcktng, vep, edubuddy and the CSS button sets are inferior copies. Read: evntx, picasso, isw.
- **Form field**: getfit's context wiring (aria-invalid, aria-required, aria-describedby injected into controls) plus nitksaa's role='alert' error with glyph and joined describedby, picasso's render-prop escape hatch, harness's 'optional' as a word, gmblr's 56px and 16px rules. picasso and stridez lack role='alert' on errors. Read: getfit, nitksaa, picasso, stridez, harness.
- **RHF and zod binding**: evntx form.tsx, with isw's join form as the only worked server-error mapping. The generic ActionResult comes from nitksaa's types.ts and isw's errors.ts (Next redacts thrown server-action messages in production; the digest carries the safe message).
- **Dialog and overlays**: Radix set from evntx and picasso (title required by type) with isw's useReturnFocus and content-machine's fallback list and MutationObserver, because Radix does not return focus for controlled dialogs without a Trigger. A separate headless path from stridez (tested hooks, reduced-motion-correct transitions), harness (topmost-only Escape, popover flip) and gmblr (native dialog). Read: evntx, picasso, isw, content-machine, stridez, harness.
- **Toast**: harness's external store (coalescing, cap, severity durations, pause on hover and focus) with getfit's two always-mounted live regions and never-auto-dismiss for risk, web-dashboard's undo action and evntx's sonner skin as an adapter. mrko, expenseflow and clinicos toasts fail aria and contrast. Read: harness, getfit, evntx, web-dashboard.
- **Data table**: evntx's TanStack wrapper (filters, density, bulk bar, CSV export, mobile cards) with isw's progressive disclosure and card accessibility for the advanced table; picasso's dependency-free table (required caption and empty, aria-sort, 13 sort tests) with getfit's scroll region and row pitch as the primitive layer. web-dashboard's pinned-column clip at 1440px is a test case. Read: evntx, isw, picasso, getfit.
- **Status tones**: picasso's TONES registry (label stays ink) with evntx's glyph grammar and getfit's rule that a pill is for exceptions. Thirteen repos had their own colour map. Read: picasso, evntx.
- **Command palette**: cmdk shell (evntx, isw) for ARIA wiring, with nitksaa's role-filtered sources, deterministic rank() and the rule that nothing is palette-only; web-dashboard's fuzzy scorer as an optional ranker. Read: evntx, nitksaa.
- **Kanban**: evntx is the only one with a dnd-kit KeyboardSensor; isw, cc and clinicos use HTML5 drag and drop with no keyboard path. Read: evntx.
- **Request guards and CSV**: tcktng's size-capped never-throwing body reader and stridez's zod parse helpers; evntx's csvCell formula-injection escape with its tests. Read: tcktng, stridez, evntx.
- **Static and Flutter tracks**: web-dashboard's vanilla focus-trap and promise dialogs (read), expenseflow's CSS-only table-to-card collapse, content-machine's component CSS and planet-group's editorial CSS; Rolo is the only Flutter source and has no tests.

## Build order

- Wave 1: `ui-package-scaffold`, `ui-a11y-kit`, `server-action-result-contract`, `ui-money-display`, `request-input-guards`, `schema-validation-kit`, `python-strict-input-models`, `ui-carousel-scroller`, `static-editorial-kit`, `static-css-controls`, `static-css-data-display`, `flutter-core-widgets`
- Wave 2: `ui-button`, `ui-status-tones`, `ui-navigation-tabs`, `public-intake-endpoint`, `ui-overlays-headless`, `ui-surface-layout`, `ui-avatar-icons-brand`, `ui-preferences-speech`, `ui-motion-primitives`, `ui-markdown-lite`, `static-overlay-toast-kit`, `flutter-feedback-sheets-forms`
- Wave 3: `ui-form-field`, `ui-overlays`, `ui-feedback-states`, `ui-toast`, `ui-navigation-structure`, `ui-small-utilities`, `ui-kanban-dnd`, `ui-timeline-history`, `static-forms-kit`, `static-motion-rig`
- Wave 4: `ui-form-controls`, `ui-form-rhf-zod`, `ui-specialised-inputs`, `ui-date-time-pickers`, `public-form-kit`, `csv-import-export`, `ui-confirm-consequence-dialogs`, `ui-query-state-freshness`, `ui-table-primitives`, `ui-stat-metric`, `ui-keyboard-shortcuts`, `ui-app-shell-sidebar`, `ui-media-lightbox-gallery`, `ui-marketing-blocks`, `ui-qr-code-scanner`
- Wave 5: `ui-form-wizard`, `ui-form-composition-patterns`, `ui-data-table`, `ui-command-palette-core`, `ui-chart-kit-a11y`, `consent-and-cookie-ui`, `ui-calendar-grids`

## Deferred modules

- `harness/nl-date-and-recurrence-parser`: Pure natural-language date and recurrence parser (server/brain/dates.ts). Not a UI or form component; belongs with a scheduling or text-parsing utility cluster where it can be tested against a corpus. Candidate to feed ui-date-time-pickers as an optional quick-entry later.
- `edubuddy/config-driven-compliance-schema`: Versioned compliance rule schemas for a school vertical (L effort, maturity 1). Data-model and vertical concern, not a UI primitive; revisit in a schema/compliance cluster.
- `edubuddy/custom-fields-eav`: Custom field definitions and values with per-role visibility (EAV, maturity 1). A data-model pattern for the database cluster; the UI side would be a dynamic form renderer, which is listed as a gap.
- `clinicos/consent-signature-capture`: Consent ledger migration plus signature pad for a healthcare vertical. The ledger is data-model and compliance, the pad is a niche input; defer to a vertical or privacy cluster.
- `clinicos/digital-id-pass-card`: Patient emergency pass card with QR, specific to the healthcare vertical (maturity 2).
- `clinicos/phone-chat-mockup`: Phone-frame WhatsApp chat mockup used for a demo page; marketing illustration with no reuse beyond that app.
- `clinicos/resource-occupancy-grid`: Ward bed occupancy map; domain-bound to inpatient management.
- `clinicos/video-call-room-ui`: Teleconsult video room with socket.io coupling; belongs in a realtime or healthcare vertical cluster.
- `cc/approval-review-modal`: Approval modal combining media carousel, comments and decision for a social-content agency; domain workflow. The generic decision part is covered by ui-confirm-consequence-dialogs.
- `cohost/embed-booking-widget`: Embeddable booking button plus iframe page for a rental product. Pattern (script-injected iframe widget) is worth a platform-level embed candidate but the code is booking-specific.
- `cohost/week-strip-smart-cards`: Dashboard week strip and dismissible suggestion cards; tied to cohost's booking model.
- `cohost/guided-product-tour`: Spotlight tour built on framer-motion for one dashboard (maturity 3, one repo). Build later on ui-overlays if a second app needs it.
- `content-machine/cm-calendar-suite`: Content calendar (month, week, list, queue, plan) with dnd-kit; effort L and coupled to the content-machine data model. Generic grids are in ui-calendar-grids.
- `content-machine/cm-layer-editor`: Canvas layer editor for generated creatives; effort L and product-specific.
- `evntx/spreadsheet-grid-editor`: Virtualised spreadsheet-style estimate line editor; effort L and coupled to evntx estimates. A virtualised editable grid is listed as a gap.
- `gmblr/identity-number-tile`: Saddlecloth number tile for racing; domain-bound.
- `gmblr/provenance-text-and-inline-facts`: Provenance linkifier and wrap-safe inline facts for research text; narrow to gmblr's content model.
- `planet-group/city-map-leaflet-explorer`: Leaflet map explorer with filter pills synced to a list. Reusable shape but tied to city-guide data and Leaflet; defer to a maps cluster (listed as a gap).
- `planet-group/city-map-leaflet-page`: Second Leaflet page with grouped pins and fly-to cards; same reason as the explorer.
- `planet-group/itinerary-pill-tabs-share`: Travel itinerary tabs with WhatsApp copy; domain content.
- `planet-group/live-pulse-topbar-clock-weather`: IST clock and Open-Meteo weather strip; decorative and API-specific.
- `planet-group/shortlist-bookmarks`: Saved shortlist with modal and brief export for the city guide; domain-bound.
- `planet-group/story-avatars-reel`: Instagram-style story avatars for the guide; decorative.
- `planet-group/terminal-log-panel`: Terminal-style admin log panel; trivial CSS tied to the planet-group dashboard.
- `planet-group/zero-emoji-content-gate`: Banned-character content policy enforced at write paths and in CI. A lint and content-policy gate; belongs in the dev-process or content-governance cluster.
- `rolo/scan-frame-overlay`: Camera scan frame overlay for Flutter business-card scanning; depends on camera plugins and the scanner feature.
- `tcktng/location-scope-picker`: City and location scope picker using geolocation; coupled to ticketing catalogue.
- `tcktng/poster-event-card`: 2:3 poster event card; ticketing domain.
- `tcktng/profile-page-parts`: Public profile page parts; coupled to tcktng's profile model.
- `tcktng/status-verdict-overlay`: Full-screen admit/warn/deny verdict for ticket check-in; vertical (event entry).
- `vep/chat-thread-ui`: AI chat thread with citations, feedback and composer; belongs in an AI chat UI cluster rather than general UI primitives.
- `vep/human-in-loop-review-card`: AI pre-grade review card with override and draft-publish stages; education-vertical workflow.
- `web-design/budget-currency-calculator`: Budget and multi-currency calculator for a yoga-retreat site; one-off domain widget.
- `web-design/svg-map-commute-engine`: SVG map with Haversine commute matrix; domain-specific.
- `web-design/webgl-canvas-fx`: WebGL and canvas decorative effects (maturity 2); no accessibility story and high cost.
- `web-dashboard/issue-triage-card-list`: Consequence-ranked issue cards with ack/snooze/mute lifecycle; tied to the dashboard's issue model, revisit with a notifications or inbox cluster.

## Gaps

Capabilities every new app needs that no repo implements well:

- Accessible combobox, multi-select and tag autocomplete to a tested standard: only search comboboxes exist (nitksaa, tcktng) and Radix Select; no repo has an async, multi-value, creatable select with proper listbox semantics, so every new app with a customer or product picker will improvise one.
- Form ErrorSummary (a list at the top of a failed submit that links to each invalid field and receives focus) and a schema-driven dynamic form renderer: edubuddy and clinicos only model custom fields as data, nobody renders a form from a schema with the same Field wiring.
- Virtualised and editable data grids: no table virtualises rows, evntx's spreadsheet grid is domain-bound, and every DataTable here degrades past a few thousand rows.
- Rich text editor and long-form content input with an accessible toolbar; repos either use plain textareas with Markdown preview (planet-group, vep) or nothing.
- Upload UX beyond picking a file: progress, retry, resumable and image crop; picasso's FileDrop validates and picks only, and there is no shared client for signed-upload flows.
- Phone input with country selector and E.164 formatting on the client; clinicos normalises on the server only and nitksaa parses one-box contact input, but nothing renders a country-aware phone field.
- Component gallery plus visual and axe regression harness that imports every export of the UI package: dev-process lists component-gallery as P2, but nitksaa's dead wrappers and mrko's zero-importer components show it is the control that keeps the kit honest; no repo runs axe over every primitive in CI.
- Generated contrast and token tests: control borders failed non-text contrast in isw (1.35:1), nitksaa (1.30 to 1.60:1) and gmblr (1.5:1); no repo derives its contrast assertions from the token file for light, dark, forced-colors and prefers-contrast together.
- Dark mode, forced-colors and prefers-contrast coverage in one place: gmblr has no dark mode, others handle one or two of the three, and no component is verified under all of them.
- Internationalisation and RTL: component copy (Optional, Required, Copied, pagination labels) is hard-coded English in every repo; no message catalogue seam, no logical-property CSS audit, no locale-aware list and plural helpers.
- Persistent notification centre (inbox, unread counts, mark-all-read) as distinct from toasts: tcktng has a bell dropdown and web-dashboard has triage cards, but neither is a reusable, accessible notification list.
- SPA route announcer and landmark template: focus management after navigation exists in gmblr's kit but there is no page-title and focus announcer wired to the Next router, nor a landmark and skip-link layout template.
- Auth and account UI beyond a single form: passkey and two-factor enrolment, session list, and password reset screens with no-JS fallback; stridez has the nearest auth form and cohost the password field.
- Accessible map and location widgets with a list twin (Leaflet pages in planet-group are the only samples and are deferred), plus an address autocomplete.
- Touch-friendly info popovers and tooltips: tooltips are hover-first in every Radix wrapper; only getfit's MetricLabel explains a value on tap and focus, and there is no shared pattern for help text that works on mobile.
- Flutter test and semantics baseline: Rolo has no test directory, so there is no proven Flutter widget with golden or accessibility tests to copy.

## Candidate details

Full (untrimmed) specification of each candidate. The JSON twin carries a compacted form of the same content.

### `ui-package-scaffold` (P0, M, ts-next)

The shell every other ts-next UI candidate lives in: a workspace package (@foundry/ui) with a tailwind-merge-aware cn(), a framework-agnostic link/navigation seam, per-component subpath exports, a 'use client' policy, and a vitest + axe test harness wired to the semantic token contract.

- Sources: evntx (primary) packages/ui/src/lib/utils.ts, packages/ui/src/components/link.tsx, packages/ui/package.json; isw (secondary) packages/ui/src/components, packages/ui/src/components/button-variants.ts; edubuddy (reference) src/components/ui/index.tsx; picasso (reference) src/components/ui/button-variants.ts
- Why: evntx is the only repo that solved both halves of the package problem: a cn() that does not silently drop custom classes (read utils.ts: extendTailwindMerge with custom text-size and label groups) and a link seam that keeps the package framework-agnostic (read link.tsx). isw shows the server-component hazard (buttonVariants must live outside 'use client'). Everything evntx hard-codes (Datum token names surface-1/ink-1/line-2/signal, 2px radius) is parameterised.
- Absorbs: evntx/tailwind-merge-cn, evntx/link-abstraction-seam, isw/ui-kit-shadcn-package, edubuddy/ui-primitives-token-driven
- Interface: Exports: cn(...inputs), createCn(tokenScale), humanize(s), initials(name), LinkProvider({component, useNavigate}), AppLink, useNavigate(), Slot re-export, cva re-export. Package layout: src/components/<name>.tsx (one file per primitive, data-slot attributes), src/lib, test/, exports map with subpaths (@foundry/ui/button). Token contract: components only reference semantic classes (bg-surface-1, text-ink-1, border-line-1, bg-accent) defined by tokens-core.
- Generalisation: (1) Replace Datum token names with the Foundry semantic names from tokens-core; generate the extendTailwindMerge class groups from the token scale so adding a size token cannot silently break cn(). (2) Ship a default AppLink (plain anchor) and a Next adapter (next/link + useRouter) in a separate subpath so the core stays free of next imports. (3) Add an architecture test: no file in the package may import next/*, app code, or an undeclared dependency. (4) Add a repo-level 'use client' rule: only files that use state, effects or Radix get the directive; *-variants.ts files never do.
- Depends on: tokens-core, ui-conventions-contract
- Verification: (1) tsc --noEmit strict (2) vitest: cn() keeps a custom text-dense class when merged with text-sm and still dedupes p-2 p-4 (3) vitest: AppLink renders a plain anchor with no provider and the supplied component with one (4) dependency-check script: every import in src/ is declared in package.json (5) architecture test: no next/* import under src/ (6) build the exports map and import every subpath from a scratch consumer
- External: clsx, tailwind-merge, class-variance-authority, @radix-ui/react-slot, vitest, @testing-library/react, vitest-axe
- Lessons: (1) Without extendTailwindMerge, custom size and label classes are dropped silently when merged (evntx and getfit both hit this). (2) A UI package that imports next/link cannot be reused in a non-Next app; evntx fixed this with a seam provider. (3) isw's data-table imports @tanstack/react-table without declaring it; a dependency check must run in CI. (4) nitksaa carried shadcn wrappers with no importers and mrko had dead EmptyState/Skeleton: gate on an unused-export check and the component gallery.
- Risks: cn() duplicates design-tokens class-merge-cn; keep one owner and re-export it here. Subpath exports complicate bundler config for consumers; keep one barrel plus subpaths and test both.

### `ui-button` (P0, S, ts-next)

One accessible button family: variants and sizes via cva, a loading state that keeps the label and sets aria-busy, asChild composition, an IconButton that cannot be built without an accessible name, a server-safe buttonVariants for styling links, and a blocked-action pattern (aria-disabled plus a visible reason).

- Sources: picasso (primary) src/components/ui/button.tsx, src/components/ui/button-variants.ts, src/components/ui/icon-button.tsx; evntx (secondary) packages/ui/src/components/button.tsx; isw (secondary) packages/ui/src/components/button-variants.ts, packages/ui/src/components/button.tsx; getfit (secondary) src/ui/Button.tsx; gmblr (secondary) src/styles.css:66-77, src/App.tsx:407-426; mrko (reference) agency-os/src/components/ui/Button.tsx; web-dashboard (reference) dashboard/styles.css
- Why: Fifteen repos define their own button and only four (evntx, isw, nitksaa, picasso) use cva. picasso's contract is the safest (type='button' default, label kept while loading, IconButton unbuildable without aria-label, read in source) and evntx's cva and Slot structure is the most battle-tested shape (read in source). isw contributes the server-component split; getfit and gmblr contribute touch-target rules; gmblr contributes the only disabled-with-reason treatment. mrko and tcktng class systems are inferior (no type default, no loading semantics).
- Absorbs: picasso/button-and-icon-button, isw/ui-button-cva, getfit/button-family, nitksaa/ui-button-cva, edubuddy/ui-button, mrko/button-primitive, vep/button-kit, tcktng/button-system, gmblr/buttons-primary-secondary-text-icon, gmblr/blocked-action-with-stated-reason
- Interface: <Button variant='primary|secondary|ghost|outline|danger|subtle' size='xs|sm|md|lg' loading icon iconRight block asChild disabledReason?: string />; <IconButton aria-label: string />; <LinkButton href />; <ButtonGroup/>; <SegmentButton selected/>; buttonVariants({variant,size,block}) exported from button-variants.ts (no 'use client').
- Generalisation: (1) Map variants to tokens-core semantic colours; the label colour on the accent fill is a token pair validated by the contrast test (ink on orange passes, white on orange does not). (2) Add disabledReason: renders aria-disabled, links the reason via aria-describedby, swallows click and keeps focus (gmblr). (3) Raise targets to 44px under (pointer: coarse) and offer a 56px 'primary-large' size for kiosk and elderly-user flows. (4) Keep icon-only usage honest: IconButton requires aria-label by type and wraps in a Tooltip when the overlays candidate is present.
- Depends on: ui-package-scaffold, tokens-core, ui-a11y-kit
- Verification: (1) vitest: default type is button; inside a form it does not submit (2) vitest: loading keeps the label text, sets aria-busy and blocks click (3) type test (expect-type): IconButton without aria-label fails to compile (4) vitest: disabledReason keeps focusability, fires no onClick, exposes the reason via aria-describedby (5) axe on every variant; contrast test for each variant label/fill pair using the token contrast helper (6) visual smoke in the component gallery for all variant x size x state
- External: class-variance-authority, @radix-ui/react-slot
- Lessons: (1) White text on signal orange measures 2.5 to 2.73:1; use dark ink on orange. (2) A button without type='button' submits its parent form (mrko). (3) Busy is not disabled: a disabled button loses focus and its label; keep the label and announce the state. (4) nitksaa carries two button systems; one source of truth only.

### `ui-form-field` (P0, M, ts-next)

A Field that wires id, aria-describedby, aria-invalid and aria-required into whatever control it wraps (via context, with a render-prop escape hatch), renders errors as role='alert' with a glyph, says 'optional' in words, and ships 16px text with large targets so mobile browsers never zoom.

- Sources: getfit (primary) src/ui/Field.tsx; nitksaa (secondary) src/components/ui/field.tsx, src/components/public/field.tsx; picasso (secondary) src/components/ui/field.tsx, src/components/ui/field-variants.ts; harness (secondary) src/components/ui/Field.tsx; stridez (secondary) src/components/ui/field.tsx; gmblr (secondary) src/styles.css:1300-1340; tcktng (reference) src/app/globals.css; mrko (reference) agency-os/src/components/ui/Input.tsx
- Why: Ten repos define a Field and most converge on the same shape, and the best parts are scattered: getfit's context wiring means a developer cannot forget aria-invalid (read in source), nitksaa's alert-with-glyph error and describedby joining is the most correct, harness writes 'optional' in words, picasso's render-prop covers third-party widgets. stridez and picasso lack role='alert' on the error (read in source), so they are the weaker base. The fusion adds the 16px, 44px and 56px rules that gmblr and nitksaa encode as tests.
- Absorbs: getfit/form-controls, nitksaa/ui-field-and-inputs, picasso/form-controls-kit, harness/ui-form-fields, stridez/ui-form-field-kit, vep/form-field-kit, isw/ui-form-controls, mrko/form-field-primitives, gmblr/large-target-form-field, tcktng/form-field-styles-inputs
- Interface: <Field label hint error optional required id>{children | (props) => node}</Field>; useFieldProps(); <Input/>, <Textarea/>, <NativeSelect/> consume the context; <FieldRow/> for side-by-side fields; <Fieldset legend/>; <ErrorSummary errors/> (links to each invalid field); fieldVariants({size:'sm|md|lg', invalid, mono}). Errors are role='alert' with a text glyph; required is communicated in words (sr-only) and 'Optional' is shown as a word.
- Generalisation: (1) Merge the three context shapes into one FieldContext; keep the render-prop as the escape hatch for Radix Select, OTP and date pickers. (2) Auto-wire label htmlFor from the Field id (getfit leaves it to the caller, which is a latent bug). (3) Make error glyph and colour come from tokens-core status tokens; never colour alone. (4) Enforce 16px input text, 44px minimum height at md, and non-text contrast >= 3:1 for the control border (see lessons). (5) Add ErrorSummary (nobody implements it well): focus moves to the summary on submit failure, each item is a link to the field.
- Depends on: ui-package-scaffold, ui-a11y-kit, ui-status-tones
- Verification: (1) vitest + testing-library: label is associated by htmlFor/id; invalid sets aria-invalid and the alert is announced; hint and error both appear in aria-describedby (2) vitest: required renders sr-only text, optional renders the word (3) computed-style test: input font-size >= 16px and min-height >= 44px (4) contrast test: control border against its background >= 3:1 in light and dark tokens (5) axe on the field matrix (text, textarea, select, disabled, invalid) (6) ErrorSummary test: focus lands on the summary, links move focus to the field
- External: @radix-ui/react-label (optional)
- Lessons: (1) Control borders measured 1.35:1 (isw), 1.30 to 1.60:1 (nitksaa) and 1.5:1 (gmblr), all failing WCAG non-text contrast; make the contrast test a gate. (2) Inputs under 16px zoom the page on iOS; keep text at 16px even in dense layouts. (3) A red asterisk is not an accessible required indicator; write 'optional' or '(required)' in words. (4) Errors need role='alert' and an icon or word, not colour alone; picasso's error paragraph lacks both.

### `ui-form-controls` (P0, M, ts-next)

The non-text controls forms need, as Radix wrappers with Foundry tokens: Checkbox, RadioGroup, Switch (role='switch', 44px hit band), Select, Toggle and ToggleGroup, plus the three composites that recur (tag/chip adder, quantity stepper with live count, optimistic save toggle that reverts on failure).

- Sources: evntx (primary) packages/ui/src/components/checkbox.tsx, packages/ui/src/components/switch.tsx, packages/ui/src/components/select.tsx; getfit (secondary) src/ui/Field.tsx; harness (secondary) src/components/ui/Button.tsx; cohost (secondary) components/settings/NotificationToggles.tsx; tcktng (secondary) src/components/SaveButton.tsx, src/app/events/[slug]/TicketSelector.tsx; mrko (reference) agency-os/src/app/(dashboard)/dashboard/clients/[id]/page.tsx; content-machine (reference) dashboard/src/ui/primitives.jsx; nitksaa (reference) src/components/ui/misc.tsx
- Why: evntx wraps the full Radix control set with one consistent token vocabulary and is the only package that also ships toggle-group and progress (read the file list in source). getfit's Switch carries the touch-target fix, and cohost and tcktng carry the optimistic-revert behaviour that the shadcn controls lack.
- Absorbs: evntx/ui-core-controls, content-machine/cm-ui-primitives, harness/ui-controls-core, nitksaa/ui-radix-wrappers-switch-progress-tabs-tooltip-popover, cohost/toggle-switch, tcktng/optimistic-toggle-button, tcktng/quantity-stepper, mrko/tag-chip-adder
- Interface: <Checkbox/>, <RadioGroup><Radio/></RadioGroup>, <Switch checked onCheckedChange/>, <Select items/>, <Toggle/>, <ToggleGroup/>, <TagInput value onChange suggestions/>, <QuantityStepper min max value onChange label/>, <SaveToggle initial onToggle(next) => Promise<void>/> (optimistic with revert and an announced failure).
- Generalisation: (1) Reduce each wrapper to Radix primitive + tokens; delete Datum-specific class names. (2) SaveToggle takes an async function and owns pending/revert state so call sites stop re-implementing it. (3) QuantityStepper exposes a polite live region with the current count and respects min/max with aria-valuemin/max semantic. (4) TagInput: Enter/comma to add, Backspace to remove with an announced status, duplicates rejected with a message.
- Depends on: ui-form-field, ui-package-scaffold, ui-a11y-kit
- Verification: (1) vitest: keyboard operation of every control (space/enter/arrows) (2) vitest: SaveToggle reverts the visual state and announces when the promise rejects (3) axe over the control matrix (4) hit-area test: Switch and Checkbox hit band >= 44px under coarse pointer (5) type tests for controlled and uncontrolled usage
- External: radix-ui (unified package) or individual @radix-ui/react-* packages
- Lessons: (1) A toggle that does not revert on server failure shows a lie; always revert and tell the user. (2) Radix Select does not behave as a native select on mobile; offer a NativeSelect for long lists on touch devices.

### `ui-form-rhf-zod` (P1, S, ts-next)

The shadcn-style Form/FormField/FormItem/FormControl/FormMessage binding for react-hook-form and zod, plus the two glue pieces every real form needs: mapping a server ActionResult failure back onto fields, and a dirty-state save bar.

- Sources: evntx (primary) packages/ui/src/components/form.tsx; isw (secondary) apps/club/src/components/join/join-form.tsx
- Why: evntx's form.tsx (read in source) is the cleanest binding and already renders errors as role='alert' with a glyph; isw's join form is the only worked example that maps server errors back to fields and handles consent checkboxes. Together they cover the client-validation-plus-server-validation round trip.
- Absorbs: evntx/form-kit-rhf-zod, isw/club-join-form
- Interface: <Form {...methods}><FormField name render/><FormItem><FormLabel/><FormControl/><FormDescription/><FormMessage/></FormItem>; applyActionResult(form, result) sets field errors from { ok:false, error, field }; <SaveBar dirty saving onSave onDiscard/>; zodResolver wiring helper.
- Generalisation: (1) Reuse ui-form-field's Field for layout so there is one error/hint/aria implementation; FormItem becomes a thin adapter. (2) applyActionResult consumes the ActionResult type from server-action-result-contract, including dotted zod paths. (3) Make zod v4 the default and document the resolver version pin.
- Depends on: ui-form-field, server-action-result-contract
- Verification: (1) vitest: invalid submit focuses the first invalid control (2) vitest: applyActionResult maps {field:'items.0.qty'} to the right control and shows the message (3) vitest: SaveBar enables on dirty, disables while saving (4) axe on a sample form
- External: react-hook-form, @hookform/resolvers, zod
- Lessons: (1) Server errors without a field name must show as a form-level alert, not be dropped.

### `ui-specialised-inputs` (P1, M, ts-next)

The inputs that need more than a text box: a currency-neutral MoneyInput (minor units), OTP, masked input, password field with show/hide and a non-blocking strength meter, a FileDrop with a keyboard path and validation, and a one-box email-or-phone parser.

- Sources: evntx (primary) packages/ui/src/components/money-input.tsx, packages/ui/src/components/input-otp.tsx, packages/ui/src/components/masked-field.tsx; picasso (secondary) src/components/ui/file-drop.tsx; cohost (secondary) app/(auth)/signup/page.tsx; nitksaa (secondary) src/components/public/contact.ts; getfit (reference) src/ui/Field.tsx
- Why: evntx has the broadest set wired to the same Field contract; picasso's FileDrop is the only one that offers a keyboard path; cohost's password pattern is the only one with a strength meter; nitksaa's parser is a pure, testable function. getfit's MoneyInput proves the need but hard-codes rupees.
- Absorbs: evntx/specialised-inputs, cohost/password-field-patterns, picasso/file-drop, nitksaa/smart-contact-input-parser
- Interface: <MoneyInput currency minorUnits value onChange/> (value is an integer of minor units); <OtpInput length onComplete/>; <PasswordField strength showToggle/>; <FileDrop accept maxBytes onFiles onReject/>; parseContact(s) => {kind:'email'|'phone'|'unknown', value}.
- Generalisation: (1) MoneyInput stores integer minor units and formats with the ui-money-display formatters; currency and grouping come from props, not rupee constants. (2) Strength meter is advisory (never blocks), announced politely, with text not just colour. (3) OTP uses autocomplete='one-time-code' and handles paste of the full code. (4) FileDrop validates on the client for UX only; the server remains the authority (document it).
- Depends on: ui-form-field, ui-money-display
- Verification: (1) vitest: MoneyInput round-trips 12345.67 to 1234567 minor units with Indian and western grouping (2) vitest: OTP paste distributes digits (3) vitest: FileDrop keyboard activation opens the picker and rejects oversize files with a message (4) parseContact table test (emails, +91 numbers, garbage) (5) axe on each input
- External: input-otp, zod (optional)
- Lessons: (1) Client-side file validation is not security; always repeat on the server.

### `ui-date-time-pickers` (P1, M, ts-next)

Accessible date picking: a single-date and range picker on react-day-picker v9 with keyboard support and a host accent, plus a time-slot picker bucketed into Morning/Afternoon/Evening.

- Sources: cohost (primary) components/booking/DateRangePicker.tsx; evntx (secondary) packages/ui/src/components/calendar.tsx, packages/ui/src/components/date-picker.tsx; clinicos (secondary) frontend/src/pages/patient/DoctorDirectory.jsx
- Why: cohost's range picker is the only maturity-4 range implementation in the portfolio; evntx's calendar shows the v9 integration; clinicos supplies slot bucketing. Source files were not re-read in code for this synthesis (survey evidence only), so the first build task is a read-through.
- Absorbs: cohost/date-range-picker, clinicos/time-slot-picker
- Interface: <DatePicker value onChange min max/>; <DateRangePicker value onChange presets/>; <TimeSlotPicker slots value onChange buckets/>; ISO date strings in and out; timezone passed explicitly.
- Generalisation: (1) Strip the host accent to a token; accept a locale and week start. (2) Timezone-explicit API: values are plain dates or ISO strings with an IANA zone, never implicit local time. (3) Presets (today, last 7 days, this month) are data, not code.
- Depends on: ui-form-field, ui-overlays, ui-money-display
- Verification: (1) vitest: keyboard navigation (arrows, PageUp/Down, Home/End) and range selection (2) vitest: min/max disables days and announces why (3) axe on open popover (4) timezone test across IST and UTC
- External: react-day-picker, date-fns
- Lessons: (1) Date pickers are the usual accessibility failure; budget time to test with a screen reader.

### `ui-form-wizard` (P1, M, ts-next)

A step-by-step form shell: step state, per-step validation, a stepper with progress, local-storage draft autosave with restore, an onboarding checklist and a completeness meter.

- Sources: content-machine (primary) dashboard/src/pages/brands/NewBrandWizard.jsx, dashboard/src/pages/posts/useDraftSaver.js; getfit (secondary) src/components/members/EnrolmentWizard.tsx; cc (reference) agencyos/src/app/(dashboard)/clients/new/page.tsx; mrko (reference) agency-os/src/app/(public)/join/page.tsx; web-design (reference) websites/mysore-yoga/shala-matchmaker.html; planet-group (reference) apps/site/src/styles/brisk.css
- Why: Six repos hand-roll a wizard; only content-machine pairs the wizard with draft autosave and a completeness meter at maturity 4, so it is the base. Sources were taken from survey records and not re-read in code.
- Absorbs: cc/multi-step-wizard-form, getfit/stepper-wizard, content-machine/cm-wizard-and-checklist, content-machine/cm-draft-autosave, mrko/public-wizard-forms, web-design/multi-step-quiz-matchmaker, planet-group/interactive-checklist-progress
- Interface: <Wizard steps onFinish><WizardStep id validate/></Wizard>; useWizard() => {index, next, back, goTo, progress}; useDraftSaver(key, value, {debounceMs}) => {restoreAvailable, restore, discard}; <Checklist items/>; <CompletenessMeter value/>.
- Generalisation: (1) Steps are data with a zod schema each; navigation is blocked only by that step's validation. (2) Autosave never stores secrets or file contents; keys are namespaced per user and expire. (3) Stepper is an ordered list with aria-current='step' and text state, not colour only.
- Depends on: ui-form-field, ui-form-rhf-zod, ui-navigation-tabs
- Verification: (1) vitest: cannot advance with an invalid step; back preserves values (2) vitest: draft is restored after remount and discarded on finish (3) axe on the stepper (4) keyboard-only walkthrough test
- External: zod
- Lessons: (1) Drafts in localStorage are readable by anything on the origin; keep them non-sensitive.

### `ui-form-composition-patterns` (P2, M, ts-next)

Higher-level patterns built from the field kit: a line-item builder, click-to-edit cells, list fields with section rail and list diff, keyboard-first rapid entry with live duplicate lookup, and settings tab forms.

- Sources: picasso (primary) src/components/dna/editor-controls.tsx; nitksaa (secondary) src/components/batches/capture-form.tsx; mrko (secondary) agency-os/src/app/(dashboard)/dashboard/proposals/page.tsx; clinicos (reference) frontend/src/pages/NewPatient.jsx; cc (reference) agencyos/src/app/(dashboard)/calendar/page.tsx; cohost (reference) components/settings/SettingsTabs.tsx; planet-group (reference) apps/dashboard/src/components/cms/ItemModal.tsx
- Why: No single repo has more than maturity 3 here, so this is a synthesis candidate: picasso supplies the cleanest pattern set, nitksaa the keyboard-first behaviour, mrko the most-reused line-item shape. These patterns are P2 because the base kit must land first.
- Absorbs: picasso/editor-form-patterns, nitksaa/batch-capture-keyboard-first-form, mrko/line-item-builder, clinicos/rapid-entry-form-pattern, cc/inline-editable-cell, cohost/settings-tabs-forms, planet-group/content-editor-modal
- Interface: <LineItemBuilder columns rows onChange totals/>; <InlineEdit value onCommit validate/>; <ListField items render onAdd onRemove/>; useRapidEntry({onSubmit, lookup}); <SettingsForm sections/>.
- Generalisation: (1) Totals and rounding use minor units from ui-money-display, never floats. (2) Every pattern must be operable by keyboard and announce add/remove through the live region.
- Depends on: ui-form-field, ui-form-controls, ui-form-rhf-zod, ui-money-display
- Verification: (1) vitest: add, remove and reorder rows by keyboard (2) vitest: inline edit commits on Enter and cancels on Escape (3) axe on each pattern (4) line item totals property test (no float drift)
- Lessons: (1) Inline edit that saves on blur loses data on navigation; commit explicitly or autosave with feedback.

### `server-action-result-contract` (P0, M, ts-next)

One contract for server-side mutations in Next: ActionResult ({ok:true,data} | {ok:false,error,field?}), ok()/fail(), a safe ActionError, a wrapper that turns anything thrown into a displayable result (while letting redirect/notFound escape), the production-redaction workaround so hand-written messages still reach users, a never-throwing useAction hook, and an ESLint rule that makes the wrapper mandatory.

- Sources: nitksaa (primary) src/server/actions/types.ts, src/components/queue/use-action.ts; isw (secondary) packages/ui/src/lib/errors.ts; getfit (secondary) src/server/action.ts; harness (secondary) src/lib/actions.ts
- Why: nitksaa's types.ts is the cleanest result contract and has the right control-flow escape (read in source); isw's errors.ts solves a production-only failure the others will hit (Next redacts thrown messages in production builds) and is paired with a lint rule (read in source). nitksaa has six near-identical use-action hooks, which proves the need for one shared hook. harness contributes the never-throwing guarantee and the pending toast.
- Absorbs: nitksaa/action-result-withaction, nitksaa/use-action-and-actionresult, getfit/action-result-ux-pattern, isw/user-facing-server-action-errors, isw/error-humaniser, harness/use-action-pending-toast
- Interface: ActionResult<T>; ok(data?); fail(error, field?); class ActionError(message, field?); withAction(fn, {classify?}) => (input) => Promise<ActionResult>; toActionResult(err); withUserFacingErrors(fn); describeError(err, fallback?) => string | undefined; useAction(action, {onSuccess, notify}) => {run, pending, result, fieldErrors}; eslint rule foundry/actions-wrapped.
- Generalisation: (1) Remove the AuthError import: add a pluggable classify(err) so auth, rate-limit and domain errors map to messages without this module knowing about them. (2) Duck-type ZodError and Prisma-like errors (no hard dependency on either library). (3) useAction takes an optional notify callback (apps wire it to ui-toast) instead of importing the toast, so this module has no UI dependency. (4) Ship the ESLint rule with a fixture test and a codemod note for wrapping existing actions.
- Depends on: config-env
- Verification: (1) vitest: redirect() and notFound() errors are re-thrown, not converted (2) vitest: ZodError becomes first issue with a dotted field path (3) vitest: Prisma-style multi-line message returns undefined from describeError (4) vitest: digest round-trip reproduces the hand-written message under a simulated production redaction (5) ESLint RuleTester: unwrapped exported action is flagged (6) vitest: useAction never rejects and resets pending
- External: zod (peer, optional), next (peer), eslint (dev)
- Lessons: (1) Next replaces thrown server-action messages with a generic production message; carry the safe text in error.digest (isw), or return a result object instead of throwing. (2) redirect() and notFound() throw by design; a catch-all wrapper must re-throw them. (3) zod's default messages ('Required') are not user copy; humanise or require sentence-style messages. (4) Never let a database constraint name or stack reach the browser (nitksaa, isw). (5) Six copies of useAction in one repo drifted apart; ship one.
- Risks: Digest-based passing depends on Next internals; keep the result-object path as the primary and the digest as a fallback.

### `public-form-kit` (P1, M, ts-next)

UI side of login-free public forms: large-type field set, honeypot field, idempotency key, a SubmitButton that handles pending and hydration, Sent and Offline panels, no-JS server-action posting with an echoed error state, and auth form patterns with no-JS-first error handling.

- Sources: isw (primary) apps/site/src/components/ui/form-bits.tsx; nitksaa (secondary) src/components/public/submission-form.tsx, src/components/public/field.tsx; stridez (secondary) src/components/account/auth-form.tsx; getfit (secondary) src/components/website/EnquiryForm.tsx; dd (reference) index.html:122
- Why: isw's site-form-kit is the only complete kit (honeypot, idempotency, offline and sent panels) rated 5/4 in the survey; nitksaa adds the no-JS path and stridez the auth-form variant. dd's newsletter form shows the failure mode (a success message with nothing behind it).
- Absorbs: isw/site-form-kit, nitksaa/public-form-no-js-server-action, nitksaa/public-field-set-large-type, stridez/auth-form-ui, getfit/enquiry-form-honeypot, dd/newsletter-signup-form
- Interface: <PublicForm action fields requireHydration?/>; <Honeypot name/>; useIdempotencyKey(); <SubmitButton pendingLabel/>; <SentPanel/>, <OfflinePanel/>; field set uses ui-form-field with the large-type size.
- Generalisation: (1) Default to progressive enhancement: the action posts without JS and re-renders with the error echoed; requireHydration disables submit until hydrated for forms that truly need JS. (2) Honeypot field names are configurable and hidden from assistive tech (aria-hidden, tabindex -1) and from autofill. (3) Idempotency key is generated once per form instance and sent as a hidden field.
- Depends on: ui-form-field, server-action-result-contract, ui-button
- Verification: (1) vitest: filled honeypot is rejected by the paired intake handler fixture (2) vitest: double submit sends the same idempotency key (3) Playwright smoke with JavaScript disabled posts and shows the echoed error (4) axe on form, sent and offline states
- Lessons: (1) Disabling submit until hydration breaks no-JS users; make it opt-in per form. (2) A honeypot visible to screen readers produces false positives; hide it properly.

### `public-intake-endpoint` (P1, M, ts-next)

The server half of public forms: a handler factory that validates with zod, drops honeypot hits quietly, rate-limits, enforces origin rules for cross-origin forms, dedupes by idempotency key, stores a lead or subscriber, optionally mirrors to a webhook, and supports intake pause and outage copy.

- Sources: getfit (primary) src/app/actions/website-enquiry.ts; nitksaa (secondary) src/server/actions/public.ts; planet-group (secondary) apps/dashboard/src/app/api/public/leads/route.ts; mrko (reference) agency-os/src/app/api/public/careers/route.ts
- Why: Four repos accept anonymous submissions and each guards a different subset; getfit's guard and nitksaa's resilience rules are the most complete, planet-group adds cross-origin handling and webhook mirroring. Sources are survey-derived and need a read-through at build time.
- Absorbs: getfit/public-enquiry-form-guard, nitksaa/public-form-resilience, planet-group/public-lead-capture-endpoint, mrko/public-intake-forms
- Interface: createIntakeHandler({ schema, honeypotField, rateLimit, idempotencyStore, allowedOrigins, onAccept(lead), mirrorWebhook?, paused?() }) => (Request) => Response; pauseIntake flag; standard outage copy strings.
- Generalisation: (1) Storage and rate-limit stores are injected interfaces (memory, Prisma, KV), not hard-coded. (2) Webhook mirroring is fire-and-forget with a bounded timeout and never blocks the user response. (3) Env var names are read through config-env, never from process.env directly.
- Depends on: request-input-guards, config-env
- Verification: (1) vitest: honeypot hit returns success shape without storing (2) vitest: same idempotency key stores once (3) vitest: disallowed origin gets 403 with no CORS headers (4) vitest: paused intake returns outage copy with 503 (5) load smoke: rate limit trips at the configured threshold
- Lessons: (1) Returning an error to honeypot hits teaches bots; return the success shape.

### `request-input-guards` (P1, S, ts-next)

Small dependency-free helpers that make route handlers safe by default: a size-capped never-throwing body reader, zod-based body and query parsing with a JSON error envelope, same-origin and client-IP helpers, text and URL clamps, output escaping, per-tenant creation caps and phone normalisation.

- Sources: tcktng (primary) src/lib/request-body.ts; stridez (secondary) src/lib/accounts/http.ts; cohost (secondary) lib/host-input/records.ts; clinicos (reference) backend/src/services/patients.js
- Why: tcktng's body reader is the most careful (read in source: size cap by declared and actual bytes, stream cancel, never throws); stridez adds the typed zod parsing and same-origin check (read in source). cohost contributes tenancy caps, clinicos phone normalisation.
- Absorbs: tcktng/request-input-hardening, stridez/api-http-helpers, cohost/host-input-validation-and-caps, clinicos/phone-normalization-validators
- Interface: readJsonObject(req, maxBytes?); readBodyCapped(req, limit); parseBody(req, zodSchema); parseQuery(req, zodSchema); jsonOk(data, init); jsonError(err); assertSameOrigin(req); clientIp(req); clampText(s, max); safeUrl(s, {schemes}); escapeOutput(s); capPerTenant(count, limit); normalizePhone(raw, defaultCountry).
- Generalisation: (1) Remove tcktng's IST date import; keep pure helpers only. (2) Make the JSON error envelope shape match server-action-result-contract (error, field) so clients handle both the same way. (3) clientIp reads a configurable trusted-proxy header list rather than trusting x-forwarded-for blindly.
- Depends on: config-env
- Verification: (1) vitest: empty body, malformed JSON, array body and 300 KB body all give null/413 without throwing (2) vitest: chunked body with no Content-Length stops at the cap (3) vitest: assertSameOrigin rejects mismatched Origin (4) table tests for normalizePhone (5) fuzz test for clampText and safeUrl (javascript: rejected)
- External: zod
- Lessons: (1) req.json() on untrusted input throws on empty bodies and is a 500 waiting to happen. (2) Request size limits must apply to chunked bodies, not only declared Content-Length.
- Risks: Overlaps ops-security-quality input-guards (cohost bounded readers); merge or make one depend on the other.

### `schema-validation-kit` (P1, M, ts-next)

Three small tools that keep client, server and database in agreement: a typed route table shared by server and client with zod validation at both ends, hand-written strict parsers for third-party payloads that fail loudly on drift, and zod enums mirrored as Postgres enums from one definition.

- Sources: harness (primary) shared/api.ts; gmblr (secondary) src/research.ts; picasso (secondary) src/lib/domain/enums.ts
- Why: harness's route table is the only end-to-end typed contract at maturity 5; gmblr's parsers are the right model for third-party data where zod schemas would hide drift; picasso's enum mirroring removes a whole class of mismatch bugs. Survey-derived; verify at build time.
- Absorbs: harness/typed-api-contract-and-client, gmblr/strict-response-parsers, picasso/enums-single-source-of-truth
- Interface: defineRoutes({ 'GET /x': {query, response}, 'POST /y': {body, response} }); createClient(routes, fetch); parseStrict(shape)(unknown) throwing DriftError with a path; defineEnum(name, values) => {zod, pgEnum, values}.
- Generalisation: (1) Route table independent of HTTP framework (adapters for Next route handlers and fetch). (2) DriftError carries the path and the offending value type, never the value, to avoid logging personal data.
- Depends on: config-env
- Verification: (1) tsc: calling a route with wrong body fails to compile (2) vitest: server rejects invalid body and client rejects a drifted response (3) vitest: parseStrict reports the path of the first bad field (4) drizzle migration test: pgEnum and zod enum list match
- External: zod, drizzle-orm (optional)
- Lessons: (1) May overlap an API or data cluster; keep the interface minimal and confirm ownership when clusters are merged.

### `python-strict-input-models` (P1, S, python)

A Pydantic base model for API inputs that forbids extra fields, normalises timestamps to UTC, and returns machine-readable reason codes with human messages; the Python counterpart to the TypeScript contract tools.

- Sources: gmblr (primary) api/app.py
- Why: Only gmblr implements strict input models in Python; no competing variant exists. Survey-derived.
- Absorbs: gmblr/strict-input-models-and-reason-codes
- Interface: class StrictInput(BaseModel) with extra='forbid'; utc(dt) validator; ReasonCode enum; error response {code, message, field?}; FastAPI exception handler.
- Generalisation: (1) Reason codes are an enum owned by the app; the base ships only generic ones (invalid, missing, too_long, out_of_range). (2) Handler maps pydantic ValidationError to the same {error, field} envelope as the TypeScript side.
- Depends on: none
- Verification: (1) pytest: extra field rejected (2) pytest: naive datetime rejected or assumed UTC per config (3) pytest: error body shape matches the envelope (4) mypy strict
- External: pydantic, fastapi (optional)
- Lessons: (1) Python-side equivalents of the rest of the request guards are a gap.

### `csv-import-export` (P1, M, ts-next)

RFC 4180 CSV parsing and writing with spreadsheet formula-injection escaping, a declarative import pipeline (template, validate, report, apply) and the four-step import wizard UI (upload, map columns, validate, summary).

- Sources: evntx (primary) apps/web/src/lib/csv.ts, packages/ui/test/csv.test.ts, packages/core/src/imports/csv.ts; clinicos (secondary) frontend/src/components/CSVImportWizard.jsx; tcktng (reference) src/lib/csv.ts
- Why: evntx has the only tested formula-injection escape and a full pipeline (read csv.ts and csv.test.ts in source); clinicos supplies the wizard UI. Two CSV helpers coexist in evntx and a third in tcktng: consolidate.
- Absorbs: evntx/csv-import-validation-pipeline, clinicos/csv-import-wizard
- Interface: parseCsv(text, {delimiter?}); csvToObjects(rows); toCsv(rows, columns); csvCell(value); defineImport({columns, validateRow, apply}) => {validate(rows) => Report, apply(report)}; <CsvImportWizard definition onDone/>.
- Generalisation: (1) Strip evntx domain templates; the pipeline takes a column definition and validators. (2) Handle UTF-8 BOM, CRLF, quoted newlines, and Excel-style semicolon delimiters. (3) Wizard lives in the ui layer on top of the pure pipeline so the pipeline is testable alone.
- Depends on: ui-form-field, ui-feedback-states
- Verification: (1) vitest: RFC4180 edge cases (quotes, embedded newlines, empty fields) (2) vitest: formula-injection table including tab and CR prefixes and negative numbers (3) vitest: import report counts valid, invalid and duplicate rows (4) wizard smoke test with a fixture file
- Lessons: (1) CSV export of user text without escaping is a formula-injection vector in Excel and Sheets. (2) Two helpers in one repo drifted; one module only.
- Risks: Overlaps sibling csv-safe, csv-export, csv-import-engine and csv-import-wizard-ui; keep one CSV core and one wizard.

### `ui-overlays` (P0, M, ts-next)

The overlay set built on Radix with Foundry tokens: Dialog (title required), AlertDialog with tone and confirming state, Sheet with four sides and a scrolling body, vaul drawer for mobile, Popover, HoverCard, Tooltip and DropdownMenu, with a focus-return fix for controlled dialogs and a restore-focus fallback list.

- Sources: evntx (primary) packages/ui/src/components/dialog.tsx, packages/ui/src/components/sheet.tsx; picasso (secondary) src/components/ui/dialog.tsx; isw (secondary) packages/ui/src/lib/use-return-focus.ts, packages/ui/src/components/dialog.tsx; content-machine (secondary) dashboard/src/ui/overlays.jsx; nitksaa (reference) src/components/ui/dialog.tsx, src/components/ui/dropdown-menu.tsx; vep (reference) apps/web/src/components/student-record.tsx
- Why: Radix gives focus trap, scroll lock, aria wiring and escape handling that hand-rolled overlays keep getting wrong (clinicos has 64 hand-rolled overlays with zero role='dialog'). evntx has the broadest, cleanest set (read in source); picasso's type-level title requirement and isw's/content-machine's focus-return fixes close the two known Radix gaps. Hand-rolled variants are covered in ui-overlays-headless for apps that avoid Radix.
- Absorbs: evntx/ui-overlays, picasso/overlay-kit, isw/ui-overlay-primitives, content-machine/cm-ui-overlays, nitksaa/ui-dialog-family, nitksaa/ui-dropdown-menu, vep/detail-sheet-slide-over
- Interface: <Dialog><DialogContent title description size='sm|md|lg'/></Dialog>; <AlertDialog tone confirming/>; <Sheet side/>; <Drawer/>; <Popover/>; <HoverCard/>; <Tooltip/>; <DropdownMenu/>; useReturnFocus(open, fallbacks?); title is required by type, use VisuallyHidden when the visual design hides it.
- Generalisation: (1) Merge isw's useReturnFocus and content-machine's restore (fallback list plus MutationObserver) into one hook living in ui-a11y-kit. (2) z-index comes from a token scale: toast > dialog > popover > sticky nav. (3) Sheet and Drawer share the Dialog content contract so there is one title/description rule. (4) Honour prefers-reduced-motion in all enter and exit animations.
- Depends on: ui-package-scaffold, ui-a11y-kit, ui-button, tokens-core
- Verification: (1) vitest + testing-library: Escape closes, focus is trapped, focus returns to the trigger and, for controlled dialogs without a trigger, to the fallback target (2) type test: DialogContent without title fails to compile (3) axe in open state for every overlay (4) reduced-motion test: no transition classes applied (5) Playwright smoke: open a sheet from a menu item and verify focus return
- External: radix-ui (or @radix-ui/react-*), vaul
- Lessons: (1) Radix Dialog does not return focus when the dialog is controlled and has no Trigger (isw useReturnFocus, content-machine). (2) A dialog without a title is an accessibility failure; require it in the type. (3) Getfit's Overlay documents `inert` for the background but never applies it; test the behaviour, not the comment. (4) Nested overlays: body scroll lock must be reference counted (stridez found overflow lock clobbering on nesting).

### `ui-overlays-headless` (P1, M, ts-next)

For apps that avoid Radix: a tested modal-layer hook (focus trap, Escape, focus restore, reference-counted scroll lock), a layer-transition hook that keeps state honest under reduced motion, anchored popovers that flip and clamp, a menu hook, a native <dialog> variant, and the simple useDialog fallback.

- Sources: stridez (primary) src/components/ui/dialog.tsx; harness (secondary) src/components/ui/Overlay.tsx; getfit (secondary) src/ui/Overlay.tsx, src/ui/Menu.tsx; gmblr (secondary) src/App.tsx:229-235; cohost (reference) lib/hooks/useDialog.ts; tcktng (reference) src/app/events/EventFilterSheet.tsx, src/components/ThemeSwitcher.tsx, src/components/NotificationBell.tsx; clinicos (reference) frontend/src/components/CSVImportWizard.jsx; cc (reference) agencyos/src/components/ui/modal.tsx; mrko (reference) agency-os/src/components/ui/Modal.tsx
- Why: stridez has the only overlay set with tests for sheet behaviour and a transition hook that is correct under reduced motion (read use-modal-layer.ts, use-layer-transition.ts and dialog.tsx in source). harness adds the topmost-only Escape and anchored popover geometry; gmblr proves the native <dialog> route; cohost, cc, mrko and clinicos are inferior copies and are folded in as the simple fallback.
- Absorbs: stridez/ui-overlay-system, harness/ui-overlay-system, getfit/overlay-drawer-dialog, getfit/menu-system, gmblr/native-dialog-preferences-panel, cohost/use-dialog-hook, tcktng/dialog-sheet-pattern, tcktng/menu-popover-dropdown, tcktng/notification-bell-dropdown, clinicos/modal-drawer-bottom-sheet, cc/modal-dialog-primitive, mrko/modal-dialog
- Interface: useModalLayer({open, onClose, initialFocus, restoreFocus}); useLayerTransition(open) => {mounted, state}; <Dialog/>, <Sheet side/>, <Popover anchor placement/>, <Menu/>, <NativeDialog/>; layer stack registry (topmost-only Escape).
- Generalisation: (1) Single layer stack shared by dialogs, sheets and popovers so only the topmost reacts to Escape. (2) Scroll lock is reference counted so closing an inner overlay does not unlock the page under an outer one. (3) Apply inert to the background (getfit documents it but does not). (4) Document when to choose this over ui-overlays: no Radix dependency, small bundle.
- Depends on: ui-package-scaffold, ui-a11y-kit
- Verification: (1) vitest: focus trap cycles Tab and Shift+Tab, Escape closes only the topmost layer (2) vitest: nested open/close keeps body scroll locked until the last layer closes (3) vitest: reduced-motion path leaves no closing state (4) vitest: popover flips near the viewport edge (5) axe in open state
- Lessons: (1) useModalLayer's body overflow lock clobbers the previous value when overlays nest (stridez); store and restore the previous value per layer. (2) A transition hook that waits for animationend never resolves under reduced motion; use timers plus a reduced-motion short-circuit.
- Risks: Large surface for one day; build the layer hooks and Dialog first, then Sheet/Popover/Menu.

### `ui-confirm-consequence-dialogs` (P1, M, ts-next)

Dialogs for actions that matter: a consequence list (what will happen), typed-count confirmation for bulk sends, reason-code approve/reject dialogs, a step-up confirm for destructive actions, and the export-with-consent dialog.

- Sources: evntx (primary) packages/ui/src/components/consequence.tsx; picasso (secondary) src/components/ui/alert-dialog.tsx, src/components/review/reject-dialog.tsx; nitksaa (secondary) src/components/campaigns/send-controls.tsx, src/components/queue/action-bar.tsx, src/components/roster/export-menu.tsx; mrko (reference) agency-os/src/app/(dashboard)/dashboard/activity/page.tsx; web-dashboard (reference) dashboard/app.js
- Why: evntx makes consequences explicit before the click; picasso makes reason codes structured; nitksaa's typed-count confirmation is the right friction for irreversible bulk actions. mrko's ad hoc patterns (and the 146 native alert/confirm calls in clinicos) are what this replaces.
- Absorbs: evntx/consequence-approval-dialogs, picasso/destructive-and-step-up-patterns, picasso/reason-code-decision-dialogs, nitksaa/typed-count-confirmation-and-recost, nitksaa/review-action-bar-and-decision-dialogs, nitksaa/export-menu-with-consent-dialog, mrko/destructive-confirm-patterns
- Interface: <ConfirmDialog tone consequences confirmLabel typedConfirm?/>; useConfirm() => (options) => Promise<boolean>; <ReasonDialog reasons required onSubmit/>; <TypedCountConfirm expected/>; <ConsentExportDialog/>.
- Generalisation: (1) Replace native alert/confirm with useConfirm via a codemod note. (2) Destructive tone uses status tokens and a text verb, not a red-only button. (3) Default focus lands on the safe action (Cancel), never on Delete.
- Depends on: ui-overlays, ui-button, ui-form-field
- Verification: (1) vitest: default focus on Cancel; Enter on destructive requires typed confirmation when configured (2) vitest: reason is required before submit (3) axe in open state (4) useConfirm resolves false on Escape and outside click
- Lessons: (1) 146 native alert/confirm calls (clinicos) are inaccessible and unstylable; replace, do not wrap.

### `ui-toast` (P0, M, ts-next)

A toast system that is callable from anywhere (toast.success/error/warning/info), coalesces duplicates, caps the stack, pauses on hover and focus, supports an action (undo) and persistent risk toasts, and announces through two always-mounted live regions; with an optional sonner skin for apps that prefer it.

- Sources: harness (primary) src/lib/toast.ts, src/components/ui/Toast.tsx, src/components/ui/announce.ts; getfit (secondary) src/ui/Feedback.tsx; web-dashboard (secondary) dashboard/app.js; evntx (secondary) packages/ui/src/components/sonner.tsx; isw (reference) packages/ui/src/components/toast.tsx; stridez (reference) src/components/ui/toast.tsx; mrko (reference) agency-os/src/components/ui/Toaster.tsx, agency-os/src/lib/toast-store.ts; clinicos (reference) frontend/src/pages/InvoiceDetail.jsx
- Why: harness's store has every behaviour the others lack (coalescing, cap, severity durations, pause on hover and focus; read toast.ts and Toast.tsx in source), getfit's two always-mounted live regions are the correct announcement strategy (read Feedback.tsx), and web-dashboard supplies undo. Sonner is not the base because its accessibility defaults and API cannot enforce the never-auto-dismiss-risk rule, but it is kept as an adapter because four repos use it. mrko, expenseflow and clinicos toasts are inferior.
- Absorbs: harness/toast-notice-system, getfit/toast-note-meter, evntx/toast-feedback, isw/ui-toast-sonner, stridez/ui-toast-system, mrko/toast-system, mrko/toast-notification-store, clinicos/toast-and-confirm-feedback
- Interface: toast.success|error|warning|info(message, {id, action:{label,onClick}, durationMs, persistent}); toast.dismiss(id); toast.clear(); <Toaster position/>; announce(message, 'polite'|'assertive'); useToasts(); optional sonnerAdapter exposing the same toast API.
- Generalisation: (1) Merge harness's store with getfit's two live regions: one status (polite) region, one alert (assertive) region, both mounted from first render. (2) Severity decides duration and persistence: errors and risk toasts persist until dismissed or acted on. (3) Toasts only for transient confirmations; anything the user must act on becomes an inline alert (picasso's rule). (4) Glyph per severity so colour is never the only signal; tokens from tokens-core.
- Depends on: ui-package-scaffold, ui-a11y-kit, ui-status-tones
- Verification: (1) vitest: duplicate toast coalesces to xN; the sixth toast evicts the oldest (2) vitest: hover and focus pause the timer, leave resumes it (3) vitest: error uses the alert region, success the status region (4) vitest: undo action fires once and dismisses (5) vitest: timers are cleared on unmount (6) axe with three stacked toasts
- External: sonner (optional adapter)
- Lessons: (1) Live regions must exist before the first message or screen readers miss it. (2) Auto-dismissing a risk or error toast hides the thing the user needed; keep it until acknowledged. (3) Toast timers that outlive the component leak and fire setState on unmounted trees. (4) Contrast on toast surfaces failed in mrko and expenseflow; test the pairs.

### `ui-feedback-states` (P0, M, ts-next)

The honest-state family: EmptyState that always offers a next action, ErrorState with a code and last-good timestamp, an UnavailableState, Callout/Alert/Note with correct roles, sticky and dismissible banners (including demo-mode labelling), Skeleton with reserved space, and a Spinner that respects reduced motion.

- Sources: picasso (primary) src/components/ui/empty-state.tsx; evntx (secondary) packages/ui/src/components/empty-state.tsx; stridez (secondary) src/components/ui/banner.tsx; getfit (secondary) src/ui/EmptyState.tsx; nitksaa (secondary) src/components/ui/feedback.tsx; gmblr (secondary) src/styles.css:1414-1459, src/styles.css:328-387, src/App.tsx:486-516; cohost (reference) components/layout/TrialBanner.tsx, components/ui/Skeleton.tsx; vep (reference) apps/web/src/components/art.tsx; mrko (reference) agency-os/src/components/ui/EmptyState.tsx, agency-os/src/components/ui/Skeleton.tsx; tcktng (reference) src/app/organizer/Skeleton.tsx; edubuddy (reference) src/components/ui/index.tsx
- Why: Eleven repos have an empty state and most omit the action. picasso makes the headline required and splits error from unavailable (read in source), evntx's columns skeleton teaches users what the table will show, stridez's ErrorState shows data age and a code. getfit's server-component version avoids needless client JS. mrko's EmptyState and Skeleton have zero importers, which is what an ungated kit becomes.
- Absorbs: evntx/empty-error-loading-states, picasso/feedback-states, nitksaa/ui-feedback-alert-empty-skeleton, getfit/empty-skeleton-states, stridez/ui-feedback-states, edubuddy/ui-empty-state, edubuddy/ui-note-hint-divider, mrko/empty-state-block, mrko/skeleton-loaders, cohost/skeleton-set, cohost/status-banners, gmblr/empty-state-and-loading-placeholder, gmblr/status-banner-notice-family, gmblr/demo-mode-labelling-system, vep/empty-state-kit-art, tcktng/skeleton-loading-patterns
- Interface: <EmptyState headline description action icon variant='table|page|inline' columns?/>; <ErrorState code message lastGoodAt onRetry/>; <UnavailableState reason/>; <Callout tone title>; <Banner tone sticky dismissible/>; <Skeleton variant height/>; <Spinner label/>. Server-component safe except dismissible Banner and Spinner.
- Generalisation: (1) Require a headline and (for page-level empties) an action by type; allow action={null} only with an explicit reason prop. (2) Alert role by tone: error/risk role='alert', info/success role='status'; sr-only tone word on banners. (3) Skeleton reserves final height to avoid layout shift; shimmer is disabled under reduced motion. (4) Move app-specific art out; accept an illustration slot.
- Depends on: ui-package-scaffold, ui-status-tones, ui-button, ui-a11y-kit
- Verification: (1) vitest: EmptyState without headline fails to compile; renders action (2) vitest: ErrorState shows code and last-good timestamp and retry fires (3) vitest: Callout role by tone (4) layout-shift test: Skeleton height equals the loaded height in the gallery (5) axe on every state
- Lessons: (1) An empty state with no action is a dead end; make the action part of the contract. (2) Honest data state: say when data is stale, partial or demo (gmblr, stridez) instead of showing it as live. (3) Components with no importers rot (mrko); wire the gallery to import every export.

### `ui-query-state-freshness` (P1, S, ts-next)

A single QueryState wrapper mapping loading, empty, error and stale to the feedback components; a root error boundary with chunk-load recovery; a connection and freshness bar that mirrors state into the document title; and honest-status helpers for live and estimated values.

- Sources: content-machine (primary) dashboard/src/ui/query.jsx; gmblr (secondary) src/ResearchView.tsx:89; mrko (secondary) agency-os/src/components/ui/ErrorBoundary.tsx; picasso (secondary) src/components/job/live-cost.tsx
- Why: content-machine is the only repo with a single contract mapping query status to UI (survey maturity 4, reuse 5); gmblr's freshness bar is the best answer to 'is this data current'. Survey-derived; verify at build time.
- Absorbs: content-machine/cm-query-state-and-errors, gmblr/connection-state-bar-and-tab-title, mrko/error-boundary-and-pages, picasso/honest-status-patterns
- Interface: <QueryState query empty loading error>{data}</QueryState>; <ErrorBoundary fallback onReset/>; isChunkLoadError(err); <FreshnessBar status lastUpdated/>; useDocumentTitleStatus().
- Generalisation: (1) Adapter-based: works with TanStack Query and plain promises. (2) Chunk-load error offers a reload, never a blank screen.
- Depends on: ui-feedback-states, ui-toast
- Verification: (1) vitest: each query status renders the right state (2) vitest: chunk-load error shows reload (3) vitest: freshness bar flips to stale after the threshold and updates document.title (4) axe
- External: @tanstack/react-query (optional)
- Lessons: (1) Stale data shown without a label is a trust bug.

### `ui-table-primitives` (P1, M, ts-next)

Semantic table building blocks (caption required, sticky header, 48px row pitch, scroll region with edge fade, sortable header with aria-sort) and a SimpleDataTable on pure, tested sort helpers (tri-state sort, stable, nullish last, numeric collator).

- Sources: picasso (primary) src/components/ui/data-table.tsx, src/components/ui/data-table-sort.ts, tests/unit/ui/data-table-sort.test.ts; getfit (secondary) src/ui/Table.tsx, src/ui/ScrollRegion.tsx; stridez (secondary) src/components/ui/table.tsx; nitksaa (reference) src/components/ui/table.tsx; vep (reference) apps/web/src/components/erp-kit.tsx; edubuddy (reference) src/components/ui/index.tsx
- Why: picasso's table is the only one with the sort logic extracted, tested and with required caption and empty (read data-table.tsx and data-table-sort.ts in source); getfit's primitives bring the scroll-region and row-pitch rules; stridez and nitksaa add required caption and server-driven sorting. It has no virtualisation and no mobile fallback, which ui-data-table covers.
- Absorbs: picasso/data-table, getfit/data-table-kit, stridez/ui-table-primitive, vep/data-table-kit, edubuddy/ui-table-primitives, nitksaa/ui-table-primitives
- Interface: <Table caption/>, <THead/>, <Th sort onSort/>, <Row selected/>, <Cell numeric align/>, <ScrollRegion label/>; <SimpleDataTable columns data caption empty sort onSortChange rowKey onRowSelect loading/>; sortRows, nextSortState, compareValues, ariaSort.
- Generalisation: (1) Both controlled (server-driven sort via links) and uncontrolled sorting are supported. (2) ScrollRegion is keyboard focusable with an accessible name and edge fade tokens. (3) Numeric columns right-aligned with tabular numerals.
- Depends on: ui-package-scaffold, ui-a11y-kit, ui-feedback-states, ui-status-tones
- Verification: (1) vitest: port picasso's 13 sort tests and add tri-state cycle and stable-order cases (2) vitest: aria-sort on the active header only (3) vitest: caption is required by type (4) axe on table with sticky header and scroll region (5) visual smoke at 320px width
- Lessons: (1) A table without a caption has no accessible name; require it. (2) Row click handlers must not steal activation from inner buttons (isw lesson: activate only when e.target is the row).

### `ui-data-table` (P1, M, ts-next)

The feature-rich table for admin screens: TanStack-based columns with typed ColumnMeta, sorting, faceted filters, density modes, bulk action bar, CSV export with formula-injection escaping, progressive column disclosure, and mobile card layout with labelled cards.

- Sources: evntx (primary) packages/ui/src/components/data-table.tsx; isw (secondary) packages/ui/src/components/data-table.tsx; picasso (secondary) src/components/ui/data-table-sort.ts; web-dashboard (reference) dashboard/styles.css
- Why: evntx's wrapper has the most complete feature set at maturity 5 (read data-table.tsx and csv.ts in source); isw adds progressive disclosure and the best mobile card accessibility; picasso contributes the table contract (caption, empty). web-dashboard shows the sticky-column bug to avoid.
- Absorbs: evntx/data-table, isw/ui-data-table
- Interface: <DataTable columns data caption empty facets bulkActions getRowHref csvFilename density mobileLayout defaultVisibleCount onRowActivate/>; ColumnMeta { label, numeric, align, csv, search, priority }.
- Generalisation: (1) Strip Datum tokens; reuse ui-table-primitives for markup and csv-import-export for csvCell. (2) Make caption and empty required; add aria-sort via ui-table-primitives helpers. (3) Declare @tanstack/react-table as a peer dependency (isw omitted it). (4) Add optional row virtualisation hook for large lists (gap in every repo).
- Depends on: ui-table-primitives, csv-import-export, ui-form-controls, ui-overlays
- Verification: (1) vitest: sorting, filtering and bulk selection (2) vitest: CSV export escapes =, +, -, @ prefixes but leaves negative numbers (3) vitest: mobile cards expose name via aria-labelledby (4) Playwright: keyboard activation and bulk bar at 390px and 1440px (5) axe in both layouts
- External: @tanstack/react-table
- Lessons: (1) Sticky pinned columns clip content at wide viewports (web-dashboard defect); include a 1440px test. (2) Row onClick plus inner buttons double-fires unless guarded by e.target === e.currentTarget (isw).

### `ui-status-tones` (P0, M, ts-next)

One vocabulary for status: a tone registry (neutral, accent, ok, warn, fail, info) with solid, wash, line and dot class maps, a glyph per state so colour is never alone, Badge/Pill/StateCell components, lifecycle-to-tone maps, and the invariant that the label stays ink.

- Sources: picasso (primary) src/components/ui/tones.ts, src/components/ui/badge.tsx; evntx (secondary) packages/ui/src/components/glyph.tsx, packages/ui/test/status-trace.test.ts; getfit (secondary) src/ui/Badge.tsx; nitksaa (secondary) src/components/ui/badge.tsx; vep (reference) apps/web/src/components/ui.tsx; cohost (reference) lib/automations/status.ts; harness (reference) src/components/ui/Status.tsx; clinicos (reference) frontend/src/pages/Appointments.jsx; isw (reference) packages/ui/src/components/status-pill.tsx
- Why: Thirteen repos have a badge system and each has its own colour map. picasso's registry with the 'label stays ink' invariant (read tones.ts in source) is the contract that survives dark mode and contrast checks; evntx adds the glyph grammar that makes status readable without colour (read in source) and getfit adds the restraint of using a pill only for exceptions.
- Absorbs: evntx/status-glyph-grammar, getfit/badge-state-cell, nitksaa/ui-badge-and-status-tone-registries, picasso/status-and-display-atoms, isw/ui-status-pill, edubuddy/ui-badge-status-pill, clinicos/status-badge-system, cohost/status-tone-badges, mrko/badge-pill, vep/badge-pill-status-chip, harness/status-vocabulary, tcktng/accent-badge-dot, gmblr/chip-badge-and-pill-set
- Interface: TONES[tone] => {solid, wash, line, accent, dot}; <Badge tone variant='wash|line|solid' glyph/>; <StateCell state/>; defineStatusMap({draft:{tone,label,glyph}, ...}); <StatusDot tone label/>; Kbd, Chip, Meter re-exported from the atoms.
- Generalisation: (1) Tone names are semantic (ok/warn/fail/info/accent/neutral); the Datum 'signal/flare/pass' names stay in picasso only. (2) Every tone maps to a token pair validated for contrast in light, dark and forced-colors. (3) Domain registries (invoice status, order status) are app code built with defineStatusMap, not part of the kit.
- Depends on: ui-package-scaffold, tokens-core
- Verification: (1) vitest: every tone's text/background pair >= 4.5:1 and its line/background pair >= 3:1 in both themes (2) vitest: a glyph or text word is always rendered, never colour alone (3) forced-colors snapshot (4) axe (5) defineStatusMap type test (exhaustive over the union)
- Lessons: (1) Status by colour alone fails WCAG 1.4.1; a glyph or word is mandatory. (2) Per-page colour maps drift (clinicos); registries must be single source. (3) Label text stays ink; coloured text on tinted wash fails contrast.
- Risks: Overlaps design-tokens tone-variants (picasso TONES); keep one tone map and have the other re-export it.

### `ui-stat-metric` (P1, S, ts-next)

Number display for dashboards: StatCard with tone and optional sparkline slot, Figure/Stat/Delta with tabular numerals and real minus signs, BucketList/BucketRow and BandBar, a MetricLabel popover that explains how a number is computed, Meter and goal progress widgets.

- Sources: getfit (primary) src/ui/StatCard.tsx, src/ui/Metric.tsx; clinicos (secondary) frontend/src/pages/Home.jsx; cohost (reference) app/(dashboard)/dashboard/page.tsx, components/dashboard/RevenueGoal.tsx; mrko (reference) agency-os/src/app/(dashboard)/dashboard/page.tsx; edubuddy (reference) src/components/ui/index.tsx
- Why: getfit's two metric modules are rated 5/5 and add the one thing the others omit: an in-place explanation of how each number is computed, plus the no-data rule for percentages. Other repos supply sparklines and tone maps.
- Absorbs: getfit/stat-card-bucket-row, getfit/figure-metric-explainer, clinicos/stat-kpi-card-and-sparkline, cohost/stat-card-grid, mrko/stat-kpi-card, edubuddy/ui-meter, cohost/goal-progress-widgets
- Interface: <StatCard label value delta tone hint sparkline/>; <Figure value format/>; <Delta value direction/>; <BucketList><BucketRow label count total/></BucketList>; <MetricLabel label explanation/>; <Meter value max severity/>; <GoalProgress/>.
- Generalisation: (1) Numbers use tabular numerals and U+2212 for minus; no-data renders an em dash, never 0%. (2) Delta direction conveyed by glyph and word, not colour alone. (3) Sparkline is a slot filled by ui-chart-kit-a11y.
- Depends on: ui-status-tones, ui-money-display, ui-overlays
- Verification: (1) vitest: Percent n/d with d=0 renders no-data (2) vitest: Delta shows glyph and screen-reader word (3) axe (4) visual smoke in gallery for 1-4 column grids
- Lessons: (1) Showing 0% when there is no data is a lie; use an explicit no-data state.
- Risks: Overlaps ai-content-analytics stat-tile (P0); merge at synthesis and keep one tile primitive.

### `ui-money-display` (P1, S, ts-next)

Money display and formatting on integer minor units: Indian digit grouping and western grouping, a true minus sign (U+2212), compact counts, Percent with no-data rule, and IST date helpers, shared with the MoneyInput.

- Sources: getfit (primary) src/ui/Money.tsx; evntx (secondary) packages/ui/src/components/money.tsx
- Why: getfit's formatters are the only bigint-safe, grouping-correct implementation; evntx adds a money strip but its tax trace is domain-specific and is deferred. Survey-derived.
- Absorbs: getfit/india-money-date-formatters, evntx/money-components
- Interface: formatMoney(minor, {currency, locale, grouping}); <Money minor currency/>; <Count value compact/>; <Percent n d/>; formatDate(date, {tz}); parseMoney(text, currency) => minor.
- Generalisation: (1) Currency and locale are parameters; INR/IST are presets. (2) No floating point in any path; bigint or integer minor units only. (3) Timezone is explicit on every date helper.
- Depends on: config-env
- Verification: (1) vitest: Indian grouping 12,34,567.89 and western 1,234,567.89 (2) vitest: negative values use U+2212 (3) vitest: bigint beyond 2^53 formats exactly (4) vitest: Percent with zero denominator is no-data
- Lessons: (1) Money as floats loses paise; always integers.

### `ui-surface-layout` (P1, M, ts-next)

The page-structure primitives: Card family, Panel with SectionLabel, PageHeader, DescriptionList/KeyValue/StatRow, Stack, Grid and SplitPane, tappable list rows, and a decorative glass card variant.

- Sources: picasso (primary) src/components/ui/panel.tsx; getfit (secondary) src/ui/Panel.tsx; nitksaa (secondary) src/components/ui/card.tsx, src/components/ui/page.tsx; isw (secondary) packages/ui/src/components/card.tsx; vep (reference) apps/web/src/components/ui.tsx; tcktng (reference) src/app/organizer/ui.tsx; harness (reference) src/components/ui/Display.tsx; stridez (reference) src/components/ui/button.tsx; gmblr (reference) src/styles.css:755-791; mrko (reference) agency-os/src/components/ui/GlassCard.tsx; edubuddy (reference) src/components/ui/index.tsx
- Why: Eleven repos implement Card and PageHeader. picasso's primitives are token-driven and composable (read layout-primitives in the survey) and getfit's DescriptionList is the most reused detail layout. Nothing here is hard, so the value is one consistent spacing and heading-order contract.
- Absorbs: getfit/panel-description-list, nitksaa/ui-card-family, nitksaa/ui-page-primitives, edubuddy/ui-card, edubuddy/ui-field-definition-list, picasso/layout-primitives, isw/ui-surface-kit, vep/surface-card-page-header-kit, tcktng/console-ui-kit, harness/display-readouts, mrko/glass-card-primitive, stridez/ui-core-primitives, gmblr/tappable-list-row-and-card-list
- Interface: <Card><CardHeader/><CardBody/><CardFooter/></Card>; <Panel title/>; <PageHeader title description actions breadcrumbs/>; <DescriptionList items/>; <Stack gap/>, <Grid cols/>, <SplitPane/>; <ListRow onClick/>.
- Generalisation: (1) Heading levels are props, not hard-coded, so pages keep a valid outline. (2) Spacing uses tokens-core scale; no magic numbers. (3) Glass/blur variant is optional and off by default.
- Depends on: ui-package-scaffold, tokens-core
- Verification: (1) vitest: PageHeader renders one h1 and passes level props down (2) axe (3) gallery visual smoke at 320, 768, 1440
- Lessons: (1) Skipped heading levels break the page outline for screen readers.

### `ui-avatar-icons-brand` (P1, S, ts-next)

Identity visuals: initials avatar with name-hashed hue and AvatarStack, an icon wrapper with a line-24 core set and size-dependent weight, social platform icons, a themeable inline-SVG logo and wordmark lockup.

- Sources: vep (primary) apps/web/src/components/avatar.tsx; getfit (secondary) src/ui/Avatar.tsx; stridez (secondary) src/components/icons/Icon.tsx; web-dashboard (reference) dashboard/app.js; tcktng (reference) src/lib/brand-logo.ts; nitksaa (reference) src/components/app-shell/wordmark.tsx; planet-group (reference) apps/site/src/styles/brisk.css; content-machine (reference) dashboard/src/ui/brand.jsx; cc (reference) agencyos/src/components/ui/social-icons.tsx; edubuddy (reference) src/components/ui/index.tsx; mrko (reference) agency-os/src/components/ui/Avatar.tsx
- Why: vep's name-hashed hue gives stable colours per person and AvatarStack is the only overlap-safe stack; stridez and getfit supply icon wrappers that handle accessible naming. Brand lockups are app-specific and exist as parameterised slots only.
- Absorbs: vep/initials-avatar-system, getfit/avatar-icon-caret, stridez/icon-system-line-24, web-dashboard/icon-system-phosphor, tcktng/brand-logo-themeable-svg, nitksaa/wordmark-and-brand-lockup, planet-group/masthead-brand-lockup, content-machine/cm-brand-widgets, cc/social-platform-icon-set, edubuddy/ui-avatar, mrko/avatar-initials
- Interface: <Avatar name src size/>; <AvatarStack people max/>; <Icon name size weight label?/>; registerIcons(map); <Logo variant/>; <Wordmark/>; hueFromName(name).
- Generalisation: (1) Decorative icons are aria-hidden; meaningful icons require a label by type. (2) Avatar hue palette comes from tokens and is contrast-checked against the initials colour. (3) Brand marks are slots; no brand content ships in the kit.
- Depends on: ui-package-scaffold, tokens-core
- Verification: (1) vitest: hueFromName is stable and deterministic (2) vitest: icon without label is aria-hidden; with label has role img (3) axe (4) contrast test of every avatar hue
- External: lucide-react or @phosphor-icons/react (one chosen at build)
- Lessons: (1) Choose one icon library for the kit; getfit uses phosphor, evntx lucide.

### `ui-navigation-tabs` (P1, M, ts-next)

Switching between views: Radix Tabs, URL-driven LinkTabs for server-rendered pages, SegmentedControl, filter chips tied to search params, a horizontally scrolling tab strip with edge fades and auto-centering, and in-page jump links.

- Sources: stridez (primary) src/components/ui/tabs.tsx, tests/components/tabs.test.tsx; getfit (secondary) src/ui/Tabs.tsx; evntx (secondary) packages/ui/src/components/tabs.tsx; nitksaa (reference) src/components/queue/queue-tabs.tsx; isw (reference) apps/web/components/editions/edition-tab-strip.tsx; tcktng (secondary) src/app/organizer/ui.tsx; gmblr (secondary) src/research.css:376-418, src/research.css:344-367; clinicos (reference) frontend/src/pages/Analytics.jsx; picasso (reference) src/components/ui/tabs.tsx
- Why: nitksaa has five copies of link tab bars and isw four tab strips, so the portfolio needs one. stridez has the tested primitive set; getfit's LinkTabs is the best URL-driven variant and nameWithCount (a count in the accessible name) is a detail the others miss.
- Absorbs: stridez/ui-navigation-primitives, evntx/ui-navigation-primitives, getfit/tabs-link-and-state, isw/tab-strip-url-state, nitksaa/link-tab-bars-and-segmented-controls, tcktng/filter-chips-search-pager, clinicos/segmented-tabs-and-filter-pills, gmblr/scroll-strip-tabs-with-edge-shadows, gmblr/jump-link-pill-nav, picasso/disclosure-and-tabs
- Interface: <Tabs/> (Radix, client state); <LinkTabs items activeHref/> (server friendly, aria-current='page'); <SegmentedControl options value onChange/>; <FilterChips param options/>; <ScrollStrip/>; <JumpLinks items/>; nameWithCount(label, count).
- Generalisation: (1) One implementation of the scroll strip with edge fades; remove the five hand-rolled copies. (2) LinkTabs works with the link seam in ui-package-scaffold. (3) Counts are included in the accessible name via nameWithCount.
- Depends on: ui-package-scaffold, ui-a11y-kit
- Verification: (1) vitest: arrow key navigation and roving focus on Tabs (2) vitest: LinkTabs marks the current page with aria-current (3) vitest: ScrollStrip scrolls the active tab into view (4) axe
- External: @radix-ui/react-tabs
- Lessons: (1) Tabs that are really links should be links (aria-current) not role=tab; choose by whether the panel is on the same page.

### `ui-navigation-structure` (P1, S, ts-next)

Page-structure navigation: server-friendly Pagination (links, not buttons), breadcrumbs that also emit BreadcrumbList JSON-LD, native <details> disclosure and FAQ accordion that emits FAQPage JSON-LD, and collapsible sections.

- Sources: getfit (primary) src/ui/Pagination.tsx, src/ui/Pagination.test.tsx; isw (secondary) packages/ui/src/components/pagination.tsx; nitksaa (secondary) src/components/queue/pager.tsx, src/components/ui/disclosure.tsx; planet-group (primary) apps/site/src/styles/brisk.css; gmblr (reference) src/research.css:200-230; clinicos (reference) frontend/src/pages/marketing/LandingPage.jsx, frontend/src/pages/Patients.jsx; web-design (reference) app.js; dd (reference) index.html:99; mrko (reference) agency-os/src/components/ui/CollapsibleSection.tsx
- Why: Native <details>/<summary> needs no JavaScript and is accessible by default (nitksaa and planet-group both use it); planet-group is the only repo that pairs breadcrumbs and FAQ with structured data for SEO. getfit's Pagination is the only one with a unit test.
- Absorbs: isw/ui-pagination, nitksaa/pager-link-based, clinicos/pagination-and-empty-state, nitksaa/ui-disclosure-details, gmblr/disclosure-chevron-and-expand-toggle, mrko/collapsible-section, planet-group/breadcrumbs-jsonld, planet-group/faq-accordion, clinicos/faq-accordion, web-design/accordion-faq-component, dd/partner-tier-accordion
- Interface: <Pagination page pageCount hrefFor/>; <Breadcrumbs items/> (+ breadcrumbJsonLd(items)); <Disclosure summary/>; <FaqAccordion items/> (+ faqJsonLd(items)); <Collapsible/>.
- Generalisation: (1) JSON-LD helpers are pure functions returning objects; rendering is the caller's choice so they are usable from Astro too. (2) Pagination exposes aria-current and prev/next labels with page numbers.
- Depends on: ui-package-scaffold, ui-navigation-tabs
- Verification: (1) vitest: pagination window logic for 1, 5, 50 pages (2) vitest: breadcrumbJsonLd matches schema.org shape (3) vitest: faqJsonLd output validated against schema fixture (4) axe
- Lessons: (1) Accordions implemented with div+JS lose keyboard and find-in-page behaviour that <details> keeps.

### `ui-command-palette-core` (P1, M, ts-next)

A Cmd/Ctrl+K palette: cmdk-based shell inside the Dialog, a pure ranking function, a provider interface so sources (navigation, commands, records) are pluggable and role-filtered, plus an ARIA search combobox with recent searches.

- Sources: evntx (primary) packages/ui/src/components/command.tsx, apps/web/src/components/shell/command-palette.tsx; nitksaa (secondary) src/components/app-shell/command-palette.tsx; web-dashboard (secondary) dashboard/styles.css; isw (reference) packages/ui/src/components/command-palette.tsx; clinicos (reference) frontend/src/pages/superadmin/SuperAdminLayout.jsx; tcktng (secondary) src/components/SearchBar.tsx
- Why: evntx and isw both wrap cmdk (it provides the aria wiring, read in source); nitksaa's contribution is the policy (sources derive from the role-filtered nav; every command is reachable another way) and a deterministic scoring function that does not depend on a library. The kit takes the cmdk shell and adds nitksaa's pure rank() so ranking is testable.
- Absorbs: evntx/command-palette, isw/ui-command-palette, nitksaa/command-palette-aria-combobox, clinicos/command-palette-spotlight, web-dashboard/command-palette, tcktng/combobox-search-bar
- Interface: <CommandPalette open onOpenChange sources={[CommandSource]}/>; type CommandSource = { id, group, items: (query) => CommandItem[] }; rank(entry, query) => number; useCommandHotkey(); <SearchCombobox source recents/>.
- Generalisation: (1) Sources are injected; navigation source takes the already role-filtered nav tree. (2) Trailing slot in the input shows the shortcut hint. (3) Remove ClinicOS and Datum domain commands.
- Depends on: ui-overlays, ui-keyboard-shortcuts, ui-a11y-kit
- Verification: (1) vitest: rank orders exact, prefix, substring, keyword, group, detail (2) vitest: items the user may not access never appear (3) vitest: Cmd+K opens, Escape closes, focus returns (4) axe in open state
- External: cmdk
- Lessons: (1) cmdk ranks within groups but does not reliably reorder groups; rank groups by best item score (evntx). (2) Shortcut-only features violate accessibility; mirror each in the UI.
- Risks: Sibling id ui-command-palette (data-jobs-storage, isw server search) overlaps; make it depend on this core or merge.

### `ui-app-shell-sidebar` (P1, S, ts-next)

The application shell navigation: collapsible sidebar with rail mode, mobile sheet, persisted state, keyboard toggle and tooltips for collapsed items.

- Sources: evntx (primary) packages/ui/src/components/sidebar.tsx
- Why: Only evntx ships a reusable sidebar primitive; others embed navigation in layouts. Survey-derived; verify at build time.
- Absorbs: evntx/sidebar-primitive
- Interface: <SidebarProvider><Sidebar collapsible='icon|offcanvas'/><SidebarInset/></SidebarProvider>; SidebarMenu/Item/Button; useSidebar(); cookie-persisted state.
- Generalisation: (1) Persisted state through a cookie so server rendering matches. (2) Mobile uses the Sheet from ui-overlays; remove tenant switcher and domain items.
- Depends on: ui-overlays, ui-package-scaffold
- Verification: (1) vitest: toggle shortcut and persisted state (2) vitest: collapsed items expose tooltips and accessible names (3) axe at desktop and mobile widths
- Lessons: (1) Collapsed icon-only navigation without accessible names is a common failure.

### `ui-small-utilities` (P1, S, ts-next)

Copy button with feedback and a fallback chain (Clipboard API, hidden textarea, manual select), copy-link and copy-brief actions with transient state, Kbd and similar small atoms.

- Sources: evntx (primary) packages/ui/src/components/copy-button.tsx; nitksaa (secondary) src/components/batches/copy-link.tsx; cohost (reference) components/ui/CopyButton.tsx; planet-group (reference) apps/site/src/layouts/Base.astro
- Why: nitksaa's fallback chain is the one that works on insecure origins and old webviews; evntx's version is the cleanest wrapper.
- Absorbs: evntx/small-utility-components, cohost/copy-button, nitksaa/copy-to-clipboard-controls, planet-group/copy-link-share-actions
- Interface: <CopyButton value label onCopied/>; copyText(text) => Promise<'clipboard'|'fallback'|'manual'>; <Kbd/>.
- Generalisation: (1) Feedback is announced through ui-a11y-kit announce(). (2) Value is read at click time, never rendered into the DOM if secret.
- Depends on: ui-a11y-kit, ui-button
- Verification: (1) vitest: each fallback path with mocked navigator (2) vitest: announces 'Copied' (3) axe
- Lessons: (1) navigator.clipboard is undefined on insecure origins; have a fallback.

### `ui-keyboard-shortcuts` (P1, M, ts-next)

A shortcut registry with a generated cheat sheet, scoped and conflict-checked bindings, visible alternatives for every shortcut, and list/grid navigation and keyboard reorder hooks (J/K, arrows, move with keys instead of dragging).

- Sources: harness (primary) src/lib/shortcuts.ts, src/components/ui/DataTable.tsx; content-machine (secondary) dashboard/src/app/theme.js; nitksaa (secondary) src/components/app-shell/shortcuts-dialog.tsx; picasso (secondary) src/components/review/keys.ts
- Why: harness's registry pairs the cheat sheet with the bindings, so it cannot drift, and its reorder hook gives drag users a keyboard path. nitksaa's rule that every shortcut has a visible alternative is the policy.
- Absorbs: harness/shortcut-registry, content-machine/cm-shortcuts, nitksaa/keyboard-shortcuts-registry-and-dialog, picasso/keyboard-grid-navigation, harness/data-table-keyboard
- Interface: registerShortcut({id, keys, scope, description, run, alternative}); useShortcuts(scope); <ShortcutsDialog/>; useListNavigation(items, {onActivate}); useReorder(items, onMove); shortcuts ignore inputs and IME composition.
- Generalisation: (1) Bindings are data, so the cheat sheet is generated and conflict detection is a test. (2) Every registered shortcut must declare where the same action is available without keys.
- Depends on: ui-overlays, ui-a11y-kit
- Verification: (1) vitest: conflicting bindings throw in dev (2) vitest: shortcuts do not fire in text inputs (3) vitest: reorder via keyboard produces the same result as drag (4) axe on the cheat sheet dialog
- Lessons: (1) Shortcut-only functionality excludes keyboard-less and screen-reader users; always provide a visible equivalent.
- Risks: Overlaps layouts shell-keyboard-layer (registry and wiring); keep the hooks here and the shell wiring there.

### `ui-a11y-kit` (P0, S, ts-next)

The shared accessibility plumbing other components depend on: a polite/assertive announcer (clear-then-set), focusHeading and rescue-focus after route or content changes, useReturnFocus, a skip link and landmarks, a 24px target floor, accessible-name helpers, ScrollRegion and VisuallyHidden, plus CSS for focus rings, forced-colors and reduced-motion.

- Sources: gmblr (primary) src/App.tsx:162-182; getfit (secondary) src/lib/a11y.ts; vep (secondary) apps/web/src/app/globals.css; harness (reference) src/components/ui/announce.ts; isw (secondary) packages/ui/src/lib/use-return-focus.ts; content-machine (reference) dashboard/src/ui/overlays.jsx
- Why: All the overlay, toast and form candidates need the same four primitives; gmblr's kit is the most complete announcer plus focus management (survey 5/5), and the best parts of the return-focus code are in isw and content-machine. Putting them here avoids five copies of an announcer.
- Absorbs: gmblr/live-region-and-focus-management-kit, getfit/a11y-naming-and-focus-helpers, vep/a11y-base-focus-skip-touch
- Interface: announce(message, politeness); <LiveRegion/>; focusHeading(); useRescueFocus(); useReturnFocus(open, fallbacks); <SkipLink target/>; <VisuallyHidden/>; <ScrollRegion label/>; nameWithCount(label, n); a11y.css (focus ring, forced-colors, reduced-motion, target floor).
- Generalisation: (1) Live regions created on first import so they exist before first message. (2) CSS reads focus-ring and target sizes from tokens-core. (3) Remove gmblr's racing-specific strings.
- Depends on: tokens-core
- Verification: (1) vitest: announce clears then sets so repeated messages are re-read (2) vitest: useReturnFocus uses the fallback list and survives re-renders (3) vitest: SkipLink moves focus to main (4) axe-based test of a page using the kit (5) forced-colors and reduced-motion snapshot tests
- Lessons: (1) Repeating the same message to a live region is not re-read unless the region is cleared first. (2) Focus must move deliberately after route changes and removals (rescue focus).

### `ui-preferences-speech` (P2, S, ts-next)

Progressive disclosure and preferences: a simple/expert density mode, storage-safe preferences with a fallback, a first-run language chooser card, and a 'hear this' speech control with failure fallbacks.

- Sources: gmblr (primary) src/App.tsx:104, src/speech.ts, src/App.tsx:655-689
- Why: Only gmblr built these; no competing variants. Survey-derived and P2: build after the core kit.
- Absorbs: gmblr/simple-expert-density-mode, gmblr/speech-and-preferences-kit, gmblr/hear-this-audio-control, gmblr/language-chooser-onboarding-card
- Interface: usePreference(key, default); <DensityToggle/>; <LanguageChooser languages onChoose/>; useSpeech() => {speak, stop, supported}.
- Generalisation: (1) Preferences use storage with try/catch and memory fallback (private mode). (2) Speech planner is pure and tested; the Web Speech API call is a thin adapter.
- Depends on: ui-a11y-kit
- Verification: (1) vitest: storage-denied environment falls back to memory (2) vitest: speech planner chunking (3) manual speech smoke on two browsers
- Lessons: (1) Web Speech support and voices vary; always show text and degrade silently.

### `ui-motion-primitives` (P1, M, ts-next)

Motion that never hides content: Reveal, Stagger, CountUp, Marquee, ambient video with gates, a MotionConfig provider that honours reduced motion, ArmOnView, press feedback, a motion toggle, and a server-clock-corrected countdown.

- Sources: isw (primary) apps/site/src/components/ui/reveal.tsx, apps/club/src/components/motion/reveal.tsx; stridez (secondary) src/components/media/reveal.tsx; tcktng (secondary) src/components/MotionProvider.tsx, src/components/seating/HoldCountdown.tsx; vep (secondary) apps/web/src/components/motion.tsx; getfit (reference) src/app/welcome/LoopVideo.tsx; web-design (reference) websites/prettyumakeovers/assets/css/style.css
- Why: Six repos animate on scroll; isw's primitives are the only ones designed so content is visible if JavaScript or animation fails, and stridez has tests for its arming logic. tcktng's countdown fixes the clock-skew problem every countdown has.
- Absorbs: isw/site-safe-motion-primitives, isw/framer-motion-reveal-stagger, stridez/motion-reveal-ambient, tcktng/motion-primitives, vep/motion-react-primitives, getfit/loop-video-and-motion-toggle, tcktng/hold-countdown-timer, web-design/marquee-countdown-progress-widgets
- Interface: <Reveal/>; <Stagger/>; <CountUp value/>; <Marquee/>; <Countdown to serverNow/> (role='timer'); <MotionProvider/>; useReducedMotion(); <AmbientVideo poster/>.
- Generalisation: (1) Content renders in its final state without JS; animation only adds. (2) Everything checks reduced-motion and saves-data. (3) Countdown takes the server time offset instead of trusting the client clock.
- Depends on: ui-package-scaffold, ui-a11y-kit
- Verification: (1) vitest: content is present in SSR output (2) vitest: reduced-motion disables transforms (3) vitest: Countdown corrects for clock skew and stops at zero (4) axe
- External: motion or framer-motion
- Lessons: (1) Scroll-reveal that hides content until JS runs makes pages blank for crawlers and slow devices.

### `ui-kanban-dnd` (P1, M, ts-next)

Board, column and card primitives on dnd-kit with a keyboard sensor, announcements for moves, and a read-only variant.

- Sources: evntx (primary) apps/web/src/app/(app)/pipeline/_components/pipeline-board.tsx; isw (reference) packages/ui/src/components/kanban.tsx; cc (reference) agencyos/src/app/(dashboard)/tasks/page.tsx; clinicos (reference) frontend/src/pages/Queue.jsx; mrko (reference) agency-os/src/app/(dashboard)/dashboard/clients/page.tsx
- Why: evntx is the only one with a keyboard sensor (verified: KeyboardSensor imported from @dnd-kit/core); isw, cc and clinicos use HTML5 drag events that offer no keyboard path, and mrko's board is read-only.
- Absorbs: evntx/kanban-board, isw/ui-kanban-board, cc/kanban-status-board-dnd, mrko/kanban-board-readonly, clinicos/drag-reorder-queue-board
- Interface: <Board columns onMove/>; <Column/>; <Card/>; useBoard(); keyboard move with Space/arrows; screen-reader announcements for pick up, move, drop.
- Generalisation: (1) Strip pipeline domain; columns and cards are render props. (2) Always provide a non-drag alternative (move menu) per WCAG 2.5.7.
- Depends on: ui-package-scaffold, ui-a11y-kit, ui-status-tones
- Verification: (1) vitest: keyboard move between columns (2) vitest: announcements text (3) Playwright: drag with pointer and keyboard (4) axe
- External: @dnd-kit/core, @dnd-kit/sortable
- Lessons: (1) HTML5 drag and drop has no keyboard or touch path; avoid it.
- Risks: domain-verticals kanban-board-optimistic builds on this board; keep the optimistic update logic out of it.

### `ui-timeline-history` (P1, S, ts-next)

Chronology components: vertical timeline and stepper with state words, status stepper and audit-trail timeline, activity feed, and a version diff table.

- Sources: evntx (primary) packages/ui/src/components/timeline.tsx, packages/ui/src/components/diff-table.tsx; nitksaa (secondary) src/components/public/status-timeline.tsx; mrko (reference) agency-os/src/app/(dashboard)/dashboard/activity/page.tsx
- Why: evntx's pair is the most reusable; nitksaa adds a public status timeline with an audit trail.
- Absorbs: evntx/timeline-stepper, nitksaa/status-timeline-and-audit-trail, mrko/activity-timeline-feed, evntx/diff-table
- Interface: <Timeline items/>; <Stepper steps current/> (ol with aria-current='step'); <AuditTrail events/>; <DiffTable before after/>.
- Generalisation: (1) State is written as text, not colour only. (2) Dates rendered through ui-money-display's date helpers with explicit timezone.
- Depends on: ui-status-tones, ui-money-display
- Verification: (1) vitest: stepper marks current step with aria-current (2) vitest: diff table highlights added, removed and changed with glyphs (3) axe
- Lessons: (1) A stepper using colour only fails for colour-blind users.

### `ui-media-lightbox-gallery` (P2, M, ts-next)

Media viewing: lightbox dialog for photos and video with keyboard and focus handling, image viewer with zoom, click-to-load video embeds, an image wrapper with host allowlist and self-removal on failure, a placeholder for missing images, and a justified virtual gallery grid.

- Sources: cohost (primary) components/properties/DirectBookingPage.tsx; isw (secondary) apps/site/src/components/ui/photo.tsx; tcktng (secondary) src/components/SmartImage.tsx; clinicos (reference) frontend/src/components/ImageViewer.jsx; expenseflow (reference) dashboard/index.html:780-786, app.py:450-475; dd (reference) index.html:133; web-design (reference) websites/prettyumakeovers/assets/js/main.js; harness (reference) src/features/gallery/justified.ts
- Why: No single repo is strong here (maturity 3 to 4); build on ui-overlays' Dialog for the lightbox, take isw's facades for resilience and tcktng's allowlist for safety. P2.
- Absorbs: cohost/photo-lightbox, isw/site-media-facades, tcktng/smart-image, clinicos/image-viewer-lightbox, expenseflow/image-lightbox-modal, expenseflow/image-fallback-placeholder-svg, dd/video-lightbox-modal, web-design/lightbox-gallery-with-filter-pills, harness/gallery-justified-virtual-grid
- Interface: <Lightbox items index onClose/>; <Photo src alt fallback/>; <VideoEmbed id title/> (click to load); <SmartImage src allowedHosts/>; <JustifiedGallery items/>.
- Generalisation: (1) Lightbox is a Dialog with arrow-key navigation and a position announcement. (2) Embeds load only after a click (no third-party requests before consent). (3) alt text is required by type.
- Depends on: ui-overlays, ui-a11y-kit
- Verification: (1) vitest: arrow navigation and focus return (2) vitest: failed image removes itself or shows fallback (3) vitest: embed does not create an iframe before click (4) axe
- Lessons: (1) Third-party embeds that load eagerly leak visitor data before consent.

### `ui-carousel-scroller` (P2, S, static)

CSS-first carousels: scroll-snap carousel with dots and arrows, mobile peek scroller, step carousel with n/N counter, auto-advancing slider that stops on interaction and under reduced motion.

- Sources: web-design (primary) index.html; dd (reference) index.html:84, index.html:84,90-92
- Why: web-design's scroll-snap approach needs no JavaScript for the core behaviour; dd's modules are broken and supply styling ideas only. P2.
- Absorbs: web-design/scroll-snap-carousel-testimonials, dd/hero-crossfade-slider, dd/step-carousel-counter, dd/peek-scroller-mobile
- Interface: CSS classes .carousel, .carousel-item, .peek-scroller; optional 40-line JS for dots and counter; data attributes for autoplay.
- Generalisation: (1) Autoplay off by default; if on, pause on hover, focus and reduced motion, with a visible pause control. (2) Region has an accessible name and slides are labelled n of N.
- Depends on: tokens-core
- Verification: (1) Playwright: keyboard scroll and focus (2) reduced-motion run shows no autoplay (3) axe
- Lessons: (1) Auto-advancing carousels fail WCAG 2.2.2 unless pausable.

### `ui-markdown-lite` (P1, S, ts-next)

A tiny Markdown renderer that builds React elements (no innerHTML), whitelists URL schemes and supports the subset content needs (headings, emphasis, lists, links, code).

- Sources: vep (primary) apps/web/src/components/markdown.tsx; mrko (reference) agency-os/src/app/(dashboard)/dashboard/knowledge/[id]/page.tsx
- Why: vep's renderer avoids innerHTML by construction; mrko's accepts javascript: URLs, the defect the kit must test for.
- Absorbs: vep/markdown-lite-renderer, mrko/markdown-renderer-lite
- Interface: <Markdown source allowedSchemes/>; parseMarkdown(source) => AST.
- Generalisation: (1) URL scheme allowlist (http, https, mailto, tel). (2) External links get rel='noopener noreferrer'.
- Depends on: ui-package-scaffold
- Verification: (1) vitest: javascript: and data: links are dropped (2) vitest: HTML in source is escaped (3) snapshot tests for the supported subset
- Lessons: (1) Markdown from users or LLMs is untrusted input; never use dangerouslySetInnerHTML.
- Risks: Overlaps ai-content-analytics markdown-lite-renderer (cohost based); keep one renderer and port the other's tests.

### `ui-marketing-blocks` (P2, M, ts-next)

Landing-page sections as composable components: Container, SectionHeading, PageHero, Steps, Eyebrow, comparison table, pricing, bento grid, sticky mobile CTA bars.

- Sources: cohost (primary) app/page.tsx; isw (secondary) apps/site/src/components/ui/bits.tsx, apps/club/src/components/home/join-bar.tsx
- Why: cohost has the widest set, isw the most disciplined primitives. P2 because it depends on the core kit and varies by brand.
- Absorbs: cohost/marketing-sections-kit, isw/site-ui-bits, isw/sticky-mobile-cta-bars
- Interface: <Hero/>; <Section/>; <Steps/>; <PricingTable/>; <ComparisonTable/>; <BentoGrid/>; <StickyCta/>.
- Generalisation: (1) Copy and imagery are props; no brand text ships. (2) Sticky CTA respects safe-area insets and does not cover focus.
- Depends on: ui-button, ui-surface-layout, ui-navigation-structure, ui-motion-primitives
- Verification: (1) vitest: heading outline (2) axe (3) visual smoke at 360, 768, 1440
- Lessons: (1) Sticky bars can cover focused elements; use scroll-padding.
- Risks: Sibling marketing-sections-kit (layouts) owns hero and section header; keep only FAQ, pricing, bento, CTA here.

### `static-editorial-kit` (P2, M, static)

Hand-written CSS components for content sites (Astro or plain HTML): neo-editorial primitives, content and overlay cards, cover story, icon hubs, pull quote, prose styles for rendered Markdown, mega dropdown, reading progress bar, glass and double-bezel surfaces, media and person cards.

- Sources: planet-group (primary) apps/site/src/styles/brisk.css; web-design (secondary) styles.css; dd (reference) index.html:84,90-99, exhibitors.html:427-499, index.html:84; planet-group (reference) apps/site/src/styles/brisk.css, apps/site/src/layouts/Base.astro
- Why: planet-group's brisk.css is the most coherent static kit (14 of its modules live in one stylesheet); web-design adds surface effects. P2: valuable for content sites, not for apps.
- Absorbs: planet-group/neo-editorial-primitives, planet-group/neo-content-card, planet-group/photo-overlay-card-grid, planet-group/cover-story-with-side-stack, planet-group/icon-hub-card-grid, planet-group/pull-quote-card, planet-group/prose-markdown-article-styles, planet-group/mega-dropdown-nav, planet-group/reading-progress-bar, web-design/glass-spotlight-bezel-card-kit, dd/media-card-kicker, dd/directory-listing-card, dd/speaker-person-card
- Interface: editorial.css (custom properties from tokens-core), classes .card, .card--overlay, .pill, .chip, .prose, .pullquote, .mega; optional 30-line reading-progress script.
- Generalisation: (1) Palette comes from tokens-core variables; remove brisk brand colours. (2) Mega dropdown is keyboard operable and closes on Escape. (3) Prose styles cover tables, code, blockquote, figure.
- Depends on: tokens-core
- Verification: (1) axe on a sample page (2) visual smoke at 360 and 1440 (3) stylelint on the stylesheet
- Lessons: (1) Mega menus built on hover only fail keyboard users.

### `static-overlay-toast-kit` (P1, M, static)

Framework-free dialog and toast for static pages and vanilla dashboards: promise-based dialog/promptDialog/confirmDestructive, a LIFO focus-trap stack with checkVisibility fallbacks, body scroll lock, a toast with an undo action and polite/assertive announcement.

- Sources: web-dashboard (primary) dashboard/app.js; expenseflow (reference) webapp/index.html:120-127; planet-group (reference) apps/site/src/styles/brisk.css; web-design (reference) app.js
- Why: web-dashboard's implementation is the only vanilla one that handles stacked traps, fallback focus targets and promise-returning confirmations (read app.js lines 690 to 830); the others are simple show/hide.
- Absorbs: web-dashboard/modal-dialog-focus-trap, web-dashboard/toast-and-undo, expenseflow/toast-pill-notification, planet-group/modal-dialog-primitive, web-design/modal-dialog-overlay
- Interface: dialog({title, body, actions}) => Promise; confirmDestructive(options) => Promise<boolean>; promptDialog(options) => Promise<string|null>; trapFocus(el, {returnTo}); toast(msg, {tone}); actionToast(msg, {label, onUndo, ms}).
- Generalisation: (1) Extract from the 25,000-line app.js into a single ES module with no globals. (2) Or use native <dialog> where supported, falling back to the trap.
- Depends on: ui-a11y-kit
- Verification: (1) Playwright: Tab cycles inside the dialog; Escape closes and focus returns (2) Playwright: nested dialogs unwind in LIFO order (3) unit: toast undo fires once (4) axe
- Lessons: (1) Extraction from a monolith app.js is the main effort; keep behaviour identical and add tests first.

### `static-css-controls` (P1, M, static)

The hand-written CSS component set for dashboards and sites that do not use Tailwind: button variants with a distinct busy state, form controls and inline validation, toggle switch, segmented controls and underline sub-tabs, pill tabs with counts.

- Sources: web-dashboard (primary) dashboard/styles.css; content-machine (secondary) dashboard/src/styles/components.css; expenseflow (secondary) dashboard/index.html:125-137, dashboard/index.html:224-230, dashboard/index.html:331-344; web-design (reference) websites/prettyumakeovers/assets/css/style.css; dd (reference) index.html:84-99, exhibitors.html:222-239, exhibitors.html:196-218; planet-group (reference) apps/dashboard/src/app/globals.css
- Why: web-dashboard's buttons separate busy from disabled and its forms have inline validation UX; content-machine's stylesheet is the most complete CSS-only set. This is the CSS twin of ui-button, ui-form-field and ui-navigation-tabs.
- Absorbs: web-dashboard/button-system, web-dashboard/form-controls-and-validation-ux, web-dashboard/segmented-filter-and-subtabs, content-machine/cm-component-css, expenseflow/button-variants-css, expenseflow/form-controls-field, expenseflow/toggle-switch, web-design/button-badge-pill-set, dd/uppercase-cta-button, dd/pill-tabs-with-counts, dd/segmented-view-toggle, planet-group/admin-ui-primitives
- Interface: controls.css using tokens-core variables: .btn[data-variant][data-size][aria-busy], .field, .input, .switch, .segmented, .tabs; no JS required except toggle semantics via native checkbox.
- Generalisation: (1) Same variant, size and state names as ui-button/ui-form-field so designs port between stacks. (2) Use native checkbox for switch with role='switch'. (3) Same a11y floors: 44px targets, 16px input text, 3:1 control borders.
- Depends on: tokens-core
- Verification: (1) stylelint (2) axe on a sample page (3) contrast test script over the token pairs (4) visual smoke
- Lessons: (1) Without the same a11y floors as the React kit, CSS-only sets drift to failing contrast (web-dashboard and expenseflow measurements).

### `static-css-data-display` (P1, M, static)

CSS-only data display: responsive tables that collapse to cards, pinned columns and density, KPI stat tiles with count-up, status chips with icon and label and a quiet healthy state, honest empty/loading/error/offline states, spinner and skeleton shimmer.

- Sources: web-dashboard (primary) dashboard/styles.css; expenseflow (secondary) dashboard/index.html:213-254, dashboard/index.html:562-617, dashboard/index.html:179-211; content-machine (reference) dashboard/src/styles/components.css; dd (reference) exhibitors.html:258-277, exhibitors.html:130-148, exhibitors.html:368-396
- Why: web-dashboard's table has the broadest feature set but a known 1440px sticky-clip defect; expenseflow's CSS-only collapse is the simplest reliable mobile pattern. Combine and fix.
- Absorbs: web-dashboard/responsive-data-table, web-dashboard/stat-tile-countup, web-dashboard/status-chip-and-quiet-ok, web-dashboard/empty-skeleton-banner-states, expenseflow/responsive-filter-table, expenseflow/table-to-card-collapse-mobile, expenseflow/kpi-stat-card-grid, expenseflow/status-badge-chip, expenseflow/state-message-spinner-pulse, content-machine/cm-responsive-table-cards, dd/dark-data-table, dd/stat-counter-strip, dd/status-badge-pills, dd/empty-state-block, dd/skeleton-shimmer-placeholders
- Interface: data.css: .table[data-density], .table--cards, .stat, .chip[data-tone], .state[data-kind]; tiny JS for count-up and column chooser (optional).
- Generalisation: (1) Fix pinned-column clipping at wide viewports; add a 1440px test. (2) Chips always include icon or text; tones from ui-status-tones names. (3) Respect reduced motion for shimmer and count-up.
- Depends on: tokens-core
- Verification: (1) Playwright at 360, 768 and 1440 widths (2) axe (3) stylelint (4) reduced-motion run
- Lessons: (1) CSS-only card collapse needs data-label attributes so each cell keeps its header context.

### `static-forms-kit` (P2, M, static)

Forms for sites without a framework: quote form that dispatches to WhatsApp, dual-mode lead capture with a static admin CRM, Astro lead capture components, a newsletter signup with a real endpoint, and a single-column Telegram mini-app form with photo follow-up.

- Sources: planet-group (primary) apps/site/src/components/LeadCaptureBox.astro; web-design (secondary) websites/prettyumakeovers/assets/js/main.js, websites/mysore-yoga/shala-matchmaker.html; expenseflow (reference) webapp/index.html; dd (reference) index.html:122
- Why: No variant is rated above 3 in maturity; planet-group's suite is the only one backed by a real endpoint (see public-intake-endpoint). P2.
- Absorbs: planet-group/lead-capture-form-suite, web-design/quote-form-whatsapp-dispatch, web-design/dual-mode-lead-capture-crm, expenseflow/telegram-miniapp-expense-form, expenseflow/telegram-miniapp-form-intake
- Interface: form.js (progressive enhancement over a real <form action>), honeypot and idempotency hidden fields, success/error live region, WhatsApp deep-link builder with encoded message.
- Generalisation: (1) Every form posts to a real endpoint with a no-JS fallback; no fake success. (2) WhatsApp deep link builds from validated fields only, URL-encoded. (3) Telegram variant validates initData on the server.
- Depends on: public-intake-endpoint, static-css-controls
- Verification: (1) Playwright with JavaScript disabled still posts (2) unit: WhatsApp link encoding (3) axe
- Lessons: (1) Fake success states (dd) erode trust and lose leads.

### `static-motion-rig` (P2, M, static)

Optional scroll and pointer effects for marketing sites (Lenis smooth scroll, GSAP scroll triggers, magnetic buttons, cursor, tilt), with reduced-motion and touch gates.

- Sources: web-design (primary) websites/restaurant-theme/js/animations.js
- Why: Only web-design has it; effects must be opt-in and gated. P2 and cosmetic.
- Absorbs: web-design/motion-rig-lenis-gsap
- Interface: initMotion({smoothScroll, parallax, magnetic, tilt}) with automatic no-op under prefers-reduced-motion and coarse pointers.
- Generalisation: (1) Everything off under reduced motion; smooth scroll never traps keyboard scrolling. (2) Document GSAP licence terms before shipping.
- Depends on: ui-motion-primitives
- Verification: (1) Playwright reduced-motion run (2) axe (3) performance budget check
- External: lenis, gsap
- Lessons: (1) GSAP plugin licensing; check before adopting.

### `flutter-core-widgets` (P2, M, flutter)

The reusable Flutter widgets from the Rolo app: GlassCard, gradient background, empty state, status badge pill, section header label, segmented pill toggle, initials avatar, entity list row, settings row family, score-ring avatar, timeline tile, AI-content card.

- Sources: rolo (primary) lib/core/widgets/glass_card.dart, lib/core/widgets/gradient_background.dart, lib/features/settings/presentation/settings_screen.dart
- Why: Rolo is the only Flutter app in the portfolio, so there is no comparison. Treat as raw material: P2 until a Flutter app is planned.
- Absorbs: rolo/glass-card, rolo/gradient-background, rolo/empty-state, rolo/status-badge-pill, rolo/section-header-label, rolo/segmented-pill-toggle, rolo/initials-avatar, rolo/entity-list-row-card, rolo/settings-row-kit, rolo/score-ring-avatar, rolo/interaction-timeline-tile, rolo/ai-snapshot-card
- Interface: Dart widgets under lib/ui: FoundryCard, FoundryBadge(tone), FoundryEmptyState(headline, action), FoundryAvatar(name), FoundrySettingsRow, FoundrySegmented; theme extension reading tokens-core exports.
- Generalisation: (1) Tokens arrive as a generated ThemeExtension from tokens-core. (2) Add widget tests and semantics labels (Semantics) to every widget. (3) Status never by colour alone: badge includes icon or text.
- Depends on: tokens-core
- Verification: (1) flutter analyze (2) flutter test with golden tests per widget (3) semantics tests (meetsGuideline for tap target and labelled tap target)
- External: flutter, phosphor_flutter (optional)
- Lessons: (1) Rolo has no tests; every widget needs tests written, not ported.

### `flutter-feedback-sheets-forms` (P2, M, flutter)

Flutter counterparts of the feedback and overlay layer: global snackbar and connectivity feedback, destructive confirm dialog, bottom-sheet scaffold, quick-capture sheet, channel picker sheet, create/edit form screen pattern, extracted-field review form, offline sync status.

- Sources: rolo (primary) lib/main.dart, lib/features/contacts/presentation/contact_detail_screen.dart, lib/features/communication/presentation/channel_picker_sheet.dart
- Why: Only Rolo has these; maturity 1 to 4, untested. P2.
- Absorbs: rolo/snackbar-feedback-system, rolo/destructive-confirm-dialog, rolo/glass-bottom-sheet-kit, rolo/interaction-log-sheet, rolo/action-channel-picker, rolo/form-screen-pattern, rolo/extracted-field-review-form, rolo/offline-sync-status-ui
- Interface: showFoundrySnack(context, message, tone); showConfirm(context, options) => Future<bool>; FoundrySheet(child, draggable); FoundryFormScreen(fields, onSave); OfflineBanner.
- Generalisation: (1) Confirm defaults focus to Cancel; messages announced via SemanticsService. (2) Form screen validates and shows errors inline with labels.
- Depends on: flutter-core-widgets
- Verification: (1) flutter test for each widget (2) semantics assertions (3) golden tests
- External: flutter_riverpod, connectivity_plus
- Lessons: (1) Confirm dialogs and snackbars need explicit accessibility semantics in Flutter.

### `ui-chart-kit-a11y` (P1, M, ts-next)

Hand-built SVG charts (bar, line, sparkline) that ship an accessible data table twin and descriptions, plus score rings and progress rings.

- Sources: edubuddy (primary) src/components/charts/index.tsx; clinicos (reference) frontend/src/pages/patient/PatientApp.jsx; mrko (reference) agency-os/src/components/research/ResearchPanel.tsx; evntx (reference) packages/ui/package.json
- Why: edubuddy is the only chart kit designed for accessibility (table twin); rings from clinicos and mrko are small. Pair with the dataviz guidance in the design cluster for palettes.
- Absorbs: edubuddy/svg-chart-kit-a11y, clinicos/progress-ring-and-score-bar, mrko/score-ring-svg
- Interface: <BarChart data label/>; <LineChart/>; <Sparkline/>; <ProgressRing value/>; every chart renders <figure><figcaption/> plus a toggleable data table.
- Generalisation: (1) Series colours come from a categorical token set validated for contrast; patterns or labels as a second cue. (2) Responsive via viewBox; no fixed pixel sizes.
- Depends on: tokens-core, ui-table-primitives
- Verification: (1) vitest: each chart renders a table twin with identical values (2) axe (3) visual smoke
- Lessons: (1) Chart colour alone does not convey series; add labels or patterns.

### `ui-qr-code-scanner` (P2, S, ts-next)

Server-drawn SVG QR code (no client library) and a camera scanner on BarcodeDetector with a manual-entry fallback.

- Sources: getfit (primary) src/components/door/QrCode.tsx, src/components/kiosk/QrScanner.tsx
- Why: Only getfit has it. P2.
- Absorbs: getfit/qr-code-and-scanner, getfit/browser-barcode-scanner
- Interface: <QrCode value size/>; useBarcodeScanner({onScan, formats}); <ScannerView/> with manual input fallback.
- Generalisation: (1) Feature-detect BarcodeDetector; fall back to manual code entry. (2) Never auto-trust scanned content; validate with a server call.
- Depends on: ui-overlays
- Verification: (1) vitest: QR matrix for known inputs (2) manual camera smoke on two devices
- Lessons: (1) BarcodeDetector is not available everywhere; provide manual entry.

### `consent-and-cookie-ui` (P1, S, ts-next)

A cookie notice with an essential-only option as visible as accept-all, and a per-purpose consent switch list with a guardian read-only mode.

- Sources: tcktng (primary) src/components/CookieNotice.tsx; vep (secondary) apps/web/src/app/student/page.tsx
- Why: tcktng's notice gives refusal equal weight; vep supplies purpose-level control. Survey-derived.
- Absorbs: tcktng/cookie-consent-notice, vep/consent-switch-list
- Interface: <CookieNotice categories onChange/>; useConsent() => {granted, set}; <ConsentSwitchList purposes readOnly/>.
- Generalisation: (1) Nothing non-essential loads before consent; consent is stored with version and timestamp. (2) Region-specific copy is configuration.
- Depends on: ui-form-controls, ui-overlays
- Verification: (1) vitest: essential-only is one click; declined state persists (2) vitest: scripts gated by consent do not load (3) axe
- Lessons: (1) Reject must be as easy as accept; avoid dark patterns.

### `ui-calendar-grids` (P2, M, ts-next)

Calendar displays: month grid with day detail drawer, weekly timetable grid with add-slot form, with keyboard grid navigation.

- Sources: mrko (secondary) agency-os/src/app/(dashboard)/dashboard/calendar/page.tsx; cohost (primary) components/calendar/CalendarView.tsx; vep (reference) apps/web/src/app/erp/panels.tsx
- Why: Three modest implementations, none above maturity 3; keep P2. Build the generic month grid (ARIA grid, roving tabindex) first.
- Absorbs: mrko/month-calendar-grid, cohost/calendar-month-grid, vep/timetable-grid
- Interface: <MonthGrid month events onSelectDay renderDay/>; <WeekGrid slots onAddSlot/>.
- Generalisation: (1) Domain booking drawer removed; day detail is a render prop. (2) Arrow keys move between days; week start configurable.
- Depends on: ui-overlays, ui-date-time-pickers
- Verification: (1) vitest: keyboard navigation across month boundaries (2) axe
- Lessons: (1) Calendar grids are heavy for screen readers; keep roles minimal and labels precise.
