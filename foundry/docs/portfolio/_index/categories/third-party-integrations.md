# third-party-integrations  (53 modules in 19 repos)

Each entry: repo / module id, scores, source paths, summary, interface, external deps, what to parameterise.

## harness / idempotency-keys  [platform]  reuse=5 maturity=5 coupling=low effort=S
- name: Idempotency-Key store with fingerprint check
- paths: server/integrations/api/idempotency.ts, server/integrations/store.ts
- summary: Idempotency-Key handling persisted in api_idempotency: 24 h retention, request-fingerprint comparison, 409 while the first request is in flight, 422 when the key is reused with a different body, and an Idempotent-Replayed response header on replay.
- interface: begin(key, fingerprint) returning proceed, replay or conflict; complete(key, response).
- external: node:sqlite
- parameterise: Plug in the store of the new app. GOTCHAS: fingerprint over the canonical JSON body (integrations/canonical.ts), not raw bytes.
- evidence: TESTS: tests/runtime/api-idempotency.test.ts.

## content-machine / provider-adapter-contract  [platform]  reuse=4 maturity=5 coupling=medium effort=M
- name: Provider adapter contract and failure classifier
- paths: tools/lib_publish.py, tools/lib_direct_http.py, tools/lib_direct_sync.py, tools/lib_direct_ids.py, tools/lib_direct_flags.py
- summary: A common shape for every outbound integration: BaseProvider/PublishResult in lib_publish, one HTTP seam (lib_direct_http) with per-host test overrides, mandatory timeouts, and classify_failure_kind that reads status plus the body to return one of auth, permission, forbidden_action, quota, rate_limited, server, bad_request. Only 'auth' means reconnect the channel. error_snippet and safe_exception_text scrub tokens. lib_direct_sync periodically checks connections and looks up in-doubt sends.
- interface: BaseProvider methods (send, find_sent_post, read_status, read_metrics, read_comments, reply, capabilities); lib_direct_http.request(..., transport=) and classify_failure_kind; request() calls requests.<method> by name so tests can patch.
- external: requests, env: ALLOW_TEST_API_BASES, DIRECT_API_BASE_<NAME> (loopback only, tests)
- parameterise: HOSTS table and FAILURE_KINDS vocabulary; capability flags per provider.
- evidence: Tests: test_fake_networks, test_direct_sync, test_direct_ids, test_provider_x, test_provider_meta, test_provider_youtube, test_provider_linkedin. Gotchas: a body-blind '403 means expired' rule used to expire healthy channels; a duplicate-post 403 or a spent quota must never look like a dead token; …

## evntx / webhook-receiver-idempotent  [platform]  reuse=5 maturity=4 coupling=medium effort=M
- name: Provider webhook receiver: signature registry, savepoint handling, dedupe and rate limits
- paths: packages/core/src/webhooks/index.ts, packages/integrations/src/webhooks/index.ts, apps/web/src/server/webhooks.ts, apps/web/src/app/api/v1/webhooks/[provider]/route.ts
- summary: registerWebhookHandler/handleWebhook registry where every handler tries to verify the signature (401 only if none does)
- interface: core/webhooks/index.ts: registerWebhookHandler, webhookProviders, handleWebhook
- external: Redis rate limits, env: RAZORPAY_WEBHOOK_SECRET, env: WHATSAPP_APP_SECRET, env: ZOHO_SIGN_WEBHOOK_SECRET
- parameterise: Provider list and the tenant resolution step (resolve_integration), limits and body cap.
- evidence: webhooks.test.ts in integrations; hardening fixed a fallback to the public sandbox secret and added rate limiting

## evntx / provider-registry-sandbox-pattern  [platform]  reuse=5 maturity=4 coupling=low effort=M
- name: Integration provider registry: interface, offline sandbox, real adapter, injectable fetch and clock
- paths: packages/integrations/src/registry.ts, packages/integrations/src/index.ts, packages/integrations/src/shared/errors.ts, packages/integrations/src/shared/http.ts
- summary: Per integration area an interface, a deterministic offline sandbox and a real HTTP adapter, built from env by createProviders(env, {outboxSink})
- interface: integrations/registry.ts: createProviders(env, {outboxSink}) -> ProviderRegistry
- external: env: MANCH_INTEGRATIONS_MODE, env: the driver vars above, per-provider credentials listed under Integrations
- parameterise: Rename the MANCH_ prefix and the areas; keep the interface+sandbox+adapter+golden fixture shape for every new provider.
- evidence: 168 integrations tests (docs) including golden files; docs/modules/integrations.md

## harness / api-platform-registry-openapi  [platform]  reuse=5 maturity=4 coupling=medium effort=M
- name: Declarative API platform: operation registry, OpenAPI 3.1, RFC 9457 errors, rate-limit headers
- paths: server/integrations/api/registry.ts, server/integrations/api/platform.ts, server/integrations/api/openapi.ts, server/integrations/api/problem.ts, server/integrations/api/headers.ts, server/integrations/api/docsPage.ts, server/integrations/api/catalog.ts, server/integrations/api/dto.ts, server/integrations/api/system.ts, tests/runtime/fixtures/openapi-v1.golden.json
- summary: A public REST surface defined once as a declarative operation registry; from it come the routes, an OpenAPI 3.1 document (checked against a golden file), an offline docs page, RFC 9457 application/problem+json errors (type urn:harness:problem:*), and RateLimit-Policy / RateLimit / Retry-After headers. Keys are scoped per operation.
- interface: registry.ts: declare operations (id, method, path, scopes, zod input/output, handler); platform.ts mounts them; openapi.ts renders the document; problem.ts builds problem+json.
- external: zod 3.25.76, express 5.2.1
- parameterise: Replace the operation catalog (catalog.ts) and the urn prefix; keep registry, openapi generator and problem helpers. GOTCHAS: regenerate the golden file deliberately in the same commit as an API change; the token-priced tool list for MCP is derived from the same registry and has a size budget test.
- evidence: TESTS: tests/runtime/api-registry.test.ts, api-openapi.test.ts, api-problem.test.ts, api-platform.test.ts, api-contract.test.ts, api-restricted-keys.test.ts; golden file tests/runtime/fixtures/openapi-v1.golden.json; tests/runtime/openapi-check.ts. Spec: docs/specs/mcp-api-both-ways.md.

## harness / api-connector-runtime  [platform]  reuse=5 maturity=4 coupling=medium effort=L
- name: API connector runtime with consent policy and templates
- paths: server/integrations/connectors/runtime.ts, server/integrations/connectors/engine.ts, server/brain/connectorPolicy.ts, server/brain/connectorRequest.ts, server/brain/connectorTemplates.ts, server/seed/connectorTemplates.ts
- summary: User-defined connectors to outside HTTP APIs with auth kinds none, bearer, basic, header, query, oauth2_cc and oauth2_refresh. Secrets are stored as connector:<id>:<name>. Policy: GET and HEAD by default, writes and deletes need explicit consent, GraphQL risk is read from the document (mutation or not), size and rate limits, idempotency, and retry only when safe. Templates (2,289 lines) for WordPress REST (Application Passwords), Shopify Admin GraphQL, a Shopify app (client secret and refresh token), Google Analytics, Google Ads, Meta Ads and YouTube. All traffic goes through the NetGate.
- interface: brain/connectorPolicy.ts: judge(request, connector) returning allow, needs-consent or deny with reason (pure); connectors/runtime.ts executes; templates are data.
- external: ssrf-safe-net-gate, secret-store-and-redactor, vendor APIs (WordPress, Shopify, Google, Meta, YouTube)
- parameterise: Keep policy and runtime; swap template catalog per app. GOTCHAS: templates were verified only against fakes, so mark vendor fields unverified; OAuth refresh tokens must be written back to the secret store atomically.
- evidence: TESTS: tests/runtime/connectors.test.ts, connector-routes.test.ts, connector-templates.test.ts, connector-upload.test.ts, connector-marketing.test.ts, connector-youtube.test.ts, connector-workflows.test.ts, tests/brain/connector-policy.test.ts, connector-request.test.ts, connector-templates.test.ts…

## harness / mcp-client-hub  [platform]  reuse=5 maturity=4 coupling=medium effort=L
- name: MCP client hub with approval-by-hash, safety scan and tool selection
- paths: server/integrations/mcp/hub.ts, server/integrations/mcp/client.ts, server/integrations/mcp/wire.ts, server/integrations/mcp/catalog.ts, server/integrations/mcp/sse.ts, server/brain/mcpSafety.ts, server/brain/toolSelect.ts, server/engine/toolHost.ts
- summary: Client for external MCP servers over stdio and HTTP/SSE speaking both the 2025 protocol family (initialize) and the 2026-07-28 era (server/discover). No-model health check, hash-based approval of every tool definition (a changed definition needs re-approval: rug-pull protection), a safety scan of tool descriptions, top-K tool selection by intent, a test console, and masked, size-capped structuredContent.
- interface: hub.ts: connect, list tools, approve, call; wire.ts holds the JSON-RPC framing; mcpSafety.ts scans definitions (pure).
- external: node:child_process, ssrf-safe-net-gate, secret-store-and-redactor
- parameterise: Keep as is. GOTCHAS: the hub once reopened a dropped connection and re-sent a write call, which could do the change twice (fix: reopen only for reads); structuredContent once reached the screen unmasked and unbounded.
- evidence: TESTS: tests/runtime/mcp-hub.test.ts, mcp-wire.test.ts, mcp-routes.test.ts, tool-selection.test.ts, tests/brain/mcp-safety.test.ts, tool-select.test.ts, tool-planner.test.ts. Fakes: fake-mcp-http and fake-mcp-stdio fixtures.

## picasso / byok-credential-vault  [platform]  reuse=4 maturity=5 coupling=medium effort=L
- name: BYOK provider credential vault with health halting
- paths: src/lib/credentials/store.ts, src/lib/credentials/resolve.ts, src/lib/credentials/health.ts, src/lib/credentials/leak-guard.ts, src/lib/credentials/index.ts, src/lib/db/schema/providers.ts
- summary: Customers bring their own provider keys. provider_credentials stores envelope-encrypted bytea plus a masked 4-char suffix, health and haltedAt. withCredential is the only decrypt path (architecture rule 3) ...
- interface: addCredential(tx, input), listCredentials, getCredentialSummary, removeCredential, markHealth; withCredential(...) (the only decrypt path) ...
- external: envelope-encryption-kms, tenant-rls-scoped-db, audit-log, kill-switch-flags, provider_credentials table
- parameterise: Provider id enum to config; alert channel; step-up requirement (assertCredentialAuthority) wiring to your auth module.
- evidence: tests/unit/security/credentials.test.ts, redaction.test.ts, DB-backed credential tests; architecture rules 3 and 3b.

## harness / mcp-server-control-surface  [platform]  reuse=4 maturity=4 coupling=medium effort=L
- name: MCP server and REST mirror for remote control
- paths: server/mcp.ts, server/control/mcpRpc.ts, server/control/tools.ts, server/control/rest.ts, server/control/plane.ts, server/control/service.ts, server/control/events.ts, server/control/routes.ts
- summary: Exposes the app to outside agents as an MCP server (dedicated listener 127.0.0.1:4319 serving only /mcp and /control/v1/*) and as the same operations over REST. The tool list is token-priced and size-budgeted by a test; every call goes through key scopes, rate limits and the audit log; events can be subscribed.
- interface: tools.ts: the tool catalog with zod schemas; mcpRpc.ts: JSON-RPC handler; rest.ts: mirror routes.
- external: scoped-api-keys-and-grants, hash-chained-audit-log, rate-limit-and-lockout
- parameterise: Replace the tool catalog. GOTCHAS: keep a test that fails if the tool list grows past its token budget; human-only choices must be refused for remote keys.
- evidence: TESTS: tests/runtime/control-mcp.test.ts, mcp.test.ts, control-service.test.ts, control-events.test.ts, control-sdk.test.ts, control-http.ts helper.

## isw / signed-write-api-and-public-read-api  [platform]  reuse=4 maturity=4 coupling=medium effort=M
- name: HMAC-signed server-to-server write API plus cached public read API
- paths: apps/web/lib/api/public-api-auth.ts, apps/web/lib/api/request-body.ts, apps/web/lib/api/signed-read.ts, apps/web/lib/api/ttl-cache.ts, apps/web/lib/api/public-cache.ts, apps/web/lib/api/api-key-scopes.ts, apps/web/lib/api/edition-visibility.ts, apps/web/lib/api/public-metrics.ts, apps/web/lib/api/write-validation.ts, apps/web/app/api/v1, apps/web/app/api/public/v1, packages/db/prisma/schema.prisma (ApiKey, IdempotencyKey), apps/site/src/lib/isw-api.ts, apps/site/src/lib/isw-write.ts
- summary: Write API /api/v1/* with x-api-key (hashed, scoped ApiKey), x-signature (hex HMAC-SHA256 of the raw body) and x-idempotency-key (same key and different body gives 409, in progress gives 425), 64 KB body cap (256 KB for webhooks), per-key rate limit, IP ceiling and failed-auth bucket. Read API /api/public/v1/* is unauthenticated, ETag and Cache-Control cached, with a visibility rule and a metrics allowlist, plus a /sync change-stamp endpoint. The public site consumes it through a zod-typed client.
- interface: authenticatePublicApi(request) returning key, scopes and parsed body; idempotency wrapper; signedRead helper; ttl-cache; route handlers under /api/v1 and /api/public/v1.
- external: PUBLIC_API_HMAC_SECRET, ISW_API_URL, ISW_API_KEY, ISW_API_HMAC_SECRET, ISW_PUBLIC_READ_KEY, PUBLIC_API_FANOUT_CONCURRENCY, PUBLIC_READ_CACHE_TTL_SECONDS, SITE_REVALIDATE_URL, SITE_REVALIDATE_SECRET
- parameterise: Make the scope list, visibility rule and metrics allowlist registries; lift the HMAC and idempotency pieces into a package; scope idempotency keys per API key (currently global).
- evidence: public-api-correctness, public-api-hardening, public-api-idempotency, public-api-visibility, public-read-rate-limit and webhook-body-cap specs; apps/site e2e (sync.spec.ts, writes.spec.ts) against a mock API; ADR 0010 (visibility and allowlist) and 0011 (memberships verify payment with the gateway).

## isw / outbound-webhooks-ssrf-guard  [platform]  reuse=4 maturity=4 coupling=low effort=M
- name: Outbound webhooks with HMAC signing, retry schedule and SSRF-safe POST
- paths: apps/web/lib/webhooks.ts, apps/web/lib/outbound-url.ts, apps/web/lib/actions/webhooks.ts, apps/web/lib/queries/webhooks.ts, apps/web/app/(dashboard)/admin/webhooks, apps/web/components/admin/webhooks-client.tsx, apps/web/app/api/internal/retry-webhooks, packages/db/prisma/schema.prisma (WebhookEndpoint, WebhookDelivery)
- summary: Endpoints subscribe to event types; each delivery is signed X-ISW-Signature: sha256=..., carries X-ISW-Delivery, retries at 1 min, 5 min, 30 min and 2 hr (5 attempts), and can be replayed from the admin UI. safePost enforces https only in production, blocks private, link-local and metadata addresses, checks DNS at connect time and refuses redirects. WEBHOOK_ALLOW_PRIVATE_URLS is the explicit override.
- interface: signWebhookPayload(payloadJson, secret), deliverWebhook(...), replayWebhookDelivery(deliveryId), retryFailedDeliveries({ limit }), WEBHOOK_BACKOFF_MINUTES [1,5,30,120], outboundUrlProblem(url, policy), ipProblem(address, strict), safePost(...); retry job /api/internal/retry-webhooks; admin UI.
- external: WEBHOOK_ALLOW_PRIVATE_URLS, Node dns and net
- parameterise: Event type registry as config; secret storage hashed or encrypted; make the retry schedule configurable.
- evidence: webhook-delivery.spec.ts, webhook-signatures.spec.ts, webhook-created-events.spec.ts and the playwright.webhooks.config.ts project; documented in docs/runbook.md. Health engine has a webhook check.

## web-dashboard / webhook-ingress-guard  [platform]  reuse=4 maturity=4 coupling=medium effort=S
- name: Provider webhook ingress guard
- paths: server.js, src/inbound.js
- summary: The /api/webhooks router is mounted before the JSON parser: shared secret in path or header per provider (AiSensy, Brevo), per-IP rate limit, failure lockout, global verified ceiling, express.raw only after the secret check, 404 for every failure with no echo; inbound.js parses delivery and reply events and applies opt-outs.
- interface: Routes under /api/webhooks (see server.js around lines 7540-7710); inbound: PROVIDERS, read, apply, matchLead, appendNote
- external: AISENSY_WEBHOOK_SECRET, BREVO_WEBHOOK_SECRET, WEBHOOK_MAX_PER_MINUTE, WEBHOOK_GLOBAL_MAX_PER_MINUTE
- parameterise: Provider table; the guard sequence is generic but currently lives inline in server.js and must be lifted into a router factory.
- evidence: About 4 smoke titles on webhooks; log redaction of the secret path is in logPath.js.

## web-dashboard / google-service-account-client  [platform]  reuse=4 maturity=4 coupling=low effort=M
- name: Google service-account client with GA4 and Search Console
- paths: src/collectors/google.js, src/collectors/provision.js, src/googleLink.js
- summary: Dependency-free service-account JWT signing with node:crypto, domain-wide delegation impersonation, separate read and provision scopes, Retry-After aware retries, GA4 Data API reports, Search Console queries, GA4 and Search Console provisioning, and name-match suggestions that require confirmation before linking a property.
- interface: getAccessToken, parseServiceAccount, searchAnalytics, registrableHost; provision and link helpers
- external: GOOGLE_SERVICE_ACCOUNT_JSON, GOOGLE_IMPERSONATE_SUBJECT, GOOGLE_TOKEN_URL, GOOGLE_ANALYTICS_API, GOOGLE_SEARCH_API, GOOGLE_ADMIN_API, GOOGLE_VERIFY_API
- parameterise: Scopes and report definitions; base URLs are guarded by util.googleApiBase (loopback or googleapis.com only).
- evidence: About 33 smoke titles mention Google or GA4; stand-in servers exist for the suite.

## getfit / whatsapp-sms-gateway-transport  [platform]  reuse=5 maturity=3 coupling=low effort=S
- name: WhatsApp/SMS gateway transport with transactional-only guard
- paths: src/server/auth/gateway.ts, src/server/auth/transport.ts, src/server/auth/gateway.test.ts
- summary: Contract: POST {channel, to, text, category:'transactional'} with a Bearer token, 8 second timeout, redirect:'error' and https-or-loopback-only URLs. transport.ts tries WhatsApp then SMS, accepts only the transactional category and runs the outbound guardrail. deliverStaffText is reused for the owner's morning summary.
- interface: gateway.ts send({channel,to,text,category}); transport.ts deliverStaffText
- external: WHATSAPP_GATEWAY_URL, WHATSAPP_GATEWAY_TOKEN, SMS_GATEWAY_URL, SMS_GATEWAY_TOKEN
- parameterise: Gateway wire format (own operator service) and the category set.
- evidence: gateway.test.ts; no real gateway has been connected in this repo.

## clinicos / tenant-integration-credentials  [platform]  reuse=4 maturity=3 coupling=low effort=S
- name: Tenant integration credential settings
- paths: backend/src/routes/settings.js
- summary: Stores provider config JSONB per tenant, masks secrets on read (first 4 and last 4) and keeps the stored secret when the client resubmits the masked placeholder.
- interface: GET/PUT /api/settings/whatsapp and /api/settings/billing.
- external: 
- parameterise: Encrypt at rest, per-provider schema, rotation.
- evidence: In production; secrets stored in plaintext JSONB; placeholder detection is string-based; no tests.

## cohost / ical-sync-engine  [platform]  reuse=3 maturity=4 coupling=medium effort=L
- name: iCal two-way sync engine with a fake-DB test harness
- paths: lib/ical, app/api/cron/calendar-sync/route.ts, app/api/ical, app/api/calendar-feeds, tests/unit/ical-sync-engine, tests/unit/ical-sync-engine.test.ts
- summary: Linear, bounded RFC 5545 parser (parse.ts), pure change planner (plan.ts planFeedChanges), DB-facing sync (sync.ts) with a per-feed lease, cron round-robin, caps (1,500 events per feed, 10 feeds per property, 50 per host), export feed with a secret ical_token, cancelled_by = 'sync' revive rules and a 90-minute empty-feed confirmation.
- interface: parse, planFeedChanges, sync entry points, generate (export feed), registerFeed/activateFeed, isFeedDue/fairOrder, runPool.
- external: env INTERNAL_SYNC_SECRET, lib/net/safe-fetch.ts, OTA iCal feeds (Airbnb, Booking.com, VRBO, Google, MakeMyTrip)
- parameterise: Entity mapping (bookings, properties, calendar_feeds), caps, stale thresholds.
- evidence: About 20 ical-* test files including the sync-engine harness (fake-db.ts, loader.mjs ESM resolve hooks, stubs.ts).

## content-machine / network-quota-budget-counters  [platform]  reuse=3 maturity=4 coupling=low effort=S
- name: Per-network quota and budget counters
- paths: tools/lib_direct_budget.py, tools/db.py
- summary: spend(channel_id, kind, amount, limit=...) atomically counts a metered call against the network's own day: midnight Pacific for YouTube, UTC for X and LinkedIn (X also a UTC calendar-month dollar kind), a rolling 24h in hour buckets for Meta. When over budget nothing is added and the reset moment is returned. A spent budget pauses that call type for that channel and never blocks posting. Table direct_usage PK (channel_id, day, kind).
- interface: spend(), LIMITS defaults, db.spend_direct_usage.
- external: zoneinfo, env: X_MONTHLY_BUDGET_USD, X_DAILY_READ_BUDGET_USD
- parameterise: LIMITS table and the network-day rules.
- evidence: Tests: no test file named for it (covered indirectly by comments/metrics sync tests; not verified). Gotchas: the 'day' differs by network, so a single UTC day counter would mis-budget YouTube and Meta.

## content-machine / direct-network-providers  [platform]  reuse=3 maturity=4 coupling=medium effort=L
- name: Direct social network providers (LinkedIn, X, Meta, YouTube)
- paths: tools/lib_provider_linkedin.py, tools/lib_provider_x.py, tools/lib_provider_meta.py, tools/lib_provider_youtube.py, tools/lib_metrics_meta.py, tools/lib_metrics_x.py, tools/lib_metrics_youtube.py, tools/lib_youtube.py, tools/fake_x.py, tools/fake_meta.py, tools/fake_google.py, tools/fake_linkedin.py
- summary: Four providers behind the adapter contract. LinkedIn profile: post only (text, image, multi-image, PDF carousel), 150 calls/member/day, a 201 without x-restli-id is Unconfirmed, no numbers or comments. X: OAuth2 PKCE with pay-per-use cost modelling. Meta: Facebook Page and Instagram via Graph v25.0 and Facebook Login for Business. YouTube: resumable upload plus Data/Analytics/Reporting APIs, 100 uploads/day counter.
- interface: Each module exposes a provider class implementing the contract plus capabilities(); readers register through lib_direct_metrics.register_reader.
- external: env: LINKEDIN_API_VERSION (default 202608), X_MONTHLY_BUDGET_USD, X_DAILY_READ_BUDGET_USD, X_MENTION_NAMES, META_GRAPH_VERSION, YOUTUBE_CLIENT_ID, YOUTUBE_CLIENT_SECRET
- parameterise: Version and scope constants; the budgets; which capabilities to enable.
- evidence: Tests: test_provider_linkedin, test_provider_x, test_provider_meta, test_provider_youtube, test_metrics_meta, test_metrics_x, test_metrics_youtube, test_x_threads, test_comments_x. Gotchas: unverified items in docs/plans/direct-connections-brief.md Appendix B (YouTube may force direct uploads priva…

## content-machine / postiz-client  [platform]  reuse=3 maturity=4 coupling=medium effort=M
- name: Postiz scheduler client and sync
- paths: tools/lib_postiz.py, tools/lib_postiz_sync.py, tools/api_postiz.py, tools/fake_postiz.py
- summary: Speaks the public HTTP API of a self-hosted Postiz instance (holds OAuth for ~40 networks). Publishing is asynchronous so the permalink is read back later; analytics arrive as labels, not fields, and are mapped by an in-repo table with unmapped labels returned verbatim; a metric not measured is absent, never zero. A periodic sync reads results and metrics.
- interface: create_post, listing and analytics calls, sync loop, REST settings router, fake_postiz with fault switches (unauthorized, drop_after_create, hang_after_create...).
- external: env: POSTIZ_URL, POSTIZ_API_KEY, POSTIZ_ALLOW_PRIVATE_URL, POSTIZ_RELEASE_ATTEMPTS, POSTIZ_RELEASE_INTERVAL, POSTIZ_SYNC_SECONDS, requests
- parameterise: The label-to-field mapping table; base URL and key.
- evidence: Tests: test_postiz, test_postiz_api, test_postiz_regressions, test_postiz_route, test_postiz_ssrf, test_w4_final_postiz. Gotchas: the label mapping is the part most likely to drift when Postiz updates; Postiz is AGPL-3.0 so only its API is used, nothing is vendored.

## evntx / accounting-sync-tally-zoho-bridge  [platform]  reuse=3 maturity=4 coupling=high effort=L
- name: Accounting sync: voucher mapping, Tally XML, Zoho Books and the Tally Bridge agent
- paths: packages/core/src/sync, packages/integrations/src/accounting, apps/bridge/src, apps/bridge/test/bridge.e2e.test.ts
- summary: Ledger entries map to vouchers; Tally XML builders and a Zoho Books adapter push through sync jobs
- interface: core/sync/service.ts: generateSyncJobs, renderVouchers, tallyXmlFor, retrySyncJobs, markSyncManual, acknowledge
- external: env: MANCH_BRIDGE_SERVER, env: MANCH_BRIDGE_TOKEN, env: TALLY_URL (bridge agent), Zoho Books credentials are stored per tenant through connectIntegration (admin/integrations.ts), OAuth helper in integrations/shared/zoho-oauth.ts
- parameterise: Voucher mapping and ledger-to-account mapping
- evidence: sync.test.ts, sync-zoho.test.ts, sync-invoicing.test.ts, sync-payouts.test.ts

## expenseflow / google-sheets-service-account-client  [platform]  reuse=4 maturity=3 coupling=low effort=S
- name: gspread service-account worksheet helper (file path or inline JSON)
- paths: tools/sheets_sync.py
- summary: _get_worksheet(name) authorises with a service account given as a file path or an inline JSON string, opens the spreadsheet by key and creates the tab if missing; returns None on any failure.
- interface: _get_worksheet(name='Expenses') -> gspread.Worksheet / None. sheets_sync.py lines 15-52.
- external: gspread==6.1.2, google-auth==2.35.0, env: GOOGLE_SHEETS_ID, GOOGLE_SERVICE_ACCOUNT_JSON
- parameterise: Narrow scope to spreadsheets only; cache the client; typed errors instead of None; tab schema config.
- evidence: Used on every sync; inline-JSON support exists because PaaS hosts have no persistent files; no tests; requests broad drive and legacy feeds scopes.

## getfit / payment-rail-adapter  [platform]  reuse=4 maturity=3 coupling=medium effort=M
- name: Payment rail interface plus Razorpay adapter with simulated aggregator
- paths: src/modules/payments/rail.ts, src/modules/payments/razorpay.ts, src/modules/payments/stub.ts, src/modules/payments/rail.test.ts, src/modules/payments/razorpay.test.ts
- summary: PaymentRail interface (createMandate, verifyMandate, revokeMandate, executeDebit, refund, synchronous parseWebhook) with a closed RailFailureReason set mapped to retry/stop/requeue dispositions; RailUnreachableError means requeue, not dunning. The Razorpay adapter takes an injected transport, honours idempotency keys in a simulated aggregator, maps NACH return codes and verifies HMAC webhooks with event-id dedupe.
- interface: PaymentRail, railRegistry, RailFailureReason disposition map, RailUnreachableError, createRazorpayRail(transport)
- external: no runtime package; credentials not wired (no Razorpay env var exists in the repo)
- parameterise: Replace mandate vocabulary with generic subscription/charge nouns; add a webhook route and a real transport.
- evidence: 62 payments tests across rail, razorpay, queue and billingRun. There is no webhook HTTP route and no live credentials in the repo, so the live path is untested.

## harness / hermes-agent-link  [platform]  reuse=3 maturity=4 coupling=medium effort=M
- name: Agent-link pairing helpers (dependency-free YAML reader, safe config merge)
- paths: server/control/miniYaml.ts, server/control/hermesConfigMerge.ts, server/control/hermes.ts, server/control/hermesDetect.ts, server/control/hermesSkill.ts, server/control/hermesSnippets.ts, server/control/routesHermes.ts
- summary: Links a local agent runtime (Hermes) to the app: detect an install, merge configuration with a backup, read-back verification and restore, write the real webhook secret, and run a negative test that forged and placeholder-signed events get 401. miniYaml.ts is a dependency-free YAML reader. The generic parts (miniYaml, config merge with backup and restore) are reusable; the rest is Hermes-specific.
- interface: miniYaml: parse(text); hermesConfigMerge: merge(existing, patch) with backup, readback and restore.
- external: env HERMES_HOME, env HERMES_BIN
- parameterise: Extract miniYaml and the merge-with-restore pattern into a generic 'edit another tool's config safely' module. GOTCHAS: Hermes does not expand ${VAR} in a webhook route secret and would silently accept the literal placeholder; always run a negative signature test after pairing.
- evidence: TESTS: tests/runtime/control-hermes-merge.test.ts, control-hermes-apply.test.ts, control-hermes-checks.test.ts, control-hermes-detect.test.ts, control-hermes-delivery.test.ts, control-hermes-poller.test.ts, control-hermes-probe.test.ts, control-hermes-routes.test.ts, control-hermes-skill.test.ts. F…

## harness / picture-finder  [platform]  reuse=3 maturity=4 coupling=medium effort=M
- name: Picture finder across open image sources
- paths: server/pictures/sources.ts, server/pictures, server/engine/pictureRefs.ts, server/brain/pictures.ts
- summary: Finds licence-clear pictures from Wikipedia, Wikimedia Commons, Wikidata, Openverse, Simple Icons, a company's own site, and optionally Google PSE or Pexels keys, with attribution kept per image.
- interface: findPictures(query, options) returning candidates with licence and attribution.
- external: Wikimedia APIs, Openverse, optional Google PSE key, Pexels key
- parameterise: Make source list pluggable. GOTCHAS: all fetches pass through the NetGate; keep attribution with the file.
- evidence: TESTS: tests/runtime/pictures.test.ts, pictures-fetch.test.ts, image-attribution.test.ts, tests/brain/pictures.test.ts, real-pictures.test.ts.

## nitksaa / ses-sns-webhook-ingest  [platform]  reuse=3 maturity=4 coupling=low effort=M
- name: SES via SNS webhook ingest with signature verification and idempotent events
- paths: src/lib/outreach/sns.ts, src/lib/outreach/events.ts, src/app/api/webhooks/ses/route.ts, src/db/schema/outreach.ts
- summary: Pure SNS signature verifier (canonical string per message type, cert URL must be https sns.<region>.amazonaws.com .pem, RSA-SHA1/SHA256, 1-hour replay window, cert cache of 8) plus the lesson that a valid Amazon signature does not prove OUR topic sent it, so TopicArn must equal SES_TOPIC_ARN and the route refuses SNS traffic with 403 when EMAIL_DRIVER=ses and the ARN is unset. SubscriptionConfirmation follows only trusted URLs with redirect:'error'. email_event.dedupe_key unique index makes redelivery idempotent (200 for duplicates, 500 so SNS retries).
- interface: POST /api/webhooks/ses; verifySnsMessage, configuredTopicArn, confirmSubscription; email_event insert with dedupe_key.
- external: SES_WEBHOOK_SECRET, SES_TOPIC_ARN, EMAIL_DRIVER
- parameterise: SES_TOPIC_ARN is read straight from process.env in sns.ts and is missing from the zod schema; move it in.
- evidence: tests/unit/outreach (sns and events tests); AUDIT D-series on topic ARN.

## nitksaa / enrichment-waterfall-ledger  [platform]  reuse=3 maturity=4 coupling=medium effort=L
- name: Paid enrichment waterfall with cost ledger, monthly cap and provider interface
- paths: src/lib/enrichment/providers/types.ts, src/lib/enrichment/providers/apollo.ts, src/lib/enrichment/providers/pdl.ts, src/lib/enrichment/providers/lusha.ts, src/lib/enrichment/waterfall.ts, src/lib/enrichment/ledger.ts, src/lib/enrichment/spend.ts, src/lib/enrichment/pricing.ts, src/lib/enrichment/pilot.ts, src/lib/enrichment/batch.ts, src/lib/enrichment/runs.ts, src/lib/enrichment/alerts.ts, src/lib/enrichment/jobs.ts, src/server/actions/enrichment.ts
- summary: Provider interface with outcomes hit/miss/unavailable/error and normalised confidence; waterfall runs providers in a settings-defined order, short-circuits when a verified email within the recency window exists, checks the monthly USD cap before every paid call and writes every attempt including misses through a single ledger writer; kill switch enrichment_enabled default OFF; cost per verified contact computed from the ledger.
- interface: EnrichmentProvider {id, availability(), lookup()}, runWaterfall, ledger insert, spend summary.
- external: APOLLO_API_KEY, PDL_API_KEY, LUSHA_API_KEY, enrichment_enabled, enrichment_monthly_cap_usd, enrichment_acceptance_threshold, enrichment_recency_months, enrichment_provider_order
- parameterise: Provider list and the 'verified contact' definition are alumni-specific; the cap-before-every-call plus ledger-every-attempt discipline is the portable part.
- evidence: tests/unit/enrichment (6 files). AUDIT D20: the phase gate was green on an empty pilot (guard on spendUsd===0).

## nitksaa / contact-verification-contract  [platform]  reuse=3 maturity=4 coupling=medium effort=M
- name: Contact verification contract (email and phone) with status that only verification can set
- paths: src/lib/verification/types.ts, src/lib/verification/email.ts, src/lib/verification/phone.ts, src/lib/verification/index.ts
- summary: EmailVerifier (NeverBounce, ZeroBounce) and PhoneValidator (Twilio Lookup) interfaces returning vendor-neutral verdicts (deliverable/undeliverable/inconclusive) with cost; rule that unverified is the only status a new address may be written with, valid is reachable only through nextStatus(), and nothing ever deletes a contact point (a failed address becomes evidence).
- interface: EmailVerifier.check(address, signal), PhoneValidator.lookup(number, defaultCountry, signal), nextStatus().
- external: NEVERBOUNCE_API_KEY, ZEROBOUNCE_API_KEY, TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN
- parameterise: Provider set; contact_point status enum is in src/db/schema/roster.ts.
- evidence: tests/unit/enrichment and tests/unit/adapters; D2 'sendable if ANY row valid' bug fixed.

## picasso / api-route-helpers-and-webhook-tokens  [platform]  reuse=4 maturity=3 coupling=medium effort=S
- name: API error mapping, JSON helpers, HMAC capability tokens, inbound webhook route
- paths: src/app/api/_lib/http.ts, src/app/api/_lib/webhook-token.ts, src/app/api/webhooks/providers/[provider]/route.ts, src/app/api/jobs/[jobId]/cancel/route.ts
- summary: apiOk / apiError / apiErrorFrom map typed domain errors (security, budget, provenance, storage) to HTTP; unknown errors return a generic 500 string. readJson and invalidInput(zod) ...
- interface: apiError(...), apiOk(body, init), apiErrorFrom(err, ...), invalidInput(zodError, what), searchParamsOf(request), readJson(request, ...), NO_STORE ...
- external: AUTH_SECRET, zod
- parameterise: Claim fields; error-class to status mapping; separate secret for webhook tokens instead of reusing AUTH_SECRET.
- evidence: Used by every route handler and by the provider webhook path (settle exactly once, 200 on redelivery) ...

## planet-group / wikimedia-grounding-clients  [platform]  reuse=4 maturity=3 coupling=low effort=S
- name: Key-less Wikipedia, Wikidata and Commons API clients
- paths: tools/draft.mjs (fetchWikiResearch), tools/discover.mjs, tools/media.mjs (lookupWikidataPhoto, searchCommonsPhoto), apps/dashboard/src/app/api/cities/[id]/media/route.ts (search)
- summary: Wikipedia opensearch plus REST page summary (extract, wikibase_item, URL); Wikipedia list=search; Wikidata wbgetclaims P18 then Commons imageinfo (url, mime, size, extmetadata Artist and LicenseShortName, descriptionurl, thumburl at 900-1200 px); Commons generator=search namespace 6. All send a descriptive User-Agent with the repo URL, use AbortController timeouts (5-12 s) and degrade to null on error. Gotchas: Four copy-pasted implementations instead of one client. No caching, retry or Retry-After handling. Wikipedia text is CC BY-SA and is fed to the LLM as grounding with only a 'Wikipedia …
- interface: fetchWikiResearch(query) -> {title, extract, wikidata, url} / null; lookupWikidataPhoto(id); searchCommonsPhoto(q, minWidth).
- external: Wikipedia REST and Action APIs, Wikidata API, Wikimedia Commons API, no keys
- parameterise: One typed client with caching and backoff; configurable language/project; an attribution helper.
- evidence: Manifests record real Commons hits for six tenants. Tests: none

## web-dashboard / domain-expiry-rdap-registrars  [platform]  reuse=3 maturity=4 coupling=low effort=M
- name: Domain expiry via RDAP with registrar APIs
- paths: src/collectors/domains.js
- summary: Keyless RDAP expiry lookup via rdap.org, plus GoDaddy and Namecheap API adapters, registrableDomain helper, and a daily schedule.
- interface: Collector functions and registrableDomain
- external: GODADDY_KEY, GODADDY_SECRET, NAMECHEAP_USER, NAMECHEAP_KEY, DOMAIN_INTERVAL_HOURS, rdap.org
- parameterise: Registrar credential groups.
- evidence: Covered through the domain issue tests; only header and exports read.

## web-dashboard / dns-txt-only-writer  [platform]  reuse=3 maturity=4 coupling=medium effort=M
- name: DNS TXT-only registrar writer
- paths: src/dnsWrite.js, src/collectors/whmDns.js
- summary: Writes only TXT records through GoDaddy PATCH or Hostinger PUT (overwrite:false), a one-entry allowlist re-checked before every send and again on the wire payload, Namecheap refused because its API replaces the whole zone.
- interface: writeTxtRecord, adapterFor, chooseRegistrar, writableRegistrars, assertWritableType, assertPayloadIsTxtOnly, assertWireIsTxtOnly, DnsWriteRefused
- external: GODADDY_KEY, GODADDY_SECRET, HOSTINGER_TOKEN
- parameterise: Allowed record type and adapters.
- evidence: About 21 smoke titles mention dns or TXT.

## evntx / esign-providers  [platform]  reuse=3 maturity=3 coupling=medium effort=M
- name: E-signature providers (Zoho Sign, DocuSign) with sandbox and callback handling
- paths: packages/integrations/src/esign, packages/core/src/portal/esign.ts, apps/worker/src/portal-jobs.ts, packages/integrations/src/shared/zoho-oauth.ts
- summary: ESignProvider interface with Zoho Sign and DocuSign adapters and an offline sandbox; esign.run job sends documents for signature and webhook callbacks record the signed artefact
- interface: integrations/esign/types.ts: ESignProvider.createRequest, getStatus, downloadSigned, cancel, parseWebhook
- external: env: ZOHO_SIGN_CLIENT_ID, env: ZOHO_SIGN_CLIENT_SECRET, env: ZOHO_SIGN_REFRESH_TOKEN, env: ZOHO_SIGN_WEBHOOK_SECRET
- parameterise: Document types and signer roles.
- evidence: Provider tests with fetch mocks; docs/modules/integrations.md; not verified live.

## evntx / kyc-verification-pan-gstin-penny-drop  [platform]  reuse=3 maturity=3 coupling=medium effort=S
- name: Identity and bank verification providers (PAN, GSTIN, penny-drop) with sandbox
- paths: packages/integrations/src/verification/index.ts, packages/core/src/verification, apps/web/src/server/routers/verification.ts, apps/web/src/components/verification
- summary: VerificationProvider (Cashfree verification APIs or sandbox) for PAN, GSTIN and bank penny-drop checks, recorded as party_verification evidence rows (append-only) and surfaced as badges
- interface: integrations/verification: VerificationProvider, SandboxVerificationProvider, CashfreeVerificationProvider
- external: env: CASHFREE_VERIFICATION_CLIENT_ID, env: CASHFREE_VERIFICATION_CLIENT_SECRET, env: VERIFICATION_DRIVER, feature flags verification_live and bank_verification
- parameterise: Swap in the new market's KYC provider; keep evidence row plus badge pattern.
- evidence: providers.test.ts; docs/modules/hardening.md; not verified live.

## expenseflow / sheets-durable-replica  [platform]  reuse=3 maturity=3 coupling=medium effort=M
- name: Google Sheets as durable replica with restore on cold start
- paths: tools/sheets_sync.py, tools/test_sheets.py
- summary: Periodic one-way mirror of expenses, users and settings into Sheets tabs and a restore routine that rebuilds an empty SQLite database from them, so zero-cost ephemeral hosting behaves as persistent; includes receipt-id recovery learned from a data-corruption bug.
- interface: sync_to_sheets() -> bool; restore_from_sheets() -> bool; sync_users_to_sheets(); sync_settings_to_sheets(); HEADERS (20 columns). sheets_sync.py lines 20-25, 55-324.
- external: gspread==6.1.2, google-auth==2.35.0, env: GOOGLE_SHEETS_ID, GOOGLE_SERVICE_ACCOUNT_JSON, DATABASE_PATH, WEBAPP_URL
- parameterise: Table-to-tab column map as config; per-table registry; atomic replace via scratch tab or ranged update; RAW input for untrusted text; checksum and updated_at; run lock; sync on write and on shutdown; include access_requests.
- evidence: HEAD commit fixes sync/restore file-id corruption (proves live use); no automated tests (test_sheets.py is a manual smoke script); clear-then-append is non-atomic; USER_ENTERED allows formula injection; round trip is lossy; 5,000 row cap; access_requests not backed up.

## getfit / tally-einvoice-export  [platform]  reuse=3 maturity=3 coupling=medium effort=M
- name: Tally voucher export and GST e-invoice (IRP) payload builder
- paths: src/modules/billing/tally.ts, src/modules/billing/einvoice.ts, src/modules/billing/tally.test.ts, src/modules/billing/einvoice.test.ts
- summary: Builds Tally XML and CSV vouchers (negative amount = debit, so negative credit notes need no special case) and an IRP-shaped e-invoice JSON payload. No network call is made; the 5 crore turnover threshold and the 16-character document-number cap are assumptions in code.
- interface: tally.ts voucher builders; einvoice.ts payload builder
- external: 
- parameterise: Ledger names, voucher types, threshold, document-number rule; add IRP submission and signed-QR handling separately.
- evidence: Unit tests exist; payload never submitted to a real IRP.

## mrko / postiz-social-scheduler-client  [platform]  reuse=3 maturity=3 coupling=medium effort=M
- name: Postiz social scheduling proxy, planner UI and webhook
- paths: agency-os/src/app/api/postiz, agency-os/src/app/api/webhooks/postiz/route.ts, agency-os/src/app/(dashboard)/dashboard/calendar/plan/page.tsx, agency-os/src/app/(dashboard)/dashboard/calendar/page.tsx
- summary: Proxy routes (test, integrations, posts, schedule) to a user-supplied Postiz URL with raw Authorization header, content planner UI, and an unsigned inbound webhook; credentials live in browser localStorage.
- interface: POST /api/postiz/{test,integrations,posts,schedule} with url and apiKey; POST /api/webhooks/postiz.
- external: Postiz REST API, browser localStorage key postiz-config
- parameterise: Server-side credentials per agency, base-URL allowlist, webhook signature, auth on all routes.
- evidence: Encodes Postiz quirks (no Bearer prefix, __type required); unauthenticated SSRF-capable proxy; webhook targets a missing crm_deliverables.postiz_id column.

## mrko / notion-sync-adapter  [platform]  reuse=3 maturity=3 coupling=medium effort=M
- name: Notion-backed data layer with env-first runtime config
- paths: agency-os/src/lib/notion.ts, agency-os/src/lib/notion-config.ts, agency-os/src/lib/data.ts, agency-os/src/app/api/notion
- summary: Maps Notion databases to clients, team, deliverables and users; config reads env first then a git-ignored .notion-config.json (disabled on serverless); data.ts falls back to mock data.
- interface: getNotionConfig, isNotionConfigured, saveNotionConfig, clearNotionConfig; getClients, getTeamMembers, getDashboardStats; /api/notion/{setup,sync,test}.
- external: @notionhq/client@2.3.0, NOTION_API_KEY, NOTION_CLIENTS_DB, NOTION_TEAM_DB, NOTION_DELIVERABLES_DB, NOTION_USERS_DB, VERCEL, AWS_LAMBDA_FUNCTION_NAME
- parameterise: Property-name mapping config; DB-backed config for serverless.
- evidence: Notion routes sit under the middleware matcher; .env.example documents NOTION_DATABASE_ID but code reads NOTION_*_DB; second source of truth next to Postgres.

## legalflow / key-optional-integration-fallbacks  [platform]  reuse=4 maturity=2 coupling=low effort=S
- name: Graceful degradation when integration keys are absent (skip, lazy import, mock provider)
- paths: tools/sheets_sync.py (L13-24), tools/sync_engine.py (mock_ecourts_sync L52-85, run_sync L92-100), tools/reminder_engine.py (L18-26), tools/ecourts_sync.py (provider order L219-230), main.py (local uploads/ instead of S3), architecture/case_management.md ('Fallback & Mock Integrations')
- summary: Convention that every outbound integration degrades gracefully when its credential is missing so the app boots and flows can be exercised without paid accounts: Sheets sync logs a warning and returns and lazy-imports gspread; the Telegram bot is None and senders return False without a token; run_sync picks a deterministic mock (+14 days, 'Adjourned') when SUREPASS_API_KEY is unset; eCourts tries Surepass then the free scrape; uploads fall back to local disk instead of S3. Gotchas: the same idea is misapplied to authentication (missing bot token disables initData verification: fail-open); mock…
- interface: Convention, not a library: read credential with os.getenv, return early with a logged reason when missing, lazy-import the vendor SDK, keep a deterministic mock provider behind the same function signature.
- external: env: GOOGLE_SHEET_ID, GOOGLE_CREDENTIALS, TELEGRAM_BOT_TOKEN, SUREPASS_API_KEY
- parameterise: Provider registry with is_configured() and mode (live, mock, disabled); startup log or /api/health field listing live integrations; tag mock data in the database (is_mock or source column); refuse mock mode when ENV=production; keep security checks fail-closed.
- evidence: Pattern is documented in the SOP and visible in four scripts; no automated tests and no evidence the live (non-mock) branches ever ran.

## mrko / outbound-webhook-dispatcher  [platform]  reuse=4 maturity=2 coupling=low effort=S
- name: HMAC-signed outbound webhook from settings row
- paths: agency-os/src/lib/webhook.ts, agency-os/src/app/api/portfolio/settings/route.ts
- summary: fireWebhook posts {event,data,timestamp} to agency_settings.webhook_url with X-Portfolio-Signature sha256 HMAC; fire-and-forget with no retry or timeout.
- interface: fireWebhook(event: string, payload: unknown): Promise<void>.
- external: node crypto, fetch, table agency_settings
- parameterise: Multiple endpoints, event filter, retry/backoff with delivery log, timeout, SSRF guard, encrypted secret, signed timestamp.
- evidence: 23-line module read in full; secret stored plaintext; PORTFOLIO_WEBHOOK_SECRET in .env.example is unused.

## rolo / connected-accounts-screen  [experience]  reuse=4 maturity=2 coupling=high effort=M
- name: Connected accounts / integrations list
- paths: lib/features/settings/presentation/connected_accounts_screen.dart, lib/features/settings/presentation/settings_screen.dart
- summary: Account cards (provider avatar, email, status + last sync, sync and delete buttons), an 'Add account' provider chooser sheet (Google, LinkedIn, X, Instagram, WhatsApp) and Settings provider rows. Dark-locked and tied to ApiClient and google_sign_in; contains a mis-escaped error string.
- interface: ConnectedAccountsScreen; _AccountCard({email, provider, status, lastSync}); _AddAccountSheet({onGoogle, onSocial})
- external: google_sign_in ^7.2.0, url_launcher
- parameterise: Provider registry (id, name, icon, brand colour, scopes, connect handler) driving both screens; state chips (active, syncing, error, expired) with re-auth CTA; confirm disconnect.
- evidence: Used for multi-account sync. No tests (repo has no test/ dir).

## assetbot / freepik-magnific-api-downloader  [platform]  reuse=2 maturity=3 coupling=medium effort=S
- name: Freepik / Magnific official-API downloader
- paths: assetbot.py
- summary: FreepikDownloader (lines 53-126): extract the numeric resource ID from the URL, choose the videos or resources endpoint family from the URL path, GET info for the title, GET the download endpoint (optional /{fmt} suffix) for a signed URL and filename, then stream the file to disk. Auth is a single x-magnific-api-key header, no secret.
- interface: FreepikDownloader().download(url, out_dir, fmt=None) -> (Path, title); extract_id(url) via _ID_RE r'[_/](\d{6,})(?:\.htm)?(?:[?#&]/$)'; is_video(url) via _VIDEO_PATH_RE r'[/-]videos?(?:[/-]/$)'; get_info(id, kind) -> data dict; endpoints GET /v1/{resources/videos}/{id}, GET /v1/{kind}/{id}/download[/{fmt}] -> data.url, data.filename; then GET data.url (timeout 120, stream, redirects).
- external: requests==2.32.3, MAGNIFIC_API_KEY, https://api.magnific.com/v1
- parameterise: Turn base URL, header name and key env var into config so the same client shape serves any 'metadata -> download-url -> stream' provider; add retry with backoff and map 401/402/403/429 to friendly messages; expose fmt through the bot UI; sanitise the API-supplied filename with Path(filename).name.
- evidence: The most recent commit (9eaa17c, 2026-08-19, 'Fix video detection regex missing individual item URLs like /premium-video/') shows live-use debugging; the docstring says the endpoints were verified against docs.magnific.com/authentication; no tests.

## ecom / google-sheets-woocommerce-exporter  [platform]  reuse=3 maturity=2 coupling=medium effort=M
- name: Google Sheets exporter in WooCommerce importer column format (plus CSV twin)
- paths: sheets.py, static/app.js:567-645
- summary: Service-account gspread client that builds WooCommerce product-importer headers (14 fixed plus Attribute N name/value(s)/visible triplets from brand and spec keys), creates or updates the header row in place, appends rows with RAW input, applies best-effort formatting; a JS twin builds the same CSV client-side.
- interface: SheetsClient().write_products(sheet_id, sheet_name, products, fields=None); _parse_price(str) -> (regular, sale); _col_letter(n)
- external: gspread>=6.0.0, google-auth, env: GOOGLE_CREDENTIALS_JSON, GOOGLE_CREDENTIALS_PATH
- parameterise: Target schema (WooCommerce, Shopify CSV, generic), header handling, locale-aware price parsing, wire up or remove the unused fields argument, de-duplicate append-only reruns
- evidence: No tests. Bugs: fields param ignored (verified by reading), _parse_price('€12,50') returns ('1250','') (verified), ws.update('A1', [headers]) uses pre-gspread-6 argument order (verify), guide promises a service-account email the app never shows.

## evntx / einvoice-nic-irn  [platform]  reuse=2 maturity=3 coupling=high effort=M
- name: E-invoice IRN generation: NIC v1.1 payload builder and ClearTax GSP adapter
- paths: packages/integrations/src/einvoice/builder.ts, packages/integrations/src/einvoice/cleartax.ts, packages/integrations/src/einvoice/sandbox.ts, packages/integrations/src/einvoice/types.ts
- summary: Builds the NIC e-invoice schema v1.1 JSON from an invoice DTO, posts through ClearTax (or an offline sandbox that returns a deterministic IRN and QR)
- interface: integrations/einvoice: EInvoiceProvider.generateIrn(payload) and cancelIrn(input)
- external: env: CLEARTAX_AUTH_TOKEN, env: CLEARTAX_OWNER_ID, env: CLEARTAX_ENV, env: EINVOICE_DRIVER
- parameterise: India only; the pattern of a builder plus GSP adapter plus sandbox outage switch generalises to any statutory e-filing.
- evidence: einvoice.test.ts with golden einvoice-inter-state.json; no live GSP verification.

## legalflow / external-source-sync-engine  [platform]  reuse=3 maturity=2 coupling=medium effort=M
- name: Provider-chain poll, diff, history and notify engine
- paths: tools/ecourts_sync.py (sync_case L209-273, run_sync L276-313), tools/sync_engine.py (mock_ecourts_sync L52-85)
- summary: Tries a paid API first and a free scraper second, normalises to an internal dict, diffs against stored values, and on change writes a history row (Hearing 'Auto-synced from eCourts on <date>'), updates the denormalised next_hearing_date, notifies, and returns per-status stats {updated, no_change, error, skipped}. Rules: never overwrite on empty/error, log changes. Mock mode produces deterministic dummy updates (+14 days) so the pipeline runs without keys. Gotchas: sync_engine.py is effectively dead: main.py imports ecourts_sync, and sync_engine.real_ecourts_sync is a TODO that only prints, so…
- interface: run_sync(case_ids: list[str] / None) -> dict; sync_case(db, case) -> 'updated'/'no_change'/'error'/'skipped'; CLI: python tools/ecourts_sync.py [case_id ...]
- external: env: SUREPASS_API_KEY, VAKIL_SEARCH_API_KEY (unused), TELEGRAM_BOT_TOKEN, WEBAPP_URL, urllib
- parameterise: Provider interface fetch(id) -> Normalized; configurable diff rules and history writer; notifier; token-bucket rate limiter; structured logging.
- evidence: Written 2026-09-01; Surepass key still awaited per task_plan.md so the paid path is unproven; no tests.

## legalflow / google-sheets-mirror  [platform]  reuse=3 maturity=2 coupling=low effort=S
- name: Google Sheets write-through mirror
- paths: tools/sheets_sync.py (89 lines)
- summary: Write-through upsert of a record to the first worksheet of a Google Sheet: service-account JSON from an env var, find the row by id in column A (sheet.find), update A:L or append, lazy gspread import, and a graceful skip with a warning when not configured. Positioned as the 'secondary read-only fallback database' (gemini.md invariant 7). Gotchas: 2-3 Sheets API calls per write (find, range, update_cells): quota and latency, run in BackgroundTasks. Only cases are mirrored (no hearings, documents or deletes) and there is no read-back path, so it is a mirror, not a fallback database. oauth2clien…
- interface: sync_case_to_sheet(case_data: dict) -> None
- external: env: GOOGLE_SHEET_ID, GOOGLE_CREDENTIALS (service-account JSON string), gspread, oauth2client
- parameterise: Column map from schema; batch/queue writes; support multiple entity tabs and soft-deletes; native gspread auth.
- evidence: Has a __main__ smoke test stub; credentials never supplied per task_plan.md; no automated tests.

## rolo / google-people-contacts-sync  [platform]  reuse=3 maturity=2 coupling=medium effort=M
- name: Google People contacts sync (server route and direct client path)
- paths: backend/src/app/api/sync/google/route.ts, lib/features/contacts/domain/contact_repository.dart (syncGoogleContactsDirectly)
- summary: Server: POST /api/sync/google {direction, accountEmail?} picks the user's Google Account row, upserts a per-account SyncConfig, pages through people/me/connections (pageSize 1000, personFields names,emailAddresses,phoneNumbers,organizations,photos,biographies,birthdays), then for each person looks up by googleResourceName OR primaryEmail and updates or creates; stores nextSyncToken. Client path: googleapis PeopleServiceApi straight into Drift, bypassing the backend.
- interface: POST /api/sync/google; Dart: ContactRepository.syncGoogleContactsDirectly(authHeaders)->int (-1 on error).
- external: Google People API v1 scopes contacts + contacts.readonly, googleapis 16.0.0 (Dart), env: GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET
- parameterise: Account token refresh service; mapper from People person to canonical contact; queue the writes. GOTCHAS: requestSyncToken=true is never sent so nextSyncToken is likely never returned (full sync every time); deleted contacts (metadata.deleted) ignored; stored access_token (about 1 h life) is never refreshed so server sync fails later; syncSources/connectedPlatforms use {push:'google'} which appen…
- evidence: Both paths implemented; end-to-end result with real data not recorded in docs. Settings UI offers the client path per account. No tests. Tests: None.

## rolo / notion-database-mirror  [platform]  reuse=3 maturity=2 coupling=medium effort=M
- name: Notion database mirror (setup + incremental push)
- paths: backend/src/app/api/notion/route.ts, tools/setup_notion_db.py, tools/list_notion_pages.py, architecture/notion_verification_sop.md
- summary: POST /api/notion {action:'setup'/'sync'}. setup creates a Notion database under parentPageId with typed properties (title, email, phone, rich text, colored Select options for Tier and Fan Stage, number, multi-select, URL, date). sync pushes contacts with updatedAt > SyncConfig(notion).lastSyncAt (100 per call, 350 ms sleep between writes for Notion's 3 req/s limit), creating pages with emoji icon and callout/heading/paragraph blocks or updating properties, and stores notionPageId on the contact.
- interface: POST /api/notion {action, parentPageId?}; response {synced, errors, errorDetails[], remaining}.
- external: @notionhq/client 5.11.0, env: NOTION_INTEGRATION_TOKEN (fallback), per-user User.notionToken (plaintext column)
- parameterise: Property map and block template driven by the entity spec; BullMQ-style worker with checkpointing; deletion mirroring. GOTCHAS: after processing only the 100 oldest-changed rows it sets lastSyncAt=now, so changes beyond the first 100 and any failed rows are skipped permanently; token column is plaintext although gemini.md says encrypted; rich_text over Notion's 2000-char limit (AI talking points)…
- evidence: Session 7-8: Notion token verified (bot name logged), database creation verified. Sync never scheduled. backend/lint_output.txt records 1 eslint error (explicit any) and 1 unused-disable warning in this file. No tests. Tests: None.

## rolo / device-address-book-import  [platform]  reuse=3 maturity=2 coupling=low effort=S
- name: Device address-book import (flutter_contacts)
- paths: lib/core/services/device_contacts_service.dart, android/app/src/main/AndroidManifest.xml, ios/Runner/Info.plist
- summary: Requests contacts permission (retries once readonly), fetches with properties and falls back to a bare fetch plus per-contact getContact, extracts first email/phone/organization, truncates names to 100 chars (Drift constraint), skips exact-name duplicates, inserts into Drift with id '<ms>_<n>' and enqueues a cloud create, returns a human-readable result string with imported/skipped/error counts.
- interface: DeviceContactsService(db, apiClient, queue).importDeviceContacts() -> Future<String>.
- external: flutter_contacts 1.1.9+2, READ_CONTACTS / WRITE_CONTACTS (WRITE unused), NSContactsUsageDescription
- parameterise: Dedupe by normalised phone/email, batch inserts in one transaction, progress stream, incremental import by lastModified. GOTCHAS: one DB query and one insert per contact (slow at 10k); only the first email/phone kept; dedupe by name only.
- evidence: Primary 'Import Contacts & Connect' button in settings; bypasses Google Sign-In. R8 keep rules for co.quis.flutter_contacts were added (inference: stripping broke it in release). No tests. Tests: None.

## web-dashboard / hosting-ssh-wordpress-integrations  [platform]  reuse=2 maturity=3 coupling=medium effort=M
- name: Hosting SSH, Hostinger, WHM and WordPress REST integrations
- paths: src/collectors/server.js, src/collectors/deploy.js, src/collectors/hostinger.js, src/collectors/whm.js, src/collectors/wordpress.js
- summary: SSH /proc server probe and GA4 MU-plugin installer via execFile with assertSshTarget blocking option injection, Hostinger API plus SSH, WHM reseller token, and a WordPress REST client that uses application passwords because admin passwords cannot authenticate REST.
- interface: Collector functions per file; assertSshTarget
- external: HOSTINGER_TOKEN, HOSTINGER_SSH_HOST, HOSTINGER_SSH_PORT, HOSTINGER_SSH_PASSWORD, HOSTINGER_ACCOUNTS, whm_token (stored credential), SERVER_*, ssh and sshpass binaries
- parameterise: Provider-specific; reuse the argument guard and execFile discipline only.
- evidence: The unauthenticated exec() RCE that preceded these is documented. Only headers read.

## web-design / domain-expiry-registrar-sync  [platform]  reuse=3 maturity=2 coupling=low effort=S
- name: Domain expiry registrar sync
- paths: tools/check_domains.py, architecture/schema/inventory_schema.json
- summary: Syncs domain lists and expiry dates from GoDaddy (sso-key header) and Namecheap (XML getList) and alerts under 14 days.
- interface: python tools/check_domains.py; POST /api/trigger-domains.
- external: requests, xml.etree, GODADDY_KEY, GODADDY_SECRET, NAMECHEAP_USER, NAMECHEAP_KEY
- parameterise: Registrar adapter interface, client IP, alert threshold, storage backend.
- evidence: Used via /api/trigger-domains; known bugs: Namecheap auto_renew derived from IsExpired, hard-coded client IP, data key 'expires' vs schema 'expiration_date'.

## cohost / airbnb-oauth-sync-stub  [platform]  reuse=2 maturity=2 coupling=high effort=M
- name: Airbnb OAuth connection, sample-data mock and message sync
- paths: lib/airbnb, app/api/airbnb, app/(dashboard)/channels
- summary: OAuth flow that fails closed unless all three AIRBNB_* variables are set, a mock mode that loads sample listings, guest/booking planning and a sync that revives a cancelled stay only when cancelled_by = 'sync'. The partner API is not approved, so this is largely unproven against the real service.
- interface: oauth.ts, sync.ts, messaging.ts, guest-plan.ts, booking-status.ts, request-origin.ts.
- external: env AIRBNB_CLIENT_ID, env AIRBNB_CLIENT_SECRET, env AIRBNB_REDIRECT_URI, env NEXT_PUBLIC_MOCK_AIRBNB
- parameterise: Use only as a template for an OAuth-connected channel.
- evidence: Tests: misc-airbnb-oauth, -callback, -guests, -mock, -status.

## cc / social-publishing-integration-research  [platform]  reuse=3 maturity=1 coupling=low effort=L
- name: Social publishing/analytics integration research
- paths: docs/social-media-api-research.md
- summary: Decision record comparing unified APIs (Ayrshare from $49/mo for 3 profiles, Late, Sociality.io, Outstand) with direct APIs (Meta Graph v22.0 two-step publish ~25 posts/24h, LinkedIn Posts API with Linkedin-Version YYYYMM header and 60-day tokens and w_organization_social scope, YouTube 10,000 units/day with 1,600 per upload, TikTok approval flow), brand-monitoring tools (Awario, Brandwatch, Mention), and a 3-phase plan (unified API MVP, direct APIs, ORM).
- interface: Design input only; sample `new Ayrshare(process.env.AYRSHARE_API_KEY)` post/analytics calls
- external: proposed env: AYRSHARE_API_KEY
- parameterise: Build a provider-agnostic SocialPublisher adapter (post, schedule, analytics) with Ayrshare as first driver
- evidence: Research only; no code in repo calls any social API

## mrko / ads-and-esign-thin-adapters  [platform]  reuse=2 maturity=1 coupling=low effort=S
- name: Google Ads, Meta Ads and Zoho Sign thin adapters
- paths: agency-os/src/app/api/ads/google/route.ts, agency-os/src/app/api/ads/meta/route.ts, agency-os/src/app/api/sign/zoho/route.ts
- summary: Unauthenticated fetch wrappers pinned to Google Ads v14 and Meta Graph v18.0 with static tokens, plus a Zoho Sign trigger with no UI caller.
- interface: GET /api/ads/google, GET /api/ads/meta, POST /api/sign/zoho.
- external: GOOGLE_ADS_DEVELOPER_TOKEN, GOOGLE_ADS_CUSTOMER_ID, GOOGLE_ADS_ACCESS_TOKEN, META_APP_ID, META_ACCESS_TOKEN, META_AD_ACCOUNT_ID, ZOHO_SIGN_API_TOKEN
- parameterise: OAuth refresh flows, current API versions, auth on every route.
- evidence: Sketch quality; leak error detail; no token refresh.
