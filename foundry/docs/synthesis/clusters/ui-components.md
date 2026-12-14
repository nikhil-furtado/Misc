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
| `ui-button` | ui | picasso: src/components/ui/button.tsx | P0 | S | Seven repos hand-rolled a button; five use cva. |
| `ui-form-field` | ui | getfit: src/ui/Field.tsx | P0 | M | Six repos converge on the same Field shape, and the best parts are scattered: getfit's context wiring means a developer cannot forget aria-invalid (read in source), nitksaa's alert-with-glyph error and describedby joining is the most correct, harness writes 'optional' in words,... |
| `ui-form-controls` | ui | evntx: packages/ui/src/components/button.tsx | P0 | M | evntx wraps the full Radix control set with one consistent token vocabulary and is the only package that also ships toggle-group and progress (read the file list in source). |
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
| `ui-status-tones` | ui | picasso: src/components/ui/tones.ts | P0 | M | Nine repos have a badge system and each has its own colour map. |
| `ui-stat-metric` | ui | getfit: src/ui/StatCard.tsx | P1 | S | getfit's two metric modules are rated 5/5 and add the one thing the others omit: an in-place explanation of how each number is computed, plus the no-data rule for percentages. |
| `ui-money-display` | ui | getfit: src/ui/Money.tsx | P1 | S | getfit's formatters are the only bigint-safe, grouping-correct implementation; evntx adds a money strip but its tax trace is domain-specific and is deferred. |
| `ui-surface-layout` | ui | picasso: src/components/ui/panel.tsx | P1 | M | Eleven repos implement Card and PageHeader. |
| `ui-avatar-icons-brand` | ui | vep: apps/web/src/components/avatar.tsx | P1 | S | vep's name-hashed hue gives stable colours per person and AvatarStack is the only overlap-safe stack; stridez and getfit supply icon wrappers that handle accessible naming. |
| `ui-navigation-tabs` | ui | stridez: src/components/ui/tabs.tsx | P1 | M | nitksaa has five copies of link tab bars and isw four tab strips, so the portfolio needs one. |
| `ui-navigation-structure` | ui | getfit: src/ui/Pagination.tsx | P1 | S | Native <details>/<summary> needs no JavaScript and is accessible by default (nitksaa and planet-group both use it); planet-group is the only repo that pairs breadcrumbs and FAQ with structured data for SEO. |
| `ui-command-palette` | ui | evntx: packages/ui/src/components/command.tsx | P1 | M | evntx and isw both wrap cmdk (it provides the aria wiring, read in source); nitksaa's contribution is the policy (sources derive from the role-filtered nav; every command is reachable another way) and a deterministic scoring function that does not depend on a library. |
| `ui-app-shell-sidebar` | ui | evntx: packages/ui/src/components/sidebar.tsx | P1 | S | Only evntx ships a reusable sidebar primitive; others embed navigation in layouts. |
| `ui-small-utilities` | ui | evntx: packages/ui/src/components/copy-button.tsx | P1 | S | nitksaa's fallback chain is the one that works on insecure origins and old webviews; evntx's version is the cleanest wrapper. |
| `ui-keyboard-shortcuts` | ui | harness: src/lib/shortcuts.ts | P1 | M | harness's registry pairs the cheat sheet with the bindings, so it cannot drift, and its reorder hook gives drag users a keyboard path. |
| `ui-a11y-kit` | ui | gmblr: src/App.tsx:162-182 | P0 | S | All the overlay, toast and form candidates need the same four primitives; gmblr's kit is the most complete announcer plus focus management (survey 5/5), and the best parts of the return-focus code are in isw and content-machine. |
| `ui-preferences-speech` | ui | gmblr: src/App.tsx:104 | P2 | S | Only gmblr built these; no competing variants. |
| `ui-motion-primitives` | ui | isw: apps/site/src/components/ui/reveal.tsx | P1 | M | Five repos animate on scroll; isw's primitives are the only ones designed so content is visible if JavaScript or animation fails, and stridez has tests for its arming logic. |
| `ui-kanban-dnd` | ui | evntx: apps/web/src/app/(app)/pipeline/_components/pipeline-board.tsx | P1 | M | evntx is the only one with a keyboard sensor (verified: KeyboardSensor imported from @dnd-kit/core); the other four use HTML5 drag events that offer no keyboard path. |
| `ui-timeline-history` | ui | evntx: packages/ui/src/components/timeline.tsx | P1 | S | evntx's pair is the most reusable; nitksaa adds a public status timeline with an audit trail. |
| `ui-media-lightbox-gallery` | ui | cohost: components/properties/DirectBookingPage.tsx | P2 | M | No single repo is strong here (maturity 3 to 4); build on ui-overlays' Dialog for the lightbox, take isw's facades for resilience and tcktng's allowlist for safety. |
| `ui-carousel-scroller` | ui | web-design: index.html | P2 | S | web-design's scroll-snap approach needs no JavaScript for the core behaviour; dd's modules are broken and supply styling ideas only. |
| `ui-markdown-lite` | ui | vep: apps/web/src/components/markdown.tsx | P1 | S | vep's renderer avoids innerHTML by construction; mrko's accepts javascript: URLs, the defect the kit must test for. |
| `marketing-sections-kit` | ui | cohost: app/page.tsx | P2 | M | cohost has the widest set, isw the most disciplined primitives. |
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
- **Status tones**: picasso's TONES registry (label stays ink) with evntx's glyph grammar and getfit's rule that a pill is for exceptions. Nine repos had their own colour map. Read: picasso, evntx.
- **Command palette**: cmdk shell (evntx, isw) for ARIA wiring, with nitksaa's role-filtered sources, deterministic rank() and the rule that nothing is palette-only; web-dashboard's fuzzy scorer as an optional ranker. Read: evntx, nitksaa.
- **Kanban**: evntx is the only one with a dnd-kit KeyboardSensor; isw, cc and clinicos use HTML5 drag and drop with no keyboard path. Read: evntx.
- **Request guards and CSV**: tcktng's size-capped never-throwing body reader and stridez's zod parse helpers; evntx's csvCell formula-injection escape with its tests. Read: tcktng, stridez, evntx.
- **Static and Flutter tracks**: web-dashboard's vanilla focus-trap and promise dialogs (read), expenseflow's CSS-only table-to-card collapse, content-machine's component CSS and planet-group's editorial CSS; Rolo is the only Flutter source and has no tests.

## Build order

- Wave 1: `ui-package-scaffold`, `ui-a11y-kit`, `server-action-result-contract`, `ui-money-display`, `request-input-guards`, `schema-validation-kit`, `python-strict-input-models`, `ui-carousel-scroller`, `static-editorial-kit`, `static-css-controls`, `static-css-data-display`, `flutter-core-widgets`
- Wave 2: `ui-button`, `ui-status-tones`, `ui-navigation-tabs`, `public-intake-endpoint`, `ui-overlays-headless`, `ui-surface-layout`, `ui-avatar-icons-brand`, `ui-preferences-speech`, `ui-motion-primitives`, `ui-markdown-lite`, `static-overlay-toast-kit`, `flutter-feedback-sheets-forms`
- Wave 3: `ui-form-field`, `ui-overlays`, `ui-feedback-states`, `ui-toast`, `ui-navigation-structure`, `ui-small-utilities`, `ui-kanban-dnd`, `ui-timeline-history`, `static-forms-kit`, `static-motion-rig`
- Wave 4: `ui-form-controls`, `ui-form-rhf-zod`, `ui-specialised-inputs`, `ui-date-time-pickers`, `public-form-kit`, `csv-import-export`, `ui-confirm-consequence-dialogs`, `ui-query-state-freshness`, `ui-table-primitives`, `ui-stat-metric`, `ui-keyboard-shortcuts`, `ui-app-shell-sidebar`, `ui-media-lightbox-gallery`, `marketing-sections-kit`, `ui-qr-code-scanner`
- Wave 5: `ui-form-wizard`, `ui-form-composition-patterns`, `ui-data-table`, `ui-command-palette`, `ui-chart-kit-a11y`, `consent-and-cookie-ui`, `ui-calendar-grids`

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
- `tcktng/status-verdict-overlay`: Full-screen admit/warn/deny verdict for ticket check-in; vertical (event entry). The pattern (unmissable full-screen verdict with sound/haptics) is noted in gaps.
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
