# Integrations, messaging, scraping, payments and documents: cluster synthesis

Cluster id: `integrations-comms-money`. Inputs: the five category slices (third-party-integrations, messaging-notifications, scraping-ingestion, payments-billing, documents-pdf-export) and the source repositories under /home/user. Output: 78 candidates, 20 deferred modules, 15 gaps. Structured twin: `integrations-comms-money.json` (same directory; compacted so it fits one structured answer, full detail is in the Candidate details section below).

## Narrative

This cluster covers 204 distinct surveyed modules (reuse 3 or higher) across email, WhatsApp, Telegram, push, wallet passes, Stripe, Razorpay, GST invoicing, ledgers, PDF and CSV export, scraping and ingestion, Google, and social APIs, and it condenses to 78 buildable candidates plus 20 deferrals. The strongest assets are evntx (provider registry with sandbox drivers, idempotent webhook receiver, money primitives, double-entry ledger, Chromium PDF renderer), cohost (a Stripe engine that derives plan state from current subscriptions and survives out-of-order webhooks), isw (WhatsApp pipeline, consent ledger, dependency-free Web Push and wallet passes, outbound webhooks), nitksaa (email driver facade, bulk guardrails, SNS verification) and content-machine (Telegram library, OAuth connect flow, social provider contract with fake servers). getfit supplies the best money engine, CSV guard and GST modules, stridez the gapless invoice numbering, ingestion drift detection and simulated payment provider, tcktng the Razorpay semantics, three-path fulfilment and polite scraper, and web-dashboard the PDF render gate, alert gating and Google service-account client. Most capabilities exist two to five times with different flaws (the CSV formula guard four times, Telegram senders in seven repos, Sheets mirrors three times), so each candidate names one primary source and folds in the fixes the others discovered. The P0 set is deliberately short: integration-kit, idempotency-store, webhook-inbound, money-core, csv-safe and email-sender, because they are needed by almost every app and carry the security-critical rules (fail-closed webhooks, integer money, formula-safe export, no open-relay mail). The weakest area is verification against reality: no repo has exercised real email, WhatsApp, SMS, Telegram or payment gateways end to end, many dispatchers and payment links are stubs that fabricate success, and the hand-rolled crypto in Web Push and wallet passes must be gated by RFC test vectors. Large single-file sources (content-machine lib_publish 4455 lines and lib_oauth 1887 lines, nitksaa imports 1342 lines, stridez fanout 929 lines) must be split during extraction to fit the one-day candidate size. The main gaps are live-delivery acceptance, a shared retry and dead-letter primitive, India SMS with DLT, mobile push, inbound email, non-GST tax, dispute and settlement reconciliation, a TypeScript OAuth connected-accounts service, TypeScript provider fakes and webhook developer tooling.

## Candidates

Sorted by priority, then layer. The primary source column names the repository and the first path of the best-of-breed implementation; the why column is the first sentence of the full justification in the JSON (including what the other variants add and which are inferior). Dependencies written without a candidate in this table (config-env, errors-core, rate-limit, job-queue, db-migrations, audit-log, tokens-core, ssrf-safe-fetch, envelope-encryption, kill-switch-flags, feature-flags, design-tokens, ui-primitives) are assumed canonical ids from other clusters and must be reconciled at integration.

| id | layer | primary source | priority | effort | why this source |
|---|---|---|---|---|---|
| csv-safe | foundation | getfit: src/modules/portability/csv.ts (+1) | P0 | M | getfit's is the only version that keeps numbers numeric while neutralising text, round-trips through restore, and has line-numbered parse errors with tests; nitksaa and vep prefix a quote on any leading minus and corrupt negative amounts; |
| idempotency-store | foundation | harness: server/integrations/api/idempotency.ts (+1) | P0 | S | harness is the only implementation that is a reusable component with a fingerprint check and the three distinct HTTP outcomes; its own review flagged the one defect (keys were global, not scoped per API key), which this candidate fixes. |
| integration-kit | foundation | evntx: packages/integrations/src/shared/http.ts (+1) | P0 | M | evntx is the only repo that made the registry, the sandbox and the error taxonomy one coherent, tested layer (areas email, whatsapp, storage, einvoice, verification, esign, paymentLinks, payouts) with an injectable fetch and clock. |
| money-core | foundation | getfit: src/lib/money.ts (+1) | P0 | M | getfit's engine is the most correct and thoroughly tested (bigint, allocation, the compact-format rounding fix) and evntx adds bps, milli-quantities, FY helpers and property tests; isw adds the multi-currency registry. edubuddy's kit is a... |
| email-sender | platform | nitksaa: src/lib/email/send.ts (+1) | P0 | M | nitksaa has the cleanest driver abstraction and the strictest validation, and a real SES v2 driver; isw has the best Resend client semantics (deadline, idempotent retry, per-class identity, record-first logging); cohost has the only... |
| webhook-inbound | platform | evntx: packages/core/src/webhooks/index.ts (+1) | P0 | M | evntx is the only implementation with the full chain (signature registry, idempotent store, savepoint semantics, per-provider event-id derivation, rate limits, sandbox signer) and its own audit fixed the three real holes (public... |
| integration-kit-py | foundation | content-machine: tools/lib_direct_http.py (+1) | P1 | S | content-machine is the only Python code base with a disciplined integration layer (fake servers for every network, classifier, redaction); the other Python repos call requests inline with no deadline or classification. |
| alert-gating | platform | web-dashboard: src/notifyRules.js (+1) | P1 | M | web-dashboard has the richest gating rules and the only correct quiet-hours arithmetic; picasso has the database-backed dedupe and sweep that web-dashboard keeps in files. |
| api-operation-registry | platform | harness: server/integrations/api/registry.ts (+1) | P1 | L | harness is the only repo that derives routes, OpenAPI and error shape from one registry; picasso's helpers are the same idea at route level without a registry. |
| billing-entitlements-lifecycle | platform | cohost: lib/billing/plans.ts (+1) | P1 | M | stridez has the only total state machine with a grace period and tests; cohost has the entitlement and trial lifecycle; ecom has the data-driven multi-currency catalogue. |
| consent-ledger | platform | isw: packages/db/src/consent.ts (+1) | P1 | S | isw is the only repo with an append-only ledger and a single rule function, and it learned the hard way (ticked website boxes overwrote consent and undid STOP). getfit and evntx store a flag per contact, which loses history. |
| credential-vault-byok | platform | picasso: src/lib/credentials/store.ts (+1) | P1 | M | picasso is the only repo that encrypts at rest, separates resolve from store, and halts work on unhealthy keys; clinicos stores integration keys in plain settings columns with masking only at display, which is a leak waiting to happen. |
| csv-import-engine | platform | nitksaa: src/lib/csv/parse.ts (+1) | P1 | L | nitksaa has the only complete, tested parse-and-resume engine; gmblr adds the operator CLI discipline (idempotent, ordered, exit codes). |
| email-bulk-guardrails | platform | nitksaa: src/lib/email/guard.ts (+1) | P1 | M | Only nitksaa implements bulk-send safety; the only known hole is a missing public-suffix check on MAIL_ROOT_DOMAIN (a root of 'co.uk' would be accepted), which this module adds. |
| email-deliverability | platform | isw: apps/web/lib/comms/unsubscribe.ts (+1) | P1 | M | isw has the best suppression semantics and token design, and nitksaa's SNS verifier is the most security-complete (cert URL host pinning, replay window, TopicArn equality, redirect refusal); neither alone covers both providers. tcktng has... |
| google-workspace-client | platform | web-dashboard: src/collectors/google.js (+1) | P1 | M | web-dashboard is the only dependency-free, tested Google client with delegation and base-URL guard; assetbot supplies the Drive Shared Drive rules. rolo's People sync mixes user OAuth with server routes and is a reference only. |
| google-workspace-py | platform | expenseflow: tools/sheets_sync.py (+1) | P1 | M | expenseflow has the replica and restore design and tests; ecom has the cleanest exporter; legalflow the shortest mirror. |
| ingestion-pipeline | platform | stridez: src/lib/ingestion/types.ts (+1) | P1 | L | stridez is the only repo with drift detection and last-good snapshots with a tested resilience suite; tcktng adds the runner and queue. |
| invoice-engine | platform | stridez: src/lib/billing/invoices.ts (+1) | P1 | M | stridez enforces gaplessness and immutability in the database (the only robust way), getfit has the richest document model (credit notes, notes, proration), web-dashboard shows the high-water-mark guard when numbering is in a file. |
| notification-dispatcher | platform | evntx: packages/core/src/notify/service.ts (+1) | P1 | L | evntx has the cleanest consent-aware dispatcher with an outbox; stridez has the best dedupe and templating tests; nitksaa has the retry outbox; edubuddy has the idea (an attention budget per recipient) but only as schema. |
| oauth-connected-accounts | platform | content-machine: tools/lib_oauth.py (+1) | P1 | L | content-machine is the only complete, tested, multi-provider OAuth implementation (fake OAuth server, state hashing, return-to safety). |
| outbound-send-policy | platform | getfit: src/modules/conversations/outbound.ts (+1) | P1 | S | getfit's pipeline is a clean, tested, pure function with honest delivery states; isw adds the concurrency lock, window logic and queue expiry; web-dashboard shows the timezone-correct hour computation (Date.getHours is a 5.5 hour bug on a... |
| payment-fulfilment-idempotent | platform | tcktng: src/lib/fulfil.ts (+1) | P1 | M | tcktng's fulfil is the most complete and has the money map document and test script; edubuddy contributes the intent-first rule and a single idempotency key per intent; stridez contributes exactly-once webhook transactions. |
| payment-gateway-core | platform | isw: apps/web/lib/payments/gateway.ts (+1) | P1 | L | isw is the only repo with a real two-provider gateway plus a reconcile path and return-URL safety; stridez adds the simulated provider that exercises the real webhook path; getfit adds a tested rail interface. clinicos's links are a stub. |
| pdf-lib-documents | platform | getfit: src/modules/billing/invoice-pdf.ts (+1) | P1 | M | getfit's renderer is the most thorough and deterministic; vep adds letterhead, certificate and QR. |
| pdf-render-chromium | platform | web-dashboard: src/pdf.js | P1 | M | web-dashboard's service is the best-engineered gate and cache; evntx's renderer has the strongest isolation and a content hash; isw has per-person quotas and a graceful fallback. |
| polite-scraper | platform | tcktng: src/lib/scrape/fetch.ts (+1) | P1 | M | tcktng's fetch layer is the most disciplined (robots, pacing, bot-wall classification, SSRF pin) and has tests; planet-group's engine shows multi-format sources without dependencies but loses data on failure; |
| razorpay-client | platform | tcktng: src/lib/razorpay.ts (+1) | P1 | M | tcktng has the most battle-tested semantics (capture mode, refund idempotency, amount and currency matching, go-live doc, previous-secret rotation, production mock guard) but depends on the razorpay SDK and surfaces SDK plain-object errors; |
| stripe-billing-engine | platform | cohost: lib/billing/subscription.ts (+1) | P1 | L | cohost's engine is the only one built as a pure, port-injected state derivation with explicit race handling (its review fixed trialing invisibility in the quantity sync, key bucketing, connect timeouts, clock margin on expires_at). |
| telegram-bot-node | platform | web-dashboard: src/telegramBot.js (+1) | P1 | M | web-dashboard's is the more complete, tested bot (persisted offset, action tokens, diagnosis); harness adds the linking flow that avoids pasting chat ids. |
| telegram-bot-py | platform | content-machine: tools/lib_telegram_bot.py (+1) | P1 | M | content-machine's bot is the only one with revision-stamped callbacks, mode switching and a gatekeeper; expenseflow shows the FastAPI hosting shape; assetbot shows the operational rules (single poller, executor, drop_pending_updates). |
| telegram-notify-py | platform | content-machine: tools/lib_telegram.py (+1) | P1 | M | content-machine's library is the only one that treats Telegram as an unreliable network (classified failures, bounded retries, plain-text fallback, token redaction, verified delivery, a fake server). expenseflow's templates and role... |
| usage-metering-wallet | platform | ecom: db.py (+1) | P1 | S | Only source; the SQL pattern is right but the code re-meters on retry and has no per-job usage key, which this candidate fixes. |
| web-push | platform | isw: packages/db/src/wallet/web-push.ts (+1) | P1 | M | isw's dependency-free sender is the only one with an endpoint allowlist and a payload-size guard and no native dependency, so it is primary, but hand-rolled crypto must be gated by the RFC 8291 Appendix A test vector before it is trusted; |
| webhook-outbound | platform | isw: apps/web/lib/webhooks.ts (+1) | P1 | M | isw has the most complete production shape (delivery rows, replay UI, connect-time SSRF check, bounded attempts). harness has the best signing and resilience (Standard Webhooks compatibility, jittered ladder, circuit breaker, coalescing). |
| whatsapp-cloud | platform | isw: packages/db/src/whatsapp-send.ts (+1) | P1 | L | isw has the only complete production pipeline (parameter hygiene, window logic, queue, webhook, provider modes); evntx has the best provider object (BSP base URL, full component builder, webhook parsing, opt-out regex); getfit adds the... |
| csv-import-wizard-ui | ui | nitksaa: src/components/imports/mapping-screen.tsx (+1) | P1 | M | Single source; pairs with csv-import-engine. |
| email-templates | ui | nitksaa: src/lib/email/templates/layout.ts (+1) | P1 | M | nitksaa's block DSL with a tested text twin is the cleanest renderer; evntx adds the typed registry that unifies email and WhatsApp bodies and the contrast-safe button; isw adds preheader and legal footer. |
| in-app-notifications | ui | tcktng: src/lib/notify.ts (+1) | P1 | M | tcktng and cohost have working, data-backed implementations; tcktng's mute lists and cohost's per-type preferences are merged. cc and rolo are UI mocks without data. |
| print-css-pagination-kit | ui | clinicos: frontend/src/index.css (+1) | P1 | M | clinicos has the only thermal and A4 dual layout with a print hook; web-dashboard has the only measured pagination; getfit has the cleanest component API. mrko's client-side raster PDF is blurry and large and is inferior. |
| source-rights-register | process | gmblr: docs/product/source-register.md (+1) | P1 | S | Single source and the only repo that treated terms-of-use as a first-class gate; lessons say terms forbade copying, so the adapter refuses without the flag. |
| gst-tax-engine | vertical | getfit: src/modules/billing/pricing.ts (+1) | P1 | M | getfit's modules are the most complete (place of supply, states, words, notes) and are tested; stridez is a smaller tested alternative whose rounding rules are cross-checked in the merged suite; web-dashboard contributes GSTIN checksum... |
| zip-writer | foundation | evntx: packages/core/src/privacy/zip.ts | P2 | S | evntx's writer supports deflate and is used for privacy exports; isw's stored-only variant is the pkpass requirement. |
| apify-client | platform | content-machine: tools/lib_apify_scrapers.py (+1) | P2 | S | content-machine is richer (budgets, RSS, trends); mrko is the TypeScript start-and-poll. |
| broadcast-sequence-engine | platform | getfit: src/modules/broadcasts/audience.ts (+1) | P2 | L | getfit's engine is the most general (audiences, offsets, outcomes) and tested; cohost contributes duplicate suppression and the outbox; isw contributes sequences; web-dashboard contributes the gate. |
| connector-runtime | platform | harness: server/integrations/connectors/runtime.ts (+1) | P2 | M | Single source; strongest asset is the consent-policy split (read vs write vs destructive) which no other repo has. |
| contact-enrichment-waterfall | platform | nitksaa: src/lib/verification/types.ts (+1) | P2 | M | Single source, tidy contract; spend cap and cost ledger are the valuable parts. |
| digest-builder | platform | web-dashboard: src/digest.js | P2 | S | web-dashboard has the idempotency and size handling; getfit has typed settings and tests. |
| domain-registrar-clients | platform | web-dashboard: src/collectors/domains.js (+1) | P2 | M | web-dashboard's is tested and safer (TXT-only writes); web-design is the Python twin with fewer guards. |
| esign-providers | platform | evntx: packages/integrations/src/esign (+1) | P2 | M | Single source with real signature verification and sandbox. |
| evidence-fetch-cache | platform | gmblr: scripts/fetch_mysore.py (+1) | P2 | M | Single source, unusually careful about reproducibility and evidence; reduce to the generic fetcher and cache and leave race-club parsing behind. |
| ical-sync-engine | platform | cohost: lib/ical (+1) | P2 | M | Single source with a unique test harness; domain-light enough to generalise to any calendar-feed use. |
| ledger-double-entry | platform | evntx: packages/domain/ledger/src/accounts.ts (+1) | P2 | M | evntx has the cleaner domain package with property tests and the fix that the same posting key with different lines must raise CONFLICT; edubuddy adds the hash chain (but the chain head update is not locked, so concurrent posts can fork... |
| mcp-client-hub | platform | harness: server/integrations/mcp/hub.ts (+1) | P2 | L | Single source with unusually careful security design (hash-pinned approval, scan before exposure). |
| mcp-server-surface | platform | harness: server/mcp.ts (+1) | P2 | M | Single source; designed so MCP tools and REST routes come from one operation list, which fits api-operation-registry. |
| notion-sync-adapter | platform | mrko: agency-os/src/lib/notion.ts (+1) | P2 | M | mrko covers read and write as a data layer; rolo covers setup and push. rolo stores per-user Notion tokens in plaintext, which the vault replaces. |
| open-media-search | platform | planet-group: tools/draft.mjs (+1) | P2 | S | planet-group has the Wikimedia clients; harness has the multi-source aggregator with licence metadata. |
| payout-orchestration | platform | evntx: packages/core/src/payouts/service.ts (+1) | P2 | M | evntx has the maker-checker lifecycle; tcktng has the balances, statements and reconciliation. |
| postiz-scheduler-client | platform | content-machine: tools/lib_postiz.py (+1) | P2 | M | content-machine's client is the only complete one with a fake and private-URL guard; mrko's is a proxy with config in localStorage. |
| product-scraper-py | platform | ecom: scrapers/base.py (+1) | P2 | L | Single source. |
| report-deck-studio | platform | harness: server/report/studio/ (+1) | P2 | L | Single source; heavy and harness-specific, so P2 and best reduced to the export pipeline and deck checks. |
| review-queue-entity-resolution | platform | stridez: src/lib/canon/resolve.ts (+1) | P2 | L | stridez has the principled resolver with tests; tcktng has the working review queue for scraped listings. |
| share-links-tracked | platform | mrko: agency-os/src/app/api/proposals/share/route.ts (+1) | P2 | S | Single source; simple and workable but stores raw IP and uses a tracking pixel without privacy handling. |
| signed-public-api | platform | isw: apps/web/lib/api/public-api-auth.ts (+1) | P2 | M | Only isw implements this as a deliberate, tested pattern (its public site consumes it). |
| sms-gateway | platform | getfit: src/server/auth/gateway.ts (+1) | P2 | S | getfit's transport is small, tested and has the transactional-only rule; tcktng's is a plain Twilio call. |
| social-provider-contract-py | platform | content-machine: tools/lib_publish.py (+1) | P2 | M | Only source and highly battle-tested in its own tests (unconfirmed send handling is the standout). |
| social-providers-linkedin-x | platform | content-machine: tools/lib_provider_linkedin.py (+1) | P2 | M | Only source; X provider is large and must be trimmed. |
| social-providers-meta-youtube | platform | content-machine: tools/lib_provider_meta.py (+1) | P2 | M | Only source; both providers are large, so extract publish paths first. |
| social-quota-budgets | platform | content-machine: tools/lib_direct_budget.py (+1) | P2 | S | Only source and small. |
| wallet-passes | platform | isw: packages/db/src/wallet/pkpass.ts (+1) | P2 | L | isw is dependency-free and covers update push and redemptions with a decision record; tcktng is simpler (library-based) and covers the ticket QR state machine. |
| markdown-safe-renderer | ui | harness: src/features/artifacts/markdown.ts (+1) | P2 | M | Single source with tests; sanitisation is the valuable part. |
| message-template-editor-ui | ui | cohost: components/automations/TemplateDrawer.tsx (+1) | P2 | S | Only source; polished and data-driven. |
| og-share-card | ui | tcktng: src/lib/certificate-image.tsx (+1) | P2 | M | tcktng has server routes in production shape; harness has the client canvas variant and tests. |
| pdf-document-templates | ui | evntx: packages/pdf/src/documents (+1) | P2 | M | evntx has typed DTOs, validation and a set of seven documents; web-dashboard adds the UPI QR invoice and Chromium footer. |
| accounting-export-tally-einvoice | vertical | getfit: src/modules/billing/tally.ts (+1) | P2 | L | getfit has the cleanest, tested document-to-XML and e-invoice payload code; evntx has the sync architecture and the bridge and its lesson that three key formats caused bugs. |
| identity-verification-india | vertical | evntx: packages/integrations/src/verification/index.ts (+1) | P2 | S | Single source; sandbox-by-default makes it easy to adopt. |
| recurring-mandate-billing | vertical | getfit: src/modules/payments/billingRun.ts (+1) | P2 | M | getfit has the run and gates; stridez has the mandate assessment. |
| browser-session-downloader | tooling | assetbot: assetbot.py (+1) | P2 | S | Single source; small and honest, but a ToS-sensitive tool, so P2 and flagged. |

## Candidate details

Full detail for every candidate (the JSON carries a compacted version of the same content so it fits one structured answer). Grouped by priority.

### csv-safe (P0, foundation, effort M, ts-next, documents-pdf-export)

**CSV and XLSX export and parse: RFC 4180, number-aware formula guard, round-trip restore, streaming.** The single spreadsheet-safe export and import helper. RFC 4180 writer and parser with BOM and CRLF options and streaming responses, a formula-injection guard that prefixes a quote only on strings starting with = + - @ tab or CR and keeps plain negative numbers numeric, a restore function so export-then-import round trips, null versus empty string distinction, typed errors with line numbers, filename helper, and XLSX export with exceljs where text stays string cells. The guard was implemented four times across repos; this is the one.

Why this source: getfit's is the only version that keeps numbers numeric while neutralising text, round-trips through restore, and has line-numbered parse errors with tests; nitksaa and vep prefix a quote on any leading minus and corrupt negative amounts; evntx's XLSX and bank-file variants add what getfit lacks. dd's data-URI export truncates at '#'.

Sources:
- primary, getfit: `src/modules/portability/csv.ts`, `src/modules/portability/csv.test.ts`. RFC 4180 round-trip: neutraliseFormula only for strings, PLAIN_NUMBER kept numeric, restoreFormulaText, CsvParseError with line and remedy, null vs empty-string.
- secondary, nitksaa: `src/lib/export/csv.ts`, `src/lib/export/columns.ts`, `tests/unit/export/`. csvStream, BOM plus CRLF, csvResponse, column definitions; escapeCell prefixes a quote for = + - @ tab CR (corrupts negative numbers; do not copy).
- secondary, evntx: `packages/integrations/src/accounting/export.ts`, `apps/web/src/lib/csv.ts`, `packages/ui/src/components/data-table.tsx`, `packages/core/src/reporting/exports.ts`. Number-aware csvCell, exceljs XLSX with string cells, bank-file variant that strips the prefix instead of quoting, data table export hook.
- secondary, vep: `apps/api/src/modules/erp/documents.ts`, `apps/web/src/app/erp/page.tsx`. CSV export with defusal in two modules; test fixtures.
- reference, dd: `exhibitors.html`. Client-side CSV via data URI plus encodeURI truncates at '#'; anti-example (use Blob and createObjectURL).

Absorbs: `getfit/csv-rfc4180-formula-safe`, `nitksaa/csv-export-safe`, `vep/csv-export-safe`, `vep/csv-export-formula-safe`, `evntx/csv-xlsx-export-injection-guard`, `dd/csv-export-action`

Interface: toCsv(rows, columns, {bom?, eol?, neutralise?: 'quote'|'strip'}) -> string; csvStream(asyncRows, columns) -> ReadableStream; csvResponse(stream, {filename}) -> Response with Content-Disposition and charset; parseCsv(text, {delimiter?, headers?}) -> {rows, errors}; neutraliseFormula(value) / restoreFormulaText(value); toXlsx(sheets) -> Buffer; exportFilename(prefix, date); <ExportButton/> using Blob and object URLs.

Generalisation:
- Take getfit's guard as the base; add 'strip' mode for bank files; remove the 'nitkaa-' prefix from filenames (prefix is a parameter).
- XLSX: text cells explicit strings; formulas only from a typed formula cell, never from user strings.
- Streaming for large exports with backpressure; BOM option for Excel UTF-8.
- Parser: delimiter and encoding hooks (see csv-import-engine for the sniffing); null vs empty-string preserved.
- Client ExportButton uses Blob and URL.createObjectURL, not data URIs.
- Delete the four local copies when apps adopt the module; add a lint rule banning hand-written CSV joins.

Depends on: `errors-core`

External (packages and env var names): exceljs; fast-check (dev)

Verification:
- Merged test matrix: =cmd, +1+1, -2+3, @SUM(A1), tab, CR prefixed strings quoted; -42.50 stays a number; round trip export-then-parse equals input for 1000 random fuzz rows.
- Fuzz test with fast-check on quotes, newlines, unicode, BOM.
- Stream test: 1M rows with bounded memory.
- XLSX opened by exceljs read-back: text cells typed string.

Lessons to encode:
- CSV and XLSX exports need a formula-injection guard (prefix a quote on = + - @ tab CR; keep plain negative numbers numeric); bank files strip the prefix instead; the guard was implemented four times (evntx).
- Client-side CSV via data URI plus encodeURI truncates at '#'; use Blob plus createObjectURL (dd).
- Sheets USER_ENTERED is also a formula-injection path; see google-workspace-py.

### idempotency-store (P0, foundation, effort S, ts-next, third-party-integrations)

**Idempotency-Key store with request fingerprinting and per-scope isolation.** A small store that makes any mutating endpoint or outbound provider call safe to retry: key plus canonical-JSON fingerprint of the request, 409 while the first attempt is in flight, 422 when the same key arrives with a different body, replay of the stored response otherwise, scoped per API key or caller so keys never collide across tenants, with a TTL sweep. Also provides the key builders used for outbound provider calls (per-minute buckets, payload-hash suffix).

Why this source: harness is the only implementation that is a reusable component with a fingerprint check and the three distinct HTTP outcomes; its own review flagged the one defect (keys were global, not scoped per API key), which this candidate fixes. isw and cohost contribute the outbound key-building rules that stop a retry from replaying a stale 5xx.

Sources:
- primary, harness: `server/integrations/api/idempotency.ts`, `server/integrations/store.ts`. Fingerprint over canonical JSON, in-flight 409, mismatched-body 422, stored-response replay.
- secondary, isw: `apps/web/lib/comms/email.ts`. Outbound Idempotency-Key composition `<namespace>/<callerKey>/<sha256(payload)[:16]>` so a changed payload cannot reuse a stale key.
- secondary, cohost: `lib/billing/throttle.ts`, `lib/billing/customer.ts`. Per-minute bucketed idempotency keys for Stripe calls (Stripe caches a keyed response including 5xx for 24 h) and customer-creation idempotency.
- reference, stridez: `src/lib/billing/webhook.ts`. Unique (provider, event_id) table as the inbound twin of this store.

Absorbs: `harness/idempotency-keys`

Interface: withIdempotency({scope, key, request, ttlSec}, handler) -> Response; fingerprint(body) -> sha256 of canonical JSON; idempotencyKeyFor({namespace, callerKey, payload, bucketMs?}) -> string; table idempotency_key(scope, key, fingerprint, status, response, created_at, expires_at) unique(scope, key); sweepExpired().

Generalisation:
- Swap node:sqlite for a Drizzle/Postgres table with an INSERT ... ON CONFLICT claim so concurrent first requests resolve in the database.
- Make scope mandatory (API key id, tenant id, or user id); no global keys.
- Store only the response body and status needed for replay, with a size cap; never store request secrets.
- Write audit rows in the same transaction as the change (isw lesson).

Depends on: `db-migrations`, `errors-core`

Verification:
- Concurrency test: 20 parallel calls with one key execute the handler once; 19 get 409 or the replayed response.
- Different body with the same key returns 422; same key in another scope executes independently.
- TTL test with an injected clock; fingerprint stable across key order.

Lessons to encode:
- Idempotency keys must be scoped per API key; global keys let one caller poison another's retries (isw review).
- A keyed provider call that returned 5xx is cached by the provider; bucket the key (per minute) or the retry replays the failure (cohost, Stripe).

### integration-kit (P0, foundation, effort M, ts-next, third-party-integrations)

**Integration kit: provider registry, sandbox drivers, HTTP client, error taxonomy.** The base every outbound third-party call sits on: a tiny typed HTTP client with a hard deadline, one IntegrationError taxonomy (auth, not-found, conflict, rate-limited, unavailable, rejected, with a retryable flag), a body-aware failure classifier, and a provider registry where every area (email, WhatsApp, payments, e-sign, storage) has an interface, a deterministic offline sandbox driver and a live driver. One mode switch (sandbox, live, disabled) fails closed in production, so no stub can ever fabricate success there.

Why this source: evntx is the only repo that made the registry, the sandbox and the error taxonomy one coherent, tested layer (areas email, whatsapp, storage, einvoice, verification, esign, paymentLinks, payouts) with an injectable fetch and clock. isw adds the dev/live/not_configured production guard, content-machine adds the body-aware classifier that fixes the 'any 403 means token expired' bug, legalflow adds the honest key-optional fallback. The ad-hoc per-repo clients in tcktng, cohost and ecom have no shared taxonomy and are inferior.

Sources:
- primary, evntx: `packages/integrations/src/shared/http.ts`, `packages/integrations/src/shared/errors.ts`, `packages/integrations/src/shared/crypto.ts`, `packages/integrations/src/shared/types.ts`, `packages/integrations/src/registry.ts`, `packages/integrations/src/index.ts`. HttpClient (20s timeout, JSON and binary), status-to-code map, IntegrationError{code,provider,retryable,httpStatus,providerCode,details}, requireConfig, basicAuth, createProviders(env,{outboxSink}) with a global sandbox|live switch and per-area pick().
- secondary, isw: `packages/db/src/whatsapp-send.ts`, `apps/web/lib/comms/email.ts`. Three-state provider mode live|dev|not_configured that refuses to fall through silently in production; dev mode writes to the message spine instead of calling the vendor.
- secondary, content-machine: `tools/lib_publish.py`, `tools/lib_direct_http.py`. Body-aware failure classifier (auth/permission/forbidden_action/quota/rate_limited/server/bad_request); only auth means reconnect. Loopback-only base-URL override for tests.
- secondary, legalflow: `tools/sheets_sync.py`, `tools/sync_engine.py`, `tools/reminder_engine.py`. Key-optional degradation: absent credential gives a clearly labelled mock or skip, never an exception, and never a silent success.
- reference, tcktng: `src/lib/razorpay.ts`, `src/lib/email.ts`. mockSettlementAllowed = no gateway AND mock allowed; email stub fallback. Shows the production guard that must wrap every stub.

Absorbs: `evntx/provider-registry-sandbox-pattern`, `legalflow/key-optional-integration-fallbacks`

Interface: createHttpClient({baseUrl, timeoutMs, headers, fetch?, now?, redact?}) -> {json<T>(path, init), binary(path, init)}; class IntegrationError{code, provider, retryable, httpStatus?, providerCode?, details?}; classifyHttpFailure(status, body, provider) -> FailureKind; defineProvider<I>({area, name, sandbox, live, isConfigured}); createProviderRegistry({mode, env, outboxSink}) -> {get<I>(area)}; resolveMode(env) -> 'sandbox'|'live'|'disabled'; requireConfig(env, names[]).

Generalisation:
- Rename MANCH_INTEGRATIONS_MODE to FOUNDRY_INTEGRATIONS_MODE and make the area list a registration call, not a hard-coded union.
- Production guard: sandbox and mock drivers throw at registry construction when NODE_ENV=production unless an explicit, logged override flag is set; the registry reports mode in a /health payload.
- Replace the per-repo error classes with IntegrationError; make classifyHttpFailure inspect the response body (error codes, 'forbidden_action' text) before deciding on auth.
- Add secret redaction to error details and logs (never echo Authorization headers, tokens or URLs with query secrets).
- Sandbox drivers write to a pluggable outboxSink so a dev inbox page and tests can read what would have been sent.
- Keep each area interface to 2 to 5 methods; no vendor-specific types leak out.

Depends on: `config-env`, `errors-core`

External (packages and env var names): env FOUNDRY_INTEGRATIONS_MODE

Verification:
- pnpm typecheck passes for the package with strict mode.
- Unit tests: status-to-code table (401/403 AUTH only when body says so, 404, 409, 429 RATE_LIMITED retryable, 5xx PROVIDER_UNAVAILABLE retryable, other 4xx PROVIDER_REJECTED); timeout aborts via injected fetch; secrets absent from error.message and error.details.
- Registry tests: mode=sandbox forces sandbox even when live keys are set; mode=live with a missing key throws a named config error; production refuses sandbox/mock.
- Smoke: createProviderRegistry({env:{}}) returns sandbox drivers for every registered area and a sent test email lands in the outbox sink.
- CI script asserts every process.env name read in the package appears in .env.example (catches the APIFY_API_KEY vs APIFY_API_TOKEN class of bug).

Lessons to encode:
- Never ship a stub that fabricates success; stubs must be explicit, flagged, and impossible to enable in production (clinicos, web-design razorpay stubs were not).
- A 403 is not always an expired token: classify by body; only auth means 'reconnect' (content-machine fixed this bug after shipping it).
- Every outbound call needs a deadline; SDK timeouts often do not cover connect (cohost Stripe 8 s bound).
- Keep one env var name per secret and test that .env.example covers every env read (ecom APIFY_API_KEY vs APIFY_API_TOKEN silently disabled the fallback).
- Key-optional degradation is fine for convenience features, but security checks (webhook signature verification) must fail closed when the secret is absent.

Risks:
- Over-abstraction: resist adding a generic 'provider' superclass beyond the 2 to 5 method area interfaces.

### money-core (P0, foundation, effort M, ts-next, payments-billing)

**Money core: integer minor units, bigint paise, rates in bps, allocation, locale formatting, currency registry.** The only way Foundry apps handle money: integer minor units (bigint) with a currency, basis-point rates, milli-quantities, half-up rounding, largest-remainder allocation, per-currency totals that refuse to sum across currencies, strict parsing, Indian and international grouping and compact formatting (lakh, crore) with correct rounding-then-promotion, fiscal-year and IST date helpers, and DB column conventions.

Why this source: getfit's engine is the most correct and thoroughly tested (bigint, allocation, the compact-format rounding fix) and evntx adds bps, milli-quantities, FY helpers and property tests; isw adds the multi-currency registry. edubuddy's kit is a subset.

Sources:
- primary, getfit: `src/lib/money.ts`, `src/lib/money.test.ts`, `src/modules/billing/money.test.ts`. bigint paise engine (462 lines): allocate, mulDivRound, formatINR with CRORE/LAKH promotion fix, paiseFromRupeeString.
- secondary, evntx: `packages/domain/money/src/paise.ts`, `packages/domain/money/src/format.ts`, `packages/domain/money/src/parse.ts`, `packages/domain/money/src/dates.ts`, `packages/domain/money/src/errors.ts`. bps rates, milli-quantity, FY dates, typed errors, 53 tests including property tests with fast-check.
- secondary, isw: `packages/metrics/src/money.ts`, `apps/web/lib/currency.ts`, `apps/web/lib/gst.ts`, `packages/ui/src/lib/format.ts`. Currency registry with per-currency exponent, sumByCurrency that never mixes currencies.
- reference, edubuddy: `src/lib/money.ts`. Integer paise and Intl formatting; smaller, no allocation.

Absorbs: `getfit/money-engine-paise`, `evntx/money-primitives-inr`, `isw/money-minor-units-currency`, `edubuddy/money-paise-kit`

Interface: type Money = {minor: bigint, currency: CurrencyCode}; money(minor, cur); add, sub, neg, cmp; mulRate(m, bps, 'half-up'); mulDivRound(a, b, c); allocate(m, weights[]) -> Money[] (largest remainder, sums exactly); sumByCurrency(list) -> Map; format(m, {locale, compact?}); parse(str, cur) -> Money (rejects extra decimals); currencyExponent(cur); fiscalYear(date, {startMonth: 4, tz}); zod schemas moneySchema; DB helpers bigint minor + char(3) currency.

Generalisation:
- Parameterise currency exponent (JPY 0, INR 2, KWD 3) and default locale; INR-first helpers stay but are not the only path.
- Compact format: round with mulDivRound first, then choose lakh or crore (11,09,042.55 must not print 11L; 99,95,000 must not print 100L).
- Never mix currencies: add throws on mismatch; sumByCurrency returns a map.
- All dates date-only UTC midnight with IST or tenant-timezone helpers; GST slabs and FY depend on the date.
- Export drizzle column helpers (bigint('amount_minor'), char('currency')) and a Postgres CHECK convention.
- Merge the three test suites; keep fast-check properties (allocate sums to total, parse(format(x)) round trip).

Depends on: `errors-core`

Verification:
- Run merged suite (getfit 100+ cases, evntx 53 including fast-check); coverage over 95 percent for the package.
- Property tests: allocate always sums exactly; add/sub inverse; parse(format) round trip for random amounts in INR, USD, JPY.
- Typecheck proves currency mismatch is a type or runtime error.

Lessons to encode:
- Compact money format: truncating 11,09,042.55 printed 11L and 99,95,000 printed 100L because the unit was chosen before rounding (getfit).
- Currency used toFixed(2) in 33 places beside toLocaleString('en-IN') in 44; ship one Intl-based formatter set (clinicos).
- Outstanding is debits minus credits; a sign flip marked every paid invoice overdue (edubuddy).
- Never sum across currencies (isw).

### email-sender (P0, platform, effort M, ts-next, messaging-notifications)

**Email sender: driver facade (Resend, SES v2, SMTP, local .eml), classes, idempotency, abuse budgets.** The one way an app sends email: a send(email, class) facade over interchangeable drivers (Resend raw fetch, SES v2, SMTP, local .eml, console), strict validation (address, subject, html and text both present), separate transactional and marketing identities, a deadline plus one retry with a stable idempotency key, a message row written first as QUEUED then settled, redaction of sign-in links in stored bodies, and a per-recipient, per-host and per-mailbox abuse budget so the platform cannot be used as an open relay.

Why this source: nitksaa has the cleanest driver abstraction and the strictest validation, and a real SES v2 driver; isw has the best Resend client semantics (deadline, idempotent retry, per-class identity, record-first logging); cohost has the only abuse-budget design. mrko, ecom and clinicos senders interpolate unescaped HTML or have no budgets (open-relay risk) and are inferior.

Sources:
- primary, nitksaa: `src/lib/email/send.ts`, `src/lib/email/types.ts`, `src/lib/email/drivers/ses.ts`, `src/lib/email/drivers/local.ts`, `src/lib/email/eml.ts`, `src/lib/email/index.ts`. send(email,'transactional'|'bulk') facade; EmailDriver{name,send,isConfigured}; validation rules (bad address, .invalid TLD, no subject, missing html or text); SES v2 driver with tag sanitising and retryable error set; local .eml driver.
- secondary, isw: `apps/web/lib/comms/email.ts`. Resend client via raw fetch with 15 s deadline, one retry with Idempotency-Key, EMAIL_FROM_TRANSACTIONAL vs EMAIL_FROM_MARKETING, marketing requires consent and unsubscribe link, message row written first as QUEUED, storedEmailBody redacts sign-in links.
- secondary, cohost: `lib/resend/emails.ts`, `lib/auth/verification-budget.ts`, `lib/cleaning/mail-limits.ts`. Abuse budgets (cap per host per day, per address, per mailbox), Gmail alias normalisation, opt-in Reply-To; wrap() shell and DEV_MAIL_LOG.
- secondary, tcktng: `src/lib/email.ts`, `src/lib/invite-mail.ts`. Stub fallback when no key is set and EmailSuppression check before send.
- reference, mrko: `agency-os/src/lib/mailer.ts`. Nodemailer SMTP mailer; unescaped HTML interpolation and no budgets, kept only as the SMTP driver reference.
- reference, ecom: `email_utils.py`. Minimal Resend sender; confirms the lowest common denominator.

Absorbs: `nitksaa/email-adapter-ses-local`, `isw/email-resend-suppression-unsubscribe`, `cohost/resend-email-sender-and-abuse-budgets`, `ecom/resend-email-sender`, `mrko/smtp-mailer-and-email-templates`, `tcktng/email-sms-whatsapp-senders`

Interface: sendEmail({to, subject, html, text, class:'transactional'|'marketing', tags?, idempotencyKey?, replyTo?, listUnsubscribeUrl?, personId?}) -> {ok, id?, retryable?, error?}; interface EmailDriver{name, isConfigured(), send(msg)}; drivers resend|ses|smtp|local|console selected by EMAIL_DRIVER; ports SuppressionPort.check(address, class), MessageLogPort.record(...), BudgetPort.take(key).

Generalisation:
- Add Resend (from isw) and SMTP (from mrko, with escaping) drivers beside SES and local; production refuses local and console drivers.
- Pull the suppression and unsubscribe logic out into email-deliverability and consume it through SuppressionPort.
- Pull bulk guards (sending subdomain, preflight, breaker, daily cap) into email-bulk-guardrails; the facade only checks that bulk mail carries an http(s) list-unsubscribe URL.
- Budgets are a port with an in-memory and a DB implementation; defaults: per-recipient per-day, per-host per-day, per-mailbox per-day; opt-in Reply-To; never Reply-To on reset, verification or billing mail.
- All sender identities come from config (no hard-coded domain or brand); sanitise SES tags to [A-Za-z0-9_-] max 256.
- Dev driver writes .eml files plus a viewable dev inbox route; stored bodies redact one-time links.

Depends on: `integration-kit`, `email-deliverability`, `config-env`, `errors-core`

External (packages and env var names): resend (raw fetch, no SDK); @aws-sdk/client-sesv2; nodemailer (optional); env EMAIL_DRIVER; env EMAIL_FROM_TRANSACTIONAL; env EMAIL_FROM_MARKETING; env RESEND_API_KEY; env AWS_REGION; env SES_CONFIGURATION_SET; env SMTP_HOST; env SMTP_PORT; env SMTP_USER; env SMTP_PASS; env MAIL_REPLY_TO

Verification:
- Unit tests: validation matrix (bad address, .invalid TLD, no subject, text missing); driver selection; production refuses local; SES error classification retryable vs permanent; idempotency key stable for same payload and different for changed payload.
- Fake-fetch tests for Resend: 15 s deadline, exactly one retry with the same key, 4xx not retried.
- Budget tests: per-host cap, Gmail dot/plus alias normalisation, Reply-To suppressed for reset mail.
- Smoke: send via local driver, open the produced .eml; send via Resend sandbox address in a staging check (requires RESEND_API_KEY, optional).

Lessons to encode:
- A platform email sender is an open-relay risk: cap per host per day, per address, per mailbox; normalise Gmail aliases against referral abuse; make Reply-To opt-in per call (cohost).
- Write the message row first as QUEUED, then settle it, so a crash never loses the record (isw).
- Escape every interpolated variable in HTML mail; mrko and ecom did not.
- Retry a send at most once and only with the same idempotency key, otherwise a timeout produces a duplicate email.
- No real email delivery has been exercised live in any repo; the first live test must be part of this module's acceptance.

### webhook-inbound (P0, platform, effort M, ts-next, third-party-integrations)

**Inbound webhook receiver: signature registry, idempotent event store, ingress guard.** One safe way to receive any provider webhook: raw-body capture, constant-time HMAC verification from a per-provider signature table (hex, base64+timestamp, Svix with rotation, Meta sha256=, Twilio URL-signed), replay window, unique (provider, event_id) store, savepoint handling that separates domain errors (record failed, answer 200) from unexpected errors (roll back, answer 500 so the provider retries), try-every-handler routing for shared URLs, per-IP and per-route rate limits, a body cap, and a fail-closed rule when the secret is unset.

Why this source: evntx is the only implementation with the full chain (signature registry, idempotent store, savepoint semantics, per-provider event-id derivation, rate limits, sandbox signer) and its own audit fixed the three real holes (public sandbox-secret fallback, no rate limit, 401 before trying all handlers). isw contributes the Svix, Twilio and Meta verifiers and the secret-gate, web-dashboard contributes the router-before-body-parser ordering, cohost contributes the Stripe triage rules. tcktng/stridez/clinicos handlers are single-provider and clinicos's is a stub, so they are folded in as test cases only.

Sources:
- primary, evntx: `packages/core/src/webhooks/index.ts`, `packages/integrations/src/webhooks/index.ts`, `apps/web/src/server/webhooks.ts`, `apps/web/src/app/api/v1/webhooks/[provider]/route.ts`. registerWebhookHandler/handleWebhook (try every handler before 401; insert webhook_event ON CONFLICT DO NOTHING; savepoint; DomainError => failed + 200), verifyHmacSignature variants (Razorpay hex, Cashfree base64 timestamp+body, Meta, Zoho Sign, DocuSign multi-key), extractWebhookEvent per-provider event ids, Redis rate limits (120/min per IP, 1200 per route), 1 MB body cap, sandbox secret that fails closed in production.
- secondary, isw: `apps/web/lib/comms/webhook-signatures.ts`. verifySvixSignature with 5 minute tolerance and multi-signature rotation, verifyTwilioSignature, verifyMetaSignature, publicRequestUrl behind a proxy, and the webhookSecretGate verify|unconfigured|open decision.
- secondary, web-dashboard: `server.js`, `src/inbound.js`. Ingress guard ordering: mount the webhook router before the JSON body parser, secret-in-path option, per-minute per-IP and global caps, lockouts on repeated failures.
- secondary, stridez: `src/lib/billing/signature.ts`, `src/lib/billing/webhook.ts`. Verify-then-store-then-act ordering and exactly-once processing keyed on (provider, event_id).
- secondary, cohost: `lib/payments/raw-body.ts`, `lib/payments/stripe-event.ts`. Raw-body helper, triage rules: a signed non-event body (null, []) answers 400; permanent data errors (P2025, P2002, P2003) are acknowledged 200 so the provider stops redelivering.
- secondary, picasso: `src/app/api/_lib/webhook-token.ts`, `src/app/api/webhooks/providers/[provider]/route.ts`. HMAC capability tokens embedded in the callback URL for providers that cannot sign.
- reference, nitksaa: `src/lib/outreach/sns.ts`. SNS message verification, consumed by email-deliverability as a verifier plugin.

Absorbs: `evntx/webhook-receiver-idempotent`, `web-dashboard/webhook-ingress-guard`, `picasso/api-route-helpers-and-webhook-tokens`

Interface: registerWebhookHandler({provider, verify(rawBody, headers, ctx) -> VerifiedEvent | null, handle(event, tx)}); handleWebhook({provider, rawBody, headers, ip}) -> {status:number, body:string}; verifiers: hmacHex, hmacBase64Timestamped, svix, meta, twilio, bearerToken, pathToken; extractEventId(provider, payload); webhook_event table {id, provider, event_id, status, payload, error, received_at, processed_at} with unique(provider, event_id); createWebhookRoute(provider) for Next route handlers; webhookLimits({ip, route, bodyBytes}).

Generalisation:
- Drop evntx tenant coupling or make tenantId optional; resolve the secret via a SecretResolver port (env, vault) with previous-secret rotation support (tcktng RAZORPAY_WEBHOOK_SECRET_PREVIOUS).
- Replace Redis-only rate limit with the shared rate-limit port; keep an in-memory limiter with sweep and LRU cap for single-node apps.
- Use the rightmost X-Forwarded-For hop controlled by TRUSTED_PROXY_HOPS; never the leftmost.
- Separate failed-auth buckets from valid-caller buckets (counting valid callers in the failed bucket dropped real webhooks in isw).
- Sandbox signing is only available when integration mode is sandbox and NODE_ENV is not production; the production boot guard refuses any public sandbox secret.
- Ship fixtures per provider (Razorpay, Stripe, Meta WhatsApp, Resend/Svix, Twilio, SES SNS) and a generic CLI to sign and POST a fixture for local testing.

Depends on: `integration-kit`, `rate-limit`, `db-migrations`, `config-env`, `errors-core`

External (packages and env var names): env RAZORPAY_WEBHOOK_SECRET; env RAZORPAY_WEBHOOK_SECRET_PREVIOUS; env STRIPE_WEBHOOK_SECRET; env WHATSAPP_APP_SECRET; env RESEND_WEBHOOK_SECRET; env WEBHOOK_MAX_PER_MINUTE; env WEBHOOK_GLOBAL_MAX_PER_MINUTE

Verification:
- Typecheck and unit tests per verifier: valid, tampered body, wrong secret, stale timestamp, rotated secret, header missing.
- Handler tests: duplicate (provider, event_id) returns 200 without re-running the handler; DomainError records status=failed and returns 200; unexpected error rolls back and returns 500; one URL with two registered handlers verifies against the right one before returning 401.
- Fail-closed test: secret unset in production returns 503/401, never 200; body over 1 MB returns 413 before parsing.
- Raw-body test: a payload with unusual whitespace verifies (guards against re-serialised JSON).
- Smoke: sign a fixture with the CLI and POST it to a local Next route; row appears in webhook_event with status processed.

Lessons to encode:
- A webhook route that fell back to a public sandbox secret and had no rate limit was a hole; it now fails closed and the production boot guard refuses the sandbox secret (evntx audit).
- Shared provider webhook URLs must try every registered handler before answering 401 (one URL serves several tenants and providers).
- Inside a savepoint, a DomainError is recorded as failed and answered 200; unexpected errors roll back to 500 so the provider retries.
- Webhooks need raw-body HMAC verification and event-id idempotency and must reconcile amount against the stored record; never trust ids and amounts from the body.
- Prisma ignores undefined in where (deleteMany({where:{x: undefined}}) deletes everything): validate event ids before any query.
- Mount webhook routes before body parsers so the raw body is available, and cap body size.

### integration-kit-py (P1, foundation, effort S, python, third-party-integrations)

**Integration kit for Python: loopback-safe HTTP wrapper, failure classifier, redaction, SSRF guard.** The Python twin of integration-kit for the Python apps (content-machine, expenseflow, legalflow, assetbot, ecom, gmblr): a requests wrapper with deadlines and bounded retries, base-URL override that is loopback-only and test-gated (so fakes can stand in for networks), a body-aware failure classifier returning the same FailureKind values as the TypeScript kit, secret redaction for logs and errors, and an SSRF guard for user-supplied URLs.

Why this source: content-machine is the only Python code base with a disciplined integration layer (fake servers for every network, classifier, redaction); the other Python repos call requests inline with no deadline or classification.

Sources:
- primary, content-machine: `tools/lib_direct_http.py`, `tools/lib_redact.py`, `tools/lib_ssrf_guard.py`, `tools/lib_publish.py`. DIRECT_API_BASE_<NAME> loopback-only override gated by ALLOW_TEST_API_BASES; result_for_kind and classify_failure_kind; redaction of secrets; SSRF guard.
- secondary, legalflow: `tools/sheets_sync.py`, `tools/sync_engine.py`. Key-optional mock fallback pattern for Python tools.

Absorbs: no surveyed module (new composition or carved out of a larger source)

Interface: http_call(method, url, *, provider, timeout=20, retries=1, headers=None, json=None) -> Response; classify_failure(status, body, provider) -> FailureKind; base_url(provider, default) honouring DIRECT_API_BASE_<PROVIDER> only on loopback when ALLOW_TEST_API_BASES=1; redact(text) ; assert_public_url(url) raising on private, link-local or metadata addresses.

Generalisation:
- Strip the social-publishing specifics (PublishResult) and keep FailureKind plus Result.
- Same FailureKind vocabulary and retry rules as the TypeScript kit so docs and alerts match.
- Redaction list configurable; includes Authorization, api keys, bot tokens in URLs.
- Test hooks documented: fake servers are first-class, in-repo, started by a pytest fixture.

Depends on: `config-env`

External (packages and env var names): requests; env ALLOW_TEST_API_BASES (tests only)

Verification:
- pytest: classifier table; base-URL override refused when not loopback or when ALLOW_TEST_API_BASES unset; redaction of tokens in exception messages; SSRF guard rejects 169.254.169.254, 10/8, 127/8 (except when explicitly allowed in tests), and DNS names resolving to them.

Lessons to encode:
- Body-aware classification: only auth means reconnect (content-machine).
- A loopback-only test override keeps fake servers out of production paths.

### alert-gating (P1, platform, effort M, ts-next, messaging-notifications)

**Operational alert gating: dedupe, burst summary, hourly cap, quiet hours, baseline suppression.** Decide whether an operational alert should reach a human: category gates (incident categories always pass), condition-keyed dedupe with auto-resolve sweep, burst collapsing into a summary above a threshold, a per-hour cap, first-run baseline suppression so a new install does not spam, quiet-hours deferral computed in the right timezone, and a fallback channel when Telegram is unreachable.

Why this source: web-dashboard has the richest gating rules and the only correct quiet-hours arithmetic; picasso has the database-backed dedupe and sweep that web-dashboard keeps in files. They are combined: rules from web-dashboard, persistence from picasso.

Sources:
- primary, web-dashboard: `src/notifyRules.js`, `src/notify.js`. shouldNotify gates, INCIDENT_CATEGORIES, burst summary above 5, maxPerHour 6, baseline suppression, hourIn() with hourCycle h23 in the agency timezone, quiet-hours deferral, RateLimiter, generic webhook fallback.
- secondary, picasso: `src/lib/ledger/alerts.ts`, `src/lib/ledger/raise.ts`, `src/server/queries/ops.ts`, `src/lib/db/schema/governance.ts`. Alerts table with condition-keyed dedupe and a sweep that resolves cleared conditions.
- secondary, content-machine: `tools/lib_ops_alerts.py`. Fingerprint and cooldown design; Python twin.

Absorbs: `web-dashboard/alert-gating-quiet-hours-deferral`, `picasso/alerts-dedupe-sweep`

Interface: raiseAlert({key, category, severity, message, data}) -> {action:'sent'|'deduped'|'summarised'|'deferred'|'suppressed'}; sweepAlerts(activeKeys) resolves cleared ones; AlertPolicy config {maxPerHour, burstThreshold, quietHours:{start,end,tz}, baselineWindow}; sinks registry (telegram, email, webhook, in-app).

Generalisation:
- Move state from JSON files to an alert table (key unique while open).
- Sinks are adapters (telegram-bot-node, email-sender, webhook-outbound); the policy has no Telegram knowledge.
- Quiet hours via outbound-send-policy.quietHoursEnd; incident categories bypass.
- Admin page lists open alerts with acknowledge and mute.

Depends on: `outbound-send-policy`, `telegram-bot-node`, `db-migrations`

External (packages and env var names): env ALERT_WEBHOOK_URL; env QUIET_HOURS_TZ

Verification:
- Table tests for every gate order; burst of 12 produces one summary; deferred alert is released after quiet hours with an injected clock.
- Sweep test: condition clears and the alert auto-resolves.

Lessons to encode:
- A loud first run after install is a bug: suppress the baseline (web-dashboard).
- Alert on the blocked job too: JOB_BLOCKED_ALERT_MINUTES in picasso caught stuck work.

### api-operation-registry (P1, platform, effort L, ts-next, third-party-integrations)

**Declarative API operation registry with OpenAPI 3.1, RFC 9457 problems and rate-limit headers.** Define each API operation once (id, method, path, scopes, zod input and output, handler, idempotency and rate-limit policy) and derive everything else: the router, the OpenAPI 3.1 document, a docs page, an operation catalog for agents, RFC 9457 problem+json errors, and standard rate-limit and idempotency headers.

Why this source: harness is the only repo that derives routes, OpenAPI and error shape from one registry; picasso's helpers are the same idea at route level without a registry. Express 5 is a harness-specific dependency so the registry core must be re-expressed as framework-agnostic with a Next route adapter.

Sources:
- primary, harness: `server/integrations/api/registry.ts`, `server/integrations/api/platform.ts`, `server/integrations/api/openapi.ts`, `server/integrations/api/problem.ts`, `server/integrations/api/headers.ts`, `server/integrations/api/docsPage.ts`, `server/integrations/api/catalog.ts`. Operation registry, OpenAPI 3.1 generation, problem+json mapping, header helpers, docs page.
- secondary, picasso: `src/app/api/_lib/http.ts`. Error-to-response mapping and JSON helpers for Next route handlers.

Absorbs: `harness/api-platform-registry-openapi`

Interface: defineOperation({id, method, path, summary, scopes[], input: ZodType, output: ZodType, idempotent?, rateLimit?, handler}); createRegistry(ops) -> {openapi(): OpenApi31, catalog(), handle(req): Response}; toNextRoute(registry, opId); problem(err) -> application/problem+json; rateLimitHeaders(state).

Generalisation:
- Remove Express: core takes a Request and returns a Response (Web standard); adapters for Next route handlers and Node http.
- Wire scopes to the shared api-key scope grants; wire idempotent operations to idempotency-store.
- Generate typed client SDK stubs from the same registry (optional second milestone).
- Keep the docs page static HTML with no CDN assets.

Depends on: `errors-core`, `idempotency-store`, `rate-limit`, `config-env`

External (packages and env var names): zod

Verification:
- Snapshot test of the generated OpenAPI against the OpenAPI 3.1 JSON schema validator.
- Contract tests: invalid input yields 422 problem+json with field errors; missing scope yields 403 problem; rate limit headers present.
- Route-contract audit script: every registered path is reachable and every client call matches a registry entry (the audit that found 0 unmatched of 201 calls in clinicos).

Risks:
- Scope creep into a full API framework; keep it to registry plus derived artefacts.

### billing-entitlements-lifecycle (P1, platform, effort M, ts-next, payments-billing)

**Billing entitlements: plan catalogue, trial, subscription state machine with grace, ENFORCE flag.** Provider-neutral billing state: a data-driven multi-currency plan catalogue with country detection, a total subscription state machine (trialing, active, past_due with grace, paused, canceled, expired) with explicit transitions, entitlement checks for features and limits, trial reminders, an ENFORCE_SUBSCRIPTION switch for phased rollout, and plan features tied to enforced behaviour.

Why this source: stridez has the only total state machine with a grace period and tests; cohost has the entitlement and trial lifecycle; ecom has the data-driven multi-currency catalogue. Marketing copy outran code in ecom (claims of 11 platforms, priority queue, retention), so features must be tied to enforced checks.

Sources:
- primary, cohost: `lib/billing/plans.ts`, `lib/billing/entitlement.ts`, `lib/billing/lifecycle.ts`, `lib/billing/reminder.ts`, `app/api/billing/trial-reminder/route.ts`, `components/billing`, `app/(dashboard)/billing`. Plan vocabulary, entitlement gating, lifecycle, trial reminder cron, billing UI; ENFORCE_SUBSCRIPTION.
- secondary, stridez: `src/lib/billing/subscriptions.ts`, `tests/billing/subscriptions.test.ts`. Total state machine with grace period; 566 lines with tests.
- secondary, ecom: `billing.py`, `app.py`, `templates/pricing.html`. Data-driven plan catalogue with USD and INR pricing and country detection from CF-IPCountry, X-Vercel-IP-Country, X-Country-Code.

Absorbs: `cohost/trial-plan-entitlement-lifecycle`, `stridez/subscription-state-machine`, `ecom/plan-catalog-multicurrency-pricing`

Interface: definePlans(catalogue: {id, name, prices:{currency, interval, amountMinor}[], limits, features}[]); nextState(state, event) -> State; entitled(account, feature|limit) -> {allowed, reason}; priceFor(plan, {country|currency, interval}); trialReminder(now); enforcement flag ENFORCE_SUBSCRIPTION.

Generalisation:
- Plan catalogue is data (JSON or DB) with a type-checked schema; no hard-coded plan names in code paths.
- State machine is a pure total function with an exhaustive test over every (state, event) pair.
- Past_due remains entitled during grace; grace length configurable.
- A CI check asserts every feature listed on the pricing page has an enforcement call site.
- Currency from explicit user choice then country header, never from IP alone.

Depends on: `money-core`, `stripe-billing-engine`, `feature-flags`

External (packages and env var names): env ENFORCE_SUBSCRIPTION; env INTERNAL_SYNC_SECRET

Verification:
- Exhaustive state-machine test (every state by event).
- Entitlement tests for limits and features per plan; trial reminder fires once per account.
- CI feature-claim check passes (each pricing bullet maps to an enforced check).

Lessons to encode:
- Keep plan feature flags tied to enforced behaviour; ecom advertised 11 platforms with 9 scrapers and priority queues that did not exist.

### consent-ledger (P1, platform, effort S, ts-next, messaging-notifications)

**Consent ledger: append-only records with a single rule function.** Records every grant and withdrawal of contact consent per subject, channel and purpose as append-only rows, and exposes exactly one function that changes consent so the precedence rules live in one place (a ticked website box can never undo a STOP; withdrawal propagates to sibling contacts that share an address or number).

Why this source: isw is the only repo with an append-only ledger and a single rule function, and it learned the hard way (ticked website boxes overwrote consent and undid STOP). getfit and evntx store a flag per contact, which loses history.

Sources:
- primary, isw: `packages/db/src/consent.ts`, `apps/web/lib/consent.ts`, `apps/web/lib/comms/consent-contact.ts`, `apps/web/lib/queries/person-consent.ts`, `packages/db/prisma/schema.prisma (ConsentRecord)`, `docs/decisions/0011-whatsapp-session-replies.md`. Append-only ConsentRecord, single changeConsent rule function, withdrawal across sibling contacts, WhatsApp session-reply decision record.
- secondary, getfit: `src/modules/conversations/optout.ts`. STOP keyword parsing and opt-out persistence.
- secondary, evntx: `packages/core/src/notify/service.ts`. consent_log table use in the notification dispatcher.

Absorbs: `isw/consent-ledger`

Interface: changeConsent({subject:{type,id}, channel, purpose, status:'granted'|'withdrawn', source, evidence?, at}) -> ConsentRecord; currentConsent(subject, channel, purpose) -> {status, since, source}; canContact(subject, channel, purpose) -> boolean; withdrawAcross(subject) ; table consent_record (append-only, no updates, no deletes).

Generalisation:
- Generalise Person to a polymorphic subject; channels email, sms, whatsapp, push, voice; purposes transactional, marketing, product-updates.
- Encode precedence: explicit withdrawal beats implicit grant; a grant after withdrawal needs an explicit re-consent source (not a pre-ticked or inferred box).
- Database trigger forbids UPDATE and DELETE on the table.
- Export for subject-access requests.

Depends on: `db-migrations`, `audit-log`

Verification:
- Rule tests: STOP then website tick keeps withdrawn; re-consent via explicit source restores; sibling contacts sharing a number all withdrawn.
- Migration test proves UPDATE and DELETE are rejected.

Lessons to encode:
- Ticked website boxes once overwrote consent and undid STOP; use a single changeConsent over an append-only ledger (isw).

### credential-vault-byok (P1, platform, effort M, ts-next, third-party-integrations)

**Bring-your-own-key credential vault with health halting and leak guard.** Stores per-tenant third-party credentials encrypted at rest, resolves them at call time, checks their health on a schedule and halts dependent jobs when a key is revoked or out of quota, and guards against leaking secrets into logs, responses and audit rows. Never returns full secrets to the UI (masked last-4 only).

Why this source: picasso is the only repo that encrypts at rest, separates resolve from store, and halts work on unhealthy keys; clinicos stores integration keys in plain settings columns with masking only at display, which is a leak waiting to happen.

Sources:
- primary, picasso: `src/lib/credentials/store.ts`, `src/lib/credentials/resolve.ts`, `src/lib/credentials/health.ts`, `src/lib/credentials/leak-guard.ts`, `src/lib/credentials/index.ts`, `src/lib/db/schema/providers.ts`. Envelope-encrypted store, resolver, health checks that halt, leak-guard scrubber.
- reference, clinicos: `backend/src/routes/settings.js`. Tenant integration settings with masked display; stores values in plaintext columns, which is the baseline to avoid.
- reference, harness: `server/integrations/store.ts`. Secret-store-and-redactor interface used by MCP and connectors.

Absorbs: `picasso/byok-credential-vault`, `clinicos/tenant-integration-credentials`

Interface: vault.put({tenantId, provider, name, value, scopes?}); vault.resolve({tenantId, provider}) -> {value, keyId} (server only); vault.mask(value) -> '...last4'; vault.checkHealth(provider, probe) -> Healthy|Revoked|OverQuota; scrub(obj) -> obj with secrets redacted; table provider_credential.

Generalisation:
- Plug into envelope-encryption (KMS or local key) and tenant row-level security.
- Provider probes are registered by integration modules (Resend, Razorpay, Stripe, WhatsApp) through integration-kit.
- Emit audit-log entries for put, rotate, delete and resolve-denied; never for the value.
- Kill-switch flag per provider so ops can stop all calls using a key.

Depends on: `envelope-encryption`, `audit-log`, `kill-switch-flags`, `integration-kit`, `db-migrations`

Verification:
- Tests: ciphertext at rest differs per row; resolve for the wrong tenant is denied; scrub removes values from nested logs; health failure halts and raises an alert.
- A grep-based CI check ensures no vault value type is JSON-serialised in route responses.

Lessons to encode:
- Recipient addresses and integration secrets in plaintext columns are a standing risk; decide early which columns are encrypted (evntx review).

### csv-import-engine (P1, platform, effort L, ts-next, scraping-ingestion)

**CSV import engine: encoding sniff, mapping, per-row transactions, conflicts, resumable, idempotent CLI.** Import spreadsheets safely: decode (UTF-8, BOM, UTF-16, Windows-1252 sniffing), delimiter and header detection (title rows, duplicate headers, ragged rows), a column-mapping step, per-row transactions with a resumable job and a report, conflict handling with provenance, dry-run, and an idempotent dependency-ordered operator CLI with exit codes 0, 1, 2.

Why this source: nitksaa has the only complete, tested parse-and-resume engine; gmblr adds the operator CLI discipline (idempotent, ordered, exit codes). The roster-specific 1342-line process.ts must be generalised to a registered entity importer.

Sources:
- primary, nitksaa: `src/lib/csv/parse.ts`, `src/lib/csv/index.ts`, `src/lib/imports/process.ts`, `src/lib/imports/mapping.ts`, `src/lib/imports/conflicts.ts`, `src/lib/imports/fields.ts`, `src/lib/imports/file-rules.ts`, `src/lib/imports/report.ts`, `src/lib/imports/upload.ts`. Parser (500 lines, papaparse) with encoding and delimiter sniffing; resumable engine with per-row transactions; mapping, conflicts, report. process.ts is 1342 lines and roster-welded.
- secondary, gmblr: `scripts/import_meeting.py`, `api/tests/test_import_meeting.py`, `docs/runbooks/import-meeting.md`. Idempotent dependency-ordered bulk importer CLI with exit codes 0/1/2.

Absorbs: `nitksaa/csv-import-engine`, `gmblr/idempotent-bulk-importer-cli`

Interface: decodeCsv(buffer) -> {text, encoding}; sniff(text) -> {delimiter, headerRow}; defineImporter({entity, fields[], keys[], conflictPolicy, validate, upsert}); startImport({fileId, mapping, dryRun}) -> jobId; resumeImport(jobId); importReport(jobId); CLI importer with --dry-run and exit codes.

Generalisation:
- Importer is registered per entity (zod fields, natural keys, upsert port); remove roster tables and fields.
- Job state lives in a table with row cursor; runs on job-queue; per-row transaction with savepoint so one bad row never aborts the file.
- Conflict policy options: skip, overwrite empty only, overwrite, manual review; provenance recorded.
- Formula and encoding hostile input tested; uploads limited by size and type.
- CLI twin uses the same importer registry.

Depends on: `csv-safe`, `job-queue`, `db-migrations`, `audit-log`

External (packages and env var names): papaparse; iconv-lite or TextDecoder

Verification:
- Parser tests: BOM, UTF-16, Windows-1252, semicolon, title rows, duplicate headers, ragged rows, quoted newlines.
- Engine tests: kill mid-run and resume; conflicting duplicates; per-row error report; dry-run changes nothing.
- CLI tests: exit codes and idempotent re-run.

Lessons to encode:
- Lax parsing is a bug source: reject dates that are numbers or datetimes; \d accepts other scripts' digits (gmblr).

### email-bulk-guardrails (P1, platform, effort M, ts-next, messaging-notifications)

**Bulk email guardrails: sending-subdomain guard, preflight, circuit breaker, daily cap, warming.** Safety rails for any campaign or newsletter send: bulk mail may only leave from a dedicated sending subdomain of the configured root (never the apex), an ordered pure preflight (bulk disabled, sending domain, circuit breaker, no recipients, daily cap, confirmation required or mismatch), a bounce/complaint-rate circuit breaker with minimum volume, a daily cap, and a warming schedule.

Why this source: Only nitksaa implements bulk-send safety; the only known hole is a missing public-suffix check on MAIL_ROOT_DOMAIN (a root of 'co.uk' would be accepted), which this module adds.

Sources:
- primary, nitksaa: `src/lib/email/guard.ts`, `src/lib/email/policy.ts`, `src/lib/outreach/rates.ts`, `src/lib/outreach/warming.ts`, `src/lib/outreach/send.ts`, `src/lib/outreach/campaigns.ts`, `src/lib/outreach/segment.ts`, `src/lib/outreach/shared.ts`. assertBulkSendDomain, bulkSendPreflight (pure, ordered reason codes), rates, warming, campaign send loop.

Absorbs: `nitksaa/bulk-send-guardrails`

Interface: assertBulkSendDomain(fromDomain, {root}) throws SendingDomainError; bulkSendPreflight({settings, recipients, stats, confirmation}) -> {ok} | {ok:false, reason}; circuitBreaker(stats, settings) -> open|closed; warmingCap(day, plan) -> number; settings keys bulk_send_enabled, daily_send_cap, bulk_confirm_threshold, bounce_rate_threshold_pct, complaint_rate_threshold_pct, circuit_breaker_min_volume.

Generalisation:
- Keep only guard, preflight, breaker, daily cap and warming (about 700 lines); campaigns, segments and roster-specific code stay out.
- Add a public-suffix check (psl list) so the root domain cannot be a public suffix; require MAIL_ROOT_DOMAIN to be a registrable domain.
- Settings read from a typed settings port, defaults in code, editable in an admin screen.
- Warming schedule configurable (default doubling to the daily cap over 4 weeks).

Depends on: `email-sender`, `email-deliverability`, `config-env`

External (packages and env var names): publicsuffix-list or psl; env MAIL_ROOT_DOMAIN; env MAIL_FROM_DOMAIN

Verification:
- Table-driven tests for every preflight reason in order, including confirmation_required and confirmation_mismatch.
- Breaker tests with injected stats below and above min volume; psl tests (co.uk rejected, example.co.uk accepted).

Lessons to encode:
- Bulk mail from the apex domain puts the transactional reputation at risk; force a sending subdomain (nitksaa).

### email-deliverability (P1, platform, effort M, ts-next, messaging-notifications)

**Email deliverability: suppression, unsubscribe (RFC 8058), bounce and complaint ingest.** Everything that keeps sender reputation healthy: a suppression list keyed on the address value (hard bounce stops all mail except sign-in; spam complaint stops marketing only), purpose-prefixed HMAC unsubscribe tokens, a confirm-page GET and a one-click POST (RFC 8058 List-Unsubscribe-Post), and verified ingest of bounce and complaint events from SES via SNS (signature verified, TopicArn pinned) and from Resend via Svix.

Why this source: isw has the best suppression semantics and token design, and nitksaa's SNS verifier is the most security-complete (cert URL host pinning, replay window, TopicArn equality, redirect refusal); neither alone covers both providers. tcktng has only a basic table.

Sources:
- primary, isw: `apps/web/lib/comms/unsubscribe.ts`, `apps/web/lib/comms/webhook-signatures.ts`, `apps/web/app/api/webhooks/email`, `apps/web/app/api/webhooks/unsubscribe`. Suppression reasons HARD_BOUNCE and SPAM_COMPLAINT with the stop-scope rules, HMAC token `unsubscribe-marketing.<personId>`, Svix verification with tolerance and rotation.
- secondary, nitksaa: `src/lib/outreach/sns.ts`, `src/lib/outreach/events.ts`, `src/app/api/webhooks/ses/route.ts`, `src/lib/outreach/unsubscribe.ts`, `src/db/schema/outreach.ts`. SNS verification: canonical string per message type, https sns.<region>.amazonaws.com .pem only, RSA-SHA1/SHA256, 1 h replay window, cert cache, TopicArn must equal ours, SubscribeURL trusted-host check, redirect:'error'; event mapping into suppression.
- secondary, tcktng: `src/app/api/unsubscribe`, `prisma/schema.prisma (EmailSuppression)`. Suppression table and public unsubscribe API.

Absorbs: `nitksaa/ses-sns-webhook-ingest`

Interface: suppressions.check(address, class) -> {allowed, reason?}; suppressions.add({address, reason, source, at}); createUnsubscribeToken({purpose, subjectId}) / verifyUnsubscribeToken(token); handlers GET /unsubscribe (confirm page) and POST /unsubscribe (one-click, RFC 8058); verifySnsMessage(msg, {topicArn, now}); verifySvix(headers, body, secrets[]); ingestEmailEvent(event) -> suppression + metric; register with webhook-inbound as provider verifiers 'ses' and 'resend'.

Generalisation:
- Move SES_TOPIC_ARN into the validated config schema (nitksaa read it from process.env outside the schema).
- Register SNS and Svix verifiers into webhook-inbound; the module owns only mapping and suppression.
- Make the unsubscribe GET render a confirm page and perform the change only on POST (mail scanners prefetch links).
- Tokens: purpose-prefixed HMAC; decide expiry per purpose (marketing unsubscribe never expires, preference links do).
- Key suppression on the normalised address value, not on a contact id, so a deleted-and-reimported contact stays suppressed.
- Complaint-rate and bounce-rate counters exposed for email-bulk-guardrails circuit breaker.

Depends on: `webhook-inbound`, `consent-ledger`, `tokens-core`, `db-migrations`

External (packages and env var names): env SES_TOPIC_ARN; env SES_WEBHOOK_SECRET; env RESEND_WEBHOOK_SECRET; env UNSUBSCRIBE_SIGNING_SECRET

Verification:
- Unit tests: SNS verification vectors (valid, wrong signing cert host, wrong TopicArn, stale timestamp); Svix valid/rotated/stale; hard bounce suppresses transactional except sign-in; complaint suppresses marketing only.
- Handler tests: GET does not unsubscribe; POST does; invalid token returns the same page shape.
- Smoke: replay recorded SES Bounce, Complaint and SubscriptionConfirmation fixtures through the route.

Lessons to encode:
- Unsubscribe GET links must show a confirm page because mail scanners prefetch them (isw).
- SNS: pin cert host to sns.<region>.amazonaws.com, require TopicArn equality, never follow SubscribeURL redirects (nitksaa).
- Suppress by value: hard bounce stops everything except sign-in links; spam complaint stops marketing only.

### google-workspace-client (P1, platform, effort M, ts-next, third-party-integrations)

**Google client for Node: service-account JWT, delegation, Sheets, Drive, Analytics, Search Console.** Call Google APIs from a server without the googleapis SDK: service-account JWT (RS256 via node:crypto), optional domain-wide delegation subject, token cache, base-URL guard so tests can point at a fake, and thin typed clients for Sheets (atomic replace, formulas safe), Drive (Shared Drive aware uploads) and the Analytics Data and Search Console APIs used by the dashboard.

Why this source: web-dashboard is the only dependency-free, tested Google client with delegation and base-URL guard; assetbot supplies the Drive Shared Drive rules. rolo's People sync mixes user OAuth with server routes and is a reference only.

Sources:
- primary, web-dashboard: `src/collectors/google.js`, `src/collectors/provision.js`, `src/googleLink.js`. Service-account JWT with node:crypto, GOOGLE_IMPERSONATE_SUBJECT, token URL and API base overrides restricted to loopback or googleapis, GA4 and Search Console collectors (714 lines).
- secondary, assetbot: `gdrive.py`. Drive resumable upload to a Shared Drive: supportsAllDrives=true, 8 MB chunks, role reader type anyone link; service accounts have zero personal quota.
- secondary, rolo: `backend/src/app/api/sync/google/route.ts`. Google People contacts sync reference; token refresh bugs make it a cautionary example.

Absorbs: `web-dashboard/google-service-account-client`, `rolo/google-people-contacts-sync`

Interface: createGoogleAuth({serviceAccountJson, scopes, subject?}) -> {getToken()}; sheets.values.get/update/append/replace(range, rows, {input:'RAW'}); drive.upload({name, mime, stream, parentId, sharedDrive:true}); analytics.runReport(...); searchConsole.query(...).

Generalisation:
- Accept inline JSON or file path for the service account (hosts without persistent files).
- Sheets replace is atomic: write values then clear the trailing range, RAW input by default; guard formulas with csv-safe when USER_ENTERED is required.
- Header row updated in place, never inserted.
- Drive helpers always set supportsAllDrives=true and surface the zero-quota service account error clearly.
- Base URLs overridable only to loopback for fakes.

Depends on: `integration-kit`, `csv-safe`, `credential-vault-byok`

External (packages and env var names): env GOOGLE_SERVICE_ACCOUNT_JSON; env GOOGLE_IMPERSONATE_SUBJECT; env GOOGLE_TOKEN_URL; env GOOGLE_ANALYTICS_API; env GOOGLE_SEARCH_API

Verification:
- Fake Google server tests: JWT claims and signature, token cache expiry, 401 refresh, Sheets replace leaves no stale tail, Drive resumable chunks.
- Live smoke with a test service account documented (manual).

Lessons to encode:
- Service accounts have zero Drive quota; upload into a Shared Drive with supportsAllDrives=true (assetbot).
- A hosting platform without files cannot hold a key file; accept inline JSON (expenseflow).

### google-workspace-py (P1, platform, effort M, python, third-party-integrations)

**Google Sheets and Drive for Python: gspread worksheet helper, durable replica with restore, mirrors.** Python helpers for Google Sheets as a durable replica or export target: worksheet getter that takes inline JSON or a file path and returns None when unconfigured, snapshot sync (atomic replace, RAW input) with restore on a cold start, a write-through mirror, WooCommerce-style exporter with in-place header update, and Drive upload to a Shared Drive.

Why this source: expenseflow has the replica and restore design and tests; ecom has the cleanest exporter; legalflow the shortest mirror. All three have flaws that the module must fix: clear-then-append is non-atomic, USER_ENTERED allows formula injection, and a display formula overwrote a machine key column.

Sources:
- primary, expenseflow: `tools/sheets_sync.py`, `tools/test_sheets.py`. gspread service-account helper (inline JSON or path), durable replica with restore_from_sheets, tests.
- secondary, legalflow: `tools/sheets_sync.py`. Write-through mirror (89 lines) with key-optional fallback.
- secondary, ecom: `sheets.py`, `static/app.js`. Sheets exporter: header row updated in place, best-effort formatting, price parsing.
- secondary, assetbot: `gdrive.py`, `gdrive_cleanup.py`. Drive resumable upload to Shared Drive and cleanup.

Absorbs: `expenseflow/google-sheets-service-account-client`, `expenseflow/sheets-durable-replica`, `legalflow/google-sheets-mirror`, `ecom/google-sheets-woocommerce-exporter`

Interface: get_worksheet(name) -> Worksheet | None; replace_rows(ws, headers, rows, input='RAW'); restore_rows(ws) -> list[dict]; mirror(entity, row); export_products(rows, fields); drive_upload(path, parent_id, shared_drive=True).

Generalisation:
- Replace clear-then-append with update of the whole range then clear of the leftover tail (atomic enough: no empty-tab window).
- RAW input by default, formula guard for any USER_ENTERED path.
- Never overwrite a machine key column with a display formula; add a separate link column and teach restore to parse both.
- Header row updates in place, never inserted; honour the selected-fields argument (ecom ignored it).
- Formatting is best-effort and never fails the export.
- Blocking calls run off the event loop in async apps.

Depends on: `integration-kit-py`, `csv-safe`

External (packages and env var names): gspread==6.1.2; google-auth; env GOOGLE_SHEETS_ID; env GOOGLE_SERVICE_ACCOUNT_JSON

Verification:
- pytest with a fake gspread: replace never leaves empty tab on mid-write failure; restore round trip; inline JSON and path both accepted; formula strings land inert.

Lessons to encode:
- Google Sheets is the durable replica on free hosts; restore on cold start, but writes newer than the last sync are lost (expenseflow).
- Clear-then-append is non-atomic: a crash leaves an empty tab and the next cold start restores nothing (expenseflow review).
- Update the header row in place, never insert (ecom).

### ingestion-pipeline (P1, platform, effort L, ts-next, scraping-ingestion)

**Ingestion pipeline: source adapters, run records with SLA, drift detection, last-good snapshots, kill switches.** Run recurring ingestion from many sources safely: typed source adapters, runs with SLA and run records, raw-shape fingerprinting that detects structural drift, last-good snapshots to serve when a source breaks, per-source kill switches, manual fallback entry, amendments, alerts when a source goes stale, and ops views.

Why this source: stridez is the only repo with drift detection and last-good snapshots with a tested resilience suite; tcktng adds the runner and queue. Trim the 6000-line package to the core pipeline plus drift, snapshots and alerts.

Sources:
- primary, stridez: `src/lib/ingestion/types.ts`, `src/lib/ingestion/pipeline.ts`, `src/lib/ingestion/parse.ts`, `src/lib/ingestion/raw-shape.ts`, `src/lib/ingestion/adapters/index.ts`, `src/lib/ingestion/write.ts`, `src/lib/ingestion/manual.ts`, `src/lib/ingestion/amend.ts`, `src/lib/ingestion/drift.ts`, `src/lib/ingestion/snapshot.ts`, `src/lib/ingestion/alerts.ts`, `src/lib/ingestion/ops-controls.ts`, `tests/ingestion/resilience.test.ts`, `scripts/ingest.ts`. Adapter pipeline (515 lines), drift (170), snapshots (226), alerts (87), ops controls; flags ingest_<club>; resilience tests.
- secondary, tcktng: `src/lib/scrape/ingest.ts`, `src/lib/scrape/run.ts`, `src/lib/scrape/housekeeping.ts`, `src/lib/scrape/queue.ts`. Ingest runner and housekeeping.

Absorbs: `stridez/ingestion-adapter-pipeline`, `stridez/source-drift-snapshots-alerts`

Interface: defineSource({id, adapter, schedule, sla, killSwitchKey}); runSource(id) -> RunRecord; detectDrift(prevShape, rawPayload) -> {drifted, diff}; snapshot.save/last_good(sourceId); manualEntry(sourceId, records); alerts.checkStale(); ops list and pause endpoints.

Generalisation:
- Remove sport-specific parse and amend modules; keep generic record types with a schema per source.
- Kill switch via feature flags; stale-data alert via alert-gating.
- Records written through a upsert-by-natural-key contract with provenance (source, run id, fetched_at).
- Serve last-good snapshot with a visible stale banner flag in the API.

Depends on: `polite-scraper`, `job-queue`, `kill-switch-flags`, `alert-gating`, `db-migrations`, `source-rights-register`

Verification:
- Resilience tests: shape change flagged; failed run keeps last good; kill switch halts; SLA breach alerts once.
- Smoke: run a fixture adapter twice; second run is a no-op diff.

Lessons to encode:
- Show stale data as stale (sticky banner, state in the API) rather than silently serving old data (gmblr, stridez).
- Keep prior data on fetch failure; never replace with empty.

### invoice-engine (P1, platform, effort M, ts-next, payments-billing)

**Invoice engine: gapless FY numbering, immutable issued rows, credit notes, void not delete.** Invoice lifecycle that satisfies Indian accounting rules and is a good default elsewhere: draft then issued, gapless per-series and per-fiscal-year numbers from a SQL function, immutability triggers on issued invoices, void (never delete), credit notes in their own series linked to the original, frozen notes at issue time, proration helpers, status derived from payments, and a series high-water mark guard.

Why this source: stridez enforces gaplessness and immutability in the database (the only robust way), getfit has the richest document model (credit notes, notes, proration), web-dashboard shows the high-water-mark guard when numbering is in a file. clinicos couples billing to stock deduction triggers and per-tenant rules that are not reusable.

Sources:
- primary, stridez: `src/lib/billing/invoices.ts`, `src/lib/billing/read.ts`, `drizzle/0001_integrity.sql`, `tests/billing/invoices.test.ts`, `src/app/api/billing/invoices/route.ts`. stridez_next_invoice_seq(fy) SQL function, fiscalYearFor in IST, INVOICE_PREFIX, immutability triggers, credit notes (765 lines).
- secondary, getfit: `src/modules/billing/invoice.ts`, `src/modules/billing/proration.ts`, `src/modules/billing/invoice-notes.ts`, `src/modules/billing/invoice-document.ts`. Credit notes, frozen notes, proration (385 lines).
- secondary, web-dashboard: `src/billing.js`, `src/store.js`. Series high-water mark with a backup file and invoice-series.json.
- secondary, clinicos: `backend/src/services/billing.js`, `backend/migrations/005_billing.sql`, `backend/migrations/037_billing_rules.sql`. Invoicing with stock deduction trigger and per-tenant billing rules; coupling to inventory is the cautionary part.

Absorbs: `stridez/gst-gapless-invoicing`, `web-dashboard/gst-invoicing-engine`, `clinicos/invoicing-engine`, `clinicos/billing-rules-presets`

Interface: createDraft({lines, customer, series, currency}) -> Invoice; issue(invoiceId) -> numbered, locked; void(invoiceId, reason); createCreditNote({invoiceId, lines, reason}) -> own series; derive status from payments (refreshInvoiceStatuses with an invariant check); SQL function next_invoice_number(series, fy); triggers forbidding UPDATE of issued rows except status fields.

Generalisation:
- Series and FY start month configurable; number format template (PREFIX/FY/0001).
- SQL function uses a per-series counter row with SELECT ... FOR UPDATE inside the issuing transaction so rollbacks do not burn numbers.
- Document totals come from money-core and gst-tax-engine; the invoice stores a frozen snapshot of customer and supplier.
- Denormalised status is a projection with a named invariant that reports disagreement.
- Optional hooks (stock deduction, ledger posting) are ports, not built in.

Depends on: `money-core`, `gst-tax-engine`, `db-migrations`, `ledger-double-entry`

Verification:
- Concurrency test: 50 parallel issues yield gapless sequence; rollback does not consume a number.
- Trigger tests: updating an issued line fails; void keeps the number; credit note references the original.
- Golden-file invoice totals for 10 scenarios.

Lessons to encode:
- Gapless numbers need the database: a SQL function under row lock inside the issuing transaction; file-based counters need a high-water mark and backup (stridez, web-dashboard).
- Issued rows are immutable; void, never delete.
- Denormalised columns are projections: invoices.status re-derived with a named invariant (edubuddy).

### notification-dispatcher (P1, platform, effort L, ts-next, messaging-notifications)

**Notification dispatcher: event to recipients to channels, consent-gated, deduped, outboxed.** Turn a domain event into notifications: resolve recipients and their channel ladder (in-app, push, email, WhatsApp, SMS), apply consent and send policy, a dedupe key and a per-recipient attention budget, render the template per channel, write to a transactional outbox with a retry ladder, and record a communication log row per attempt so support can answer 'did they get it'.

Why this source: evntx has the cleanest consent-aware dispatcher with an outbox; stridez has the best dedupe and templating tests; nitksaa has the retry outbox; edubuddy has the idea (an attention budget per recipient) but only as schema. clinicos and vep dispatchers call no real provider, so they contribute table shapes and the ladder only.

Sources:
- primary, evntx: `packages/core/src/notify/service.ts`, `packages/core/src/notify/branding.ts`, `packages/core/src/notify/inbound.ts`, `packages/core/src/notify/outbox.ts`. Consent-aware dispatcher with channel preference, outbox, branding, inbound handling.
- secondary, stridez: `src/lib/notify/fanout.ts`, `src/lib/notify/templates.ts`, `src/lib/notify/inbox.ts`, `src/lib/notify/types.ts`, `src/lib/notify/jobs.ts`, `tests/notify/fanout.test.ts`. Consent-gated fan-out with dedupe keys, templates and inbox (929-line fanout to be trimmed).
- secondary, vep: `apps/api/src/modules/notifications/service.ts`, `packages/db/src/schema/ops.ts`. Multi-channel ladder: in-app, then WhatsApp, SMS, email on failure; consent gating.
- secondary, nitksaa: `src/lib/notifications/dispatch.ts`, `src/lib/notifications/render.ts`, `src/lib/submissions/jobs.ts`, `src/db/schema/content.ts`. Transactional outbox with retry; render per channel.
- secondary, clinicos: `backend/src/services/communication.js`, `backend/migrations/006_communication_audit.sql`, `backend/migrations/025_expand_communication_logs.sql`. Communication log schema and dispatcher shape; providers are stubs.
- secondary, edubuddy: `src/db/schema/comms.ts`, `src/lib/datetime.ts`. Attention ledger: per-recipient notification budget; schema only.

Absorbs: `evntx/notify-dispatcher-consent`, `vep/notification-dispatcher-ladder`, `stridez/notification-fanout-dedupe`, `nitksaa/transactional-outbox-notifications`, `clinicos/messaging-dispatcher-comm-logs`, `edubuddy/attention-budget-notification-ledger`

Interface: notify({event, recipients, data, dedupeKey?, channels?, urgency?}) -> NotificationId[]; registerChannel(name, ChannelSender); registerTemplate(eventType, {inApp, email, whatsapp, push, sms}); preferences port (per user, per event type, per channel); outbox worker runOutbox(now); tables notification, notification_attempt (comm log), notification_preference; getTimeline(recipientId).

Generalisation:
- Cut stridez's 929-line fanout to the core: resolve, filter (consent, preference, budget), dedupe, enqueue.
- Channels are adapters: in-app (own table), email (email-sender), whatsapp (whatsapp-cloud), sms (sms-gateway), push (web-push), telegram (telegram-notify).
- Decision step is outbound-send-policy; deferred rows carry notBefore and a registered flush job.
- Attention budget: max N non-urgent notifications per recipient per day, urgent bypass logged.
- Encrypt or hash recipient addresses at rest (decide per deployment); never store sign-in links in comm logs.
- Template registry keyed by event type with required-variable schema shared with email-templates.

Depends on: `consent-ledger`, `outbound-send-policy`, `email-sender`, `job-queue`, `db-migrations`

Verification:
- Table tests: consent withdrawn skips channel; dedupe key suppresses repeat within window; budget exhausted defers non-urgent; ladder falls to next channel on permanent failure.
- Outbox tests: crash after enqueue is retried; poison message goes dead after N attempts with an alert.
- Smoke: notify a seeded user across in-app and email (local driver) and read the timeline.

Lessons to encode:
- Recipient addresses on notification, outbox and magic-link rows are stored in plaintext; decide early which PII columns are encrypted (evntx review).
- Inline sends tie request latency to providers; always enqueue (nitksaa outbox).
- Never ship a dispatcher that records 'sent' without a provider call (clinicos, vep).

### oauth-connected-accounts (P1, platform, effort L, python, third-party-integrations)

**OAuth connected accounts: authorize, state, PKCE, token refresh, revoke, safe return-to.** Let a user connect third-party accounts (Google, Meta, X, LinkedIn): adapter per provider with auth URL, code exchange, refresh and revoke; state stored hashed and single-use, PKCE for X, safe_return_to validation, scope diffing, token expiry and proactive refresh, revoke on cancel, a connected-accounts list with health, and fake OAuth servers for tests. The TypeScript port is a required deliverable because no TS repo has a reliable implementation (rolo's refresh logic is broken).

Why this source: content-machine is the only complete, tested, multi-provider OAuth implementation (fake OAuth server, state hashing, return-to safety). It is 1887 lines in one file and must be split into core, adapters and storage. rolo's connected-accounts code is UI with a broken refresh path.

Sources:
- primary, content-machine: `tools/lib_oauth.py`, `tools/lib_direct_auth.py`, `tools/fake_oauth.py`, `tools/lib_redact.py`, `tools/lib_ssrf_guard.py`. lib_oauth.py (1887 lines): Adapter classes for Google, Meta, X and LinkedIn, state hashing, safe_return_to, revoke on cancel; lib_direct_auth (540 lines): token lifecycle.
- secondary, rolo: `lib/features/settings/presentation/connected_accounts_screen.dart`, `backend/src/app/api/sync/google/route.ts`. Connected accounts list UI reference; sync route shows failure modes.
- secondary, picasso: `src/lib/credentials/resolve.ts`. Credential resolution and health halting to pair with token storage.

Absorbs: no surveyed module (new composition or carved out of a larger source)

Interface: begin_connect(provider, user, return_to) -> {authorize_url, state}; complete_connect(provider, code, state) -> Connection; refresh(connection) ; revoke(connection); list_connections(user) -> [{provider, account, scopes, expires_at, health}]; safe_return_to(url); Adapter protocol(authorize_url, exchange, refresh, revoke, whoami).

Generalisation:
- Split lib_oauth.py into core (state, PKCE, return_to), adapters (one file per provider) and store (encrypted tokens via credential-vault-byok).
- Ship TypeScript twin with identical protocol and shared fixture tests.
- State stored hashed, single use, 10 minute expiry; open redirects refused.
- Proactive refresh job; failed refresh marks the connection needs-reconnect only on auth failures per the classifier.
- Scope diff on reconnect; revoke at provider on disconnect.

Depends on: `integration-kit-py`, `credential-vault-byok`, `job-queue`

External (packages and env var names): env GOOGLE_CLIENT_ID; env GOOGLE_CLIENT_SECRET; env META_APP_ID; env META_APP_SECRET; env X_CLIENT_ID; env X_CLIENT_SECRET; env LINKEDIN_CLIENT_ID; env LINKEDIN_CLIENT_SECRET; env YOUTUBE_CLIENT_ID; env YOUTUBE_CLIENT_SECRET

Verification:
- pytest against fake_oauth: happy path, replayed state, expired state, open-redirect return_to, refresh failure classification, revoke.
- TypeScript twin passes the same fixture scenarios.

Lessons to encode:
- Only an auth failure means reconnect; permission, quota and rate-limit failures do not (content-machine).
- Store state hashed and single use; validate return_to against an allowlist.

Risks:
- Large; build the core and Google adapter first, then others.

### outbound-send-policy (P1, platform, effort S, ts-next, messaging-notifications)

**Outbound send policy: opt-out, consent, frequency caps, quiet hours, session windows.** A pure decision function every outbound channel calls before sending: returns send, defer (with a not-before time) or deny (with a reason) from consent state, opt-out keywords, frequency caps (per day and per week outside an active window, enforced under a per-person lock), quiet hours computed in the recipient's timezone, queue expiry, and the 24 hour customer-service window rules for WhatsApp.

Why this source: getfit's pipeline is a clean, tested, pure function with honest delivery states; isw adds the concurrency lock, window logic and queue expiry; web-dashboard shows the timezone-correct hour computation (Date.getHours is a 5.5 hour bug on a UTC host).

Sources:
- primary, getfit: `src/modules/conversations/outbound.ts`, `src/modules/conversations/cap.ts`, `src/modules/conversations/optout.ts`, `src/modules/conversations/delivery.ts`, `src/modules/conversations/index.ts`, `src/modules/conversations/outbound.test.ts`, `src/modules/conversations/cap.test.ts`. Outbound pipeline: opt-out, consent, cap, honest delivery status; tests.
- secondary, isw: `packages/db/src/whatsapp-send.ts`. Caps 4/day and 2/week outside the event window under a per-person advisory lock, quiet hours 21:00 to 08:00 via Intl, queue expiry 24 h, FrequencyCapExceededError.
- secondary, web-dashboard: `src/notifyRules.js`. hourIn() with hourCycle h23 and an explicit timezone; quiet-hours deferral.

Absorbs: `getfit/outbound-message-guard`

Interface: evaluateSend({channel, purpose, recipient:{id, tz}, consent, history, now, window?, config}) -> {decision:'send'} | {decision:'defer', notBefore, reason} | {decision:'deny', reason}; withRecipientLock(recipientId, fn); isOptOut(text) -> boolean (STOP, UNSUBSCRIBE, band karo, ruko); quietHoursEnd(now, tz, {start, end}).

Generalisation:
- Move caps and quiet hours to config per channel and purpose; transactional messages bypass marketing caps but not opt-out.
- Compute hours with Intl.DateTimeFormat hourCycle h23 in the recipient or business timezone; never Date.getHours.
- Deferred messages are persisted with notBefore and must be picked up by a flush job registered at startup (isw held messages that nothing flushed).
- Add the dispatcher hook so every channel (email, WhatsApp, SMS, push) shares one decision path.

Depends on: `consent-ledger`, `job-queue`

Verification:
- Table tests across channels and purposes including defer-until computation across DST-free IST and a DST timezone.
- Concurrency test: two simultaneous sends at cap-1 yield exactly one send.
- Test that deferral without a registered flush job fails the startup self-check.

Lessons to encode:
- Quiet-hours WhatsApp is held and only sent by a flush job that nothing runs, and held messages expire after 24 h; a deferred-send design needs a scheduler or it silently drops messages (isw).
- Date.getHours depends on server timezone (UTC on hosts, IST on dev) and put evening classes in the afternoon (getfit).

### payment-fulfilment-idempotent (P1, platform, effort M, ts-next, payments-billing)

**Idempotent payment fulfilment: verify, webhook and reconcile paths converging on one claim.** Make 'order paid' exactly-once no matter which signal arrives first: a payment intent row is written before the redirect; the browser verify route, the webhook and a 5 minute reconcile job all call one fulfil() that claims PENDING to PAID with a conditional update (together with capacity or stock), matches amount and currency, accepts one gateway payment id per order, records durable post-payment markers for recoverable follow-up, and answers permanent data errors with 200.

Why this source: tcktng's fulfil is the most complete and has the money map document and test script; edubuddy contributes the intent-first rule and a single idempotency key per intent; stridez contributes exactly-once webhook transactions. isw's confirmOrderPayment adds a review queue for mismatches.

Sources:
- primary, tcktng: `src/lib/fulfil.ts`, `src/lib/checkout-orders.ts`, `src/lib/jobs/reconcile-payments.ts`, `src/lib/jobs/expire-orders.ts`, `src/app/api/checkout/`, `src/app/api/webhooks/razorpay/route.ts`, `docs/designs/money-map.md`, `scripts/test-fulfil.ts`. Three-path fulfilment with conditional-update claims, reconcile job, order expiry, money map design doc and a test script.
- secondary, edubuddy: `src/server/ledger/payments.ts`, `src/db/schema/fees.ts`. Payment intent persisted before redirect; callback, webhook, settlement poll and watchdog converge on one ledger idempotency key per intent.
- secondary, stridez: `src/lib/billing/webhook.ts`, `src/lib/billing/signature.ts`, `tests/billing/webhook.test.ts`, `tests/billing/api.test.ts`. Exactly-once transactional webhook processing with a unique (provider, event_id) record and domain-error handling.
- secondary, isw: `apps/web/lib/services/order-payment.ts`, `apps/web/lib/services/invoice-lifecycle.ts`, `apps/web/lib/actions/payments-review.ts`, `apps/web/app/api/internal/reconcile-payments`. confirmOrderPayment, manual payments review queue and reconcile endpoint.

Absorbs: `tcktng/idempotent-payment-fulfilment`, `edubuddy/payment-intent-safety-net`, `stridez/billing-webhook-idempotent`

Interface: createPaymentIntent({orderId, amountMinor, currency, provider}) -> intentId; fulfil({intentOrOrderId, evidence:{providerPaymentId, amountMinor, currency}, source:'verify'|'webhook'|'reconcile'}) -> {state:'paid'|'already_paid'|'mismatch'|'failed'}; reconcileStalePending({olderThan, limit}); expireUnpaid(); postPaymentMarkers.runDue(); review queue for mismatches.

Generalisation:
- Decouple from tickets: the claim is an UPDATE ... WHERE state='PENDING' RETURNING plus a caller-supplied transaction hook for domain effects (capacity, stock, entitlement).
- Ledger posting uses one idempotency key per intent (ledger-double-entry) when the app has a ledger.
- Reconcile on read and on a 5 minute job; mismatches (amount, currency, second payment id) go to a review queue and never auto-fulfil.
- POST_PAYMENT markers make recoverable follow-ups (send ticket, grant access) durable and retried.
- Webhook path registered with webhook-inbound; permanent data errors answered 200.

Depends on: `payment-gateway-core`, `razorpay-client`, `webhook-inbound`, `money-core`, `idempotency-store`, `job-queue`, `db-migrations`

Verification:
- Concurrency tests: verify, webhook and reconcile race on one order; domain effect runs exactly once.
- Mismatch tests: amount differs, currency differs, second payment id; each lands in review, none fulfils.
- Kill-after-claim test: crash between claim and markers leaves a recoverable marker.
- Smoke: simulated provider drives all three paths in sandbox.

Lessons to encode:
- Write the payment intent before redirecting the payer; make callback, webhook, settlement poll and watchdog converge on one idempotency key per intent so a replayed webhook is a no-op (edubuddy).
- The browser redirect is not proof: claim PENDING to PAID with a conditional update, match amount and currency, one gateway payment id per order, reconcile on read (tcktng, isw).
- A paid stay that clashes with an earlier booking is recorded but never announced as confirmed (cohost).

### payment-gateway-core (P1, platform, effort L, ts-next, payments-billing)

**Payment gateway core: provider interface, hosted checkout, simulated provider, return-URL safety.** Provider-agnostic hosted checkout: PaymentProvider interface (create hosted session, fetch session, verify callback, refund), adapters for Razorpay (via razorpay-client) and Stripe Checkout, a deterministic simulated provider for dev that signs its own webhooks, a PAYMENTS_PROVIDER switch that fails closed in production, return-URL origin allowlist, GatewayError with timeouts, and payment-status polling for the success page.

Why this source: isw is the only repo with a real two-provider gateway plus a reconcile path and return-URL safety; stridez adds the simulated provider that exercises the real webhook path; getfit adds a tested rail interface. clinicos's links are a stub.

Sources:
- primary, isw: `apps/web/lib/payments/gateway.ts`, `apps/web/lib/payments/provider.ts`, `apps/web/lib/payments/razorpay.ts`, `apps/web/lib/payments/stripe.ts`, `apps/web/lib/payments/types.ts`, `apps/web/lib/payments/return-urls.ts`. 700-line raw-fetch gateway: PAYMENTS_PROVIDER dev|razorpay|stripe, hosted sessions, server-to-server fetch for reconcile, GatewayError, GATEWAY_TIMEOUT_MS, return-URL allowlist (CHECKOUT_ALLOWED_RETURN_ORIGINS).
- secondary, stridez: `src/lib/billing/provider.ts`, `src/lib/billing/simulated.ts`, `src/lib/billing/checkout.ts`, `tests/billing/provider.test.ts`, `tests/billing/checkout.test.ts`. PaymentProvider interface with Razorpay and a deterministic simulated provider that signs its own webhooks through the production HMAC path.
- secondary, getfit: `src/modules/payments/rail.ts`, `src/modules/payments/razorpay.ts`, `src/modules/payments/stub.ts`, `src/modules/payments/rail.test.ts`, `src/modules/payments/razorpay.test.ts`. Payment rail adapter with a stub that is explicit about being a stub; tests.
- reference, clinicos: `backend/src/services/billing.js`, `backend/src/routes/public.js`, `backend/migrations/020_invoice_razorpay_links.sql`. Razorpay payment link and webhook stub (SDK not installed) that fabricates success; do not copy.

Absorbs: `isw/payments-gateway-hosted-checkout`, `stridez/payment-provider-abstraction`, `getfit/payment-rail-adapter`, `clinicos/razorpay-webhook-and-payment-links`

Interface: interface PaymentProvider{name, createHostedSession({orderId, amountMinor, currency, customer, returnUrl, metadata, idempotencyKey}) -> {sessionId, url}, fetchSession(id) -> {status, paymentId?, amountMinor, currency}, verifyReturn(params) -> boolean, refund({paymentId, amountMinor, idempotencyKey})}; getPaymentProvider(config); isReturnUrlAllowed(url); simulated provider with signSimulatedWebhook(event).

Generalisation:
- Strip event-ticket specifics (ticket holds, invoice lifecycle) out of the gateway; keep only the provider layer.
- Razorpay adapter delegates to razorpay-client; Stripe adapter uses the same raw-fetch approach (no SDK) for Checkout Sessions only.
- Provider choice by config; production refuses the simulated provider; simulated flows run in sandbox and in tests only.
- Return URLs validated against CHECKOUT_ALLOWED_RETURN_ORIGINS; no open redirects.
- Add a /payments/status route for the success page to poll while the webhook lands.

Depends on: `razorpay-client`, `money-core`, `integration-kit`, `idempotency-store`, `webhook-inbound`

External (packages and env var names): env PAYMENTS_PROVIDER; env RAZORPAY_KEY_ID; env RAZORPAY_KEY_SECRET; env RAZORPAY_WEBHOOK_SECRET; env STRIPE_SECRET_KEY; env STRIPE_WEBHOOK_SECRET; env CHECKOUT_ALLOWED_RETURN_ORIGINS; env GATEWAY_TIMEOUT_MS

Verification:
- Provider contract test suite run against razorpay (fake server), stripe (fake server) and simulated; all return identical normalised statuses.
- Production guard test: simulated and mock providers rejected when NODE_ENV=production.
- Return URL tests: open redirect attempts refused.
- Smoke: sandbox checkout creates a session, simulated payment webhook flips the order via payment-fulfilment-idempotent.

Lessons to encode:
- Never ship stubs that fabricate success (payment links, delivery metrics, AI output); stubs must be explicit, flagged and impossible to enable in production (clinicos review).
- Payment intent persisted before redirecting the payer (edubuddy, tcktng).
- A simulated aggregator must honour idempotency keys (stridez).

### pdf-lib-documents (P1, platform, effort M, ts-next, documents-pdf-export)

**pdf-lib document renderers: deterministic invoice, receipt, certificate, letterhead with QR and Unicode fonts.** Server-side PDF generation without a browser: deterministic A4 documents (tax invoice, receipt, certificate, QR pass) via pdf-lib with embedded Unicode fonts (Latin plus Devanagari and Kannada), a vector rupee mark fallback, letterhead sheet with institution details, table layout with page breaks, QR codes, and fixed creation dates so output is byte-stable for tests.

Why this source: getfit's renderer is the most thorough and deterministic; vep adds letterhead, certificate and QR. Both use the built-in Helvetica, which has no rupee sign and cannot render Devanagari (free text printed 'Rs.' or '?'), so an embedded font is the required fix.

Sources:
- primary, getfit: `src/modules/billing/invoice-pdf.ts`, `src/modules/billing/pdf-text.ts`, `src/modules/billing/invoice-document.ts`. Deterministic invoice renderer (482 lines) on pdf-lib 1.17.1 pinned; text sanitising.
- secondary, vep: `apps/api/src/modules/erp/documents.ts`, `apps/api/src/modules/compass/pdf.ts`. A4 renderers with QR and letterhead sheet: receipts, certificates, pass.

Absorbs: `getfit/invoice-pdf-renderer`, `vep/pdf-document-renderers`, `vep/pdf-letterhead-documents`

Interface: renderInvoicePdf(invoiceDoc, {brand, fonts}) -> Uint8Array; renderReceiptPdf; renderCertificatePdf; renderPassPdf(qrPayload); createFontSet({regular, bold, scripts}) -> embedded fonts; layout helpers table(), wrap(), pageBreak().

Generalisation:
- Embed Noto Sans (Latin) with Devanagari and Kannada subsets via @pdf-lib/fontkit; fall back per run to the right font; vector rupee mark only when the font lacks U+20B9.
- Brand from design tokens (colours, logo slot) not hard-coded; institution name from config.
- Pin pdf-lib 1.17.1; set creation and modification dates to a given value for byte-stable output.
- Input is the same document DTO used by pdf-document-templates so Chromium and pdf-lib render the same invoice.

Depends on: `money-core`, `gst-tax-engine`, `design-tokens`

External (packages and env var names): pdf-lib 1.17.1; @pdf-lib/fontkit; qrcode; fonts: Noto Sans, Noto Sans Devanagari, Noto Sans Kannada

Verification:
- Golden-file test: same input yields identical bytes; text extraction (pdftotext) contains the rupee sign and Devanagari names.
- Visual regression on a PNG raster of page one at 100 dpi.
- Large invoice (80 lines) paginates with repeated header.

Lessons to encode:
- Helvetica has no rupee sign: embed a Unicode font, draw a vector mark as fallback; non-Latin-1 prints '?' and Devanagari does not render without an embedded font (getfit).
- Pin pdf-lib; deterministic output is what makes PDF tests possible.

### pdf-render-chromium (P1, platform, effort M, ts-next, documents-pdf-export)

**Chromium PDF render service: concurrency gate, queue, cache, isolated contexts, fallback.** HTML to PDF (and PNG share images) through one headless Chromium that is shared and gated: a semaphore with a reserved public lane and a bounded queue answering 503 with Retry-After when full, a sha256 content-keyed result cache with in-flight de-duplication, isolated JavaScript-disabled browser contexts with a request allowlist (data: and https: only), render timeout, per-person quota, a print-ready HTML fallback when Chromium is unavailable, and page counting. Chromium never launches inside an ungated request.

Why this source: web-dashboard's service is the best-engineered gate and cache; evntx's renderer has the strongest isolation and a content hash; isw has per-person quotas and a graceful fallback. Spawning a browser per call (web-dashboard) is wasteful and is replaced by evntx's shared browser. mrko's html2canvas plus jsPDF is raster and inferior.

Sources:
- primary, web-dashboard: `src/pdf.js`. createPdfService: gate with PdfBusyError, public lane, 60 s cache (24 entries), in-flight dedupe, Buffer.from(bytes) wrap, PDF_MAX_CONCURRENT, PDF_MAX_QUEUE.
- secondary, evntx: `packages/pdf/src/renderer.ts`, `packages/pdf/src/validate.ts`, `packages/pdf/src/types.ts`. playwright-core shared browser, isolated context with javaScriptEnabled false, request allowlist, sha256 of output, countPdfPages, tagged PDF.
- secondary, isw: `apps/web/lib/reports/chromium.ts`, `apps/web/lib/reports/pdf-route.ts`, `apps/web/lib/reports/pdf-limits.ts`, `apps/web/lib/reports/pdf-fallback.ts`, `apps/web/lib/reports/pdf-session.ts`, `apps/web/app/api/social-card`, `docs/decisions/0005-pdf-and-image-rendering-via-headless-chromium.md`. RenderSlots, per-person quota, print-ready fallback, session handling, PNG share cards.

Absorbs: `web-dashboard/pdf-render-service`, `isw/pdf-chromium-share-cards`, `evntx/pdf-renderer-chromium`

Interface: createPdfRenderer({executablePath, maxConcurrent, maxQueue, publicLane, cacheTtlMs, timeoutMs, allowRequest}) -> {pdf(html, {format, margin, footer}) -> Buffer, png(html, {width, height}) -> Buffer, stats()}; class PdfBusyError (503 + Retry-After); renderRoute(handler, {quota}); fallbackPrintPage(html).

Generalisation:
- Playwright-core (shared browser, context per render) in place of puppeteer-core; one engine across apps.
- Config via env: PDF_MAX_CONCURRENT, PDF_MAX_QUEUE, PDF_CACHE_TTL_MS, PDF_RENDER_TIMEOUT_MS, CHROMIUM_EXECUTABLE_PATH.
- Wrap results as Buffer.from(uint8array) before Response (Uint8Array pitfall).
- No --no-sandbox by default; allow only via explicit flag in a container, run as non-root.
- Recycle the browser after N renders or on crash; health endpoint reports queue depth.
- Large reports run as background jobs on a worker with more RAM than the web process.

Depends on: `config-env`, `rate-limit`, `job-queue`

External (packages and env var names): playwright-core; env PDF_MAX_CONCURRENT; env PDF_MAX_QUEUE; env PDF_MAX_PUBLIC_CONCURRENT; env PDF_CACHE_TTL_MS; env PDF_RENDER_TIMEOUT_MS; env CHROMIUM_EXECUTABLE_PATH

Verification:
- Unit tests with a fake browser: concurrency never exceeds max; queue overflow returns PdfBusyError; identical HTML hits cache once; in-flight dedupe shares one render.
- Isolation tests: JS disabled; request to http:// and file:// blocked; external fetch to private IP blocked.
- Smoke: render an A4 invoice HTML to PDF and assert pdfinfo pages=1, fonts embedded.

Lessons to encode:
- Never launch headless Chromium inside a web request without a gate: bounded memory, one job at a time per worker, 503 Retry-After when full (web-dashboard, ecom).
- PDF table breaking left an empty bordered strip; draw the outline on the cells, not on an overflow:hidden clipping box (isw).
- Chromium's spellchecker downloads a dictionary from Google; disable it (harness smoke test caught it).
- Uint8Array must be wrapped in Buffer for Response in some runtimes (web-dashboard).

### polite-scraper (P1, platform, effort M, ts-next, scraping-ingestion)

**Polite scraper: identified bot, robots.txt, per-host pacing, JSON-LD first, bot-wall honesty.** A scraping toolkit that behaves: identified bot user agent, robots.txt parser (longest match, Allow wins ties) cached for an hour, per-host pacing, byte and time caps, SSRF-safe DNS-pinned fetch, bot-wall and challenge detection that fails honestly (never bypassed), JSON-LD first extraction with selector fallbacks, source adapters (listing, sitemap, feed, social), URL allow-list for user-supplied imports, and bounded same-site crawl.

Why this source: tcktng's fetch layer is the most disciplined (robots, pacing, bot-wall classification, SSRF pin) and has tests; planet-group's engine shows multi-format sources without dependencies but loses data on failure; cohost's allow-list and web-dashboard's bounded crawl cover user-driven imports and site audits. web-design is a plan with no code.

Sources:
- primary, tcktng: `src/lib/scrape/fetch.ts`, `src/lib/scrape/jsonld.ts`, `src/lib/scrape/adapters/`, `src/lib/scrape/normalise.ts`, `src/lib/scrape/text.ts`, `src/lib/scrape/sources.ts`, `src/lib/scrape/types.ts`. politeGet (EventsNearbyBot UA, robots parser, ROBOTS_TTL 1 h, HOST_DELAY 600 ms, BOT_WALL regex, SourceBlockedError on 401/403/429/451, byte caps, safeFetch DNS-pinned), jsonld extraction (297 lines), adapters.
- secondary, planet-group: `tools/scraper.mjs`, `tools/events.mjs`, `cities/<id>/sources.json`, `cities/<id>/scraper-status.json`. No-dependency event engine with JSON-LD, iCal, RSS and CSS; per-source status. Bug to avoid: it replaces prior events when a fetch fails.
- secondary, cohost: `app/api/properties/import-url/route.ts`, `lib/host-input/import-guard.ts`, `lib/host-input/import-fields.ts`, `lib/host-input/slots.ts`. Allow-listed listing URL importer with opt-in headless fetch.
- secondary, web-dashboard: `src/collectors/crawl.js`. Bounded same-site crawl: max pages, depth, concurrency, per-page bytes and timeout, cross-page findings.
- reference, web-design: `gemini.md`, `task_plan.md`, `findings.md`, `progress.md`. Event scraping engine blueprint: documented only, no code.

Absorbs: `tcktng/polite-scraper-framework`, `planet-group/event-scraper-engine`, `cohost/listing-url-importer`, `web-dashboard/bounded-site-crawl`, `web-design/event-scraping-engine-blueprint`

Interface: politeGet(url, {userAgent, hostDelayMs, maxBytes, timeoutMs, respectRobots:true}) -> {status, body, headers} | throws SourceBlockedError; robots.isAllowed(url, ua); extractJsonLd(html) -> entities[]; defineAdapter({id, discover(), parse()}); crawlSite({root, maxPages, maxDepth, concurrency}) -> pages[]; importFromUrl(url, {allowList}).

Generalisation:
- User agent string and contact URL come from config (no EventsNearbyBot hard-code).
- Use removeprefix for host normalisation (the host.lstrip('www.') bug strips characters).
- Keep prior data when a fetch fails; only replace on a successful parse and mark source stale (planet-group bug).
- Bot walls: detect and report 'blocked, needs manual or licensed source'; never add stealth or CAPTCHA bypass.
- Use ssrf-safe-fetch for DNS pinning; headless fetch only as an opt-in worker, not in a web request.
- Adapters return normalised records plus raw snapshot hash for evidence-fetch-cache and ingestion-pipeline.

Depends on: `ssrf-safe-fetch`, `config-env`, `job-queue`

External (packages and env var names): cheerio or linkedom (HTML parse); env SCRAPER_USER_AGENT; env SCRAPER_CONTACT_URL

Verification:
- Tests: robots parser vectors (longest match, Allow wins tie, wildcards, crawl-delay); pacing with injected clock; bot-wall regex fixtures return SourceBlockedError; JSON-LD fixtures from five real-structure pages.
- Failure test: fetch error keeps the previous dataset.
- Smoke against a local fixture server.

Lessons to encode:
- Bot walls and Cloudflare Turnstile cannot be bypassed by automation: detect, wait briefly, then fail honestly (ecom).
- host.lstrip('www.') strips characters not a prefix: 'webstore.com' becomes 'ebstore.com' (ecom review).
- Keep previous events when a scrape fails; do not overwrite with empty (planet-group review).
- Store image URLs are often protocol-relative; use urljoin and discard data: placeholders (ecom).

### razorpay-client (P1, platform, effort M, ts-next, payments-billing)

**Razorpay client: orders, payment links, refunds, signature verify, webhook events (raw fetch).** A typed Razorpay API client over raw fetch (no SDK): create orders with capture mode pinned to automatic, payment links and collections, fetch payment and order for server-to-server reconcile, refunds with an idempotency key stored in notes, checkout signature verification, webhook event-id derivation and previous-secret rotation, amount and currency matching helpers, error message extraction (including SDK plain-object errors), and a sandbox that signs its own webhooks.

Why this source: tcktng has the most battle-tested semantics (capture mode, refund idempotency, amount and currency matching, go-live doc, previous-secret rotation, production mock guard) but depends on the razorpay SDK and surfaces SDK plain-object errors; isw and stridez show raw fetch is enough and cleaner. clinicos's payment links are a stub that fabricates success and must not be used.

Sources:
- primary, tcktng: `src/lib/razorpay.ts`, `src/lib/razorpay-client.ts`, `src/lib/payments-status.ts`, `src/app/api/checkout/verify/route.ts`, `src/app/api/checkout/callback/route.ts`, `src/app/api/webhooks/razorpay/route.ts`, `docs/payments-go-live.md`, `scripts/lib/gateway-stub.ts`. ORDER_PAYMENT_CAPTURE automatic with a 3 day window, createGatewayOrder, gatewayErrorMessage for plain-object errors, refund idempotency via notes refundKey, mockSettlementAllowed guard, go-live checklist, gateway stub for tests.
- secondary, evntx: `packages/integrations/src/paymentlinks/index.ts`, `packages/integrations/src/paymentlinks/types.ts`, `packages/integrations/src/paymentlinks/razorpay.ts`, `packages/integrations/src/paymentlinks/cashfree.ts`. Payment links and collections with webhook receipts; second provider (Cashfree) behind the same interface.
- secondary, isw: `apps/web/lib/payments/razorpay.ts`, `apps/web/lib/payments/types.ts`. Raw-fetch Razorpay Payment Links with typed GatewayError and 15 s deadline; fetchRazorpayPayment for reconcile.
- secondary, stridez: `src/lib/billing/razorpay.ts`, `src/lib/billing/provider.ts`. Razorpay subscriptions and mandates over fetch; mandate assessment lives in recurring-mandate-billing.

Absorbs: `tcktng/razorpay-gateway-client`, `evntx/payment-links-collections`

Interface: createRazorpayClient({keyId, keySecret, baseUrl?, fetch?}) -> {createOrder, fetchOrder, fetchPayment, capture, createPaymentLink, fetchPaymentLink, cancelPaymentLink, refund({paymentId, amount, idempotencyKey}), listRefunds}; verifyCheckoutSignature({orderId, paymentId, signature, secret}); webhook verifier for webhook-inbound ('razorpay', with previous secret); assertSettlementMatches({order, payment, expectedMinor, currency}); razorpayErrorMessage(e).

Generalisation:
- Replace the SDK with raw fetch plus typed responses; keep Basic auth and 15 s deadline via integration-kit.
- Amounts in minor units from money-core; reject payment whose amount or currency differs from the stored order.
- One gateway payment id per order enforced in the fulfilment layer; this client exposes the ids.
- Sandbox mode implements the same interface and signs its own webhooks through the same HMAC path (stridez simulated provider).
- Payment-link flow and Cashfree adapter kept behind one PaymentLinkProvider interface.
- Go-live checklist document ships with the module (keys, webhook URL, events list, capture setting, test card).

Depends on: `integration-kit`, `money-core`, `webhook-inbound`

External (packages and env var names): env RAZORPAY_KEY_ID; env RAZORPAY_KEY_SECRET; env RAZORPAY_WEBHOOK_SECRET; env RAZORPAY_WEBHOOK_SECRET_PREVIOUS; env RAZORPAY_API_BASE_URL; env ALLOW_MOCK_PAYMENTS (dev only); env CASHFREE_PG_CLIENT_ID (optional)

Verification:
- Fake Razorpay server tests: order create, capture automatic, partial refund idempotent on repeated key, 4xx mapped to GatewayError.
- Signature vectors for checkout and webhook; previous-secret acceptance.
- Sandbox end-to-end: create order, simulate payment, signed webhook marks paid through webhook-inbound.
- Live smoke with test keys documented (manual).

Lessons to encode:
- The browser redirect is not proof of payment; verify server-to-server, match amount and currency, accept one gateway payment id per order (tcktng, isw).
- Pin capture mode to automatic or authorised payments auto-refund after the window (tcktng).
- Refund idempotency: put an idempotency key in notes and check it before issuing again.
- A simulated aggregator must honour idempotency keys or tests hide double charging; map unknown decline reasons to a retryable technical decline (stridez).

### stripe-billing-engine (P1, platform, effort L, ts-next, payments-billing)

**Stripe subscription engine: events are triggers, plan derived from current subscriptions.** Subscription billing on Stripe that survives out-of-order and overlapping webhooks: every event is only a trigger; a pure applyBillingEvent(event, ports) re-reads the customer's current subscriptions and derives the plan (active or trialing beats past_due beats unpaid or paused beats canceled), writes with compare-and-set, converges seat quantity in at most three rounds, notifies on a transition exactly once, uses per-minute idempotency-key buckets and 8 s bounded calls, and acknowledges permanent data errors. Also one-time credit packs and the Billing Portal.

Why this source: cohost's engine is the only one built as a pure, port-injected state derivation with explicit race handling (its review fixed trialing invisibility in the quantity sync, key bucketing, connect timeouts, clock margin on expires_at). ecom's webhook handler writes plan state from the event payload and is inferior, but its credit-pack and portal flows fill gaps.

Sources:
- primary, cohost: `lib/billing/subscription.ts`, `lib/billing/customer.ts`, `lib/billing/deadline.ts`, `lib/billing/quantity.ts`, `lib/billing/throttle.ts`, `lib/billing/api-error.ts`, `lib/stripe/client.ts`, `lib/stripe/webhooks.ts`, `app/api/webhooks/stripe/route.ts`, `app/api/stripe/checkout/route.ts`. applyBillingEvent with injected ports (478 lines), derivePlanFromSubscriptions precedence, convergeQuantity 3 rounds, isPermanentDataError, customer idempotency, bounded Stripe calls.
- secondary, cohost: `lib/payments/stripe-event.ts`, `lib/payments/raw-body.ts`, `lib/payments/serialization-retry.ts`, `lib/payments/quote-limit.ts`, `lib/payments/code-budget.ts`, `lib/payments/guest-key.ts`, `lib/payments/checkout-input.ts`, `lib/payments/discount-logic.ts`. Guest checkout and webhook hardening: event triage, raw body, SERIALIZABLE retry with jitter, quote limits, discount code budgets.
- secondary, ecom: `billing.py`, `app.py`, `db.py`. One-time credit packs, Billing Portal, checkout metadata fallback when subscription retrieval fails, dedupe grants on stripe_session_id, invoice.paid opens a new usage period.

Absorbs: `cohost/stripe-subscription-billing-engine`, `cohost/guest-checkout-webhook-hardening-kit`, `ecom/stripe-checkout-portal-webhooks`

Interface: createStripeClient({secretKey, fetch?, timeoutMs: 8000}); applyBillingEvent(event, ports) -> {state, transition?}; derivePlanFromSubscriptions(subs) -> PlanState; convergeQuantity({customerId, desired, ports, maxRounds: 3}); createCheckoutSession, createPortalSession, createCreditPackCheckout; stripe webhook verifier for webhook-inbound; ports {loadAccount, saveAccountCas, notifyTransition, now}.

Generalisation:
- Replace the property-per-seat price with a plan catalogue (billing-entitlements-lifecycle) and keep quantity sync optional.
- Move serialization-retry (SERIALIZABLE with 8 attempt jittered P2034 retry) and advisory-lock helpers to the database foundation module; keep checkout input and quote limit as recipes.
- Webhook verification and triage (400 for signed non-event bodies, 200 for permanent data errors) registered with webhook-inbound.
- Stripe SDK optional: default to raw fetch for the handful of calls used (customers, subscriptions, checkout sessions, portal), SDK pinned adapter available.
- Checkout expires_at uses a clock margin over the 30 minute floor (35 minutes).

Depends on: `integration-kit`, `webhook-inbound`, `idempotency-store`, `billing-entitlements-lifecycle`, `money-core`, `db-migrations`

External (packages and env var names): stripe@17 (optional); env STRIPE_SECRET_KEY; env STRIPE_WEBHOOK_SECRET; env STRIPE_PRICE_ID_*

Verification:
- Replay test matrix: events out of order, duplicated, concurrent; resulting state identical.
- Port-injected unit tests for precedence, CAS conflict retry, convergeQuantity incl. trialing, transition notification exactly once.
- Stripe fixtures via the Stripe CLI documented; fake-server tests for 5xx idempotency bucket and 8 s timeout.
- Smoke: Stripe test mode checkout then webhook then plan visible (manual, documented).

Lessons to encode:
- Derive plan state from the customer's current subscriptions, not from event payloads; re-read after a change because handlers overlap and arrive out of order; notify on a transition once via atomic compare-and-set; past_due stays entitled (cohost).
- Do not filter subscription quantity sync on status 'active' (trialing was invisible).
- Bucket idempotency keys per minute because Stripe caches a keyed response including 5xx for 24 h; bound calls at 8 s because the SDK timeout does not cover connect.
- Checkout expires_at needs a clock margin over the 30 minute floor; signed non-event bodies answer 400; permanent data errors (P2025, P2002, P2003) are acknowledged 200.
- Webhook robustness: fall back to checkout metadata if retrieving the subscription fails and let customer.subscription.updated reconcile (ecom).

### telegram-bot-node (P1, platform, effort M, node, messaging-notifications)

**Telegram bot for Node: long-poll with persisted offset, action tokens, one-time-code linking.** Dependency-free Telegram client and two-way bot for Node services: MarkdownV2 and HTML escaping, retry and 409 conflict handling, persisted long-poll offset, persistent action tokens in inline buttons, chat-id gatekeeper, one-time-code linking of a user to a chat, unreachable-chat diagnosis, and a generic webhook fallback.

Why this source: web-dashboard's is the more complete, tested bot (persisted offset, action tokens, diagnosis); harness adds the linking flow that avoids pasting chat ids. The Python libraries cover the same ground for Python apps.

Sources:
- primary, web-dashboard: `src/telegramBot.js`, `src/notify.js`, `src/notifyRules.js`. Long-poll bot with persistent action tokens (alert-actions.json), MarkdownV2 escape, TELEGRAM_API_BASE override, unreachable-Telegram diagnosis, generic webhook fallback.
- secondary, harness: `server/telegram.ts`. One-time-code linking flow and secret-store redaction.

Absorbs: `web-dashboard/telegram-two-way-bot`, `harness/telegram-bot-skeleton`

Interface: createTelegramClient({token, apiBase, fetch}) -> {sendMessage, answerCallbackQuery, getUpdates, setWebhook, getMe}; createBot({client, store, gatekeeper, commands}) -> {start(), stop()}; issueLinkCode(userId) / consumeLinkCode(code, chatId); actionToken.create(payload) / resolve(token); escapeMarkdownV2(s); escapeHtml(s).

Generalisation:
- Store offset and action tokens in the app database instead of JSON files; keep a file adapter for single-node tools.
- Gatekeeper uses linked chat ids from the link-code flow, not a single env chat id.
- Share the failure classification and plain fallback with telegram-notify-py semantics (port the Result type).
- 409 conflict detection with a clear operator message (another poller or a registered webhook).

Depends on: `integration-kit`, `config-env`

External (packages and env var names): env TELEGRAM_BOT_TOKEN; env TELEGRAM_CHAT_ID; env TELEGRAM_BOT_DISABLED; env TELEGRAM_API_BASE

Verification:
- Vitest with a fake Telegram HTTP server: offset persisted across restart, 409 handled, forged chat ignored, link code single use and expiring.
- Escape tests with all MarkdownV2 reserved characters.

Lessons to encode:
- Telegram-native passwordless login (single-use link valid 5 minutes, or bot-button approval) works for Telegram-first products (expenseflow).
- Restarts must not reprocess old updates: persist the offset and use drop_pending_updates on first run.

### telegram-bot-py (P1, platform, effort M, python, messaging-notifications)

**Telegram bot host for Python: webhook or polling, revision-stamped buttons, Mini App launcher.** Run a Telegram bot inside a Python service: FastAPI webhook mode with secret_token or long-polling mode (never both), a chat-id gatekeeper, approve/rewrite/reject inline buttons whose callback data carries a revision stamp so stale buttons are refused, blocking work pushed to an executor, drop_pending_updates on start, and a /start launcher for a Telegram Mini App.

Why this source: content-machine's bot is the only one with revision-stamped callbacks, mode switching and a gatekeeper; expenseflow shows the FastAPI hosting shape; assetbot shows the operational rules (single poller, executor, drop_pending_updates). legalflow accepts any POST and is inferior.

Sources:
- primary, content-machine: `tools/lib_telegram_bot.py`, `tools/api_telegram.py`, `tools/send_telegram_approval.py`, `tools/telegram_receiver.py`. Webhook-or-polling switch, revision stamp in every callback, saved-chat gatekeeper, approval flow.
- secondary, expenseflow: `bot/main.py`, `run_bot.py`, `app.py`. python-telegram-bot hosted inside FastAPI (webhook or polling), receipt flow, Mini App buttons, delete_webhook helper.
- secondary, assetbot: `assetbot.py`. Long polling with chat allowlist (negative group ids), executor for blocking clients, drop_pending_updates, 50 MB upload cap with fallback link, systemd single-poller discipline.
- reference, legalflow: `tools/bot_engine.py`, `main.py`. /start Mini App launcher with pytelegrambotapi; no secret_token check; baseline.

Absorbs: `assetbot/telegram-bot-skeleton-python`, `expenseflow/telegram-bot-host-fastapi`, `legalflow/telegram-bot-webapp-launcher`, `content-machine/telegram-approval-bot`

Interface: create_bot_app(config, handlers) -> FastAPI router + lifecycle; register_command(name, handler); approval_keyboard(item_id, revision) -> InlineKeyboard; parse_callback(data, current_revision) -> Action | Stale; is_allowed_chat(chat_id); run_polling(); set_webhook(url).

Generalisation:
- Use python-telegram-bot 21.x on top of telegram-notify-py for sending; one process polls a token; document systemd unit and Procfile.
- Mode selection by TELEGRAM_MODE with a startup check that deletes or sets the webhook accordingly.
- Mini App launcher button requires an https origin; dev bypass command documented.
- Callback payloads carry (action, item_id, revision) and are refused when the revision changed.
- Blocking calls (requests, Playwright, Drive upload) run in run_in_executor.

Depends on: `telegram-notify-py`, `config-env`

External (packages and env var names): python-telegram-bot==21.x; fastapi; env TELEGRAM_BOT_TOKEN; env TELEGRAM_WEBHOOK_SECRET; env WEBAPP_URL

Verification:
- pytest with fake_telegram: forged webhook without secret rejected; callback from non-allowed chat ignored; stale revision refused; approve updates state once.
- Smoke: run in polling mode against the fake server, send /start, receive launcher keyboard.

Lessons to encode:
- Only one process may long-poll a token; manage it exclusively with systemd and never nohup (assetbot).
- Telegram buttons need a webhook or polling loop inside the server, a revision stamp on every callback and a check that only the saved chat may press (content-machine).
- Telegram Mini Apps need an https origin and themeParams, safe-area handling and an error path for sendData (expenseflow).

### telegram-notify-py (P1, platform, effort M, python, messaging-notifications)

**Telegram notifier for Python: Result object, HTML to plain fallback, role fan-out, deduped ops alerts.** A small Telegram sending library with a Result object that classifies failures (retryable, permanent, blocked), bounded retries honouring retry_after, HTML-mode sending with automatic plain-text fallback and proper escaping, token never in logs or URLs, role- and assignment-addressed fan-out, alert fingerprints with cooldown and verified-delivery health, a fake Telegram server for tests, and webhook registration with a derived secret_token.

Why this source: content-machine's library is the only one that treats Telegram as an unreliable network (classified failures, bounded retries, plain-text fallback, token redaction, verified delivery, a fake server). expenseflow's templates and role fan-out are layered on top; legalflow and web-design send with a bare HTTP call, unescaped legacy Markdown (about 40 unescaped uses in expenseflow, where a stray underscore raises) and no secret_token check, so they are inferior.

Sources:
- primary, content-machine: `tools/lib_telegram.py`, `tools/lib_ops_alerts.py`, `tools/fake_telegram.py`, `tools/api_telegram.py`. Result dataclass, _explain codes, call() with retry pauses (1, 3 s) and 429 retry_after capped at 20 s, send_message HTML-to-plain fallback, webhook_secret derived by HMAC from the token plus compare_digest check, ensure_webhook with secret_token and allowed_updates, delivery state and health, note_chat and detect_chats, TELEGRAM_API_BASE for fakes; ops alert fingerprints and cooldown.
- secondary, expenseflow: `tools/notify.py`. Role-addressed dispatcher (boss, accounts chat) and message templates (notification, welcome, lists).
- secondary, legalflow: `tools/ecourts_sync.py`, `tools/reminder_engine.py`, `tools/sync_engine.py`. Role plus assignment fan-out pattern; plain urllib sender.
- reference, web-design: `tools/telegram_alerts.py`. Minimal alert sender; duplicate of the weaker pattern.

Absorbs: `content-machine/telegram-notifier-ops-alerts`, `expenseflow/telegram-notification-dispatcher`, `expenseflow/telegram-notification-templates`, `legalflow/telegram-notifier-fanout`, `web-design/telegram-alert-dispatcher`

Interface: send_message(chat_id, text, parse_mode='HTML', plain_fallback=True) -> TelegramResult{ok, retryable, permanent, code, explain}; escape_html(s); escape_markdown_v2(s); notify_roles(event, roles, assignment=None, template=...) -> list[TelegramResult]; alert(fingerprint, text, cooldown_s) -> bool; ensure_webhook(url) ; webhook_secret_ok(header_value) -> bool; digest chunking under 4096 chars; fake_telegram server fixture.

Generalisation:
- Read token, chat ids and API base from config; no hard-coded chat ids; TELEGRAM_API_BASE enables the fake.
- Default to HTML parse mode with an escape helper; drop legacy Markdown everywhere.
- Fold role fan-out into a pure function (event, roles, assignments) -> list of (chat_id, text) so it is testable without Telegram.
- Chunk messages at 4096 characters on line boundaries; digest builders stay idempotent.
- Blocked or deactivated chat (403) marks the chat unreachable and stops retrying; surface a diagnosis in the admin UI.
- Never redirect a browser to api.telegram.org/file/bot<TOKEN>/...; proxy bytes server side.

Depends on: `integration-kit-py`, `config-env`

External (packages and env var names): requests; env TELEGRAM_BOT_TOKEN; env TELEGRAM_CHAT_ID; env TELEGRAM_MODE (auto|webhook|polling|off); env TELEGRAM_WEBHOOK_SECRET; env TELEGRAM_API_BASE

Verification:
- pytest against fake_telegram: 200, 400 can't parse entities (falls back to plain), 429 with retry_after, 403 blocked, 5xx retry then fail; token never in captured logs.
- Webhook secret test: wrong header rejected, derived secret deterministic.
- Fan-out tests for role and assignment matrix; alert cooldown and fingerprint dedupe with injected clock.

Lessons to encode:
- Escape user text for each output context: legacy Markdown with a stray _ or * can make send_message raise (expenseflow).
- Telegram refuses long polling while a webhook is registered; provide a delete_webhook helper for local dev (expenseflow).
- Webhook endpoints need the secret_token header check; a bare /webhook accepted forged callbacks claiming the boss id (expenseflow review).
- Never leak the bot token: no browser redirects to file URLs, no token in logs (expenseflow, content-machine).
- Only the saved chat may press approval buttons (content-machine).

### usage-metering-wallet (P1, platform, effort S, ts-next, payments-billing)

**Usage metering: atomic plan quota then credit wallet.** Meter usage with single atomic statements: first consume plan quota with INSERT ... ON CONFLICT DO UPDATE ... WHERE used < quota RETURNING, then fall back to a credit wallet (UPDATE ... WHERE credits > 0 RETURNING), writing a credit-transaction row; credit packs top up the wallet idempotently; only bill for data actually received; a usage key per job prevents re-metering on retry.

Why this source: Only source; the SQL pattern is right but the code re-meters on retry and has no per-job usage key, which this candidate fixes. Port from psycopg2 to Drizzle SQL.

Sources:
- primary, ecom: `db.py`, `app.py`, `tasks.py`. db.py lines 244-438 (credits, subscriptions, quota, usage_monthly), app.py 121-137, tasks.py 33-71: atomic quota-then-wallet statements, credit transactions, scrape-only-charged-when-title-found.

Absorbs: `ecom/quota-then-wallet-metering`

Interface: consume({accountId, units, usageKey, period}) -> {source:'quota'|'wallet'|'denied', remaining}; topUp({accountId, units, reference}) idempotent on reference; usage_monthly, credit_wallet, credit_transaction tables; refund(usageKey).

Generalisation:
- Add unique(usageKey) so a retried job never double-charges.
- Heartbeat and attempt counter on jobs so a poison job cannot loop and double-charge.
- Period boundaries tie to the subscription period when present, else calendar month in UTC.
- Activity counts come from an activity table, not credit transactions (quota usage never touches the credit ledger).

Depends on: `db-migrations`, `idempotency-store`, `billing-entitlements-lifecycle`

Verification:
- Concurrency test: 50 parallel consume calls at quota-1 admit exactly one against quota and the rest fall to the wallet or are denied; wallet never negative.
- Retry test: same usageKey twice charges once.

Lessons to encode:
- Meter usage with single atomic statements so concurrent jobs cannot overdraw (ecom).
- Heartbeat is updated only after each URL, so a long step gets requeued while still running; with non-idempotent metering this double-charges and can loop on a poison job (ecom review).

### web-push (P1, platform, effort M, ts-next, messaging-notifications)

**Web Push: VAPID, RFC 8291 payload encryption, subscription store, pruning, service worker.** Browser push notifications end to end: VAPID key handling (ES256, ieee-p1363), RFC 8291 aes128gcm payload encryption in Node crypto with a 3900-byte guard, an endpoint allowlist that stops SSRF through attacker-supplied subscription endpoints, a subscription store with pruning on 404 and 410, subscribe and unsubscribe routes, a client subscribe button and service worker, per-user mute lists, and a drop-in adapter over the well-known web-push library.

Why this source: isw's dependency-free sender is the only one with an endpoint allowlist and a payload-size guard and no native dependency, so it is primary, but hand-rolled crypto must be gated by the RFC 8291 Appendix A test vector before it is trusted; tcktng's web-push library path is the proven fallback and ships as the second driver. stridez has only a seam and an unused jose dependency.

Sources:
- primary, isw: `packages/db/src/wallet/web-push.ts`, `packages/db/src/wallet/notify.ts`. Dependency-free RFC 8291/8188 and VAPID RFC 8292 implementation: MAX_PUSH_PAYLOAD 3900, isAllowedPushEndpoint, 404/410 mean gone.
- secondary, tcktng: `src/lib/push.ts`, `src/lib/push-client.ts`, `src/components/PushSubscribeButton.tsx`, `src/app/api/push/`, `prisma/schema.prisma (PushSubscription)`. web-push 3.6.7 with createCheckedHttpsAgent (SSRF-checked agent), pruning of 404, 410 and blocked endpoints, subscribe button and client.
- secondary, stridez: `src/lib/notify/transport.ts`, `src/app/api/notifications/subscribe/route.ts`, `public/sw.js`, `tests/notify/transport.test.ts`. Transport seam (in-app, logging email, web push), subscribe route, service worker; jose declared for VAPID signing but unused.

Absorbs: `tcktng/in-app-notifications-and-web-push`, `stridez/notification-transports-webpush`

Interface: interface PushSender{send(subscription, payload, {ttl, urgency, topic}) -> {ok, gone?, retryable?}}; drivers native (Node crypto) and webpush-lib; generateVapidKeys(); subscriptions.upsert/prune; sendToUser(userId, payload) -> fans out and prunes; routes POST /api/push/subscribe, DELETE; client: usePushSubscription(); sw.js template with notificationclick routing.

Generalisation:
- Generalise isw's wallet-coupled notify.ts into a user-addressed sender; keep wallet pass update pushes in wallet-passes.
- Pin VAPID subject and keys through config; refuse start in production without keys when push is enabled.
- Endpoint allowlist defaults to the known push services (fcm.googleapis.com, updates.push.services.mozilla.com, *.notify.windows.com, web.push.apple.com) with an override.
- Mute lists per notification type and quiet-hours deferral via outbound-send-policy.
- Payload minimisation: send an id and short title, fetch details on click (payload cap and privacy).

Depends on: `config-env`, `notification-dispatcher`, `db-migrations`

External (packages and env var names): env WEB_PUSH_VAPID_PUBLIC_KEY; env WEB_PUSH_VAPID_PRIVATE_KEY; env WEB_PUSH_SUBJECT; web-push (optional driver)

Verification:
- RFC 8291 Appendix A vector test for the native encrypter (ciphertext equals the RFC example for the fixed salt and keys).
- Tests: payload over 3900 bytes rejected; endpoint outside allowlist rejected; 410 deletes the subscription; VAPID JWT claims (aud, exp, sub) valid.
- Playwright smoke in Chromium with a local push service stub or documented manual test.

Lessons to encode:
- Prune subscriptions that answer 404 or 410 and block endpoints that fail the allowlist (tcktng).
- Web Push payloads are capped near 4 KB; keep the body small and fetch details on click (isw 3900 guard).

Risks:
- Hand-rolled ECDH and HKDF code; do not ship the native driver until the RFC test vector passes.

### webhook-outbound (P1, platform, effort M, ts-next, third-party-integrations)

**Outbound webhooks: signed deliveries, retry ladder, circuit breaker, replay.** Lets an app notify customer systems: endpoint registry with secrets, event envelope with stable id, signing (Standard Webhooks v1 over id.timestamp.body plus a simple timestamp.body scheme), durable delivery rows recorded at event creation (so a slow subscriber never blocks the caller and an owed delivery is never invisible), retry ladder with jitter, circuit breaker, coalescing, SSRF-checked POST, an attempt log, manual replay, and a verify helper that receivers can copy.

Why this source: isw has the most complete production shape (delivery rows, replay UI, connect-time SSRF check, bounded attempts). harness has the best signing and resilience (Standard Webhooks compatibility, jittered ladder, circuit breaker, coalescing). picasso supplies the receiver-side verify helper. mrko sends once with no retry or SSRF protection and is inferior.

Sources:
- primary, isw: `apps/web/lib/webhooks.ts`, `apps/web/lib/outbound-url.ts`, `apps/web/lib/actions/webhooks.ts`, `apps/web/lib/queries/webhooks.ts`, `apps/web/app/api/internal/retry-webhooks`. Durable delivery table, backoff 1/5/30/120 minutes with MAX_ATTEMPTS 5, admin replay, and safePost: https-only in production, private/link-local blocked, DNS checked at connect time, no redirects.
- secondary, harness: `server/control/push.ts`, `server/control/pushQueue.ts`, `server/control/callbacks.ts`. signStandard giving 'v1,<base64>' over `${id}.${ts}.${body}`, retry ladder 5s/30s/5m/30m/2h, circuit breaker 5 failures per 10 minutes, 20/min limiter, coalescing, JSON-lines disk outbox (max 500, temp+rename 0600).
- secondary, picasso: `src/lib/delivery/webhooks.ts`. Timestamp.body HMAC, verifyWebhookSignature with 300 s tolerance, stable event id, attempt log.
- reference, mrko: `agency-os/src/lib/webhook.ts`. Settings-row driven dispatcher with HMAC; no retry, no SSRF guard, shown as the baseline to beat.

Absorbs: `isw/outbound-webhooks-ssrf-guard`, `harness/signed-webhook-push-outbox`, `picasso/signed-outbound-webhooks`, `mrko/outbound-webhook-dispatcher`

Interface: defineEndpoint({url, secret, events[], enabled}); enqueueEvent({type, id, data}) records one delivery per matching endpoint in the caller's transaction; deliverDue(now) job handler; signStandardWebhook({id, timestamp, body, secret}) -> 'v1,<b64>'; verifyStandardWebhook(headers, body, secret, toleranceSec=300); replayDelivery(id); listAttempts(deliveryId); webhook_endpoint, webhook_delivery, webhook_attempt tables.

Generalisation:
- Merge the two signing schemes into one primary (Standard Webhooks headers webhook-id, webhook-timestamp, webhook-signature) with an optional legacy header for existing receivers.
- Replace X-ISW-Signature naming with a configurable header prefix.
- Delivery rows are written in the same transaction as the domain change (outbox semantics); the sender runs as a job, never inline in a request.
- Plug the SSRF check from the shared ssrf-safe-fetch module; keep WEBHOOK_ALLOW_PRIVATE_URLS as a dev-only flag refused in production.
- Add jitter to the ladder and a per-endpoint circuit breaker with auto-disable and an alert after N consecutive days of failure.
- Secrets stored encrypted (envelope-encryption) and shown once at creation, rotation supports two active secrets.

Depends on: `integration-kit`, `ssrf-safe-fetch`, `job-queue`, `db-migrations`, `envelope-encryption`, `audit-log`

External (packages and env var names): env WEBHOOK_ALLOW_PRIVATE_URLS (dev only); env HARNESS_WEBHOOK_SECRET (rename)

Verification:
- Unit tests: signature vectors from the Standard Webhooks spec; tolerance window; two-secret rotation verifies both.
- Delivery tests with a fake receiver: 200 marks delivered; 500 schedules next rung; MAX_ATTEMPTS marks dead; 410 disables; 5 failures in 10 minutes opens the breaker.
- SSRF tests: private IPs, link-local, DNS rebinding (resolve to private at connect), redirect to private are all refused.
- Smoke: create an endpoint pointing at a local echo server, trigger an event, see the signed request and the delivery row.

Lessons to encode:
- Inline sends let one slow subscriber hold up every badge; record the obligation at creation time and let a retry job find it (isw).
- A badge owed but never attempted was invisible: show pending and dead deliveries in the admin UI.
- Check the destination at connect time, not only at registration (DNS rebinding).

### whatsapp-cloud (P1, platform, effort L, ts-next, messaging-notifications)

**WhatsApp Cloud API: template pipeline, webhooks, 24h window, BSP-compatible.** Send and receive WhatsApp through the Meta Cloud API (or a compatible BSP): approved template messages with positional body parameters and header, button and document components, session replies inside the 24 hour window, delivery and read status webhooks, inbound message parsing, opt-out detection, a template approval gate with variable and copy rules, and honest dev, live and not_configured modes. Adapter for AiSensy-style BSP campaign APIs.

Why this source: isw has the only complete production pipeline (parameter hygiene, window logic, queue, webhook, provider modes); evntx has the best provider object (BSP base URL, full component builder, webhook parsing, opt-out regex); getfit adds the approval gate. mrko's AiSensy route is a thin proxy with no queue or consent and is the adapter reference only. No repo has been exercised against a live WhatsApp account.

Sources:
- primary, isw: `packages/db/src/whatsapp-send.ts`, `apps/web/lib/comms/whatsapp.ts`, `apps/web/lib/comms/audience.ts`, `apps/web/lib/comms/roles.ts`, `apps/web/app/api/webhooks/whatsapp`, `apps/web/app/api/internal/flush-queued-whatsapp`. SendWhatsAppInput pipeline, whatsappBodyParameters (positional params, newlines and runs of 4+ spaces stripped), provider mode live|dev|not_configured, queue and flush route, webhook handler, 24 h window decision record.
- secondary, evntx: `packages/integrations/src/messaging/whatsapp-cloud.ts`, `packages/integrations/src/messaging/types.ts`. WhatsAppCloudProvider with configurable baseUrl and auth header for BSPs, buildTemplatePayload (header document, body, url and quick_reply and auth buttons), parseCloudWebhookPayload, isOptOutMessage regex including 'band karo' and 'ruko'.
- secondary, getfit: `src/modules/retention/templates.ts`, `src/modules/broadcasts/templates.ts`, `src/modules/broadcasts/variables.ts`, `src/modules/broadcasts/values.ts`. Template variables, copy rules and one-time approval gate before a template can be used.
- secondary, mrko: `agency-os/src/app/api/outbound/whatsapp/route.ts`. AiSensy campaign sender; BSP adapter reference.
- reference, tcktng: `src/lib/whatsapp.ts`, `src/lib/booking-whatsapp.ts`, `scripts/test-whatsapp.ts`. Direct Cloud API sender with named templates for badge and booking.

Absorbs: `isw/whatsapp-cloud-api-pipeline-inbox`, `mrko/whatsapp-aisensy-sender`, `getfit/message-template-approval-gate`

Interface: interface WhatsAppProvider{name, isConfigured(), sendTemplate({to, template, language, params, header?, buttons?}), sendText({to, body}), markRead(id)}; sendWhatsApp({recipient, template|text, purpose, idempotencyKey}) -> {status:'sent'|'queued'|'denied'|'deferred', reason?}; parseCloudWebhook(payload) -> events[]; verify with webhook-inbound 'meta' verifier; template registry with status draft|approved|rejected and variable schema; flushQueued(now).

Generalisation:
- Route every send through outbound-send-policy and consent-ledger; drop isw's embedded person tables.
- Provider modes from integration-kit; BSP support via baseUrl and authHeader config.
- Template registry stores Meta template name, language, approved status and a zod schema for positional params; an unapproved template cannot be sent.
- Inbox UI is out of scope here (UI cluster); keep message and status tables.
- Media upload and receipt handling kept minimal (image, document).
- Webhook verify token handshake (GET hub.challenge) included.

Depends on: `integration-kit`, `webhook-inbound`, `consent-ledger`, `outbound-send-policy`, `job-queue`, `db-migrations`

External (packages and env var names): env WHATSAPP_PROVIDER; env WHATSAPP_ACCESS_TOKEN; env WHATSAPP_PHONE_NUMBER_ID; env WHATSAPP_APP_SECRET; env WHATSAPP_WEBHOOK_VERIFY_TOKEN; env WHATSAPP_BASE_URL (BSP); env AISENSY_API_KEY

Verification:
- Unit tests: parameter hygiene (newlines, 4+ spaces), positional order, window open vs closed decision, opt-out phrases (STOP, unsubscribe, band karo, ruko).
- Fake Cloud API server tests: template send, error 131047 (outside window) classified, rate limit retry, status webhook updates delivery.
- Webhook tests for hub.challenge, X-Hub-Signature-256 and statuses payload fixtures.
- Smoke in dev mode: send writes to the message spine and prints the would-be payload; live smoke requires WHATSAPP_ACCESS_TOKEN (manual, documented).

Lessons to encode:
- Template body parameters are positional; strip newlines and runs of 4+ spaces or Meta rejects the send (isw).
- Held quiet-hours messages need a flush job and expire after 24 h (isw).
- STOP must be honoured immediately and win over any later website tick (isw consent lesson).
- Make unknown-number responses indistinguishable and do not await the send (edubuddy anti-enumeration note).

Risks:
- Never validated against a live number by any source repo; budget for a live acceptance run and Meta template approval lead time.

### csv-import-wizard-ui (P1, ui, effort M, ts-next, scraping-ingestion)

**CSV import wizard UI: upload, column mapping, conflict review, report.** The user-facing import flow: upload with file rules, automatic column mapping suggestions with manual override and preview, conflict field resolution, progress, and the final report with downloadable error rows.

Why this source: Single source; pairs with csv-import-engine.

Sources:
- primary, nitksaa: `src/components/imports/mapping-screen.tsx`, `src/components/imports/upload-form.tsx`, `src/components/imports/conflict-fields.tsx`, `src/components/imports/report.tsx`. Mapping screen, upload form, conflict fields and report components.

Absorbs: `nitksaa/csv-import-mapping-wizard-ui`

Interface: <ImportWizard entity importerId onComplete/> with steps Upload, Map, Review conflicts, Run, Report; hooks useImportJob(jobId).

Generalisation:
- Design-system primitives and tokens; accessible stepper; error rows downloadable through csv-safe.
- Mapping suggestions from header similarity.

Depends on: `csv-import-engine`, `ui-primitives`, `design-tokens`

Verification:
- Component tests per step; Playwright flow with a fixture CSV.

### email-templates (P1, ui, effort M, ts-next, messaging-notifications)

**Email templates: block DSL with text twin, typed template registry, brand-token shell.** Render responsive HTML email and a plain-text twin from a small block DSL (heading, paragraph, button, list, divider, footer), with a typed template registry (id, zod variables, subject, blocks) shared by email and WhatsApp, a contrast-safe button, preheader, legal footer and unsubscribe slot, and brand colours derived from design tokens so mail never drifts from the web UI.

Why this source: nitksaa's block DSL with a tested text twin is the cleanest renderer; evntx adds the typed registry that unifies email and WhatsApp bodies and the contrast-safe button; isw adds preheader and legal footer. Print, email and PDF drifted into a different visual language in evntx, so brand colours must come from tokens.

Sources:
- primary, nitksaa: `src/lib/email/templates/layout.ts`, `tests/unit/adapters/email-templates.test.ts`, `src/lib/notifications/render.ts`. Block DSL renderer producing HTML and text, with tests.
- secondary, evntx: `packages/integrations/src/messaging/templates/layout.ts`, `packages/integrations/src/messaging/templates/registry.ts`, `packages/integrations/src/messaging/templates/format.ts`, `packages/integrations/src/messaging/types.ts`. Typed template registry for email and WhatsApp, contrast-safe button, formatting helpers.
- secondary, isw: `apps/web/lib/comms/email-template.ts`, `apps/web/lib/comms/email-template-legal.ts`, `apps/club/src/lib/comms/email-footer.ts`. Preheader, legal footer, plain-text fallback, link redaction for stored bodies.
- secondary, cohost: `lib/resend/emails.ts`. Inline-styled shell and wrap().
- secondary, planet-group: `tools/newsletter.mjs`. Weekly dispatch HTML plus text with sponsor slot; reference for newsletter blocks.
- reference, mrko: `agency-os/src/lib/emailTemplates.ts`. Table-based 600 px templates (proposal, outreach, invoice) with gradient header and CTA; raw interpolation of user text and a hard-coded indigo to violet palette, so a baseline to avoid.

Absorbs: `nitksaa/email-layout-block-dsl`, `evntx/email-template-layout`, `evntx/email-whatsapp-template-system`, `isw/branded-email-shell`, `cohost/transactional-email-shell`, `planet-group/newsletter-html-email-template`, `mrko/html-email-templates`

Interface: renderEmail({blocks, brand, preheader, footer}) -> {html, text}; defineTemplate({id, variables: ZodType, subject(vars), blocks(vars), whatsapp?(vars)}); registry.render(id, vars, {brand}) -> {subject, html, text, whatsapp?}; brandFromTokens(tokens) -> {bg, fg, accent, onAccent, muted}; escapeHtml; previewRoute for a dev gallery.

Generalisation:
- Replace hard-coded colours and fonts with brandFromTokens(design tokens); contrast check on button and link colours at build time.
- Escape every variable; a lint test fails when a template interpolates a raw string.
- Ship ten starter templates (verify email, magic link, receipt, invite, password reset, reminder, digest, welcome, invoice ready, alert).
- Dark-mode safe (color-scheme meta, no pure white backgrounds); max width 600; inline CSS only.
- Dev gallery route renders every template with fixture variables for visual review.

Depends on: `design-tokens`, `email-sender`

Verification:
- Snapshot tests of html and text for each template; text twin has no markup and keeps links.
- Escaping test with hostile variables (script tags, quotes, line breaks).
- Contrast test: button text over accent meets WCAG AA for every brand preset.

Lessons to encode:
- Print, email and PDF layers drifted into a different visual language; a brand-token helper shared by web, email and PDF would have prevented it (evntx).
- Store redacted bodies: one-time sign-in links must not persist in message logs (isw).

### in-app-notifications (P1, ui, effort M, ts-next, messaging-notifications)

**In-app notifications: store, bell, feed and mute preferences.** The user-facing notification inbox: a notification table with read state, list and mark-all-read API, a bell dropdown with unread count, a feed page with item component, per-type preference flags and mute lists. Complements notification-dispatcher, which writes to it.

Why this source: tcktng and cohost have working, data-backed implementations; tcktng's mute lists and cohost's per-type preferences are merged. cc and rolo are UI mocks without data.

Sources:
- primary, tcktng: `src/lib/notify.ts`, `src/components/NotificationBell.tsx`, `src/app/api/notifications/`, `prisma/schema.prisma (Notification)`. notify, notifyMany, createNotifications, mute lists, bell component and API.
- secondary, cohost: `app/api/notifications`, `lib/host-input/notification-filters.ts`, `components/notifications`, `app/(dashboard)/notifications`. Per-type preference flags, filters, feed item and mark-all-read button.
- secondary, stridez: `src/lib/notify/inbox.ts`, `src/app/api/notifications/route.ts`, `src/app/api/notifications/read/route.ts`. Inbox query and read endpoints with tests.
- reference, cc: `agencyos/src/components/layout/header.tsx`. Static mock bell; shows what not to ship (no data).
- reference, mrko: `agency-os/src/components/layout/Header.tsx`. Bell dropdown with alerts derived on the fly (overdue deliverables and invoices, viewed proposals, follow-ups within 7 days) and an 'All caught up' empty state; useful as the derived-alerts option when no notification table exists.
- reference, rolo: `lib/features/dashboard/presentation/dashboard_screen.dart`. Flutter notification sheet; visual reference for a mobile track.

Absorbs: `cohost/in-app-notifications`, `cohost/notification-feed-item`, `cc/notification-bell-dropdown`, `rolo/notification-center-sheet`, `mrko/notification-dropdown`

Interface: <NotificationBell/> and <NotificationFeed/> components using design-system primitives; GET /api/notifications?cursor; POST /api/notifications/read; preferences UI <NotificationPreferences/>; server helpers listForUser, markRead, unreadCount.

Generalisation:
- Use design-system tokens and primitives (no raw palette classes).
- Poll with back-off and visibility pause, upgrade to SSE later; reserved-height skeleton to avoid layout jump.
- Preferences stored per user per event type per channel, shared with notification-dispatcher.
- Accessible: live region for new items, keyboard navigation in the dropdown.

Depends on: `notification-dispatcher`, `design-tokens`, `ui-primitives`

Verification:
- Component tests (Testing Library): unread badge, mark all read, empty state, error state.
- API tests for cursor pagination and tenant isolation.
- Accessibility check with axe on bell and feed.

### print-css-pagination-kit (P1, ui, effort M, ts-next, documents-pdf-export)

**Print CSS kit: A4 and 80mm thermal, mm-measured pagination, print button, viewer frame.** Browser-print styling and layout helpers: @page sizes for A4 and 80 mm thermal receipts, print-only letterhead and footers, page-break rules, a mm-token typesetter that measures content and packs it into pages (proposal and deck style), a PrintButton and print hook, and a sandboxed document frame that allows frame-ancestors self.

Why this source: clinicos has the only thermal and A4 dual layout with a print hook; web-dashboard has the only measured pagination; getfit has the cleanest component API. mrko's client-side raster PDF is blurry and large and is inferior.

Sources:
- primary, clinicos: `frontend/src/index.css`, `frontend/src/pages/InvoiceDetail.jsx`, `frontend/src/pages/Encounter.jsx`, `frontend/src/pages/Labs.jsx`. Print stylesheet for A4 and 80 mm thermal with letterhead.
- secondary, web-dashboard: `src/proposalHtml.js`, `scripts/proposal-fixtures.js`. mm-measured pagination, packer and typesetter for multi-page proposals.
- secondary, getfit: `src/components/finance/InvoiceSheet.tsx`, `src/components/portal/PrintButton.tsx`. Print-first invoice sheet and button.
- reference, mrko: `agency-os/src/app/(dashboard)/dashboard/proposals/[id]/preview/page.tsx`, `agency-os/src/styles/globals.css`. html2canvas plus jsPDF printable previews (raster output); anti-pattern.

Absorbs: `clinicos/print-stylesheet-a4-thermal`, `clinicos/print-templates-thermal-a4`, `getfit/invoice-sheet-print`, `web-dashboard/a4-proposal-deck-packer-and-typesetter`, `mrko/print-and-pdf-documents`, `mrko/printable-a4-documents`, `mrko/pdf-export-html2canvas`

Interface: print.css with tokens (--page-w, --page-h, --margin-mm); <PrintSheet size='a4'|'thermal80'>; <PrintButton/>; usePrint(); typeset({blocks, pageHeightMm, marginMm}) -> pages[]; <DocumentFrame src/> with CSP frame-ancestors self.

Generalisation:
- Tokenise sizes, margins and fonts; one print stylesheet shared by invoice, receipt, report and proposal.
- Draw table outlines on cells, not on an overflow:hidden box.
- Letterhead slots from tenant config; no clinic-specific classes.
- Chromium footer and header templates (page numbers) documented for pdf-render-chromium.

Depends on: `design-tokens`, `ui-primitives`

Verification:
- Playwright print-to-PDF tests: A4 invoice fits one page; 80 mm receipt width correct; long table breaks with repeated header.
- Typesetter unit tests: packs blocks without orphan headings.

Lessons to encode:
- PDF table breaking left an empty bordered strip when the outline was on an overflow:hidden box (isw).
- Embedded viewers need frame-ancestors 'self' on the file route while the rest of the app keeps X-Frame-Options SAMEORIGIN (evntx).

### source-rights-register (P1, process, effort S, cross, scraping-ingestion)

**Source-rights register and refuse-without-authorisation gate.** A lightweight governance pattern for any scraped or imported data source: a register (source, terms summary, permission status, evidence of permission, owner), a request template, a runbook, and a code gate that refuses to run a fetch or import without an --authorisation flag or recorded permission, plus ignore files that keep operator data out of images and repos.

Why this source: Single source and the only repo that treated terms-of-use as a first-class gate; lessons say terms forbade copying, so the adapter refuses without the flag.

Sources:
- primary, gmblr: `docs/product/source-register.md`, `docs/product/source-permission-request.md`, `docs/runbooks/mysore-race-club.md`, `scripts/fetch_mysore.py`. Source register, permission request template, runbook, and the refuse-without-authorisation flag.

Absorbs: `gmblr/source-rights-register-authorisation-gate`

Interface: docs templates (source-register.md, permission-request.md, runbook.md); require_authorisation(source_id, flag) raising before any fetch; CI check that every adapter id exists in the register; .gitignore/.dockerignore snippets for operator data.

Generalisation:
- Language-neutral docs plus a tiny helper in TypeScript and Python.
- Register is a machine-readable file (YAML) validated by schema; unverified attestations are labelled.

Depends on: none

Verification:
- CI check fails when an adapter has no register entry or permission is 'unknown' in production mode.

Lessons to encode:
- Source terms matter: the club's terms forbid copying so the adapter refuses without --authorisation; only an unverified operator attestation is on file (gmblr).

### gst-tax-engine (P1, vertical, effort M, ts-next, payments-billing)

**India GST engine: place of supply, CGST/SGST vs IGST, GSTIN validation, amount in words.** GST computation and presentation for Indian invoices: place-of-supply rules (CGST plus SGST vs IGST), state code table, GSTIN structure and checksum validation, HSN or SAC handling, tax-inclusive and exclusive line math with rounding per line and per invoice, amount in words in the Indian numbering system, and date-aware slabs.

Why this source: getfit's modules are the most complete (place of supply, states, words, notes) and are tested; stridez is a smaller tested alternative whose rounding rules are cross-checked in the merged suite; web-dashboard contributes GSTIN checksum validation. mrko's helper uses floats.

Sources:
- primary, getfit: `src/modules/billing/pricing.ts`, `src/modules/billing/place-of-supply.ts`, `src/modules/billing/gst-states.ts`, `src/modules/billing/amount-words.ts`, `src/modules/billing/invoice-notes.ts`, `src/modules/billing/invoice.ts`. Place of supply, state table, amount in words, pricing and note rules, all with tests.
- secondary, stridez: `src/lib/billing/gst.ts`, `tests/billing/gst.test.ts`. GST maths with CGST/SGST vs IGST and tests (303 lines).
- secondary, web-dashboard: `src/billing.js`. GSTIN validation and the invoice line matrix.
- secondary, isw: `apps/web/lib/gst.ts`. GST helper and currency integration.
- reference, mrko: `agency-os/src/lib/utils.ts`. Invoice numbering, INR formatting and GST line matrix as a client-side utility; weaker and not integer-safe.

Absorbs: `getfit/gst-invoicing-core`, `mrko/invoice-numbering-and-gst-billing`

Interface: gstSplit({amountMinor, rateBps, inclusive, supplierState, placeOfSupply}) -> {taxable, cgst, sgst, igst, total}; placeOfSupply({supplier, customer, kind}); validateGstin(str) -> {ok, state, pan?}; amountInWords(minor, 'INR'); gstStates table; taxableLines(lines) with per-line rounding policy.

Generalisation:
- Put tax rules behind a TaxRegime interface (India GST first; VAT or sales tax later) so the invoice engine is not India-only.
- Supplier details from config (GST_SUPPLIER_STATE, GSTIN, name, address), never constants.
- Rounding policy configurable (per line vs per invoice) and recorded on the invoice.
- GSTIN checksum validated; state code cross-checked with the state table.
- Slab tables dated; effective-date lookup.

Depends on: `money-core`

External (packages and env var names): env GST_SUPPLIER_STATE; env GST_SUPPLIER_GSTIN; env GST_SUPPLIER_NAME; env GST_SUPPLIER_ADDRESS

Verification:
- Merge getfit and stridez suites; golden invoices for intra-state, inter-state, SEZ export, reverse charge, discounts.
- GSTIN checksum vectors; amount in words vectors up to crore.

Lessons to encode:
- GST slabs depend on the date; use date-only UTC-midnight values and IST helpers, never new Date('YYYY-MM-DD') (cohost dates lesson).

### zip-writer (P2, foundation, effort S, ts-next, documents-pdf-export)

**Dependency-free ZIP writer (stored and deflated) for exports, wallet passes and data portability.** A minimal ZIP builder in Node with CRC-32, stored and deflate entries, deterministic timestamps, and size and path guards (no path traversal), used for data exports, .pkpass bundles and multi-file downloads.

Why this source: evntx's writer supports deflate and is used for privacy exports; isw's stored-only variant is the pkpass requirement. One writer with a mode flag covers both.

Sources:
- primary, evntx: `packages/core/src/privacy/zip.ts`. Dependency-free ZIP writer on node:zlib.
- secondary, isw: `packages/db/src/wallet/zip.ts`. Stored-only variant for .pkpass (requires method 0 entries and fixed ordering).

Absorbs: `evntx/zip-writer-dependency-free`

Interface: createZip(entries:[{name, data, mode?:'stored'|'deflate', mtime?}]) -> Buffer; createZipStream(entries) -> Readable.

Generalisation:
- Reject absolute paths and '..' in names; cap entry count and total size.
- Fixed mtime option for reproducible output.
- Add zip64 refusal with a clear error (out of scope).

Depends on: `errors-core`

External (packages and env var names): node:zlib

Verification:
- Round trip with unzip -t and Node reader; pkpass test with stored entries opens in a checker; traversal names rejected.

### apify-client (P2, platform, effort S, cross, scraping-ingestion)

**Apify actor client: start, poll, fetch dataset (plus RSS and Reddit trend ingestion helpers).** Run an Apify actor, poll to completion with a deadline, fetch dataset items, map into the app's record shape, and charge the budget; helpers for RSS curation and Reddit trend radar built on the same pattern.

Why this source: content-machine is richer (budgets, RSS, trends); mrko is the TypeScript start-and-poll. One thin client in each language over the same REST contract.

Sources:
- primary, content-machine: `tools/lib_apify_scrapers.py`, `tools/lib_trend_radar.py`, `tools/lib_rss_curation.py`, `tools/lib_competitors.py`, `tools/lib_mentions.py`, `tools/api_rss.py`. Apify scrapers, trend radar and RSS curation in Python.
- secondary, mrko: `agency-os/src/app/api/outbound/scrape/route.ts`. TypeScript start-and-poll Apify REST for business scraping.

Absorbs: `mrko/apify-run-poll-scraper`, `content-machine/scraping-trend-ingestion`

Interface: runActor({actorId, input, timeoutSec}) -> {runId, items}; pollRun(runId); fetchDataset(datasetId, {limit}); budget guard maxUsd per run.

Generalisation:
- Ship TypeScript (primary) and Python twins sharing one fixture set.
- Token via credential vault; cost cap per call; poll with backoff and a hard deadline.
- RSS and Reddit helpers live in sub-modules, optional.

Depends on: `integration-kit`, `integration-kit-py`

External (packages and env var names): env APIFY_API_TOKEN; feedparser (python optional)

Verification:
- Fake Apify server tests: run succeeds, fails, times out; dataset pagination; budget guard aborts.

### broadcast-sequence-engine (P2, platform, effort L, ts-next, messaging-notifications)

**Broadcast and drip engine: audiences, date-offset automations, sequences, send gate, outbox.** Scheduled and triggered bulk messaging: audience definitions, broadcasts with approval, date-offset automations (for example 3 days before check-in), multi-step sequences with enrolment and exit rules, per-run outcome tracking, duplicate suppression, a toggleable scheduler and an outbox, and a cadence-aware outreach send gate with opt-out handling.

Why this source: getfit's engine is the most general (audiences, offsets, outcomes) and tested; cohost contributes duplicate suppression and the outbox; isw contributes sequences; web-dashboard contributes the gate. All four overlap and need merging around a single scheduler and the notification outbox.

Sources:
- primary, getfit: `src/modules/broadcasts/audience.ts`, `src/modules/broadcasts/automations.ts`, `src/modules/broadcasts/scheduler.ts`, `src/modules/broadcasts/run.ts`, `src/modules/broadcasts/outcome.ts`, `src/modules/broadcasts/scope.ts`, `src/modules/broadcasts/days.ts`. Audience resolution, date-offset automations, scheduler, run outcome tracking.
- secondary, cohost: `lib/automations/scheduler.ts`, `lib/automations/sender.ts`, `lib/automations/templates.ts`, `lib/automations/timing.ts`, `lib/automations/status.ts`, `lib/automations/duplicates.ts`, `lib/automations/outbox.ts`, `lib/automations/toggle.ts`. Per-reservation message scheduling, duplicates guard, outbox and toggles.
- secondary, isw: `apps/web/lib/services/sequence-runner.ts`, `apps/web/lib/actions/sequences.ts`, `packages/db/prisma/schema.prisma (Sequence, SequenceEnrolment)`. Sequence enrolment and runner.
- secondary, web-dashboard: `src/outreach.js`, `src/cadence.js`, `src/inbound.js`. Outreach send gate, cadence, opt-out handling and inbound replies.

Absorbs: `getfit/broadcast-automation-engine`, `cohost/automation-message-scheduler-and-outbox`, `isw/sequences-drip-runner`, `web-dashboard/outreach-send-gate-and-cadence`

Interface: defineAudience({id, query}); defineAutomation({id, trigger:{event|dateOffset}, audience, template, channels}); startBroadcast({audience, template, scheduleAt}) with approval; defineSequence({steps[], exitOn[]}); enrol(subjectId, sequenceId); tick(now) job; outcomes(runId).

Generalisation:
- Replace domain tables (members, reservations) with a subject and event abstraction fed by adapters.
- All sends go through notification-dispatcher so consent, caps and quiet hours apply once.
- Scheduler is one job on job-queue with a per-run idempotency key; automations toggleable with an audit row.
- Date arithmetic in the business timezone with date-only values; never new Date('YYYY-MM-DD').

Depends on: `notification-dispatcher`, `job-queue`, `outbound-send-policy`, `consent-ledger`

External (packages and env var names): env AUTOMATIONS_DAILY_AT; env INTERNAL_JOBS_SECRET

Verification:
- Tests: date-offset firing exactly once across a restart; duplicates guard; sequence exit on reply or opt-out; broadcast requires approval.
- Dry-run mode prints audience size and first ten rendered messages.

Lessons to encode:
- Sending one invoice 8 times tripped a 10 minute repeat guard in e2e; make tests own their data and idempotency keys (getfit).

### connector-runtime (P2, platform, effort M, node, third-party-integrations)

**API connector runtime with consent policy and templates.** Runtime that lets an agent or user call third-party REST APIs (WordPress, Shopify, Google, Meta, YouTube) through declarative connector templates, with a consent policy (which operations may run unattended, which need a human click), request building, SSRF-safe network gate and secret redaction.

Why this source: Single source; strongest asset is the consent-policy split (read vs write vs destructive) which no other repo has.

Sources:
- primary, harness: `server/integrations/connectors/runtime.ts`, `server/integrations/connectors/engine.ts`, `server/brain/connectorPolicy.ts`, `server/brain/connectorRequest.ts`, `server/brain/connectorTemplates.ts`, `server/seed/connectorTemplates.ts`. Connector engine, policy, request builder and seed templates.

Absorbs: `harness/api-connector-runtime`

Interface: defineConnector({id, baseUrl, auth, operations[{id, method, path, risk:'read'|'write'|'destructive'}]}); runConnector({connectorId, operationId, params, principal, approve}) -> Result; policy.evaluate(op, principal) -> allow|ask|deny.

Generalisation:
- Replace the harness secret-store with credential-vault-byok and the net gate with ssrf-safe-fetch.
- Ship three templates only (generic REST, Google API with service account, Webhook) and keep vendor templates as data files.
- Strip agent-brain coupling so the runtime is usable from plain server code.

Depends on: `integration-kit`, `credential-vault-byok`, `ssrf-safe-fetch`, `audit-log`

Verification:
- Policy tests: destructive operation never auto-approved; unknown operation denied.
- Fake-server test for a template using the sandbox HTTP client; secrets redacted from logged requests.

Risks:
- Agent-coupled; keep behind the AI cluster's tool-host interface.

### contact-enrichment-waterfall (P2, platform, effort M, ts-next, third-party-integrations)

**Contact verification and paid enrichment waterfall with cost ledger.** Verify an email (NeverBounce, ZeroBounce) or phone (Twilio lookup) behind one contract with provider-chain fallbacks, and enrich a contact through ordered paid providers (Apollo, PDL, Lusha) stopping at the first hit, with a per-call cost ledger, monthly cap and an enabled switch.

Why this source: Single source, tidy contract; spend cap and cost ledger are the valuable parts.

Sources:
- primary, nitksaa: `src/lib/verification/types.ts`, `src/lib/verification/email.ts`, `src/lib/verification/phone.ts`, `src/lib/verification/index.ts`, `src/lib/enrichment/providers/types.ts`, `src/lib/enrichment/waterfall.ts`, `src/lib/enrichment/ledger.ts`, `src/lib/enrichment/spend.ts`. Verification contract, waterfall, cost ledger and monthly cap.

Absorbs: `nitksaa/contact-verification-contract`, `nitksaa/enrichment-waterfall-ledger`

Interface: verifyEmail(address) -> {status:'valid'|'invalid'|'risky'|'unknown', provider}; verifyPhone(e164) -> {...}; enrich({email?, domain?, linkedin?}) -> {fields, provider, costMicros}; ledger.record(); spend.remaining(month).

Generalisation:
- Provider adapters register through integration-kit with sandbox fixtures.
- Replace the roster-specific field map with a configurable field schema.
- Make the monthly cap a hard stop with an alert at 80 percent.

Depends on: `integration-kit`, `credential-vault-byok`

External (packages and env var names): env NEVERBOUNCE_API_KEY; env ZEROBOUNCE_API_KEY; env TWILIO_ACCOUNT_SID; env TWILIO_AUTH_TOKEN; env APOLLO_API_KEY; env PDL_API_KEY; env LUSHA_API_KEY

Verification:
- Waterfall tests: stops at first hit, skips disabled providers, refuses when the monthly cap is reached.
- Sandbox smoke without keys returns deterministic fixtures.

### digest-builder (P2, platform, effort S, ts-next, messaging-notifications)

**Idempotent digest builder (weekly, morning summary) within channel size limits.** Build a periodic digest from registered sections (query plus renderer), idempotent per period key so reruns never double-send, trimmed to the channel limit (Telegram 4096, email unlimited, WhatsApp short), timezone-correct period boundaries and a manual preview.

Why this source: web-dashboard has the idempotency and size handling; getfit has typed settings and tests. The 838-line web-dashboard file is mostly agency-specific data collation and is cut down to the builder core.

Sources:
- primary, web-dashboard: `src/digest.js`. Weekly digest builder that is idempotent per period and fits Telegram limits.
- secondary, getfit: `src/modules/summary/owner-summary.ts`, `src/modules/summary/settings.ts`, `src/server/owner-summary.ts`, `src/server/owner-summary.test.ts`. Owner morning summary message with settings and tests.

Absorbs: `web-dashboard/weekly-digest-builder`, `getfit/owner-morning-summary`

Interface: defineDigest({id, schedule, sections:[{id, load(ctx), render(data, channel)}]}); runDigest({digestId, periodKey, now}) -> {sent, skipped}; previewDigest(digestId, channel); period helpers weekOf(date, tz).

Generalisation:
- Sections are plug-ins; remove agency-specific collation.
- Period key stored in a digest_run table with unique(digestId, periodKey).
- Send through notification-dispatcher; chunk on section boundaries.

Depends on: `notification-dispatcher`, `job-queue`

External (packages and env var names): env AUTOMATIONS_DAILY_AT

Verification:
- Tests: second run for the same period key is a no-op; over-limit digest chunks on section boundaries; timezone boundaries at IST midnight.

### domain-registrar-clients (P2, platform, effort M, ts-next, third-party-integrations)

**Domain expiry (RDAP) and registrar API clients, DNS TXT-only writer.** Track domain expiry via RDAP with registrar API fallbacks (GoDaddy, Namecheap), and a TXT-only DNS writer for verification records that refuses to touch other record types; polling interval and alerting hooks.

Why this source: web-dashboard's is tested and safer (TXT-only writes); web-design is the Python twin with fewer guards.

Sources:
- primary, web-dashboard: `src/collectors/domains.js`, `src/dnsWrite.js`, `src/collectors/whmDns.js`. RDAP-first expiry with registrar APIs; DNS TXT-only writer (GoDaddy, Hostinger).
- secondary, web-design: `tools/check_domains.py`, `architecture/schema/inventory_schema.json`. Python variant of expiry sync with inventory schema.

Absorbs: `web-dashboard/domain-expiry-rdap-registrars`, `web-dashboard/dns-txt-only-writer`, `web-design/domain-expiry-registrar-sync`

Interface: domainExpiry(domain) -> {expiresAt, registrar, source}; upsertTxtRecord({domain, name, value}) allowed only for TXT; registrar adapters via integration-kit; scheduler hook.

Generalisation:
- Registrar adapters registered with sandbox fixtures; credentials from vault.
- TXT-only guard enforced in code and tested; no delete beyond own-created records.

Depends on: `integration-kit`, `credential-vault-byok`, `alert-gating`

External (packages and env var names): env GODADDY_KEY; env GODADDY_SECRET; env NAMECHEAP_USER; env NAMECHEAP_KEY; env HOSTINGER_TOKEN; rdap.org

Verification:
- RDAP fixture tests; TXT-only guard rejects A, MX and NS writes; alert fires at 30, 14, 7 days.

### esign-providers (P2, platform, effort M, ts-next, third-party-integrations)

**E-signature providers (Zoho Sign, DocuSign) with signed webhooks and portal flow.** Send a document for e-signature and track completion through a provider contract with Zoho Sign (OAuth refresh) and DocuSign, signed webhook handling with multi-key support, a sandbox that completes deterministically, and a portal job that downloads the signed PDF.

Why this source: Single source with real signature verification and sandbox.

Sources:
- primary, evntx: `packages/integrations/src/esign`, `packages/core/src/portal/esign.ts`, `apps/worker/src/portal-jobs.ts`, `packages/integrations/src/shared/zoho-oauth.ts`. Two providers, Zoho OAuth refresh, portal job.

Absorbs: `evntx/esign-providers`

Interface: esign.send({documentPdf, signers[], title}) -> {requestId}; esign.status(requestId); esign.download(requestId); webhook verifiers 'zoho-sign', 'docusign' for webhook-inbound.

Generalisation:
- Use webhook-inbound for callbacks; tokens via credential-vault-byok.
- Store signed PDF in object storage with a content hash.

Depends on: `integration-kit`, `webhook-inbound`, `credential-vault-byok`

External (packages and env var names): env ZOHO_SIGN_CLIENT_ID; env ZOHO_SIGN_CLIENT_SECRET; env ZOHO_SIGN_REFRESH_TOKEN; env ZOHO_SIGN_WEBHOOK_SECRET

Verification:
- Sandbox flow completes and attaches signed PDF; webhook signature vectors for both providers.

### evidence-fetch-cache (P2, platform, effort M, python, scraping-ingestion)

**Paced fetcher with content-hashed evidence cache and offline mode (Python).** A serial, polite fetcher for sources you are allowed to read: pacing between requests, identified user agent, every response stored content-hashed on disk as evidence (url, status, headers, sha256, fetched_at), an --offline mode that re-parses from cache for reproducible runs, resumability, and exit codes 0/1/2.

Why this source: Single source, unusually careful about reproducibility and evidence; reduce to the generic fetcher and cache and leave race-club parsing behind.

Sources:
- primary, gmblr: `scripts/fetch_mysore.py`, `api/tests/test_fetch_mysore.py`. 1503-line fetcher: pacing, content-hashed evidence cache, --offline, tests.

Absorbs: `gmblr/paced-fetcher-evidence-cache`

Interface: Fetcher(cache_dir, user_agent, min_interval) .get(url) -> Evidence; Evidence{url, status, sha256, path, fetched_at}; run(parse_fn, offline=False) -> exit code; cache index and verify command.

Generalisation:
- Split the 1503-line script into fetcher, cache, and a sample parser plugin.
- Gate fetching behind source-rights-register authorisation.
- Cache directory excluded from git, Docker and deploy uploads by default.

Depends on: `source-rights-register`, `integration-kit-py`

Verification:
- pytest: cache hit avoids network; offline run uses only cache and fails clearly on a miss; pacing with injected clock; corrupted cache entry detected via sha256.

Lessons to encode:
- Operator data (cache, history, results) is excluded from git, Docker and Railway uploads (gmblr).

### ical-sync-engine (P2, platform, effort M, ts-next, third-party-integrations)

**iCal two-way sync engine with fake-DB test harness.** Import and export iCalendar feeds (Airbnb, Booking.com, VRBO, Google, Apple) with SSRF-safe fetch, change detection, conflict and cancellation handling, token-protected export feeds, and a fake database harness for tests.

Why this source: Single source with a unique test harness; domain-light enough to generalise to any calendar-feed use.

Sources:
- primary, cohost: `lib/ical`, `app/api/cron/calendar-sync/route.ts`, `app/api/ical`, `app/api/calendar-feeds`, `tests/unit/ical-sync-engine`. Sync engine, cron route, export feeds, fake-DB test harness.

Absorbs: `cohost/ical-sync-engine`

Interface: syncFeed({feedId}) -> {added, changed, cancelled}; buildFeed(resourceId, token) -> ics; parseIcs(text) -> events; cron route protected by INTERNAL_SYNC_SECRET.

Generalisation:
- Fetch via ssrf-safe-fetch with size and time limits.
- Event model generic (resource, start, end, uid, status).
- Feed tokens via tokens-core, revocable.

Depends on: `ssrf-safe-fetch`, `tokens-core`, `job-queue`

External (packages and env var names): env INTERNAL_SYNC_SECRET

Verification:
- Fixture tests from real-structure feeds incl. all-day events and cancellations; idempotent re-sync.

### ledger-double-entry (P2, platform, effort M, ts-next, payments-billing)

**Double-entry ledger: append-only, idempotent posting key, invariants, reconciliation queue.** An append-only double-entry ledger with chart of accounts, balanced entries, a posting key that makes replays no-ops (and the same key with different lines a CONFLICT), projections for balances and statements, an optional hash chain for tamper evidence, scoped invariant checks, and a settlement reconciliation exception queue.

Why this source: evntx has the cleaner domain package with property tests and the fix that the same posting key with different lines must raise CONFLICT; edubuddy adds the hash chain (but the chain head update is not locked, so concurrent posts can fork it) and the reconciliation queue. Neither is wired to a real gateway.

Sources:
- primary, evntx: `packages/domain/ledger/src/accounts.ts`, `packages/domain/ledger/src/builders.ts`, `packages/domain/ledger/src/entry.ts`, `packages/domain/ledger/src/projection.ts`, `packages/domain/ledger/src/index.ts`. Append-only ledger with idempotent postingKey and property tests (builders.ts 671 lines to be split).
- secondary, edubuddy: `src/server/ledger/engine.ts`, `src/server/ledger/engine.test.ts`, `src/db/schema/fees.ts`, `src/server/ledger/queries.ts`, `src/app/(app)/fees/reconciliation/page.tsx`. Event-sourced engine with hash chain, ADVANCE_LIABILITY for overpayment, scoped invariants, reconciliation exception queue.

Absorbs: `evntx/double-entry-ledger-engine`, `edubuddy/ledger-event-engine`, `edubuddy/reconciliation-exception-queue`

Interface: post({postingKey, lines:[{account, debit|credit, amount}], meta}) -> Entry (same key and lines returns existing; different lines throws CONFLICT); balance(account, asOf); statement(account, period); verifyChain(); invariants.run(); reconciliation.import(settlementRows) -> exceptions; chartOfAccounts(config).

Generalisation:
- Serialise hash-chain head updates with an advisory lock or a single-row head table updated in the posting transaction.
- Split builders into domain-neutral and app-specific builders; ship rent, fees and sales builders as recipes.
- Money type from money-core; accounts configurable (receivable, cash, liability, revenue, expense, advance liability for overpayment).
- Scope invariants precisely (receivable_vs_invoices compares only charge postings that carry an invoice id).
- Reconciliation exceptions table with resolve actions.

Depends on: `money-core`, `db-migrations`

Verification:
- Property tests: every entry balances; replay with same key and lines is no-op; different lines conflict.
- Concurrency test: 100 parallel posts leave a valid unforked hash chain.
- Invariant tests incl. overpayment as liability and outstanding = debits minus credits.

Lessons to encode:
- postLedger idempotency originally ignored differing lines: the same key with different lines must raise CONFLICT (evntx).
- Overpayment is a liability, not a negative receivable; concession is an explicit expense (edubuddy).
- Scope invariant checks precisely or they report false drift (edubuddy).

Risks:
- Hash-chain head locking must be fixed before use; not battle tested.

### mcp-client-hub (P2, platform, effort L, node, third-party-integrations)

**MCP client hub with approval-by-hash and tool safety scan.** Connect an app or agent to external MCP servers (stdio and SSE/HTTP): catalog, lifecycle, wire protocol, per-tool approval pinned to a hash of the tool definition so a server cannot swap behaviour after approval (rug-pull protection), and a safety scan of tool descriptions.

Why this source: Single source with unusually careful security design (hash-pinned approval, scan before exposure).

Sources:
- primary, harness: `server/integrations/mcp/hub.ts`, `server/integrations/mcp/client.ts`, `server/integrations/mcp/wire.ts`, `server/integrations/mcp/catalog.ts`, `server/integrations/mcp/sse.ts`, `server/brain/mcpSafety.ts`, `server/brain/toolSelect.ts`, `server/engine/toolHost.ts`. Hub, stdio and SSE clients, hash approval, safety scan, tool selection.

Absorbs: `harness/mcp-client-hub`

Interface: createMcpHub({store, netGate, secrets}) -> {addServer(def), listTools(), callTool(serverId, tool, args, ctx), approve(serverId, toolHash), revoke()}; toolHash(def) -> sha256 of canonical definition.

Generalisation:
- Split into a protocol package (wire, client) and a policy package (approval, scan).
- Use the shared ssrf-safe-fetch for HTTP transports and credential-vault-byok for server env secrets.
- Stdio servers run with a scrubbed environment and a working-dir allowlist.

Depends on: `credential-vault-byok`, `ssrf-safe-fetch`, `audit-log`

Verification:
- Tests: tool definition change after approval invalidates approval; description containing injection markers is flagged; stdio child gets only allowlisted env.
- Smoke: connect to a fixture MCP server over stdio, list and call one tool.

Risks:
- Belongs with the AI-agent cluster; keep the integration points narrow.

### mcp-server-surface (P2, platform, effort M, node, third-party-integrations)

**MCP server and REST mirror for remote control of an app.** Expose an app's operations as an MCP server and a mirrored REST surface with scoped API keys, an event stream and a control plane service, so an external agent can drive the app within granted scopes.

Why this source: Single source; designed so MCP tools and REST routes come from one operation list, which fits api-operation-registry.

Sources:
- primary, harness: `server/mcp.ts`, `server/control/mcpRpc.ts`, `server/control/tools.ts`, `server/control/rest.ts`, `server/control/plane.ts`, `server/control/service.ts`, `server/control/events.ts`, `server/control/routes.ts`. JSON-RPC MCP handler, tool registry, REST mirror, event stream.

Absorbs: `harness/mcp-server-control-surface`

Interface: createMcpServer(registry, {authenticate}) -> handler; tools generated from api-operation-registry operations with scopes; /events SSE stream with replay by cursor.

Generalisation:
- Generate tools from api-operation-registry instead of a separate tool list.
- Use the shared scoped-api-key grants and hash-chained audit log.
- Event stream cursor must be commit-ordered (stream_cursor row incremented in the writing transaction) not an auto-increment id.

Depends on: `api-operation-registry`, `audit-log`, `rate-limit`

Verification:
- Tests: tool call without scope denied and audited; events after cursor are never skipped under concurrent commits (Postgres test).
- Smoke: an MCP inspector session lists tools and calls one read operation.

Lessons to encode:
- Auto-increment sequences do not give commit-ordered visibility; a poller using ?after=N can skip a late-committed event (harness fixed with a stream_cursor row).

### notion-sync-adapter (P2, platform, effort M, ts-next, third-party-integrations)

**Notion sync adapter: database mirror with incremental push.** Use Notion as a data layer or mirror: environment-first configuration, database setup helper, incremental push of rows, property mapping, and rate-limit-aware batching.

Why this source: mrko covers read and write as a data layer; rolo covers setup and push. rolo stores per-user Notion tokens in plaintext, which the vault replaces.

Sources:
- primary, mrko: `agency-os/src/lib/notion.ts`, `agency-os/src/lib/notion-config.ts`, `agency-os/src/lib/data.ts`, `agency-os/src/app/api/notion`. Notion-backed data layer with env-first runtime config (@notionhq/client 2.3.0).
- secondary, rolo: `backend/src/app/api/notion/route.ts`, `tools/setup_notion_db.py`, `tools/list_notion_pages.py`, `architecture/notion_verification_sop.md`. Database mirror with setup and incremental push; per-user plaintext tokens (do not copy).

Absorbs: `mrko/notion-sync-adapter`, `rolo/notion-database-mirror`

Interface: notion.configure(tokenRef); ensureDatabase(schema) -> dbId; pushRows(dbId, rows, {keyField}); pullRows(dbId, {since}); mapping config.

Generalisation:
- Tokens from credential-vault-byok; pin the Notion API version; backoff on 429.
- Property mapping declared in config, not hard-coded.

Depends on: `integration-kit`, `credential-vault-byok`

External (packages and env var names): @notionhq/client; env NOTION_API_KEY

Verification:
- Fake Notion server tests for create, update, pagination and rate limit.

### open-media-search (P2, platform, effort S, ts-next, third-party-integrations)

**Open media search: Wikipedia, Wikidata, Commons, Openverse, Pexels clients.** Key-less clients for Wikipedia (REST and Action), Wikidata and Wikimedia Commons plus Openverse and optional Pexels and Google PSE, with attribution and licence metadata returned with every image, identified user agent, caching and rate limits.

Why this source: planet-group has the Wikimedia clients; harness has the multi-source aggregator with licence metadata. Combined into one client with attribution as a required output.

Sources:
- primary, planet-group: `tools/draft.mjs`, `tools/discover.mjs`, `tools/media.mjs`, `apps/dashboard/src/app/api/cities/[id]/media/route.ts`. fetchWikiResearch, lookupWikidataPhoto, searchCommonsPhoto; no keys.
- secondary, harness: `server/pictures/sources.ts`, `server/engine/pictureRefs.ts`, `server/brain/pictures.ts`. Picture finder across open sources with licences.

Absorbs: `planet-group/wikimedia-grounding-clients`, `harness/picture-finder`

Interface: searchImages({query, sources[], license?}) -> {url, thumb, license, attribution, source}[]; wikiSummary(title); wikidataEntity(q); commonsFile(title).

Generalisation:
- Attribution and licence are mandatory fields; refuse images without a licence.
- User agent with contact; caching and backoff on 429.

Depends on: `integration-kit`

External (packages and env var names): env PEXELS_API_KEY (optional); env GOOGLE_PSE_KEY (optional)

Verification:
- Fixture tests for each source; licence filter test; offline sandbox returns fixtures.

### payout-orchestration (P2, platform, effort M, ts-next, payments-billing)

**Payout orchestration: maker-checker batches, bank files, organizer balances and statements.** Pay out money owed to vendors, organisers or staff: batches built from approved items, maker-checker approval with a different checker, lifecycle (draft, approved, submitted, settled, failed), bank file generation, balance and statement per payee, period closing, expense and dispute entries, reconciliation of settlement reports.

Why this source: evntx has the maker-checker lifecycle; tcktng has the balances, statements and reconciliation. Neither executes real payouts against a live rail.

Sources:
- primary, evntx: `packages/core/src/payouts/service.ts`, `packages/core/src/payouts/lifecycle.ts`, `packages/core/src/payouts/orchestration.ts`, `packages/core/src/payouts/orchestration-config.ts`. Maker-checker batch lifecycle, orchestration config and feature flag payout_orchestration.
- secondary, tcktng: `src/lib/finance.ts`, `src/lib/finance-ledger.ts`, `src/lib/finance-reconcile.ts`, `src/lib/finance-export.ts`, `src/lib/finance-statement-html.ts`, `src/lib/finance-period.ts`, `src/lib/finance-expenses.ts`, `src/lib/finance-disputes.ts`. Organiser balance, payout ledger, reconcile, export and statement HTML; Razorpay reference ids only (no RazorpayX).

Absorbs: `evntx/payout-orchestration-maker-checker`, `tcktng/payout-balance-and-finance-ledger`

Interface: createPayoutBatch({items, rail}) -> Batch; approve(batchId, checkerId) refuses maker == checker; submit(batchId); markSettled(batchId, report); payeeBalance(payeeId); payeeStatement(payeeId, period); bankFile(batch, format) with the bank-file DSL.

Generalisation:
- Rail is an interface (manual bank file first; RazorpayX or Cashfree later through integration-kit).
- Postings through ledger-double-entry; balances derived, never stored.
- Feature flag payout_orchestration stays; dual control cannot be disabled in production.
- Statements rendered through pdf-document-templates.

Depends on: `ledger-double-entry`, `money-core`, `integration-kit`, `audit-log`

External (packages and env var names): env RAZORPAY_KEY_ID; env RAZORPAY_KEY_SECRET; env CASHFREE_ENV

Verification:
- Tests: maker cannot approve own batch; batch totals equal item sums; bank file golden output; settlement report mismatch creates an exception.

### postiz-scheduler-client (P2, platform, effort M, python, third-party-integrations)

**Postiz scheduler client (API-only): sync, release attempts, planner proxy.** Talk to a self-hosted Postiz instance over its REST API to schedule posts: client with private-URL guard, release attempts and intervals, status sync, test fake, and a proxy route and planner UI sketch. API-only use keeps the AGPL boundary clean.

Why this source: content-machine's client is the only complete one with a fake and private-URL guard; mrko's is a proxy with config in localStorage.

Sources:
- primary, content-machine: `tools/lib_postiz.py`, `tools/lib_postiz_sync.py`, `tools/api_postiz.py`, `tools/fake_postiz.py`. Client (1619 lines), sync, fake server; POSTIZ_ALLOW_PRIVATE_URL guard.
- secondary, mrko: `agency-os/src/app/api/postiz`, `agency-os/src/app/api/webhooks/postiz/route.ts`, `agency-os/src/app/(dashboard)/dashboard/calendar/plan/page.tsx`. TypeScript proxy, webhook and planner UI; config in browser localStorage (do not copy).
- reference, cc: `docs/social-media-api-research.md`. Research on scheduler options.

Absorbs: `content-machine/postiz-client`, `mrko/postiz-social-scheduler-client`, `cc/social-publishing-integration-research`

Interface: PostizClient(url, api_key).schedule(post) -> id; status(id); integrations(); fake_postiz server; TypeScript proxy handler spec.

Generalisation:
- Reduce lib_postiz to client and sync (about 600 lines); remove publish-time policy.
- URL guard: private URLs only with POSTIZ_ALLOW_PRIVATE_URL.
- Licence note: use only over the network API (AGPL).

Depends on: `integration-kit-py`, `social-provider-contract-py`

External (packages and env var names): env POSTIZ_URL; env POSTIZ_API_KEY; env POSTIZ_ALLOW_PRIVATE_URL; env POSTIZ_RELEASE_ATTEMPTS; env POSTIZ_RELEASE_INTERVAL

Verification:
- pytest against fake_postiz: schedule, release retry, status sync, private URL refusal.

### product-scraper-py (P2, platform, effort L, python, scraping-ingestion)

**Product scrapers (Python): base model, JSON-LD and OpenGraph extractor, platform scrapers, category crawler, fetch ladder.** E-commerce product extraction in Python: a Product model and scraper base class, a generic structured-data extractor (JSON-LD, OpenGraph, selector ladder), platform scrapers (Shopify product JSON probe, WooCommerce store API, OpenCart, Magento, PrestaShop, BigCommerce), a category crawler with pagination, and a fetch ladder (plain requests, Playwright with challenge wait, Apify actor fallback, then an honest failure).

Why this source: Single source. Known defects to fix on extraction: lstrip('www.') host bug, OpenCart query-string strip, APIFY_API_KEY vs APIFY_API_TOKEN, description truncated to 300 chars in to_dict, innerHTML XSS in the log view.

Sources:
- primary, ecom: `scrapers/base.py`, `scrapers/__init__.py`, `scrapers/generic.py`, `scrapers/shopify.py`, `scrapers/woocommerce.py`, `scrapers/opencart.py`, `scrapers/magento.py`, `scrapers/prestashop.py`, `scrapers/bigcommerce.py`, `scrapers/category.py`. Product model, base class, structured-data extractor, platform scrapers, category crawler, fetch ladder (base.py 171-304).

Absorbs: `ecom/scraper-core-product-model`, `ecom/structured-data-product-extractor`, `ecom/ecommerce-platform-scrapers`, `ecom/category-crawler`, `ecom/playwright-stealth-apify-fetch`

Interface: scrape_product(url, options) -> Product; Product.to_dict(full=True); register_scraper(platform, cls); detect_platform(url, html); crawl_category(url, max_pages) -> list[url]; fetch(url) -> FetchResult using the ladder.

Generalisation:
- Drop 'stealth' framing: Playwright wait-for-challenge then Apify, then honest failure; no bypass claims.
- Fix the five known defects above; add tests for each.
- Shopify: probe <product>.json first and read currency from /meta.json cached per host; WooCommerce: prefer /wp-json/wc/store/v1/products when JSON-LD is truncated.
- Respect robots via the Python port of the polite fetch layer (evidence-fetch-cache).
- Keep the Product schema versioned.

Depends on: `integration-kit-py`, `evidence-fetch-cache`

External (packages and env var names): requests; beautifulsoup4; lxml; playwright; apify-client; env APIFY_API_TOKEN

Verification:
- Fixture-based tests per platform (saved HTML and JSON); regression tests for the five defects.
- Fetch ladder test with fake Playwright and fake Apify: falls back in order, ends in honest failure.

Lessons to encode:
- Probe Shopify with <product path>.json before any HTML fetch, read currency from /meta.json and cache per host; WooCommerce JSON-LD descriptions are often truncated, override from /wp-json/wc/store/v1/products (ecom).
- Keep one env name per secret and test .env.example (APIFY_API_KEY vs APIFY_API_TOKEN).
- Bill only for data actually received: a scrape with no title is never charged (ecom).

Risks:
- Scraping third-party shops has ToS exposure; gate with source-rights-register.

### report-deck-studio (P2, platform, effort L, node, documents-pdf-export)

**Report and deck studio: layouts, design languages, PDF and PPTX export.** Compose branded reports and decks from structured content with a library of layouts and design languages and export to PDF (Chromium), PPTX (pptxgenjs) and PNG, with deck checks (overflow, contrast, missing alt) and SVG rasterisation through resvg.

Why this source: Single source; heavy and harness-specific, so P2 and best reduced to the export pipeline and deck checks.

Sources:
- primary, harness: `server/report/studio/`, `server/report`, `src/features/report/`, `docs/specs/reports-decks.md`, `scripts/studio-sheet.ts`, `shared/pptx.ts`, `shared/deck.ts`, `shared/deckChecks.ts`, `shared/report.ts`, `shared/studio.ts`, `server/engine/reportStudio.ts`. Studio with ten design languages, PDF and PPTX export, deck checks.

Absorbs: `harness/deck-report-studio`, `harness/report-studio-pdf-pptx-export`

Interface: buildDeck(spec) -> DeckModel; exportPptx(deck) -> Buffer; exportPdf(deck) via pdf-render-chromium; checkDeck(deck) -> issues[]; designLanguages registry.

Generalisation:
- Keep the DeckModel, checks and exporters; leave the harness UI for the design cluster.
- Fonts embedded and subset; resvg-wasm for SVG.

Depends on: `pdf-render-chromium`, `design-tokens`

External (packages and env var names): pptxgenjs; @resvg/resvg-wasm; fontkit

Verification:
- Golden PPTX opens with python-pptx; checks flag overflow and low contrast on fixtures.

Risks:
- Large and tied to harness; build only when a product needs deck export.

### review-queue-entity-resolution (P2, platform, effort L, ts-next, scraping-ingestion)

**Human review queue and entity resolution with confidence thresholds.** Ingested records are matched to canonical entities with names normalised and scored; high confidence auto-links, mid confidence goes to a human queue with side-by-side evidence, low creates a new entity; decisions are audited and provenance preserved; plus a discovery review queue for scraped listings with approve, reject and dedupe by fingerprint.

Why this source: stridez has the principled resolver with tests; tcktng has the working review queue for scraped listings. Merge on a shared review item model.

Sources:
- primary, stridez: `src/lib/canon/resolve.ts`, `src/lib/canon/queue.ts`, `src/lib/canon/names.ts`, `src/lib/canon/upsert.ts`, `src/lib/canon/provenance.ts`, `src/lib/canon/audit.ts`, `src/lib/canon/index.ts`, `src/app/ops/resolution-queue`, `src/app/api/ops/queue/route.ts`, `tests/canon/resolve.test.ts`, `tests/canon/names.test.ts`. Entity resolution (810 lines) with confidence thresholds, queue, provenance and audit.
- secondary, tcktng: `src/lib/scrape/ingest.ts`, `src/lib/scrape/approve.ts`, `src/lib/scrape/claims.ts`, `src/lib/scrape/contacts.ts`, `src/lib/scrape/contact-job.ts`, `src/lib/scrape/enrich.ts`. Discovery review queue, approve flow, fingerprint dedupe, push API.

Absorbs: `stridez/entity-resolution-queue`, `tcktng/discovery-review-queue-and-ingest`

Interface: resolve(candidate, {thresholds}) -> {action:'link'|'review'|'create', entityId?, score}; normaliseName(s); queue.list/approve/reject(itemId, reviewer); upsertWithProvenance(entity, source); fingerprint(record).

Generalisation:
- Generalise entity types (person, org, venue) via a registered matcher per type.
- Thresholds configurable and logged; every decision audit-logged.
- Review UI left to design system (table plus diff panel).

Depends on: `ingestion-pipeline`, `audit-log`, `db-migrations`

External (packages and env var names): env DISCOVERY_ENABLED; env INGEST_API_KEY

Verification:
- Resolver tests: exact, alias, transliteration and near-miss names; thresholds produce expected actions; idempotent upsert.

### share-links-tracked (P2, platform, effort S, ts-next, documents-pdf-export)

**Tokenised public share links with open tracking and respond actions.** Share a document (proposal, quote, report) through an unguessable public link with expiry, a tracking pixel and view log, and accept or decline actions that notify the owner; each view recorded with minimal data.

Why this source: Single source; simple and workable but stores raw IP and uses a tracking pixel without privacy handling.

Sources:
- primary, mrko: `agency-os/src/app/api/proposals/share/route.ts`, `agency-os/src/app/api/p/[token]/respond/route.ts`, `agency-os/src/app/api/track/open/[token]/route.ts`, `agency-os/src/app/(viewer)/p/[token]/page.tsx`, `agency-os/src/app/(viewer)/p/[token]/respond-buttons.tsx`. Share route, respond route, open tracking, viewer page.

Absorbs: `mrko/shareable-proposal-links-with-tracking`

Interface: createShareLink({resourceType, resourceId, expiresAt}) -> {url}; resolveShareLink(token) -> resource | expired; recordView(token, {ua}); respond(token, 'accept'|'decline', note).

Generalisation:
- Use tokens-core for 128-bit tokens, stored hashed; revoke and expiry.
- Privacy: hash IP, honour DNT, no pixel for non-recipients.
- Respond actions need confirmation to avoid mail-scanner triggers.

Depends on: `tokens-core`, `db-migrations`, `notification-dispatcher`

Verification:
- Tests: expired link 410; revoked link 404; double respond idempotent; GET never mutates state.

### signed-public-api (P2, platform, effort M, ts-next, third-party-integrations)

**HMAC-signed server-to-server write API and cached public read API.** Pattern for a headless site or partner that talks to the app: scoped API keys, HMAC-signed write requests with replay protection and body limits, a signed-read variant, a public read API with a TTL cache and visibility rules, and revalidation hooks for the consuming site.

Why this source: Only isw implements this as a deliberate, tested pattern (its public site consumes it). No competing variant exists in the portfolio.

Sources:
- primary, isw: `apps/web/lib/api/public-api-auth.ts`, `apps/web/lib/api/request-body.ts`, `apps/web/lib/api/signed-read.ts`, `apps/web/lib/api/ttl-cache.ts`, `apps/web/lib/api/public-cache.ts`, `apps/web/lib/api/api-key-scopes.ts`, `apps/web/lib/api/edition-visibility.ts`. Key scopes, HMAC verification, bounded request bodies, TTL cache, visibility rules.

Absorbs: `isw/signed-write-api-and-public-read-api`

Interface: authenticateApiRequest(req, {scopes}) -> ApiPrincipal; verifySignedRequest({req, secret, toleranceSec}); readJsonBody(req, {maxBytes}); ttlCache<T>({ttlSec, key, load}); revalidateSite({url, secret, paths}).

Generalisation:
- Strip event-edition vocabulary (edition visibility becomes a generic visibility predicate).
- Scope keys per tenant and reuse the shared api-key store; HMAC secret per key, not global.
- Use idempotency-store for write endpoints.

Depends on: `idempotency-store`, `rate-limit`, `config-env`

External (packages and env var names): env PUBLIC_API_HMAC_SECRET; env SITE_REVALIDATE_URL; env SITE_REVALIDATE_SECRET

Verification:
- Tests: signature valid/invalid/stale; scope denial; body over limit rejected before parse; cache TTL honours injected clock.
- Smoke: a sample consumer script signs and posts a write, then reads it through the cached public API.

### sms-gateway (P2, platform, effort S, ts-next, third-party-integrations)

**SMS and OTP gateway transport with transactional-only guard.** Send SMS or OTP through a generic HTTP gateway or Twilio with a transactional-only guard (no marketing through the OTP path), honest delivery states, and sandbox mode. Entry point for adding India DLT-compliant providers (MSG91, Gupshup).

Why this source: getfit's transport is small, tested and has the transactional-only rule; tcktng's is a plain Twilio call.

Sources:
- primary, getfit: `src/server/auth/gateway.ts`, `src/server/auth/transport.ts`, `src/server/auth/gateway.test.ts`. WhatsApp or SMS gateway transport via WHATSAPP_GATEWAY_URL and SMS_GATEWAY_URL with token; transactional-only guard; tests.
- secondary, tcktng: `src/lib/sms.ts`, `src/lib/email.ts`. Twilio SMS sender with stub fallback.

Absorbs: `getfit/whatsapp-sms-gateway-transport`

Interface: interface SmsProvider{name, isConfigured(), send({to, body, purpose:'otp'|'transactional', dltTemplateId?})}; drivers gateway|twilio|msg91|sandbox; sendSms(input) -> {status, providerId?, reason?}.

Generalisation:
- Add MSG91 driver with DLT template id and sender id fields; keep Twilio.
- OTP path refuses marketing purpose; messages logged with the body redacted for OTP.
- Route through outbound-send-policy for non-OTP messages.

Depends on: `integration-kit`, `outbound-send-policy`

External (packages and env var names): env SMS_GATEWAY_URL; env SMS_GATEWAY_TOKEN; env TWILIO_ACCOUNT_SID; env TWILIO_AUTH_TOKEN; env TWILIO_FROM; env MSG91_AUTH_KEY

Verification:
- Tests: purpose guard, sandbox deterministic output, provider error classification.
- No live test without MSG91 or Twilio credentials; documented manual check.

### social-provider-contract-py (P2, platform, effort M, python, third-party-integrations)

**Social publish provider contract: PublishResult, failure kinds, send tracking, unconfirmed sends.** The contract every social publishing provider implements: BaseProvider with optional hooks, PublishResult and PublishError, send tracking so an interrupted send is settled as 'unconfirmed' (never blindly retried), result_for_kind mapping failure kinds to retry policy, media loading and public URL checks, platform limits and weighted text length, and thread splitting. Carved out of the 4455-line lib_publish.

Why this source: Only source and highly battle-tested in its own tests (unconfirmed send handling is the standout). It must be split: contract, validation and limits, media, sender tracking, scheduler stay separate files.

Sources:
- primary, content-machine: `tools/lib_publish.py`, `tools/lib_direct_http.py`, `tools/lib_direct_sync.py`, `tools/lib_direct_ids.py`, `tools/lib_direct_flags.py`. PublishResult (line 798), send tracking (862-965), result_for_kind (1015), classify failure (1035), BaseProvider (1354), validate_for_platform (574), x_weighted_length (366), split_for_thread (722).
- reference, cc: `docs/social-media-api-research.md`. Research on Ayrshare and direct APIs; proposed AYRSHARE_API_KEY.

Absorbs: `content-machine/provider-adapter-contract`

Interface: class BaseProvider(name, publish(job, channel) -> PublishResult, test_connection(channel), supports(hook)); PublishResult{ok, url?, kind?, retry_after?, unconfirmed?}; validate_for_platform(text, platform, media) -> findings; split_for_thread(text, limit); begin_send_tracking/note_send_started/save_send_handle; MockProvider and ManualProvider.

Generalisation:
- Extract validation (limits, weighted length, picture and video rules) into social-validate; extract media loading; leave the due-job scheduler (run_due_posts) to the app.
- Unconfirmed result: when a request may have reached the network and the response is lost, record the handle and require manual confirmation (resolve_unconfirmed) before any re-send.
- Default live_posting_enabled false; MockProvider and ManualProvider for dev.

Depends on: `integration-kit-py`

Verification:
- pytest: failure kind to retry policy table; unconfirmed flow never auto-resends; weighted length vectors for X (links count 23); thread split numbering.

Lessons to encode:
- Classify failure kinds from body: auth, permission, forbidden_action, quota, rate_limited, server, bad_request; only auth means reconnect.
- A send whose request may have reached the network must be settled as unconfirmed, not retried.

Risks:
- Source file is 4455 lines; extraction is the main cost.

### social-providers-linkedin-x (P2, platform, effort M, python, third-party-integrations)

**Direct social providers: LinkedIn and X (OAuth2 PKCE) with fake servers.** Direct publishing and metrics for LinkedIn (versioned API header) and X (PKCE OAuth2, pay-per-use budgets), implementing social-provider-contract with fake network servers for tests.

Why this source: Only source; X provider is large and must be trimmed.

Sources:
- primary, content-machine: `tools/lib_provider_linkedin.py`, `tools/lib_provider_x.py`, `tools/lib_metrics_x.py`, `tools/fake_x.py`, `tools/fake_linkedin.py`. LinkedIn (464 lines) and X (1826 lines) providers, X metrics, fakes.

Absorbs: `content-machine/direct-network-providers`

Interface: XProvider, LinkedInProvider implementing BaseProvider; fake_x and fake_linkedin servers; metrics fetchers.

Generalisation:
- Trim X provider to publish, delete, mentions and metrics; budgets via social-quota-budgets.
- API versions via env (LINKEDIN_API_VERSION); no hard-coded dates.

Depends on: `social-provider-contract-py`, `oauth-connected-accounts`, `social-quota-budgets`

External (packages and env var names): env LINKEDIN_API_VERSION; env X_MONTHLY_BUDGET_USD; env X_DAILY_READ_BUDGET_USD; env X_MENTION_NAMES

Verification:
- pytest against the fakes for text post, media post, rate-limit, token expiry; budgets stop calls.

### social-providers-meta-youtube (P2, platform, effort M, python, third-party-integrations)

**Direct social providers: Meta Graph (Facebook, Instagram, Threads) and YouTube resumable upload.** Direct publishing for Meta Graph and YouTube with resumable video upload, metrics, and fakes, implementing social-provider-contract.

Why this source: Only source; both providers are large, so extract publish paths first.

Sources:
- primary, content-machine: `tools/lib_provider_meta.py`, `tools/lib_provider_youtube.py`, `tools/lib_metrics_meta.py`, `tools/lib_metrics_youtube.py`, `tools/lib_youtube.py`, `tools/fake_meta.py`. Meta provider (1772 lines), YouTube provider (1395 lines), metrics, fakes.

Absorbs: no surveyed module (new composition or carved out of a larger source)

Interface: MetaProvider, YouTubeProvider implementing BaseProvider; resumable upload; fake_meta server.

Generalisation:
- Graph version from META_GRAPH_VERSION; container publish flow for Instagram with polling and media public URL check.
- YouTube quota day is Pacific time (handled by social-quota-budgets).

Depends on: `social-provider-contract-py`, `oauth-connected-accounts`, `social-quota-budgets`

External (packages and env var names): env META_GRAPH_VERSION; env YOUTUBE_CLIENT_ID; env YOUTUBE_CLIENT_SECRET

Verification:
- pytest against fakes: container flow, resumable chunk retry, quota exceeded, token expired classification.

### social-quota-budgets (P2, platform, effort S, python, third-party-integrations)

**Per-network quota and budget counters with correct day boundaries.** Counters that stop an app burning a network's API quota or paid budget: per-network day rules (Pacific time for YouTube, UTC for X and LinkedIn, rolling 24 hours for Meta), monthly USD budgets for paid reads, atomic increments in the database, and a check before every call.

Why this source: Only source and small. The pattern also fits places-style APIs and other metered vendors.

Sources:
- primary, content-machine: `tools/lib_direct_budget.py`, `tools/db.py`. 258-line budget counters with zoneinfo day rules.

Absorbs: `content-machine/network-quota-budget-counters`

Interface: budget.check(network, cost) -> allowed|denied; budget.record(network, cost); day_key(network, now); remaining(network).

Generalisation:
- Generalise network to any vendor key; day rules table configurable.
- Atomic increment with SQL.

Depends on: `db-migrations`

External (packages and env var names): env X_MONTHLY_BUDGET_USD; env X_DAILY_READ_BUDGET_USD

Verification:
- Tests across the Pacific day boundary and DST; rolling window; concurrency on increments.

### wallet-passes (P2, platform, effort L, ts-next, messaging-notifications)

**Wallet passes: Apple .pkpass with CMS signature, Google Wallet save link, pass update push, QR ticket state machine.** Issue membership cards and tickets as Apple Wallet passes (hand-built stored ZIP with SHA-1 manifest and a hand-written detached DER CMS signature, or passkit-generator) and Google Wallet (RS256 save-link JWT), update them via APNs push and web service endpoints, and manage a QR ticket state machine (issued, scanned, redeemed, void) with offline-verifiable QR payloads.

Why this source: isw is dependency-free and covers update push and redemptions with a decision record; tcktng is simpler (library-based) and covers the ticket QR state machine. Both use real certificates in principle but neither has been shown on a real device in the surveys, so this stays P2.

Sources:
- primary, isw: `packages/db/src/wallet/pkpass.ts`, `packages/db/src/wallet/cms.ts`, `packages/db/src/wallet/zip.ts`, `packages/db/src/wallet/google-wallet.ts`, `packages/db/src/wallet/apns.ts`, `packages/db/src/wallet/card.ts`, `packages/db/src/wallet/redemptions.ts`, `docs/decisions/0012-club-member-card-wallet-passes.md`, `docs/club-member-card.md`. Dependency-free pass build and signature, Google save-link JWT, APNs HTTP/2 push, redemption log.
- secondary, tcktng: `src/lib/ticket-pass.ts`, `src/lib/ticket-qr.ts`, `src/lib/wallets.ts`, `src/lib/wallet-assets.ts`, `src/app/api/tickets/[ticketId]/wallet/apple/route.ts`, `src/app/api/tickets/[ticketId]/wallet/google/route.ts`, `scripts/test-ticket-pass.ts`. passkit-generator 3.5.7 plus jose route handlers, QR payloads, pass state machine, assets.

Absorbs: `isw/wallet-passes-web-push`, `tcktng/qr-ticket-pass-and-wallets`

Interface: buildApplePass({template, fields, barcode, auth:{passTypeId, teamId, cert, key, wwdr}}) -> Buffer(.pkpass); buildGoogleSaveUrl({issuerId, classId, object, serviceAccount}) -> string; ticketPass.issue/scan/redeem/void; passWebService routes (register device, get serial numbers, get pass, log); apns.notify(pushToken).

Generalisation:
- Offer two Apple builders: native (isw) and passkit-generator (tcktng) behind one interface; native is default only after Apple-validated sample opens in Wallet.
- Zip writer shared via zip-writer candidate.
- Certificates and keys read through the credential vault, never from the repository; document the Pass Type ID certificate process.
- Pass data minimised: QR payload is a signed short token (tokens-core), not personal data.

Depends on: `zip-writer`, `tokens-core`, `credential-vault-byok`, `web-push`

External (packages and env var names): env APPLE_WALLET_CERT; env APPLE_WALLET_KEY; env APPLE_WALLET_KEY_PASSPHRASE; env APPLE_WALLET_WWDR_CERT; env APPLE_WALLET_PASS_TYPE_ID; env APPLE_WALLET_TEAM_ID; env APPLE_WALLET_ORG_NAME; env GOOGLE_WALLET_ISSUER_ID; env GOOGLE_WALLET_SERVICE_ACCOUNT_EMAIL; env GOOGLE_WALLET_PRIVATE_KEY; env GOOGLE_WALLET_CLASS_SUFFIX; passkit-generator (optional); jose

Verification:
- Unit tests: manifest hashes match file contents; ZIP is stored (method 0) and valid; CMS signature verifies with openssl smime -verify against the WWDR chain in a fixture test.
- Google JWT decodes with expected claims; state machine rejects double redemption.
- Manual: open a generated pass on an iPhone and Android device (documented checklist).

Risks:
- Certificate provisioning needs an Apple Developer account; cannot be fully verified in CI.
- Hand-written CMS is risky; keep the passkit-generator driver as a reference check.

### markdown-safe-renderer (P2, ui, effort M, ts-next, documents-pdf-export)

**Safe markdown renderer with highlight, diff and print styles.** Render untrusted markdown to sanitised HTML (marked plus DOMPurify), syntax highlighting, word-level diff view, table to CSV helper, and print stylesheet with PDF export of artifacts.

Why this source: Single source with tests; sanitisation is the valuable part.

Sources:
- primary, harness: `src/features/artifacts/markdown.ts`, `src/features/artifacts/highlight.ts`, `src/features/artifacts/pdfDoc.ts`, `src/features/artifacts/artifacts.css`, `tests/pages/artifacts-rendering.test.ts`, `tests/pages/word-diff.test.ts`, `tests/pages/tables-csv.test.ts`. Markdown, highlight, diff, print renderers with tests.

Absorbs: `harness/markdown-artifact-renderer`

Interface: renderMarkdown(src, {allowHtml:false}) -> SafeHtml; highlight(code, lang); wordDiff(a, b); tableToCsv(table) via csv-safe; <Markdown/> component.

Generalisation:
- Pin marked and DOMPurify; links get rel noopener and javascript: blocked; images optional.
- Output only through a SafeHtml type; no dangerouslySetInnerHTML elsewhere.

Depends on: `csv-safe`

External (packages and env var names): marked; dompurify

Verification:
- XSS corpus test (OWASP cheat sheet payloads) renders inert; diff and highlight tests.

### message-template-editor-ui (P2, ui, effort S, ts-next, messaging-notifications)

**Message template editor with chat-style preview.** UI for editing outbound message templates with variable chips, a WhatsApp-style live preview, recipe cards with preview modals and a drawer editor; consumes the template registry from email-templates and whatsapp-cloud.

Why this source: Only source; polished and data-driven. Needs design-system primitives and removal of lucide-react coupling.

Sources:
- primary, cohost: `components/automations/TemplateDrawer.tsx`, `components/automations/TemplateEditor.tsx`, `components/automations/RecipeCard.tsx`, `components/automations/RecipePreviewModal.tsx`. Drawer editor, recipe cards and preview modal.

Absorbs: `cohost/message-template-editor`

Interface: <TemplateEditor value onChange variables channel/>, <TemplatePreview channel body vars/>, <RecipeGallery recipes onPick/>.

Generalisation:
- Swap raw palette classes for design tokens and primitives.
- Variables come from the template registry schema, with validation messages and unused/unknown variable warnings.
- Respect WhatsApp template rules (no newlines in params) in the preview warnings.

Depends on: `design-tokens`, `ui-primitives`, `email-templates`

Verification:
- Component tests: variable insertion, preview substitution, unknown variable warning.

### og-share-card (P2, ui, effort M, ts-next, documents-pdf-export)

**OG image, share-card and certificate rendering (next/og and canvas).** Server-rendered social share images, badges and certificates using next/og (satori) with brand fonts and sharp, plus a client canvas share-card kit (1200x675) for downloadable cards, with caching headers and safe text fitting.

Why this source: tcktng has server routes in production shape; harness has the client canvas variant and tests.

Sources:
- primary, tcktng: `src/lib/certificate-image.tsx`, `src/lib/certificates.ts`, `src/lib/badges.ts`, `src/lib/og-price.tsx`, `src/app/api/og/route.tsx`, `src/app/api/badges/[ticketId]/route.tsx`, `src/app/api/icon/route.tsx`, `src/app/api/organizer/events/[id]/poster/route.tsx`. next/og routes for OG images, badges, certificates and posters with sharp.
- secondary, harness: `src/features/share/`, `tests/pages/share.test.ts`. Canvas share-card kit 1200x675 with text fitting and tests.

Absorbs: `tcktng/og-image-and-certificate-render`, `harness/share-card-canvas-kit`

Interface: ogImageResponse({title, subtitle, brand, size}) -> ImageResponse; certificateImage(data); <ShareCardCanvas data brand/> with toBlob(); fitText(ctx, text, maxWidth, maxLines).

Generalisation:
- Brand from tokens; fonts loaded from the repo assets with subset; no remote font fetch at runtime.
- Route cache headers and revalidation; input length limits.
- Abstract the ticket-specific badge into a template with slots.

Depends on: `design-tokens`

External (packages and env var names): sharp; next/og

Verification:
- Route tests return 200 image/png with expected dimensions; long titles truncate; no network access at render.

### pdf-document-templates (P2, ui, effort M, ts-next, documents-pdf-export)

**PDF document template set: invoice, estimate, receipt, statement, report over validated DTOs.** A set of React server-rendered document templates (tax invoice with UPI QR, estimate, receipt, statement, report) driven by validated DTOs and shared styles, rendered to HTML by SSR and to PDF by pdf-render-chromium, with a sandboxed viewer frame.

Why this source: evntx has typed DTOs, validation and a set of seven documents; web-dashboard adds the UPI QR invoice and Chromium footer. Both fight the same drift: print, email and PDF should share brand tokens.

Sources:
- primary, evntx: `packages/pdf/src/documents`, `packages/pdf/src/styles.ts`, `packages/pdf/src/render-html.tsx`, `apps/web/src/app/(app)/estimates/_components/doc-frame.tsx`, `apps/web/src/components/document-viewer.tsx`, `apps/web/src/components/bill-paper.tsx`. Seven documents, styles, SSR renderer, viewer frame.
- secondary, web-dashboard: `src/invoiceHtml.js`, `scripts/smoke-test.js`. A4 tax invoice HTML with UPI QR and Chromium footer; smoke test.

Absorbs: `evntx/pdf-document-system`, `web-dashboard/a4-invoice-document-gst-upi`, `evntx/document-frame-viewer`

Interface: renderDocumentHtml(type, dto, {brand}) -> string; DTO zod schemas per document; <DocumentViewer src/>; upiQr({vpa, amountMinor, note}).

Generalisation:
- Brand tokens replace hard-coded Inter, slate and indigo; font embed via @fontsource subset.
- React SSR loaded with require at call time inside Next server components; automatic JSX runtime pragma and tsconfig jsx react-jsx so workers do not crash with 'React is not defined'.
- Share DTOs with pdf-lib-documents.

Depends on: `pdf-render-chromium`, `print-css-pagination-kit`, `money-core`, `gst-tax-engine`, `design-tokens`

Verification:
- Snapshot of HTML for each document; PDF render smoke asserting one page and embedded fonts; DTO validation rejects missing GSTIN.

Lessons to encode:
- React SSR inside a Next server-component graph: load react-dom/server with require at call time; PDF templates need the automatic JSX runtime pragma (evntx).

### accounting-export-tally-einvoice (P2, vertical, effort L, ts-next, third-party-integrations)

**Accounting exports: Tally vouchers, GST e-invoice (IRN) payload, Zoho Books bridge.** Push invoices and receipts into accountants' systems: Tally voucher XML, Zoho Books mapping, GST e-invoice payload (NIC v1.1 via a GSP such as ClearTax) with IRN and QR handling, and a bridge agent pattern for on-premise Tally. One canonical idempotency key per document version across every system.

Why this source: getfit has the cleanest, tested document-to-XML and e-invoice payload code; evntx has the sync architecture and the bridge and its lesson that three key formats caused bugs. Neither has run against a live GSP or Tally.

Sources:
- primary, getfit: `src/modules/billing/tally.ts`, `src/modules/billing/einvoice.ts`, `src/modules/billing/tally.test.ts`, `src/modules/billing/einvoice.test.ts`. Tally voucher export and GST e-invoice payload with tests.
- secondary, evntx: `packages/integrations/src/accounting`, `packages/core/src/sync`, `apps/bridge/src`, `apps/bridge/test/bridge.e2e.test.ts`. Voucher mapping, Tally XML, Zoho Books, the on-prem bridge agent and its e2e test; canonical idempotency key <documentId>:<version>.
- reference, tcktng: `src/lib/finance-tally.ts`. Tally export for organiser payouts.

Absorbs: `getfit/tally-einvoice-export`, `evntx/accounting-sync-tally-zoho-bridge`

Interface: toTallyVouchers(documents) -> XML; buildEinvoicePayload(invoice) -> NIC v1.1 JSON; submitEinvoice(payload, provider) -> {irn, ackNo, signedQr}; syncJob({documentId, version, target}) with key '<documentId>:<version>'; bridge agent CLI.

Generalisation:
- Single idempotency key <documentId>:<version> used for sync_job, Tally REMOTEID/GUID, Zoho reference_number, sync_ack and the bridge ack file.
- Split deliverables: tally-xml (S), einvoice (M), bridge (M); ship tally-xml and einvoice first.
- GSP credentials via credential-vault-byok; sandbox GSP responses in integration-kit sandbox.

Depends on: `invoice-engine`, `gst-tax-engine`, `integration-kit`, `credential-vault-byok`

External (packages and env var names): env MANCH_BRIDGE_SERVER (rename); env MANCH_BRIDGE_TOKEN (rename); env TALLY_URL; env CLEARTAX_AUTH_TOKEN (name to confirm)

Verification:
- Golden XML for 10 vouchers validated against Tally import in a documented manual check.
- E-invoice payload validated against the NIC JSON schema; sandbox IRN round trip.

Risks:
- Unverified against live GSP and Tally; large scope, split before building.

### identity-verification-india (P2, vertical, effort S, ts-next, third-party-integrations)

**Identity verification: PAN, GSTIN, bank penny drop behind a provider contract.** Verify PAN, GSTIN and bank accounts (penny drop) via a provider (Cashfree Verification) behind a contract with sandbox mode, feature flags verification_live and bank_verification, result caching, and an admin verification panel.

Why this source: Single source; sandbox-by-default makes it easy to adopt.

Sources:
- primary, evntx: `packages/integrations/src/verification/index.ts`, `packages/core/src/verification`, `apps/web/src/server/routers/verification.ts`, `apps/web/src/components/verification`. Verification provider contract, core logic, router and UI.

Absorbs: `evntx/kyc-verification-pan-gstin-penny-drop`

Interface: verifyPan(pan, name?) ; verifyGstin(gstin) ; verifyBankAccount({account, ifsc, name}) -> {status, matchedName?}; provider registry entry 'verification'.

Generalisation:
- Register through integration-kit; mask identifiers in logs; store only result plus last four.
- Consent record before verification (consent-ledger).

Depends on: `integration-kit`, `consent-ledger`, `gst-tax-engine`

External (packages and env var names): env CASHFREE_VERIFICATION_CLIENT_ID; env CASHFREE_VERIFICATION_CLIENT_SECRET; env VERIFICATION_DRIVER

Verification:
- Sandbox fixtures for valid, invalid and mismatch; log redaction test.

### recurring-mandate-billing (P2, vertical, effort M, ts-next, payments-billing)

**Recurring mandate billing run with RBI AFA cap and pre-debit notice.** Automated recurring charges on e-mandates: a billing run that applies ordered gates (due, mandate active, pre-debit notice sent, amount under the Rs 15,000 additional-factor-authentication cap), is idempotent per (subscription, period), previews before running, and handles retries and failures.

Why this source: getfit has the run and gates; stridez has the mandate assessment. India-specific and P2, but valuable for any Indian subscription product.

Sources:
- primary, getfit: `src/modules/payments/billingRun.ts`, `src/modules/payments/predebit.ts`, `src/modules/billing/run-preview.ts`, `src/modules/payments/billingRun.test.ts`. Billing run with ordered gates, pre-debit notice and run preview, with tests.
- secondary, stridez: `src/lib/billing/razorpay.ts`, `src/lib/billing/provider.ts`. assessMandate and assertMandateIsChargeable, AFA_EXEMPTION_CAP_PAISE 1_500_000.

Absorbs: `getfit/recurring-billing-run-engine`

Interface: runBillingPeriod({period, dryRun}) -> report; assessMandate(mandate, amountMinor) -> {chargeable, reason}; sendPreDebitNotice(subscription); gates registry.

Generalisation:
- Mandate provider behind PaymentProvider; run uses payment-gateway-core.
- Pre-debit notice via notification-dispatcher with the regulatory lead time configurable.
- Run idempotency key per (subscription, period).

Depends on: `payment-gateway-core`, `billing-entitlements-lifecycle`, `notification-dispatcher`, `money-core`

Verification:
- Tests: each gate in order; amount over cap refused; rerun of the same period is a no-op; dry-run changes nothing.

### browser-session-downloader (P2, tooling, effort S, python, scraping-ingestion)

**Logged-in browser session downloader (Python, Playwright).** For assets you are licensed to download from a site that needs your login: convert an exported cookie file (EditThisCookie JSON) into Playwright storage_state, drive Chromium (under xvfb, headful) to download, with a downloader contract and URL-to-platform router.

Why this source: Single source; small and honest, but a ToS-sensitive tool, so P2 and flagged.

Sources:
- primary, assetbot: `assetbot.py`, `gdrive.py`. Cookie converter (lowercase sameSite mapping, id removal, expires -1), downloader registry and URL router, Playwright session downloader.

Absorbs: `assetbot/browser-cookie-export-to-playwright-converter`, `assetbot/downloader-registry-url-router`, `assetbot/playwright-cookie-session-downloader`

Interface: convert_cookies(editthiscookie_json) -> storage_state dict; Downloader protocol (matches(url), download(url, dest)); route(url) -> Downloader; run under xvfb-run.

Generalisation:
- Run as non-root; remove --no-sandbox and ignore_https_errors; secrets and cookies never in the repo.
- Source-rights register entry required per platform.

Depends on: `source-rights-register`

External (packages and env var names): playwright==1.50; env cookies path

Verification:
- Unit tests for cookie conversion (sameSite values, session cookies); router tests; no browser launched in unit tests.

Lessons to encode:
- EditThisCookie exports need fixes before Playwright accepts them: map lowercase sameSite to Lax/Strict/None, remove id, session cookies need expires=-1 (assetbot).
- Run Chromium headful under xvfb rather than headless to avoid bot detection false positives (assetbot).

Risks:
- ToS and licensing risk; documentation must say use only for assets you hold a licence for.

## Suggested build order

1. P0 foundation: integration-kit, idempotency-store, webhook-inbound, money-core, csv-safe, email-sender (each is a day or less except where marked M).
2. Trust and delivery layer: email-deliverability, consent-ledger, outbound-send-policy, notification-dispatcher, email-templates, email-bulk-guardrails, credential-vault-byok.
3. Money path: razorpay-client, payment-gateway-core, payment-fulfilment-idempotent, gst-tax-engine, invoice-engine, billing-entitlements-lifecycle, stripe-billing-engine, usage-metering-wallet.
4. Channels and documents: whatsapp-cloud, telegram-notify-py, telegram-bot-py, telegram-bot-node, web-push, in-app-notifications, alert-gating, pdf-render-chromium, pdf-lib-documents, print-css-pagination-kit.
5. Data in: polite-scraper, ingestion-pipeline, csv-import-engine and its wizard, google-workspace-client and -py, oauth-connected-accounts, source-rights-register.
6. P2 as products demand: social providers, wallet passes, ledger and payouts, accounting export, report and deck studio, MCP and connector runtime, and the rest.

## Deferred modules

- `content-machine/template-svg-renderer-layers`: Creative-asset layer editor (SVG templates, resvg, fonts, AI layers); it is design and media tooling, not document export. Belongs with the design and media cluster.
- `content-machine/comments-inbox-reply-pipeline`: 1949-line social-specific comment sync and approved-reply pipeline that depends on the social providers; revisit after social-provider-contract-py and the provider candidates land.
- `edubuddy/verifiable-credential-qr`: Schema and route sketch only; signing key is not configured and there is no verifier. Compliance vertical; QR rendering is already in pdf-lib-documents and wallet-passes.
- `edubuddy/whatsapp-voice-surface-schema`: Schema only; no BSP or ASR chosen. Build on whatsapp-cloud when a voice surface is actually needed.
- `edubuddy/late-fee-engine`: School-fees vertical; the per_day mode double-charges and hardship rules are institution specific. Re-derive from the spec only if a second fee-collection app appears.
- `harness/electron-offscreen-pdf-video-renderer`: Electron-track renderer for PDF and video; the server-side Chromium service covers PDF, and desktop rendering belongs with an Electron cluster.
- `harness/hermes-agent-link`: Hermes agent pairing helpers (mini YAML, config merge, skill snippets) are specific to one external agent; belongs with the agent and tooling cluster.
- `picasso/provenance-xmp-c2pa-disclosure`: AI-generated media provenance (XMP, EXIF, C2PA-shaped sidecar); belongs with the AI and media cluster, not documents.
- `planet-group/discovery-inbox-queue`: Wikipedia topic-gap finder feeding an editorial inbox; editorial vertical. The inbox idea is covered by review-queue-entity-resolution.
- `planet-group/newsletter-compiler`: Editorial weekly newsletter compile with sponsor slots and no ESP; layout is absorbed by email-templates, the compile step is content-specific.
- `rolo/connected-accounts-screen`: Flutter settings screen; mobile track. The protocol and server behaviour live in oauth-connected-accounts; a Flutter screen belongs to the mobile cluster.
- `rolo/contact-channel-deeplink-launcher`: Flutter url_launcher deep links for call, WhatsApp, SMS; mobile cluster.
- `rolo/device-address-book-import`: Flutter flutter_contacts plugin wrapper with platform permissions; mobile cluster.
- `rolo/qr-vcard-mecard-parser`: Flutter QR scanner with vCard and MeCard classification; mobile cluster (the parser logic is small and portable if needed).
- `tcktng/promo-pricing-loyalty-engine`: Ticketing-specific fee, promo, group and loyalty pricing. The reusable arithmetic (allocation, rounding, GST on fees) is in money-core and gst-tax-engine.
- `web-design/woocommerce-ajax-minicart-waitlist`: WordPress and WooCommerce theme PHP; static or WordPress track, not part of the TypeScript or Python frameworks.
- `web-dashboard/places-budgeted-sweep`: Agency prospecting sweep over Google Places; vertical. Its budget and cursor discipline is in social-quota-budgets.
- `web-dashboard/seo-monthly-report-html`: Agency SEO monthly report layout with static SVG charts; vertical. Document mechanics come from pdf-document-templates and pdf-render-chromium.
- `legalflow/external-source-sync-engine`: eCourts provider-chain polling specific to legal case tracking (Surepass and mocks); the chain and mock fallback pattern is covered by integration-kit and ingestion-pipeline.
- `mrko/portfolio-ingest-pipeline`: Agency portfolio URL-to-project ingest tied to screenshot and LLM vendors; vertical. Fetch and extraction come from polite-scraper.

## Gaps: capabilities every new app needs that no repo implements well

- No verified live delivery anywhere: no source repo has sent a real email through SES or Resend, a WhatsApp template, an SMS or a Telegram message under test with real credentials in CI; every channel module needs a documented live acceptance checklist and a sandbox-to-live switch test.
- No shared retry, circuit-breaker and dead-letter primitive: webhook-outbound, notification outbox, email retry and payment reconcile each reimplement a ladder; it should be one job-queue feature (assumed id job-queue) consumed by all.
- No India SMS with DLT compliance (MSG91, Gupshup) and no sender or template registration flow; only Twilio and a generic gateway exist.
- No mobile app push (FCM and APNs for installed apps); only Web Push and wallet-pass APNs exist.
- No inbound email handling (reply parsing, forward-to-create, bounce mailbox) beyond SES and Resend event webhooks.
- No Slack, Discord or Microsoft Teams adapters for alerts and approvals; Telegram is the only chat channel and it is implemented three times.
- No provider-agnostic subscription engine covering Razorpay Subscriptions and Stripe together with dunning emails, proration, tax and invoice PDFs; the Stripe engine is strong, Razorpay subscriptions and mandates are separate and partial.
- No refund, dispute and chargeback workflow or settlement reconciliation against provider settlement reports; only schema (edubuddy) and a partial organiser dispute table (tcktng) exist.
- No tax regime beyond India GST (no VAT, US sales tax, reverse charge, MOSS), and no e-invoicing outside IRP.
- No PDF accessibility (PDF/UA beyond tagged output), PDF/A archival, or digital signature on generated PDFs; Unicode font coverage (Devanagari, Kannada) is only identified as a bug, not solved in any repo.
- No TypeScript OAuth connected-accounts service with reliable token refresh for Google, Notion and Meta; the only complete implementation is Python in content-machine, and rolo's refresh path is broken.
- No TypeScript fake-server kit for providers: content-machine has Python fakes for every network, evntx has sandbox drivers, but nobody has in-process HTTP fakes plus webhook signers for TS tests of Razorpay, Stripe, Meta and Google.
- No local webhook developer tooling (tunnel helper, signed-event replay UI, 'stripe listen' equivalent) so developers test webhooks by hand.
- No third-party spend and quota dashboard: budgets exist per provider (X, enrichment, Places) but nothing aggregates cost, quota and key health across vendors.
- No shared SSRF-safe fetch module: tcktng, isw, harness, cohost and content-machine each built a partial guard; this cluster depends on one (assumed id ssrf-safe-fetch) that the security cluster must deliver.
