# observability-security  (92 modules in 20 repos)

Each entry: repo / module id, scores, source paths, summary, interface, external deps, what to parameterise.

## content-machine / ssrf-guard  [platform]  reuse=5 maturity=5 coupling=low effort=S
- name: SSRF-safe outbound fetch
- paths: tools/lib_ssrf_guard.py
- summary: Resolves the host, refuses private/loopback/link-local targets, re-checks the actual connected peer IP after connect (defeats DNS rebinding), re-validates every redirect (max 5 hops) and caps the echoed error body at 200 characters. Used by brand discovery, design fetches, media fetches, Apify colour fetch and Postiz URL handling.
- interface: A guarded GET/fetch helper that other lib_* modules call instead of requests directly; an explicit private-URL opt-out is used for the Postiz URL.
- external: requests, env: POSTIZ_ALLOW_PRIVATE_URL (opt-out for Postiz only)
- parameterise: Allowlist/denylist ranges and the opt-out hook; hard-wire into the app's single HTTP client so no module can bypass it.
- evidence: Tests: test_ssrf_guard, test_brand_discovery_ssrf, test_designs_ssrf, test_postiz_ssrf, test_apify_color_ssrf, test_fetch_media_bytes_ssrf. Gotchas: a _PeerChecked https super() bug was fixed; checking only the resolved name (not the connected peer) is the classic bypass this module closes.

## content-machine / secret-redaction-logging  [platform]  reuse=5 maturity=5 coupling=low effort=S
- name: Secret redaction for logs and stdout plus structured logger
- paths: tools/lib_redact.py, tools/lib_logger.py
- summary: lib_redact scrubs stdout/stderr and log text: values of secret-named env vars, a by-value registry of live channel tokens, token shape regexes (Telegram bot token, Bearer, Google ya29/1// /GOCSPX, Meta EAA, sk-, AIza, ghp), and URL query strings; ReDoS-hardened. lib_logger emits structured JSON logs with 7-day retention.
- interface: lib_redact.install(streams=bool) at process start (child processes call it too, auto_cycle does with CM_SERVE); scrub helpers used by lib_direct_http.error_snippet and safe_exception_text; lib_logger.get_logger(name).
- external: stdlib only, env: CM_SERVE
- parameterise: Add the new app's token shapes and secret env names to the regex/registry tables; keep lib_redact import-free so it can be imported first.
- evidence: Tests: test_redact_tokens, test_redact_speed, test_meta_token_redaction. Gotchas: tokens leaked through fb_exchange_token, upload_id and JSON-form bodies before being added; an earlier regex was ReDoS-prone (lookbehind fix) hence the speed test; subprocesses must install it themselves.

## content-machine / health-endpoint-probes  [platform]  reuse=5 maturity=5 coupling=low effort=S
- name: Truthful health endpoint with pluggable probes
- paths: tools/lib_health.py
- summary: /api/health returns healthy, degraded or unhealthy, with HTTP 503 when unhealthy so the platform and uptime monitors notice. Probes cover db, volume, engine pulse, posting clock, syncs, backups and Telegram. The engine state arrives through set_pulse_probe so the module does not import the server.
- interface: health report dict plus HTTP status; set_pulse_probe(callable); probes registered by lib_runtime restarters.
- external: lib_paths, lib_preflight, lib_redact
- parameterise: Which probes are fatal versus degraded; the probe list per app.
- evidence: Tests: no test file named for it (hosting tests may cover it; not opened). Gotchas: the original /api/health returned healthy unconditionally, so Railway restarts and monitors learned nothing; the frontend also reads auth_required from this endpoint.

## evntx / envelope-field-encryption  [platform]  reuse=5 maturity=5 coupling=low effort=M
- name: Envelope encryption for PII fields with per-tenant DEKs, blind indexes and masks
- paths: packages/core/src/crypto/aead.ts, packages/core/src/crypto/key-provider.ts, packages/core/src/crypto/keys.ts, packages/core/src/crypto/mask.ts
- summary: AES-256-GCM field format enc:v1:<keyVersion>:<iv>:<ct>:<tag> with AAD tenant:<id>/<field>; a KeyProvider interface (local master key or AWS KMS) wraps per-tenant data keys
- interface: crypto/keys.ts: encryptField, decryptField, encryptNullable, decryptNullable, keyedHash, createTenantDek
- external: node:crypto, @aws-sdk/client-kms ^3.1140, env: KEY_PROVIDER, env: MANCH_MASTER_KEY
- parameterise: Env var prefix, AAD scheme, which fields are encrypted (_enc/_hash/_masked column convention)
- evidence: crypto.test.ts; docs/modules/core.md and docs/SECURITY.md describe rotation

## evntx / audit-log-request-context  [platform]  reuse=5 maturity=5 coupling=low effort=M
- name: Append-only audit log with AsyncLocalStorage request context
- paths: packages/core/src/audit.ts, packages/core/src/request-context.ts, packages/core/src/identity/security-audit.ts, packages/core/src/admin/audit-log.ts
- summary: audit(ctx, {action:'subject.verb', before, after, reason}) writes to the append-only audit_log inside the same transaction, picking up ip, user agent and requestId from AsyncLocalStorage
- interface: audit.ts: audit(ctx, AuditInput), platformAudit, changedFields
- external: node:async_hooks
- parameterise: Action naming list, redaction of before/after payloads, retention.
- evidence: Every state-changing service calls audit; append-only enforced in SQL; viewer page and CSV export

## evntx / redis-rate-limit-lockout-client-ip  [platform]  reuse=5 maturity=5 coupling=low effort=S
- name: Redis fixed-window rate limits, lockouts and trusted-proxy client IP
- paths: packages/core/src/infra/rate-limit.ts, packages/core/src/infra/client-ip.ts, packages/core/src/infra/redis.ts, packages/core/src/infra/config.ts
- summary: hitRateLimit uses INCR plus EXPIRE NX in a MULTI for fixed windows and counters for lockouts
- interface: infra/rate-limit.ts: hitRateLimit, peekRateLimit, clearRateLimit, setLockout, lockoutRemaining, clearLockout
- external: ioredis 5.11.1, env: REDIS_URL, env: TRUSTED_PROXY_HOPS, env: MANCH_REDIS_PREFIX
- parameterise: Key prefix (MANCH_REDIS_PREFIX), the preset numbers (webhooks 120/min/IP and 1200/min/route, provider webhooks 600/3000, bridge 300/20000, sign-in 5 per email and 20 per IP per 15 min).
- evidence: Used by sign-in, webhooks and bridge routes

## evntx / security-headers-csp-nonce  [platform]  reuse=5 maturity=5 coupling=low effort=S
- name: Per-request nonce CSP and security headers in Next middleware
- paths: apps/web/src/lib/security-headers.ts, apps/web/src/middleware.ts, apps/web/next.config.ts, apps/web/e2e/hardening.spec.ts
- summary: Per-request nonce Content-Security-Policy with strict-dynamic (production adds upgrade-insecure-requests and HSTS), COOP and CORP, X-Frame-Options SAMEORIGIN, Permissions-Policy
- interface: buildSecurityHeaders({nonce, isProd}), middleware matcher, next.config headers().
- external: next 15.5.28
- parameterise: Allowed connect/img/font origins (Sentry, S3 host), frame-ancestors for embedded viewers.
- evidence: hardening.spec.ts asserts headers and a CSP sweep across routes; docs/modules/hardening.md.

## harness / secret-store-and-redactor  [platform]  reuse=5 maturity=5 coupling=low effort=S
- name: Secret store and output redactor
- paths: server/secrets.ts, server/redact.ts, electron/main.cjs
- summary: SecretStore backed by the OS keychain through Electron safeStorage with in-memory and environment fallbacks, plus a redactor that remembers every secret value it has seen and also pattern-matches key shapes (sk-ant-, sk-, AIza, gh*_, github_pat_, xox*, shp*, hmcp_, hct_, hgw_/hak_/hhk_, whsec_, Telegram bot tokens, JWTs, fal keys, Bearer, password=). An optional personal mode also redacts emails, IPs and home-folder usernames. Used on logs, diagnostics, tool output and events.
- interface: secrets.ts: get/set/delete by string key (names such as connector:<id>:<name>, hosting:<target>, hindsight:apiKey) and an env-name map; redact.ts: redact(text), remember(secret), personal-mode toggle.
- external: electron safeStorage, env HARNESS_ANTHROPIC_API_KEY, HARNESS_OPENAI_API_KEY, HARNESS_GEMINI_API_KEY, HARNESS_FAL_API_KEY, HARNESS_FREELLM_API_KEY
- parameterise: Rename env prefix and key namespaces; keep pattern list extensible per app. GOTCHAS: pattern matching alone misses unknown key shapes, so the learn-every-secret-seen behaviour is the important part; add new vendor prefixes when adding connectors.
- evidence: TESTS: tests/runtime/diagnostics.test.ts, control-audit.test.ts, terminals-secrets.test.ts, hindsight.test.ts, memory-documents-hardening.test.ts. Fixtures use fake or documented-example keys only.

## harness / ssrf-safe-net-gate  [platform]  reuse=5 maturity=5 coupling=low effort=M
- name: SSRF-safe outbound network gate
- paths: server/net/gate.ts, server/net/cidr.ts, server/control/ssrf.ts
- summary: The single outbound door for user-configured URLs. Resolves every A/AAAA answer, judges each with a BlockList (private, loopback, link-local, 169.254/16, 100.100.100.200 and others), connects only to the validated address through a pinned lookup so DNS rebinding cannot swap it, applies scheme, port and userinfo policy, host allow and deny lists, a redirect policy, size and time caps, and keeps an attribution log of who fetched what. control/ssrf.ts is a smaller variant for webhook callbacks.
- interface: NetGate class: fetch-like request(url, opts) returning a bounded body plus attribution; cidr.ts exports range parsing helpers; ssrf.ts exports a simpler assertPublicUrl-style check.
- external: node:dns, node:net BlockList, node:http/https
- parameterise: Inject the allow and deny lists and attribution sink; drop the Taskmith attribution strings. GOTCHAS: pin the connection to the validated IP but keep the Host header and SNI of the original name; re-validate on every redirect hop; enforce the body cap while streaming, not after.
- evidence: TESTS: tests/runtime/net-gate.test.ts (cidr), control-ssrf.test.ts, fixtures fake-dns.ts; used by connectors, MCP hub and push, each with tests. 931-line gate.ts with a documented threat model in head comments.

## harness / rate-limit-and-lockout  [platform]  reuse=5 maturity=5 coupling=low effort=S
- name: Token-bucket rate limits with sign-in lockout
- paths: server/control/limits.ts, server/integrations/api/ratelimit.ts
- summary: Per-key token buckets (read 120/min burst 60, write 30/min burst 10; public tunnels 60/10; whole install 600/min) and an escalating lockout (ten failed sign-ins in a minute causes 60 s doubling to 15 min). The API layer emits RateLimit-Policy, RateLimit and Retry-After headers.
- interface: bucketTake(bucket, now) style pure function taking an explicit clock; limits.ts wraps it per key and per route class.
- external: 
- parameterise: Move the numeric limits into config. GOTCHAS: takes explicit now so tests need no timers; report remaining quota in headers or clients will retry blindly.
- evidence: TESTS: tests/runtime/control-limits.test.ts, api-problem.test.ts, api-openapi.test.ts.

## picasso / secret-redaction-leak-guard  [platform]  reuse=5 maturity=5 coupling=low effort=S
- name: Idempotent secret redaction with fallback chain
- paths: src/lib/crypto/redaction.ts, src/lib/observability/redaction.ts, src/lib/credentials/leak-guard.ts
- summary: Ordered detectors (bearer, URL query credential, labelled credential, basic auth, sk- keys, AKIA ids, JWT, prefixed tokens, long hex blobs, high-entropy strings) replace matches with [redacted:<n>chars] ...
- interface: crypto/redaction.ts: redactString(input) -> RedactionResult, redact(value), redactValue, isSensitiveKey, containsCredentialShape ...
- external: none (pure TypeScript)
- parameterise: Add provider-specific prefixes; tune the entropy threshold; keep label-based detectors.
- evidence: tests/unit/security/redaction.test.ts, tests/unit/platform/observability.test.ts (fixtures are fake credential-shaped strings).

## web-dashboard / secrets-at-rest-and-password-hash  [platform]  reuse=5 maturity=5 coupling=low effort=S
- name: Secrets at rest and password hashing
- paths: src/secrets.js
- summary: AES-256-GCM encryption of stored credentials (enc:v1:iv:tag:ct) keyed from one env secret, scrypt password hashing with a strict well-formedness check (64-byte digest, canonical base64url), a redact() helper that reports configured and a hint but never the value, and a key fingerprint used by backups.
- interface: encrypt, decrypt, isEncrypted, isEphemeral, keyFingerprint, hashPassword and hashPasswordAsync, verifyPassword and verifyPasswordAsync, isWellFormedHash, redact
- external: DASHBOARD_SECRET (min 16 chars, otherwise an ephemeral key with a loud warning), DASHBOARD_PASSWORD_HASH, node:crypto
- parameterise: Rename the env var; key is sha256 of the secret with no salt and no rotation path, so add a key id and a re-encrypt migration before reuse (the enc:v1 tag leaves room for v2).
- evidence: Used by store, auth, users and backup. The empty-digest-matches-everything bug was fixed here. No smoke-test title names scrypt; it is exercised through the roughly 28 login/throttle/session and the backup tests.

## web-dashboard / ssrf-safe-fetch  [platform]  reuse=5 maturity=5 coupling=low effort=S
- name: SSRF-safe outbound fetch
- paths: src/net.js
- summary: safeFetch resolves and validates every hop against reserved and private ranges, follows redirects by hand (max 5), caps body size, strips sensitive headers on cross-origin redirects; pinnedRequest pins the resolved address against DNS rebinding; detectRefusal tells a WAF or challenge page from a real outage.
- interface: safeFetch, pinnedRequest, readCapped, assertPublicHost, isBlockedAddress, isMonitorableHostname, detectRefusal, detectChallenge, BlockedTargetError (with reason), BLOCKED_CODES, CHALLENGE_CODES, DEFAULT_MAX_BYTES
- external: ALLOW_PRIVATE_TARGETS (tests only), MAX_RESPONSE_BYTES, node:dns, node:http(s)
- parameterise: None needed; the challenge-body heuristics are the only tunable part.
- evidence: Every collector uses it. About 2 smoke titles name SSRF directly; the cloud-metadata redirect reasoning is documented in placement.js and MONITORING.md.

## web-dashboard / http-hardening-and-error-reference  [platform]  reuse=5 maturity=5 coupling=medium effort=M
- name: HTTP hardening middleware and error references
- paths: server.js, src/compress.js
- summary: Ordered middleware: own gzip/brotli compression, X-Request-ID and counters, dataEpoch write counter, webhooks before the JSON parser, 256kb JSON limit with its own error handler, BLOCKED_PATHS regexes for source and data files, nosniff, Referrer-Policy, X-Frame-Options SAMEORIGIN, HSTS when secure, TRUST_PROXY as a hop count, and an error handler that returns a generic message with a hex reference while logging the detail.
- interface: Exports {app, api, errorHandler} from server.js; compression, COMPRESSIBLE from src/compress.js
- external: TRUST_PROXY, DASHBOARD_PUBLIC_URL, express
- parameterise: BLOCKED_PATHS and CSP per page family; server.js is 9,729 lines so the middleware must be lifted out into a bootstrap module.
- evidence: Fixes for the inventory.json exposure and trust-proxy bypass documented; smoke tests start the app in-process.

## content-machine / sliding-window-rate-limiter  [platform]  reuse=5 maturity=4 coupling=low effort=S
- name: In-process sliding-window rate limiter with trusted-proxy client IP
- paths: tools/lib_ratelimit.py
- summary: Per-key sliding window keyed on client_ip. X-Forwarded-For is honoured only when the direct peer is inside TRUSTED_PROXY_IPS (empty means trust nothing). Named limiters: ai 20/min, cycle 5/min, auth 10/min, ops 20/min, login 30/min, discovery 6/min, design preview 180/min, design render 30/min, bulk upload 10/min.
- interface: client_ip(request); named limiter objects checked in route handlers or dependencies; returns 429 with a retry hint.
- external: env: TRUSTED_PROXY_IPS, TRUST_PROXY
- parameterise: The named-limiter table; swap the in-memory dict for Redis if ever multi-replica.
- evidence: Tests: test_ratelimit. Gotchas: state is in process memory so it resets on restart and does not span replicas; trusting X-Forwarded-For from an untrusted peer lets a client spoof its IP, hence the CIDR allowlist.

## content-machine / credentials-at-rest-encryption  [platform]  reuse=4 maturity=5 coupling=low effort=S
- name: Credentials encrypted at rest (Fernet) with locked-state handling
- paths: tools/lib_credentials.py, tools/db.py
- summary: Optional Fernet encryption of stored secrets (channels.credentials_json, secret keys in app_settings) with an 'enc:v1:' prefix. cryptography is imported lazily only when CREDENTIALS_KEY is set. Without the key the data is stored plain and flagged; with a wrong or missing key an encrypted value is reported as locked and is never overwritten; the key is never logged. db.protect_stored_credentials() seals existing rows.
- interface: seal/open helpers around a string value; locked-state reporting surfaced in the dashboard; db.protect_stored_credentials().
- external: cryptography >=42, env: CREDENTIALS_KEY
- parameterise: Key rotation (v1 prefix leaves room for v2); which settings keys count as secret.
- evidence: Tests: test_credentials. Gotchas: losing CREDENTIALS_KEY makes saved connections unreadable (documented in docs/DEPLOY.md); never write a blank over an unreadable value.

## content-machine / http-security-middleware  [platform]  reuse=5 maturity=4 coupling=medium effort=S
- name: HTTP security headers, secret-safe responses, CORS and caching middleware
- paths: tools/api_server.py, tools/lib_security.py
- summary: Middleware stack in api_server: CSP, X-Frame-Options, X-Content-Type-Options nosniff, Referrer-Policy (no-referrer on /oauth/), CORS from CORS_ORIGINS, SecretSafeJSONResponse (strips upload_session), auth middleware, and cache/gzip behaviour for the built dashboard. Headers are also applied to 401 responses.
- interface: Starlette middlewares registered on the FastAPI app; SecretSafeJSONResponse as default_response_class.
- external: fastapi, env: CORS_ORIGINS, PUBLIC_BASE_URL, DASHBOARD_URL
- parameterise: CSP sources per app; list of keys the response class strips; extract from the monolithic api_server.py into a standalone module.
- evidence: Tests: test_security_headers_on_401, test_static_cache_headers, test_gzip_compression, test_route_shadowing, test_api_routes. Gotchas: route shadowing (a catch-all hiding an API route) has its own test; middleware only read at the top of api_server.py, details not verified line by line.

## evntx / production-boot-guard  [platform]  reuse=5 maturity=4 coupling=low effort=S
- name: Production safety guard that refuses dev secrets and dev auth at boot
- paths: packages/core/src/infra/production-safety.ts, apps/web/src/instrumentation-node.ts, apps/worker/src/observability.ts
- summary: assertProductionSafety(env) returns a list of problems and the web server and worker abort when NODE_ENV is production and any of: a committed dev key literal is in use, MANCH_DEV_AUTH=1
- interface: infra/production-safety.ts: assertProductionSafety(env=process.env) (throws UnsafeProductionConfigError)
- external: env: NODE_ENV, env: MANCH_DEV_AUTH, env: MANCH_MASTER_KEY, env: MANCH_SESSION_SECRET
- parameterise: The denylist is built from this repo's committed .env.example values
- evidence: Covered by hardening tests and e2e CSP/headers sweeps run against dev only because production refuses dev auth.

## getfit / audit-hash-chain-log  [platform]  reuse=5 maturity=4 coupling=low effort=S
- name: Hash-chained audit log
- paths: src/server/db/store.ts, src/server/db/types.ts, drizzle/schema.ts
- summary: store.audit() appends an AuditEvent carrying a SHA-256 hash and previousHash; verifyAuditChain() detects tampering or gaps; the audit_events table has a unique index on the hash column. Auth events carry only a keyed (HMAC) address tag, never the raw address.
- interface: store.audit(event), verifyAuditChain(), AuditEvent type
- external: 
- parameterise: Event kind enum and the fields hashed; add a periodic verifier job and an anchor (external timestamp) for stronger guarantees.
- evidence: store.test.ts; used by owner-setup, sign-in, door and consent flows.

## getfit / secret-resolution-policy  [platform]  reuse=5 maturity=4 coupling=low effort=S
- name: Secret resolution policy (random fallback vs no-sign, retired default rejected)
- paths: src/lib/link-secret.ts, src/server/auth/secret.ts, src/modules/access/snapshot-secret.ts, src/server/auth/startup.ts, src/instrumentation.ts, src/lib/link-secret.test.ts, src/modules/access/snapshot-secret.test.ts, src/server/auth/startup.test.ts
- summary: In production a missing or short (under 32 characters) secret becomes a per-process random key with a boot warning for sessions and links, which die on restart; for EDGE_SNAPSHOT_SECRET there is no random fallback and snapshots are simply left unsigned; a retired public development default is rejected in production. Boot warnings come from instrumentation.ts and startup.ts.
- interface: resolveSecret-style helpers in link-secret.ts, auth/secret.ts, snapshot-secret.ts; startup warnings
- external: AUTH_SECRET, PORTAL_LINK_SECRET, KIOSK_LINK_SECRET, EDGE_SNAPSHOT_SECRET, NODE_ENV
- parameterise: Secret names and which ones may fall back to random.
- evidence: link-secret.test.ts, snapshot-secret.test.ts, startup.test.ts.

## getfit / sliding-window-rate-limiter  [platform]  reuse=5 maturity=4 coupling=low effort=S
- name: In-process sliding-window rate limiter
- paths: src/server/auth/rate-limit.ts, src/app/g/_lib/rate-store.ts, src/server/auth/rules.test.ts
- summary: SlidingWindowLimiter with bounded key count (maxKeys 20,000) held on globalThis; used for OTP send/verify limits and the public enquiry form.
- interface: new SlidingWindowLimiter({windowMs, max, maxKeys}).hit(key)
- external: 
- parameterise: Add a storage adapter (Redis or a Postgres table) for multi-instance deploys.
- evidence: rules.test.ts. State is per process, so limits reset on restart and do not span instances.

## harness / diagnostics-report-and-problem-ring  [platform]  reuse=5 maturity=4 coupling=low effort=S
- name: Problem ring buffer and redacted diagnostics report
- paths: server/problems.ts, server/engine/diagnostics.ts, server/engine/diagnosticsUsage.ts, server/quiet.ts
- summary: No telemetry by hard rule. Instead an in-memory ring of the last 200 problems (repeats counted, not duplicated) and a one-click redacted Markdown diagnostics report the user can read and send themselves.
- interface: record(problem), list(), buildDiagnostics(engine) returning Markdown.
- external: 
- parameterise: Swap the sections of the report for the new app's state. GOTCHAS: run the redactor over the whole report, not per section.
- evidence: TESTS: tests/runtime/diagnostics.test.ts, diagnostics-usage.test.ts.

## isw / audit-log-append-only  [platform]  reuse=5 maturity=4 coupling=low effort=S
- name: Append-only audit log with transactional write
- paths: apps/web/lib/audit.ts, apps/club/src/lib/audit.ts, packages/db/prisma/schema.prisma (AuditLog)
- summary: recordAudit() writes AuditLog rows (actorType USER/SYSTEM/AI, entityType, entityId, before/after JSON, ip). It accepts a Prisma transaction client so the audit row commits atomically with the change. Called from nearly every mutating action; the erasure workflow scrubs personal data out of old snapshots.
- interface: recordAudit({ actorUserId, actorType, entityType, entityId, action, before, after, ip }, db = prisma) where db may be a transaction client; ip defaults to the request IP for USER actors.
- external: Prisma AuditLog model
- parameterise: Entity type becomes a free string registry; extract the model plus helper into the Foundry observability module; add a viewer page.
- evidence: Used across all action modules and the job runner (one ScheduledJob audit row per run); asserted indirectly by many specs. No dedicated unit spec confirmed. Known gap: some order audit rows are written just after the transaction instead of in it.

## isw / rate-limiter-client-ip  [platform]  reuse=5 maturity=4 coupling=low effort=S
- name: Sliding-window rate limiter and trusted client-IP resolution
- paths: apps/web/lib/rate-limit.ts, apps/web/lib/api/rate-limit.ts, apps/club/src/lib/rate-limit.ts, apps/club/src/lib/throttle.ts
- summary: In-memory SlidingWindowLimiter with LRU cap and periodic sweep, IPv6 /64 bucketing, a sharedLimiter on globalThis, and clientIpFromHeaders that uses the rightmost X-Forwarded-For hop with TRUSTED_PROXY_HOPS. Per process and per replica; Redis deferred. Per-API-key, IP-ceiling and failed-auth buckets for the public API.
- interface: SlidingWindowLimiter (DEFAULT_MAX_KEYS 10,000), sharedLimiter(name, options), keyPart, ipBucket (IPv6 /64), publicReadRouteKey, clientIpFromHeaders(headers, env), checkSignInRequestLimit(email, ip) (5 per email and 100 per IP per 15 minutes).
- external: TRUSTED_PROXY_HOPS, PUBLIC_API_RATE_LIMIT_PER_MINUTE, PUBLIC_API_IP_CEILING_PER_MINUTE, PUBLIC_READ_RATE_LIMIT_PER_MINUTE, PUBLIC_READ_KEY_RATE_LIMIT_PER_MINUTE
- parameterise: Add a Redis-backed driver behind the same interface for multi-replica; read limits from config instead of env names specific to the public API.
- evidence: public-read-rate-limit.spec.ts, public-api-hardening.spec.ts; lessons on spoofable leftmost XFF, per-IP throttling a whole website behind one server address, and a memory leak fixed with sweep plus LRU cap are in docs/runbook.md and the audit notes.

## nitksaa / public-rate-limit-client-ip  [platform]  reuse=5 maturity=4 coupling=low effort=S
- name: Trusted-proxy client address + sliding-window rate limiter
- paths: src/lib/net/client-address.ts, src/lib/assets/rate-limit.ts, src/server/actions/public.ts, src/app/api/assets/upload/, tests/unit/net/, tests/e2e/security/public-intake.spec.ts
- summary: clientAddressFrom(headers, hops) reads X-Forwarded-For from the right (hops entries in) so a spoofed left-most value cannot mint unlimited buckets; hops<1 collapses to one shared 'unknown' bucket; chain shorter than hops is refused. createRateLimiter(limit, windowMs) gives an in-memory sliding window with retryAfterSeconds.
- interface: clientAddressFrom(headers, trustedProxyHops); createRateLimiter(limit, windowMs).check(key, now) -> {allowed, used, limit, retryAfterSeconds}.
- external: TRUSTED_PROXY_HOPS
- parameterise: The limiter is per process and resets on deploy; move to a Postgres or Redis counter before running more than one web instance. Auth magic-link limits already use DB counts.
- evidence: tests/unit/net, e2e public-intake spec; AUDIT D10 fixed the left-most-XFF bug.

## nitksaa / immutable-audit-trail  [platform]  reuse=5 maturity=4 coupling=low effort=S
- name: Append-only audit log enforced by database trigger
- paths: src/db/schema/org.ts, src/db/schema/content.ts, src/db/migrations/0003_submission_event_immutable.sql, src/db/migrations/0001_trigram_and_constraints.sql
- summary: audit_log for system actions plus submission_event per-record history; migration 0003 adds a BEFORE UPDATE OR DELETE trigger raising restrict_violation (with one carve-out for ON DELETE SET NULL on actor_id) and changes the FK to RESTRICT. TRUNCATE is not blocked and a table owner can disable the trigger, so production should connect with a grants-restricted role.
- interface: Insert-only helper writes (audit_log rows such as 'signed_in'; transition.ts inserts submission_event inside the state-change transaction).
- external: 
- parameterise: Rename tables; add REVOKE UPDATE, DELETE, TRUNCATE for the app role in production. Implication: no delete path for audited parents.
- evidence: AUDIT D3 gap fixed in 0003; e2e security/invariants.spec.ts.

## picasso / audit-log  [platform]  reuse=5 maturity=4 coupling=low effort=S
- name: Append-only audit log with redacted diffs
- paths: src/lib/audit/log.ts, src/lib/audit/diff.ts, src/lib/db/schema/governance.ts
- summary: writeAudit(tx, entry) appends to audit_log inside the caller's transaction, redacts before and after, and stores a changed-paths diff. The table is append-only (no UPDATE or DELETE policy).
- interface: writeAudit(tx, AuditEntry) -> WrittenAudit; diffState(before, after) -> ChangedPath[]; summariseDiff(changes, max).
- external: observability redaction, audit_log table
- parameterise: Entity and action vocabularies to config; retention policy.
- evidence: tests/unit/security/audit.test.ts.

## picasso / kill-switch-flags  [platform]  reuse=4 maturity=5 coupling=medium effort=S
- name: Module flags and kill switches enforced at chokepoints
- paths: src/lib/flags/flags.ts, src/lib/flags/tenant.ts, src/lib/flags/capabilities.ts, src/lib/flags/errors.ts, src/lib/adapters/guard.ts, tests/e2e/kill-switch.spec.ts
- summary: Five modules (inference, image, video_generative, video_assembly, learning) resolved from an env layer (INFERENCE_ENABLED, MODULE_*) and a per-tenant jsonb kill_switches map; the more restrictive wins ...
- interface: flagFor(module, switches) -> FlagState {module, enabled, source, envEnabled, tenantKilled, reason, envVar}, isModuleEnabled, inferenceEnabled ...
- external: INFERENCE_ENABLED, MODULE_IMAGE, MODULE_VIDEO_GENERATIVE, MODULE_VIDEO_ASSEMBLY, MODULE_LEARNING
- parameterise: Module list; the chokepoints are domain-specific (adapter submit, credential resolve) and must be rediscovered per app.
- evidence: tests/unit/platform/{flags,kill-switch-enforcement}.test.ts; tests/e2e/kill-switch.spec.ts counts provider calls and ledger rows ...

## picasso / observability-tracing-logging-health  [platform]  reuse=5 maturity=4 coupling=low effort=M
- name: Structured logger, spans, OTLP export, and honest health endpoint
- paths: src/lib/observability/logger.ts, src/lib/observability/trace.ts, src/lib/observability/otlp.ts, src/lib/observability/recent.ts, src/lib/observability/types.ts, src/lib/observability/index.ts, src/instrumentation.ts, src/app/api/health/route.ts, src/server/queries/platform-health.ts
- summary: JSON-line logger with scoped child loggers and redaction at the transport boundary. withSpan/withSpanSync use AsyncLocalStorage trace context with setCost and markUnavailable ...
- interface: createLogger(scope, bound), logger, emitLog, setLogSink; withSpan(name, opts, fn), withSpanSync, currentTraceId ...
- external: OTEL_EXPORTER_OTLP_ENDPOINT, OTEL_EXPORTER_OTLP_HEADERS, OTEL_SERVICE_NAME, LOG_LEVEL, TRACE_BUFFER_SIZE
- parameterise: Replace the five check names with your dependencies; the ring buffer feeds an in-app operations page that you may not need.
- evidence: tests/unit/platform/observability.test.ts; tests/e2e/degradation.spec.ts exercises the health shape.

## stridez / env-config-startup-guard  [platform]  reuse=5 maturity=4 coupling=low effort=S
- name: Typed env, production startup gate and health probe
- paths: src/lib/env.ts, src/instrumentation.ts, src/app/api/health/route.ts, .env.example, tests/deployment/startup.test.ts, tests/deployment/health.test.ts
- summary: A zod-validated env() singleton with has.* capability switches (razorpay, razorpayWebhook, bedrock, anthropic, sarvam, redis, sentry, langfuse), authSecret() that throws in production for a secret under 32 characters, a Next register() hook that prints to stderr and process.exit(1) when DATABASE_URL, AUTH_SECRET or APP_URL is missing in production, and a /api/health route that really runs select 1 and returns 200 or 503 with a configured map of booleans (never values).
- interface: env(): Env; has.<capability>(): boolean; authSecret(): string; register() exported from src/instrumentation.ts; GET /api/health returns status plus a configured map of booleans and 503 when the DB probe fails.
- external: zod ^4, env: APP_URL, DATABASE_URL, AUTH_SECRET, STRIDEZ_ALLOW_UNCONFIGURED, NEXT_RUNTIME, NODE_ENV, SEED, PGLITE_DATA_DIR, PGLITE_IN_MEMORY, DATABASE_POOL_MAX, REDIS_URL, SENTRY_DSN, OTEL_EXPORTER_OTLP_ENDPOINT
- parameterise: Drive the has.* list and the required-in-production list from a per-app manifest. Rename the STRIDEZ_ALLOW_UNCONFIGURED escape hatch. Remove racing-era integrations the next app does not use. Replace the hard-coded dev-only fallback AUTH_SECRET string in env.ts with a generated one. Keep the GST_SUPPLIER_* variables out of the core env schema (they belong to the billing module).
- evidence: tests/deployment/startup.test.ts (6 cases) removes each required variable one at a time and asserts exit; tests/deployment/health.test.ts (4 cases). Born from decisions D19 and D20 (a misconfigured production deploy came up healthy).

## stridez / app-error-taxonomy  [platform]  reuse=5 maturity=4 coupling=low effort=S
- name: AppError hierarchy with codes, HTTP status map and user messages
- paths: src/lib/errors.ts
- summary: AppError with a 13-value code enum, a default HTTP status per code, a safe userMessage separate from the internal message, subclasses NotFoundError, EntitlementError, ImmutableError, ValidationError, SourceUnavailableError, and toAppError() to normalise unknown throws. Used by the HTTP helpers so a 500 never leaks detail.
- interface: class AppError(code, message, opts); NotFoundError; EntitlementError; ImmutableError; ValidationError; SourceUnavailableError; toAppError(unknown): AppError.
- external: 
- parameterise: Trim the code list to the next app's needs; keep the status map and userMessage split. EntitlementError and ImmutableError can stay as generic names.
- evidence: No dedicated test file; asserted indirectly in tests/entitlements/guard.test.ts, tests/content/articles.test.ts and the API tests.

## stridez / rate-limit-token-bucket  [platform]  reuse=5 maturity=4 coupling=low effort=S
- name: Token-bucket rate limiter with named rules and a store seam
- paths: src/lib/accounts/rate-limit.ts
- summary: A RateLimitStore interface with an in-memory implementation (20k key cap), named RATE_LIMITS rules (signInEmail, signInIp, registerIp, followUser, readUser, consentUser, exportUser, erasureUser), checkRateLimit returning a verdict and enforceRateLimit throwing an AppError rate_limited with Retry-After detail.
- interface: type RateLimitRule, RateLimitVerdict; interface RateLimitStore; rateLimitStore(); setRateLimitStore(store); resetRateLimits(key?); RATE_LIMITS; checkRateLimit(name, subject); enforceRateLimit(name, subject).
- external: env: REDIS_URL (documented swap point, not implemented)
- parameterise: Move RATE_LIMITS into per-app config; implement the Redis store before running more than one replica.
- evidence: Exercised through tests/accounts/api.test.ts, tests/billing/api.test.ts, tests/content/api.test.ts, tests/search/api.test.ts and tests/accounts/rights.test.ts; no dedicated unit file.

## stridez / security-headers-next-config  [platform]  reuse=5 maturity=4 coupling=low effort=S
- name: Security headers and Next build configuration
- paths: next.config.ts, tsconfig.json, eslint.config.mjs
- summary: HSTS, X-Content-Type-Options nosniff, X-Frame-Options DENY, Referrer-Policy and Permissions-Policy headers, poweredByHeader off, serverExternalPackages for pglite and postgres, optimizePackageImports, strict TypeScript and an ESLint 9 flat config.
- interface: next.config.ts exports headers(), poweredByHeader, serverExternalPackages, experimental.optimizePackageImports.
- external: 
- parameterise: Add a Content-Security-Policy (none is set), and make the HSTS max-age an environment decision.
- evidence: No test.

## tcktng / next-security-headers-and-middleware  [platform]  reuse=5 maturity=4 coupling=low effort=S
- name: Next.js security headers, embed exemption and body-size config
- paths: next.config.ts, src/middleware.ts, src/lib/image-hosts.ts, scripts/test-embed-headers.ts, scripts/test-download-csp.ts, scripts/test-upload-body-cap.ts
- summary: Production header set (nosniff, Referrer-Policy, Permissions-Policy, HSTS, X-Frame-Options with an /embed/* exemption) plus the middleware body-size knob and image remotePatterns derived from one host list.
- interface: next.config.ts headers(): X-Content-Type-Options nosniff, Referrer-Policy, Permissions-Policy (camera=(self) plus the Razorpay payment allowlist), HSTS, X-Frame-Options SAMEORIGIN except /embed/* (frame-ancestors *, negative-lookahead header source) (more: platform.md)
- external: 
- parameterise: Permissions-Policy payment origins, the /embed path, upload cap, image host list.
- evidence: Suites test-embed-headers, test-download-csp, test-upload-body-cap, test-middleware-gates.

## tcktng / audit-log  [platform]  reuse=5 maturity=4 coupling=low effort=S
- name: Append-only audit log with idempotent system entries
- paths: src/lib/audit.ts, src/app/api/webhooks/razorpay/route.ts (local auditSystem/alreadyAudited), prisma/schema.prisma (AuditLog model), scripts/test-admin-make-admin-audit.ts
- summary: One logging function for admin and system actions that never throws, plus a label sanitiser and idempotency checks for system events.
- interface: audit.ts: logAdminAction(input) (never throws, so an audit failure cannot undo the action), auditLabel(value, max=120) (more: platform.md)
- external: 
- parameterise: Actor model (User id), action vocabulary.
- evidence: Used by webhook mismatch audits (payment.amount_mismatch), discovery ingest, admin routes (more: platform.md)

## vep / append-only-audit-log  [platform]  reuse=5 maturity=4 coupling=low effort=M
- name: Append-only audit log with trigger, writer, query API and admin UI
- paths: packages/db/src/schema/identity.ts, packages/db/migrations/0001_audit_append_only.sql, apps/api/src/modules/identity/audit.ts, apps/api/src/modules/identity/audit-query.ts, apps/web/src/components/audit-trail.tsx, apps/api/test/audit-trail.test.ts
- summary: audit_log table made append-only by a Postgres trigger (reject_audit_mutation), a single writer used by every sensitive read and write, and a reader with filters, facets, a 500-row cap and a name for erased actors. Was initially write-only and unreadable, which was the lesson.
- interface: audit(db,{actorId,action,entity,entityId?,reasonCode?,payload?}); queryAuditLog(db,filter), auditActions(db), auditActors(db); routes GET /api/admin/audit and /api/admin/audit/facets
- external: Postgres trigger (plpgsql)
- parameterise: Escape % and _ in the action-prefix LIKE filter (not escaped today); add partitioning and retention; generalise actor model; decide how erasure interacts with the log (here the log is kept).
- evidence: audit-trail.test.ts, audit-gaps.test.ts, audit-regressions.test.ts

## vep / readiness-posture-report  [platform]  reuse=5 maturity=4 coupling=low effort=S
- name: Boot-time and admin readiness posture report
- paths: apps/api/src/modules/ops/readiness.ts, apps/api/test/readiness.test.ts
- summary: readinessReport() returns blocker, warning and ok findings (sso_header_trusted, session_secret, passport_key, demo_mode, provider_mode, named_operators), never leaks values, is logged at boot by logReadiness() and shown on the admin dashboard. Exists because 'it deployed' was being confused with 'it is production-safe'.
- interface: readinessReport() -> {ready, findings[{severity: blocker/warning/ok, ...}]} (reads process.env), logReadiness(); GET /api/admin/readiness
- external: env SESSION_SECRET, env PASSPORT_SIGNING_KEY_PEM, env DEMO_MODE, env TRUST_SSO_HEADER, env ADMIN_OPERATORS, env VEP_PROVIDER_MODE
- parameterise: Check list per app; optionally fail startup when blockers exist and NODE_ENV=production.
- evidence: readiness.test.ts

## web-dashboard / site-health-collectors  [platform]  reuse=5 maturity=4 coupling=low effort=M
- name: Uptime, SSL, DNS and Core Web Vitals collectors
- paths: src/collectors/uptime.js, src/collectors/ssl.js, src/collectors/dns.js, src/collectors/vitals.js, src/collectors/hostingLocation.js
- summary: Uptime probe that confirms a failure with 3 probes and treats WAF challenge pages as refusals, TLS certificate expiry with a 14-day warning on auto-renewing hosts, DNS records, PageSpeed field-data-first Core Web Vitals, and hosting location.
- interface: Collector functions per file, called from runner.js tasks
- external: PAGESPEED_API_KEY, UPTIME_*, VITALS_*, safeFetch from src/net.js
- parameterise: Thresholds and the confirm-probe count.
- evidence: Covered by the issue and uptime tests; bodies of ssl, dns and vitals read at header level only.

## web-dashboard / safe-html-templating  [experience]  reuse=5 maturity=4 coupling=low effort=S
- name: XSS-safe tagged-template HTML builder
- paths: dashboard/app.js
- summary: html`` tagged template auto-escapes every interpolation; raw() marks trusted markup; setHtml(el, tpl) renders and arms reveals; escapeHtml and safeLink (http/https only) cover attributes and hrefs. Zero dependencies and compatible with script-src 'self'.
- interface: html`...`, raw(value), escapeHtml(value), setHtml(el, template), safeLink(value)
- external: 
- parameterise: Split reveal arming out of setHtml, add array flattening tests and a nonce-free CSP recipe.
- evidence: Lines 20-80 and 677; progress.md records the move to XSS-safe rendering as part of the rebuild; the whole 25k-line UI is built on it.

## cohost / ssrf-safe-fetch  [platform]  reuse=4 maturity=4 coupling=low effort=S
- name: SSRF-safe outbound fetch for user-supplied URLs
- paths: lib/net/safe-fetch.ts, tests/unit/safe-fetch.test.ts, tests/unit/safe-fetch-predicate.test.ts, tests/unit/misc-import-safe-fetch.test.ts
- summary: safeGetText() resolves DNS and requires ALL addresses to be public, pins the connection to the validated IP, follows redirects manually and re-validates every hop, caps bytes and total time, and calls an isUrlAllowed hook for allow-lists. Built on net.BlockList after a lexical-blocklist version was bypassed with [::ffff:127.0.0.1], DNS rebinding and CGNAT.
- interface: safeGetText(url, SafeFetchOptions); isPublicIp(ip); lexicalUrlError(url); SafeFetchError.
- external: node:dns, node:net, node:http(s)
- parameterise: Byte cap, deadline, allowed content types, isUrlAllowed predicate, max redirects.
- evidence: Tests safe-fetch, safe-fetch-predicate, misc-import-safe-fetch; used by the calendar-feed fetcher and the listing importer.

## cohost / safe-error-and-public-bounds  [platform]  reuse=4 maturity=4 coupling=low effort=S
- name: Fixed-sentence errors, bounded public listings and prototype-safe lookups
- paths: lib/guest/safe-error.ts, lib/airbnb/safe-error.ts, lib/host-input/response-error.ts, lib/public-site/listing-limits.ts, lib/public-site/safe-keys.ts, lib/guest/ttl-cache.ts, lib/public-site/sitemap-limits.ts
- summary: Conventions turned into helpers: never store or show exception text (provider and DB messages leaked into host-visible log rows), cap every public listing query, look up host-typed keys with ownValue/Map so '__proto__' cannot crash a page, and use a single-flight stale-on-error TTL cache for public reads.
- interface: ownValue, groupInOrder; createTtlCache (guest copy); responseErrorMessage; per-page limit constants in listing-limits.ts.
- external: 
- parameterise: Limit constants (reviews 24, add-ons 100, properties 60, /stay 300, sitemap under 50k, availability 730 days / 2,000 rows).
- evidence: Tests: public-safe-keys, public-listing-limits, public-sitemap-limits, misc-response-error.

## content-machine / cm-global-status-banners  [experience]  reuse=4 maturity=4 coupling=low effort=S
- name: Connection and system-mode banners
- paths: dashboard/src/app/ConnectionBanner.jsx, dashboard/src/app/PublishingBanner.jsx
- summary: ConnectionBanner probes the server every 4s when unreachable and invalidates queries on recovery; PublishingBanner shows paused/off/test/live modes with a confirm-gated Resume. The second is a reusable system-mode banner pattern.
- interface: 
- external: @tanstack/react-query
- parameterise: Mode names and copy; probe endpoint.
- evidence: Rendered on every page; banner visible in home screenshots.

## evntx / provider-metrics-sentry-otel  [platform]  reuse=4 maturity=4 coupling=low effort=M
- name: Provider call metrics, integration health, Sentry and OpenTelemetry wiring
- paths: packages/core/src/observability/index.ts, packages/core/src/admin/integrations.ts, apps/web/src/instrumentation.ts, apps/web/src/instrumentation-node.ts
- summary: instrumentProviderCall records per-provider success and error counts in hourly Redis buckets (26 h TTL) feeding an integration_health view (down at 20 percent errors, degraded at 2 percent or any dead letter)
- interface: observability/index.ts: withSpan, recordProviderCall, instrumentProviderCall, recordDeadLetter, providerMetrics
- external: @sentry/nextjs ^10.76, @sentry/node ^10.76, @opentelemetry/sdk-node ^0.222, @opentelemetry/api ^1.9.1
- parameterise: Provider names, thresholds, bucket TTL; swap Redis buckets for Prometheus if you already run one.
- evidence: docs/modules/hardening.md and integrations.md; admin integrations page

## getfit / consent-ledger  [platform]  reuse=4 maturity=4 coupling=medium effort=M
- name: DPDP consent ledger with versioned notices and degradation
- paths: src/modules/consent/ledger.ts, src/modules/consent/purposes.ts, src/modules/consent/notices.ts, src/modules/consent/degradation.ts, src/modules/consent/enforcement.ts, src/modules/consent/index.ts
- summary: Append-only per-member ledger with a monotonically increasing sequence (several writes can share a millisecond); the latest entry by sequence is the state. A purpose registry (never bundled) lists withdrawal effects; notices are versioned and immutable per language; an entry requires a published notice; withdrawing biometric consent first issues a QR credential, then revokes the biometric one; a 24-hour cessation window is enforced.
- interface: recordConsent, currentState(member, purpose), purposes registry, notices by language/version
- external: 
- parameterise: Purpose registry and notice texts; legal wording is India (DPDP) specific.
- evidence: src/modules/consent has 5 test files and 47 cases.

## gmblr / read-only-api-proxy-coalescing  [platform]  reuse=4 maturity=4 coupling=medium effort=S
- name: Read-only same-origin API proxy with allowlist, query-stripping and shared upstream reads
- paths: server.mjs, scripts/verify-server.mjs
- summary: A backend-for-frontend proxy forwarding only GETs on an allowlisted path prefix with an allowlisted query per route, refusing encoded slashes/dots/NUL, never forwarding cookies or client headers, sharing one upstream read between identical concurrent requests for 1.5 s, capping uncached reads at 8 (503 + Retry-After), keeping only small complete JSON 200s, answering matching If-None-Match itself, and turning upstream 5xx/redirects/non-JSON into safe 502/404.
- interface: inline path test /^\/api\/(meetings/races/horses/venues)(\//$)/ (server.mjs near line 416); QUERY_NAMES table (route regex -> permitted query names); SHARE_MS=1500, SHARE_ENTRIES=100, SHARE_BYTES=200 KiB, UPSTREAM_MS=7000, UPSTREAM_CONCURRENCY=8
- external: node built-ins, env: API_ORIGIN
- parameterise: Make the allowlist, query names and limits configuration; export as a createProxy(options) module.
- evidence: Ten or more dedicated checks in verify-server.mjs (coalescing, busy 503, redirect, abort-on-leave, no-leak); 600 simulated desks.

## gmblr / redacted-json-logging-graceful-shutdown  [platform]  reuse=4 maturity=4 coupling=low effort=S
- name: Redacted JSON-line logging with crash and drain semantics
- paths: server.mjs, scripts/verify-server.mjs
- summary: One JSON line per page or error (t, level, event, method, path without query, status, ms), never addresses, headers, query strings or tokens; exceptions log only error.name; health checks and successful non-HTML responses are silent; uncaught errors log and exit 1; SIGTERM stops accepting and exits 0 after drain with a 10 s force exit.
- interface: log(level, event, fields); process.on('SIGTERM'/'uncaughtException'/'unhandledRejection')
- external: node built-ins
- parameterise: Add request ids, a log level env var, and optional shipping to a log provider; add the same pattern for the Python API (which has no structured logging).
- evidence: Two dedicated checks (log hygiene, crash and SIGTERM); documented lesson on message leakage.

## harness / hash-chained-audit-log  [platform]  reuse=4 maturity=4 coupling=low effort=S
- name: Hash-chained JSONL audit log with retention
- paths: server/control/audit.ts
- summary: Append-only audit log, one JSONL line per call, each line hash-chained to the previous; monthly files control/audit-YYYY-MM.jsonl, a head file, gzip of past months, 12-month or 50 MB retention that leaves an anchor so the chain stays verifiable.
- interface: append(entry), verify(), rotate/retain; entry holds key id, route, outcome and a redacted summary.
- external: node:crypto, node:zlib
- parameterise: Parameterise directory and retention numbers. GOTCHAS: always redact before hashing so the log can be shared; keep the anchor when pruning or verification breaks.
- evidence: TESTS: tests/runtime/control-audit.test.ts.

## picasso / envelope-encryption-kms  [platform]  reuse=4 maturity=4 coupling=low effort=M
- name: Envelope encryption with per-tenant KEK and KMS driver seam
- paths: src/lib/crypto/kms.ts, src/lib/crypto/envelope.ts, src/lib/crypto/errors.ts, src/lib/crypto/index.ts
- summary: LocalKmsDriver derives a per-tenant key-encryption key by HKDF-SHA256 from KMS_LOCAL_ROOT_KEY with the tenant id as salt, wraps data keys with AES-256-GCM (AAD tenantId/kekId, version byte 0x01) ...
- interface: KmsDriver (data-key generation and unwrap; types GeneratedDataKey, WrappedDataKey), LocalKmsDriver, AwsKmsDriver (refuses), getKms(); sealSecret ...
- external: node:crypto, KMS_DRIVER (local/aws), KMS_LOCAL_ROOT_KEY, KMS_KEY_ARN, AWS_REGION
- parameterise: Implement the AWS (or GCP/Vault) driver behind the existing interface; rotate root key story ...
- evidence: tests/unit/security/{envelope,custody-claim}.test.ts. AWS driver is not implemented (refuses).

## stridez / consent-ledger-notices-as-data  [platform]  reuse=4 maturity=4 coupling=medium effort=M
- name: Append-only consent ledger with machine-readable notices and a generated privacy page
- paths: src/lib/accounts/consent.ts, src/app/api/privacy/consent/route.ts, src/app/(main)/privacy/page.tsx, tests/accounts/consent.test.ts
- summary: A consents table that is append-only by trigger, five purposes (account, notifications_push, notifications_email, analytics, marketing_email), CONSENT_NOTICES as data with CONSENT_NOTICE_VERSION '2026-02-01', helpers to record, read and test consent, and a privacy page generated from CONSENT_NOTICES and RETENTION_SCHEDULE so policy text cannot drift from behaviour.
- interface: CONSENT_PURPOSES; CONSENT_NOTICE_VERSION; CONSENT_NOTICES; consentNotice; recordConsent; recordConsents; currentConsents; consentHistory; hasConsent; consentMap; analyticsAllowed; DEFAULT_REGISTRATION_CONSENTS; POST /api/privacy/consent.
- external: 
- parameterise: Replace purposes and notice text, make the legal basis wording jurisdiction-neutral (written for India's DPDP Act), parameterise the privacy-page generator with BRAND.
- evidence: tests/accounts/consent.test.ts (7 cases).

## stridez / data-rights-export-erasure-retention  [platform]  reuse=4 maturity=4 coupling=medium effort=L
- name: Data-subject export, erasure and retention enforcement
- paths: src/lib/accounts/rights.ts, src/app/api/privacy/export/route.ts, src/app/api/privacy/erasure/route.ts, tests/accounts/rights.test.ts
- summary: RETENTION_SCHEDULE as data; exportUserData emitting format 'stridez.dpdp.export/1'; eraseUser that tombstones the email, writes a receipt and preserves invoices and payments for their statutory period; enforceRetention for scheduled purges; applyConsentWithdrawal; and assertNotPaymentDriven, a guard so that nothing is ever withheld or erased because of non-payment. Requests are tracked in data_requests.
- interface: RETENTION_SCHEDULE; retentionRule; EXPORT_FORMAT; exportUserData; openDataRequest; completeExportRequest; requestExport; ERASURE_REASONS; tombstoneEmail; eraseUser; latestErasureReceipt; requestErasure; enforceRetention; applyConsentWithdrawal; assertNotPaymentDriven; POST /api/privacy/export and /api/privacy/erasure.
- external: 
- parameterise: Make the table list a registry that each module contributes to (the file is 875 lines and names every table by hand); rename the export format; support GDPR and CCPA retention rules; schedule enforceRetention (nothing schedules it today).
- evidence: tests/accounts/rights.test.ts (13 cases).

## stridez / audit-log-provenance  [platform]  reuse=4 maturity=4 coupling=medium effort=M
- name: Append-only audit trail and per-fact provenance stamps
- paths: src/lib/canon/audit.ts, src/lib/canon/provenance.ts, src/lib/content/audit.ts, src/lib/db/schema.ts
- summary: writeAudit, auditFor and recentAudit over the append-only audit_log table (two action vocabularies, canon AuditAction and ContentAuditAction, sharing one table), plus recordProvenance that stamps each ingested fact with source, method, trust (METHOD_TRUST) and a content checksum, and latestProvenanceForFields to answer where a value came from.
- interface: writeAudit; auditFor; recentAudit; recordProvenance; provenanceFor; latestProvenance; latestProvenanceForFields; METHOD_TRUST; trustOf; checksumOf; canonicalJson.
- external: 
- parameterise: Unify the two action vocabularies into one open enum plus a per-app extension; drop the racing-specific methods; collapse the duplicated canonicalJson.
- evidence: No dedicated audit or provenance test; covered through tests/ingestion/pipeline.test.ts, tests/ingestion/ops.test.ts and tests/canon.

## tcktng / ssrf-safe-outbound-fetch  [platform]  reuse=4 maturity=4 coupling=low effort=S
- name: DNS-pinned SSRF-safe HTTPS fetch and private-IP screen
- paths: src/lib/ssrf-agent.ts, src/lib/event-extraction.ts, src/lib/push.ts, scripts/test-ssrf-guard.ts, scripts/test-ssrf-pinning.ts, scripts/test-push-ssrf.ts
- summary: Resolve once, reject any private answer, dial the pinned address and re-check every redirect hop, for user-supplied URLs (AI extraction, push endpoints, scrapers).
- interface: ssrf-agent.ts: createCheckedHttpsAgent (lookup-time DNS pinning). event-extraction.ts (the helpers live in a domain file and should be moved out): isPrivateIp (handles ::ffff: and NAT64 hex forms), isSafeUrl, requestPinned (more: platform.md)
- external: 
- parameterise: Extract isPrivateIp/isSafeUrl/requestPinned/safeFetch out of event-extraction.ts into a standalone module. Size and time caps.
- evidence: Suites test-ssrf-guard, test-ssrf-pinning, test-push-ssrf, test-fetch-limits.

## tcktng / account-deletion-and-data-export  [platform]  reuse=4 maturity=4 coupling=high effort=M
- name: Account anonymisation and personal-data export
- paths: src/lib/account-deletion.ts, src/app/api/me/export/route.ts, src/app/api/me/route.ts, src/app/api/account/, scripts/test-account-deletion.ts
- summary: Deletion that anonymises rather than erases (so financial history stays consistent), enumerates every table that holds personal data in one transaction, then releases seat holds; paired with a self-service export.
- interface: anonymiseAccount(userId) returns { holdsReleased }. In one db.$transaction: delete push subscriptions, memberships, saved items, reminders, follows, waitlist, notifications, claims, enquiries (more: platform.md)
- external: 
- parameterise: The table list is the app's PII map; a generic module should provide a registry where each feature registers its own anonymise and export hooks.
- evidence: Suite test-account-deletion. Legal pages describe this behaviour (test-legal-pages).

## web-dashboard / issue-reconcile-engine  [platform]  reuse=4 maturity=4 coupling=high effort=L
- name: Issue engine: derive, reconcile, age, escalate
- paths: src/issues.js
- summary: Turns raw check results into a stable list of issues keyed siteId:rule that ages, escalates (tiers share a key and reopen even if acknowledged or snoozed), auto-resolves only when the input was actually evaluated, drops retired rules and removed sites, holds account-scope issues open when the provider is unreadable, and scopes growth rules out for monitoring-only clients.
- interface: reconcile, summarise, deriveSiteIssues, deriveAccountIssues, deriveMonitorIssues, deriveServerIssues, availableInputs, inputForRule, RULE_INPUTS, CONSEQUENCE, SERVICES, SEVERITY
- external: 
- parameterise: Rules and thresholds are monitoring-specific; the reconcile core (stable key, ageing, input-evaluated gate, escalation reopen) is the reusable part and needs extracting from the 2,270-line file.
- evidence: About 5 smoke titles on reconcile and escalation plus more in the broader suite. Silence-is-not-recovery rule documented in MONITORING.md.

## clinicos / express-api-bootstrap  [platform]  reuse=5 maturity=3 coupling=low effort=S
- name: Express API bootstrap
- paths: backend/src/app.js, backend/src/routes/index.js
- summary: Ordered pipeline: helmet, CORS allowlist, rate limiter, compression, JSON 10mb, morgan, routes, SPA static fallback, API 404, error handler, Socket.IO; trust proxy; production boot guards.
- interface: app.js entry, routes/index.js mount list.
- external: helmet, cors, compression, morgan, express-rate-limit, env PORT, env FRONTEND_URL, env RATE_LIMIT_MAX, env RATE_LIMIT_WINDOW_MS
- parameterise: CORS allowlist from env, per-route limiters, remove hardcoded production domain and unused X-Tenant-ID header.
- evidence: Production use; no tests; default limiter conflicts with 10 s polling (inferred).

## clinicos / error-handling-and-logging  [platform]  reuse=5 maturity=3 coupling=low effort=S
- name: Error handler and structured logging
- paths: backend/src/middleware/errorHandler.js, backend/src/config/logger.js
- summary: asyncHandler plus central errorHandler mapping Postgres codes (23505, 23503 to 409; 23514 to 400), masking 500s in production, winston JSON logging.
- interface: asyncHandler(fn), errorHandler(err, req, res, next), logger.
- external: winston, env LOG_LEVEL
- parameterise: Typed error class with codes, request-id correlation, Sentry hook.
- evidence: Production use; no tests; no error tracker integration.

## clinicos / request-audit-log  [platform]  reuse=5 maturity=3 coupling=low effort=S
- name: Immutable request audit log
- paths: backend/src/middleware/audit.js, backend/migrations/006_communication_audit.sql
- summary: Middleware wraps res.json and writes an audit_logs row for 2xx responses; the table is append-only via Postgres RULEs that ignore UPDATE and DELETE.
- interface: audit(action, resourceType) middleware; audit_logs table.
- external: 
- parameterise: Redaction, async write, resource-id extractor, retention.
- evidence: Production use; awaits INSERT before responding; failures swallowed; no failed-attempt logging; no tests.

## cohost / login-throttle-and-rate-limiter  [platform]  reuse=5 maturity=3 coupling=low effort=S
- name: In-memory rate limiter and failure-only login throttle
- paths: lib/rate-limit.ts, lib/auth/login-throttle.ts, tests/unit/auth-rate-limit.test.ts
- summary: Fixed-window in-memory limiter (Map capped at 50k entries with an unref'd cleanup timer) with peek/record/reset variants and a proxy-aware client-IP resolver (TRUSTED_PROXY_HOPS counted from the right; cf-connecting-ip ignored unless TRUST_CLOUDFLARE_HEADERS). The login throttle counts failures only, in three buckets (account+IP pair 10 per 15 min, IP 30 per 10 min, email 50 per 60 min), after an earlier version that counted every attempt locked users out.
- interface: rateLimit(key, limit, windowMs) -> {success, retryAfter}; rateLimitPeek / rateLimitRecord / rateLimitReset; getClientIp(request); LOGIN_LIMITS, loginThrottleKeys, isLoginBlocked, recordLoginFailure, clearLoginPair, clearLoginLocksAfterReset.
- external: env TRUSTED_PROXY_HOPS, env TRUST_CLOUDFLARE_HEADERS
- parameterise: Bucket limits and windows, key prefixes, MAX_ENTRIES; swap the Map for Redis/Postgres when scaling beyond one instance.
- evidence: Test auth-rate-limit.test.ts; used by dozens of public routes. Open audit items below keep maturity at 3.

## cohost / bounded-request-body-readers  [platform]  reuse=5 maturity=3 coupling=low effort=S
- name: Bounded request-body readers (size cap, bracket-flood guard)
- paths: lib/http/body.ts, lib/cleaning/body.ts, lib/payments/raw-body.ts, lib/guest/request-limits.ts, scripts/codemod-request-bodies.mjs, tests/unit/http-body.test.ts
- summary: Readers that refuse oversized bodies up front (declared length), abandon chunked bodies past the limit, and reject bracket floods before JSON.parse (a 25 MB nested-array body blocks the single thread for about 5 s). A codemod converts routes from request.json() (dry run by default, --apply to write).
- interface: readBodyBytes, readBoundedText, readBoundedJson, readJsonOrNull, exceedsBrackets, DEFAULT_JSON_LIMIT (256 KB), WEBHOOK_LIMIT (1 MB), MAX_JSON_BRACKETS (10,000); readJsonBody(request, maxBytes) and isPlainObject in cleaning/body.ts; readRawBody in payments/raw-body.ts; GUEST_JSON_MAX_BYTES (32 KB).
- external: 
- parameterise: Limits per route class.
- evidence: Unit tests exist, but lib/http/body.ts is used by NO route yet (TODO.md item 2, HIGH); only the cleaning checklist route, the guest webhook and guest endpoints use their own bounded readers. Maturity 3 for that reason.

## edubuddy / audit-hash-chain  [platform]  reuse=5 maturity=3 coupling=low effort=M
- name: Tamper-evident per-tenant audit log
- paths: src/server/audit/index.ts, src/db/schema/core.ts
- summary: recordAudit appends a SHA-256 hash-chained row (seq, prevHash, before/after json, reason, actorIsAgent) in the caller's transaction, enforces a reason for 13 sensitive actions, and verifyAuditChain re-walks the chain. No delete function exists by design.
- interface: recordAudit(session/null, {schoolId, entity, entityId, action, before, after, reason, ip}, tx?) -> {id, seq, hash}; verifyAuditChain(schoolId, since?) -> {valid, checked, brokenAtSeq, reason}; auditTrailFor; AuditReasonRequiredError; REASON_REQUIRED.
- external: drizzle-orm, node:crypto
- parameterise: Generic tenant key; REASON_REQUIRED as config; per-tenant advisory lock plus bounded retry (the code comment promises a retry that is not implemented); extend hash to cover actorRole, actorIsAgent and ip; UNIQUE(school_id, seq) does not constrain NULL-tenant rows; append-only is not enforced in the database (no trigger or revoke).
- evidence: Exercised by every postEvent in the engine tests; verifyAuditChain itself has no test, and CLAUDE.md's claimed append-only test does not exist.

## edubuddy / db-health-endpoint  [platform]  reuse=5 maturity=3 coupling=low effort=S
- name: Database round-trip health endpoint
- paths: src/app/api/health/route.ts
- summary: GET /api/health runs select 1 and returns {status, database (postgres or pglite), latencyMs, uptimeSec} or 503 degraded; used by the Railway healthcheck and the Docker HEALTHCHECK.
- interface: GET /api/health -> 200 {status:'ok', database, latencyMs, uptimeSec} or 503 {status:'degraded', database:'unreachable', error}.
- external: db client
- parameterise: Add a probe timeout, liveness versus readiness split, and hide error detail.
- evidence: Referenced by railway.toml and the Dockerfile; no tests. Returns the raw error message on failure; no timeout on the probe.

## isw / sentry-scrub-and-security-headers  [platform]  reuse=5 maturity=3 coupling=low effort=S
- name: Sentry init with PII scrubbing and a staged CSP and security-header set
- paths: apps/web/lib/config/sentry-scrub.ts, apps/web/instrumentation.ts, apps/web/sentry.client.config.ts, apps/web/sentry.server.config.ts, apps/web/sentry.edge.config.ts, apps/web/next.config.mjs, apps/club/next.config.mjs, apps/site/next.config.mjs
- summary: The scrub function is applied in all six Sentry.init calls; 5% trace sampling by default; unset DSN is a no-op. next.config.mjs sets HSTS, nosniff, X-Frame-Options, Permissions-Policy (camera only on the scanner), COOP, enforced CSP for frame-ancestors, base-uri and object-src, and the full CSP as Report-Only with a documented path to a nonce plus strict-dynamic policy. X-Robots-Tag noindex on the console.
- interface: sentry-scrub exports used by the three sentry.*.config files; next.config.mjs header builders.
- external: @sentry/nextjs ^10.75.0, SENTRY_DSN, NEXT_PUBLIC_SENTRY_DSN (baked at build), SENTRY_ORG, SENTRY_PROJECT, SENTRY_TRACES_SAMPLE_RATE
- parameterise: Extract the header builder as a function with allow-lists (image hosts, connect hosts) as parameters; add the worker.
- evidence: Documented in docs/launch-config.md and docs/runbook.md; headers evaluated at build time so env vars must exist at build. No dedicated spec confirmed; worker has no Sentry; no source maps uploaded.

## nitksaa / sentry-and-security-headers  [platform]  reuse=5 maturity=3 coupling=low effort=S
- name: Optional Sentry instrumentation and baseline security headers
- paths: instrumentation.ts, next.config.ts, src/app/robots.ts
- summary: Sentry initialised only when SENTRY_DSN is set (traces 0.1, sendDefaultPii false, nodejs and edge, onRequestError); next.config.ts sets nosniff, strict-origin-when-cross-origin, X-Frame-Options DENY, no X-Powered-By, serverActions body limit 25 MB and lists pg-boss, postgres and sharp as serverExternalPackages.
- interface: register() in instrumentation.ts.
- external: @sentry/nextjs, SENTRY_DSN, NEXT_PUBLIC_SENTRY_DSN
- parameterise: Add a Content-Security-Policy; this repo has none.
- evidence: No test of Sentry wiring; headers asserted indirectly. No CSP, no HSTS set in app code (platform proxy may add HSTS).

## planet-group / path-safe-id-and-traversal-guards  [platform]  reuse=5 maturity=3 coupling=low effort=S
- name: Tenant id/slug validation, path-containment checks and argv-only process spawning
- paths: apps/dashboard/src/lib/cities.ts (isValidCityId, isSafeSlug, deleteCityMedia), apps/dashboard/src/app/api/preview/[id]/[[...slug]]/route.ts (resolveDistFile), apps/dashboard/src/app/api/cities/[id]/media/route.ts (GET ?file=), tools/serve-site.mjs (resolveTarget)
- summary: Three small defences applied on every filesystem-touching route: a strict id/slug regex ^[a-z0-9-]+$, resolve-then-startsWith(root + path.sep) containment checks for every file served or deleted, and execFileSync with an argv array (never a shell string) when spawning tools. decodeURIComponent failure maps to a 400. Gotchas: The same helpers are copy-pasted in four places instead of one library. deleteCityEvent filters by an unvalidated slug (harmless but inconsistent). Symlinks are not resolved (no realpath). Containment check must keep the trailing separator, which all four copies do.
- interface: isValidCityId(id), isSafeSlug(slug), resolveDistFile(root, segments), resolveTarget(distRoot, urlPath), deleteCityMedia(cityId, relPath).
- external: node:path, node:fs
- parameterise: Rename the tenant id type; centralise into one lib with realpath containment; add a per-route test table of traversal payloads.
- evidence: Applied across the 20 API route files plus the static server. Tests: none

## stridez / observability-otel-sentry-events  [platform]  reuse=5 maturity=3 coupling=low effort=S
- name: Span, error capture and structured domain-event logging
- paths: src/lib/observability/index.ts
- summary: span(name, attrs, fn) wraps OpenTelemetry API spans, Sentry is loaded lazily only when SENTRY_DSN is set (sendDefaultPii false, tracesSampleRate 0.1), captureError and captureMessage route to Sentry or stderr, emit(DomainEvent) prints one JSON line to stdout for 18 named domain events, and timer() returns an elapsed-ms function. Repo rule: no console.log in src.
- interface: span<T>(name, attrs, fn); captureError(err, ctx); captureMessage(msg, ctx); emit(event: DomainEvent, attrs); timer(): () => number; type DomainEvent (18 members).
- external: @opentelemetry/api ^1.9, @sentry/node ^10.70 (dynamic import), env: SENTRY_DSN, OTEL_EXPORTER_OTLP_ENDPOINT
- parameterise: Make the DomainEvent union a per-app extension point and keep the generic ones (request, auth, billing, job, ingest). Add an OTel SDK bootstrap, since only the API package is installed.
- evidence: No tests reference this module (grep over tests finds none). Treat maturity as untested.

## stridez / content-guard-denylist-ci  [platform]  reuse=3 maturity=5 coupling=medium effort=S
- name: Repository-wide forbidden-content scanner with allow-list discipline
- paths: ci/content-guard.ts, ci/denylist.ts, tests/content-guard.test.ts
- summary: A tsx script that scans source, copy, comments and fixtures for banned operator domains, wagering phrases and forbidden identifiers across SCANNED_EXTENSIONS, skipping IGNORED_DIRS, with a tiny ALLOWED_PATHS list; it runs as the first CI job, alone, ahead of typecheck, lint and tests.
- interface: npm run guard; exports scanText and the denylist arrays; ALLOWED_PATHS.
- external: 
- parameterise: Make the denylist a config file and the scanner a generic 'forbidden patterns' gate (secrets, brand names, banned words); stop importing it from runtime code.
- evidence: tests/content-guard.test.ts (11 cases).

## tcktng / rate-limit-and-client-ip  [platform]  reuse=5 maturity=3 coupling=low effort=S
- name: In-memory rate limiter with trusted-proxy client IP
- paths: src/lib/rate-limit.ts, scripts/test-rate-limit-hops.ts, scripts/test-abuse-guards.ts
- summary: Sliding-window limiter with chained buckets, bounded text/id/JSON helpers and a client-IP resolver that only trusts vendor or configured proxy headers, counted from the right.
- interface: rateLimit(key, limit, windowMs), LimitCheck tuple, rateLimitChain(checks) (narrowest bucket first so one IP cannot exhaust a global ceiling for everyone), firstWithin(key, windowMs), rateLimited(retryAfter?, message?) returns a 429 Response, rateLimitKeyCount (more: platform.md)
- external: TRUSTED_PROXY_HEADER, TRUSTED_PROXY_HOPS
- parameterise: Replace the Map store with Redis/Upstash for multi-instance (the file says so). getIp trusts x-envoy-external-address first (Railway); make the platform header a config.
- evidence: Suites test-rate-limit-hops, test-abuse-guards, test-public-endpoint-limits, test-ai-endpoint-limits (more: platform.md)

## vep / llm-trace-cost-meter  [platform]  reuse=5 maturity=3 coupling=low effort=S
- name: LLM trace lines, cost meter and model_calls telemetry
- paths: apps/ai-gateway/gateway/tracing.py, packages/db/src/schema/ops.ts, apps/api/src/modules/pilot/turn.ts
- summary: Trace objects per call, CostMeter with blended cost per turn and deflection rate (limit 0.15 and alert 0.20 INR per turn), a TraceSink printing JSON lines to stdout, and the API-side model_calls table written per turn. Langfuse and Loki are mentioned in comments but not implemented.
- interface: new_trace(purpose, student_handle) -> Trace (event, finish); CostMeter (record(route,cost_inr), total_turns, blended_cost_per_turn, deflection_rate, status); TraceSink.emit(trace); API-side model_calls table (route, cost, latency, outcome)
- external: env LANGFUSE_HOST (declared, unused)
- parameterise: Real token-priced cost; pluggable sink (Langfuse, OTLP); persist the meter instead of process memory.
- evidence: load-test.mjs asserts deflection and cost per turn; ops dashboard reads model_calls

## vep / ci-secrets-scan  [platform]  reuse=5 maturity=3 coupling=low effort=S
- name: Zero-dependency secrets scanner for CI
- paths: scripts/check-secrets.mjs
- summary: Walks tracked source and fails on private-key blocks, AWS AKIA keys, sk- and pk- style keys, sk-ant- keys and hard-coded credential assignments. Ran clean on this repo.
- interface: node scripts/check-secrets.mjs; exit code 1 on findings
- external: node:fs
- parameterise: Pattern list and ignore paths; add entropy detection; consider gitleaks for history scanning.
- evidence: CI boundary job

## clinicos / superadmin-audit-log  [platform]  reuse=4 maturity=3 coupling=low effort=S
- name: Superadmin audit log
- paths: backend/migrations/028_superadmin_audit_logs.sql, backend/src/routes/superadmin.js, frontend/src/pages/superadmin/SuperAdminAuditLogs.jsx
- summary: Separate operator action log with filtered listing page.
- interface: GET /api/superadmin/audit-logs.
- external: 
- parameterise: Standard action vocabulary; log impersonation.
- evidence: Documented in God Mode 2.0; coverage depends on handlers remembering to log.

## edubuddy / security-headers-policy  [platform]  reuse=4 maturity=3 coupling=low effort=S
- name: Next.js security header set with per-route override
- paths: next.config.ts
- summary: Global headers nosniff, Referrer-Policy strict-origin-when-cross-origin, X-Frame-Options DENY and a restrictive Permissions-Policy, with /verify/:path* relaxed to SAMEORIGIN; poweredByHeader disabled.
- interface: headers() in next.config.ts.
- external: 
- parameterise: Per-app permissions policy, framing routes, add CSP and HSTS.
- evidence: Config only; no CSP and no HSTS; microphone and geolocation are granted for planned features not present in the UI.

## getfit / data-rights-requests  [platform]  reuse=4 maturity=3 coupling=medium effort=S
- name: Data-subject rights requests with deadlines
- paths: src/modules/consent/rights.ts, src/modules/consent/rights.test.ts
- summary: Tracks access, correction and erasure requests with a 30-day response clock and 7-day grievance clock, and states honestly what must be retained (e.g. tax records).
- interface: rights.ts create/resolve and deadline helpers
- external: 
- parameterise: Deadlines and retention list per jurisdiction.
- evidence: rights.test.ts.

## gmblr / scoped-db-role-provisioning  [platform]  reuse=4 maturity=3 coupling=medium effort=M
- name: Scoped serving-role provisioning and Railway PostgreSQL verification scripts
- paths: scripts/provision_railway_api.py, scripts/verify_railway_postgres.py, docs/runbooks/railway-backend.md
- summary: A one-time bootstrap reads Railway variables through the CLI, migrates over a temporary TCP proxy, creates a serving role with SELECT/INSERT on archives, SELECT/INSERT/UPDATE on mutable tables and no schema CREATE, proves those limits with has_*_privilege asserts, and writes DATABASE_URL, OPERATOR_TOKEN and PORT through stdin with --skip-deploys; a verifier runs PG integration tests in a random schema with secrets redacted.
- interface: python -m scripts.provision_railway_api --project --environment --database-service --api-service; python scripts/verify_railway_postgres.py --project --environment --service [--create-test-database]
- external: psycopg, Railway CLI, env: Railway variables DATABASE_URL, RAILWAY_TCP_PROXY_DOMAIN, RAILWAY_TCP_PROXY_PORT
- parameterise: Derive grants from table metadata instead of a hard-coded list; support rotation and repeat runs; abstract the Railway CLI behind a provider interface.
- evidence: Run once against empty staging 15 Sep 2026; docs state it is not a general release updater or rotation tool and it missed grants for later revisions.

## harness / exposure-tunnel-guard  [platform]  reuse=3 maturity=4 coupling=medium effort=S
- name: Public-exposure guard for tunnels
- paths: server/control/exposure.ts, server/control/listener.ts
- summary: Detects whether a URL is publicly exposed (a public-tunnel suffix list) and tightens limits accordingly; prints the Tailscale or Cloudflare commands instead of running them; a dedicated listener on 127.0.0.1:4319 serves only /mcp and /control/v1/*.
- interface: classifyExposure(url) and a listener factory restricting the path set.
- external: Tailscale or Cloudflare tunnels (user-run)
- parameterise: Update the tunnel suffix list. GOTCHAS: a temporal-dead-zone bug was once fixed in exposure.ts; keep module-level constants above their first use.
- evidence: TESTS: tests/runtime/control-exposure.test.ts, control-host.test.ts, control-door-hardening.test.ts.

## isw / dpdp-erasure-workflow  [platform]  reuse=4 maturity=3 coupling=high effort=M
- name: DPDP/GDPR erasure workflow (anonymise, not delete)
- paths: apps/web/lib/actions/data-protection.ts, packages/db/src/data-protection.ts, apps/web/lib/queries/data-protection.ts, apps/web/app/(dashboard)/admin/data-requests, apps/web/components/admin/data-requests-queue.tsx, apps/club/src/lib/actions, packages/db/prisma/schema.prisma (DataDeletionRequest)
- summary: Request intake from the member app and the website, a staff queue, anonymisation of personal fields across entities while keeping finance and audit rows, scrubbing of audit snapshots, and a record of what was erased versus kept (documented in the runbook). 1,200-line action file.
- interface: requestErasure(personId), reviewRequest, executeErasure(requestId), erasure completeness check.
- external: GRIEVANCE_OFFICER_NAME, GRIEVANCE_OFFICER_EMAIL, LEGAL_ENTITY_NAME
- parameterise: Registry where each module declares which of its columns hold personal data and how to anonymise them.
- evidence: erasure-completeness.spec.ts and club request-data-deletion.spec.ts; runbook section on DPDP erasure; PRD section 14.

## tcktng / signed-tokens-and-cron-auth  [platform]  reuse=4 maturity=3 coupling=low effort=S
- name: HMAC signed values and cron-endpoint authorisation
- paths: src/lib/tokens.ts, src/lib/cron-auth.ts, src/app/api/cron/
- summary: Purpose-bound HMAC signing for one-click links and a shared-secret check for externally triggered cron routes.
- interface: tokens.ts: signValue(value, purpose), verifySignedValue(value, purpose, signature), safeEqual (timing-safe). cron-auth.ts: isCronAuthorized(request) against CRON_SECRET. Cron routes: /api/cron/discover-events, discovery, expire-orders, post-event, reminders.
- external: JWT_SECRET, CRON_SECRET
- parameterise: Rename JWT_SECRET (it is an HMAC key, no JWT library is used for it).
- evidence: Used by email unsubscribe links and calendar feeds (more: platform.md)

## vep / dsr-export-erasure-retention  [platform]  reuse=4 maturity=3 coupling=high effort=M
- name: Data-subject export, erasure and retention workflow
- paths: apps/api/src/modules/consent/service.ts, packages/db/src/schema/identity.ts, apps/api/test/dsr-completeness.test.ts, docs/compliance/dpia.md
- summary: requestDsr (7-day due date), fulfilExport by the inversion rule (export every table keyed to the person unless named as excluded; response lists categories and notIncluded), fulfilErasure by tombstoning the user row and wiping content tables with an explicit keep-list and reason (grades, certificates, fee payments, audit log), and runRetentionJob. First version exported 7 of 27 tables, which produced the rule.
- interface: requestDsr, fulfilExport, fulfilErasure, runRetentionJob; GET /api/me/export, POST /api/me/erase
- external: 
- parameterise: Replace the hand-written table lists with a registry (table, owner column, export, erase, keep-reason) and a test that fails when a new user-keyed table is unclassified; set the due-date SLA and tombstone strings.
- evidence: dsr-completeness.test.ts; DPIA draft records the residual risk that erasure breaks the hash chain

## vep / ci-forbidden-pattern-boundary-scanner  [platform]  reuse=4 maturity=3 coupling=low effort=S
- name: Forbidden-pattern scanner (model-SDK boundary, biometric ban)
- paths: scripts/check-model-boundary.mjs
- summary: Fails the build if model-vendor SDK imports, endpoints or API-key names appear outside apps/ai-gateway, or if biometric patterns appear anywhere. Turns a non-negotiable architectural rule into a CI check.
- interface: node scripts/check-model-boundary.mjs
- external: node:fs
- parameterise: Rule table (pattern, allowed path, message) so any 'only X may touch Y' invariant is one entry.
- evidence: CI boundary job

## web-dashboard / monitor-self-check-and-maintenance-windows  [platform]  reuse=3 maturity=4 coupling=low effort=S
- name: Monitor self-check and planned maintenance windows
- paths: src/selfcheck.js, src/maintenance.js
- summary: If every site fails in one sweep, probe DNS of reference hosts; if the monitor itself is blind the sweep is discarded, a monitor_blind issue is raised and nothing is written to history. Maintenance windows (scope site, server or fleet, max 72h) let checks run but mark results planned and defer alerts.
- interface: selfcheck: assessSweep, probeEgress, REFERENCE_HOSTS, MIN_FLEET_FOR_INFERENCE; maintenance: parseWindow, isOpen, coveringWindow, expired, sortWindows, MAX_WINDOW_HOURS, SCOPES
- external: node:dns
- parameterise: Reference host list and minimum fleet size.
- evidence: About 3 smoke titles each on selfcheck/blind and maintenance.

## web-dashboard / hack-integrity-cloaking-detector  [platform]  reuse=3 maturity=4 coupling=medium effort=L
- name: Site hack and cloaking integrity check
- paths: src/collectors/integrity.js
- summary: 2,278-line check that fetches a site as a browser, as Googlebot and as mobile-from-Google to detect cloaking and conditional redirects (two confirmations required), finds hidden spam links, and compares against a per-site baseline that is never auto-refreshed.
- interface: Integrity check function and baseline accessors, surfaced by issues.integrityIssues
- external: safeFetch from src/net.js
- parameterise: Spam-pattern lists and baseline storage.
- evidence: About 36 smoke titles mention integrity or cloak. Body not read by this survey.

## web-design / uptime-ssl-monitor  [platform]  reuse=4 maturity=3 coupling=low effort=S
- name: Uptime and SSL expiry monitor
- paths: tools/check_uptime.py, architecture/monitoring_sop.md
- summary: Threaded HTTP uptime check (8s timeout, 200-399 is up) plus SSL expiry via TLS handshake and GA4 ID auto-detect, with Telegram alert only on status change.
- interface: python tools/check_uptime.py reads and writes inventory.json sites; POST /api/trigger-uptime.
- external: requests, ssl/socket stdlib, TELEGRAM_BOT_TOKEN, TELEGRAM_CHAT_ID
- parameterise: Inventory path, timeout, worker count, SSL thresholds (30/14 days), pluggable alert sink, DB instead of JSON; remove verify=False and CERT_NONE.
- evidence: Used by server.js scheduler and /api/trigger-uptime on 3 real sites; no tests; SOP says 5-minute cron but code runs every 24h.

## cc / health-and-env-diagnostics  [platform]  reuse=5 maturity=2 coupling=low effort=S
- name: Health endpoint and env diagnostics
- paths: src/app.ts, Dockerfile, docker-compose.yml, agencyos/src/app/api/debug/route.ts
- summary: Two patterns: (1) GET /health -> {status:'ok', timestamp} wired into Docker HEALTHCHECK/compose healthcheck (good, tested); (2) a Next route /api/debug that reports DB connectivity + row counts + which env vars are set (useful idea, unsafe as written).
- interface: GET /health -> 200 {status, timestamp}; GET /api/debug -> {database:{connected,message,counts}, env:{VAR:'Set'/'Missing'}}
- external: env names checked: AUTH_SECRET, NEXTAUTH_SECRET, NEXTAUTH_URL, GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, DATABASE_URL, NODE_ENV
- parameterise: Admin-only (or build-time secret header) env diagnostics that reports only set/unset; separate liveness vs readiness (DB ping); version/commit field
- evidence: /health has tests; /api/debug verified on a running build: unauthenticated 200

## edubuddy / ledger-invariant-checks  [platform]  reuse=3 maturity=3 coupling=medium effort=M
- name: Ledger invariant checker with persisted runs
- paths: src/server/ledger/invariants.ts, src/db/schema/fees.ts
- summary: Eight named, independently reported integrity checks (balanced postings, global balance, hash chain, receivable vs invoices, concessions reconcile, receipt coverage, no orphan intents, invoice status projection) run per tenant and persisted to ledger_invariant_runs with drift amounts.
- interface: runInvariantChecks(schoolId, {persist}) -> {id, results[], passed, eventsChecked, durationMs}; latestInvariantRun; each result {check, label, passed, detail, driftPaise}.
- external: drizzle-orm
- parameterise: Checks 1-3 are generic; 4-8 are fee-domain SQL. Introduce a Check interface and per-app registration, add keyset pagination (checkHashChain loads every event and posting into memory), and add a scheduler that pages on failure (nothing runs it today).
- evidence: 2 tests (clean ledger passes; in-place UPDATE of an event fails hash_chain; deleted posting fails balanced_postings and global_balance). Seed runs it at the end of db:reset.

## evntx / dpdp-privacy-ops  [platform]  reuse=3 maturity=3 coupling=medium effort=L
- name: Privacy operations: requests, breach register, export, anonymise, retention, termination
- paths: packages/core/src/privacy/export.ts, packages/core/src/privacy/requests.ts, packages/core/src/privacy/register.ts, packages/core/src/privacy/retention.ts
- summary: Data-subject request register, breach register with a 72 hour overdue flag, anonymise-contact, tenant data export zip, termination purge after a 30 day grace, retention schedule
- interface: privacy/requests.ts: createDpdpRequest, listDpdpRequests, searchDataPrincipals, anonymiseContact, fulfilDpdpRequest
- external: node:zlib (zip), storage module for the export file
- parameterise: Legal timelines (marked VERIFY with counsel), entity list to export and anonymise, retention table
- evidence: docs/RETENTION.md and SECURITY.md; settings/privacy pages; hardening tests

## isw / system-health-self-healing  [platform]  reuse=3 maturity=3 coupling=high effort=M
- name: System health checks with safe lazy auto-repair
- paths: apps/web/lib/health, apps/web/lib/actions/system-health.ts, apps/web/app/(dashboard)/admin/health, apps/web/app/api/internal/health-report
- summary: 16 stuck-state checks (orders, billing, members, messaging, webhooks, automation, website), 6 safe auto-repairs, an atomic slot claim in WebsiteSetting ('health:auto-pass', 5-minute throttle), advisory-lock repairs and HEALTH_AUTO_HEAL. Replaces timers with a lazy in-request pass because no scheduler exists.
- interface: runHealthChecks(), repair(checkId), lazy pass hook.
- external: HEALTH_AUTO_HEAL
- parameterise: Check registry so each module contributes its own checks; the engine stays generic.
- evidence: system-health.spec.ts; section 'System health and self-healing' of docs/runbook.md; HEALTH_AUTO_HEAL is forced off in the e2e env so it does not repair rows other specs create on purpose.

## vep / hash-chained-integrity-log  [platform]  reuse=3 maturity=3 coupling=medium effort=S
- name: Per-subject hash-chained tamper-evident log
- paths: apps/api/src/modules/pilot/integrity-log.ts, packages/db/src/schema/pilot.ts, apps/api/test/integrity-log.test.ts
- summary: Each turn row stores content_hash and prev_hash (sha256 of prev/seq/role/content, GENESIS_HASH of 64 zeros) with unique (student_id, seq) and a verifyChain() walker. appendTurn reads the last row then inserts, so concurrent writers race into a unique-index 500. The chain intentionally breaks on erasure (DPIA risk).
- interface: appendTurn(ctx,...), verifyChain(ctx,studentId), hashTurn, GENESIS_HASH
- external: node:crypto
- parameterise: Subject key and payload fields; wrap append in a transaction with an advisory lock or retry on unique violation; define the erasure policy up front.
- evidence: integrity-log.test.ts; DPIA draft discusses the erasure conflict

## web-dashboard / credential-resolver-openbao  [platform]  reuse=3 maturity=3 coupling=low effort=S
- name: Credential resolver with OpenBao
- paths: src/openbao.js, src/store.js
- summary: AppRole login to an HTTPS-only OpenBao KV v2 mount with a per-group field allowlist and 5-minute cache; store.getCredentials applies the precedence env var, then OpenBao, then decrypted stored value, and the API only ever returns redacted shapes.
- interface: configuration, loadCredentials, createCredentialProvider, getCredentials, GROUPS, DEFAULT_PREFIX
- external: OPENBAO_ADDR, OPENBAO_ROLE_ID, OPENBAO_SECRET_ID, OPENBAO_SECRET_PATH_PREFIX
- parameterise: GROUPS maps credential groups to allowed fields; replace with the new app's groups.
- evidence: About 4 smoke titles mention OpenBao; no production use stated.

## web-design / wp-audit-remediation-sop  [platform]  reuse=3 maturity=3 coupling=low effort=S
- name: WordPress audit and cleanup SOP with report schema
- paths: architecture/wordpress_audit_and_cleanup_sop.md, architecture/wp_audit_remediation_schema.json
- summary: Five-phase protocol: wp db export backup, core verify-checksums, autoload under 800KB, safe Elementor JSON edits, wp-config hardening, LiteSpeed purge, with a JSON report schema.
- interface: SOP plus JSON schema.
- external: 
- parameterise: Site list, thresholds.
- evidence: Documents real remediation rounds 3-8; not backed by code here (audit_legacy_wordpress.py is absent).

## mrko / ssrf-guarded-link-preview  [platform]  reuse=4 maturity=2 coupling=low effort=S
- name: Link unfurl with SSRF guard
- paths: agency-os/src/app/api/kb/fetch-link/route.ts
- summary: Authenticated GET ?url= with isSafeUrl (http/https only, blocks localhost and private IPv4) returning page metadata; guard misses IPv6, 0.0.0.0, DNS rebinding and redirects.
- interface: GET /api/kb/fetch-link?url=.
- external: fetch
- parameterise: Resolve and re-check IPs, block link-local and metadata ranges, validate redirects, cap size and time, share as safeFetch.
- evidence: Only route with an SSRF check; incomplete.

## assetbot / inmemory-sliding-window-rate-limiter  [platform]  reuse=4 maturity=1 coupling=low effort=S
- name: In-memory sliding-window rate limiter (per chat and user)
- paths: /home/user/nikhil-furtado/oc/assetbot.py
- summary: Class RL(window=3600, maxhits=10) with allow(chat_id, user_id): keeps a per-key list of timestamps, prunes entries older than the window on each call, rejects when the count reaches maxhits. Wired into the oc handler, which replies 'Rate limit hit. Try again later.'. Exists only in the oc prototype; the main bot has no rate limiting.
- interface: rl = RL(window=3600, maxhits=10); rl.allow(chat_id, user_id) -> bool; instance kept in app.bot_data['rl']. Keys are (chat_id, user_id) tuples.
- external: 
- parameterise: Make the key a callable; accept limits per action (stricter for Envato browser jobs and /generate than for cheap commands); return remaining/retry-after seconds so the reply can say when to retry; use time.monotonic(); optional Redis or SQLite backing so limits survive restarts; add a periodic purge of idle keys.
- evidence: Only in the oc prototype, whose file is a shell heredoc that does not parse as Python; logic is simple and self-evidently correct but never shown running; no tests.

## edubuddy / consent-vault-access-log  [platform]  reuse=4 maturity=1 coupling=medium effort=L
- name: Consent records, data-access log, erasure and retention tables
- paths: src/db/schema/compliance.ts
- summary: consent_records (12 purposes, versioned by supersede, verification method, policy version), data_access_log, erasure_requests with dual approval and retention exceptions, retention_policies with statutory minimums.
- interface: tables consent_records, data_access_log, erasure_requests, retention_policies.
- external: 
- parameterise: Purposes and policy text per product; implement withdrawal propagation in the same transaction as denormalised flags.
- evidence: Schema only; no logic, no tests. aadhaarEnc is described as encrypted but no encryption code exists.

## edubuddy / sensitive-case-register  [platform]  reuse=3 maturity=1 coupling=medium effort=M
- name: Need-to-know incident register with view log and anonymous reports
- paths: src/db/schema/safety.ts
- summary: incidents (committee ownership, statutory due date, sealed parties), incident_access_log recording every view, edit and export with purpose, and anonymous_reports using a SHA-256 claim-token hash, day-precision dates and a coarse reporter kind.
- interface: tables incidents, incident_access_log, anonymous_reports.
- external: 
- parameterise: Generic committee and category enums.
- evidence: Schema only; no code.
