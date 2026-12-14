# domain-vertical  (127 modules in 23 repos)

Each entry: repo / module id, scores, source paths, summary, interface, external deps, what to parameterise.

## evntx / tax-rule-engine-signed-rulesets  [platform]  reuse=3 maturity=5 coupling=high effort=L
- name: Versioned tax rule engine with signed rule sets, golden gate and traces
- paths: packages/domain/tax/src, packages/domain/tax/rulesets, packages/domain/tax/test, packages/core/src/tax.ts
- summary: Pure GST and TDS engine (AST-checked to contain no numeric literals other than 0, 1, 2) driven by versioned JSON rule sets with verify flags, HMAC-signed in the database and re-verified on load
- interface: domain/tax index: computeOutwardGst, computeAdvanceGst, computeInwardGst, computeTds, determineOutwardPlaceOfSupply
- external: zod, env: MANCH_RULESET_SIGNING_KEY, fast-check (tests)
- parameterise: The pattern (pure engine, versioned data, signature on load, golden publish gate, trace) is reusable for any rules domain
- evidence: 538 golden cases plus purity and determinism snapshot tests, properties.test.ts, rulesets.test.ts

## cc / crm-sales-pipeline  [platform]  reuse=4 maturity=3 coupling=medium effort=M
- name: CRM sales pipeline (kanban/table/cards)
- paths: agencyos/src/app/(dashboard)/crm/page.tsx, agencyos/src/app/api/crm-leads/route.ts, agencyos/prisma/schema.prisma
- summary: CRMLead model (company, contact, source, stage PROSPECT..WON/LOST, value, probability, nextFollowUp, assignedTo) with full CRUD API, kanban/table/card views, search + stage filter, and pipeline metrics (active leads, pipeline value, weighted pipeline = value x probability, won value).
- interface: GET/POST/PATCH/DELETE /api/crm-leads (?stage, ?source, ?id); stageOrder[], stageConfig; metrics reducers in page
- external: @prisma/client
- parameterise: Stage list + default probability per stage (PRD: 20/30/50/60/75/100/0) as config; owner = User FK; activity log; multi-tenant; unauthenticated API must be protected
- evidence: DB-backed CRUD in a deployed app; stage drag not persisted; no tests

## clinicos / inventory-stock-ledger  [platform]  reuse=4 maturity=3 coupling=medium effort=M
- name: Inventory stock ledger
- paths: backend/src/services/inventory.js, backend/migrations/021_inventory.sql, backend/src/routes/inventory.js, frontend/src/pages/Inventory.jsx
- summary: Items and movement log with trigger-driven deduction when invoices are paid and return on cancel; stock clamped at zero.
- interface: inventory service and routes; process_invoice_inventory_deduction trigger.
- external: 
- parameterise: Generic SKU, batch and expiry, negative-stock policy.
- evidence: Inventory tests in scratch; service body only outlined; clamp hides oversell.

## clinicos / immutable-document-finalization  [platform]  reuse=4 maturity=3 coupling=medium effort=S
- name: Draft to finalized document lock
- paths: backend/src/services/encounters.js, backend/src/routes/encounters.js, backend/migrations/004_clinical.sql
- summary: Encounters move from draft to finalized after which edits are rejected; soft delete and prescription snapshot.
- interface: finalize endpoint and status checks in services/encounters.js.
- external: 
- parameterise: Generic documents lifecycle with versions.
- evidence: Encounter tests in scratch; no amendment or versioning path; route-order bug on /encounters/shortcuts.

## cohost / rental-pricing-quote-engine  [platform]  reuse=3 maturity=4 coupling=high effort=M
- name: Rule-based nightly pricing and quote engine
- paths: lib/pricing/compute-quote.ts, lib/pricing/quote.ts, lib/pricing/date-only.ts, lib/pricing/rule-validation.ts, app/api/pricing
- summary: Pure quote computation (compute-quote.ts has no imports) over per-host pricing rules, with date-only parsing and rule validation (max 100 rules per host).
- interface: computeQuote(...), tryParseDateOnly / parseDateOnly / MAX_STAY_NIGHTS, rule validators.
- external: 
- parameterise: Rule vocabulary (weekend, season, min stay), currency and rounding (rounds to paise).
- evidence: Tests: pricing-quote, pricing-rule-cap, pricing-rule-validation.

## cohost / cleaning-job-portal-and-checklist  [platform]  reuse=3 maturity=4 coupling=high effort=L
- name: Cleaning job lifecycle, checklist validation and cleaner portal
- paths: lib/cleaning, app/api/cleaning, app/api/cleaning-jobs, app/api/cleaners, app/cleaner/[token], components/cleaning
- summary: Status machine (status.ts), checklist validation with image data-URL signature checks and size caps (1.5 MiB per photo, 10 MiB total, 50 items), offline save queue, hourly create-jobs run with reconcile, closed-job locking and cleaner mail caps. Photos are stored as base64 inside the JSON checklist column.
- interface: validateChecklist, splitChecklist, GENERAL_PHOTOS_ITEM_ID, MAX_CHECKLIST_BODY_BYTES (12 MiB), job status helpers, save-queue tracker.
- external: env INTERNAL_SYNC_SECRET, Resend
- parameterise: The task-completion-with-photos pattern is reusable for any field-service app; the checklist content and host linkage are not.
- evidence: About 17 cleaning-* test files.

## cohost / booking-overlap-and-stay-rules  [platform]  reuse=3 maturity=4 coupling=high effort=M
- name: Booking overlap, status transitions and stay lock
- paths: lib/bookings, lib/properties/archive-rule.ts, app/api/bookings
- summary: One half-open overlap definition shared by DB filters, 409 checks and conflict detection, a status transition table shared by API and UI, date-holding status sets, and lockPropertyStays to serialise booking writes.
- interface: rangesOverlap, overlapWhere, findOverlapPairs, DATE_HOLDING_STATUSES, status transition table, lockPropertyStays.
- external: 
- parameterise: Entity names and status vocabulary; the half-open interval and single-lock ideas transfer to any scheduling app.
- evidence: Tests: bookings-overlap, -status, -input, -list-query, -conflict-cap, -gaps, -reclaim-dates, booking-lifecycle-guards.

## content-machine / two-gate-approval-plan  [platform]  reuse=3 maturity=4 coupling=high effort=M
- name: Two-gate approval plan (concept then content) with review queue
- paths: tools/lib_plan.py, tools/api_plan.py, dashboard/src/pages/review, dashboard/src/pages/calendar
- summary: A plan of upcoming posts passes two human gates (concept, then content) before anything can be scheduled; supports month planning, bulk actions, send-back with rewrite, and tokened share links for outside reviewers with per-decision attribution.
- interface: plan endpoints under /api/plan, public plan share under /api/plan/public/.
- external: env: none specific
- parameterise: Gate names and the entity being approved.
- evidence: Tests: test_plan, test_plan_month, test_plan_share, test_review_queue, test_review_counts, test_send_back_rewrite, test_bulk_job_actions. Gotchas: the autonomy gate is stricter than the manual one; read by docstring only.

## content-machine / cm-post-preview-frames  [experience]  reuse=3 maturity=4 coupling=high effort=M
- name: Per-platform post preview frames
- paths: dashboard/src/ui/brand.jsx, dashboard/src/lib/format.js, dashboard/src/styles/components.css
- summary: PostPreview renders LinkedIn, X, Threads, Instagram, Facebook, blog, YouTube and generic frames with fold measurement from PREVIEW_SPEC, thread splitting, rich text tinting and DOMPurify-sanitised HTML/SVG; PLATFORMS table holds character limits and brand colours.
- interface: 
- external: dompurify
- parameterise: Platform table, preview spec, sanitiser policy.
- evidence: ui/brand.jsx 395 lines; container-query frames in components.css.

## content-machine / cm-design-template-catalogue  [experience]  reuse=3 maturity=4 coupling=high effort=L
- name: Server-side design template catalogue
- paths: tools/design_templates.json, tools/lib_designs.py, tools/api_designs.py, tools/fonts/
- summary: Data-only TemplateSpec catalogue (version 1) with formats, content_type_formats, variants, platform_overlays and ten templates (quote, stat, listicle, announcement, blog_cover, story, tip_card, photo_overlay, photo_headline, carousel); boxes are fractions of a safe area, font sizes px at a 1080px short side, vertical rhythm in multiples of 0.025. Only header and keys were read.
- interface: 
- external: 
- parameterise: Template data is portable; compiler is Python and mirrored by a React live preview.
- evidence: design_templates.json meta read; tests such as test_template_key_design_separation.py exist (not read).

## evntx / crm-pipeline-clients-contacts  [platform]  reuse=3 maturity=4 coupling=high effort=L
- name: CRM: opportunities pipeline, clients and encrypted contacts
- paths: packages/core/src/crm, packages/db/src/schema/crm.ts, apps/web/src/server/routers/crm.ts, apps/web/src/server/views/crm.ts
- summary: Opportunity pipeline with append-only stage history, client and contact masters with encrypted PII and blind-index lookup, kanban and list views, conversion to events.
- interface: crm services, tRPC crm router, pipeline and clients pages.
- external: @dnd-kit, crypto module
- parameterise: Stage vocabulary and entity fields.
- evidence: crm.test.ts, crm.spec.ts; docs/modules/crm.md.

## evntx / estimating-quotation-versions  [platform]  reuse=3 maturity=4 coupling=high effort=L
- name: Estimates and quotations with versioning and optimistic concurrency
- paths: packages/core/src/estimating, packages/db/src/schema/estimating.ts, apps/web/src/server/routers/estimating.ts, apps/web/src/app/(app)/estimates
- summary: Line-item estimate grid with GST computed through the tax engine, version snapshots on send, lock_version optimistic concurrency, quotation PDF and client portal send.
- interface: estimating services, estimates pages and grid.
- external: tax engine, pdf renderer, portal
- parameterise: Line item model and taxes.
- evidence: estimating.test.ts, estimate-grid.test.ts, estimating.spec.ts; docs/modules/estimating.md.

## evntx / client-portal-approval-flow  [platform]  reuse=3 maturity=4 coupling=high effort=L
- name: Client portal: approve, reject or request changes on a quotation via magic link
- paths: packages/core/src/portal, apps/web/src/app/portal, apps/web/src/server/routers/portal.ts, apps/web/src/app/_actions/portal.ts
- summary: Token-scoped pages for approvers with mobile-first layout, recorded approvals (append-only), change orders, e-sign hand-off and WhatsApp button replies, staff views of portal status.
- interface: portal services, /portal/[token] pages, approval records.
- external: magic-link module, notify module, esign
- parameterise: Document types and decision vocabulary.
- evidence: portal.test.ts, portal.spec.ts; docs/modules/portal.md

## evntx / vendor-master-kyc-bank-change  [platform]  reuse=3 maturity=4 coupling=high effort=M
- name: Vendor master with KYC, bank-detail change maker-checker and cooling period
- paths: packages/core/src/vendors, packages/db/src/schema/vendors.ts, apps/web/src/server/routers/vendors.ts, apps/web/src/server/vendors.ts
- summary: Vendor onboarding and encrypted bank details, verification evidence, bank change requiring a distinct approver and a cooling period before payouts, import and dedupe by PAN hash.
- interface: vendors services, tRPC vendors router.
- external: crypto module, verification providers, rbac distinctUser
- parameterise: Vendor fields and cooling-period policy.
- evidence: vendors.test.ts, vendors.spec.ts; docs/modules/vendors.md.

## evntx / invoicing-receipts-collections  [platform]  reuse=3 maturity=4 coupling=high effort=L
- name: Invoicing: tax invoices, proforma, credit notes, receipts and reminders
- paths: packages/core/src/invoicing, packages/core/src/collections, apps/web/src/server/routers/invoicing.ts, apps/web/src/server/views/invoicing.ts
- summary: Issue invoices numbered through the series module, IRN through the e-invoice job, PDF, receipts, payment links and overdue reminders, with ledger postings.
- interface: invoicing services, invoices router.
- external: numbering, einvoice, pdf, payment links
- parameterise: Document types and tax treatment.
- evidence: invoicing.test.ts, invoicing.spec.ts; docs/modules/invoicing.md.

## getfit / discount-approval-policy  [platform]  reuse=3 maturity=4 coupling=medium effort=S
- name: Discount policy and approval thresholds
- paths: src/lib/discount-approval.ts, src/lib/discount-approval.test.ts, src/modules/finance/discount-policy.ts, src/modules/finance/discount-decision.ts, src/modules/finance/discount-requests.ts, src/modules/finance/discount.ts
- summary: Approval needed above a basis-point threshold decided with a cross-multiplied integer comparison (no float) and an append-only discounts table.
- interface: discount-approval.ts helpers and request/decision functions
- external: 
- parameterise: Threshold source and approver roles.
- evidence: discount-approval.test.ts; src/modules/finance has 9 test files and 119 cases.

## getfit / pos-inventory-stock-ledger  [platform]  reuse=3 maturity=4 coupling=high effort=L
- name: POS sales and stock ledger
- paths: src/modules/inventory/ledger.ts, src/modules/inventory/pos.ts, src/modules/inventory/cart.ts, src/modules/inventory/stock.ts, src/modules/inventory/product.ts, src/modules/inventory/receipt.ts, src/lib/sale.ts
- summary: Stock level is the sum of append-only stock movements; sale numbering and GST backed out of MRP using allocate().
- interface: ledger, cart, pos, stock
- external: 
- parameterise: Product model; the movements-as-ledger idea is the reusable core.
- evidence: 4 test files and 51 cases; e2e/inventory.spec.ts (one test read shared stock and flaked once).

## getfit / class-scheduling-waitlist  [platform]  reuse=3 maturity=4 coupling=high effort=L
- name: Class templates, bookings and waitlist
- paths: src/modules/scheduling/classes.ts, src/modules/scheduling/booking.ts, src/modules/scheduling/calendar.ts, src/modules/scheduling/manage.ts, src/modules/scheduling/appointments.ts, src/modules/scheduling/candidates.ts
- summary: Templates are materialised into sessions idempotently; credits are taken at waitlist join (not promotion) so promotion cannot fail halfway; positions are compacted; a cancelled booking keeps its number as a demand signal.
- interface: classes.ts, booking.ts
- external: 
- parameterise: Session and credit model.
- evidence: 6 test files and 68 cases.

## harness / job-dag-stepper-timeline  [experience]  reuse=3 maturity=4 coupling=high effort=L
- name: Job detail views (DAG graph, progression stepper, timeline, task log)
- paths: src/features/job/, src/features/timeline/, tests/pages/progression-stepper.test.ts, tests/pages/timeline.test.ts
- summary: SVG DAG graph, progression stepper with keyboard scrubbing, timeline lanes with drag-to-hold, xterm task log, follow-up chips, Timeline/DAG segmented switch.
- interface: JobPage, DagGraph, JobProgressionStepper, Timeline lanes
- external: @xterm/xterm 6
- parameterise: DagGraph and stepper are generic workflow visualisers once the Job type is abstracted.
- evidence: progression-stepper and timeline tests; job.css is 1444 lines

## harness / explain-why-drawer  [experience]  reuse=3 maturity=4 coupling=medium effort=S
- name: Explainability drawer ('Why?')
- paths: src/features/explain/, src/components/ui/Charts.tsx
- summary: Drawer that shows signed factor bars for any automated decision so the user sees why a choice was made.
- interface: ExplainDrawer, explain.ts model, FactorBars
- external: 
- parameterise: Replace router-specific factors with a generic {label, weight, note} list.
- evidence: tests/shell/dag-explain.test.ts

## isw / offline-first-scanner-ui  [experience]  reuse=3 maturity=4 coupling=high effort=L
- name: Offline-first QR scanner UI
- paths: apps/web/components/delegates/scanner-client.tsx, apps/web/components/delegates/scan-db.ts, apps/web/components/delegates/qr-detector.ts, apps/web/public/sw.js, apps/web/public/scanner-decoder
- summary: Camera scanner for door staff: IndexedDB queue and roster download, service-worker offline shell, haptic patterns via navigator.vibrate, aria-live result banner with states SUCCESS (green), DUPLICATE (gold), NOT_FOUND (red), LOCKED, TICKET_VOID, optimistic 'Scanned, syncing' and 'Saved on this device' messages, role=alert for not-saved.
- interface: <ScannerClient .../>; scan-db.ts IndexedDB queue
- external: IndexedDB, service worker, navigator.vibrate, BarcodeDetector (native) with barcode-detector / zxing-wasm ponyfill served from public/scanner-decoder
- parameterise: Ticket and roster model; banner state set is reusable on its own.
- evidence: 1616-line client; shots/scanner-states.png renders the banner states from the real classes.

## nitksaa / submission-intake-review-queue  [platform]  reuse=3 maturity=4 coupling=high effort=L
- name: Public intake to review queue to decision to notify workflow
- paths: src/lib/submissions/, src/server/actions/submissions.ts, src/app/(app)/queue/, src/components/queue/, tests/unit/queue/, tests/unit/submissions/, tests/e2e/acceptance/decisions.spec.ts
- summary: Content moderation pipeline: login-free submission with reference code and consent, dedupe by normalised headline trigram, assignment, SLA warn and overdue flagging (submission_sla_days 5, submission_warn_days 3), second-reviewer rule for sensitive types, chapter-scope approval, decision with outbox notification to the submitter, info-request link. Pattern generalises to any 'inbound item reviewed by staff' app.
- interface: createSubmission, transitionSubmission, queries/filters, overdue digest job.
- external: 
- parameterise: Heavily NITK/news specific; reuse the skeleton via the state-machine, outbox and token modules rather than copying this directory.
- evidence: tests/unit/queue (10), submissions (9), merge-review; e2e decisions spec.

## tcktng / reserved-seating-engine  [platform]  reuse=3 maturity=4 coupling=high effort=L
- name: Reserved seating engine with lock ordering and database-level invariants
- paths: src/lib/seating/, src/components/seating/, src/lib/seat-guards.ts, src/lib/seating-status.ts, src/lib/reseat.ts, src/lib/venue-floorplans.ts, src/lib/organizer-seating.ts, src/app/dev/seating-kit/, prisma/migrations/20260926000014_reserved_seating
- summary: About 32 server files plus a pure isomorphic client kit: one writer for seat state, a global lock order, holds with 10/15/30 minute timing, a layout document (SeatLayoutV1) with floorplan editor, DB triggers/CHECKs/partial unique indexes that make oversell impossible, and an invariant auditor job.
- interface: seating/index.ts barrel; holds.ts, sell.ts, release.ts, checkout.ts, counters.ts, invariants.ts (checkSeatInvariants, SeatCounterCheck), locks.ts (lockUserCart advisory lock, lockHolds, lockSeats), tx.ts (SEAT_TX, withSeatTxRetry, setBuyerLockTimeout 3 s) (more: platform.md)
- external: RESERVED_SEATING_ENABLED, SEAT_HOLD_SELECT_MINUTES, SEAT_HOLD_PAY_MINUTES, SEAT_HOLD_CAP_MINUTES
- parameterise: Reusable for any reservable-slot product (seats, tables, rooms, bookable resources). The ticketing coupling is in sell.ts/checkout.ts and the Order/Ticket joins.
- evidence: Suites test-seat-constraints, test-seat-guards, test-seat-holds, test-seat-layout, test-seat-lifecycle (more: platform.md)

## tcktng / seat-map-kit  [experience]  reuse=3 maturity=4 coupling=high effort=L
- name: Reserved-seating canvas kit
- paths: src/components/seating/SeatCanvas.tsx, src/components/seating/usePanZoom.ts, src/components/seating/useSeatAvailability.ts, src/components/seating/pick.ts, src/components/seating/model.ts, src/components/seating/SeatLegend.tsx, src/components/seating/SeatIcons.tsx, src/components/seating/tierPalette.ts, src/app/events/[slug]/seating/SeatPicker.tsx, src/app/globals.css
- summary: Pan/zoom seat grid (44px pitch, 36px seat, zoom bands far/overview/select), modes buy/door/live/preview, role=grid with roving tabindex, state glyphs, hatching and spoken labels so state is never colour alone (A available, M held for you, O waitlist offer, H in someone's cart, S sold, B blocked, L loading), ETag polling with backoff, perf budgets. CSS in globals.css lines 371-481.
- interface: <SeatCanvas mode seats ...>, usePanZoom, useSeatAvailability.
- external: 
- parameterise: Useful for any seat, table or slot grid after removing event nouns.
- evidence: Full UX spec docs/reserved-seating/ux-buyer.md with keyboard map and budgets.

## tcktng / lineup-schedule-grid  [experience]  reuse=3 maturity=4 coupling=high effort=M
- name: Festival lineup schedule grid
- paths: src/app/events/[slug]/LineupSchedule.tsx, src/app/events/[slug]/LineupPoster.tsx
- summary: Day tabs, time grid (HOUR_PX 76), per-stage colours, starred sets in localStorage (en:lineup-stars:<eventId>), clash detection, ICS export.
- interface: <LineupSchedule event />
- external: localStorage
- parameterise: Generic timetable if domain nouns removed.
- evidence: Screens in shots-out/lineup.

## tcktng / door-pass-ticket-ui  [experience]  reuse=3 maturity=4 coupling=high effort=M
- name: Ticket, door pass and QR sheet
- paths: src/app/account/tickets/TicketQRSheet.tsx, src/app/account/tickets/TicketPoster.tsx, src/app/account/tickets/EventCountdown.tsx, src/app/account/tickets/WalletButtons.tsx
- summary: QR sheet with status chips (good #d1fae5/#065f46, info #dbeafe/#1e3a8a, warn #fef3c7/#78350f, bad #fee2e2/#7f1d1d, muted #e5e7eb/#374151), poster, countdown and wallet buttons; solid white QR panel is never inverted.
- interface: <TicketQRSheet ticket />
- external: qrcode, passkit-generator
- parameterise: Domain nouns.
- evidence: Offline pass in offline.html mirrors it.

## vep / restricted-audience-escalation-sla  [platform]  reuse=3 maturity=4 coupling=high effort=M
- name: Sensitive-signal escalation with SLA, role-gated reads and structural exclusions
- paths: apps/api/src/modules/wellness/escalation.ts, apps/ai-gateway/gateway/wellness.py, packages/db/src/schema/wellness.ts, apps/api/test/wellness.test.ts
- summary: A recall-tuned classifier (regex, English and Kannada, threshold 0.5) piggybacks on each model call; raiseDistressFlag notifies counsellors, the assigned mentor and the student with helpline numbers and never the parent (no code path exists, a structural invariant); runSlaWorker escalates after 24h to the principal; readFlagsForStudent is role-gated and audited with a reasonCode; only raised when the wellness consent exists.
- interface: raiseDistressFlag, runSlaWorker, readFlagsForStudent; classify_distress()
- external: 
- parameterise: Signal classifier, recipient roles, helpline directory (Tele-MANAS 14416, KIRAN 1800-599-0019), SLA duration, which audiences are structurally excluded.
- evidence: wellness.test.ts; kill switch wellness_detection

## getfit / membership-lifecycle-state-machine  [platform]  reuse=2 maturity=5 coupling=high effort=L
- name: Membership lifecycle state machine and enrolment
- paths: src/modules/membership/stateMachine.ts, src/modules/membership/enrolment.ts, src/modules/membership/grouping.ts, src/modules/membership/lifecycle.ts, src/modules/membership/freeze.ts, src/modules/membership/grace.ts, src/modules/membership/cancel.ts, src/modules/membership/renewal.ts
- summary: LEGAL_TRANSITIONS table: activation needs a waiver and PAR-Q, lapse needs a lapse kind, and lapsed to active is absent so it goes through won_back. Plus enrolment, freeze, grace, cancel and renewal flows.
- interface: LEGAL_TRANSITIONS and transition guard
- external: 
- parameterise: States and guards; the explicit transition table is the reusable idea.
- evidence: 25 test files and 303 cases in src/modules/membership; only stateMachine, enrolment and grouping were read in depth.

## edubuddy / household-person-enrolment-model  [platform]  reuse=3 maturity=3 coupling=medium effort=M
- name: Household (family) graph with persons and per-period enrolments
- paths: src/db/schema/core.ts, src/server/students/queries.ts
- summary: families as the account object, persons (student, guardian, staff) separate from per-year enrolments, family_members with relation and account-holder flags, plus read models familyGraph, sectionRoster, schoolHeadcount, classStrength and apaarCoverage.
- interface: tables families, persons, family_members, enrolments, staff; familyGraph, sectionRoster, schoolHeadcount, classStrength, apaarCoverage.
- external: 
- parameterise: Generic household and participation-per-period pattern; add tenant scoping to the queries.
- evidence: Used by the seed, fixtures and dashboard. familyGraph takes a bare id with no tenant or permission check.

## getfit / lead-crm-followups  [platform]  reuse=3 maturity=3 coupling=high effort=M
- name: Enquiries, leads and follow-up tasks
- paths: src/modules/enquiries/leads.ts, src/modules/enquiries/followups.ts, src/modules/enquiries/duplicates.ts, src/modules/enquiries/timeline.ts, src/modules/enquiries/calls.ts, src/modules/enquiries/messages.ts, src/modules/enquiries/schemas.ts, src/modules/enquiries/list.ts, src/modules/enquiries/export.ts
- summary: Lead capture, duplicate detection that never merges on a phone match alone (phones are shared and recycled), follow-ups, timeline and calls.
- interface: leads, followups, duplicates
- external: 
- parameterise: Stages and lead sources.
- evidence: 9 test files and 75 cases; only headers read.

## getfit / daily-checklist  [platform]  reuse=3 maturity=3 coupling=medium effort=S
- name: Daily opening/closing checklist with ticks
- paths: src/modules/checklist/checklist.ts, src/modules/checklist/limits.ts
- summary: Per-branch recurring checklist with per-day ticks stored in checklistTicks.
- interface: checklist.ts
- external: 
- parameterise: Item templates and cadence.
- evidence: 1 test file and 15 cases; src/server/views/checklist.ts and checklist.test.ts.

## getfit / checklist-board  [experience]  reuse=3 maturity=3 coupling=medium effort=M
- name: Checklist board and opening checklist card
- paths: src/components/checklist/ChecklistBoard.tsx, src/components/dashboard/OpeningChecklistCard.tsx
- summary: Task-list pattern with who/when completion that can be repurposed for any shift or SOP checklist.
- interface: 
- external: 
- parameterise: 
- evidence: 

## getfit / inbox-thread-list  [experience]  reuse=3 maturity=3 coupling=high effort=M
- name: Inbox: conversation list and thread view
- paths: src/components/inbox/ConversationList.tsx, src/components/inbox/Thread.tsx
- summary: Two-pane message UI: conversation list plus thread view; sampled by heading only.
- interface: 
- external: 
- parameterise: Message model and channel adapters.
- evidence: 

## isw / club-membership-app  [platform]  reuse=3 maturity=3 coupling=high effort=L
- name: Member app: join, renew, card, partner desk, offers (membership subscription pattern)
- paths: apps/club/app, apps/club/src, apps/club/e2e, apps/web/app/(dashboard)/club, apps/web/components/club, apps/web/lib/api/membership-payment.ts, apps/web/lib/services/membership-aging.ts, apps/web/lib/services/renewal-reminders.ts
- summary: Separate app (ADR 0004) for paid memberships: tiers and pricing, join and renew flows with gateway verification, append-only MembershipEvent, member card with wallet passes, partner desk without accounts, offers and redemptions, notification centre, directory opt-in, legal pages, data deletion request.
- interface: Routes under apps/club/app; membership API on the web app.
- external: CLUB_BASE_URL, NEXT_PUBLIC_CLUB_URL, OIDC_CLUB_*, payment gateway and wallet variables
- parameterise: Tier model and benefit types as data; only the subscription-plus-card skeleton is generic.
- evidence: 16 apps/club e2e specs plus gateway, signin, wallet and prod projects; docs/club-member-card.md.

## isw / member-card-face  [experience]  reuse=3 maturity=3 coupling=high effort=M
- name: Member card face (QR, standing pills)
- paths: apps/club/src/components/card/card-face.tsx, apps/club/src/components/home/member-card.tsx, apps/club/app/card/page.tsx
- summary: Membership card with QR and standing pills (ACTIVE green, PAST_DUE gold, ENDED); the marketing version is rebuilt in CSS with container-query units (.mcard in apps/club/app/globals.css) and a 'Sample card.' caption.
- interface: <CardFace card verifyUrl/> (async server component)
- external: qrcode
- parameterise: Fields and brand.
- evidence: member-card.spec.ts.

## isw / pipeline-board-optimistic-move  [experience]  reuse=3 maturity=3 coupling=high effort=M
- name: Pipeline board with optimistic stage move and rollback
- paths: apps/web/components/sponsorship/pipeline-board.tsx, apps/web/components/sponsorship/deal-quick-view-sheet.tsx
- summary: Kanban of deals: optimistic move, rollback with toast on server failure, confirm dialogs for SIGN and LOST, per-currency column totals that never blend currencies, owner filter kept in the URL via history.replaceState, card opens a right Sheet quick view.
- interface: <PipelineBoard .../>; OwnerFilter
- external: @isw/ui kanban
- parameterise: Stages and card fields.
- evidence: Implements PRD 'optimistic UI with honest failure' and 'no modal stacking'.

## mrko / public-proposal-viewer  [experience]  reuse=3 maturity=3 coupling=high effort=M
- name: Public proposal viewer with accept/decline
- paths: agency-os/src/app/(viewer)/p/[token]/page.tsx, agency-os/src/app/(viewer)/p/[token]/respond-buttons.tsx, agency-os/src/app/(viewer)/layout.tsx
- summary: Token-addressed server page (force-dynamic, tracks views): gradient hero (#1e1b4b to #4f46e5 to #7c3aed), research findings with ScoreBadge, approach, services with outcomes, investment summary, About with hard-coded stats, next steps 01-04, CTA, plus Accept/Decline buttons with two-step confirm and result states.
- interface: 
- external: 
- parameterise: Replace hard-coded stats (10+ Years, 25+ Team, 400+ Clients, 50+ Industries) with AgencyProfile fields; SERVICE_GROUPS is duplicated with the proposal preview; inline rgba styles to tokens.
- evidence: Source-read only.

## nitksaa / identity-resolution-dedupe  [platform]  reuse=3 maturity=3 coupling=high effort=L
- name: Probabilistic identity resolution: blocking, token scorer, merge and unmerge snapshots
- paths: src/lib/identity/score.ts, src/lib/identity/blocking.ts, src/lib/identity/normalise.ts, src/lib/identity/roll-number.ts, src/lib/identity/merge.ts, src/lib/identity/reconcile.ts, src/lib/identity/duplicate-lookup.ts, src/lib/identity/index.ts, evals/golden/merge-pairs.json, tests/unit/identity/
- summary: In-process TypeScript scorer (Splink was dropped to keep a single container) with blocking on (batch year, branch), thresholds auto-merge 0.92 / review 0.75, evidence floors and caps, merge_log snapshots enabling unmerge that restores a field only if the merge's own value still stands, suppression and contact-point carry-over. Weights hand-tuned on a 200-pair golden set.
- interface: scorePair(a, b, tf), normaliseName, parseRollNumber/normaliseRollNumber, mergeRecords/unmerge, AUTO_MERGE_THRESHOLD, REVIEW_THRESHOLD.
- external: pg_trgm, fuzzystrmatch, unaccent
- parameterise: Name tokens, roll number and branch are NITK-specific; the pipeline shape (normalise, block, score, three-band decision, reversible merge log) generalises to any people or company master data.
- evidence: tests/unit/identity (11 files), merge-pairs golden set. Open defects D13 (hard non-match on differing roll numbers) and D14; name-only pairs produced false positives in the golden set.

## tcktng / claimable-venue-artist-pages  [platform]  reuse=3 maturity=3 coupling=high effort=L
- name: Claimable public profile pages with moderation, enquiries and follows
- paths: src/lib/venues.ts, src/lib/artists.ts, src/lib/page-claims.ts, src/lib/page-enquiries.ts, src/lib/page-follow.ts, src/lib/page-profile.ts, src/lib/page-self-serve.ts, src/lib/page-details.ts, src/lib/page-links.ts
- summary: Directory-style public pages (venues, artists) that can be added by users, claimed by the owner, reviewed by an admin, followed and sent enquiries, with PageStatus moderation and release-on-account-deletion rules.
- interface: Models Venue, Artist, VenueFollow, ArtistFollow, PageFollowAlert, PageEnquiry, ListingClaim; PageStatus enum; routes under src/app/venues, artists, claim (more: platform.md)
- external: 
- parameterise: Generic 'claimable directory entity' with status moderation queue.
- evidence: Suites test-pages-profiles (107 checks), test-venues-artists, test-claim-tiers, test-unlisted-page (more: platform.md)

## vep / attendance-qr-geofence  [platform]  reuse=3 maturity=3 coupling=high effort=M
- name: QR-nonce and geofenced attendance sessions with outbox sync
- paths: apps/api/src/modules/maestro/attendance.ts, apps/api/test/attendance.test.ts
- summary: Rotating QR nonce, haversine geofence, enrolment check, closeSession with attendance threshold 0.75, outbox topic erp.attendance_sync keyed attendance:<sessionId>, event publish and consent-gated guardian notices. closeSession performs several sequential writes outside a transaction despite comments saying same transaction, and loops notifications one by one.
- interface: openSession, markSelf, closeSession, makeErpSyncHandler, AttendanceError, ATTENDANCE_WARNING_THRESHOLD; routes POST /api/attendance/session, POST /api/attendance/mark, POST /api/attendance/session/:id/close, GET /api/attendance/session/:id
- external: 
- parameterise: Geofence radius and coordinates, threshold, nonce rotation; wrap closeSession in one transaction.
- evidence: attendance.test.ts

## web-design / woocommerce-dark-overrides-and-cart-drawer  [experience]  reuse=3 maturity=3 coupling=medium effort=M
- name: WooCommerce dark overrides and AJAX mini-cart drawer
- paths: websites/brev-theme/src/input.css, websites/brev-theme/woocommerce/archive-product.php, websites/brev-theme/woocommerce/content-single-product.php, websites/brev-theme/page-checkout.php, websites/brev-theme/js/animations.js
- summary: Dark restyle of checkout, shop_table and payment box, slide-out mini-cart with WooCommerce fragments (brevAddToCart, brev_remove_cart_item, brev_update_cart_quantity), mood configurator and occasion tabs.
- interface: AJAX actions brev_remove_cart_item and brev_update_cart_quantity; cart badge; fragments.
- external: WooCommerce
- parameterise: 
- evidence: Heavy !important overrides; not tested against a WooCommerce update.

## web-design / shopify-os2-luxury-saree-theme  [experience]  reuse=3 maturity=3 coupling=medium effort=L
- name: Shopify OS 2.0 luxury storefront theme (HOR)
- paths: websites/HOR/layout/theme.liquid, websites/HOR/sections, websites/HOR/snippets, websites/HOR/templates, websites/HOR/config/settings_schema.json, websites/HOR/locales/en.default.json, websites/HOR/assets/theme.css, websites/HOR/assets/theme.js, websites/HOR/package_theme.py
- summary: 14 sections, 9 snippets, 5 JSON templates; product card, cart drawer with free-shipping bar, blouse customizer drawer, currency selector, macro zoom lens, sticky purchase bar, salon appointment modal, WhatsApp, 5 static preview pages.
- interface: Shopify theme structure; settings_schema; IIFE theme.js.
- external: Shopify OS 2.0
- parameterise: Settings to CSS variables, remove saree-specific copy, i18n strings.
- evidence: 4064-line CSS and 1038-line JS; settings not wired; brand name inconsistent (House of Raas versus House of Royals); one emoji.

## clinicos / appointment-slot-scheduler  [platform]  reuse=4 maturity=2 coupling=medium effort=M
- name: Appointment slot scheduler
- paths: backend/src/services/appointments.js, backend/src/routes/appointments.js, backend/migrations/003_patients_scheduling.sql, backend/migrations/017_fix_appointment_status_constraint.sql
- summary: Doctor schedules, leaves, slot generation and booking with status lifecycle; booking race and incomplete availability rules.
- interface: getAvailableSlots, createAppointment, appointment routes.
- external: date-fns
- parameterise: Resource and slot length; unique index or advisory lock; one status vocabulary.
- evidence: FOR UPDATE locks nothing when no rows match, no unique slot index, leaves and max_patients ignored, booked_by UUID versus string; test-public-booking.js misses it.

## content-machine / content-generation-pipeline  [platform]  reuse=2 maturity=4 coupling=high effort=L
- name: Brand-true content generation pipeline
- paths: tools/lib_generate.py, tools/lib_hooks.py, tools/lib_hook_judge.py, tools/lib_psychology.py, tools/lib_viral_templates.py, tools/lib_content_dna.py, tools/lib_winning_posts.py, tools/lib_repurposer.py, tools/lib_playbook.py, tools/platform_router.py, tools/calendar_engine.py, tools/auto_cycle.py, tools/compile_brain.py, tools/content_brain.json, tools/knowledge
- summary: Brand block, winning examples, hook tournament, psychology and viral templates, structured JSON draft, humanise, platform format, critic with one repair, honesty check, audience read. The compiled content brain (compile_brain.py from tools/knowledge/*.md into content_brain.json) is the knowledge base. Domain-specific; valuable as a worked example of a multi-stage LLM pipeline with gates.
- interface: lib_generate entry points called by studio and auto_cycle; platform_router and calendar_engine for per-platform rules and slots.
- external: lib_llm, lib_memory, lib_playbook
- parameterise: Everything: brand block, platform specs, psychology and template libraries.
- evidence: Tests: test_hook, test_hook_judge, test_hook_learning, test_psychology_intent_wiring, test_playbook_score_folding, test_content_platforms_wiring, test_auto_cycle_concept_gate, test_auto_cycle_escalation, test_auto_cycle_topic_wiring. Gotchas: architecture/01,02,03,05 and content_cycle.md describe t…

## evntx / procurement-rfq-po  [platform]  reuse=2 maturity=4 coupling=high effort=L
- name: Procurement: RFQ, vendor quotes and purchase orders
- paths: packages/core/src/procurement, packages/db/src/schema/procurement.ts, apps/web/src/server/routers/procurement.ts, apps/web/src/server/procurement.ts
- summary: RFQs sent to vendors by magic link, quote comparison, PO issue and amendment with ledger commitment postings and PDF.
- interface: procurement services and router.
- external: magic-link, ledger, pdf
- parameterise: Item model.
- evidence: procurement.test.ts, procurement.spec.ts; docs/modules/procurement.md.

## evntx / bills-capture-tds-validation  [platform]  reuse=2 maturity=4 coupling=high effort=L
- name: Vendor bills: capture, validations, approval and TDS ledger
- paths: packages/core/src/billing, packages/core/src/tds, packages/core/src/payables, packages/core/src/advances
- summary: Bill capture (including quick phone capture), rule-driven validations, approval, TDS and GST posting and a TDS deposit register with reminders.
- interface: billing services, bills router, tds.depositReminder job.
- external: tax engine, ledger, storage
- parameterise: Validation rule set.
- evidence: billing.test.ts, bills.spec.ts; docs/modules/bills.md.

## evntx / event-pnl-close-reconciliation  [platform]  reuse=2 maturity=4 coupling=high effort=L
- name: Event budget, P&L, sign-off, close and reconciliation
- paths: packages/core/src/events, packages/core/src/pnl, packages/core/src/close, packages/core/src/milestones
- summary: Per-event budget versus actual from the ledger projection, P&L sign-off (append-only), close with period lock, milestone overdue job, bank reconciliation and audit pack job.
- interface: events and close services, events.auditPack and events.milestonesOverdue jobs.
- external: ledger, jobs runtime
- parameterise: Event concept becomes the project or job entity of the new app.
- evidence: events-close.test.ts, events-modules.test.ts, events.spec.ts; docs/modules/events.md.

## getfit / door-access-decision-engine  [platform]  reuse=2 maturity=4 coupling=high effort=L
- name: Door access policy, desk reasons, kiosk and occupancy
- paths: src/modules/access/policy.ts, src/modules/access/attendance.ts, src/modules/access/desk.ts, src/modules/access/deskReasons.ts, src/modules/access/reach.ts, src/modules/access/kiosk.ts, src/modules/access/kioskAdmin.ts, src/modules/access/occupancy.ts, src/modules/access/biometrics.ts, src/modules/access/enrolment.ts, src/modules/access/checkinList.ts
- summary: decideAccess() and the surrounding gym-specific desk, kiosk and occupancy logic (policy.ts, desk reasons, biometrics enrolment, check-in list).
- interface: decideAccess, desk and kiosk helpers
- external: 
- parameterise: Only the decision-table pattern is reusable.
- evidence: 17 test files and 236 cases in src/modules/access.

## getfit / cash-close-pnl-budgets  [platform]  reuse=2 maturity=4 coupling=high effort=M
- name: Till cash close, P&L and budgets
- paths: src/modules/finance/cash-close.ts, src/modules/finance/cash-count.ts, src/modules/finance/pnl.ts, src/modules/finance/budget.ts, src/modules/finance/ledger.ts, src/modules/finance/collections.ts, src/modules/finance/expense.ts
- summary: End-of-day cash count and close, profit and loss and budgets for a gym.
- interface: cash-close, pnl and budget builders
- external: 
- parameterise: Heavily domain-bound.
- evidence: 9 test files and 119 cases in src/modules/finance.

## gmblr / odds-and-place-probability-math  [platform]  reuse=2 maturity=4 coupling=low effort=S
- name: Odds margin removal and Plackett-Luce place marginals (stdlib)
- paths: engine/probability.py, engine/tests/test_probability.py
- summary: Stable softmax/log-softmax, proportional, power and Shin (Jullien-Salanie closed form) overround removal, Harville/Lo-Bacon-Shone top-K marginals, log-linear pooling and ensemble sensitivity, all with strict input validation and explicit 'not a validated model' docstrings.
- interface: softmax, log_softmax, market_baseline, power_baseline, shin_baseline, shin_insider_fraction, overround, top_k_marginals(win, k<=3), discounted_top_k_marginals, log_linear_pool, sensitivity
- external: stdlib only
- parameterise: Only useful to odds/betting or choice-model apps; keep as a stdlib math module.
- evidence: 36 tests with enumerated examples; used by the API board, book archiving and walk-forward; Harville place chances kept after fitted discounts underperformed.

## gmblr / quote-eligibility-gate  [platform]  reuse=2 maturity=4 coupling=high effort=S
- name: Reason-coded eligibility gate with TTL (stale/wrong-race/offline quote rejection)
- paths: src/domain.ts, src/domain.test.ts
- summary: A pure function returns the first blocking reason (OFFLINE, WRONG_RACE, RACE_STARTED, STATUS_UNCONFIRMED, FIELD_CHANGED, RUNNER_WITHDRAWN, QUOTE_UNCONFIRMED, CAPTURE_TIME_INVALID, QUOTE_STALE, PLACE_TERMS_UNKNOWN) or null, with a TTL of 60 s within 5 minutes of the start and 180 s otherwise, mirroring the API's version checks.
- interface: eligibility(quote, context): string / null; activeRace(races)
- external: none
- parameterise: Generalise to a configurable ordered rule list producing reason codes; reusable for any time-sensitive quote, offer or reservation.
- evidence: Covered by 11 Vitest cases with boundary tests; used only by the demo's practice flow.

## gmblr / race-card-composite-runner-list  [experience]  reuse=2 maturity=4 coupling=high effort=L
- name: Race card composite with responsive runner rows
- paths: src/ResearchView.tsx:1258-1794, src/research.css:561-608, src/research.css:786-809, src/research.css:1282-1305
- summary: 540-line composite: heading + actions, speech status, overdue/no-result notes, forecast note, place-terms select, runner labels row, runner list with chance columns (win/place, 'N in 100', market restatement), per-runner details and history, quote check, evidence dl, footer. Layout trick: on phones/landscape the numeric columns drop under the name so long names keep the row width.
- interface: <RaceCard race forecast book observedAt connection expert .../>
- external: 
- parameterise: Not for reuse as-is; harvest the responsive 'name + metric columns' row and the evidence/footer slots.
- evidence: Core desk component; most tested surface in verify-research.mjs (1,490 lines).

## harness / world-isometric-city  [experience]  reuse=2 maturity=4 coupling=high effort=L
- name: Pixi.js procedural isometric city
- paths: src/world/, src/app/CityPage.tsx, world-dev.html, docs/city-style-reference.png
- summary: 57 files, about 18k lines: Pixi v8 renderer with palette, camera, iso math, sky and day cycle, traffic, buildings and signs; pure scene model (buildScene); software-GL detection (MSAA off, 4 batch slots); hidden accessible building list; no-WebGL fallback; dev harness.
- interface: WorldView, buildScene, WorldRenderer
- external: pixi.js 8.21
- parameterise: Visual metaphor is product-specific; extract the renderer scaffold, camera and software-GL guard only.
- evidence: tests/world (scene, roads, render, inspector, input); perf notes on software GL in repo

## harness / capacity-quota-rail  [experience]  reuse=2 maturity=4 coupling=high effort=M
- name: Capacity reservoirs and quota rail
- paths: src/features/capacity/, tests/pages/capacity.test.ts, tests/pages/usage-model.test.ts
- summary: Right-hand quota rail, reservoirs, usage panel and chart, observation form; shows capacity with explicit confidence.
- interface: QuotaRail, UsagePanel, UsageChart, ObservationForm
- external: 
- parameterise: Pattern reusable for any metered-resource dashboard; model is AI-provider specific.
- evidence: capacity and usage-model tests

## nitksaa / side-by-side-compare-and-evidence  [experience]  reuse=4 maturity=2 coupling=high effort=M
- name: Pair compare with evidence lists
- paths: src/components/merge-review/pair-compare.tsx, src/components/merge-review/compare.ts, src/components/merge-review/contact-compare.tsx, src/components/merge-review/score-panel.tsx, src/components/merge-review/candidate-table.tsx, src/components/merge-review/origin-panel.tsx
- summary: Compare two records field by field with evidence lists towards, against and neutral beside a score and a threshold scale. Domain-heavy but the layout generalises to any review of two candidates.
- interface: 
- external: 
- parameterise: 
- evidence: tests/unit/merge-review/screen.test.tsx, compare.test.ts

## stridez / dataviz-racing-exhibits  [experience]  reuse=2 maturity=4 coupling=high effort=L
- name: Racing exhibits: SplitsMatrix, DrawFan, CompareSheet and compare mode
- paths: src/components/dataviz/splits-matrix.tsx, src/components/dataviz/draw-fan.tsx, src/components/dataviz/compare-sheet.tsx, src/components/racing/card/compare-mode.tsx, src/components/racing/card/compare-surface.tsx, tests/dataviz/splits-matrix.test.tsx, tests/dataviz/draw-fan.test.tsx, tests/dataviz/compare-sheet.test.tsx
- summary: SplitsMatrix is a heat table with four printed heat levels so colour never carries meaning alone (generic heat-matrix pattern); DrawFan plots barrier performance around a mini track and refuses to shade below 30 runs; CompareSheet lays out 2 to 4 runners side by side, keeps premium rows present but marked absent; compare mode is a React context with COMPARE_MIN 2 and COMPARE_MAX 4.
- interface: SplitsMatrix, DrawFan, CompareSheet, CompareProvider.
- external: 
- parameterise: Use as worked examples; the heat matrix and the compare-N-entities sheet transfer with renamed props.
- evidence: Three component tests.

## stridez / silks-engine  [experience]  reuse=2 maturity=4 coupling=high effort=L
- name: Procedural owner-silks SVG engine
- paths: src/lib/silks/, src/components/silks/Silk.tsx, tests/silks/, tests/components/silk.test.tsx
- summary: Parses racing-colour text ("old gold, cerise sleeves") into a spec and renders a jacket or cap SVG at three detail levels, with outline logic from measured luminance, monogram fallback when unparseable, and snapshot tests. 1645 lines in the library.
- interface: parseSilks, renderSilkSvg, Silk({spec,size,variant}), silkInitials.
- external: 
- parameterise: The idea (procedural identity glyph with a monogram fallback) generalises to avatars and team badges; the parser is racing-specific.
- evidence: Parser, render and palette tests plus snapshots.

## stridez / racing-domain-atoms-and-cards  [experience]  reuse=2 maturity=4 coupling=high effort=L
- name: Racing domain components: atoms, race card, results, today rail, colours board
- paths: src/components/racing/atoms.tsx, src/components/racing/card/, src/components/racing/results/, src/components/racing/today/, src/components/racing/board/colours-board.tsx, tests/components/racing-atoms.test.tsx, tests/components/colours-board.test.tsx
- summary: About 73 files of domain UI: GoingChip, GradeBadge, FormString, RunnerRow with three tiers, expandable Dossier, results podium and dividends, next-to-post rail with a coarsening countdown (20s, 5s, 1s), 10-minute staggered results reveal, and the one-per-screen dark colours board.
- interface: GoingChip, GradeBadge, RunnerRow, Dossier, OffCountdown, ColoursBoard.
- external: 
- parameterise: Worked examples: expandable row via grid-rows, live countdown with coarsening ticks, one-hero-object rule.
- evidence: Atoms and board tests; tests/surfaces/card, results, today and profile.

## tcktng / checkin-scanner-ui  [experience]  reuse=2 maturity=4 coupling=high effort=L
- name: Door check-in scanner UI
- paths: src/app/organizer/events/[id]/checkin/CheckinScanner.tsx, src/app/organizer/events/[id]/checkin/CameraScanner.tsx, src/app/organizer/events/[id]/checkin/AttendeeList.tsx, src/app/organizer/events/[id]/checkin/ShowQrModal.tsx, src/app/organizer/events/[id]/checkin/BarMode.tsx, src/app/organizer/events/[id]/checkin/useDoorFeedback.ts
- summary: 776-line scanner with camera (jsqr), manual code entry, roster list views, offline queue and retry, haptic/sound feedback, bar mode, forced dark island.
- interface: <CheckinScanner eventId initialTickets ...>
- external: jsqr, getUserMedia
- parameterise: Heavy; reuse the offline-queue and verdict ideas.
- evidence: Logic modules lib/door-queue.ts, door-roster.ts, door-result.ts are pure and covered by scripts/test-door-logic.ts; scripts/test-checkin-flow.ts, test-door-phone.ts and test-door-shift.ts exist.

## web-dashboard / client-portal-live-page  [platform]  reuse=2 maturity=4 coupling=high effort=L
- name: Server-rendered client portal built from live records
- paths: src/clientPortal.js, src/portfolioPage.js, src/sitePreview.js
- summary: A no-script, strict-CSP page per client rendered on request from uptime, work log, issues and invoices so it can never disagree with the dashboard, cached by ttl-version-cache; also the public portfolio and website preview pages.
- interface: buildClientPortal, renderClientPortal, shareMessage, isClientView, hasContact, PORTAL_WINDOW_DAYS
- external: PORTAL_PAGE_TTL_MS, DASHBOARD_PUBLIC_URL
- parameterise: The concept (render a customer status page from live data with honest empty states) is reusable, the content is agency-specific.
- evidence: About 25 smoke titles mention portal.

## cc / content-calendar-planner  [platform]  reuse=3 maturity=2 coupling=high effort=L
- name: Social content calendar planner
- paths: agencyos/src/app/(dashboard)/calendar/page.tsx, agencyos/src/components/calendar/post-editor.tsx, agencyos/src/app/api/calendars/route.ts, agencyos/src/lib/store.ts, agencyos/prisma/schema.prisma
- summary: Monthly calendar per client: Google-Sheet-style list view with inline editing, month grid with click-to-add, post editor modal (type, platform, concept suggestions, photo copy, caption, hashtags, media files, status), share-calendar modal, and the approval workflow. Prisma models SocialMediaCalendar/CalendarPost exist but are unused.
- interface: CalendarPost {id,date,day,type,platform,concept,photoCopy,description,hashtags,status,clientId,mediaFiles?}; PostEditorModal {isOpen,onClose,post,onSave,isNew}
- external: lucide-react, components/ui/modal
- parameterise: Use the Prisma models; platform list from config; posting adapter (see social-publishing-integration-research); month/year from today instead of constants
- evidence: UI-complete on mock data; /api/calendars is an in-memory array; no DB calls for calendars/posts anywhere

## cc / retainer-quota-tracker  [platform]  reuse=3 maturity=2 coupling=high effort=M
- name: Retainer quota vs delivered tracker (with contract terms)
- paths: agencyos/prisma/schema.prisma, agencyos/src/app/api/retainers/route.ts, agencyos/src/app/(dashboard)/retainers/page.tsx, agencyos/src/lib/utils.ts, agencyos/src/lib/store.ts
- summary: RetainerMonth (unique per client+month+year) holds quotas vs delivered per deliverable type (posts, stories, reels, shoots, ad campaigns), five team-role FKs, ad budget/spent, invoice status (NOT_SENT/SENT/PAID/OVERDUE); Contract holds monthly fee, GST, auto-renewal, hike %, notice days and ownership terms. Progress = round(delivered/quota*100); at-risk below 40% (retainers page) and health bands excellent >=85, at_risk <60 (analytics API).
- interface: GET/POST/PATCH /api/retainers (?clientId ?month ?year ?status); calculateProgress(delivered, quota); calculateRetainerDeliverables(posts, clientId, month, year)
- external: @prisma/client
- parameterise: Generalise to 'entitlement period' (subject, period, quota lines JSON, delivered counters, billing status); thresholds from config; derive delivered from published items instead of manual counters
- evidence: API is DB-backed but the retainers page uses mockRetainers and never fetches; only the dashboard reads /api/retainers

## clinicos / rule-based-clinical-safety-engine  [platform]  reuse=2 maturity=3 coupling=high effort=M
- name: Rule-based safety check pattern
- paths: backend/src/routes/ai.js, backend/src/services/encounters.js
- summary: Allergy, drug-drug and drug-food rules with info, warning and critical severity, mirrored in savePrescription; reuse the pattern, not the clinical content.
- interface: POST /api/ai/cdss-check.
- external: 
- parameterise: Rule table plus severity plus override-reason for any domain safety check.
- evidence: scratch/test-medical-safeguards.js exists but is not in the runner list.

## clinicos / doctor-directory-marketplace-ui  [experience]  reuse=3 maturity=2 coupling=high effort=L
- name: Doctor directory and public profile marketplace UI
- paths: frontend/src/pages/patient/DoctorDirectory.jsx, frontend/src/pages/patient/PublicDoctorProfile.jsx
- summary: Searchable provider marketplace: specialty icon/gradient maps, StarRating, DoctorCard, compare deck, filter chips, language filter and instant booking drawer. Fabricates fallback rating 4.8, review count 32, '10+ Yrs Exp', 'Available Today' and satisfaction percent.
- interface: Page components; 2301 and 1711 lines.
- external: react-query hooks
- parameterise: Generic <ProviderCard/>, <FilterBar/> and <CompareDeck/> with real-data-only rendering.
- evidence: Fallbacks verified in DoctorCard; formatDoctorName strips then re-adds Dr.

## clinicos / clinical-calculators-drawer  [experience]  reuse=2 maturity=3 coupling=high effort=M
- name: Clinical calculators drawer
- paths: frontend/src/pages/Encounter.jsx
- summary: CalculatorPanelBody with pediatric mg/kg dosing, eGFR (CKD-EPI 2021), CHA2DS2-VASc, BMI, ASCVD and MAP calculators in a right-hand drawer; UI pattern (tabbed calculators, inputs, result card) is reusable, the formulas are medical-only.
- interface: Drawer component inside Encounter.jsx.
- external: 
- parameterise: Registry of calculators (id, fields, compute, interpret) rendered by a generic drawer.
- evidence: Calculator names read from code; formulas not independently validated in this lens.

## clinicos / lab-reference-range-table  [experience]  reuse=2 maturity=3 coupling=high effort=M
- name: Lab results table with reference and panic ranges
- paths: frontend/src/pages/Labs.jsx
- summary: STANDARD_TESTS config of reference ranges and panic values driving rose highlighting of abnormal results (findings.md lesson 54), plus a print popup for reports.
- interface: Page component with STANDARD_TESTS constant.
- external: 
- parameterise: Generic <ThresholdTable rows ranges tones/> for any measured-value-versus-range table.
- evidence: Config and highlighting logic read; Labs.jsx is 981 lines.

## cohost / amenity-icon-catalog  [experience]  reuse=2 maturity=3 coupling=medium effort=S
- name: Amenity and property-type catalogue with icons
- paths: lib/amenities.ts
- summary: 26 amenities mapped to lucide icons with AMENITY_MAP, plus PROPERTY_TYPES and REVIEW_SOURCES lists.
- interface: AMENITIES, AMENITY_MAP, PROPERTY_TYPES, REVIEW_SOURCES
- external: lucide-react
- parameterise: Replace the catalogue for another vertical; keep the id-to-icon map shape.
- evidence: Imported by four unit tests (guest-stay-directory, host-input-property, properties-new-body, public-booking-rules).

## dd / floor-plan-viewer  [experience]  reuse=3 maturity=2 coupling=medium effort=M
- name: Floor plan viewer (hall tabs, title, full-size link)
- paths: exhibitors.html:279-306, exhibitors.html:347-352 (mapDetails), exhibitors.html:718-733, assets/images/floorplans/*.png
- summary: Header card with four rust/neutral tab buttons (Hall A-D) and a framed viewer: title in Uncut Sans, gold mono 'View Full High-Res' link, image container max-h-[750px] overflow-auto on #0E0E0E with the PNG (1024x576; Hall D 576x1024 portrait).
- interface: mapDetails object; data-map attribute
- external: 
- parameterise: PlanViewer({plans:[{id,image}], hotspots}) with SVG overlay and search linkage.
- evidence: Screenshot 04. Plans are photographs of printed boards, not vector or interactive: no stall hotspots, no search-to-map highlight, labelled 'High-Res' although 1024px. The initial 'View Full High-Res' href is /designdemocracy/assets/images/..., which the vercel.json rewrite maps to /assets/ (destina…

## expenseflow / multi-step-approval-workflow  [platform]  reuse=3 maturity=2 coupling=medium effort=M
- name: Role-based multi-step approval workflow (submit, approve or reject with reason, pay with reference)
- paths: tools/expense_crud.py, bot/handlers/callback_handler.py, app.py
- summary: Status machine submitted -> approved -> paid and submitted -> rejected, driven from inline buttons or REST, with typed rejection reasons and payment references captured through a per-user awaiting state and a notification at every step.
- interface: create_expense, get_expense, update_expense_photo, approve_expense(id, approved_by), reject_expense(id, reason), mark_paid(id, paid_by, ref), list_expenses(status, employee_telegram_id, limit), get_summary_stats; callbacks approve/id, reject/id, paid/id; REST approve, reject, mark-paid. expense_crud.py lines 30-140; callback_handler.py lines 25-147; app.py lines 346-447.
- external: sqlite3, env: DATABASE_PATH
- parameterise: Declarative transition table (state, action, roles, side effects); one transition() used by bot and API; actor ids not names; audit_events table; real resubmission; configurable categories and currency.
- evidence: Live flow; bot callbacks enforce status guards but REST routes do not; actor names are display strings and REST takes actor_name from the request body; resubmission is advertised but unimplemented (reject_expense has resubmission_count+0).

## getfit / leakage-reconciliation  [platform]  reuse=2 maturity=3 coupling=high effort=M
- name: Revenue leakage ledger (billed vs entered)
- paths: src/modules/leakage/ledger.ts, src/modules/leakage/reconcile.ts, src/modules/leakage/quantify.ts, src/modules/leakage/metrics.ts, src/modules/leakage/overrides.ts, src/modules/leakage/proxy.ts
- summary: Reconciles what should have been billed against what was entered; recoverable and at-risk amounts are shown separately and never summed.
- interface: reconcile, quantify, ledger
- external: 
- parameterise: Domain-specific; reuse the never-sum rule.
- evidence: 2 test files and 30 cases.

## getfit / commission-rules-engine  [platform]  reuse=3 maturity=2 coupling=medium effort=M
- name: Declarative versioned commission rules with dry-run simulator
- paths: src/modules/commission/rules.ts, src/modules/commission/evaluate.ts
- summary: Rules as data with versions and a dry-run simulator, evaluated into commission events.
- interface: rules.ts schema, evaluate.ts
- external: 
- parameterise: Rule vocabulary and the event types.
- evidence: Only 10 test cases; commission is under-tested relative to money handled.

## getfit / payroll-engine  [platform]  reuse=2 maturity=3 coupling=high effort=M
- name: Staff payroll computation and runs
- paths: src/modules/payroll/compute.ts, src/modules/payroll/run.ts, src/modules/payroll/attendance.ts, src/modules/payroll/clock.ts, src/modules/payroll/activity.ts, src/modules/payroll/forms.ts
- summary: Computes pay from attendance, clock and activity and records payroll runs. Only the header and tests were skimmed.
- interface: compute.ts, run.ts
- external: 
- parameterise: Pay rules.
- evidence: 5 test files and 69 cases.

## getfit / referral-loyalty-ledger  [platform]  reuse=2 maturity=3 coupling=medium effort=S
- name: Referral rewards and loyalty ledger
- paths: src/modules/referrals/apply.ts, src/modules/referrals/rewards.ts
- summary: Referral reward application and an append-only loyalty ledger.
- interface: apply.ts, rewards.ts
- external: 
- parameterise: Reward rules.
- evidence: 2 test files and 22 cases.

## getfit / dashboard-figures  [platform]  reuse=2 maturity=3 coupling=high effort=M
- name: Dashboard figures, birthdays and expiry lists
- paths: src/modules/dashboard/figures.ts, src/modules/dashboard/birthdays.ts, src/modules/dashboard/expiry.ts, src/modules/dashboard/ist.ts
- summary: Owner dashboard numbers bucketed by IST day.
- interface: figures.ts
- external: 
- parameterise: Figure definitions.
- evidence: 5 test files and 38 cases; e2e/dashboard.spec.ts.

## getfit / pos-terminal  [experience]  reuse=2 maturity=3 coupling=high effort=L
- name: Point-of-sale terminal screen
- paths: src/components/inventory/PosTerminal.tsx
- summary: 1067-line touch-first POS built on cart helpers (cart units, fit-to-shelf, quote). Valuable as a reference for dense touch UI; heavily domain-bound.
- interface: 
- external: 
- parameterise: 
- evidence: 

## getfit / calendar-and-class-board  [experience]  reuse=2 maturity=3 coupling=high effort=L
- name: PT calendar and class board
- paths: src/components/schedule/PtCalendar.tsx, src/components/schedule/ClassBoard.tsx
- summary: Week calendar for personal-training slots and a class board; sampled by heading only, so internals are unverified.
- interface: 
- external: 
- parameterise: 
- evidence: 

## getfit / kiosk-keypad-screen  [experience]  reuse=2 maturity=3 coupling=high effort=M
- name: Front-desk kiosk and poster check-in
- paths: src/components/kiosk/KioskScreen.tsx, src/components/kiosk/PosterCheckin.tsx, src/app/kiosk, src/app/(console)/door/kiosk/poster/page.tsx
- summary: Big-target kiosk keypad and a printable bilingual (English + Hindi) QR poster sized with container query units.
- interface: 
- external: 
- parameterise: 
- evidence: 

## gmblr / as-of-feature-builder-no-leakage  [platform]  reuse=2 maturity=3 coupling=high effort=M
- name: As-of (strictly earlier day) feature builder
- paths: engine/features.py, engine/tests/test_features.py
- summary: Builds per-runner features for a day only from races on strictly earlier days (state updated after the whole day is described), with declared-field vs starters handling so a prospective forecast and a walk-forward score are identical, shrunk jockey/trainer win rates and relative weight/draw/rating/age.
- interface: as_of_features(races, ...); FEATURE_NAMES; Starter, RaceRecord(declared(), scorable, winner)
- external: stdlib only
- parameterise: Keep the day-grouped as-of pattern and 'declared()' view; replace feature definitions per domain.
- evidence: 6 tests, a pinned equality test between publisher and walk-forward probabilities; backtest reviewers recomputed forecasts from data truncated before the day.

## gmblr / race-result-and-form-displays  [experience]  reuse=2 maturity=3 coupling=high effort=M
- name: Result list, form-run timeline and form chips
- paths: src/ResearchView.tsx:678-762, src/research.css:839-898, src/styles.css:1202-1279
- summary: Ordered result block (position column + horse column, notes for withdrawn/no placing/start not recorded, provisional vs official label), last-five-runs timeline tiles with ordinal suffix and winner tint, and 32x34 form chips. Domain-specific but the pattern (rank list with exceptions and a status badge) generalises to leaderboards.
- interface: <ResultBlock race/>, .form-timeline, .form-chips
- external: 
- parameterise: Generalise to <RankedResultList rows status note/>.
- evidence: src/research.test.ts asserts winner wording including the dead-heat case (winnerText, ~line 1071); layout verified by the desk browser suite.

## gmblr / quote-check-calculator-ui  [experience]  reuse=2 maturity=3 coupling=high effort=M
- name: Price-to-chance quote calculator form
- paths: src/ResearchView.tsx:1644-1750, src/App.tsx:1244-1391, src/research.css:609-656, src/domain.ts:49-78
- summary: Form of runner/market/notation/price inputs that derives decimal price, implied chance and exact return per 100 with graceful 'could not be read' messages (aria-invalid + described-by) and a standing 'this is not a recommendation' footnote. A template for any unit-converter or what-if calculator panel.
- interface: .research-quote, .research-quote-form, .research-quote-result
- external: 
- parameterise: Generic <CalculatorPanel inputs outputs disclaimer/>.
- evidence: domain.test.ts and research.test.ts assert parsing and edge cases.

## harness / night-shift-report-overlay  [experience]  reuse=2 maturity=3 coupling=high effort=S
- name: Night Shift completion overlay
- paths: src/features/nightshift/, tests/pages/nightshift.test.ts
- summary: Full-screen 'NIGHT SHIFT COMPLETE / WHILE YOU WERE AWAY' summary with skyline and opaque scrim, built to avoid backdrop blur over the WebGL canvas.
- interface: NightShiftOverlay, reports.ts
- external: 
- parameterise: A generic 'while you were away' digest layout can be lifted; branding is domain.
- evidence: tests/pages/nightshift.test.ts

## harness / design-editor  [experience]  reuse=2 maturity=3 coupling=high effort=L
- name: Layered design editor
- paths: src/features/design/, tests/pages/design-keys.test.ts, tests/pages/quick-tweaks.test.ts
- summary: Layers, inspector and export (PSD/PNG) for creative designs.
- interface: editor, layers, inspector, export
- external: ag-psd
- parameterise: Not examined in depth.
- evidence: design-keys and quick-tweaks tests

## isw / playbook-gates-workflow  [platform]  reuse=2 maturity=3 coupling=high effort=L
- name: Gated playbook tasks with waivers, escalation and lifecycle rules
- paths: apps/web/lib/gates.ts, apps/web/lib/edition-lifecycle-rules.ts, apps/web/lib/format-templates.ts, apps/web/app/(dashboard)/editions, apps/web/app/api/internal/escalate-overdue-tasks
- summary: 30-day city playbook of tasks with gates, waivers, owners by role and T+1/T+3/T+5 escalation; edition lifecycle ANNOUNCE/SELL/LIVE/ARCHIVE; clone from format templates. The gate-with-waiver pattern is reusable; the content is event specific.
- interface: gate evaluation functions, template clone action.
- external: Prisma PlaybookTask, Edition, FormatTemplate
- parameterise: Generic 'checklist with gates and waivers' module for any project-management-style app.
- evidence: edition-confirm-gates.spec.ts, edition-gates-and-edit.spec.ts, edition-lifecycle-rules.spec.ts; PRD section 7.

## isw / awards-jury-audit-pack  [platform]  reuse=2 maturity=3 coupling=high effort=L
- name: Awards nominations, jury scoring (append-only) and audit pack
- paths: apps/web/app/(dashboard)/awards, apps/web/app/api/awards, apps/web/lib/actions/awards.ts, apps/web/lib/queries/awards.ts, apps/web/lib/awards-shared.ts, apps/web/lib/services/jury-people.ts, apps/web/lib/services/nomination-billing.ts
- summary: Nominations, conflict-of-interest, append-only JuryScore, AI integrity check that may only flag, a printable audit pack, unique-index integrity guards. The append-only review-panel pattern generalises to grant or hackathon judging.
- interface: Server actions and pages under /awards.
- external: Prisma Nomination, JuryScore
- parameterise: Rubric as data; panel and round model generic.
- evidence: jury-scoring.spec.ts, awards-scoring-lock.spec.ts, awards-integrity.spec.ts; the preflight checks the awards integrity indexes.

## isw / sponsorship-crm-finance  [platform]  reuse=2 maturity=3 coupling=high effort=L
- name: Sponsorship deals, deliverables, invoices, budget and vendor payments
- paths: apps/web/app/(dashboard)/sponsorship, apps/web/app/(dashboard)/finance, apps/web/app/(dashboard)/vendors, apps/web/lib/actions/deals.ts, apps/web/lib/actions/finance.ts, apps/web/lib/actions/invoices.ts, apps/web/lib/actions/vendors.ts, apps/web/lib/services/deal-routing.ts, apps/web/lib/services/budget-costs.ts, apps/web/lib/services/invoice-overdue.ts, docs/decisions/0010-finance-corrections-and-cost-derivation.md
- summary: Deal pipeline with stages and tiers, deliverables, 40/40/20 invoice schedule with 18 percent GST and export of service, reversal rows instead of edits, WRITTEN_OFF, budget lines with a higher-of derivation, vendor bills and payments, sponsor reports and renewals.
- interface: Server actions and pages under /sponsorship, /finance, /vendors.
- external: Prisma Deal, DealStageHistory, Deliverable, Invoice, Payment, BudgetLine, PurchaseOrder, VendorBill, VendorPayment, RateCard
- parameterise: Reversal-row and append-only corrections pattern is reusable; pipeline stages and tiers are data.
- evidence: Many specs: deal-edit-and-value-guard, sponsorship-deal-signing, invoice-payment-race, vendor-bill-payment, vendor-payment-reversal; ADR 0010 and 0011.

## isw / founder-toolkit-calculators  [experience]  reuse=2 maturity=3 coupling=medium effort=M
- name: Founder toolkit calculators and finders
- paths: apps/site/src/components/toolkit, apps/site/src/content/tools.ts, apps/site/src/content/schemes.ts, apps/site/src/content/dpiit.ts, apps/site/app/toolkit
- summary: Seven public tools (runway, dilution, unit economics, DPIIT checker, scheme finder, readiness scorecard, deck checklist) with a shared Result dl block and NumField, plus a glossary and government-schemes directory with a verified-on date rule.
- interface: tools.tsx exports; Result, NumField
- external: 
- parameterise: India-specific content; the calculator chrome is reusable.
- evidence: founder-resources.spec.ts (7 tools, 390px no horizontal scroll).

## mrko / sales-pipeline-lifecycle  [platform]  reuse=3 maturity=2 coupling=high effort=L
- name: Client lifecycle: proposal to contract to invoice with activity log
- paths: agency-os/src/lib/store.ts, agency-os/src/types/index.ts, agency-os/src/app/(dashboard)/dashboard/clients, agency-os/src/app/(dashboard)/dashboard/proposals, agency-os/src/app/(dashboard)/dashboard/contracts, agency-os/src/app/(dashboard)/dashboard/deliverables, agency-os/src/app/(dashboard)/dashboard/activity
- summary: Stage and status enums for clients, proposals, contracts, deliverables and invoices with store actions convertProposalToContract, generateInvoiceFromContract and addActivity.
- interface: Store actions and types in store.ts and types/index.ts.
- external: zustand
- parameterise: Stage names, status enums, document templates; move to server transactions.
- evidence: Derived writes are local-only and overwritten on sync; enums duplicated in types and UI.

## mrko / lead-intent-scoring  [platform]  reuse=3 maturity=2 coupling=medium effort=M
- name: Intent-signal catalogue and hot/warm lead scoring
- paths: agency-os/src/types/index.ts, agency-os/src/app/(dashboard)/dashboard/leads/page.tsx, agency-os/src/app/api/inbound/scan/route.ts, agency-os/src/app/api/intent-webhook/route.ts
- summary: 16 weighted intent-signal types, hot >= 50 and warm >= 20 thresholds; ingestion is an LLM that fabricates signals plus a log-only unauthenticated webhook stub.
- interface: Intent signal types and weights; POST /api/inbound/scan; POST /api/intent-webhook.
- external: BLACKBOX_API_KEY
- parameterise: Signal catalogue and weights from config; real signed ingestion.
- evidence: Scoring idea reusable; ingestion is not real.

## mrko / kb-knowledge-base  [platform]  reuse=3 maturity=2 coupling=medium effort=M
- name: Knowledge base articles with link unfurl
- paths: agency-os/src/app/(dashboard)/dashboard/knowledge, agency-os/src/lib/kb-seed.ts, agency-os/src/app/api/kb/fetch-link/route.ts
- summary: Article list/detail, crm_kb_articles persistence and a 1,016-line agency handbook seed.
- interface: Knowledge pages; dbInsertKBArticle/Update/Delete.
- external: pg
- parameterise: Remove seed, add FTS and markdown rendering.
- evidence: Seed content is agency-specific; no FTS.

## picasso / local-deterministic-renderer  [platform]  reuse=2 maturity=3 coupling=high effort=L
- name: Keyless in-process deterministic renderer adapter
- paths: src/lib/adapters/local-render/
- summary: local.render.v1: an in-process renderer with no provider key, used as the last link of routing chains and for tests, seeds and the demo corpus.
- interface: Adapter conforming to GenerationAdapter.
- external: sharp, fonts-noto-core (railpack apt package)
- parameterise: Rendering specifics.
- evidence: tests/unit/adapters/local-render-{determinism,motifs,palette,video}.test.ts.

## picasso / consent-likeness-refusal  [platform]  reuse=2 maturity=3 coupling=high effort=L
- name: Likeness, consent and trademark refusal before provider calls
- paths: src/lib/consent/, src/lib/db/schema/governance.ts
- summary: Detects likeness and trademarks, records consent_records and refusal_records, and refuses before any provider call. consentDecisionFromGate is shared by the internal and client paths.
- interface: See src/lib/consent/index.ts (likeness.ts, marks.ts, match.ts, refusals.ts, trademark.ts, delivery.ts, figures.ts, store.ts); consentDecisionFromGate.
- external: tesseract.js, scorer likeness endpoints
- parameterise: Policy rules and the entity types.
- evidence: tests/unit/compliance/{consent,delivery-consent,refusals,trademark}.test.ts; golden likeness-refusal.

## picasso / review-workspace-surface  [experience]  reuse=2 maturity=3 coupling=high effort=L
- name: Candidate review workspace and job surfaces
- paths: src/components/review/review-workspace.tsx, src/components/review/candidate-tile.tsx, src/components/review/gate-chip.tsx, src/components/review/bakeoff-board.tsx, src/components/review/share-links.tsx, src/components/job, src/app/b/[brandSlug]/review, src/app/b/[brandSlug]/jobs
- summary: The product's central screen: a candidate grid with density modes, side panel, measured-value gate chips, comparison board and share links, plus job board, shot list with keyboard reorder and attempt timeline. Mine for patterns, not reuse.
- interface: review-workspace.tsx composes keys.ts, grid-plan.ts, gate-chip.tsx
- external: 
- parameterise: 
- evidence: e2e surfaces.spec.ts; keyboard model unit-tested.

## picasso / brand-profile-editor-surface  [experience]  reuse=2 maturity=3 coupling=high effort=L
- name: Brand profile editor surface
- paths: src/components/dna, src/app/b/[brandSlug]/dna
- summary: Palette board (swatch + delta-E tolerance + contrast), entered/confirmed/inferred provenance badges with gate-exclusion note, logo rules, typefaces, completeness meter, proposals and version compare.
- interface: section editors composed by sections.tsx
- external: 
- parameterise: 
- evidence: list-diff unit tested; rest by e2e.

## picasso / style-library-surface  [experience]  reuse=2 maturity=3 coupling=high effort=L
- name: Style library surface (looks, moves, params)
- paths: src/components/craft, src/app/craft
- summary: LookPlate renders a preview from typed parameters with a shared SVG grain filter, MoveStrip is a six-frame contact sheet that plays on hover and is static under reduced motion, plus param table, model support matrix and filter rail.
- interface: LookPlate, MoveStrip, ParamTable, ModelSupport, FilterRail, CraftCard
- external: 
- parameterise: 
- evidence: craft:verify script in CI.

## picasso / knowledge-surfaces  [experience]  reuse=2 maturity=3 coupling=high effort=L
- name: Reference / knowledge surfaces
- paths: src/components/knowledge, src/app/knowledge
- summary: Platform spec, playbook and trend surfaces including a safe-area diagram drawn in record pixel space, decay curve, firewall notice and a motion-list (200ms, 8px, 28ms stagger capped at the first dozen, plain render under reduced motion).
- interface: 28 component files; motion-list is the reusable bit
- external: 
- parameterise: 
- evidence: Headers and exports read; not rendered.

## picasso / cost-and-ledger-surfaces  [experience]  reuse=2 maturity=3 coupling=high effort=M
- name: Cost, preflight and plan surfaces
- paths: src/components/cost, src/components/preflight, src/components/plan, src/app/b/[brandSlug]/cost
- summary: Cap panel and dialog, ledger table, period picker, overhead and first-pass panels, budget projection, finding cards and deliverable cards; the chart pieces are extracted under dependency-free-charts.
- interface: Panels taking ledger query rows
- external: 
- parameterise: 
- evidence: Cost charts rendered; panels read by headers.

## picasso / asset-and-cast-surfaces  [experience]  reuse=2 maturity=3 coupling=high effort=M
- name: Asset library, provenance and subject (cast) surfaces
- paths: src/components/asset, src/components/cast, src/app/b/[brandSlug]/assets, src/app/b/[brandSlug]/cast
- summary: Asset library and detail, provenance record, delivery panel, subject cards with consent forms and a media tile that falls back to dominant colours when no image exists.
- interface: AssetLibrary, ProvenanceRecord, DeliveryPanel, MediaTile
- external: 
- parameterise: 
- evidence: Headers and exports read.

## planet-group / sponsorship-inventory-and-roi-estimator  [platform]  reuse=3 maturity=2 coupling=high effort=M
- name: Data-driven sponsor slots and tiers with a discount/ROI estimator that prefills the lead form
- paths: cities/<id>/monetization.json, apps/site/src/pages/advertise/index.astro, apps/dashboard/src/components/cms/MonetizationTab.tsx, apps/dashboard/src/app/api/cities/[id]/monetization/route.ts, apps/site/src/lib/city.ts (monetization)
- summary: monetization.json = {currency, newsletter{name,cadence,subscriberPitch,senderName}, sponsorshipTiers[{id,name,priceMonthly,billingCycle,badge,summary,deliverables[]}], activeSponsors[{id,slot,title,sponsorName,badge,summary,ctaLabel,ctaUrl,active}]}; slots home-strip, events-top and guide-inline are consumed by pages and the newsletter. The advertise page has a client estimator (city-count discount 15/25/35% at 3/10/20 cities, duration discount 5/10/20% at 3/6/12 months, flat syndicate tier) that fills the sponsor form (estimatedValueInr, notes). Gotchas: No payment processing, invoicing or c…
- interface: slot ids; tier schema; estimator inputs (tier, cities 1-25, months).
- external: none
- parameterise: Currency and price book in config; real analytics for reach; link to Stripe/Razorpay invoices.
- evidence: Seed data in six tenants; no payments evidence. Tests: none

## rolo / crm-contact-prisma-schema  [platform]  reuse=2 maturity=3 coupling=high effort=M
- name: CRM data model (Contact, ContactList, ListMember, Interaction)
- paths: backend/prisma/schema.prisma (Contact, ContactList, ListMember, Interaction), gemini.md (Data Schemas), PRD-RolodexAI.md section 4
- summary: Contact with about 45 fields (identity, emails/phones arrays, professional, location, social URLs, tags, tier 1-4, fanStage ladder stranger..advocate, healthScore, leadScore, enrichment status, AI text fields, specialDays Json, platform ids googleResourceName/linkedinId/twitterId/notionPageId, customFields Json). ContactList (static/smart/hybrid, rules Json). ListMember join with unique(listId, contactId). Interaction(channel, direction, type, sentiment, rawContent). Indexes on (userId), (userId, fullName), (userId, primaryEmail), (userId, healthScore), (userId, fanStage), googleResourceName.
- interface: Prisma models; JSON shapes in gemini.md.
- external: Postgres text[] columns
- parameterise: Reuse only the pattern (owner userId + cascade + composite indexes + external-id columns + enrichment fields). GOTCHAS: no unique(userId, primaryEmail) so no DB dedupe; googleResourceName not unique; Drift stores socials as one JSON blob while Prisma has separate URL columns; Prisma comment documents a smart-list JSON shape different from the Dart engine.
- evidence: Schema pushed to Neon. Three slightly different definitions exist (Prisma, Drift tables, gemini.md JSON). No tests. Tests: None.

## stridez / ledger-honest-record-ui  [experience]  reuse=2 maturity=3 coupling=high effort=M
- name: Honest track-record UI: neutral outcome chips and record boards
- paths: src/components/ledger/chips.tsx, src/components/ledger/record-strip.tsx, src/components/ledger/method-note.tsx, src/components/ledger/ledger-skeleton.tsx, src/components/content/selection-ledger.tsx, src/components/content/author-record-board.tsx, src/components/content/ledger-control-bar.tsx, src/components/content/ledger-record.tsx, src/app/(main)/ledger
- summary: Pattern for showing a prediction record without spin: losses use the same neutral chip as wins, automated or AI entries are labelled, a method note explains scoring; two generations of the component set coexist.
- interface: OutcomeChip, AutomatedChip, RecordStrip, SelectionLedger, AuthorRecordBoard.
- external: 
- parameterise: Keep as a pattern for any app that publishes a record of predictions or reviews; consolidate the two generations first.
- evidence: tests/surfaces/ledger.

## tcktng / waitlist-radar-nudge-engagement  [platform]  reuse=2 maturity=3 coupling=high effort=L
- name: Waitlist offers, radar alerts, interests, outings and nudges
- paths: src/lib/waitlist.ts, src/lib/radar.ts, src/lib/interests.ts, src/lib/outings.ts, src/lib/city-waitlist.ts, src/lib/demand.ts, src/lib/jobs/nudges.ts, src/lib/jobs/sales-open.ts, scripts/test-waitlist-offers.ts
- summary: Engagement features built on the leased jobs: waitlist with time-boxed offers, saved searches (radar) that alert on matching listings, interest profiles, group 'pick together' outings, sales-open and city-launch notifications.
- interface: waitlist.ts claimOffers, claimSeatOffers (used inside checkout transactions). Jobs waitlist-offers 2m, radar 10m, interests 15m, nudges 15m, sales-open 5m, city-launch 30m.
- external: 
- parameterise: Generic 'waitlist with expiring offers' and 'saved search alert' modules are possible; the event vocabulary is baked in.
- evidence: Suites test-waitlist-offers, test-radar, test-interests, test-outings, test-nudges, test-sales-open (more: platform.md)

## vep / erp-registrar-vertical  [platform]  reuse=2 maturity=3 coupling=high effort=L
- name: First-party registrar/ERP vertical (admissions, fees, library, hostel, payroll, exams)
- paths: apps/api/src/modules/erp/service.ts, apps/api/src/modules/erp/internal-adapter.ts, apps/api/src/modules/erp/student-record.ts, packages/db/src/schema/erp.ts, packages/db/migrations/0003_erp.sql, packages/db/migrations/0004_erp_full.sql, apps/api/test/erp.test.ts, apps/api/test/erp-record.test.ts, apps/web/src/components/erp-kit.tsx
- summary: 27 tables and 61 routes under /api/erp: admissions decisions, fee ledger and receipts, certificates, timetable clash detection, payroll (12 percent PF placeholder), exams and report cards, library, hostel, transport, inventory. Reusable only for another school or college app. Latent issues: duesReport and erpOverview still use listStudents(500), moveInventory is a non-atomic read-modify-write, Karnataka PU-style grade bands and the VEP/ certificate prefix are hard-coded.
- interface: service functions per area under /api/erp/*; ErpAdapter port with StubErpAdapter and InternalErpAdapter
- external: env ERP_MODE
- parameterise: Grade bands, number formats, fee heads, payroll rules, programme enum; extract only the generic ledger and capacity patterns.
- evidence: erp.test.ts, erp-record.test.ts, capacity.test.ts, serials.test.ts

## vep / verify-credential-page  [experience]  reuse=2 maturity=3 coupling=high effort=M
- name: Public credential verification page with sample card
- paths: apps/web/src/app/passport/page.tsx, apps/web/src/app/verify/[id]/route.ts
- summary: Split hero with a sample passport card, verify form (min-h-12), sample-credential shortcut, result panel (emerald 'Authentic' banner, holder/issuer/issued dl, endorsed skills with level pill and artifact count, 'what this proves / does not contain' note) and failure message mapping reason codes to plain language.
- interface: verifyId(id) -> GET /verify/:id => {valid, reason, issuedAt, vc}
- external: lucide-react
- parameterise: Generalise as a <VerificationResult> for receipts, certificates, licences.
- evidence: Signed credential flow covered by API tests (platform lens).

## web-dashboard / agency-crm-and-delivery-records  [platform]  reuse=2 maturity=3 coupling=high effort=L
- name: Agency CRM, proposals, work log and placements
- paths: src/leads.js, src/leadView.js, src/pipeline.js, src/pitch.js, src/proposal.js, src/proposalHtml.js, src/scenario.js, src/profitability.js, src/worklog.js, src/offpage.js, src/collectors/placement.js, src/agency.js, src/websiteKind.js, src/devbrief.js, src/analytics.js, src/screenshots.js
- summary: Lead pipeline, pitch and proposal generation with PDF, scenario and profitability maths, per-client work log, off-page link placements with a seven-way link-check outcome, agency settings and time zone, website-kind classifier. Agency-specific domain code kept as an inventory entry so nothing is lost.
- interface: Domain functions called from server.js routes
- external: DASHBOARD_PUBLIC_URL, puppeteer-core via pdf.js for proposals
- parameterise: Everything; use only as reference for a CRM or services-business vertical.
- evidence: Mostly not read in detail by this survey.

## cc / shoot-production-workflow  [platform]  reuse=2 maturity=2 coupling=high effort=M
- name: Photo/video shoot production workflow
- paths: agencyos/src/app/(dashboard)/shoots/page.tsx, agencyos/src/app/api/shoots/route.ts, agencyos/prisma/schema.prisma, docs/sops/04-shoot-planning-execution.md
- summary: 7-stage workflow REQUESTED -> APPROVED -> SCHEDULED -> SHOT -> EDITING -> POSTED -> PORTFOLIO with kanban + month calendar views, schedule/mark-shot/details modals, checklist (JSON) with progress, equipment/props/team JSON arrays, deliverables (photos, reels) and drive link.
- interface: GET/POST/PATCH /api/shoots (PATCH {shootId, status/checklistIndex+completed/...})
- external: @prisma/client
- parameterise: Stage list as config (any production pipeline), checklist templates, asset storage link
- evidence: DB-backed list/PATCH; the stage vocabulary is not stored faithfully (see kanban gotchas)

## cc / ads-campaign-lead-tracker  [platform]  reuse=2 maturity=2 coupling=high effort=M
- name: Ad campaign and lead tracker
- paths: agencyos/src/app/(dashboard)/ads/page.tsx, agencyos/src/app/api/campaigns/route.ts, agencyos/src/app/api/leads/route.ts, agencyos/prisma/schema.prisma
- summary: Campaign (platform, objective, budget/spent, reach, impressions, clicks, conversions, ctr, costPerResult, conversionRate) and Lead (source, status NEW..WON/LOST, value, campaign link) models with list APIs, totals cards and per-client lead grouping for sharing to chat.
- interface: GET/POST /api/campaigns, GET/POST /api/leads (?clientId ?campaignId ?status)
- external: @prisma/client
- parameterise: Ad-platform API sync (Meta/Google/LinkedIn) instead of manual metric entry; derive ctr/cpr/conversionRate from raw counts
- evidence: Read paths DB-backed; ads page performs no writes (no POST/PATCH fetch in ads/page.tsx); APIs unauthenticated

## cc / agency-domain-schema  [platform]  reuse=2 maturity=2 coupling=high effort=M
- name: Agency operations domain schema
- paths: agencyos/prisma/schema.prisma, agencyos/prisma/setup.sql, agencyos/prisma/seed.ts
- summary: The 16-model Prisma schema: User(+Auth.js tables), Client, Contract, RetainerMonth, SocialMediaCalendar, CalendarPost, Shoot, Task, Campaign, Lead, CRMLead, ChatChannel, ChatMessage, with relations, cascade rules and uniques.
- interface: prisma/schema.prisma (553 lines)
- external: env: DATABASE_URL
- parameterise: Strip to a generic core (User, Organization, Client/Account, Task, Lead) with tenant id; replace JSON strings with Json
- evidence: Generates and pushes cleanly; 5 of 16 models never queried

## clinicos / rx-language-switcher  [experience]  reuse=2 maturity=2 coupling=high effort=M
- name: Prescription language switcher (regional translation UI)
- paths: frontend/src/pages/Encounter.jsx, frontend/src/pages/patient/PublicPrescription.jsx
- summary: Language buttons (Encounter: hi, mr, ta, te, bn, gu, kn; PublicPrescription: en, hindi, marathi, telugu, tamil, bengali) calling the backend static dictionary while the UI says 'AI Translating'. The two screens use different code vocabularies and no Indic webfont is loaded.
- interface: Language state plus translate mutation.
- external: POST /api/ai/translate-rx
- parameterise: Shared language registry (code, label, script, font) feeding both screens and a real i18n layer.
- evidence: Language lists read in both files; REGIONAL_INSTRUCTION_DICT in backend/src/routes/ai.js is context only.

## edubuddy / hardship-case-workflow  [platform]  reuse=2 maturity=2 coupling=high effort=M
- name: Compassionate collections: hardship cases and gated defaulter export
- paths: src/server/ledger/hardship.ts, src/db/schema/fees.ts
- summary: openHardshipCase pauses penalties and routes a family to a human, offerRelief records a plan, exportDefaulterList is permission-gated, role-checked and audited. The reusable idea is dunning that pauses penalties and gates the who-owes export.
- interface: openHardshipCase, offerRelief, exportDefaulterList({schoolId, academicYearId, session}), familiesWithOpenHardship; table hardship_cases.
- external: 
- parameterise: Domain-specific; extract only the pause-and-route pattern.
- evidence: No tests for these functions. openHardshipCase audits outside the transaction with a null actor; offerRelief audits with an empty schoolId; exportDefaulterList duplicates a hard-coded role check.

## edubuddy / k12-school-domain-schema  [platform]  reuse=2 maturity=2 coupling=high effort=L
- name: K-12 domain schema (admissions, academics, safety, compliance, intelligence)
- paths: src/db/schema/admissions.ts, src/db/schema/academics.ts, src/db/schema/safety.ts, src/db/schema/compliance.ts, src/db/schema/intelligence.ts, drizzle/0000_nervous_jane_foster.sql
- summary: About 100 tables for admissions pipeline and RTE lottery, attendance, timetable, exams and marks with revisions, transport and child safety, compliance and intelligence. Only the fee tables have logic behind them.
- interface: Drizzle table exports via src/db/schema/index.ts.
- external: 
- parameterise: Start point for any school or education product; domain-specific.
- evidence: Single generated migration with 143 tables, 236 indexes, 59 foreign keys, no CHECK, trigger or RLS. Seeded for core and fees only.

## gmblr / mysore-race-club-adapters  [platform]  reuse=1 maturity=4 coupling=high effort=L
- name: Mysore Race Club card, result, programme and results-text adapters
- paths: scripts/fetch_mysore.py, scripts/mrc_release.py, scripts/resolve_starts.py, scripts/history_carry.py, api/tests/test_mrc_release.py, api/tests/test_resolve_starts.py
- summary: Parsers that turn the club's HTML pages and three layouts of official text files into meeting JSON (card, placings, times, identity, closing odds), refusing to guess: anything irregular is recorded under 'problems' or fails the build, unrecorded starts are resolved only from exactly aligned official files, and resolved versions carry forward across rebuilds.
- interface: python scripts/fetch_mysore.py DATE --authorisation REF [--programme] [--times ...]; scripts/mrc_release.py FILE; scripts/resolve_starts.py --results DIR --history DIR
- external: stdlib re, html, urllib
- parameterise: Only the 'refuse, record problems, never repair; strict alignment before trusting a second source' pattern generalises; the parsers are bound to one site's markup.
- evidence: 58 + 47 + 10 tests with fictional fixtures; run on 76 real race days (538 races); every runner identity re-read from kept lines.

## gmblr / race-day-operator-workflow  [platform]  reuse=1 maturity=4 coupling=high effort=L
- name: Race-day operator workflow (before/after commands, book keying, forecast publishing)
- paths: scripts/race_day.py, scripts/key_book.py, scripts/publish_forecasts.py, api/tests/test_race_day.py, api/tests/test_key_book.py, api/tests/test_publish_forecasts.py, docs/runbooks/prospective-forecasts.md
- summary: Two commands run a race day (before: fetch card, import, publish immutable forecasts for races still to run, list books to key; after: results, history, scorecard, evidence), plus an interactive odds-keying CLI that parses fractional/decimal prices, shows overround and Shin chances, and posts only on confirmation and only before the off.
- interface: race_day.py before/after DATE --history DIR --authorisation REF --api URL [--programme/--times] [--dry-run]; key_book.py --race ID --bookmaker NAME [--prices ...]; publish_forecasts.py --history DIR --meeting FILE
- external: stdlib argparse, urllib, env: OPERATOR_TOKEN
- parameterise: Domain-bound; reusable ideas are the dry-run flag, confirm-before-post, exit-code convention and 'refuse anything not prospective'.
- evidence: 14 + 9 + 17 tests; runbook with failure semantics; rehearsed by replaying 73 cached days; no live meeting yet.

## legalflow / case-hearing-tracker-domain  [platform]  reuse=2 maturity=2 coupling=high effort=L
- name: Case / hearing / lawyer-assignment tracker (legal domain)
- paths: models.py (Case, CaseLawyer, Hearing, Document), main.py (cases L240-413, hearings L416-484), static/app.js (case detail L326-471, forms L474-651, calendar L753-826), architecture/case_management.md, gemini.md (schemas)
- summary: The legal-case domain: Case (unique CNR key, court, level, status, priority, tags), Hearing history that updates denormalised cases.next_hearing_date, lawyer assignment, milestone tracker and month calendar. Generalises as a 'tracked matter with dated events and assigned experts' template. Gotchas: PUT /api/cases/{id} is a full replace: the edit form omits case_type and court_level, so saving an edit sets them to None (data loss); use exclude_unset/PATCH semantics. The edit form sends cnr_number='' and update_case does not normalise it to None (create does), so after editing two cases that ha…
- interface: /api/cases CRUD, /api/cases/{id}/hearings, /api/hearings/{id}
- external: none beyond sqlalchemy/fastapi
- parameterise: Rename entities (matter, event, expert); configurable status workflow and milestone stages; court list as data.
- evidence: Core app of the repo, used in local dev; no tests.

## mrko / hiring-and-onboarding  [platform]  reuse=2 maturity=2 coupling=high effort=L
- name: Hiring pipeline and employee and client onboarding records
- paths: agency-os/src/app/(dashboard)/dashboard/team/hire/page.tsx, agency-os/src/app/(dashboard)/dashboard/team/onboarding/page.tsx, agency-os/src/app/(dashboard)/dashboard/clients/[id]/onboarding/page.tsx, agency-os/src/app/api/public/careers/route.ts, agency-os/src/app/api/public/onboard/route.ts
- summary: Hiring applications, employee onboarding with PAN, Aadhaar and bank details, and client onboarding; PII sits in plaintext columns and in browser storage.
- interface: Team hire/onboarding pages; dbInsertHiringApplication, dbInsertEmployeeOnboarding, dbInsertClientOnboarding.
- external: pg
- parameterise: Field sets by country, encrypt PII, remove from browser store.
- evidence: Hiring location JSONB insert bug; India-specific fields.

## mrko / team-workload-views  [experience]  reuse=2 maturity=2 coupling=high effort=M
- name: Team workload and allocation views
- paths: agency-os/src/app/(dashboard)/dashboard/team/page.tsx
- summary: Cards/table views, WorkloadDashboard bars, ClientAllocationTable and AllocationCell, MemberDetail, DeleteMemberConfirm modal listing impacted clients.
- interface: 
- external: 
- parameterise: Domain-specific (agency staffing); extract LoadBar and allocation grid only.
- evidence: Source-read.

## mrko / leads-outbound-workspace  [experience]  reuse=2 maturity=2 coupling=high effort=L
- name: Outbound leads workspace and slide-over drawer
- paths: agency-os/src/app/(dashboard)/dashboard/leads/outbound-tab.tsx, agency-os/src/app/(dashboard)/dashboard/leads/page.tsx, agency-os/src/components/research/ResearchPanel.tsx
- summary: SetupWizard, AutopilotBar, EnrichedCard, ReviewCard, PipelineTable, ConfigPanel, right slide-over ProposalDrawer (max-w-md), ScoreBreakdown, ColdEmailPanel, AuditColdEmailPanel, SocialSnapshotSection (ResearchPanel 1057 lines).
- interface: 
- external: 
- parameterise: Domain-specific; salvage the right slide-over Drawer primitive and the wizard/autopilot status bar.
- evidence: Source-read.

## planet-group / network-registry-and-expansion-blueprint  [platform]  reuse=2 maturity=2 coupling=high effort=S
- name: Sibling-portal registry, 26-city expansion blueprint and waitlist voting
- paths: cities/_network/network.json, cities/_network/expansion-blueprint.json, apps/dashboard/src/components/ExpansionClient.tsx, apps/dashboard/src/app/expansion/page.tsx, apps/dashboard/src/app/api/network/fleet/route.ts, apps/site/src/layouts/Base.astro (network switcher, waitlist)
- summary: network.json lists sibling portals {id, brandName, domain, externalUrl, status, managedByCityOS, region, state, tier, notes} plus leadApiUrl, dashboardUrl, siteUrl; expansion-blueprint.json (version 4.0) holds 26 candidate cities toward a 150-city target {name, state, region, tier, wikidataId, coordinates, tagline, priorityScore, flagshipHubs}. The Expansion page seeds one city or the top-N unseeded by priorityScore and launches end to end; sites render a footer/network switcher and a waitlist vote form that posts kind=waitlist leads. Gotchas: network.json embeds production Railway URLs read …
- interface: network.json schema; fleet seed/launch commands.
- external: none
- parameterise: Generic 'sibling sites' registry; remove roadmap marketing from templates.
- evidence: Seeded the six tenants. Tests: none

## planet-group / network-switcher-waitlist-modal  [experience]  reuse=2 maturity=2 coupling=high effort=M
- name: Network switcher with waitlist vote form
- paths: apps/site/src/layouts/Base.astro, cities/_network/network.json
- summary: Modal grid of sibling portals (current highlighted) plus a 'vote for next city' form posting to the lead API; footer chips and a /switch/<id> cookie hop on local hosts.
- interface: form#b-waitlist-form -> POST {cityId,kind:'waitlist',requestedCity,email}
- external: 
- parameterise: Generic multi-site switcher with config.
- evidence: Specific to the 150-city network concept.

## stridez / domain-vertical-racing-isf  [platform]  reuse=1 maturity=4 coupling=high effort=L
- name: Horse-racing domain: ISF ratings, racing read models, silks and club adapters
- paths: src/lib/ratings, src/lib/racing, src/lib/silks, src/lib/seed, src/lib/ingestion/adapters, fixtures/clubs, src/app/methodology, src/components/racing, src/components/silks, tests/ratings, tests/racing, tests/silks
- summary: The Indian Speed Figure pipeline, course standards and going allowances, master ratings and backtest, racing queries and form read models, the silks SVG engine, synthetic club feeds and the racing UI. This is the product, not the platform.
- interface: Not applicable for reuse.
- external: 
- parameterise: Do not extract. Mine for patterns only: versioned rating methods stored in a table, backtest scripts, deterministic reproducibility.
- evidence: tests/ratings (8), tests/racing (3), tests/silks (4).

## getfit / training-plans-library  [platform]  reuse=1 maturity=3 coupling=high effort=M
- name: Workout and diet plans, exercise library, measurements
- paths: src/modules/training/library.ts, src/modules/training/workout.ts, src/modules/training/diet.ts, src/modules/training/assign.ts, src/modules/training/coverage.ts, src/modules/training/measurements.ts, src/modules/training/access.ts, src/modules/training/schemas.ts
- summary: Fitness-specific plan authoring and assignment. Only headers were skimmed.
- interface: library, workout, diet, assign
- external: 
- parameterise: Gym domain only.
- evidence: 10 test files and 122 cases; e2e/training.spec.ts.

## getfit / domain-composites-money-retention  [experience]  reuse=1 maturity=3 coupling=high effort=L
- name: Finance, retention and settings composites
- paths: src/components/money/HeadroomSimulator.tsx, src/components/money/MandateRegister.tsx, src/components/retention/RiskTable.tsx, src/components/finance/CashCloseDrawer.tsx, src/components/finance/DiscountDecision.tsx, src/components/settings/Toggles.tsx
- summary: Composites that show how the primitives assemble into domain screens: mandate register, headroom simulator, risk table, cash-close drawer, discount decision dialog and 44px CheckRow toggles. Mostly reference material.
- interface: 
- external: 
- parameterise: 
- evidence: 

## harness / creative-direction-engine  [platform]  reuse=1 maturity=3 coupling=high effort=L
- name: Creative direction engine (design and brand)
- paths: server/brain/creative, server/engine/creative, shared/creative.ts, server/brain/brand.ts, server/engine/brand.ts
- summary: Brand and creative direction logic (about 91 files in brain/creative, 18 in engine/creative); domain vertical, belongs to the experience lens.
- interface: n/a
- external: 
- parameterise: Not reused. GOTCHAS: not read in depth.
- evidence: TESTS: tests/runtime/creative-*.test.ts, tests/brain/creative-*.test.ts, brand*.test.ts.

## harness / city-world-visualization  [platform]  reuse=1 maturity=3 coupling=high effort=L
- name: Pixi isometric city visualisation
- paths: src/world, tests/world
- summary: A Pixi.js 8 isometric 'city' that visualises jobs and providers; design lens territory.
- interface: n/a
- external: pixi.js 8.21.0
- parameterise: Not reused. GOTCHAS: not read in depth.
- evidence: TESTS: tests/world/*.test.ts (input, inspector, render, roads, scene).

## isw / fund-connect-matching  [platform]  reuse=1 maturity=3 coupling=high effort=L
- name: Investor-startup slot booking and AI matching
- paths: apps/web/app/(dashboard)/fund-connect, apps/web/lib/services/fund-connect-slots.ts, apps/web/lib/services/fund-connect-meetings.ts, apps/web/lib/services/fund-connect-followups.ts, apps/web/lib/services/fundconnect-nudges.ts, apps/web/app/investor, packages/ai/prompts/fund-connect-matching.ts
- summary: Investor availability slots, AI-suggested matches, meetings, +90/+180-day outcome follow-ups with one-tap signed links and nudges. Domain specific.
- interface: Pages and services as listed.
- external: Prisma InvestorProfile, FundConnectSlot, FundConnectMeeting, PitchApplication
- parameterise: Generic 'scheduling two-sided matches' only if another app needs it.
- evidence: fund-connect-board, fund-connect-followup-backlog, fund-connect-investor-page, fund-connect-meeting-request, fundconnect-nudge-window and investor-minimum-gate specs; the investor portal is token gated.

## legalflow / ecourts-cnr-lookup  [platform]  reuse=2 maturity=1 coupling=high effort=M
- name: eCourts CNR lookup (Surepass client + HTML scrape)
- paths: tools/ecourts_sync.py (fetch_via_surepass L41-61, _parse_surepass L64-82, scrape L85-165), findings.md (eCourts research)
- summary: India-specific: POST https://kyc-api.surepass.io/api/v1/courts/court-case-details with {id_number: cnr} and a Bearer key; DD-MM-YYYY/DD/MM/YYYY date normalisation; and an HTML scrape of services.ecourts.gov.in cnr_search/getCNRDetails using regex extraction. Gotchas: findings.md itself records the portal uses CAPTCHAs and has no official API, so the scrape fallback is unverified and probably brittle. The catch-all regex >(\d{2}-\d{2}-\d{4})< can capture any date on the page and write a wrong next hearing date (the stated reason sync is manual: 'courts data can be wrong'). Surepass response fi…
- interface: fetch_via_surepass(cnr) -> dict / None; fetch_via_ecourts_scrape(cnr) -> dict / None
- external: env: SUREPASS_API_KEY, services: Surepass, services.ecourts.gov.in
- parameterise: Only useful for Indian court products; generalise as an 'ID lookup provider' plugin of external-source-sync-engine.
- evidence: No keys, no recorded successful run; no tests.

## mrko / client-portal-lite  [platform]  reuse=2 maturity=1 coupling=high effort=M
- name: Client portal login and dashboard (local-store lookup)
- paths: agency-os/src/app/(client-portal)
- summary: Email lookup in the local persisted store then redirect to /client/dashboard?cid=<id>; no server authentication.
- interface: /client/login, /client/dashboard?cid=.
- external: zustand
- parameterise: Replace with magic-link or password auth and server-side data scoping.
- evidence: Works only on the agency device; client id is a query parameter.

## vep / explainer-svg-diagrams  [experience]  reuse=1 maturity=2 coupling=high effort=S
- name: Hand-written explainer SVG diagrams for tutor answers
- paths: apps/web/public/diagrams/goodwill-flow.svg, apps/web/public/diagrams/wdv-vs-slm.svg, apps/web/public/diagrams/cashflow-buckets.svg
- summary: Three 640-wide inline-style SVGs (formula flow, two-line chart, bucket diagram) attached to verified answers through markdown image syntax; still in the old indigo palette (#4f46e5 / #eef2ff) with stone greys and dataviz blue/green (#2a78d6, #008300).
- interface: ![alt](/diagrams/x.svg) inside answer markdown
- external: 
- parameterise: Generate diagrams from tokens so they follow the brand; accessibility titles/desc are missing.
- evidence: Referenced by seeded library answers (platform lens).
