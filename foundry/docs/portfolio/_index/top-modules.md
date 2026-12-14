# Strongest modules (reuse x maturity >= 12)

| score | category | repo | id | summary |
|---|---|---|---|---|
| 25 | database-data | cohost | prisma-client-hardening | PrismaClient singleton whose $use middleware runs cleanDeep over every query's arguments (drops NUL bytes, replaces lone UTF-16 s… |
| 25 | content-seo-marketing | cohost | seo-jsonld-sitemap-kit | jsonLdScript() serialises structured data safely for <script> tags (escapes <, >, &, U+2028/9 so a guest review cannot break out)… |
| 25 | devops-deploy | content-machine | safe-boot-preflight | Refuses to start when it would be unsafe: no APP_PASSWORD on a public bind, no mounted volume, unwritable data dir, a damaged SQL… |
| 25 | auth-identity | content-machine | password-session-auth | One door for a password: POST /api/auth/login returns a random session token stored only as a sha256 hash in auth_sessions, bound… |
| 25 | observability-security | content-machine | ssrf-guard | Resolves the host, refuses private/loopback/link-local targets, re-checks the actual connected peer IP after connect (defeats DNS… |
| 25 | observability-security | content-machine | secret-redaction-logging | lib_redact scrubs stdout/stderr and log text: values of secret-named env vars, a by-value registry of live channel tokens, token … |
| 25 | devops-deploy | content-machine | backup-restore-offsite | Uses the SQLite online backup API, runs an integrity check, adds a media tarball and a sha256 manifest, rotates old sets, and upl… |
| 25 | observability-security | content-machine | health-endpoint-probes | /api/health returns healthy, degraded or unhealthy, with HTTP 503 when unhealthy so the platform and uptime monitors notice. Prob… |
| 25 | jobs-queues-cron | content-machine | supervised-background-loops | A small runtime for background work inside one server process: asyncio loops each on their own clock (autonomy pulse 900s, postin… |
| 25 | ai-llm | content-machine | llm-gateway-failover | The single door to models: generate_text, generate_json, extract_json, provider_status. Chain Anthropic then Gemini with a failed… |
| 25 | messaging-notifications | content-machine | telegram-notifier-ops-alerts | lib_telegram sends through the Bot API with a Result object, retry on 5xx/429, fallback from HTML parse mode to plain text, deliv… |
| 25 | testing-qa | content-machine | fake-network-test-harness | conftest.py forces a temporary DB_PATH and GENERATED_MEDIA_DIR, removes the run folder at the end, switches off slow or paid feat… |
| 25 | rbac-tenancy | evntx | rls-tenancy-foundation | Every tenant table has tenant_id with RLS ENABLED and FORCED and one tenant_isolation policy; two NOBYPASSRLS roles (owner for mi… |
| 25 | database-data | evntx | drizzle-post-sql-migration-runner | drizzle-kit generated migrations followed by hand-written NNN_*.sql files (grants, RLS, functions, append-only, reporting indexes… |
| 25 | rbac-tenancy | evntx | rbac-capability-matrix | A single B1_MATRIX (16 capability rows by 6 roles) and CAPABILITIES map drive can/assertCan/canAccess, grants (full, read, own_ev… |
| 25 | rbac-tenancy | evntx | trpc-procedure-ladder | Procedure ladder publicProcedure -> authedProcedure -> tenantProcedure (runs the call inside withTenant, ctx.svc is the service C… |
| 25 | auth-identity | evntx | staff-email-otp-sessions | Email 6-digit code stored as HMAC-SHA256 of challengeId:code with a 10 minute TTL; 5 requests per email per 15 min, 20 per IP, 50… |
| 25 | observability-security | evntx | envelope-field-encryption | AES-256-GCM field format enc:v1:<keyVersion>:<iv>:<ct>:<tag> with AAD tenant:<id>/<field>; a KeyProvider interface (local master … |
| 25 | observability-security | evntx | audit-log-request-context | audit(ctx, {action:'subject.verb', before, after, reason}) writes to the append-only audit_log inside the same transaction, picki… |
| 25 | observability-security | evntx | redis-rate-limit-lockout-client-ip | hitRateLimit uses INCR plus EXPIRE NX in a MULTI for fixed windows and counters for lockouts |
| 25 | observability-security | evntx | security-headers-csp-nonce | Per-request nonce Content-Security-Policy with strict-dynamic (production adds upgrade-insecure-requests and HSTS), COOP and CORP… |
| 25 | jobs-queues-cron | evntx | jobs-bullmq-runtime | enqueueJob(ctx, ...) inserts a job_run row in the caller's transaction and adds the BullMQ job after commit (jobId = job_run.id);… |
| 25 | testing-qa | evntx | testing-rls-golden-acceptance-harness | Vitest suites per package with global setups that migrate an isolated database; RLS suite that auto-discovers every tenant table;… |
| 25 | dev-process-agents | evntx | agent-task-brief-template | Fourteen briefs share one template: role statement, owned paths, contract references, FR ids that tests must cite, e2e and visual… |
| 25 | dev-process-agents | evntx | architecture-contract-doc | One build contract: pinned stack, money rules, tenancy rules, module boundaries (only @manch/core writes tables), job and webhook… |
| 25 | design-tokens-theme | evntx | datum-design-tokens | One 752-line CSS file holding surface/ink/line/signal/state/viz tokens as hex custom properties for light and dark, the shadcn al… |
| 25 | ui-component | evntx | ui-core-controls | Buttons (8 variants, 8 sizes, loading, asChild), fields with field-edge borders and 16px mobile text, 2px square checkbox, ink-tr… |
| 25 | ui-component | evntx | ui-overlays | Dialog, alert dialog, side sheet with scroll body, vaul drawer for phones, popover, hover card and menus with 4px radius, shadow-… |
| 25 | ui-component | evntx | sidebar-primitive | shadcn sidebar adapted: provider with cookie state, Ctrl/Cmd+B, 14.5rem expanded, 3.5rem icon rail, 18rem mobile sheet, rail hand… |
| 25 | ui-component | evntx | data-table | TanStack Table 8 wrapper with sort, global search, faceted filters, column visibility, density switch, selection with floating bu… |
| 25 | other | evntx | india-locale-formatting | Lakh/crore grouping, compact L and Cr, amount in words, rupee-to-paise parsing, basis points, milli-unit quantities, date styles,… |
| 25 | payments-billing | getfit | money-engine-paise | All money is bigint paise. Provides largest-remainder allocate(), half-up mulDivRound, day and plan-change proration, versioned G… |
| 25 | rbac-tenancy | getfit | rbac-permission-matrix | 30 permissions (e.g. 'members:read'), a ROLE_MATRIX over 5 roles, PERMISSION_CLASS mapping to a ChangeKind (view/add/edit/delete)… |
| 25 | testing-qa | getfit | source-reading-invariant-tests | Vitest tests that read source files and SQL as text to enforce rules: no app code may call can() or assertCan(), exports must not… |
| 25 | testing-qa | getfit | playwright-e2e-axe-suite | 21 specs; accessibility.spec.ts runs axe over about 60 routes in both themes, design-system.spec.ts enforces docs/DESIGN.md, and … |
| 25 | testing-qa | getfit | vitest-quality-gate-config | vitest includes src/**/*.test.ts(x) and drizzle/**/*.test.ts, aliases @ and stubs server-only; npm run verify = check:money, type… |
| 25 | design-tokens-theme | getfit | akhara-design-tokens | 955-line Tailwind v4 stylesheet. Three token scopes (:root light, .dark, [data-board] landing) of grounds, ink steps, accent, fou… |
| 25 | design-tokens-theme | getfit | theme-boot-and-toggle | Inline boot script reads localStorage akhara-theme (falls back to prefers-color-scheme), toggles the .dark class on <html> and re… |
| 25 | ui-component | getfit | button-family | Five variants (primary, secondary, ghost, danger, link) and three sizes (32/36/40px, raised to 44px on coarse pointers), loading … |
| 25 | forms-validation | getfit | form-controls | A Field wrapper supplies a FieldStatus context so child controls get aria-invalid, aria-required and aria-describedby automatical… |
| 25 | ui-component | getfit | panel-description-list | The white 12px-radius bordered card with header/body/footer slots, the small uppercase section label, and dt/dd description and s… |
| 25 | ui-component | getfit | stat-card-bucket-row | The dashboard vocabulary: a stat card with a stretched link and pointer-events layering so inner popovers still work, and 56px bu… |
| 25 | layout-page-template | getfit | page-header-body-greeting | Standard page chrome: one h1, optional description and one primary action; PageBody centres content at max 100rem with px-4/6/8 g… |
| 25 | dev-process-agents | getfit | design-doc-and-brand-rules | 35KB design doc written from what shipped (tokens, WCAG ratios, rules, lessons, retired directions), plus a product brief with br… |
| 25 | testing-qa | getfit | design-e2e-assertion-suite | Asserts computed styles rather than screenshots: type scale, typefaces, tracking, pills, depth and corners, row pitch, measure, t… |
| 25 | ui-component | gmblr | live-region-and-focus-management-kit | One always-mounted role=status aria-live=polite aria-atomic region; say()/announce() clear then re-set (or append a nbsp) so an i… |
| 25 | content-seo-marketing | gmblr | public-static-page-kit-inline-css | Zero-JS pages whose CSS is inline so they work when everything else has failed: system-ui 18px/1.6, 44rem measure, TOC of 44px li… |
| 25 | database-data | harness | sqlite-entity-store | node:sqlite (built-in, Node >=22.13) store at <dataDir>/harness.sqlite with WAL, synchronous=NORMAL and busy_timeout=5000. 19 ent… |
| 25 | database-data | harness | sqlite-migration-ladder-sidecar | A second database (<dataDir>/integrations.sqlite, lazily created) whose schema is an append-only MIGRATIONS array applied by PRAG… |
| 25 | observability-security | harness | secret-store-and-redactor | SecretStore backed by the OS keychain through Electron safeStorage with in-memory and environment fallbacks, plus a redactor that… |
| 25 | observability-security | harness | ssrf-safe-net-gate | The single outbound door for user-configured URLs. Resolves every A/AAAA answer, judges each with a BlockList (private, loopback,… |
| 25 | observability-security | harness | rate-limit-and-lockout | Per-key token buckets (read 120/min burst 60, write 30/min burst 10; public tunnels 60/10; whole install 600/min) and an escalati… |
| 25 | third-party-integrations | harness | idempotency-keys | Idempotency-Key handling persisted in api_idempotency: 24 h retention, request-fingerprint comparison, 409 while the first reques… |
| 25 | messaging-notifications | harness | signed-webhook-push-outbox | Outbound event push signed as Standard Webhooks (webhook-id, webhook-timestamp, webhook-signature: v1,<b64>) or Hermes V2 HMAC. O… |
| 25 | ai-llm | harness | subprocess-runner-and-env-stripping | Runs vendor CLIs without a shell, prompt on stdin, in their own process group, with killTree (taskkill /T on Windows). providerEn… |
| 25 | ai-llm | harness | usage-ledger-metering | A Proxy-metered adapter choke point records one UsageRecord per model call (tokens, cost, outcome); 90 days of rows with a durabl… |
| 25 | app-shell-desktop-mobile | harness | electron-secure-shell | Electron main embeds startServer() on a random loopback port, with a preload bridge exposing exactly openPath, pickFolder, platfo… |
| 25 | testing-qa | harness | test-infra-fixtures-and-cleanup | node:test via tsx with a preload that deletes mkdtemp folders at process end (the suite once filled a disk with tens of thousands… |
| 25 | dev-process-agents | harness | adr-decision-records | MADR 4.0 decision records 0001 to 0019, each with a Confirmation section naming tests, plus code that lists and reads them in-app. |
| 25 | design-tokens-theme | harness | contrast-solving-palette | OKLab/OKLCH solver that derives 17 colour roles with enforced pair ratios (ink 7:1, mute and accentText 4.5:1, control 3:1), four… |
| 25 | design-tokens-theme | harness | fluid-type-space-scale | Utopia-style fluid clamp scale from 360 to 1440px (steps -2..5 plus display-l/xl), space steps 3xs..3xl (2,4,8,12,20,32,52,84,136… |
| 25 | ui-component | isw | ui-button-cva | Variants primary (orange gradient, ink text), secondary, dark, ghost, destructive, outlineDestructive, link; sizes sm h-7, md h-9… |
| 25 | forms-validation | isw | site-form-kit | Server-action forms built for hostile and flaky conditions: Field wires aria-invalid and aria-describedby, inputs are min-h-12 wi… |
| 25 | ui-component | nitksaa | ui-feedback-alert-empty-skeleton | The feedback trio the conventions mandate instead of bare spinners or toasts: Alert tones neutral/info/success/warning/danger (ro… |
| 25 | testing-qa | nitksaa | a11y-measurement-harness | Playwright + @axe-core/playwright projects (desktop, mobile Pixel 5, a11y) that measure min font size, line-height, target sizes,… |
| 25 | dev-process-agents | nitksaa | ui-conventions-contract | A short written contract that every contributor and agent follows: use src/components/ui/*, tokens only (no raw hex or Tailwind p… |
| 25 | rbac-tenancy | picasso | tenant-rls-scoped-db | Two-connection Postgres client. Every tenant-facing query runs inside withTenant(ctx, fn): a transaction that drops to the NOLOGI… |
| 25 | observability-security | picasso | secret-redaction-leak-guard | Ordered detectors (bearer, URL query credential, labelled credential, basic auth, sk- keys, AKIA ids, JWT, prefixed tokens, long … |
| 25 | devops-deploy | picasso | typed-env-config | EnvReader parses with zod and never throws; it collects EnvProblem{key, severity, message}. readEnv(source) is pure and testable.… |
| 25 | dev-process-agents | picasso | architecture-tests-import-rules | A 552-line test file asserting: domain is pure; no provider brand names outside adapters and registry; only src/lib/credentials m… |
| 25 | devops-deploy | picasso | ci-railway-deploy | GitHub Actions check job with a pgvector service (npm ci, db:setup, typecheck, test, craft:verify, golden, trace --check, playwri… |
| 25 | database-data | stridez | db-dual-driver-migrations | One Drizzle schema and one SQL migration history served by postgres-js when DATABASE_URL is set and by embedded PGlite (persisted… |
| 25 | auth-identity | stridez | auth-sessions-password | scrypt password hashing via node:crypto (N=2^15, r=8, p=1, parameters recorded in the hash string, needsRehash upgrades at login,… |
| 25 | testing-qa | stridez | testing-pglite-harness | Vitest 4 with jsdom, a server-only stub, a per-suite isolated PGlite database migrated from the real SQL history (no DB mocking, … |
| 25 | testing-qa | stridez | e2e-playwright-quality-gates | Mobile (412x915) and desktop projects on chromium, reduced motion, running against next start; specs for smoke, today, race-card,… |
| 25 | devops-deploy | stridez | ci-github-actions-pipeline | Jobs: content-guard (runs first and alone), typecheck, lint, test (migrate plus coverage), postgres (a postgres:16 service runnin… |
| 25 | design-tokens-theme | tcktng | theme-switcher-ssr-cookie | Cookie eb_theme (1 year, SameSite=Lax) drives html[data-theme] and data-theme-pref on the server; an inline ES5 head script resol… |
| 25 | observability-security | web-dashboard | secrets-at-rest-and-password-hash | AES-256-GCM encryption of stored credentials (enc:v1:iv:tag:ct) keyed from one env secret, scrypt password hashing with a strict … |
| 25 | auth-identity | web-dashboard | session-auth-login-throttle | Owner login from a scrypt hash or plaintext env, opaque 32-byte in-memory sessions in an HttpOnly SameSite=Strict cookie, optiona… |
| 25 | rbac-tenancy | web-dashboard | default-deny-role-access-gate | Per-role allowlist of method plus path patterns compiled to regexes that match Express routing, requireAccess (default deny), req… |
| 25 | database-data | web-dashboard | atomic-json-store-write-queue | The persistence core inside the 5,476-line store: a single serialised enqueueWrite chain, atomicRewrite (temp file, fsync, rename… |
| 25 | observability-security | web-dashboard | ssrf-safe-fetch | safeFetch resolves and validates every hop against reserved and private ranges, follows redirects by hand (max 5), caps body size… |
| 25 | jobs-queues-cron | web-dashboard | scheduler-catchup-and-job-runner | Interval jobs recorded in state.last_run so overdue jobs run on boot (staggered 5s + index*20s, jitter 0.85-1.15), zone-aware tim… |
| 25 | messaging-notifications | web-dashboard | alert-gating-quiet-hours-deferral | Category and severity gates with defaults (critical availability, security and domain always notify), burst summary above 5, 6 pe… |
| 25 | documents-pdf-export | web-dashboard | pdf-render-service | Lazy-loaded puppeteer-core against system Chromium launched per call, a counting-semaphore gate (overall 2, public lane 1, queue … |
| 25 | observability-security | web-dashboard | http-hardening-and-error-reference | Ordered middleware: own gzip/brotli compression, X-Request-ID and counters, dataEpoch write counter, webhooks before the JSON par… |
| 25 | testing-qa | web-dashboard | offline-smoke-test-harness | One 53,213-line script with 1,217 sequentially registered test(name, fn) cases, a TEST_ONLY regex filter, a guard that fails if t… |
| 20 | app-shell-desktop-mobile | clinicos | react-query-hook-conventions | 25 use<Resource>.js files exposing query and mutation hooks over one axios client with key invalidation; statically verified agai… |
| 20 | dev-process-agents | clinicos | project-memory-protocol | Constitution with build rules and schemas, phased plan, numbered findings and lessons, dated progress log used to drive AI agents… |
| 20 | auth-identity | cohost | auth-session-revocation-core | Credentials login with a dummy-hash timing equaliser and case-insensitive lookup; JWT sessions whose jwt/session callbacks never … |
| 20 | auth-identity | cohost | auth-credentials-lifecycle | Stateless single-use password-reset token (HMAC-SHA256 over id, expiry and a fingerprint of the current password hash, 1 h TTL), … |
| 20 | jobs-queues-cron | cohost | cron-endpoint-guard | hasValidCronSecret() compares the x-trigger-secret header with INTERNAL_SYNC_SECRET using timingSafeEqual and fails closed when t… |
| 20 | jobs-queues-cron | cohost | postgres-advisory-lock-and-claim-patterns | The recurring concurrency toolkit: pg_advisory_xact_lock(hashtext(namespace), hashtext(id)) inside an interactive $transaction to… |
| 20 | payments-billing | cohost | stripe-subscription-billing-engine | A pure, port-injected core (applyBillingEvent(event, ports)) where every webhook event only triggers a re-listing of the customer… |
| 20 | messaging-notifications | cohost | resend-email-sender-and-abuse-budgets | sendEmail() over raw fetch (15 s abort, opt-in replyTo per call), escapeHtml and a branded wrap(), plus the budgets that keep a p… |
| 20 | content-seo-marketing | cohost | seo-metadata-kit | Bounded sitemap (49,000 URL cap, DB blog posts plus static articles, demo excluded), robots with private-path disallows and named… |
| 20 | devops-deploy | cohost | railway-db-push-deploy-contract | Build is prisma generate && next build and never touches the database; start is prisma db push && next start -p $PORT, never with… |
| 20 | testing-qa | cohost | node-test-runner-methodology | 200 unit test files (30.7k lines) on node --test with TypeScript type stripping: logic lives in pure modules with no @/ imports, … |
| 20 | dev-process-agents | cohost | claude-md-conventions-and-audit-protocol | A 213-line CLAUDE.md that records each audit round's rules with their reasons, a where-new-code-goes map, a TODO with owner decis… |
| 20 | design-tokens-theme | cohost | a11y-base-css | 133-line globals.css: smooth scroll, antialiased gray-50 body, 16px inputs below 768px (stops iOS zoom), global :focus-visible 2p… |
| 20 | design-tokens-theme | cohost | accent-contrast-engine | Pure functions that turn any user-chosen hex into legible UI: contrastRatio, blendOver, legibleOn (darkens until AA 4.5), accentF… |
| 20 | content-seo-marketing | cohost | root-layout-font-metadata | Inter via next/font/google (latin, display swap, preload, adjustFontFallback, variable --font-inter) applied as body className; t… |
| 20 | app-shell-desktop-mobile | cohost | responsive-sidebar-shell | Dark gray-950 navigation: 64px icon rail at md, 192px labelled sidebar at lg, mobile top bar with a dialog-based hamburger drawer… |
| 20 | ui-component | cohost | use-dialog-hook | One hook for modal behaviour: Escape closes, focus moves in, Tab is trapped, focus returns to the trigger, body scroll is locked,… |
| 20 | ui-component | cohost | status-tone-badges | Pattern of a pure status table (label, tone neutral/info/success/warning/danger, plain-language description) feeding badge and do… |
| 20 | search-filtering | cohost | url-driven-filter-bar | Server-side filtering through search params: useTransition, 400ms debounced search, status pills with counts, aria-busy plus opac… |
| 20 | content-seo-marketing | cohost | blog-article-engine | Typed Article records (keyTakeaways, isoDate, etc.) rendered with breadcrumb, key-takeaways box, CTA aside, related guides, BlogP… |
| 20 | content-seo-marketing | cohost | markdown-lite-renderer | Zero-import tokeniser (tokenizeInline, stripInlineMarkup, headingId, matchHeadingLine, matchBulletLine, matchOrderedLine) with li… |
| 20 | layout-page-template | cohost | auth-split-screen-pages | Left 45% photo panel with gradient and live-activity mock, right form column (max-w-md), spinner button, role=alert errors, safeR… |
| 20 | forms-validation | cohost | password-field-patterns | Eye/EyeOff toggle with aria-pressed, 3-bar PasswordStrength (length-only scoring), autoComplete and inputMode attributes, role=al… |
| 20 | layout-page-template | cohost | error-and-404-pages | Amber icon-tile error page with Try again, Back and digest reference; giant 404 watermark (text-[9rem] text-gray-100); inline-sty… |
| 20 | messaging-notifications | cohost | transactional-email-shell | Private wrap(content, footer) builds a 600px table layout with a brand header bar (#E8441A), detail table on #f9fafb, CTA button … |
| 20 | other | cohost | inr-ist-format-utils | formatInr() with Indian lakh/crore grouping (en-IN style) implemented without Intl so server and client output is byte-identical,… |
| 20 | devops-deploy | content-machine | docker-railway-deploy-template | Two-stage image (node:22-alpine builds the Vite dashboard, python:3.11-slim runs the API and serves the built dist), tini as ENTR… |
| 20 | observability-security | content-machine | sliding-window-rate-limiter | Per-key sliding window keyed on client_ip. X-Forwarded-For is honoured only when the direct peer is inside TRUSTED_PROXY_IPS (emp… |
| 20 | observability-security | content-machine | credentials-at-rest-encryption | Optional Fernet encryption of stored secrets (channels.credentials_json, secret keys in app_settings) with an 'enc:v1:' prefix. c… |
| 20 | observability-security | content-machine | http-security-middleware | Middleware stack in api_server: CSP, X-Frame-Options, X-Content-Type-Options nosniff, Referrer-Policy (no-referrer on /oauth/), C… |
| 20 | database-data | content-machine | sqlite-data-layer | Raw sqlite3 with WAL and foreign_keys=ON, no ORM. init_db() runs CREATE TABLE IF NOT EXISTS then _migrate(con), an additive PRAGM… |
| 20 | jobs-queues-cron | content-machine | exactly-once-send-claim | The pattern for any irreversible external call. A job moves Draft, Planned, Pending Approval, Scheduled, Posted, Rejected, Error,… |
| 20 | third-party-integrations | content-machine | provider-adapter-contract | A common shape for every outbound integration: BaseProvider/PublishResult in lib_publish, one HTTP seam (lib_direct_http) with pe… |
| 20 | ai-llm | content-machine | llm-cost-ledger-budget | Every model call is recorded in llm_usage with USD as the source of truth and INR via a manual rate. A PRICES table carries a sou… |
| 20 | design-tokens-theme | content-machine | cm-design-tokens | Full semantic token set (surface tiers, label tiers, fills, separators, accent, semantic states, six chart colours, shadows, radi… |
| 20 | ui-component | content-machine | cm-component-css | 776 lines of BEM-ish classes for buttons, forms, switch, slider, segmented, tabs, chips, badges, cards, lists, empty states, skel… |
| 20 | ui-component | content-machine | cm-ui-primitives | Button, IconButton, Badge, Chip, Kbd, Spinner, Skeleton, EmptyState, StatTile, Card, Field (auto id and aria wiring), Input, Text… |
| 20 | ui-component | content-machine | cm-ui-overlays | Radix-based Dialog (sizes 560/880/1100), ConfirmDialog (undo-over-confirm principle), right Sheet, Popover, non-modal Menu with s… |
| 20 | ui-component | content-machine | cm-query-state-and-errors | QueryState renders failed, then loading skeleton, then empty, then children with a stale-error compact banner; QueryError offers … |
| 20 | ui-component | dd | media-card-kicker | Column with gap 6px (md 8px): overflow-hidden image box with fixed aspect ratio (246/145 to 390/230 video; 362/362 to 682/681 mag… |
| 20 | ui-component | edubuddy | ui-card | Surface primitives: Card (rounded-card, 1px border-line, bg-surface, shadow-sm), CardHeader (title h2 15px/600, subtitle 13px ink… |
| 20 | ui-component | edubuddy | ui-badge-status-pill | Tone = neutral/brand/good/warning/serious/critical mapped to soft background + ink text pairs. Badge (12px/500 pill, dot on by de… |
| 20 | layout-page-template | edubuddy | page-header | Page title block: optional 12px uppercase eyebrow (school and academic year), h1 22px/600/32px with -0.01em tracking, subtitle 14… |
| 20 | analytics-reporting | edubuddy | stat-tile-and-hero-figure | StatTile: label (12px ink-3), value (26px/600, -0.02em), optional delta with triangle glyph coloured by (direction x upIsGood) so… |
| 20 | auth-identity | evntx | mfa-totp-recovery-passkeys | otplib TOTP (SHA1, 6 digits, 30 s, plus or minus 1 step) with last_used_step replay guard and the secret encrypted by the platfor… |
| 20 | admin-console | evntx | feature-flags-kill-switch | feature_flag_def (platform catalogue, read-only to the app role) plus tenant_feature_flag; FEATURE_FLAGS and FEATURE_FLAG_DEFS wi… |
| 20 | observability-security | evntx | production-boot-guard | assertProductionSafety(env) returns a list of problems and the web server and worker abort when NODE_ENV is production and any of… |
| 20 | third-party-integrations | evntx | webhook-receiver-idempotent | registerWebhookHandler/handleWebhook registry where every handler tries to verify the signature (401 only if none does) |
| 20 | third-party-integrations | evntx | provider-registry-sandbox-pattern | Per integration area an interface, a deterministic offline sandbox and a real HTTP adapter, built from env by createProviders(env… |
| 20 | messaging-notifications | evntx | notify-dispatcher-consent | notify(ctx, {template, to, channels, payload, subject}) resolves recipients (contact id, staff user, raw email or E.164), applies… |
| 20 | storage-media | evntx | storage-signed-urls | StorageProvider with a LocalDisk driver that issues HMAC-signed URLs and an S3 driver (SSE-KMS, presigned URLs); a core storage s… |
| 20 | payments-billing | evntx | money-primitives-inr | Money as integer paise, rates as basis points, quantities as milli-units; half-away-from-zero rounding, largest-remainder allocat… |
| 20 | payments-billing | evntx | double-entry-ledger-engine | Pure builders produce balanced entry drafts with a deterministic postingKey, memo accounts, reversals and assertBalanced |
| 20 | devops-deploy | evntx | ci-github-actions-pipeline | Jobs: checks (typecheck, lint, drizzle no-drift, fresh migrate, golden, RLS, turbo run test --concurrency=1), build, e2e (needs c… |
| 20 | dev-process-agents | evntx | module-doc-fr-coverage-template | Each module has docs/modules/<name>.md with purpose, public surface, Decisions, FR coverage table, Known gaps and Foundation fixe… |
| 20 | design-tokens-theme | evntx | theme-switching-light-dark | next-themes class strategy (system default, no transition flash, CSP nonce) combined with a custom dark variant that lets .theme-… |
| 20 | design-tokens-theme | evntx | density-system | data-density on html (or any subtree) drives --row-h 40/32/28, --ctl-h 36/32/28, --cell-x 16/12/10; applied before paint by a non… |
| 20 | design-tokens-theme | evntx | design-specimen-page | Dev-gated /design route with a 12-section registry (Foundations, Instruments, Buttons, Inputs, Badges and status, Money and metri… |
| 20 | testing-qa | evntx | token-contrast-test | Vitest that reads globals.css as text, resolves token pairs per theme and asserts WCAG ratios (body 7:1, text 4.5:1, state colour… |
| 20 | dev-process-agents | evntx | design-spec-and-review-process | A 15-section design rulebook: concept, 8 principles, never/instead anti-slop table, tokens, type, space, motion, status grammar, … |
| 20 | ui-component | evntx | tailwind-merge-cn | clsx plus tailwind-merge extended with the custom type sizes (text-dense, text-meta, text-2xs, text-fig-*) and label voices so co… |
| 20 | ui-component | evntx | ui-navigation-primitives | Tabs with segmented and underline variants (2px signal underline), breadcrumb, pagination, accordion, collapsible, scroll area an… |
| 20 | ui-component | evntx | link-abstraction-seam | LinkProvider, AppLink and useNavigate let the UI package avoid importing next/*; the host app injects next/link and the router th… |
| 20 | ui-component | evntx | status-glyph-grammar | Seven hand-drawn SVG glyph shapes (hollow, square, circle, check, triangle, diamond, half) paired with a word so status never rel… |
| 20 | ui-component | evntx | empty-error-loading-states | Left-aligned empty states with drawn glyphs and skeleton column heads, inline alerts with a 2px rule and live-region roles, a Sta… |
| 20 | ui-component | evntx | toast-feedback | Sonner themed as an inverse toast: bottom-left, 380px, 6s, 2px draining bar when an action is offered, offset by the sidebar widt… |
| 20 | forms-validation | evntx | form-kit-rhf-zod | Form, FormField, FormItem, FormLabel (marks optional), FormControl, FormMessage with a diamond glyph, a ValidationList distinguis… |
| 20 | analytics-reporting | evntx | readout-instruments | Readout and container-query ReadoutStrip (hero figures with units, deltas, sparkline), Gauge, MicroBars, SplitBar, 20-segment Seg… |
| 20 | analytics-reporting | evntx | chart-panel-kit | Recharts wrapper with ChartContainer, tooltip and legend, ChartPanel with a Chart / Table toggle (accessible twin), legend-to-liv… |
| 20 | layout-page-template | evntx | page-structure-primitives | Section (2px datum rule, 40px header, mono index that doubles as a 1-9 jump key), PageHeader with a crumb sink to the top bar, De… |
| 20 | database-data | getfit | tenant-scoped-store | ScopedDatabase/ScopedTable filter every read by tenant; branch scope applies except on TENANT_ONLY tables (owner and accountant s… |
| 20 | database-data | getfit | append-only-ledger-guard | A single APPEND_ONLY set (consentEntries, auditEvents, discounts, stockMovements, loyaltyLedger) makes updates and deletes throw … |
| 20 | observability-security | getfit | audit-hash-chain-log | store.audit() appends an AuditEvent carrying a SHA-256 hash and previousHash; verifyAuditChain() detects tampering or gaps; the a… |
| 20 | documents-pdf-export | getfit | csv-rfc4180-formula-safe | RFC 4180 quoting and parsing; cells beginning with = + - @ are neutralised with a leading apostrophe so exports cannot execute in… |
| 20 | rbac-tenancy | getfit | server-action-wrapper | action(permission, handler, {kind, revalidate}) runs getSession, resolves the change kind, assertAllowed, hands the handler a ten… |
| 20 | auth-identity | getfit | auth-wall-middleware | In AKHARA_AUTH=required mode the middleware treats every non-public path as protected (isConsolePath), leaves /signin, /m, /kiosk… |
| 20 | auth-identity | getfit | staff-otp-signin | 6-digit codes stored as an HMAC (keyed with AUTH_SECRET), 5 minute TTL, 5 wrong tries, single use, one live code per user. Send l… |
| 20 | auth-identity | getfit | webauthn-passkeys | Platform authenticator with userVerification required, single-use challenges, a counter-must-rise check, decoy credentials for un… |
| 20 | auth-identity | getfit | session-cookie-and-device-list | Cookie akhara_session = <tenant>.<43-char token>.<hmac signature> (httpOnly, sameSite lax, Secure on https); only the SHA-256 of … |
| 20 | observability-security | getfit | secret-resolution-policy | In production a missing or short (under 32 characters) secret becomes a per-process random key with a boot warning for sessions a… |
| 20 | observability-security | getfit | sliding-window-rate-limiter | SlidingWindowLimiter with bounded key count (maxKeys 20,000) held on globalThis; used for OTP send/verify limits and the public e… |
| 20 | dev-process-agents | getfit | project-constitution-docs | gemini.md is a constitution with 7 architectural invariants; ARCHITECTURE.md carries invariants I1-I17 each with an 'Enforced by'… |
| 20 | design-tokens-theme | getfit | cn-class-merge | clsx + extendTailwindMerge teaching tailwind-merge the custom text-* size groups, the ink/surface colour names and the rounded sc… |
| 20 | ui-component | getfit | a11y-naming-and-focus-helpers | nameWithCount() builds 'Label, N' accessible names for filter chips and tabs (so the visible count is part of the name); ScrollRe… |
| 20 | ui-component | getfit | overlay-drawer-dialog | useFocusTrap, SCRIM, CloseButton, Drawer (md/lg/xl widths, three edges, bottom sheet on phones) and Dialog; focus is trapped and … |
| 20 | ui-component | getfit | menu-system | Disclosure menu with roving tabindex, arrow/Home/End/Escape handling, click-outside, MenuPanel, MenuItem, MenuRadioItem, MenuLink… |
| 20 | ui-component | getfit | toast-note-meter | ToastProvider/useToast with two live regions (role status and role alert); risk toasts never auto-dismiss, others last 5s and pau… |
| 20 | ui-component | getfit | badge-state-cell | Tone enum (neutral, ok, warn, risk, info, accent) rendered as a pill only for exceptions; StateCell prints the ordinary state as … |
| 20 | ui-component | getfit | data-table-kit | TableWrap, THead, TH (sortable with aria-sort), TBody, TR, TD, PrimaryCell on a 48px row pitch; sticky head is opt-in via max-hei… |
| 20 | ui-component | getfit | tabs-link-and-state | Route-driven LinkTabs (tabs are links, so the URL is the state) plus a client Tabs/TabPanel pair; count pills in the label feed n… |
| 20 | ui-component | getfit | figure-metric-explainer | Tabular large-figure typography (36/28/24px) with a unit rule: no figure without its unit or denominator. MetricLabel dotted-unde… |
| 20 | ui-component | getfit | empty-skeleton-states | EmptyState says which kind of empty it is and offers the action ('Add the first one' versus 'Clear the filters'); deliberately no… |
| 20 | ui-component | getfit | avatar-icon-caret | Initial-letter avatar, Phosphor icon wrapper with sm 14 / md 16 / lg 20 / xl 28 sizes and aria-hidden by default, and the disclos… |
| 20 | app-shell-desktop-mobile | getfit | console-shell | White 264px sidebar that folds to a 72px rail (key akhara-sidebar), collapsible nav groups (akhara-nav-groups-v2), a branch card,… |
| 20 | layout-page-template | getfit | error-loading-notfound-templates | Route-level boundary pages that name the problem and the recovery, keep the shell, and use PageSkeleton during loading. |
| 20 | database-data | gmblr | fastapi-app-factory-dualstack-server | create_app() builds the FastAPI app around one SQLAlchemy engine: postgres:// and postgresql:// are rewritten to postgresql+psyco… |
| 20 | database-data | gmblr | alembic-guarded-migration-runner | migrate_engine(engine) runs 'alembic upgrade head' over a supplied connection in one transaction (SQLite BEGIN IMMEDIATE, Postgre… |
| 20 | devops-deploy | gmblr | hardened-node-static-server | A single-file Node server that serves a Vite dist/ with per-content ETags and Last-Modified (304s), immutable caching only for ha… |
| 20 | app-shell-desktop-mobile | gmblr | pwa-service-worker-app-shell | A build-versioned service worker precaches the shell named by Vite's manifest (page, entry, first view) and fetches the rest late… |
| 20 | testing-qa | gmblr | dual-database-pytest-matrix | One client fixture runs each API test on its own SQLite file by default or, with GMBLR_TEST_ALL_ON_POSTGRES=1 and GMBLR_TEST_DATA… |
| 20 | devops-deploy | gmblr | vite-react-ts-toolchain-baseline | Strict TypeScript noEmit with 'tsc && vite build', Vite manifest on, ESLint flat config with react-hooks rules, Prettier, Vitest,… |
| 20 | testing-qa | gmblr | python-ruff-pytest-baseline | Python >=3.13 project with ruff (E4, E7, E9, F, I, UP, line length 100), pytest testpaths pinned to avoid stray copies, fully pin… |
| 20 | dev-process-agents | gmblr | evidence-gated-claims-process | A discipline of writing, before building, what evidence would justify each claim (requirement IDs mapped to proof, quantified gat… |
| 20 | dev-process-agents | gmblr | parallel-audit-and-mutation-review-protocol | A repeatable QA protocol: independent reviewers per concern against the real build and data, fixes in file-disjoint streams each … |
| 20 | design-tokens-theme | gmblr | rem-scaled-large-type-preference | Accessibility preference: html.large-type sets font-size 125% (20px), everything is rem so the whole UI scales; preference persis… |
| 20 | design-tokens-theme | gmblr | a11y-base-reset-css | The reusable global layer: box-sizing, font-synthesis none, inherit form fonts, touch-action manipulation and no tap highlight, a… |
| 20 | app-shell-desktop-mobile | gmblr | safe-area-short-viewport-css | viewport-fit=cover plus env(safe-area-inset-*) on every fixed or edge-hugging bar (rail, top bar, banner, bottom nav, footers), 1… |
| 20 | ui-component | gmblr | buttons-primary-secondary-text-icon | Four button roles as CSS classes: .primary (cobalt, white text, min-height 56, radius 8), .secondary (white, 1px border), .text-b… |
| 20 | forms-validation | gmblr | large-target-form-field | Label-above-control pattern: 56px-tall inputs and selects, font-size max(1rem,16px) so iOS never zooms, 22px checkbox with accent… |
| 20 | forms-validation | gmblr | blocked-action-with-stated-reason | A primary button that cannot act stays focusable (aria-disabled, never the disabled attribute), is tied by aria-describedby to a … |
| 20 | ui-component | gmblr | status-banner-notice-family | Seven banner variants on two colour families: amber (#fff2da) for waiting/incomplete/unreviewed (.demo-banner sticky top, .notice… |
| 20 | ui-component | gmblr | connection-state-bar-and-tab-title | A single status element that stays mounted and changes its words (loading / connected / offline / error) so each change is announ… |
| 20 | ui-component | gmblr | empty-state-and-loading-placeholder | Empty state (icon, h2, <=440px paragraph, one action; illustrated variant with 96x100 rounded tile and badge), skeleton that rese… |
| 20 | app-shell-desktop-mobile | gmblr | app-shell-rail-and-bottom-nav | Fixed 232px rail (195 at <=1200, 176 at <=1000) with brand lockup, tagline, 54px nav buttons (aria-current, dot marker), bottom b… |
| 20 | layout-page-template | gmblr | two-column-detail-and-context-rail-layout | The page recipe used by 7 screens: .page-title (h1 + lede + optional primary CTA and mode toggle, wraps; lede hidden and CTA prom… |
| 20 | content-seo-marketing | gmblr | site-meta-icons-and-share-card-generator | Head metadata (theme-color, color-scheme light, description, canonical, og:*, twitter:card, og:image alt text, og:locale en_IN), … |
| 20 | content-seo-marketing | gmblr | site-notice-and-copy-registry | Five exported constants (tagline, 'not a betting service' statement, help-line notice, source notice, evidence summary) rendered … |
| 20 | testing-qa | gmblr | a11y-measurement-and-axe-test-harness | Playwright harness: viewport matrix (1440 desktop; 390 and 320 phones in en and kn; landscape), axe-core wcag2a/2aa/21aa/22aa sca… |
| 20 | auth-identity | harness | loopback-service-guard | Door for a local-first service with no user accounts: loopback-only Host check, same-origin check, a custom CSRF header required … |
| 20 | observability-security | harness | diagnostics-report-and-problem-ring | No telemetry by hard rule. Instead an in-memory ring of the last 200 problems (repeats counted, not duplicated) and a one-click r… |
| 20 | third-party-integrations | harness | api-platform-registry-openapi | A public REST surface defined once as a declarative operation registry; from it come the routes, an OpenAPI 3.1 document (checked… |
| 20 | third-party-integrations | harness | api-connector-runtime | User-defined connectors to outside HTTP APIs with auth kinds none, bearer, basic, header, query, oauth2_cc and oauth2_refresh. Se… |
| 20 | third-party-integrations | harness | mcp-client-hub | Client for external MCP servers over stdio and HTTP/SSE speaking both the 2025 protocol family (initialize) and the 2026-07-28 er… |
| 20 | jobs-queues-cron | harness | engine-tick-dag-job-runner | A 500 ms tick drives everything in a fixed order: quota, DAG, opportunity engine, night shift, scheduler, executions, validation … |
| 20 | jobs-queues-cron | harness | deterministic-explainable-scheduler | Pure scheduler (2,182 lines, no I/O, takes now explicitly) that ranks ready tasks by signed factors with aging and deadline press… |
| 20 | jobs-queues-cron | harness | failure-classification-recovery | Maps raw provider failures into 13 ErrorClass values (AUTH_REQUIRED, QUOTA_EXHAUSTED, RATE_LIMIT, PROVIDER_UNAVAILABLE, NETWORK_E… |
| 20 | ai-llm | harness | validation-verification-pipeline | Every model output passes structural checks, then deterministic checks (allow-listed test command with output parsing for 8 test … |
| 20 | ai-llm | harness | bm25-memory-layer | Long-term memory ranked by words (BM25) plus freshness, use count and what became of the work; optional by-meaning matching with … |
| 20 | forms-validation | harness | typed-api-contract-and-client | shared/api.ts (1,710 lines) holds a ROUTES table and request and response types used by both the Express server and the React cli… |
| 20 | testing-qa | harness | desktop-offline-smoke-test | Launches the real Electron app under xvfb, fails if any request leaves 127.0.0.1 and verifies the preload bridge exposes exactly … |
| 20 | dev-process-agents | harness | agent-protocol-files-kit | A set of repo-root files that steer coding agents: identical CLAUDE.md and AGENTS.md (read ARCHITECTURE and PRD first, follow ADR… |
| 20 | dev-process-agents | harness | change-record-and-spec-templates | Per-work-package change records (The problem, What changed, Measured, Tests, Not done), research specs with verified/docs/inferre… |
| 20 | design-tokens-theme | harness | night-grid-tokens | Complete dark default plus light override token set: neutrals, action/focus/link, state, confidence, district, provider, priority… |
| 20 | design-tokens-theme | harness | theme-motion-switcher | html data-theme dark/light and data-motion full/reduced/static, meta theme-color sync, initTheme before first paint, OS reduced-m… |
| 20 | ui-component | harness | ui-controls-core | Keyboard-operable controls with sizes 26/32/40: Button (primary/secondary/ghost/danger, loading LED loader, kbd, icon), IconButto… |
| 20 | forms-validation | harness | ui-form-fields | Field wrapper (label, hint, error with role=alert, aria-invalid, aria-describedby), Input, auto-sizing TextArea, NumberField step… |
| 20 | ui-component | harness | ui-overlay-system | Portal-based overlays with focus trap and focus return, top-most Esc only, presence exit animations, scrim blur, Modal sizes 420/… |
| 20 | ui-component | harness | toast-notice-system | Store-backed toasts: coalesce repeats to xN, cap 5, severity durations (4500/4500/7000/9000 ms), 10-segment fuse that pauses on h… |
| 20 | ui-component | harness | data-table-keyboard | Sortable table with J/K/Home/End, Enter open, Space/X select, row tone stripe, dense 28px vs 34px rows, minTableWidth column hidi… |
| 20 | ui-component | harness | display-readouts | Panel (eyebrow, count, tone strip, scroll, inset/raised), Divider, Stat with delta and LED, Countdown, RelativeTime, Money (INR/U… |
| 20 | ui-component | harness | shortcut-registry | Registry with chords (mod+k), sequences (g h, 1200ms timeout), typing guard, aria-modal suppression unless allowInModal, repeat c… |
| 20 | app-shell-desktop-mobile | harness | app-shell-grid | CSS-grid frame with skip link, lazy routes under Suspense, collapsible 60/184px nav, rail overlay under 1200px, narrow top bar un… |
| 20 | layout-page-template | harness | page-frame-op-pattern | Page template: container-type inline-size, max-width 1560px, header with eyebrow square, h1, 78ch lede and action cluster over a … |
| 20 | content-seo-marketing | harness | site-generator-engine | About 26k lines: 23 section kinds, 15 archetypes, 12 personalities, slot schema driving prompt, validation, WordPress patterns an… |
| 20 | content-seo-marketing | harness | site-qa-tells-copy-lint | Tells ST01-ST17 (e.g. violet/blue gradient, small label over most headings, three equal cards, centred hero with two buttons, cre… |
| 20 | analytics-reporting | harness | chart-engine-insight | 16 chart kinds (column, bar, stacked, line, area, slope, dumbbell, waterfall, bullet, small multiples, scatter, heat-table, part-… |
| 20 | testing-qa | harness | theme-css-contrast-tests | Tests that parse CSS tokens and assert WCAG contrast (4.5:1 text, 3:1 control border), stage tokens in both themes, gauge specifi… |
| 20 | auth-identity | isw | auth-authjs-staff-signin | Auth.js v5 with JWT sessions where roles are re-read from the DB on every request (revocation is immediate). Sign-in only works f… |
| 20 | rbac-tenancy | isw | rbac-scoped-expiring-roles | UserRole(userId, role, editionId?, organisationId?, pod?, expiresAt?) gives scoped and expiring grants for 13 roles. Server guard… |
| 20 | observability-security | isw | audit-log-append-only | recordAudit() writes AuditLog rows (actorType USER/SYSTEM/AI, entityType, entityId, before/after JSON, ip). It accepts a Prisma t… |
| 20 | observability-security | isw | rate-limiter-client-ip | In-memory SlidingWindowLimiter with LRU cap and periodic sweep, IPv6 /64 bucketing, a sharedLimiter on globalThis, and clientIpFr… |
| 20 | devops-deploy | isw | config-rules-preflight-health | evaluateConfig(env, app) is a pure function returning PASS/WARN/FAIL results with an exact remediation. The same rules drive the … |
| 20 | forms-validation | isw | user-facing-server-action-errors | Next.js redacts thrown server-action messages in production. withUserFacingErrors copies display-safe messages into err.digest (p… |
| 20 | messaging-notifications | isw | email-resend-suppression-unsubscribe | EMAIL_PROVIDER=dev/resend (dev outside production; unset in production fails closed). Resend client with 15 s timeout, one retry … |
| 20 | payments-billing | isw | money-minor-units-currency | Rule: integer minor units plus ISO currency, never floats, and never a total across currencies (sumByCurrency returns one entry p… |
| 20 | jobs-queues-cron | isw | jobs-registry-claims-internal-endpoints | Because there is deliberately no recurring scheduler (owner decision), jobs are a registry run from Admin > Operations or by POST… |
| 20 | storage-media | isw | object-storage-uploads | STORAGE_PROVIDER=dev/r2/s3. The S3-compatible client is hand-signed (checked against AWS published examples) so no SDK is needed … |
| 20 | database-data | isw | db-migration-guard-launch-reset | pnpm db:deploy scans only PENDING migrations (compared to _prisma_migrations) for DROP TABLE, DROP COLUMN, DROP DATABASE, DROP SC… |
| 20 | database-data | isw | db-client-pool-search-helpers | Singleton Prisma client on globalThis, DATABASE_POOL_SIZE and DATABASE_POOL_TIMEOUT (default 10 connections and 20 s wait in prod… |
| 20 | admin-console | isw | admin-operations-console | Reference admin surface: role management, job runner, system health, AI review, webhooks, API keys, email suppression, data reque… |
| 20 | layout-page-template | isw | app-shell-nav-layout | Shell chrome with role-filtered nav config, command palette hook, edition-not-found state, page skeletons and the forbidden, erro… |
| 20 | testing-qa | isw | playwright-e2e-harness | All tests are Playwright against a real next dev (or next start for the prod suites) and Postgres 16. globalSetup reseeds through… |
| 20 | devops-deploy | isw | monorepo-pnpm-ts-shell | pnpm 10 workspaces (apps/*, packages/*), Node 22, TypeScript strict with noUncheckedIndexedAccess and Bundler resolution, shamefu… |
| 20 | ui-component | isw | ui-kit-shadcn-package | Radix-based primitives: avatar, button, card, command palette, data table, dialog, dropdown, empty state, form (react-hook-form),… |
| 20 | design-tokens-theme | isw | design-tokens-tailwind-preset | Brand palette and radius scale exposed as a Tailwind preset consumed by web, club and site. Details are left to the design lens. |
| 20 | dev-process-agents | isw | hardening-rules-owner-decisions | 88-line rules file: what an engineer may and may not change, how owner decisions (for example keeping DISABLE_AUTH) are respected… |
| 20 | dev-process-agents | isw | adr-decision-log | Sixteen short ADRs (number 0010 is used twice and 0011 three times) including superseding records (0009 ends phase discipline, 00… |
| 20 | dev-process-agents | isw | parallel-agent-work-package-protocol | Engineers worked in isolated git worktrees on wip/<package> branches and pushed early because the machine restarts without warnin… |
| 20 | design-tokens-theme | isw | isw-tailwind-preset | One Tailwind preset (iswTailwindPreset) holding every colour, font stack, radius, shadow, keyframe and animation as literal value… |
| 20 | ui-component | isw | ui-overlay-primitives | Radix-based wrappers styled to the tokens. Dialog has sm/md/lg sizes and Header/Title/Description/Body/Footer parts and returns f… |
| 20 | ui-component | isw | ui-surface-kit | Card with optional interactive hover lift (motion-reduce aware) and Header/Title(as h2-h4)/Description/Content/Footer; shimmer Sk… |
| 20 | ui-component | isw | ui-data-table | Table with defaultVisibleCount (PRD 'six columns by default, thirty on request') and a Columns menu, sticky header, keyboard row … |
| 20 | ui-component | isw | ui-command-palette | Cmd/Ctrl+K palette with 150ms exit animation, focus return, aria-modal, Tab trap, shouldFilter=false (the app filters), empty sta… |
| 20 | ui-component | isw | site-safe-motion-primitives | Scroll and number effects built so content is visible without JS or with reduced motion: Reveal arms its hidden state only below … |
| 20 | layout-page-template | isw | ui-page-header | Page title block: eyebrow, breadcrumb, h1 at 24px/32 semibold, description, primary action (one per screen), secondary actions an… |
| 20 | app-shell-desktop-mobile | isw | console-app-shell | 240px navy sidebar at lg and above, off-canvas drawer below 1024px with inert on the page behind it and Escape/focus management, … |
| 20 | layout-page-template | isw | site-marketing-shell | Skip-to-content link, 92px header with eight nav links, an external member-app link and a 3px tricolor rule, mobile nav (Escape c… |
| 20 | forms-validation | isw | error-humaniser | describeError/getErrorMessage turn zod issues, Prisma errors and unknown throws into one plain sentence with humanised field name… |
| 20 | content-seo-marketing | isw | seo-jsonld-sitemap-llms-ics | JsonLd component with breadcrumbLd and faqLd (escapes '<'), sitemap and robots route handlers, an llms.txt and llms-full.txt for … |
| 20 | testing-qa | isw | a11y-axe-e2e-harness | Playwright plus @axe-core/playwright run of WCAG 2.1 A/AA over every public page and over each form with its errors showing, with… |
| 20 | other | nitksaa | adapter-driver-pattern | Every external service is a typed interface with a real driver and a zero-credential local driver, selected by a <X>_DRIVER env v… |
| 20 | devops-deploy | nitksaa | env-config-zod | A single zod schema parses process.env into a memoised env(), exports ENV_KEYS so a test can diff every process.env read against … |
| 20 | auth-identity | nitksaa | magic-link-auth-sessions | 256-bit single-use link token (SHA-256 at rest, 15 min TTL, atomic UPDATE...RETURNING consume), DB-count rate limits (5 per email… |
| 20 | rbac-tenancy | nitksaa | rbac-permission-matrix-scoped-access | ROLES x PERMISSIONS in one file (5 roles, 22 permissions, admin = all), can/canAll/canAny, chapterScope(user) that fails closed f… |
| 20 | observability-security | nitksaa | public-rate-limit-client-ip | clientAddressFrom(headers, hops) reads X-Forwarded-For from the right (hops entries in) so a spoofed left-most value cannot mint … |
| 20 | admin-console | nitksaa | settings-kill-switch-store | app_setting key/value table (JSON text) with SETTING_DEFAULTS as const, shape-checked reads (a stored 'false' string falls back t… |
| 20 | observability-security | nitksaa | immutable-audit-trail | audit_log for system actions plus submission_event per-record history; migration 0003 adds a BEFORE UPDATE OR DELETE trigger rais… |
| 20 | database-data | nitksaa | drizzle-postgres-foundation | Global-cached postgres.js client (max 20 prod / 5 dev, prepare:false), migrate.ts that creates extensions then runs the Drizzle m… |
| 20 | jobs-queues-cron | nitksaa | job-queue-pgboss-inline-fallback | jobs().enqueue(name, payload, opts) with modes auto/inline/queue. In auto mode the web process checks worker liveness through a s… |
| 20 | jobs-queues-cron | nitksaa | cron-endpoint-scheduler | dueTasks(now, lastRun) is a pure function tested by walking 48 simulated hours; /api/cron (POST/GET) authenticates with a bearer … |
| 20 | messaging-notifications | nitksaa | email-adapter-ses-local | send(email, class) rejects implausible addresses, the .invalid TLD, a missing subject, and any message lacking an html OR text pa… |
| 20 | storage-media | nitksaa | object-storage-adapter | StorageDriver {put, get, delete, exists, url, isConfigured}; S3 driver works with any endpoint (S3_ENDPOINT forces path style, pr… |
| 20 | ai-llm | nitksaa | ai-inference-client-guardrails | createInferenceClient never throws and returns a discriminated {available:false, reason} (driver_local, disabled, not_configured,… |
| 20 | documents-pdf-export | nitksaa | csv-export-safe | Hand-written CSV writer that neutralises cells starting with = + - @ tab or CR, emits CRLF and a UTF-8 BOM for Excel, streams via… |
| 20 | forms-validation | nitksaa | action-result-withaction | ActionResult<T> = {ok:true,data} / {ok:false,error,field?}; withAction(body) converts AuthError and zod errors into field-level r… |
| 20 | devops-deploy | nitksaa | ci-pipeline-github-actions | Five jobs: fresh-clone (check:tree: git check-ignore --no-index across src/tests/evals/scripts/docs/.github plus on-disk-vs-track… |
| 20 | testing-qa | nitksaa | test-harness-real-db | Vitest in singleFork against a real Postgres (global-setup fails with one actionable message if pg_trgm is missing; setup forces … |
| 20 | dev-process-agents | nitksaa | dev-process-conventions | A code contract (permission first, zod parse, scope inside SQL, transactions for multi-table writes, no SELECT * of 50k rows, tok… |
| 20 | design-tokens-theme | nitksaa | tokens-semantic-palette-oklch | 27 semantic colour tokens in one CSS-first @theme block: cool neutral ramp (hue 250-255), one sober brand blue (hue 258) with hov… |
| 20 | design-tokens-theme | nitksaa | base-layer-a11y-css | The base CSS every app should start with: body 0.875rem/1.5 antialiased on canvas, a 2px brand :focus-visible ring with 2px offse… |
| 20 | design-tokens-theme | nitksaa | density-modes-internal-vs-public | A first-class density switch: the .public-surface wrapper lifts type to 1.125rem/1.6 and forces inputs, selects, textareas and bu… |
| 20 | ui-component | nitksaa | ui-button-cva | class-variance-authority button: variants primary, secondary, ghost, danger, danger-outline, success, link; sizes sm h-8, md h-9,… |
| 20 | ui-component | nitksaa | ui-badge-and-status-tone-registries | Pill badge with tones neutral, brand, success, warning, danger, info, solid, plus the pattern of one registry mapping each domain… |
| 20 | ui-component | nitksaa | ui-page-primitives | The page-composition kit: PageHeader (full-width bar on surface with border-b px-6 py-4; truncating h1 text-lg font-semibold, des… |
| 20 | forms-validation | nitksaa | ui-field-and-inputs | Accessible form kit: Field wires label, hint, error (role=alert with a warning glyph) and required to aria-describedby through us… |
| 20 | ui-component | nitksaa | ui-dialog-family | Radix dialog with a blurred 45% ink overlay (hard-coded oklch, not a token), content max-w-lg rounded-xl with the slide-up animat… |
| 20 | app-shell-desktop-mobile | nitksaa | app-shell-sidebar-rail-mobile-drawer | Sticky h-svh sidebar (w-60 expanded, w-[3.75rem] icon rail with tooltips and sr-only labels) from lg, mobile topbar h-12 with the… |
| 20 | layout-page-template | nitksaa | public-surface-layout-shell | Layout for login-free pages: .public-surface wrapper, skip link, PublicMasthead, single column max-w-[42rem] px-5 sm:px-6, footer… |
| 20 | layout-page-template | nitksaa | auth-screen-templates | Centred max-w-[26rem] column: Wordmark, h1, Alerts for signed-out and returnTo, one email input (h-11), no-password copy ('15-min… |
| 20 | layout-page-template | nitksaa | error-empty-forbidden-screen-set | Calm, specific failure screens: 'Something went wrong on our side' with Try again, Back to dashboard and a digest reference in mo… |
| 20 | forms-validation | nitksaa | use-action-and-actionresult | ActionResult<T> = {ok:true,data} / {ok:false,error,field?}; useAction() returns pending, failure, notice, run, refuse, reset plus… |
| 20 | forms-validation | nitksaa | public-form-no-js-server-action | useActionState form with noValidate, client validation that mirrors server wording, uncontrolled fields that adopt pre-hydration … |
| 20 | forms-validation | nitksaa | public-field-set-large-type | PublicField (18px semibold label, '(optional)' in words instead of a red asterisk, hint, error with TriangleAlert), PublicInput h… |
| 20 | messaging-notifications | nitksaa | email-layout-block-dsl | Table-based 600px layout driven by a block DSL (heading, text, reference, callout, button, link, list, details, divider, raw); 18… |
| 20 | auth-identity | picasso | session-auth-stepup | No auth library. Opaque 256-bit session token in the cd_session cookie (httpOnly, sameSite lax, secure in production, 30-day TTL)… |
| 20 | rbac-tenancy | picasso | rbac-permission-matrix | Six roles (owner, admin, creative_director, designer, account, external_reviewer) with ROLE_RANK and a per-role matrix of 29 perm… |
| 20 | third-party-integrations | picasso | byok-credential-vault | Customers bring their own provider keys. provider_credentials stores envelope-encrypted bytea plus a masked 4-char suffix, health… |
| 20 | observability-security | picasso | audit-log | writeAudit(tx, entry) appends to audit_log inside the caller's transaction, redacts before and after, and stores a changed-paths … |
| 20 | observability-security | picasso | kill-switch-flags | Five modules (inference, image, video_generative, video_assembly, learning) resolved from an env layer (INFERENCE_ENABLED, MODULE… |
| 20 | jobs-queues-cron | picasso | job-queue-pgboss-inline | JobQueue interface (send, work, schedule, stop) with two drivers: PgBossQueue (pg-boss ^10.1.6, schema pgboss, per-queue retry po… |
| 20 | observability-security | picasso | observability-tracing-logging-health | JSON-line logger with scoped child loggers and redaction at the transport boundary. withSpan/withSpanSync use AsyncLocalStorage t… |
| 20 | storage-media | picasso | object-storage-drivers | StorageDriver (put, get, getStream, head, url, delete, list) with a local driver (objects/ and meta/ trees, sha256 etag) and an S… |
| 20 | analytics-reporting | picasso | cost-ledger-and-spend-caps | cost_ledger stores integer minor units with three CHECK constraints (non-negative). computeCostMinor is the only place cost is de… |
| 20 | rbac-tenancy | picasso | isolation-incident-guard | assertBrandOwnership(tx, brandId, refs[]) is called before any provider call. A violation writes a P1 isolation_incidents row ... |
| 20 | design-tokens-theme | picasso | oklch-token-system | Single 478-line CSS file defining warm-neutral surfaces, ink, lines, seven status tones with wash/line variants, ring, four shado… |
| 20 | design-tokens-theme | picasso | theme-switching | next-themes wrapper using the data-theme attribute (default dark, system following, no transition on change), a light/dark/system… |
| 20 | design-tokens-theme | picasso | tone-and-variant-system | Single mapping from a tone name (neutral, flare, signal, pass, warn, fail, info) to solid/wash/line/accent/dot classes; badge, ch… |
| 20 | ui-component | picasso | button-and-icon-button | Six variants (primary, secondary, ghost, outline, danger, subtle), four sizes (xs h-6 to lg h-11), block, asChild, icon and iconR… |
| 20 | ui-component | picasso | layout-primitives | Panel family with default/inset/flush variants, Stack/Row/Spacer with named gap ladder, Grid with columns 1-6 or auto-fit minItem… |
| 20 | ui-component | picasso | overlay-kit | Radix wrappers styled from overlay-styles. Dialog requires a title (hideTitle for visual hide) and has four sizes; AlertDialog ta… |
| 20 | ui-component | picasso | feedback-states | The state set that carries the system's character: EmptyState requires a headline, ErrorState is role=alert with an optional supp… |
| 20 | ui-component | picasso | status-and-display-atoms | Data-display atoms. Badge and Chip share a tone x variant x size matrix with dot and onMedia; Stat leaves the delta tone to the c… |
| 20 | ui-component | picasso | data-table | Dense generic table with tri-state sort and aria-sort, required caption (accessible name), sticky header, loading skeleton rows, … |
| 20 | forms-validation | picasso | form-controls-kit | Consistent field chrome (sm/md/lg, invalid, mono) over Input, autogrowing Textarea, NumberInput with steppers, Slider with mono r… |
| 20 | app-shell-desktop-mobile | picasso | workspace-shell | Two-tone-accent shell: 240px sidebar collapsing to a 56px rail with persisted state and a hydrated flag, h-14 top bar with breadc… |
| 20 | layout-page-template | picasso | route-state-templates | Route-state set built on EmptyState and ErrorState: 404 with a way back, error with a reference digest, an anti-oracle not-found,… |
| 20 | dev-process-agents | picasso | ui-architecture-contract | The written rules (never a raw colour, one display face, radius ladder, skeletons not spinners, designed empty states, motion 150… |
| 20 | content-seo-marketing | planet-group | seo-geo-endpoint-suite | Seven machine-readable endpoints generated per tenant as Astro APIRoutes: sitemap.xml (static pages plus guides with per-guide la… |
| 20 | testing-qa | planet-group | post-build-seo-audit-gate | Crawls dist/<id>: requires 11 endpoints/assets to exist and be non-empty (sitemap.xml, registry-sitemap.xml, robots.txt, llms.txt… |
| 20 | ui-component | planet-group | neo-content-card | Card with 200px media area (object-fit cover, hover zoom 1.04), top-left uppercase badge, bottom-right pill badge, body (title, a… |
| 20 | layout-page-template | planet-group | hero-card-page-header | Two-column bordered hero (sticker + H1 + muted lead on the left, 2x2 KPI tiles on the right) with a crumb row above. The common h… |
| 20 | ui-component | planet-group | faq-accordion | Bordered details/summary rows with +/minus glyph via ::after, first item open; the same faqs[] array feeds faqSchema() so UI and … |
| 20 | ui-component | planet-group | breadcrumbs-jsonld | Slash-separated crumb row ('Home / Guides / Title') in bold muted small type with a matching BreadcrumbList schema built per page… |
| 20 | observability-security | stridez | env-config-startup-guard | A zod-validated env() singleton with has.* capability switches (razorpay, razorpayWebhook, bedrock, anthropic, sarvam, redis, sen… |
| 20 | database-data | stridez | db-integrity-triggers-patterns | A hand-written migration adding foreign keys, CHECK constraints (including gross = taxable + cgst + sgst + igst), 7 triggers over… |
| 20 | observability-security | stridez | app-error-taxonomy | AppError with a 13-value code enum, a default HTTP status per code, a safe userMessage separate from the internal message, subcla… |
| 20 | admin-console | stridez | feature-flags-db-env | A feature_flags table with a 15-second process cache, a FLAG_<KEY> environment override, typed defaults (ai_features false, live_… |
| 20 | observability-security | stridez | rate-limit-token-bucket | A RateLimitStore interface with an in-memory implementation (20k key cap), named RATE_LIMITS rules (signInEmail, signInIp, regist… |
| 20 | forms-validation | stridez | api-http-helpers | jsonOk and jsonError with private no-store headers and no 500 detail, readJson (JSON content-type required, 64 KB cap, zod) and r… |
| 20 | payments-billing | stridez | billing-webhook-idempotent | HMAC-SHA256 over the raw body compared in constant time (x-razorpay-signature, x-razorpay-event-id), the signature verified befor… |
| 20 | content-seo-marketing | stridez | seo-sitemap-robots-metadata | sitemap.ts is force-dynamic with a one-hour app cache and a bound on entries, robots.ts blocks the private surfaces, the manifest… |
| 20 | observability-security | stridez | security-headers-next-config | HSTS, X-Content-Type-Options nosniff, X-Frame-Options DENY, Referrer-Policy and Permissions-Policy headers, poweredByHeader off, … |
| 20 | dev-process-agents | stridez | dev-process-docs-contract | A frozen-contracts list (schema, enums, tokens, time, format, brand, env, flags, applied migrations), repo conventions, a decisio… |
| 20 | design-tokens-theme | stridez | design-tokens-turf-paper | 566-line token sheet with raw ramps (turf, paper, gold), semantic aliases, a measured dark theme at full parity, status pairs, do… |
| 20 | design-tokens-theme | stridez | theme-switcher-prepaint | Inline head script stamps data-theme on <html> from localStorage or prefers-color-scheme before first paint; ThemeProvider adopts… |
| 20 | ui-component | stridez | ui-core-primitives | Hand-built, token-only primitives using cva. Button has 5 variants, 3 sizes (36/44/52px with a 44px hit area on sm), iconOnly, bl… |
| 20 | forms-validation | stridez | ui-form-field-kit | Accessible form controls that all use the same label, hint, error and required wiring through useId; inputs have sm/md/lg heights… |
| 20 | ui-component | stridez | ui-overlay-system | useModalLayer gives focus trap, Escape, focus restore and scroll lock; useLayerTransition runs enter 200ms and exit 140ms with no… |
| 20 | ui-component | stridez | ui-navigation-primitives | Tabs with roving tabindex and Arrow/Home/End keys and an underline rail; SegmentedControl as radiogroup; Pagination as real links… |
| 20 | ui-component | stridez | ui-feedback-states | Banner (info, warning, negative, positive, live region plus sr-only tone word); EmptyState as a printed band with an optional liv… |
| 20 | app-shell-desktop-mobile | stridez | app-shell-consumer | Async server-component shell: providers, skip link, sticky masthead that condenses from 64 to 56px on scroll with backdrop blur, … |
| 20 | layout-page-template | stridez | page-scaffold-header-section | PageHeader with eyebrow, display title, standfirst, meta <dl> with <time> and actions; Section with width content (720), feature … |
| 20 | analytics-reporting | stridez | dataviz-svg-foundation | VizFigure, VizEmpty, VizLegend, VizNote, VizScroller and TrendMark primitives with a library of scales, nice ticks, path and arc … |
| 20 | design-tokens-theme | stridez | design-gallery-styleguide | A 941-line page that renders foundations, silks wall, icons, buttons, chips, cards, data, dataviz, media, forms, feedback and ove… |
| 20 | testing-qa | stridez | a11y-perf-gate-tooling | Axe e2e over six key routes in light and dark at 390x844 and 1280x900 where every allowance needs a written reason and unused all… |
| 20 | auth-identity | tcktng | phone-otp-session-auth | Firebase phone-OTP sign-in exchanged for a 7-day httpOnly server session cookie, with a gated demo mode, suspension checks on eve… |
| 20 | forms-validation | tcktng | request-input-hardening | Small dependency-free guards each born from a production-class bug: capped JSON bodies, safe numbers, URL field validators, HTML/… |
| 20 | observability-security | tcktng | next-security-headers-and-middleware | Production header set (nosniff, Referrer-Policy, Permissions-Policy, HSTS, X-Frame-Options with an /embed/* exemption) plus the m… |
| 20 | observability-security | tcktng | audit-log | One logging function for admin and system actions that never throws, plus a label sanitiser and idempotency checks for system eve… |
| 20 | jobs-queues-cron | tcktng | leased-job-scheduler | No Redis or queue server: a 60-second in-process tick starts each registered job through a conditional-update lease on a JobRun r… |
| 20 | messaging-notifications | tcktng | in-app-notifications-and-web-push | Notification rows plus VAPID web push through an SSRF-checked agent, per-user mute lists, bulk helpers and admin alerts; dead sub… |
| 20 | database-data | tcktng | prisma-data-layer-conventions | Singleton Prisma client, timestamp-named migrations applied at boot with migrate deploy, integer paise money, enum-heavy status c… |
| 20 | content-seo-marketing | tcktng | seo-structured-data-and-real-404s | JSON-LD component that escapes script-breaking characters, sitemap/robots/llms.txt/manifest, and the layout-above-loading-boundar… |
| 20 | devops-deploy | tcktng | railway-deploy-and-ci | Nixpacks Railway service that migrates on start with a healthcheck, a CI workflow on Postgres 16 that migrates, seeds, typechecks… |
| 20 | testing-qa | tcktng | tsx-route-test-harness | No jest/vitest: each scripts/test-*.ts is a standalone tsx script printing PASS/FAIL lines against a real Postgres, run by a smal… |
| 20 | dev-process-agents | tcktng | dev-process-rules-and-docs | A 104-line CLAUDE.md of hard rules, a TODO.md whose items have stable ids that appear in code as TODO(T-nn), a CHANGELOG [Unrelea… |
| 20 | design-tokens-theme | tcktng | tokens-brand-accent-neutral | CSS-first Tailwind 4 @theme block with three 10-11 step scales (brand 50-900, accent 50-900, neutral 50-950) plus --font-display … |
| 20 | design-tokens-theme | tcktng | a11y-baseline-css | Global rules that carry the WCAG 2.1 AA posture: :focus-visible outline 2px #7c3aed offset 2px, touch-action manipulation, form c… |
| 20 | ui-component | tcktng | filter-chips-search-pager | Server-component helpers: FilterChips (links, aria-current), SearchForm (GET form with role=search), Pager and pageOf, hrefWith (… |
| 20 | ui-component | tcktng | console-ui-kit | Server-component kit for dashboards: Panel (rounded-2xl border border-white/[0.08] bg-white/[0.025]), PageHeader (h1 with .accent… |
| 20 | ui-component | tcktng | hold-countdown-timer | Countdown to a server expiry corrected for client clock skew; WARN at 120000 ms and DANGER at 30000 ms; progress bar goes brand g… |
| 20 | ui-component | tcktng | cookie-consent-notice | Non-blocking bottom notice (fixed bottom-[4.75rem] lg:bottom-4) with 'Accept all' and 'Essential only', consent cookie plus CONSE… |
| 20 | ui-component | tcktng | motion-primitives | MotionConfig reducedMotion='user' at the root; StageScope (useInView + visibilitychange + mouse-only pointer parallax via CSS var… |
| 20 | app-shell-desktop-mobile | tcktng | console-shell-sidebar-nav | lg:grid-cols-[224px_minmax(0,1fr)] sticky sidebar that becomes a horizontal scroll strip on phones; avatar initials gradient, rol… |
| 20 | app-shell-desktop-mobile | tcktng | pwa-offline-kit | Offline/online banner with spring (red offline, green 'Back online' 3 s); beforeinstallprompt prompt after 2 s with iOS Add-to-Ho… |
| 20 | content-seo-marketing | tcktng | legal-doc-renderer | Block = string / {ul} / {ol} / {note, tone?} / {table} / {dl} / {node}; inline() parses **bold**, `code` and [label](href) with a… |
| 20 | analytics-reporting | tcktng | charts-svg-lite | Server components: BarChart (3 y labels, optional peak in accent, projected bars dashed), LineChart (viewBox 100x40, solid #a78bf… |
| 20 | testing-qa | tcktng | design-guard-tests | test-theme (61 checks) fails when theme.generated.css is stale or a colour cannot be remapped; test-accent (67 checks) computes W… |
| 20 | auth-identity | vep | session-cookie-auth | HMAC-SHA256 signed cookie token base64url(subject/expiry/nonce).sig, 12h TTL, HttpOnly, SameSite=Lax, Secure in production, plus … |
| 20 | rbac-tenancy | vep | deny-by-default-rbac-matrix | One table MATRIX: Record<Action, Role[]> (8 roles, about 40 actions) with isAllowed/allowedRoles/allActions and requireAuth/requi… |
| 20 | observability-security | vep | append-only-audit-log | audit_log table made append-only by a Postgres trigger (reject_audit_mutation), a single writer used by every sensitive read and … |
| 20 | jobs-queues-cron | vep | transactional-outbox-worker | enqueue() inserts with onConflictDoNothing on a unique idempotency_key; runOutboxWorker() reads a batch of 200 oldest first, retr… |
| 20 | jobs-queues-cron | vep | in-process-job-scheduler | every(name, ms, tick, logger) with overlap skip, try/catch/finally error containment, timer.unref(), and a JobHandle {stop, runni… |
| 20 | other | vep | ports-adapters-app-context | A single AppContext {db, bus, gateway, erp, notificationSink, clock} is passed to buildApp(ctx) and every service. Each external … |
| 20 | database-data | vep | drizzle-pg-pglite-db-kit | Workspace package: pg Pool + drizzle client, boot-time migrate() that first runs CREATE EXTENSION IF NOT EXISTS vector, createTes… |
| 20 | database-data | vep | atomic-serial-allocator | nextSerial(scope) does an atomic upsert on a counters row, replacing count(*)+1 which collided between two clerks (money taken, r… |
| 20 | ai-llm | vep | ai-gateway-http-client | AiGatewayClient interface and HttpAiGatewayClient with a DEFAULT_TIMEOUTS table (complete 45s via AI_GATEWAY_TIMEOUT_MS, embed 20… |
| 20 | observability-security | vep | readiness-posture-report | readinessReport() returns blocker, warning and ok findings (sso_header_trusted, session_secret, passport_key, demo_mode, provider… |
| 20 | testing-qa | vep | query-count-budget-test-harness | Counts SQL statements via a session.prepareQuery monkeypatch and asserts budgets instead of milliseconds. Before/after: classMast… |
| 20 | testing-qa | vep | pglite-test-world | makeWorld() builds a fresh PGlite database with vector and all migrations, a TestClock (default 2026-07-13T09:00+05:30), a StubGa… |
| 20 | devops-deploy | vep | railway-docker-deploy-kit | Per-service Dockerfiles (node:22-alpine with corepack pnpm and --frozen-lockfile --filter, python:3.11-slim), railway.json with D… |
| 20 | design-tokens-theme | vep | design-tokens-css-v4 | Colour roles as CSS custom properties on :root (canvas, surface, raised, sunken, line, line-strong, ink, muted, faint, brand, bra… |
| 20 | design-tokens-theme | vep | motion-css-tokens | One easing cubic-bezier(0.22,1,0.36,1), durations 0.14-0.18s feedback, 0.32-0.42s entrance, 0.62s grow, 0.9s flash, 1.4s shimmer.… |
| 20 | ui-component | vep | motion-react-primitives | Client primitives: useReducedMotion (matchMedia), Reveal (IntersectionObserver once, data-shown), Stagger (index-based delay), Co… |
| 20 | ui-component | vep | initials-avatar-system | No photographs: initials on one of eight AA-checked bg/fg/ring pairs chosen by djb2 hash of the name (stable across consoles). in… |
| 20 | rbac-tenancy | web-dashboard | public-token-links-and-log-redaction | A pattern for client-facing pages opened by an unguessable token in the path (/p/, /s/, /i/, /c/ with report, invoice and PDF chi… |
| 20 | devops-deploy | web-dashboard | health-shutdown-ops-telemetry | /health verifies store writability and scheduler armed and returns 503 when degraded (detail only for signed-in sessions), GET /a… |
| 20 | devops-deploy | web-dashboard | ci-lint-gitleaks-workflow | GitHub Actions jobs check (Node 22.12.x and 22.x matrix, npm run check plus node --check dashboard/*.js), lint (eslint --max-warn… |
| 20 | observability-security | web-dashboard | site-health-collectors | Uptime probe that confirms a failure with 3 probes and treats WAF challenge pages as refusals, TLS certificate expiry with a 14-d… |
| 20 | design-tokens-theme | web-dashboard | tokens-dark-ramp-and-status | CSS custom properties on :root (lines 44-244): five-step dark surface ramp (#0b0b10 to #2a2a36), translucent white hairlines, fou… |
| 20 | design-tokens-theme | web-dashboard | theme-switch-light-dark | A :root[data-theme='light'] override block (styles.css 7006-7033) moves colour tokens only; a 21-line external theme.js sets the … |
| 20 | observability-security | web-dashboard | safe-html-templating | html`` tagged template auto-escapes every interpolation; raw() marks trusted markup; setHtml(el, tpl) renders and arms reveals; e… |
| 20 | ui-component | web-dashboard | button-system | .btn, .btn-primary (gradient), .btn-ghost, .btn-sm, .btn-danger, :active translateY(1px), disabled primary loses its fill, and bu… |
| 20 | ui-component | web-dashboard | status-chip-and-quiet-ok | .chip with data-tone good/warning/serious/critical/neutral, always an icon plus a word; chip(tone, label, title) helper; .state-o… |
| 20 | ui-component | web-dashboard | segmented-filter-and-subtabs | .seg segmented control with aria-pressed, .filter-bar/.filter-group/.filter-legend, .subtabs/.subtab with role=tablist and arrow/… |
| 20 | ui-component | web-dashboard | modal-dialog-focus-trap | trapFocus(container, {initial, returnTo}) keeps a stack so only the top trap handles Tab and restores focus on release; setModalO… |
| 20 | ui-component | web-dashboard | toast-and-undo | toast(message, tone, {ms}) with 4s default and 7s for errors, actionToast(message, label, onAction, {tone, ms=12000}) for undo, b… |
| 20 | app-shell-desktop-mobile | web-dashboard | app-shell-sidebar-topbar | .app grid 232px 1fr, sticky 100vh sidebar with brand mark (white-label via paintBrand), ten icon nav items with aria-current and … |
| 20 | analytics-reporting | web-dashboard | svg-line-chart-a11y | lineChart() with niceScale snapping steps to 1/2/2.5/5 x 10^n, HTML axis labels so type does not scale with the viewBox, named fo… |
| 20 | ui-component | web-dashboard | empty-skeleton-banner-states | .empty (icon, h3, p), .note (dashed inline empty), .skeleton shimmer, .banner (connection/freshness via #connectionBanner), uncon… |
| 20 | content-seo-marketing | web-design | seo-static-article-generator | Generates static HTML articles from Python data with title (30-65) and description (70-165) validation and a JSON-LD @graph (WebS… |
| 20 | testing-qa | web-design | seo-geo-sxo-audit-gate | Static audit plus Playwright checks at 390x844 and 1280x800 for overflow and console errors; optimiser fixes titles/meta, main an… |
| 20 | testing-qa | web-design | playwright-mobile-overflow-audit | Sweeps all pages at 390x844 and 1280x800 for horizontal overflow and console errors, plus an HTTP status sweep. |
| 20 | content-seo-marketing | web-design | ai-crawler-feeds | robots.txt allowing GPTBot, OAI-SearchBot, ChatGPT-User, ClaudeBot, PerplexityBot, Google-Extended, Google-CloudVertexBot, Appleb… |
| 20 | dev-process-agents | web-design | blast-protocol-and-agent-docs | Agent constitution with 5 phases (Blueprint, Link, Architect, Stylize, Trigger), 3-layer build, Protocol 0 discovery questions, p… |
| 20 | devops-deploy | web-design | vercel-static-deploy-config | vercel.json with cleanUrls, trailingSlash false, nosniff, X-Frame-Options SAMEORIGIN, Referrer-Policy, /admin rewrite and long as… |
| 20 | design-tokens-theme | web-design | design-language-anti-ai-ruleset | Written, checkable design doctrine: warm tinted neutrals, one accent, serif plus geometric sans, 8px grid with 12/24px proximity … |
| 20 | ui-component | web-design | button-badge-pill-set | Tracked-uppercase pill buttons (primary, secondary, gold, glossy, magnetic, minimal underline link), nested icon-circle button, l… |
| 20 | ui-component | web-design | glass-spotlight-bezel-card-kit | Frosted glass panel, mouse-following spotlight card (--mouse-x/--mouse-y radial glow plus masked 1.5px border), border-glow, doub… |
| 20 | app-shell-desktop-mobile | web-design | responsive-nav-header-and-drawer | Sticky blur header with scrolled shadow and gold underline active link, floating pill header (brev), shrink-on-scroll, announceme… |
| 20 | app-shell-desktop-mobile | web-design | mobile-action-surfaces | Five-tab SVG quick dock with active detection, sticky mobile CTA bar (Investoday .mobile-bar at 800px and below; root app.js afte… |
| 20 | search-filtering | web-design | command-palette-search-index | Ctrl or Cmd+K modal (YoganagariSearch) over a static search-index.json with category pills, arrow and enter navigation, role=dial… |
| 20 | content-seo-marketing | web-design | seo-geo-head-kit | Title 30-65 and description 70-165 gate, skip link, heading outline, Schema.org JSON-LD @graph, AI-crawler robots Allow rules, ll… |
| 16 | rbac-tenancy | cohost | tenant-ownership-guards | Tenancy is one column: every table carries host_id with onDelete Cascade from profiles, and ownership helpers resolve a body-supp… |
| 16 | jobs-queues-cron | cohost | fair-batch-and-run-budget-toolkit | Pure helpers that keep one tenant from starving the rest of a batch run: planFairBatch/interleave share a due batch (50 rows) equ… |
| 16 | observability-security | cohost | ssrf-safe-fetch | safeGetText() resolves DNS and requires ALL addresses to be public, pins the connection to the validated IP, follows redirects ma… |
| 16 | observability-security | cohost | safe-error-and-public-bounds | Conventions turned into helpers: never store or show exception text (provider and DB messages leaked into host-visible log rows),… |
| 16 | payments-billing | cohost | trial-plan-entitlement-lifecycle | Plan states (trial / active / past_due / paused / cancelled), PAYING_PLANS for segmentation, hasEntitlement()/enforcementEnabled(… |
| 16 | auth-identity | cohost | capability-token-link-portals | Public, login-free pages protected only by an unguessable uuid token in the URL: cleaning_jobs.portal_token, bookings.guest_porta… |
| 16 | admin-console | cohost | admin-broadcast-and-csv-export | Broadcast notification to all users in batches of 500 and a users CSV export capped at 50,000 rows, with csvCell guarding against… |
| 16 | content-seo-marketing | cohost | blog-cms-markdown-lite | blog_posts table with an admin editor, public /blog and /blog/[slug] (force-dynamic so a 404 is never cached), and a linear-time … |
| 16 | forms-validation | cohost | host-input-validation-and-caps | Pure Parsed<T> validators validated whole before any write, HTTP helpers (badRequest, readJsonObject, optionalUuid, tooManyReques… |
| 16 | other | cohost | date-only-and-timezone-kit | Date-only values are UTC-midnight Dates (@db.Date); helpers for IST today, month boundaries, day start instants and zoned wall-cl… |
| 16 | forms-validation | cohost | date-range-picker | 253-line range picker with real button days, aria-labels from pure rules in lib/guest/date-range-rules.ts, an aria-live hint, str… |
| 16 | content-seo-marketing | cohost | tool-page-shell-calculators | Lead-gen page template: kicker pill, h1, interactive calculator, details-based FAQ with FAQPage JSON-LD and related-tool cards. C… |
| 16 | auth-identity | content-machine | oauth-connect-engine | One fixed callback (/oauth/callback) for every network, with state stored hashed in oauth_pending (15-minute TTL, survives restar… |
| 16 | other | content-machine | brand-timezone-clock | Everything is stored in UTC; each brand has an IANA zone and country. lib_zone converts 'this brand's 9am' to UTC and a stored in… |
| 16 | app-shell-desktop-mobile | content-machine | dashboard-api-client-and-shell | One request() door (cookie auth, X-Requested-With CSRF header, ApiError, onUnauthorized listeners, queryString), hierarchical rea… |
| 16 | other | content-machine | cm-api-client-and-actions | Fetch wrapper with ApiError {status, detail} where status 0 means unreachable, 401 broadcast to listeners, X-Requested-With heade… |
| 16 | app-shell-desktop-mobile | content-machine | cm-app-shell | Responsive shell with brand switcher menu, collapsible icon rail (persisted), mobile off-canvas drawer, skip link, sticky translu… |
| 16 | search-filtering | content-machine | cm-command-palette | cmdk palette inside a Radix Dialog with places-first scoring, nav keywords and chord hints, server-side debounced search, unique-… |
| 16 | ui-component | content-machine | cm-shortcuts | useShortcuts with mod+shift combos and shortcutBlocked rules (typing, overlays, key repeat except j/k/arrows), g-then-key chords … |
| 16 | observability-security | content-machine | cm-global-status-banners | ConnectionBanner probes the server every 4s when unreachable and invalidates queries on recovery; PublishingBanner shows paused/o… |
| 16 | analytics-reporting | content-machine | cm-analytics-charts | Recharts small multiples with synced hover and bar fallback under 10 points, a platform comparison table with inline bars, a 7x24… |
| 16 | layout-page-template | content-machine | cm-approval-inbox | List-plus-detail review queue with roving focus, j/k/a/r/e keys, 10 second undo toasts, bulk approve, send-back with reason, stic… |
| 16 | ui-component | content-machine | cm-brand-widgets | BrandMark (logo or initials on a hashed-hue tile with luminance-chosen text), ColorSwatch, PaletteStrip, ContrastPill (AA/AAA/Lar… |
| 16 | forms-validation | content-machine | cm-wizard-and-checklist | Stepper-driven wizard with unsaved-work blocker (useBlocker plus beforeunload) and polling for the analysis step, a six-step setu… |
| 16 | forms-validation | content-machine | cm-draft-autosave | Hook that serialises saves, mirrors the draft to localStorage (cm_draft_<id>), and flushes with keepalive on pagehide and visibil… |
| 16 | ai-llm | content-machine | cm-generation-progress | Clock-driven step list with typical durations and an explicit 'Stop waiting' that states cost still counts; GenerationError via f… |
| 16 | other | content-machine | cm-format-and-zone-lib | Date, relative time, duration, number, percent, INR and pluralize helpers plus a wall-date time-zone approach (a Date whose local… |
| 16 | layout-page-template | content-machine | cm-settings-layout | Two-column settings layout (220px section nav plus sections), nested rows, Appearance segmented control (System/Light/Dark), Shor… |
| 16 | database-data | edubuddy | drizzle-schema-helpers | money() bigint-number column (names end _paise), id() varchar(32) ULID PK, ref() id-shaped column, ts() timestamptz, createdAt/up… |
| 16 | design-tokens-theme | edubuddy | tokens-dataviz-palette | Eight categorical series slots, a 7-step sequential ramp (seq-100..700), diverging poles (neg/mid/pos) and chart chrome (grid, ax… |
| 16 | other | edubuddy | format-indian-numbers-money | Intl en-IN formatters: formatINR (whole rupees, precise option for receipts), formatINRCompact (lakh/crore with k for thousands, … |
| 16 | dev-process-agents | edubuddy | ui-conventions-agent-rules | A short, checkable rule set: compose from the ui kit, tokens only (never raw hex or palette colours), status never by hue alone, … |
| 16 | database-data | evntx | append-only-evidence-tables | Ledger, audit and approval-style tables get SELECT/INSERT grants only plus a manch_forbid_mutation trigger that blocks UPDATE/DEL… |
| 16 | auth-identity | evntx | magic-link-external-party-access | Token stored as SHA-256 only, default 14-day TTL, single-use for decisions but viewable until expiry, bound to one document or ev… |
| 16 | admin-console | evntx | operator-console-break-glass | A separate operator identity (own table, email code plus TOTP, 12 hour session, cookie manch_ops_session) and /ops console to man… |
| 16 | observability-security | evntx | provider-metrics-sentry-otel | instrumentProviderCall records per-provider success and error counts in hourly Redis buckets (26 h TTL) feeding an integration_he… |
| 16 | messaging-notifications | evntx | email-whatsapp-template-system | NotificationKey registry mapping each key to typed payload, subject, HTML and text email layout and WhatsApp template (with optio… |
| 16 | documents-pdf-export | evntx | pdf-renderer-chromium | DTO validation (money figures must add up exactly) then React server rendering to HTML with an embedded base64 font |
| 16 | documents-pdf-export | evntx | csv-xlsx-export-injection-guard | Register specs (typed columns: text, money, date, integer, percent_bps) render to CSV and to XLSX with an Indian digit-grouping n… |
| 16 | forms-validation | evntx | csv-import-validation-pipeline | Quoted-field CSV parser, downloadable templates per entity, a validation pass that produces a row-level report before anything is… |
| 16 | admin-console | evntx | tenant-admin-settings-console | Settings area with a nav and guard: organisation profile, team members and roles (invite, change role, deactivate, MFA status), s… |
| 16 | app-shell-desktop-mobile | evntx | app-shell-capability-nav | A navigation model whose entries carry the capability needed, so the sidebar, command palette and quick actions are filtered by c… |
| 16 | testing-qa | evntx | playwright-multi-role-e2e | About 20 Playwright projects with setup projects that sign each persona in once and save storage state, per-module specs, an acce… |
| 16 | testing-qa | evntx | demo-seed-scenario-engine | pnpm db:seed creates platform data and a demo tenant; pnpm db:seed:demo runs a scenario (cast, chain, sample event, Tally) throug… |
| 16 | dev-process-agents | evntx | prd-acceptance-traceability | 814-line PRD with numbered FRs, section 7.2 acceptance scenarios that are executed as tests, NFR targets (p95 under 300 ms), appe… |
| 16 | design-tokens-theme | evntx | type-system-archivo-plex | Self-hosted variable Archivo (latin and latin-ext carrying the rupee sign, wdth 62-125) split into five voices (text, display, le… |
| 16 | design-tokens-theme | evntx | motion-focus-a11y-css | Mechanical motion table (90/160/240ms, ease-snap, no overshoot), 2px focus ring with the unlayered focus-visible outline fix for … |
| 16 | testing-qa | evntx | a11y-axe-e2e | Playwright plus @axe-core/playwright checks on login, home, event, estimate, bill review, receivables, GST and portal, and a scre… |
| 16 | ui-component | evntx | consequence-approval-dialogs | Maker-checker interaction kit: Ledger rows with operator gutter, ConsequenceList and sticky ConsequenceFooter, ConfirmApprove (co… |
| 16 | ui-component | evntx | command-palette | cmdk dialog skin (17px input with signal caret, 3px signal edge on the selected item, commandScore ranking) plus a 484-line app p… |
| 16 | ui-component | evntx | timeline-stepper | Horizontal stepper with a 3px rule track and CURRENT tag, vertical square-marker stepper, rule-based timeline, plus audit and app… |
| 16 | ui-component | evntx | small-utility-components | Copy-to-clipboard button, relative time, avatar stack, description list, signed metric delta, and platform-aware keycaps drawn as… |
| 16 | forms-validation | evntx | specialised-inputs | Rupee-to-paise money input, 6-digit OTP, ISO-string date picker with Monday start, file dropzone (20MB default, camera capture), … |
| 16 | layout-page-template | evntx | client-portal-template | Shell-less, mobile-first page for external approvers: --portal-brand white-label colour, document frame, tabs, ConsequenceList (W… |
| 16 | app-shell-desktop-mobile | evntx | app-shell-datum | Skip link, sidebar with brand row and tenant/GSTIN switcher, capability-filtered nav groups, disclosure or flyout parents, setup … |
| 16 | app-shell-desktop-mobile | evntx | keyboard-shortcut-system | Global hotkeys (Cmd/Ctrl+K, slash, question mark, G-then-letter within 1500ms with a hint toast, C for new, Alt+N, digit keys jum… |
| 16 | app-shell-desktop-mobile | evntx | nav-model-capability-gating | One NAV tree (home, sell, deliver, money, finance), SETTINGS_NAV and QUICK_ACTIONS with capability keys, shortcut letters and ico… |
| 16 | auth-identity | evntx | auth-screens | Split-screen login (brand statement, five-node chain track and numbered claims on the left, form on the right), email OTP code fo… |
| 16 | documents-pdf-export | evntx | pdf-document-system | React-to-HTML-to-PDF pipeline with a shared A4 stylesheet (Inter embedded, slate palette, per-tenant accent), letterhead, party b… |
| 16 | messaging-notifications | evntx | email-template-layout | Table-based 600px tenant-branded email with typed blocks (p, kv, amount, cta, code, quote, note, table, link), contrast-safe butt… |
| 16 | testing-qa | getfit | zero-float-money-lint | A 111-line Node script that scans src, edge and drizzle for float operations on lines containing money tokens, with a per-line es… |
| 16 | payments-billing | getfit | gst-invoicing-core | Issues financial-year-numbered tax invoices (AKH/2026-27/000123) and a separate credit-note series with negative amounts, freezes… |
| 16 | documents-pdf-export | getfit | invoice-pdf-renderer | A4 invoice and credit-note PDFs in Helvetica, deterministic output, a vector-drawn rupee mark and a drawable() sanitiser for text… |
| 16 | jobs-queues-cron | getfit | durable-retry-queue | A queue stored as table rows: backoff 5 min x2 capped at 240 min, 6 attempts, then a dead letter that raises a staff task. Unreac… |
| 16 | jobs-queues-cron | getfit | exception-task-queue | raisePaymentTask raises a StaffTask keyed by dedupeKey and escalates an existing open task in place instead of creating a duplica… |
| 16 | admin-console | getfit | feature-flags-tenant-settings | FeatureFlags and DEFAULT_TENANT_SETTINGS live on the tenant row (including custom roles, caps and the ai_conversation flag defaul… |
| 16 | database-data | getfit | portable-export-import-bundle | Exports a JSON bundle plus a CSV per table plus a manifest with sha256 (59 tables exported, 10 excluded with stated reasons). sch… |
| 16 | rbac-tenancy | getfit | custom-roles-narrowing | Up to 12 custom roles per tenant stored in tenant settings; each derives from a base role and can only remove permissions, never … |
| 16 | rbac-tenancy | getfit | nav-access-and-search-filter | DESTINATION_RULES is the one table that drives the sidebar, the command palette and the per-page destinationRefusal(); the search… |
| 16 | auth-identity | getfit | owner-setup-key-bootstrap | A key of at least 24 characters in AKHARA_OWNER_SETUP_KEY, entered at /signin?setup=1, creates the first owner once; use is audit… |
| 16 | auth-identity | getfit | signed-link-access | /m/<token> is an HMAC of the member id with per-call re-verification and no login; /kiosk/<token> carries a signed device id (pay… |
| 16 | forms-validation | getfit | public-enquiry-form-guard | Unauthenticated enquiry and callback forms behind a honeypot, zod validation, per-address, per-phone and per-page windows, with t… |
| 16 | messaging-notifications | getfit | outbound-message-guard | Every outbound text passes guardrail, then STOP opt-out, then marketing consent, then a rolling 30-day cap (default 8, transactio… |
| 16 | messaging-notifications | getfit | message-template-approval-gate | Message templates with typed variables, COPY_RULES, never-do checks and a once-per-variant approval gate before a template can be… |
| 16 | messaging-notifications | getfit | broadcast-automation-engine | Audience planning, automations as pure functions of data and date with day offsets, outcome tracking, and a scheduler that acts a… |
| 16 | observability-security | getfit | consent-ledger | Append-only per-member ledger with a monotonically increasing sequence (several writes can share a millisecond); the latest entry… |
| 16 | other | getfit | qr-encoder-zero-dep | 586-line QR Code encoder emitting SVG, tested against a reference encoder. |
| 16 | analytics-reporting | getfit | metric-registry-and-reports | Each metric declares id, label, unit, group, definition, formula in words, sources, caveats, higherIsBetter, periodScoped and a c… |
| 16 | other | getfit | ist-date-utils | Fixed UTC+5:30 arithmetic and minutesOfDay in the product timezone so results do not depend on the host timezone. Three overlappi… |
| 16 | app-shell-desktop-mobile | getfit | pwa-manifest-no-service-worker | Console manifest, a per-member manifest route with Cache-Control private, no-store, app identity constants and a script that rend… |
| 16 | layout-page-template | getfit | view-model-layer | Dependency direction app to components to server/views to modules to server to lib; components import neither modules nor server … |
| 16 | dev-process-agents | getfit | traceability-requirements-check | 81 functional requirements (15 areas; P0=48, P1=30, P2=3) in requirements.json; the script finds FR ids in test titles, regenerat… |
| 16 | design-tokens-theme | getfit | motion-system | motion/react wrapped in MotionProvider reducedMotion=user, with EASE_OUT and DURATION constants matching the CSS variables, Revea… |
| 16 | design-tokens-theme | getfit | font-pipeline-latin-devanagari | Seven woff2 files declared with @font-face and font-display swap: Inter variable 100-900 (latin and latin-ext, the latter carries… |
| 16 | design-tokens-theme | getfit | print-stylesheet | @media print forces white surfaces and black ink, hides [data-chrome] and .no-print, removes shadows, and lets invoices and cards… |
| 16 | ui-component | getfit | india-money-date-formatters | bigint paise to rupees with Indian digit grouping (12,34,567.89), compact L/Cr form, a real minus sign (U+2212); Percent always c… |
| 16 | search-filtering | getfit | url-driven-filter-bar | List-page controls whose state lives in the URL (?q, ?range, ?branch, ?page): chips with counts, a search plus selects row, an IS… |
| 16 | search-filtering | getfit | command-palette | The only keyboard shortcut in the app. Built from the same NAV tree as the sidebar plus a /api/search fetch for records; focus-tr… |
| 16 | ui-component | getfit | loop-video-and-motion-toggle | Looping hero video that always renders its poster, pauses or unmounts under reduced motion, and has a user-visible Pause/Play tog… |
| 16 | forms-validation | getfit | action-result-ux-pattern | action() wrapper returns ActionResult<T> = ok:data / error+code; the UI maps ok to a toast and error to inline Field errors; opti… |
| 16 | forms-validation | getfit | enquiry-form-honeypot | Public lead form with a hidden honeypot field, +91 10-digit phone hint, consent line and an action result that never reveals inte… |
| 16 | analytics-reporting | getfit | svg-chart-kit | No chart library. Charts are role=img SVG using the chart-1..5 tokens (5 series max), niceScale axes, a halo behind marks, a lege… |
| 16 | app-shell-desktop-mobile | getfit | nav-tree-and-role-access | One NAV data structure feeds the sidebar, the mobile sheet, the bottom bar and the palette; navAccess filters it to what the pers… |
| 16 | app-shell-desktop-mobile | getfit | pwa-manifest-and-install | Console manifest and a per-member-portal manifest named for the member's own gym, app icon as a first-letter tile, an INSTALL_CAP… |
| 16 | layout-page-template | getfit | auth-card-signin-page | Centred 28rem card with a +91 mobile field, a primary Send code, an or rule, a secondary passkey button and a quieter demo-mode n… |
| 16 | database-data | gmblr | append-only-archive-versioned-corrections | Forecasts, race events, market books and results are insert-only: SQLite RAISE(ABORT) triggers and a PostgreSQL plpgsql reject_ar… |
| 16 | realtime-sync | gmblr | versioned-event-log-state-machine | Operators post status events (open, delayed, started, finished, cancelled) with expected_version (optimistic concurrency), a stri… |
| 16 | forms-validation | gmblr | strict-input-models-and-reason-codes | A StrictInput base (extra=forbid, str_strip_whitespace, every datetime converted to UTC, AwareDatetime only, allow_inf_nan=False,… |
| 16 | auth-identity | gmblr | operator-bearer-token-guard | Write routes under /operator/ require 'Authorization: Bearer <OPERATOR_TOKEN>', compared with hmac.compare_digest in middleware b… |
| 16 | realtime-sync | gmblr | etag-conditional-polling | The server hashes the whole board except observed_at into an ETag and answers If-None-Match with a bodiless 304 (weak comparison,… |
| 16 | forms-validation | gmblr | strict-response-parsers | Zero-dependency runtime validators narrow unknown JSON into typed structures and throw on any contract drift (advice_enabled !== … |
| 16 | scraping-ingestion | gmblr | idempotent-bulk-importer-cli | import_meeting(payload, post) posts horses, races, books, events and results in dependency order through the operator API, treats… |
| 16 | scraping-ingestion | gmblr | paced-fetcher-evidence-cache | Fetcher issues serial GETs with a pause (default 2 s), identifying User-Agent, 30 s timeout and 3 attempts with 2.0*2^n backoff r… |
| 16 | observability-security | gmblr | read-only-api-proxy-coalescing | A backend-for-frontend proxy forwarding only GETs on an allowlisted path prefix with an allowlisted query per route, refusing enc… |
| 16 | content-seo-marketing | gmblr | operator-settings-templated-public-pages | Public SEO and trust files (canonical/og tags, about page, robots Sitemap line, sitemap.xml, RFC 9116 security.txt with a rolling… |
| 16 | observability-security | gmblr | redacted-json-logging-graceful-shutdown | One JSON line per page or error (t, level, event, method, path without query, status, ms), never addresses, headers, query string… |
| 16 | testing-qa | gmblr | playwright-disposable-stack-e2e | Spawns a seeded SQLite API fixture and the production web server on free ports, drives real Chromium at desktop and phone sizes w… |
| 16 | testing-qa | gmblr | node-server-sw-verification-suite | A 2,013-line harness boots server.mjs against a stub race service and a throwaway dist and asserts headers, CSP hashes, caching, … |
| 16 | dev-process-agents | gmblr | launch-and-ops-runbook-templates | Ordered, copy-pasteable runbooks that separate 'inputs only the operator can supply' from steps, say what must be verified after … |
| 16 | design-tokens-theme | gmblr | self-hosted-font-loading-kn-lazy | Fonts are npm-installed @fontsource packages (no third-party requests; CSP font-src 'self'): Manrope latin 400/500/600/700/800 im… |
| 16 | ui-component | gmblr | native-dialog-preferences-panel | Settings as a real modal <dialog>: showModal() makes the page inert and restores focus on close, click on the backdrop closes, he… |
| 16 | ui-component | gmblr | scroll-strip-tabs-with-edge-shadows | Race list that is a vertical rail at >=701px and a horizontal strip on phones: background-attachment layered gradients create fad… |
| 16 | ui-component | gmblr | jump-link-pill-nav | A row of 44px pill links (Runners, Check a price, Scorecard, Evidence, Find a horse) that wraps on desktop and slides on phones; … |
| 16 | ui-component | gmblr | disclosure-chevron-and-expand-toggle | One pure-CSS chevron for every opener (border-rotated pseudo-element, rotates when [open]), 44-48px summaries; native <details> f… |
| 16 | analytics-reporting | gmblr | definition-list-facts-and-metric-grid | dl-based key/value presentation in four densities: .facts (rows with hairlines, bold right-aligned dd), .payoff (large 1.8rem amo… |
| 16 | layout-page-template | gmblr | card-with-status-strip-and-footer | Primary content card: radius 14 (demo) / 20 (desk), header row (number badge or eyebrow + h2 + meta + status chip), a full-width … |
| 16 | layout-page-template | gmblr | desk-page-template-header-title-controls | Single-column responsive page: white header with wordmark + tagline + a nav (current 'Race desk' label and one link to the demo),… |
| 16 | content-seo-marketing | gmblr | plain-language-voice-and-banned-vocabulary-rules | Voice rules extracted from the copy and enforced in tests: short declarative sentences, uncertainty before numbers, no hype, no '… |
| 16 | ui-component | gmblr | simple-expert-density-mode | A toggle button (aria-pressed) flips a root class (simple-mode/expert-mode) and the data shown: Simple raises key sentences to 1.… |
| 16 | ui-component | gmblr | hear-this-audio-control | Primary audio action: planSpeech picks language/voice (never English text to a Kannada voice), loadVoices waits up to 2s, rate 0.… |
| 16 | app-shell-desktop-mobile | gmblr | shareable-url-view-state | Query-string view state (?view=demo, &meeting=, &race=, venue) read once, validated against the venue prefix and a 150-char limit… |
| 16 | search-filtering | gmblr | search-form-with-live-status-and-expandable-results | Labelled input + submit button (56px), minimum 2 characters with an explicit hint instead of a silent no-op, status paragraph wit… |
| 16 | other | gmblr | intl-formatters-and-natural-language-numbers | Formatter set: money(paise) via Intl en-IN INR, percent (max 1 fraction digit), timestamp 'D Mon YYYY, h:mm am IST' always with t… |
| 16 | auth-identity | harness | scoped-api-keys-and-grants | Remote-control keys shaped hct_<6-char id>_<43 base64url>, stored only as SHA-256 hashes and shown once. Each key carries scopes … |
| 16 | observability-security | harness | hash-chained-audit-log | Append-only audit log, one JSONL line per call, each line hash-chained to the previous; monthly files control/audit-YYYY-MM.jsonl… |
| 16 | realtime-sync | harness | event-bus-sse-stream | One snapshot plus an SSE event stream: EventBus (engine/bus.ts) fans typed events out; StreamHub in server/http.ts pushes state a… |
| 16 | third-party-integrations | harness | mcp-server-control-surface | Exposes the app to outside agents as an MCP server (dedicated listener 127.0.0.1:4319 serving only /mcp and /control/v1/*) and as… |
| 16 | jobs-queues-cron | harness | routines-and-watch-scheduler | Scheduling features without a cron daemon: natural-language recurrence parsing, at most 50 routines, 'runs once when back, never … |
| 16 | ai-llm | harness | llm-provider-adapters | One Adapter interface over Claude Code (--setting-sources user --strict-mcp-config), Codex, Antigravity agy (stream-json), Cursor… |
| 16 | ai-llm | harness | token-economy-rules | A set of measured rules for cutting model cost: prompt only what a step needs, upstream views instead of raw outputs, cut from th… |
| 16 | ai-llm | harness | skills-library-and-safety-scan | Skills in the SKILL.md format, installable from a GitHub repo with duplicate detection, scanned by a versioned rule set (SAFETY_R… |
| 16 | ai-llm | harness | needs-you-approvals-inbox | A single inbox of items needing a human: paid_overflow, auth, clarify, failure, gate and interrupted. Each approval has options, … |
| 16 | ai-llm | harness | deterministic-tool-steps | Workflow steps that call an MCP tool or connector directly with no model in between, with {{steps.<id>.json...}} templating over … |
| 16 | search-filtering | harness | bm25-search-index | Small dependency-free BM25 search (153 lines) used for command search and memory. |
| 16 | forms-validation | harness | nl-date-and-recurrence-parser | Pure parsing of 'every weekday at 9', 'tomorrow noon' and similar into rules and instants with an injected now and TZ handling; n… |
| 16 | storage-media | harness | results-folder-outbox-and-event-archive | Artifact and log file store: artifact bodies as files under <dataDir>/artifacts/<ws>/<id>.<ext>, size-capped append-buffered logs… |
| 16 | documents-pdf-export | harness | electron-offscreen-pdf-video-renderer | Hidden BrowserWindows with JavaScript disabled and network-denying sessions render HTML to PDF and frames to video. |
| 16 | app-shell-desktop-mobile | harness | renderer-lib-routes-shortcuts-store | A small non-framework client toolkit: hash-route table, keyboard shortcut registry, desktop bridge wrapper, snapshot store with s… |
| 16 | devops-deploy | harness | installer-ci-pipeline | Verify Taskmith CI (format check, Playwright install, tests, build, e2e, e2e:aha, Electron smoke under xvfb with chrome-sandbox s… |
| 16 | testing-qa | harness | e2e-playwright-golden-path-harness | scripts/e2e.mjs (1,052 lines) drives golden paths and fails on any console error or off-loopback request; aha.mjs replays the PRD… |
| 16 | design-tokens-theme | harness | font-bank | 45 @fontsource families by category with weights, italics, licence and feel; FLAGGED_FONTS list of overused defaults; CSS stack b… |
| 16 | design-tokens-theme | harness | brand-kit-token-export | Pure builders that turn a brand kit into Design Tokens Community Group JSON (2025.10), CSS custom properties and a Tailwind v4 th… |
| 16 | design-tokens-theme | harness | design-language-presets | Data-only coherent looks: palette, font pair, radius, motifs, grid, forbidden tells. Sites: swiss, editorial, soft-local, brutal,… |
| 16 | forms-validation | harness | use-action-pending-toast | Pattern: every mutation resolves to result or null, toasts the server message on failure, refetches the snapshot when the live st… |
| 16 | analytics-reporting | harness | confidence-gauge-sparkline | 20-segment capacity Gauge with four confidence encodings (solid, hatched, desaturated plus clock, dotted) distinguishable in gray… |
| 16 | other | harness | format-library | Pure formatters: num (western/Indian grouping), money (INR with K/L/Cr compact, USD K/M/B, U+2212 minus, approx), pct, confidence… |
| 16 | dev-process-agents | harness | styleguide-living-docs | In-app #/styleguide route that renders every primitive and token live (hero, swatches, gauges, status, overlays) plus a README in… |
| 16 | app-shell-desktop-mobile | harness | hash-router | Tiny hash router (#/home etc.) with ROUTE_TITLES setting document.title to '<Route> · Taskmith', href/navigate helpers and route-… |
| 16 | app-shell-desktop-mobile | harness | desktop-shell-electron | Sandboxed renderer with context isolation and a tiny preload bridge (platform, pickFolder, openPath, saveFile, savePdf), embedded… |
| 16 | documents-pdf-export | harness | deck-report-studio | 88-file engine: design languages with office-safe pptx fonts, layout recipes (cover, claim, compare, number, process, image, char… |
| 16 | documents-pdf-export | harness | markdown-artifact-renderer | marked plus DOMPurify pipeline, zero-dependency tokenisers for TS/JS/Py/HTML/CSS/SQL/Bash/YAML/JSON, GitHub-style callouts, word … |
| 16 | content-seo-marketing | harness | brand-book-and-health | Brand book with colour, type, logo, voice, rules, imagery, health and export sections; about 35 deterministic health checks; voic… |
| 16 | testing-qa | isw | authz-guard-ratchet-specs | Static ratchet tests that read the source tree (TypeScript compiler API) and fail if any app/ page lacks a server-side guard, if … |
| 16 | third-party-integrations | isw | signed-write-api-and-public-read-api | Write API /api/v1/* with x-api-key (hashed, scoped ApiKey), x-signature (hex HMAC-SHA256 of the raw body) and x-idempotency-key (… |
| 16 | third-party-integrations | isw | outbound-webhooks-ssrf-guard | Endpoints subscribe to event types; each delivery is signed X-ISW-Signature: sha256=..., carries X-ISW-Delivery, retries at 1 min… |
| 16 | auth-identity | isw | signed-token-links | No-login access for badges, agendas, recaps, surveys, investor and sponsor portals, exhibitor live views, member cards and unsubs… |
| 16 | messaging-notifications | isw | consent-ledger | ConsentRecord is append-only; changeConsent() is the one rule function. An opt-out is permanent until a fresh opt-in and a ticked… |
| 16 | documents-pdf-export | isw | pdf-chromium-share-cards | Reports are normal Next pages with print CSS; playwright-core renders them to PDF or PNG. RenderSlots semaphore caps concurrent C… |
| 16 | analytics-reporting | isw | metrics-semantic-layer | Rule: no ad-hoc SQL in components; each metric is defined once with a description, formula and caveats. createQueryMemo shares id… |
| 16 | content-seo-marketing | isw | public-website-app | Separate Next app with no database: zod-typed client over the public read API (ISR and tags), signed write client for forms, a mo… |
| 16 | testing-qa | isw | local-verify-all-gate | Runs typecheck, lint, three builds, the default web suite in six shards, a11y, gateway, signin, webhooks, prod, club and site ste… |
| 16 | devops-deploy | isw | railway-deploy-runbook | 1,196-line runbook (local trial, deploy and rollback, env vars, integration turn-on steps, roles and expiry, migrations, backups,… |
| 16 | design-tokens-theme | isw | edition-accent-derivation | Turns one hex accent chosen in the CMS into five CSS variables (--accent, --on-accent, --accent-text, --accent-on-dark, --accent-… |
| 16 | design-tokens-theme | isw | motion-keyframes-and-reduced-motion-css | Named keyframes in the preset (fade-in, slide-up, slide-in-right, shimmer, pulse-dot, count-flash, fade-up, ping-soft) plus a lar… |
| 16 | ui-component | isw | ui-toast-sonner | Sonner Toaster bottom-right with important-class overrides so toasts match the card, border and action-button styling (orange act… |
| 16 | ui-component | isw | ui-status-pill | Tone-mapped pill (neutral, orange, green, red, gold, navy, blue) with optional dot and pulse, plus a RED/AMBER/GREEN GateHealthDo… |
| 16 | ui-component | isw | ui-pagination | Prev/next links driven by searchParams (no client state), linkAs prop for next/link, aria-live status text. |
| 16 | ui-component | isw | site-ui-bits | Pill-shaped btn() variants (accent, dark, light, ghost; md min-h-11, lg min-h-14), Eyebrow, SectionHeading, Container (max-w-7xl … |
| 16 | ui-component | isw | framer-motion-reveal-stagger | Reveal (0.55s, 22px rise, viewport margin -80px, once), Stagger and StaggerItem; MotionConfig reducedMotion='user' at the root so… |
| 16 | ui-component | isw | site-media-facades | Photo removes itself on load failure and uses next/image only for allow-listed hosts; VideoEmbed shows a poster and loads youtube… |
| 16 | layout-page-template | isw | auth-split-layout | Two-panel sign-in: navy brand panel with dot pattern and blurred orbs beside a paper form panel (lg grid-cols-[1.05fr_1fr]); the … |
| 16 | layout-page-template | isw | console-page-templates | The repeated page recipe: requireRole() at the top, <div className='pb-16'><PageHeader/><div className='px-6 py-6'>...; list page… |
| 16 | layout-page-template | isw | club-site-shell | Sticky h-20 header that is transparent over the hero on / until scrolled 48px, avatar dropdown, 44px mobile tap targets; navy foo… |
| 16 | forms-validation | isw | club-join-form | noValidate form with zodResolver, aria-invalid and aria-describedby per field, server field errors mapped with setError and shoul… |
| 16 | analytics-reporting | isw | metric-tile-provenance | KPI tile (plain or card variant, accents orange/green/navy/gold/red/blue) whose tooltip shows definition, formula, source and as-… |
| 16 | content-seo-marketing | isw | site-copy-externalisation | All marketing copy lives in typed constants (SEASON_ONE, PLAN, CONTACT, HOME, EDITION incl. empty-state copy and FAQ, FOOTER, SPO… |
| 16 | messaging-notifications | isw | branded-email-shell | Table-based 560px white card on a paper background with navy header (28px logo), a 5px tricolor gradient row, ink text, hidden pr… |
| 16 | other | isw | locale-india-formatters | formatMoney (minor units + ISO currency, optional compact Indian Cr/L/K or standard K/M/B/T notation) built on toFixed to avoid S… |
| 16 | testing-qa | isw | copy-and-layout-guard-specs | Tests that encode content policy as assertions (tool copy has no em dash and never names 'ISW OS', no mailto or email address on … |
| 16 | auth-identity | nitksaa | scoped-access-token-store | One access_token table (purpose enum, SHA-256 token_hash, subject_id, jsonb payload, expires_at, consumed_at, max_uses, use_count… |
| 16 | other | nitksaa | state-machine-with-db-checks | validateTransition() is pure and returns the offending field; transition.ts applies it in one transaction with UPDATE ... WHERE s… |
| 16 | messaging-notifications | nitksaa | transactional-outbox-notifications | The notification row (status queued/sending/sent/failed/failed_permanent/skipped_no_address, attempts, provider_message_id, rende… |
| 16 | storage-media | nitksaa | image-upload-pipeline | Magic-number sniffing (not extension or Content-Type), 15 MB cap, 80 megapixel decompression-bomb guard, sharp pipeline producing… |
| 16 | ai-llm | nitksaa | ai-grounding-no-invented-facts | Extraction output must pass a strict zod schema and a grounding pass: every value needs a verbatim evidence quote present in the … |
| 16 | scraping-ingestion | nitksaa | csv-import-engine | Encoding detection (UTF-8, BOM, UTF-16 LE/BE, windows-1252), delimiter sniffing, ragged rows, title rows above the header, duplic… |
| 16 | forms-validation | nitksaa | public-form-resilience | A server action shaped for useActionState that works with JavaScript off and echoes everything typed on failure; classifies datab… |
| 16 | design-tokens-theme | nitksaa | tokens-shape-elevation-motion | Five radius steps (xs .25rem to xl 1rem), four shadows tinted with the ink hue (255) instead of pure black, two named animations … |
| 16 | ui-component | nitksaa | ui-card-family | Card, CardHeader, CardTitle (0.9375rem), CardDescription, CardContent, CardFooter on surface with line border and shadow-xs. Used… |
| 16 | ui-component | nitksaa | ui-disclosure-details | A native <details> accordion with a rotating chevron, closed by default, working with JS disabled. Chosen over the declared-but-u… |
| 16 | ui-component | nitksaa | command-palette-aria-combobox | Ctrl/Cmd+K or / opens a modal palette built on the ARIA combobox/listbox pattern: ranked score 0-6 over label, keywords and descr… |
| 16 | ui-component | nitksaa | status-timeline-and-audit-trail | Two timelines: a public four-step stepper that says 'Done', 'Where it is now', 'Still to come' or 'Not reached' in words with ari… |
| 16 | app-shell-desktop-mobile | nitksaa | nav-registry-role-filtered | One NAV_GROUPS array (Content, Roster, Insight, Outreach, Admin) of items with permission, icon key, description and keywords; na… |
| 16 | layout-page-template | nitksaa | three-pane-review-desk-template | Master-detail desk: filter rail lg:w-64, list lg:w-[24rem], detail flex-1; below lg the panes stack and the detail replaces the l… |
| 16 | layout-page-template | nitksaa | confirmation-receipt-pages | Receipt pattern: huge tabular reference (text-[2.25rem] sm:text-[2.75rem] tracking-[0.08em]), three outcomes by contact route (em… |
| 16 | forms-validation | nitksaa | typed-count-confirmation-and-recost | Two guard-rail dialogs for expensive or irreversible actions: typing the recipient count to confirm for sends over 500, and re-co… |
| 16 | scraping-ingestion | nitksaa | csv-import-mapping-wizard-ui | Upload then map columns with sample rows shown under each header, a batch-year basis panel, conflict-field picker and a run repor… |
| 16 | admin-console | nitksaa | kill-switch-indicator-and-flag-cards | Sidebar footer popover 'N features paused' (PowerOff, text-warning) that lists what is off and what each switch's whenOff does; s… |
| 16 | admin-console | nitksaa | settings-crud-panels | Settings layout with PageHeader and link tabs (-mb-4 rule), each panel a table plus Dialog create/edit with EmptyState and Action… |
| 16 | ai-llm | nitksaa | ai-assist-with-manual-fallback-ui | One code path: with AI paused or off the panel renders only the manual textarea, and the kill-switch badge explains why; with AI … |
| 16 | content-seo-marketing | nitksaa | public-copy-voice-guide | Voice rules (say what happened and what to do, never 'invalid', 'forbidden' or 'error', no stack traces, sentence-case instructio… |
| 16 | observability-security | picasso | envelope-encryption-kms | LocalKmsDriver derives a per-tenant key-encryption key by HKDF-SHA256 from KMS_LOCAL_ROOT_KEY with the tenant id as salt, wraps d… |
| 16 | messaging-notifications | picasso | signed-outbound-webhooks | HMAC-SHA256 over timestamp.body with headers x-creative-director-signature, -timestamp, -event-id and -event. Four event types (a… |
| 16 | auth-identity | picasso | share-links-external-review | 256-bit share token stored only as a digest in share_links. getShareActor turns a token into an external_reviewer actor scoped to… |
| 16 | ai-llm | picasso | provider-adapter-registry-routing | GenerationAdapter interface (compileCraft, compileCast, validateCredential, estimateCost, submit, poll, handleWebhook, cancel) wi… |
| 16 | app-shell-desktop-mobile | picasso | app-shell-workspace-guard | Layout-level guard (getActor then redirect to /login), brand layout resolves the slug against what the actor may reach and calls … |
| 16 | dev-process-agents | picasso | requirements-traceability | Collects FR-nnn citations across src, scripts, forge, scorer and tests and writes docs/REQUIREMENTS-TRACE.md (101 of 101 cited re… |
| 16 | testing-qa | picasso | golden-set-harness | Runs five required golden cases (indic-typography, likeness-refusal, brand-isolation, budget-cap, craft-reproducibility) against … |
| 16 | testing-qa | picasso | degraded-mode-e2e | Four specs: degradation (outage of a dependency must be visible), kill-switch (no provider call and zero ledger rows, measured fr… |
| 16 | database-data | picasso | db-migrate-reset-seed-scripts | migrate.ts creates the vector and uuid-ossp extensions, runs drizzle migrate, applies rls.sql and prints a friendly message on EC… |
| 16 | forms-validation | picasso | enums-single-source-of-truth | Taxonomies (roles, deliverable categories, production paths, field provenance, craft scope, licence classes, rejection reasons ... |
| 16 | design-tokens-theme | picasso | overlay-and-media-surface-styles | Pure class-string constants for scrim, modal surface (rounded-2xl shadow-e4), floating surface (rounded-xl shadow-e3), menu item … |
| 16 | design-tokens-theme | picasso | contrast-guardrails | Pure WCAG helpers (hex normalise, luminance, contrast ratio, grade, reading) and a test that parses globals.css, converts OKLCH t… |
| 16 | design-tokens-theme | picasso | colour-science-lib | Exact sRGB/linear/XYZ/Lab conversions, CIEDE2000 (header says validated against published reference data), WCAG 2.2 contrast and … |
| 16 | ui-component | picasso | file-drop | Drag and drop zone with a keyboard-operable alternative (WCAG 2.5.7), accept-list and size validation, human-readable byte format… |
| 16 | ui-component | picasso | keyboard-grid-navigation | A reusable pattern for high-frequency review: j/k/h/l and arrows, Home/End, single-letter actions, Enter/Space to open, slash to … |
| 16 | forms-validation | picasso | destructive-and-step-up-patterns | Confirmations that name the measured consequence, password re-authentication for dangerous operations, kill-switch rows that stat… |
| 16 | analytics-reporting | picasso | dependency-free-charts | SVG and div-based charts with no chart library: Sparkline (pure path builder), StackedBar with a hatched provisional segment and … |
| 16 | layout-page-template | picasso | settings-layout-rail | GlobalBar plus a sticky 14rem rail and a content column up to 92rem, with a header component and a permission notice that explain… |
| 16 | content-seo-marketing | planet-group | editorial-status-lifecycle | Every guide (frontmatter status) and registry entry (status field) carries draft / published / rejected. Site filter visible(x) =… |
| 16 | content-seo-marketing | planet-group | jsonld-graph-and-entity-schema-builder | One JSON-LD @graph per page: base nodes NewsMediaOrganization, WebSite and TouristDestination (Wikidata sameAs, GeoCoordinates) p… |
| 16 | layout-page-template | planet-group | multi-tenant-astro-site-template | astro.config.mjs reads CITY (default goa) and CITY_OS_ROOT, loads cities/<CITY>/city.json, sets site=https://<brand.domain>, publ… |
| 16 | layout-page-template | planet-group | editorial-site-shell | Astro base layout: dark utility strip, optional preview banner, centred masthead, sticky 3-column nav with mega dropdowns and sea… |
| 16 | ui-component | planet-group | masthead-brand-lockup | Brand mark built from a 2x2 CSS grid in blue/yellow/green/red with ink border and hard shadow, stacked with spaced uppercase eyeb… |
| 16 | layout-page-template | planet-group | registry-hub-template | One generic listing page rendering any of five entity registries from a REGISTRIES config (label, path, noun, portrait flag, sear… |
| 16 | layout-page-template | planet-group | registry-detail-template | Profile page: crumbs, detail hero (4:3 or 4:5 photo with yellow offset shadow, sticker group, status chip, tags, Save and Copy-li… |
| 16 | content-seo-marketing | planet-group | seo-head-and-jsonld-graph | Title/description/canonical/robots (noindex while status != live), OG + Twitter, geo meta, alternate links, and an @graph with Ne… |
| 16 | content-seo-marketing | planet-group | seo-geo-machine-endpoints | Seven build-time endpoints: robots flips between Disallow-all (preview) and explicit allows for GPTBot, OAI-SearchBot, ClaudeBot,… |
| 16 | content-seo-marketing | planet-group | svg-brand-asset-generator | Node script that writes a 4-quadrant favicon with city initial, a 1200x630 default OG card (offset ink shadow, sticker, tagline w… |
| 16 | testing-qa | planet-group | editorial-quality-gates | validate.mjs scans JSON/MD/Astro/TS/CSS for pictographic emoji (allows (c) (R) TM) and checks schemas; audit.mjs crawls dist/ for… |
| 16 | database-data | stridez | db-prefixed-ulid-ids | Ids are <prefix>_<26-char Crockford ULID> (about 37 prefixes such as usr, ses, sub, pay, inv, aud). newId is time-ordered random;… |
| 16 | rbac-tenancy | stridez | rbac-role-ladder-gates | A single users.role enum (user < author < editor < ops < admin) with ROLE_RANK, requireRole, assertRole, assertAnyRole and reques… |
| 16 | observability-security | stridez | consent-ledger-notices-as-data | A consents table that is append-only by trigger, five purposes (account, notifications_push, notifications_email, analytics, mark… |
| 16 | observability-security | stridez | data-rights-export-erasure-retention | RETENTION_SCHEDULE as data; exportUserData emitting format 'stridez.dpdp.export/1'; eraseUser that tombstones the email, writes a… |
| 16 | observability-security | stridez | audit-log-provenance | writeAudit, auditFor and recentAudit over the append-only audit_log table (two action vocabularies, canon AuditAction and Content… |
| 16 | payments-billing | stridez | payment-provider-abstraction | PaymentProvider (createOrder, createSubscription, fetchPayment, verifyWebhookSignature, cancelSubscription) selected by has.razor… |
| 16 | payments-billing | stridez | subscription-state-machine | States trialing, active, past_due, grace, cancelled, expired with an explicit TRANSITIONS table that throws SubscriptionTransitio… |
| 16 | rbac-tenancy | stridez | entitlements-capability-matrix-payload-gating | Tiers free, premium and comp, CAPABILITIES as data with neverGated flags and PREMIUM_FIELD_KEYS, resolve.ts that merges the entit… |
| 16 | messaging-notifications | stridez | notification-fanout-dedupe | A DomainNotificationEvent union fanned out to followers: a unique dedupeKey gives exactly-once delivery, consent decides the chan… |
| 16 | scraping-ingestion | stridez | ingestion-adapter-pipeline | A ClubAdapter contract (fetch, parse, fingerprint, a declared shape, alternateShapes, quirks) driven by runIngestion in a fixed o… |
| 16 | scraping-ingestion | stridez | source-drift-snapshots-alerts | fingerprintPayload hashes the structural path set of a payload and detectDrift compares asymmetrically (a missing required path o… |
| 16 | admin-console | stridez | ops-console-shell-audited-actions | An /ops area with a role-gated layout, nav, shared UI primitives, and a result-reporting convention (server actions redirect with… |
| 16 | ai-llm | stridez | ai-grounding-fact-checker | GroundingBundle (GroundedRow ids, gaps, lexicon) built from database rows with no user PII and run through the input guard, a pro… |
| 16 | ai-llm | stridez | ai-eval-harness-ci-gate | Five suites with blocking thresholds (grounding at least 0.98, no-fabrication 100%, refusal at least 0.98, schema and label 100%,… |
| 16 | search-filtering | stridez | search-transliteration-ladder | Normalisation ladder (plain, Indic-folded, Metaphone-style phonetic key), a search_index table with B-tree indexes only (no pg_tr… |
| 16 | content-seo-marketing | stridez | i18n-cookie-catalogue | Locales en and hi, a stridez-locale cookie rather than a URL prefix, negotiateLocale from Accept-Language, flat message catalogue… |
| 16 | app-shell-desktop-mobile | stridez | pwa-service-worker-offline | A hand-written service worker: cache-first for hashed assets, network-first for race pages, stale-while-revalidate for profiles, … |
| 16 | devops-deploy | stridez | deploy-railway-prepare-bootstrap | railway.json: NIXPACKS build, npm run build, npm run start, preDeployCommand npm run deploy:prepare, healthcheck /api/health with… |
| 16 | testing-qa | stridez | seed-deterministic-rng-demo-data | makeRand(...parts) returns an independent stream per named purpose (next, int, float, step, pick, weighted, bool, shuffle, sample… |
| 16 | design-tokens-theme | stridez | font-pipeline-selfhost | Five next/font/local declarations (Fraunces and Inter latin preloaded; extended-latin and Noto Sans Devanagari as separate famili… |
| 16 | ui-component | stridez | ui-toast-system | Imperative toast.success/error/warn/info backed by a zustand store; limit 4 on screen, default 5000ms, errors persist until dismi… |
| 16 | ui-component | stridez | icon-system-line-24 | About 72 hand-drawn 1.5px round-cap line icons as path data in one 389-line file, an Icon component (currentColor; a title prop s… |
| 16 | app-shell-desktop-mobile | stridez | pwa-offline-install | Hand-written service worker with per-surface caching strategy and an offline shell that precaches its own hashed assets (D14); id… |
| 16 | layout-page-template | stridez | error-and-lost-pages | A 404 that is search-first with a destination index, rendered inside the shell; segment error boundaries using ErrorState; a glob… |
| 16 | storage-media | stridez | media-photo-hero-pipeline | Build script produces AVIF and WebP renditions plus blur placeholders into a manifest; Photo renders a hand-rolled picture elemen… |
| 16 | ui-component | stridez | motion-reveal-ambient | Reveal and ArmOnView share one useArmed hook and never hide content before it reveals; Parallax; AmbientVideo loads only past fou… |
| 16 | analytics-reporting | stridez | dataviz-series-charts | RatingCurve is a 720x240 line chart with a sparkline mode, line breaks at absent values, hollow dashed provisional points, CSS-on… |
| 16 | other | stridez | formatting-time-money-helpers | IST-only 24-hour times, long, medium and short dates, relative-to-now, season labels; integer paise money with en-IN digit groupi… |
| 16 | layout-page-template | stridez | bento-profile-grid | Six-column grid with spans 2/3/4/6, lg overrides, tones plain, boxed, sunken, feature and ruled (hairline top only), items-start … |
| 16 | dev-process-agents | stridez | vendored-design-skills | Upstream third-party skills vendored into the repo: impeccable v4.1.2 (164 files with a detect script for UI anti-patterns and fo… |
| 16 | rbac-tenancy | tcktng | platform-admin-roles | Two-tier platform admin model: any admin moderates ordinary accounts, only super-admins (phones in ADMIN_PHONES) can grant/revoke… |
| 16 | rbac-tenancy | tcktng | organizer-team-rbac | Multi-tenant access layer: a user belongs to one organizer through an OrganizerMember row (Owner/Manager/Staff, Pending/Active/De… |
| 16 | observability-security | tcktng | ssrf-safe-outbound-fetch | Resolve once, reject any private answer, dial the pinned address and re-check every redirect hop, for user-supplied URLs (AI extr… |
| 16 | jobs-queues-cron | tcktng | claim-once-fanout-notifications | Pattern for 'tell each user exactly once' jobs: a unique (userId, eventId, kind) claim row written in the same db.$transaction as… |
| 16 | payments-billing | tcktng | razorpay-gateway-client | Gateway wrapper (null when unconfigured), automatic-capture orders, idempotent refunds, HMAC verification of the browser callback… |
| 16 | payments-billing | tcktng | idempotent-payment-fulfilment | Payment confirmation by three independent paths (browser verify, webhook, 5-minute reconcile job) that all call one idempotent fu… |
| 16 | storage-media | tcktng | cloudinary-image-upload | Upload route requiring a signed-in user, rate limited per IP (20 per minute), body read through a capped reader to 10 MB, image t… |
| 16 | scraping-ingestion | tcktng | polite-scraper-framework | Fetch layer with an honest bot identity, robots.txt parser/cache, per-host pacing and bot-wall detection that never disguises or … |
| 16 | database-data | tcktng | postgres-concurrency-guards | The concurrency idioms the repo uses repeatedly: conditional updateMany as an atomic claim, pg_advisory_xact_lock per user, sorte… |
| 16 | admin-console | tcktng | admin-console-shell | Section-based admin console: one loadAttention() query set drives both the 'needs attention' inbox and the nav badges, with a com… |
| 16 | observability-security | tcktng | account-deletion-and-data-export | Deletion that anonymises rather than erases (so financial history stays consistent), enumerates every table that holds personal d… |
| 16 | analytics-reporting | tcktng | consent-and-attribution | Edge-safe consent cookie (all/essential) that gates an optional first-party attribution cookie (eb_attr, 30 days) recording UTM o… |
| 16 | app-shell-desktop-mobile | tcktng | pwa-service-worker-shell | Versioned caches (pages, static, capped image cache of 60 entries), an offline page that shows saved tickets, never-intercept rul… |
| 16 | devops-deploy | tcktng | guarded-demo-mode-and-seed | Demo mode that is safe to ship: boot-time warnings when demo auth or mock payments are on in production, an auto-seed that only r… |
| 16 | testing-qa | tcktng | invariant-guard-suites | Tests that pin repo-wide invariants rather than behaviours: marketing text may not claim features that code lacks, server-only mo… |
| 16 | design-tokens-theme | tcktng | theme-preference-mechanism | Non-visual mechanism only: first-party eb_theme cookie (system/light/dark), server-rendered data-theme attributes, a tiny head sc… |
| 16 | ui-component | tcktng | accent-badge-dot | Small pill badge with three tones (soft, solid, photo) over a shared ACCENT_BADGE_BASE string, plus a pulsing AccentDot (accent-p… |
| 16 | ui-component | tcktng | smart-image | Wraps next/image, sets unoptimized unless canOptimizeImage(src) (allowlist in image-hosts.ts), and swaps to fallbackSrc once on e… |
| 16 | ui-component | tcktng | optimistic-toggle-button | 44px round toggle with optimistic state, revert on failure, 401 redirect to /login?redirect=..., active:scale-90 press feedback. |
| 16 | app-shell-desktop-mobile | tcktng | bottom-nav-mobile | Fixed lg:hidden bar with Home, Explore, Tickets, Account or Sign in; accent top bar on active; unread badge; padding max(0.25rem,… |
| 16 | layout-page-template | tcktng | auth-login-card-template | Full-height centred layout with a dimmed photo background and gradient; two-step card (phone then OTP) with +91 prefix input, 6-d… |
| 16 | content-seo-marketing | tcktng | marketing-hero-home | Hero with clamp-sized headline (clamp(2.25rem,7.4vw+0.5rem,3.4rem) up to lg:clamp(2.6rem,4.4vw,4.25rem), letter-spacing -0.035em)… |
| 16 | content-seo-marketing | tcktng | product-tour-page | Data-driven tour (features.ts sections, shots.ts WebP manifest with a 4 MB budget, phone 600x1298, desktop 1440 wide) rendered in… |
| 16 | content-seo-marketing | tcktng | og-image-icon-routes-shaped-text | Edge ImageResponse 1200x630 with gradient #0f0f0f to #1a0b2e, clipped params (MAX_TITLE 200), 120 req/min/IP rate limit; shaped-t… |
| 16 | content-seo-marketing | tcktng | structured-data-seo | JsonLd component with orgSchema, websiteSchema, eventSchema, breadcrumbSchema, eventListSchema; exact-form private-path robots; s… |
| 16 | other | tcktng | formatters-en-in-ist | fmtPrice ('Free' for 0, 'See details' for PRICE_UNKNOWN -1, whole rupees unless paise present), fmtPriceOnwards, fmtAmount (alway… |
| 16 | dev-process-agents | tcktng | ux-spec-template | Spec structure worth cloning: house conventions, wireframes, state table with non-colour cues, tier palette, keyboard map, perfor… |
| 16 | auth-identity | vep | consent-ledger-guardian | consent_records per purpose with revoked_at, guardian_links with verified_at and verification_method, a rule that a child can onl… |
| 16 | other | vep | institution-timezone-localdate | localDate(at) via Intl.DateTimeFormat('en-CA', {timeZone: INSTITUTION_TIMEZONE}). Fixes the bug where toISOString().slice(0,10) r… |
| 16 | ai-llm | vep | ai-draft-human-approval-queue | Objective items graded deterministically with no model call; subjective answers pre-graded through the gateway with up to 3 retri… |
| 16 | app-shell-desktop-mobile | vep | next-api-runtime-proxy | Route handler proxying /api/* to the API with API_URL read per request (not baked at build), forwarding content-type, accept, aut… |
| 16 | design-tokens-theme | vep | elevation-ink-shadows-glow | Shadows tinted with the ink colour (rgb(26 23 21 / a)) in four steps (xs-lg), a .card utility (20px radius, 1px --line border, sh… |
| 16 | documents-pdf-export | vep | csv-export-formula-safe | toCsv quotes cells and prefixes a quote to values starting with = + - @ tab CR so imported names cannot execute in the office spr… |
| 16 | auth-identity | web-dashboard | managed-users-fail-closed-store | A users.json (mode 0600) of limited-role accounts with a username and password policy, generated passwords, per-user session cap … |
| 16 | other | web-dashboard | ttl-version-cache | A 48-line bounded Map cache whose entries die by clock or by a version number; every API write bumps dataEpoch so a cached page t… |
| 16 | observability-security | web-dashboard | issue-reconcile-engine | Turns raw check results into a stable list of issues keyed siteId:rule that ages, escalates (tiers share a key and reopen even if… |
| 16 | messaging-notifications | web-dashboard | telegram-two-way-bot | getUpdates long poll (50s) with backoff, obeys only the configured chat id, commands /status /down /site /recheck /help, inline b… |
| 16 | messaging-notifications | web-dashboard | weekly-digest-builder | Pure functions that summarise the last complete week (sections only when there is data), render under the 4096-character Telegram… |
| 16 | third-party-integrations | web-dashboard | webhook-ingress-guard | The /api/webhooks router is mounted before the JSON parser: shared secret in path or header per provider (AiSensy, Brevo), per-IP… |
| 16 | database-data | web-dashboard | backup-restore-with-preview | Format 2 export of config and record files with credentials as ciphertext plus a key fingerprint, planImport that previews merge … |
| 16 | content-seo-marketing | web-dashboard | html-robots-sitemap-extractors | Regex-light HTML tag extraction that never throws, a linear-time robots.txt parser with correct group boundaries and a 512 KB cap… |
| 16 | third-party-integrations | web-dashboard | google-service-account-client | Dependency-free service-account JWT signing with node:crypto, domain-wide delegation impersonation, separate read and provision s… |
| 16 | design-tokens-theme | web-dashboard | theme-preference-bootstrap | A 21-line script that sets data-theme before paint for light or dark, a 77-line preferences store, and self-hosted Manrope and Ge… |
| 16 | dev-process-agents | web-dashboard | constitution-sop-process-docs | A gemini.md constitution with data schemas, behavioural rules, security invariants and a maintenance log, a task_plan/progress/fi… |
| 16 | design-tokens-theme | web-dashboard | motion-kit-and-grain | revealLists() IntersectionObserver reveal (300ms, 24ms stagger, cap 8), enterView() keyframe, countTo() 480ms ease-out cubic coun… |
| 16 | other | web-dashboard | preferences-store | createPreferences(storageProvider) with enum, array, boolean, string, set, setArray, remove. Every access is try/catch guarded; t… |
| 16 | ui-component | web-dashboard | icon-system-phosphor | PH_BOLD and PH_REGULAR path-data maps and icon(name, size, attrs, weight) that throws on an unknown name and uses bold at 16px an… |
| 16 | ui-component | web-dashboard | stat-tile-countup | .tile grid (auto-fit minmax(170px,1fr)) with a 30px tone-coloured value, [data-filter] clickable tiles with aria-pressed, a chang… |
| 16 | ui-component | web-dashboard | command-palette | Ctrl/Cmd+K palette (min(560px,100%), 12vh from top) with paletteScore fuzzy matcher, severity-ranked site results, arrow/Home/End… |
| 16 | app-shell-desktop-mobile | web-dashboard | keyboard-shortcuts-and-hash-routing | wireEvents global handler: Ctrl/Cmd+K, g-then-a/s/d/, chords with a 1.2s window, / search, r refresh, n add, ? shortcut sheet, 1/… |
| 16 | layout-page-template | web-dashboard | login-screen | Two-column intro plus frosted card at about 1040px (stacked under 900px), ambient drifting glows, graph-paper grid, SVG heartbeat… |
| 16 | analytics-reporting | web-dashboard | micro-charts-sparkline-strip-rail | sparkline(series, {width,height}) SVG, uptimeStrip(series, days=30) with data-state up/partial/down/none cells (22px, 2px gaps), … |
| 16 | documents-pdf-export | web-dashboard | pdf-render-service | createPdfService over puppeteer-core with PDF_MAX_CONCURRENT gate, PDF_MAX_QUEUE bounded queue and a TTL cache, rendering the HTM… |
| 16 | testing-qa | web-dashboard | ui-e2e-and-demo-seed | Playwright 1.64.1 suite run at 1440x900 and 390x844 that fails on any console or page error, a 24-site deterministic (seeded PRNG… |
| 16 | devops-deploy | web-design | clean-urls-migrator-verifier | Rewrites canonicals, og:url, JSON-LD, sitemap, search-index, llms and internal links to extensionless URLs and verifies with a lo… |
| 16 | analytics-reporting | web-design | ga4-single-tag-and-live-verifier | Ensures exactly one gtag/js and one gtag config per page (raises on unexpected IDs) and polls live URLs with a cache-buster until… |
| 16 | design-tokens-theme | web-design | token-preset-luxury-light-alabaster-gold | Alabaster #FAF8F5, sand #F4EFEA, noir #181514, gold #C5A880 / #B29367, silk borders #EAE2D8; Cormorant Garamond plus Plus Jakarta… |
| 16 | layout-page-template | web-design | landing-page-section-kit-workshop | Topbar, dark glass hero with price card, 3-col cards, split panels, agenda rows, speaker card, partner box, carousel, final gradi… |
| 16 | layout-page-template | web-design | luxury-service-portfolio-site-template | Seven-page static site: announcement bar, hero with bento, brand marquee, services, group-booking section, portfolio, testimonial… |
| 16 | layout-page-template | web-design | editorial-knowledge-hub-template | Notice bar, sticky header, arch hero, 12-col bento portal, directory with filter bar, article pages with FAQ vault, timeline, com… |
| 15 | devops-deploy | cc | nextjs-vercel-prisma-deploy | Vercel project config (framework nextjs, region bom1) plus the scripts that make Prisma work on Vercel: `postinstall: prisma gene… |
| 15 | database-data | cc | prisma-postgres-data-layer | PrismaClient globalThis singleton (dev hot-reload safe, error-only logging in prod), Auth.js adapter-compatible User/Account/Sess… |
| 15 | layout-page-template | cc | dashboard-app-shell | Server layout that guards on auth() then renders a fixed collapsible sidebar (state in localStorage 'sidebar-collapsed', mobile d… |
| 15 | dev-process-agents | cc | worklog-save-first-protocol | A repo-root ledger that gives an AI agent continuity across sessions: Current Status (what is built / pending), numbered user-fee… |
| 15 | auth-identity | clinicos | jwt-local-auth-backend | bcrypt login issuing a 7-day HS256 JWT; authenticate middleware re-queries user and tenant every request so deactivation is insta… |
| 15 | auth-identity | clinicos | react-auth-context-protected-routes | Auth provider with localStorage token, axios interceptor integration and role-gated route wrapper. |
| 15 | rbac-tenancy | clinicos | rbac-role-guards | requireRole, authorize, ownerOnly, doctorAccess, receptionistAccess, anyRole and ownTenantOnly guards over a DB-CHECKed role colu… |
| 15 | rbac-tenancy | clinicos | tenant-schema-kit | tenants and users tables with tenant_id on every row, UNIQUE(tenant_id,email), UUID keys, updated_at trigger, per-tenant JSONB co… |
| 15 | database-data | clinicos | sql-migration-runner | Runs backend/migrations/*.sql in lexical order tracked by a _migrations table; executed at every boot via npm start. |
| 15 | database-data | clinicos | csv-import-wizard | Upload, column mapping, preview, import and progress UI backed by migration_jobs and migration_records tables with per-row result… |
| 15 | admin-console | clinicos | superadmin-god-mode-console | Cross-tenant operator console: dashboard, MRR and forecasting, users, clinics (status, plan, features, quotas), audit logs, syste… |
| 15 | admin-console | clinicos | feature-flags-two-layer | Global flags in global_settings plus per-tenant tenants.feature_flags; rule: global false is a kill switch, tenant may disable; R… |
| 15 | observability-security | clinicos | express-api-bootstrap | Ordered pipeline: helmet, CORS allowlist, rate limiter, compression, JSON 10mb, morgan, routes, SPA static fallback, API 404, err… |
| 15 | observability-security | clinicos | error-handling-and-logging | asyncHandler plus central errorHandler mapping Postgres codes (23505, 23503 to 409; 23514 to 400), masking 500s in production, wi… |
| 15 | observability-security | clinicos | request-audit-log | Middleware wraps res.json and writes an audit_logs row for 2xx responses; the table is append-only via Postgres RULEs that ignore… |
| 15 | payments-billing | clinicos | invoicing-engine | Invoices, items and payments with status machine draft/sent/partial/paid/cancelled, generated balance column, service catalogue a… |
| 15 | app-shell-desktop-mobile | clinicos | react-spa-shell | Provider stack QueryClient, Offline, Router, Auth, FeatureFlag, Suspense; lazy routes; ErrorBoundary; Vite manualChunks. |
| 15 | content-seo-marketing | clinicos | seo-geo-static-assets | robots.txt allowing AI crawlers, sitemap, llms.txt, JSON-LD (SoftwareApplication, MedicalOrganization, WebSite, FAQPage), OpenGra… |
| 15 | testing-qa | clinicos | frontend-backend-contract-audit | Static script matching frontend api.*() calls to backend route mounts and reporting unmatched calls. |
| 15 | app-shell-desktop-mobile | clinicos | clinic-app-shell | 177-line shell: w-52 white sidebar with gradient brand tile, nav items filtered by role and feature flags, active state bg-blue-5… |
| 15 | layout-page-template | clinicos | auth-split-screen-login | 183-line auth template: form column on white (rotated logo tile, email and password inputs with icons, framer-motion error banner… |
| 15 | layout-page-template | clinicos | list-page-template | Header with H1 (text-2xl font-display tracking-tight) and primary/secondary buttons, rounded search card with debounced input (mi… |
| 15 | ui-component | clinicos | stat-kpi-card-and-sparkline | Card with icon tile, uppercase micro-label, large font-display number, optional delta badge and bottom-aligned recharts AreaChart… |
| 15 | content-seo-marketing | clinicos | landing-section-kit | 3679-line page with reusable section patterns: hero with interactive terminal mock and stat boxes, marquee strip, bento feature g… |
| 15 | content-seo-marketing | clinicos | pricing-table-with-billing-toggle | PLANS array (Starter 1,499 / 1,199, Pro 2,999 / 2,399, Enterprise Custom), spring-animated toggle, highlighted card with border-2… |
| 15 | ui-component | clinicos | faq-accordion | FAQS array rendered as an accordion with AnimatePresence height animation and chevron rotation; the same Q&A content is mirrored … |
| 15 | content-seo-marketing | clinicos | seo-aeo-geo-bundle | Open Graph and Twitter tags, JSON-LD @graph (SoftwareApplication with AggregateOffer, MedicalOrganization, WebSite with SearchAct… |
| 15 | observability-security | cohost | login-throttle-and-rate-limiter | Fixed-window in-memory limiter (Map capped at 50k entries with an unref'd cleanup timer) with peek/record/reset variants and a pr… |
| 15 | observability-security | cohost | bounded-request-body-readers | Readers that refuse oversized bodies up front (declared length), abandon chunked bodies past the limit, and reject bracket floods… |
| 15 | ui-component | cohost | stat-card-grid | Six-up responsive grid (grid-cols-2 sm:grid-cols-3 lg:grid-cols-6) of bg-white rounded-xl border-gray-100 p-5 shadow-sm tiles wit… |
| 15 | ui-component | cohost | marketing-sections-kit | Reusable section patterns living inside the landing page: aria-expanded FAQ accordion, scroll-region comparison table with sr-onl… |
| 15 | content-seo-marketing | cohost | legal-layout | LegalLayout plus Section, List, A, Note and Table helpers and a LEGAL_DOCS registry that drives about 15 pages (terms, privacy, r… |
| 15 | ui-component | dd | pill-tabs-with-counts | Rounded-full buttons px-3 py-1.5 text-xs: active = bg-white text-black font-semibold shadow-sm, inactive = text-gray-300 hover:te… |
| 15 | ui-component | dd | status-badge-pills | Hall badges: A blue-900/30 + blue-300 + blue-800/50, B amber, C emerald, D rose, default gray-800. Role pills (rounded-full, 10px… |
| 15 | ui-component | dd | stat-counter-strip | Grid 2 cols (4 from sm) in a rounded-xl #1A1A1A card with border #2B2B2B; each cell: 20px bold mono numeral (white, gold, white, … |
| 15 | ui-component | dd | empty-state-block | Centered 64px circle (bg #1E1E1E, border #333) with a 32px sad-face outline icon, Uncut Sans 700 heading 'No matching exhibitors … |
| 15 | search-filtering | dd | directory-search-filter-console | Sticky bar (bg #171717, border-b #2A2A2A, shadow-lg): full-width search input with leading icon, clear button that appears when n… |
| 15 | auth-identity | ecom | email-token-flows | secrets.token_urlsafe(32) tokens in two tables with 24 h (verify) and 1 h (reset) expiry, enumeration-safe forgot-password, one a… |
| 15 | auth-identity | ecom | api-key-bearer-auth | Generates shq_ + token_urlsafe(32) keys, stores only SHA-256 plus a 12-char display prefix, supports name/revoke/last_used_at, an… |
| 15 | payments-billing | ecom | stripe-checkout-portal-webhooks | Subscription and one-time credit-pack Checkout sessions with user_id/plan_id/kind metadata, portal sessions, signature-verified w… |
| 15 | payments-billing | ecom | quota-then-wallet-metering | consume_scrape draws from a per-period usage_monthly counter with INSERT ... ON CONFLICT DO UPDATE ... WHERE used < quota RETURNI… |
| 15 | jobs-queues-cron | ecom | postgres-skip-locked-job-queue | scrape_jobs + scrape_job_events tables, claim_job via UPDATE ... WHERE id = (SELECT ... FOR UPDATE SKIP LOCKED LIMIT 1), per-step… |
| 15 | observability-security | edubuddy | audit-hash-chain | recordAudit appends a SHA-256 hash-chained row (seq, prevHash, before/after json, reason, actorIsAgent) in the caller's transacti… |
| 15 | database-data | edubuddy | dual-driver-postgres-client | A single drizzle client picks node-postgres when DATABASE_URL is set, otherwise PGlite at PGLITE_DIR; drivers are lazily required… |
| 15 | devops-deploy | edubuddy | railway-standalone-docker-deploy | Multi-stage node:22-alpine build with pnpm via corepack, Next standalone output, non-root runner, migration tooling copied into t… |
| 15 | observability-security | edubuddy | db-health-endpoint | GET /api/health runs select 1 and returns {status, database (postgres or pglite), latencyMs, uptimeSec} or 503 degraded; used by … |
| 15 | testing-qa | edubuddy | vitest-pglite-harness | Vitest config with a separate PGLITE_DIR, globalSetup that rebuilds and migrates the test database once, fileParallelism false (P… |
| 15 | app-shell-desktop-mobile | edubuddy | permission-filtered-app-shell | NAV groups with a permission per item and PRD provenance, a server layout that filters links by can() so unusable links are never… |
| 15 | dev-process-agents | edubuddy | claude-md-nonnegotiables-template | 133-line agent protocol: stack line, numbered non-negotiables (integer money, derived balances, in-transaction audit, idempotency… |
| 15 | ui-component | edubuddy | ui-primitives-token-driven | Card, Button variants and sizes, IconButton, Badge, StatusPill, Table parts, PageHeader, EmptyState, Field, Meter, Avatar, Note a… |
| 15 | design-tokens-theme | edubuddy | tokens-semantic-light-dark | Two-layer token set. Raw CSS custom properties on :root and :root[data-theme='dark'] (canvas + 4 surface steps, 4 ink steps, 2 li… |
| 15 | design-tokens-theme | edubuddy | theme-switcher-no-flash | A synchronous inline script in <head> reads localStorage 'sahayak-theme' (falls back to prefers-color-scheme, falls back to light… |
| 15 | design-tokens-theme | edubuddy | css-base-a11y-utilities | @layer base: border-color default to --line, scrollbar-gutter: stable, text-size-adjust, font-synthesis-weight none, optimizeLegi… |
| 15 | ui-component | edubuddy | ui-table-primitives | Dense semantic table kit: TableWrap = .scroll-x container; Table w-full collapse text-sm; Th scope=col, 12px uppercase tracking-w… |
| 15 | ui-component | edubuddy | ui-empty-state | Centered block with optional icon, 15px/600 title, 13px description (max-w-md) and optional action; py-14. |
| 15 | other | edubuddy | ui-cn-and-text-helpers | cn = twMerge(clsx()). Also pure helpers the UI leans on: clamp, percent (zero-safe), formatPercent, groupBy, sum, median, percent… |
| 15 | analytics-reporting | edubuddy | chart-line-area | Multi-series SVG line chart: 2px round-joined strokes, optional single-series area fill at 10% opacity, dashed series, 4px end ma… |
| 15 | app-shell-desktop-mobile | edubuddy | app-shell-sidebar-drawer | Client shell: 248px left sidebar (brand mark, school name, grouped nav with 11px uppercase group labels, 16px lucide icons, activ… |
| 15 | content-seo-marketing | edubuddy | root-layout-meta-viewport | Next metadata with title default plus '%s · Sahayak' template, description, applicationName, formatDetection telephone false; vie… |
| 15 | domain-vertical | evntx | tax-rule-engine-signed-rulesets | Pure GST and TDS engine (AST-checked to contain no numeric literals other than 0, 1, 2) driven by versioned JSON rule sets with v… |
| 15 | rbac-tenancy | expenseflow | bearer-session-rbac | _authenticate_request(request, required_roles) validates an Authorization: Bearer token against a sessions table with expiry, ret… |
| 15 | jobs-queues-cron | expenseflow | scheduled-jobs-fastapi-lifespan | AsyncIOScheduler created in the lifespan context manager with one interval job and a non-waiting shutdown. |
| 15 | design-tokens-theme | expenseflow | theme-toggle-persist | Pill button that sets or removes data-theme on <html>, stores 'dark' or 'light' in localStorage['theme'], swaps its own label (su… |
| 15 | app-shell-desktop-mobile | expenseflow | collapsible-sidebar-shell | Fixed sidebar 150px expanded / 52px collapsed (persisted in localStorage['sb']) / 240px off-canvas drawer under 768px with 50% sc… |
| 15 | ui-component | expenseflow | kpi-stat-card-grid | Cards with 10.9px uppercase 0.1em label, 35px 800-weight value (-0.03em tracking, line-height 1), muted sub-line, optional 2px to… |
| 15 | ui-component | expenseflow | status-badge-chip | Uppercase 10.4px 700-weight badge, 2px radius, tinted fill plus 1px border: submitted (shown as PENDING) amber #fbbf24, approved … |
| 15 | ui-component | expenseflow | button-variants-css | Primary link-button (.btn-sheet), primary (.btn-export), outline (.btn-export-outline), compact row action (.btn-action with appr… |
| 15 | ui-component | expenseflow | form-controls-field | Dashboard .ctrl (toolbar, 12.5px) and .sinput (settings, 13.1px) with uppercase 11px label (.slabel), 10px radius, red border on … |
| 15 | ui-component | expenseflow | responsive-filter-table | Table wrapper with toolbar (title and count, search input, status select, link-button), uppercase 10.4px sticky-less header, hove… |
| 15 | database-data | getfit | postgres-rls-migration-kit | Hand-written RLS: app_user role, fail-closed app_current_tenant()/app_require_tenant(), transaction-local set_config('app.tenant_… |
| 15 | third-party-integrations | getfit | whatsapp-sms-gateway-transport | Contract: POST {channel, to, text, category:'transactional'} with a Bearer token, 8 second timeout, redirect:'error' and https-or… |
| 15 | design-tokens-theme | gmblr | css-custom-property-token-baseline | The 8-variable token layer (--blue, --ink, --muted, --line, --paper, --canvas, --side, --control-border) plus the same five colou… |
| 15 | observability-security | isw | sentry-scrub-and-security-headers | The scrub function is applied in all six Sentry.init calls; 5% trace sampling by default; unset DSN is a no-op. next.config.mjs s… |
| 15 | payments-billing | isw | payments-gateway-hosted-checkout | Raw fetch clients, no SDKs. PAYMENTS_PROVIDER=dev/razorpay/stripe/auto. Hosted checkout through Razorpay Payment Link or Stripe C… |
| 15 | ai-llm | isw | ai-feature-runner-guardrails | Single entry runAiFeature(): a forced emit_suggestion tool call returns JSON validated by zod (an AI_OUTPUT_SCHEMAS registry); an… |
| 15 | ui-component | isw | ui-form-controls | Console-density controls: Input h-9 with 13px text, Label with required asterisk, FieldError and FieldHint helpers, Radix Checkbo… |
| 15 | database-data | legalflow | sqlalchemy-session-kit | Env-driven engine: DATABASE_URL default sqlite:///./legal_flow.db, check_same_thread=False only for SQLite, SessionLocal(autocomm… |
| 15 | dev-process-agents | legalflow | project-constitution-doc | Single source of truth for an agent-built project: overview and roles, JSON schemas for every entity, numbered architectural inva… |
| 15 | dev-process-agents | legalflow | phased-plan-findings-progress-logs | Three-file working memory: task_plan.md has five phases (Blueprint, Link, Architect, Stylize, Trigger) with [x]/[ ]/[/] markers; … |
| 15 | database-data | mrko | pg-pool-and-transactions | Singleton Pool from DATABASE_URL (max 20, idle 30 s, connect timeout 5 s, TLS without verification in production), portfolioQuery… |
| 15 | messaging-notifications | mrko | smtp-mailer-and-email-templates | Cached nodemailer transport (Gmail shorthand or custom SMTP), from-address helper, proposal/outreach/invoice HTML builders and a … |
| 15 | other | mrko | format-helpers-en-in | cn (clsx only, no tailwind-merge), formatCurrency (Intl en-IN INR, 0 decimals), formatDate (en-IN, '3 Mar 2026'), getInitials, ge… |
| 15 | ui-component | mrko | glass-card-primitive | motion.div card with .glass-card styling, mount animation (opacity 0 to 1, y 12 to 0, 0.4s, ease [0.4,0,0.2,1]), optional hover l… |
| 15 | ui-component | mrko | toast-system | Zustand toast queue with useToast() helpers success/error/info/warning, default 3500 ms (error 5000), max 5 retained, fixed botto… |
| 15 | ui-component | mrko | badge-pill | Pill with dot, background ${color}18, border ${color}30, text colour = color, built on .stage-badge (radius 20px, 12px, weight 60… |
| 15 | ui-component | mrko | stat-kpi-card | GlassCard with gradient icon tile (from-blue-500 to-indigo-500 etc.), label, large value, sub-line and optional alert colouring (… |
| 15 | app-shell-desktop-mobile | mrko | app-shell-responsive | Fixed desktop sidebar (hidden md:block), mobile off-canvas drawer (x -280, 0.25s, backdrop bg-black/50 backdrop-blur-sm), motion.… |
| 15 | app-shell-desktop-mobile | mrko | sidebar-nav-collapsible | 196 px / 68 px glass sidebar with six sections (Overview, Business, Operations, Marketing, Knowledge, Portfolio), gradient active… |
| 15 | layout-page-template | mrko | auth-split-login | Two-column login: brand panel with three feature bullets plus glass form card (email, password with show/hide, error banner bg-re… |
| 15 | layout-page-template | mrko | crud-list-page-archetype | Header with title and count line, view switcher (cards, kanban, table), pipeline funnel chips as filters, search plus select, CSV… |
| 15 | forms-validation | mrko | line-item-builder | Repeatable rows: service select, title, description, qty, unit price, frequency (monthly/yearly/one_time), computed line total; i… |
| 15 | observability-security | nitksaa | sentry-and-security-headers | Sentry initialised only when SENTRY_DSN is set (traces 0.1, sendDefaultPii false, nodejs and edge, onRequestError); next.config.t… |
| 15 | devops-deploy | nitksaa | docker-railway-deploy-kit | 3-stage node:22-bookworm-slim image (deps, builder, runner; npm prune --omit=dev; non-root uid 1001; HEALTHCHECK curl /robots.txt… |
| 15 | testing-qa | picasso | quality-gate-runner | Runs 15 deterministic and 8 neural gate keys over a candidate. The runner re-stamps blocking from one definition, and any throw o… |
| 15 | other | picasso | ciede2000-colour-library | Pure TypeScript colour conversions, CIEDE2000 verified against the 34-pair reference table to 1e-4, WCAG contrast, and determinis… |
| 15 | app-shell-desktop-mobile | picasso | command-palette-nav-config | cmdk palette (Cmd-K) whose navigation entries come from the same nav-config that feeds the sidebar and breadcrumbs, with grouped … |
| 15 | other | picasso | locale-formatters | cn (clsx + tailwind-merge), money (INR, lakh grouping, compact, exact), number, percent, duration, relative time, date, initials,… |
| 15 | observability-security | planet-group | path-safe-id-and-traversal-guards | Three small defences applied on every filesystem-touching route: a strict id/slug regex ^[a-z0-9-]+$, resolve-then-startsWith(roo… |
| 15 | design-tokens-theme | planet-group | brisk-design-tokens | The :root custom properties that define the whole Brisk Neo-Editorial look: ink/cream/surface neutrals, four saturated accents ea… |
| 15 | ui-component | planet-group | neo-editorial-primitives | Hand-written CSS primitives sharing one signature: 2px ink border plus hard offset shadow that 'pops' on hover (translate -1px/-1… |
| 15 | analytics-reporting | planet-group | kpi-stat-tile | Small bordered tile with a large display-font number and an uppercase micro-label; background tint cycles by nth-child on the sit… |
| 15 | app-shell-desktop-mobile | planet-group | mobile-bottom-dock-nav | Fixed, rounded, bordered 5-slot dock under 900px (Home, Events, Map, Directory, Search-action) with icon over 0.68rem label, is-a… |
| 15 | search-filtering | planet-group | command-palette-search | Modal palette opened by header button, Ctrl/Cmd+K, '/' (outside inputs) or any [data-search-open]; lazy-fetches /search-index.jso… |
| 15 | search-filtering | planet-group | client-filter-toolbar | No-framework filtering: each card carries data-search/data-cat/data-timing/data-hood, a search input and pill groups toggle displ… |
| 15 | layout-page-template | planet-group | empty-and-404-states | 404 reuses the hero-card header with a red sticker, three CTAs (home, open search, guides) and four quick-link KPI tiles; no-resu… |
| 15 | ui-component | planet-group | copy-link-share-actions | [data-copy-url] buttons copy a URL or HTML badge snippet via navigator.clipboard and swap their label for 1.6-1.8s ('Link Copied'… |
| 15 | forms-validation | planet-group | lead-capture-form-suite | One card component with three variants: newsletter (name, email, button), sponsor (name, email, company, phone, tier select, URL,… |
| 15 | ui-component | planet-group | admin-ui-primitives | Dashboard CSS kit: .btn variants + .sm, status chips (live/preview/draft/rejected), .input/.select (12px radius, 2px ink), yellow… |
| 15 | layout-page-template | planet-group | admin-login-screen | Centred 460px panel with emblem, H1, helper text, password input, error chip and busy-state submit button. Posts to /api/auth. |
| 15 | rbac-tenancy | rolo | owner-scoped-crud-route-pattern | Per-user isolation by construction: every query carries userId from getAuthUser; mutations first findFirst({id,userId}) and 404 o… |
| 15 | database-data | rolo | prisma7-pg-adapter-neon-setup | Prisma 7 layout: generator 'prisma-client' with output ../src/generated/prisma (gitignored, regenerated by postinstall 'prisma ge… |
| 15 | app-shell-desktop-mobile | rolo | flutter-shell-router-riverpod-wiring | main(): ensureInitialized, build and init ApiClient, ProviderScope override. Root ConsumerStatefulWidget initialises auth, queue,… |
| 15 | design-tokens-theme | rolo | design-tokens-dart | Complete, consistently used token set: 4-step navy surface ladder, 1 violet accent + teal/pink secondaries, semantic success/warn… |
| 15 | design-tokens-theme | rolo | material3-theme-factory | AppTheme.dark(accent) / AppTheme.light(accent) build a full ColorScheme plus Card, AppBar, Elevated/Text/Outlined button, InputDe… |
| 15 | ui-component | rolo | section-header-label | The eyebrow label pattern (Inter 11, w600, letter-spacing 1.2, ALL CAPS, textTertiary) used 17 times; implemented as a public Sec… |
| 15 | ui-component | rolo | settings-row-kit | Row primitives for grouped settings and detail lists inside a GlassCard: icon tile + title + subtitle + caret (_DataActionRow), t… |
| 15 | observability-security | stridez | observability-otel-sentry-events | span(name, attrs, fn) wraps OpenTelemetry API spans, Sentry is loaded lazily only when SENTRY_DSN is set (sendDefaultPii false, t… |
| 15 | content-seo-marketing | stridez | brand-config-legal-pages | A BRAND object (name, wordmark, tagline, legalEntity, support, privacy and grievance emails, domain) consumed by the footer, term… |
| 15 | observability-security | stridez | content-guard-denylist-ci | A tsx script that scans source, copy, comments and fixtures for banned operator domains, wagering phrases and forbidden identifie… |
| 15 | observability-security | tcktng | rate-limit-and-client-ip | Sliding-window limiter with chained buckets, bounded text/id/JSON helpers and a client-IP resolver that only trusts vendor or con… |
| 15 | messaging-notifications | tcktng | email-sms-whatsapp-senders | Transactional channels over plain fetch that fall back to a console stub when unconfigured, with one-click unsubscribe, suppressi… |
| 15 | ai-llm | tcktng | claude-api-wrapper-and-guardrails | Safe-by-default Claude access: client is null without a key (every AI route needs a non-AI fallback), clipped inputs, JSON extrac… |
| 15 | ui-component | tcktng | dialog-sheet-pattern | Reference implementations of the portal dialog: createPortal after mount, backdrop z-[60] rgba(0,0,0,0.6) with 2px blur, panel z-… |
| 15 | ui-component | tcktng | menu-popover-dropdown | ThemeSwitcher menu variant is the correct reference (role=menu, menuitemradio, aria-haspopup, Escape, outside click). Notificatio… |
| 15 | ui-component | tcktng | button-system | BTN, BTN_PRIMARY (bg-brand-500 hover:bg-brand-600), BTN_GHOST and BTN_SMALL (min-h-11 on touch, sm:min-h-9) strings in the organi… |
| 15 | layout-page-template | tcktng | error-not-found-pages | Centered max-w-sm layout, red icon circle for errors, gradient 404, 'Try again' and 'Go home' actions. |
| 15 | forms-validation | tcktng | form-field-styles-inputs | There is no Field component; the conventions are: dark color-scheme, autofill override, >=16px on coarse pointers, 44px min heigh… |
| 15 | other | vep | fastify-api-kernel | buildApp(ctx) skeleton worth extracting: ZodError mapped to 400 invalid_request with issues, gateway timeout mapped to 503, other… |
| 15 | documents-pdf-export | vep | pdf-document-renderers | feeReceiptPdf, certificatePdf and exportPassportPdf draw A4 pages with pdf-lib and embed a QR via qrcode. Limits: Helvetica Stand… |
| 15 | documents-pdf-export | vep | csv-export-safe | toCsv(headers, rows) and exportCsv(ctx, dataset) with a cell() escaper that prefixes a single quote to values starting with = + -… |
| 15 | observability-security | vep | llm-trace-cost-meter | Trace objects per call, CostMeter with blended cost per turn and deflection rate (limit 0.15 and alert 0.20 INR per turn), a Trac… |
| 15 | testing-qa | vep | llm-eval-harness-ci-gate | Runner for 11 numbered evals (EV-1..EV-11, plus slice and sub-metrics) with thresholds in EVAL_THRESHOLDS: EV-1 factual 0.92 (sli… |
| 15 | observability-security | vep | ci-secrets-scan | Walks tracked source and fails on private-key blocks, AWS AKIA keys, sk- and pk- style keys, sk-ant- keys and hard-coded credenti… |
| 15 | devops-deploy | vep | ci-pipeline-template | Five jobs: boundary (model boundary and secrets), sbom (cdxgen), typescript (typecheck, lint, test), ai-gateway (pytest plus bloc… |
| 15 | ui-component | vep | a11y-base-focus-skip-touch | Global :focus-visible 2px brand outline with 2px offset and 0.6rem radius; Skip to content link (sr-only until focus); semantic h… |
| 15 | ui-component | vep | surface-card-page-header-kit | Surface primitives: Card (title/hint/icon/accent/action, as section/div/article), PageHeader (eyebrow chip, h1 3xl/2.1rem, lede, … |
| 15 | ui-component | vep | badge-pill-status-chip | Tone chips: Badge (neutral/good/warn/bad/info, 11px, bad carries a ring so red-brand and overdue differ), Pill (same tones, 10px,… |
| 15 | ui-component | vep | data-table-kit | Table takes head: string[] and renders th scope=col uppercase 11px headers inside an overflow-x-auto bleed wrapper (-mx-5 px-5); … |
| 15 | analytics-reporting | vep | stat-tile-sparkline-meter | StatTile (label, display-face value, optional CountUp, delta good/bad, hint, icon, 12-point sparkline with history in grey and cu… |
| 15 | app-shell-desktop-mobile | vep | floating-glass-app-shell | Root layout: sticky z-20 floating rounded-2xl glass nav (h-14 sm:h-16, logo tile + wordmark that hides under sm, scrollable link … |
| 15 | testing-qa | vep | axe-wcag-gate | Loads each route in headless Chromium (1280x900), injects axe-core, runs tags wcag2a/aa, 21a/aa, 22aa, fails the build on any vio… |
| 15 | devops-deploy | web-dashboard | container-deploy-docker-railway | node:22-alpine image with chromium, ssh client and su-exec, npm ci --omit=dev, an entrypoint that chowns the mounted volume then … |
| 15 | messaging-notifications | web-design | telegram-alert-dispatcher | Telegram Bot API sendMessage helper (Markdown) with state-change de-dup and a test endpoint; duplicated in three scripts. |
| 15 | ui-component | web-design | accordion-faq-component | Single-open FAQ accordion with max-height from scrollHeight and an .open class; Mysore 'FAQ vault' variant with sticky two-column… |
| 15 | ui-component | web-design | modal-dialog-overlay | Overlay modal with .active state, ESC and backdrop close, form-group styling, and the Mysore search dialog (role=dialog aria-moda… |
| 15 | ui-component | web-design | motion-rig-lenis-gsap | Smooth scroll (Lenis 1.0.42 or ScrollSmoother smooth 1.5), GSAP section reveals, magnetic buttons (80px threshold, factor 0.38), … |
| 15 | forms-validation | web-design | quote-form-whatsapp-dispatch | Client-side form that builds a wa.me deep link with encodeURIComponent, preselects service from ?service=, styled .form-control w… |
| 15 | layout-page-template | web-design | legal-and-thank-you-page-set | Privacy, refund, terms, contact and a thank-you page with popIn animation, details-row card and Meta Pixel Purchase and Lead even… |
| 15 | content-seo-marketing | web-design | copy-voice-and-banned-vocabulary-rules | Banned AI words (Revolutionize, Seamless, Unlock, Leverage, Empower, Transform and others), no dashes, no emojis, no decorative q… |
| 15 | dev-process-agents | web-design | reusable-design-blueprints-catalog | 18 documented blueprints (canvas cursor trail, magnetic CTA, spotlight cards, SVG grain, ScrollSmoother, SplitText kinetic type, … |
| 15 | testing-qa | web-design | ux-a11y-cwv-standards-pack | Checklists: label for, autocomplete, aria-invalid with role=alert, skip links, LCP 2.5s, INP 200ms, CLS 0.1, preload hero with fe… |
| 12 | messaging-notifications | assetbot | telegram-bot-skeleton-python | Polling Telegram bot shell: module-level env config, dual-sink logging, Application builder, /start /help /status /generate comma… |
| 12 | storage-media | assetbot | download-file-utils-and-size-routing | Small utilities plus the delivery decision. _extract_filename parses Content-Disposition (filename= and filename*=UTF-8'') with a… |
| 12 | storage-media | assetbot | gdrive-shared-drive-resumable-uploader | GoogleDriveUploader(key_path, folder_id).upload(path) -> webViewLink. Uses a service account via google-auth and plain requests (… |
| 12 | devops-deploy | assetbot | systemd-service-and-timer-units | Complete non-container deployment recipe: a long-running service (EnvironmentFile=.env, Restart=always, RestartSec=10, PYTHONUNBU… |
| 12 | devops-deploy | assetbot | env-config-optional-integrations-status | Configuration pattern used throughout: load_dotenv() then os.environ.get(NAME, default); optional features switched on by presenc… |
| 12 | testing-qa | cc | ts-jest-supertest-harness | Jest 29 + ts-jest preset, node environment, supertest against the exported Express app (no port binding), 70% global coverage thr… |
| 12 | ui-component | cc | modal-dialog-primitive | Controlled modal: isOpen/onClose/title/size (sm..full), Escape-to-close, backdrop click, body scroll lock, scrollable body, heade… |
| 12 | domain-vertical | cc | crm-sales-pipeline | CRMLead model (company, contact, source, stage PROSPECT..WON/LOST, value, probability, nextFollowUp, assignedTo) with full CRUD A… |
| 12 | other | cc | app-utils-formatters | cn (clsx + tailwind-merge), formatDate and formatCurrency via Intl en-IN/INR, getMonthName, getInitials, slugify, calculateProgre… |
| 12 | dev-process-agents | cc | prd-maintenance-policy-and-changelog | PRD structure (exec summary, values, pain points with P0-P2 priority, goals, users, workflow, modules with data models, integrati… |
| 12 | database-data | clinicos | pg-pool-database-layer | Pool with query() slow-query warning, getClient() with double-release guard, SSL in production, URL fixups (prisma+postgres decod… |
| 12 | database-data | clinicos | tenant-sequence-numbering | generateUHID uses UPDATE tenants SET uhid_sequence = uhid_sequence+1 RETURNING inside the caller's transaction; invoice and Rx nu… |
| 12 | observability-security | clinicos | superadmin-audit-log | Separate operator action log with filtered listing page. |
| 12 | devops-deploy | clinicos | health-check-endpoint | GET /api/health pings Postgres and Redis; returns 503 degraded if Redis is down even though Redis is optional; superadmin system … |
| 12 | devops-deploy | clinicos | railway-monorepo-deploy | NIXPACKS build of frontend then backend install, start runs migrations then the Express app serving the SPA; healthcheck /api/hea… |
| 12 | search-filtering | clinicos | smart-entity-search | searchPatients auto-detects identifier pattern, phone digits or fuzzy name using pg_trgm similarity over GIN indexes. |
| 12 | third-party-integrations | clinicos | tenant-integration-credentials | Stores provider config JSONB per tenant, masks secrets on read (first 4 and last 4) and keeps the stored secret when the client r… |
| 12 | realtime-sync | clinicos | live-queue-token-board | Daily token queue with status machine waiting, in_consultation, billing, done, skipped, reorder and display board refreshed by 10… |
| 12 | app-shell-desktop-mobile | clinicos | offline-first-pwa-sync | Axios adapter caching GET responses, queuing POST/PUT/DELETE offline with optimistic cache updates and replay on reconnect, plus … |
| 12 | analytics-reporting | clinicos | linear-regression-forecasting | Pure least-squares projection helpers used for MRR forecasting. |
| 12 | analytics-reporting | clinicos | analytics-dashboard-queries | Tenant and platform aggregations with generate_series zero-fill and whitelisted ranges 7, 30, 90, 365 days. |
| 12 | forms-validation | clinicos | consent-signature-capture | patient_consents with base64 signature_svg and canvas pointer-event signature pad; doctor signature stored on profile. |
| 12 | documents-pdf-export | clinicos | print-templates-thermal-a4 | window.print() with injected @page CSS: A4 with configurable top margin in cm for letterhead paper, or 80mm thermal slip; no PDF … |
| 12 | domain-vertical | clinicos | inventory-stock-ledger | Items and movement log with trigger-driven deduction when invoices are paid and return on cancel; stock clamped at zero. |
| 12 | domain-vertical | clinicos | immutable-document-finalization | Encounters move from draft to finalized after which edits are rejected; soft delete and prescription snapshot. |
| 12 | testing-qa | clinicos | integration-test-runner | Runs 46 suite scripts sequentially with 3 retries on connection errors, DB_POOL_MAX=2 and 7.5 s cooldowns; progress.md claims 47/… |
| 12 | design-tokens-theme | clinicos | typography-surface-recipes | Inter body and Outfit display (font-display used 290 times) loaded via Google Fonts, tracking-tight semibold headings, 10-11px up… |
| 12 | app-shell-desktop-mobile | clinicos | offline-sync-banner | Floating spring-animated pill with four states (offline, syncing, success, error) and a Sync Now button, driven by OfflineContext… |
| 12 | app-shell-desktop-mobile | clinicos | route-guard-and-loading-states | Role-aware route guard with loading and Account Not Configured states and superadmin redirect, class ErrorBoundary with Something… |
| 12 | admin-console | clinicos | admin-console-shell | 367-line admin layout: w-64 sidebar with section label and badge counts, production health pill with latency, broadcast banner pi… |
| 12 | layout-page-template | clinicos | kpi-dashboard-page | Greeting header, row of KPI cards with colorMap tones (blue, violet, emerald, amber, indigo) and staggered entry, live queue list… |
| 12 | ui-component | clinicos | segmented-tabs-and-filter-pills | Pill container (bg-slate-100 rounded-xl or rounded-2xl p-1) with active tab bg-white shadow-sm, TIME_RANGES pills (7D/30D/90D/1Y,… |
| 12 | ui-component | clinicos | command-palette-spotlight | Global keyboard shortcut opens a centered search modal with debounced cross-tenant query, grouped results and Escape to close; th… |
| 12 | ui-component | clinicos | pagination-and-empty-state | 5-page windowed pagination with prev/next, and centred empty states (icon circle, bold title, helper text; distinct copy for sear… |
| 12 | ui-component | clinicos | time-slot-picker | Slot grid grouped into Morning, Afternoon and Evening tabs (emoji labels), selected-slot highlight and instant-booking drawer; do… |
| 12 | forms-validation | clinicos | csv-import-wizard | 512-line 4-step modal wizard with SYSTEM_FIELDS config, auto-mapping of CSV headers, quoted-CSV parser, BOM handling, template do… |
| 12 | analytics-reporting | clinicos | chart-theme-and-wrappers | Dark blurred CustomTooltip, tone-keyed color maps (appointment type: appointment #3b82f6, telemedicine #8b5cf6, walk_in #10b981; … |
| 12 | documents-pdf-export | clinicos | print-stylesheet-a4-thermal | Injected <style> switching @page between A4 and 80mm auto, paperSize state, letterhead toggle and top-margin cm offset for pre-pr… |
| 12 | content-seo-marketing | clinicos | marketing-navbar-footer | Fixed header with Compare and Resources mega-dropdowns (hover and outside-click), mobile accordion menu and gradient CTA; 6-colum… |
| 12 | content-seo-marketing | clinicos | competitor-comparison-pages | Data-driven comparison pages: CompetitorHub exports COMPETITORS (4 entries with slug), MASTER_FEATURE_MATRIX and FAQS and renders… |
| 12 | domain-vertical | cohost | rental-pricing-quote-engine | Pure quote computation (compute-quote.ts has no imports) over per-host pricing rules, with date-only parsing and rule validation … |
| 12 | messaging-notifications | cohost | automation-message-scheduler-and-outbox | Recipe-based message automation: a pure timing core (RECIPE_TRIGGERS, zonedWallClockToUtc), a scheduler that writes automation_lo… |
| 12 | messaging-notifications | cohost | in-app-notifications | A notifications table (type, is_read), per-type notif_* opt-out flags on profiles, unread-count and mark-read routes with rate li… |
| 12 | third-party-integrations | cohost | ical-sync-engine | Linear, bounded RFC 5545 parser (parse.ts), pure change planner (plan.ts planFeedChanges), DB-facing sync (sync.ts) with a per-fe… |
| 12 | domain-vertical | cohost | cleaning-job-portal-and-checklist | Status machine (status.ts), checklist validation with image data-URL signature checks and size caps (1.5 MiB per photo, 10 MiB to… |
| 12 | domain-vertical | cohost | booking-overlap-and-stay-rules | One half-open overlap definition shared by DB filters, 409 checks and conflict detection, a status transition table shared by API… |
| 12 | admin-console | cohost | admin-console-user-management | Layout-guarded admin area keyed on is_admin, with user list and detail, manual plan override and admin toggle routes, revenue and… |
| 12 | content-seo-marketing | cohost | legal-pages-and-site-identity | LEGAL_DOCS registry that drives hub, footer and sitemap; lib/site.ts as the one place for brand, operator and contact facts (getA… |
| 12 | other | cohost | referral-program | Pure rules (464 lines): referred trial 21 days, referrer +14 days, at most 5 rewarded friends, Gmail dot/plus/googlemail alias no… |
| 12 | analytics-reporting | cohost | india-gst-fy-and-occupancy-metrics | Date-dependent Indian GST slab calculation, April-March financial-year helpers, OTA commission maths and a single definition of o… |
| 12 | design-tokens-theme | cohost | brand-palette-tailwind | The only custom token in the repo: theme.extend.colors.brand with 50-900 plus DEFAULT (500 = #E8441A). Everything else is Tailwin… |
| 12 | content-seo-marketing | cohost | brand-asset-generator-pwa | One sharp-based script renders the logo mark (roof over an H), favicons, apple icon, PWA icons (incl. maskable) and the 1200x630 … |
| 12 | ui-component | cohost | status-banners | Full-width status banners above page content: amber/red trial and plan banner driven by planBanner(), a verify-email banner with … |
| 12 | ui-component | cohost | toggle-switch | 44x24 pill toggle with role=switch and aria-checked; NotificationToggles is the only optimistic update in the app and reverts on … |
| 12 | ui-component | cohost | copy-button | Default and ghost variants, clipboard API with an execCommand fallback and a 'Copied!' state that resets after 2 seconds. GuestPo… |
| 12 | analytics-reporting | cohost | css-bar-charts | Monthly bar chart with rupee labels, confirmed vs projected 12-week forecast with hatched projected bars, source progress bars, o… |
| 12 | ui-component | cohost | guided-product-tour | Measured spotlight ring plus callout card with pure placement maths (tour-placement.ts), step data in tour-steps.ts, dialog seman… |
| 12 | layout-page-template | cohost | landing-page-template | 1,191-line landing: fixed nav with mobile drawer, hero ('Host more. Worry less.'), floating notification cards, OTA chips, dark p… |
| 12 | layout-page-template | cohost | marketing-nav-footer | Sticky h-14 nav (max-w-6xl) and dark four-column footer used by tool, blog and legal pages. The landing page re-implements both i… |
| 12 | layout-page-template | cohost | branded-public-listing-page | 1,589-line public page: hero gradient from the host's accent, scroll-spy section tabs, photo lightbox dialog, collapsible section… |
| 12 | layout-page-template | cohost | guest-portal-template | 902-line token-gated portal (max-w-lg) with a host-coloured top accent bar, stage badge, countdown card, tabs (no ARIA tab roles)… |
| 12 | layout-page-template | cohost | token-task-portal | 845-line phone-first portal for outside workers with no account: checklist, photo capture resized client-side to 800px JPEG, save… |
| 12 | ui-component | cohost | embed-booking-widget | Drop-in script that renders a floating pill button (data-color default #E8441A, data-label 'Book Now') and opens the booking page… |
| 12 | ui-component | cohost | photo-lightbox | PhotoLightbox inside DirectBookingPage with prev/next, close and keyboard handling written by hand rather than with useDialog. |
| 12 | jobs-queues-cron | content-machine | posting-clock-and-pause-gates | Publishing pause is stored in app_settings (survives restart), with an engine-enabled switch, per-brand pause, posting rules (dai… |
| 12 | third-party-integrations | content-machine | network-quota-budget-counters | spend(channel_id, kind, amount, limit=...) atomically counts a metered call against the network's own day: midnight Pacific for Y… |
| 12 | third-party-integrations | content-machine | direct-network-providers | Four providers behind the adapter contract. LinkedIn profile: post only (text, image, multi-image, PDF carousel), 150 calls/membe… |
| 12 | third-party-integrations | content-machine | postiz-client | Speaks the public HTTP API of a self-hosted Postiz instance (holds OAuth for ~40 networks). Publishing is asynchronous so the per… |
| 12 | ai-llm | content-machine | output-quality-gate | A reusable pattern of cheap deterministic checks around LLM output: lib_honesty blocks invented clients, quotes, stories and resu… |
| 12 | ai-llm | content-machine | bandit-learning-memory | A River UCB bandit chooses among options (hooks, templates, formats) using a scaled reward from measured results. The event log t… |
| 12 | scraping-ingestion | content-machine | scraping-trend-ingestion | Apify over plain REST (no SDK) covering 11 platforms through 18 actors; a three-tier trend radar (RSS, Reddit anonymous JSON/RSS … |
| 12 | content-seo-marketing | content-machine | brand-discovery-profile | Fetches a website through the SSRF guard, extracts voice, colours and facts, runs a questionnaire, and stores a versioned profile… |
| 12 | analytics-reporting | content-machine | metrics-null-vs-zero-sync | A post is measured by exactly one reader (a direct network reader or Postiz). MetricsReading carries only the fields the network … |
| 12 | messaging-notifications | content-machine | comments-inbox-reply-pipeline | A short-retention store of other people's comments (upsert once by (channel, external_id), statuses new/seen/replied/hidden/ignor… |
| 12 | messaging-notifications | content-machine | telegram-approval-bot | Inline-button approvals for drafts. Button callbacks carry a revision of the draft; only the saved chat may press; a stale button… |
| 12 | domain-vertical | content-machine | two-gate-approval-plan | A plan of upcoming posts passes two human gates (concept, then content) before anything can be scheduled; supports month planning… |
| 12 | other | content-machine | public-share-links | No-login pages reached by an unguessable token: shared calendar, shared plan, frozen reports, and a bio link page; a tracked-link… |
| 12 | storage-media | content-machine | image-generation-and-qa | Image generation through the Codex CLI (subscription device auth, codex-auth symlinked into the volume), Gemini images and Higgsf… |
| 12 | documents-pdf-export | content-machine | template-svg-renderer-layers | Brand-aware SVG/PNG design rendering through resvg_py with embedded fonts, a layered document model, Gemini separate-subjects and… |
| 12 | dev-process-agents | content-machine | dev-process-docs | gemini.md is a 'Project Constitution' with schemas and V3 invariants; docs/plans holds go-live and direct-connections briefs that… |
| 12 | ui-component | content-machine | cm-calendar-suite | Month, week, list, queue and plan views with dnd-kit drag between days, dashed idea chips, group-by-idea, '+N more' popover, stat… |
| 12 | domain-vertical | content-machine | cm-post-preview-frames | PostPreview renders LinkedIn, X, Threads, Instagram, Facebook, blog, YouTube and generic frames with fold measurement from PREVIE… |
| 12 | content-seo-marketing | content-machine | cm-public-share-pages | Shell-less pages (link-in-bio, shareable performance report with 'what these numbers do not prove', client approval calendar) sty… |
| 12 | domain-vertical | content-machine | cm-design-template-catalogue | Data-only TemplateSpec catalogue (version 1) with formats, content_type_formats, variants, platform_overlays and ten templates (q… |
| 12 | design-tokens-theme | dd | dd-type-scale-uncut-roboto | Display headings: Uncut Sans 700 uppercase. H1 3.25rem/60px, md 6.25rem/100px (+0.03em tracking, word-spacing .4em), lg 9.6875rem… |
| 12 | design-tokens-theme | dd | dd-dark-directory-theme | A near-black ramp used as arbitrary Tailwind hex: canvas #121212, footer/scrollbar track #141414, header and controls #171717, ta… |
| 12 | app-shell-desktop-mobile | dd | scroll-reveal-sticky-nav | Fixed bar at top:30px (under the announcement bar), starts opacity 0, translateY(-24px), pointer-events none; passive scroll list… |
| 12 | layout-page-template | dd | site-footer-columns-newsletter | Full-bleed photo banner aspect 429/540 mobile to 1512/540 desktop with centred uppercase Uncut Sans 800 tagline (#FFFEFA); 'STAY … |
| 12 | ui-component | dd | uppercase-cta-button | Inline-flex, no radius, bg #1E1E1E hover #1a1a1a active #0d0d0d, white Roboto 700 uppercase leading-1 tracking 0.02em, padding 15… |
| 12 | ui-component | dd | speaker-person-card | Portrait image aspect 300/326 (mobile) to 345/375 (md), object-cover; name Roboto 700 15/17px; role line-clamp-2 400 weight; gap … |
| 12 | ui-component | dd | hero-crossfade-slider | h-screen section with 3 absolutely stacked slides crossfaded by toggling inline opacity and z-index (Tailwind transition-opacity … |
| 12 | ui-component | dd | peek-scroller-mobile | Horizontal flex list, gap 20px, overflow-x-auto overflow-y-hidden, .hide-scrollbar (scrollbar-width none, ::-webkit-scrollbar non… |
| 12 | ui-component | dd | segmented-view-toggle | Container rounded-lg bg-#121212 border-#333 p-1; three buttons px-2.5 py-1.5 rounded text-xs with 14px outline icons (Heroicons-s… |
| 12 | ui-component | dd | directory-listing-card | bg #191919, border #2B2B2B hover #444, rounded-xl p-5; header row = mono stall chip + hall badge (left), role pill (right); 36px … |
| 12 | layout-page-template | dd | display-hero-intro-block | H1 'DESIGN / DEMOCRACY 2026' with three responsive breakpoints of line breaks (stacked with right-aligned '2026' on mobile, inlin… |
| 12 | layout-page-template | dd | editorial-section-header | Title (uppercase Uncut Sans, two scales) left, optional paragraph (max-w-[650px] 15/17px), CTA right on md+; mobile stacks title,… |
| 12 | content-seo-marketing | dd | seo-meta-jsonld-head | Title and description, og:title/description/url/site_name/type, twitter:card summary_large_image with title/description, favicon … |
| 12 | payments-billing | ecom | plan-catalog-multicurrency-pricing | PLANS, CREDIT_PACKS and CURRENCIES in minor units, resolve_currency (override > session > CDN country header > Accept-Language) a… |
| 12 | realtime-sync | ecom | job-event-sse-stream | Server replays scrape_job_events in order as text/event-stream with idle backoff (0.25-2.0 s), keep-alive comment frames, X-Accel… |
| 12 | realtime-sync | ecom | fetch-sse-client | handleSseStream(fetchPromise, onFinish) reads resp.body.getReader(), splits frames on blank lines, parses data: JSON and dispatch… |
| 12 | devops-deploy | ecom | deploy-config-render-railway-docker | Same gunicorn gevent command across Procfile, Dockerfile and render.yaml; render.yaml wires a free Postgres via fromDatabase, gen… |
| 12 | scraping-ingestion | ecom | playwright-stealth-apify-fetch | Headless Chromium with automation-flag patching and playwright-stealth, challenge-title detection and wait, then Apify playwright… |
| 12 | payments-billing | edubuddy | ledger-event-engine | postEvent is the single writer of an append-only ledger: one transaction does an idempotency lookup, asserts debits equal credits… |
| 12 | database-data | edubuddy | ulid-id-kit | newId (26-char Crockford ULID), newPrefixedId, newPublicCode (QR-safe), newCorrelationId (UUID) and deterministicId(seed) built o… |
| 12 | payments-billing | edubuddy | money-paise-kit | Paise type and helpers: toPaise, toRupees, formatINR via Intl en-IN (lakh/crore grouping), formatINRCompact (L, Cr, lowercase k),… |
| 12 | observability-security | edubuddy | security-headers-policy | Global headers nosniff, Referrer-Policy strict-origin-when-cross-origin, X-Frame-Options DENY and a restrictive Permissions-Polic… |
| 12 | testing-qa | edubuddy | deterministic-seed-framework | Mulberry32 PRNG with pick, weighted, shuffle and an Irwin-Hall normal; insertChunked for bulk writes; an orchestrator that trunca… |
| 12 | dev-process-agents | edubuddy | prd-requirement-id-template | A 1,205-line PRD with ids by area (CP, AD, SIS, FEE, ATT, TT, EX, COM, HR, FIN, TR), priorities, acceptance criteria that become … |
| 12 | ui-component | edubuddy | svg-chart-kit-a11y | ChartFrame with mandatory tableView, bar, column and line charts, Sparkline, StatTile, HeroFigure, Heatmap, Funnel, DistributionS… |
| 12 | design-tokens-theme | edubuddy | design-tokens-light-dark | Tokens on :root and :root[data-theme='dark'] (surfaces, ink, lines, brand, status good/warning/serious/critical, series 1-8, 7-st… |
| 12 | ui-component | edubuddy | ui-note-hint-divider | Note is a toned callout (rounded-lg border, 13px/20px, bold optional title, body at 90% opacity) used to explain governance decis… |
| 12 | analytics-reporting | edubuddy | chart-frame-table-fallback | Wrapper every chart renders inside: <figure>/<figcaption> with h3 title, subtitle, optional action and a 'Chart'/'Table' toggle (… |
| 12 | analytics-reporting | edubuddy | chart-bar-horizontal | Hand-built SVG horizontal bars on a 640-wide viewBox: row height 30, bar max 24px, 4px radius at the data end only (square baseli… |
| 12 | app-shell-desktop-mobile | edubuddy | nav-config-permission-filtered | NavItem {href, label, icon (lucide name string), permission, prd?, badge?} grouped into NavGroup[]; 8 groups and 28 items ordered… |
| 12 | layout-page-template | edubuddy | page-template-kpi-dashboard | Template: PageHeader (eyebrow = tenant · period, greeting title), one Card holding the HeroFigure and two StatTiles, a 4-up StatT… |
| 12 | other | edubuddy | format-ist-dates-durations | Module-level cached Intl.DateTimeFormat instances pinned to Asia/Kolkata: formatDate (DD/MM/YYYY), formatDateMedium, formatDayMon… |
| 12 | database-data | evntx | gap-free-document-numbering | Sequential numbers per series and financial year, allocated inside the caller's transaction through next_document_number() with a… |
| 12 | payments-billing | evntx | payout-orchestration-maker-checker | Batch builder with distinct maker and checker enforced by service and DB CHECK, bank-file export |
| 12 | payments-billing | evntx | payment-links-collections | PaymentLinkProvider (Razorpay, Cashfree, sandbox) creating pay links per invoice and receiving paid or failed webhooks that book … |
| 12 | third-party-integrations | evntx | accounting-sync-tally-zoho-bridge | Ledger entries map to vouchers; Tally XML builders and a Zoho Books adapter push through sync jobs |
| 12 | analytics-reporting | evntx | reporting-registers-exports | Typed register definitions (columns, filters, scopes) read through RLS and role scoping (own events or clients), rendered as tabl… |
| 12 | devops-deploy | evntx | docker-compose-dockerfiles | Two Dockerfiles on node:22-bookworm-slim using pnpm fetch plus frozen offline install, non-root user and a web healthcheck on /lo… |
| 12 | domain-vertical | evntx | crm-pipeline-clients-contacts | Opportunity pipeline with append-only stage history, client and contact masters with encrypted PII and blind-index lookup, kanban… |
| 12 | domain-vertical | evntx | estimating-quotation-versions | Line-item estimate grid with GST computed through the tax engine, version snapshots on send, lock_version optimistic concurrency,… |
| 12 | domain-vertical | evntx | client-portal-approval-flow | Token-scoped pages for approvers with mobile-first layout, recorded approvals (append-only), change orders, e-sign hand-off and W… |
| 12 | domain-vertical | evntx | vendor-master-kyc-bank-change | Vendor onboarding and encrypted bank details, verification evidence, bank change requiring a distinct approver and a cooling peri… |
| 12 | domain-vertical | evntx | invoicing-receipts-collections | Issue invoices numbered through the series module, IRN through the e-invoice job, PDF, receipts, payment links and overdue remind… |
| 12 | design-tokens-theme | evntx | white-label-brand-theming | Three parallel implementations of per-tenant brand colour: a --portal-brand CSS variable in the portal, accent with tint/shade/co… |
| 12 | ui-component | evntx | diff-table | Before-to-after comparison table with N/M/R gutter letters, struck-through old values, v-to-v header and a total row; works for a… |
| 12 | ui-component | evntx | money-components | Money renders integer paise with Indian grouping, compact L/Cr, true minus and ink-3 decimals; MoneyStrip is a seven-number event… |
| 12 | messaging-notifications | expenseflow | telegram-bot-host-fastapi | python-telegram-bot Application factory with every handler wrapped by an authorization decorator, hosted in a FastAPI lifespan th… |
| 12 | auth-identity | expenseflow | telegram-access-gatekeeper | authorized_only decorator plus an access_requests flow: unregistered Telegram users get a Request Access button, the approver get… |
| 12 | messaging-notifications | expenseflow | telegram-notification-dispatcher | Async helpers that send the new-expense card (photo with caption, Approve and Reject inline buttons, text fallback) to the boss, … |
| 12 | storage-media | expenseflow | telegram-receipt-proxy | Stores only the Telegram photo file_id (no disk, no bucket) and serves images through GET /api/receipt/{file_id}, which downloads… |
| 12 | third-party-integrations | expenseflow | google-sheets-service-account-client | _get_worksheet(name) authorises with a service account given as a file path or an inline JSON string, opens the spreadsheet by ke… |
| 12 | devops-deploy | expenseflow | telegram-webhook-admin-scripts | Three tiny CLI scripts that call setWebhook, deleteWebhook (needed before local polling) and getWebhookInfo (url, pending count, … |
| 12 | devops-deploy | expenseflow | env-config-and-url-normalisation | dotenv config with a documented .env.example, WEBAPP_URL trailing-slash and scheme normalisation (copied into three handlers), ht… |
| 12 | design-tokens-theme | expenseflow | ef-color-tokens-dark-light | Dashboard :root variables (bg #0a0a0a, surface #111111, surface2 #1a1a1a, surface3 #222222, border #2a2a2a, border2 #333333, red … |
| 12 | ui-component | expenseflow | toggle-switch | 42x24 pill over a visually hidden checkbox, 18px knob sliding 18px over 0.2s, off colour surface3, on colour red. |
| 12 | ui-component | expenseflow | table-to-card-collapse-mobile | At 600px the table elements become blocks, the header row is moved off-screen, each row becomes a 12px-radius card, and each cell… |
| 12 | analytics-reporting | expenseflow | css-bar-list-chart | renderBars draws label (150px, ellipsis), 6px track with fill width proportional to max (0.4s transition), value and count (Nx); … |
| 12 | layout-page-template | expenseflow | settings-form-page | Save button row with inline status text (Saved successfully or Save failed, clears after 3s, colour set inline), 2-column cards (… |
| 12 | forms-validation | expenseflow | telegram-miniapp-expense-form | Centred gradient title and subtitle, three section cards (Basic Details, Amount, Attendees) with uppercase accent section titles,… |
| 12 | messaging-notifications | expenseflow | telegram-notification-templates | Consistent pattern: bold headline, blank line, one emoji-prefixed bold-label line per field, closing next-step sentence, short ID… |
| 12 | auth-identity | expenseflow | telegram-access-request-gate-ux | Unregistered user sees Access Restricted with a Request Access button; admin receives a New Access Request card with stacked butt… |
| 12 | third-party-integrations | getfit | payment-rail-adapter | PaymentRail interface (createMandate, verifyMandate, revokeMandate, executeDebit, refund, synchronous parseWebhook) with a closed… |
| 12 | payments-billing | getfit | recurring-billing-run-engine | 1,157-line engine with ordered gates: skip non-billable, require a live mandate, require a delivered pre-debit notice at least 24… |
| 12 | database-data | getfit | gapless-document-numbering | app_next_invoice_number(p_financial_year) and app_next_sale_number use a counter row locked FOR UPDATE (not a sequence) so number… |
| 12 | testing-qa | getfit | seeded-demo-dataset-generator | seedDatabase(handle, now) builds 2 tenants, 4 branches, 884 members, over 500 mandates, 2 years of invoices and over 20,000 check… |
| 12 | ai-llm | getfit | llm-grounding-guardrail | checkOutbound() applies a never-do list (medical_advice, refund_promise, guaranteed_result, data_deletion_promise, credential_req… |
| 12 | messaging-notifications | getfit | owner-morning-summary | Builds a short daily WhatsApp/SMS summary from existing figures and sends it once per local day through the staff transport; the … |
| 12 | observability-security | getfit | data-rights-requests | Tracks access, correction and erasure requests with a 30-day response clock and 7-day grievance clock, and states honestly what m… |
| 12 | jobs-queues-cron | getfit | in-process-scheduler-tick | register() starts a 60-second setInterval guarded by a globalThis Symbol and a running flag and unref()'d, calling runScheduledWo… |
| 12 | analytics-reporting | getfit | holdout-lift-attribution | Arm assignment by pure hash of (salt, tenant, experiment, member) via stableUnitInterval; attribution uses a two-proportion z-tes… |
| 12 | domain-vertical | getfit | discount-approval-policy | Approval needed above a basis-point threshold decided with a cross-multiplied integer comparison (no float) and an append-only di… |
| 12 | domain-vertical | getfit | pos-inventory-stock-ledger | Stock level is the sum of append-only stock movements; sale numbering and GST backed out of MRP using allocate(). |
| 12 | domain-vertical | getfit | class-scheduling-waitlist | Templates are materialised into sessions idempotently; credits are taken at waitlist join (not promotion) so promotion cannot fai… |
| 12 | dev-process-agents | getfit | agent-and-skill-setup | 4 impeccable-* agents, 15 skills (impeccable v4.1.2 Apache-2.0 with 163 files and 13 taste skills from Leonxlnx/taste-skill pinne… |
| 12 | ui-component | getfit | qr-code-and-scanner | QR rendered as inline SVG (printable, no canvas) and a tablet camera scanner built on the browser BarcodeDetector API (no polyfil… |
| 12 | app-shell-desktop-mobile | getfit | member-portal-frame | A no-login, signed-link customer app: tenant-branded frame, member card, streak calendar, bottom-tab nav, install prompt and a se… |
| 12 | layout-page-template | getfit | dashboard-page-template | Server-rendered landing page: PageGreeting, 5 stat cards plus 2 wide cards, three columns of bucket rows with chevrons, and a Tod… |
| 12 | layout-page-template | getfit | list-page-template | Members list and profile pages: stat cards, chip filters with counts, search and five selects, selectable table with CSV export (… |
| 12 | content-seo-marketing | getfit | landing-page-scrollytelling | Dark, photographed, scoped-token page: looping video hero, live-figure scoreboard, mandate-health meter, consent switch, offline-… |
| 12 | content-seo-marketing | getfit | public-gym-page-seo | Server-rendered public profile with ExerciseGym JSON-LD, OG and Twitter metadata, plan cards, open-now hours, photos, map and Wha… |
| 12 | documents-pdf-export | getfit | invoice-sheet-print | Invoice laid out as a printable document: supplier and recipient GSTIN blocks, SAC code and rate, CGST/SGST versus IGST split row… |
| 12 | database-data | gmblr | entity-identity-reconciliation-provenance | A registry entity keyed by a name-derived id gains published identity (microchips, foaling date, colour, sire, dam, former names)… |
| 12 | scraping-ingestion | gmblr | source-rights-register-authorisation-gate | A register of every data source (access method, fields, retention and redistribution rights, owner, status) plus a draft permissi… |
| 12 | ui-component | gmblr | speech-and-preferences-kit | planSpeech() picks text, language and a fallback flag (Kannada only spoken by a Kannada voice with Kannada script), speakText() l… |
| 12 | ai-llm | gmblr | deterministic-narration-guardrail | A fixed-template spoken summary is built only from the validated payload (identity, result, caveats, 'no stake recommendation exi… |
| 12 | analytics-reporting | gmblr | grouped-forecast-evaluation-calibration | Race-weighted log loss and Brier with skill against a uniform baseline, a seeded paired meeting-block percentile bootstrap, per-s… |
| 12 | analytics-reporting | gmblr | walk-forward-prospective-evidence-pipeline | A pipeline that fits only on earlier days, calibrates on earlier out-of-sample predictions, scores against uniform and a closing … |
| 12 | testing-qa | gmblr | source-truth-claims-test | Static analysis over the front-end source asserts there are no cookies, session storage, IndexedDB, sockets, beacons, geolocation… |
| 12 | devops-deploy | gmblr | railway-docker-release-kit | A web image (node:22.22-alpine two-stage, non-root, dist only) and an API image (python:3.13-slim, non-root uid 10001, allowliste… |
| 12 | observability-security | gmblr | scoped-db-role-provisioning | A one-time bootstrap reads Railway variables through the CLI, migrates over a temporary TCP proxy, creates a serving role with SE… |
| 12 | content-seo-marketing | gmblr | compliance-copy-registry | All legally or ethically sensitive wording (not a betting service, helpline, source attribution, evidence summary) lives in one c… |
| 12 | dev-process-agents | gmblr | task-plan-and-status-doc-set | A plan format with Goal, Architecture, Tech Stack and numbered Tasks each listing Files and test-first steps ('write failing test… |
| 12 | design-tokens-theme | gmblr | warm-utility-palette-and-contrast-pairs | A complete light palette: warm canvas #f5f4ef, paper #fff, ink #202820, muted #5c655f, cobalt #1649d8 with hover #103bad and acti… |
| 12 | ui-component | gmblr | tappable-list-row-and-card-list | Whole-row buttons (.registry-row, .runner-row) with tile, name, meta line, optional chips and chevron inside a 12px-radius border… |
| 12 | analytics-reporting | gmblr | probability-meter-and-natural-frequency | Hero stat: 2.85rem/750 percentage with a smaller % glyph, a 5px aria-hidden bar underneath, and a sentence in natural frequency (… |
| 12 | content-seo-marketing | gmblr | bilingual-lang-scoped-i18n | No i18n library: t(en, kn) returns plain English or <span lang='kn'>…</span>, the page stays lang='en', so screen readers switch … |
| 12 | ui-component | gmblr | language-chooser-onboarding-card | Blue info card with a bilingual heading, two large language buttons (English / ಕನ್ನಡ), shown until a choice is made (saving the d… |
| 12 | ui-component | gmblr | demo-mode-labelling-system | How a sandbox lives next to the real product: sticky amber banner, DEMO chip in the top bar at every width, 'GMBLR demo (sample d… |
| 12 | ui-component | gmblr | provenance-text-and-inline-facts | SourceText turns http(s) addresses into links named by hostname (rel=noopener) and trims ISO timestamps to 'YYYY-MM-DD hh:mm UTC'… |
| 12 | analytics-reporting | gmblr | evidence-first-claims-panels | Panel pattern where plain-language limits come first ('A few races say very little. Do not read this as a track record.'), the he… |
| 12 | dev-process-agents | gmblr | product-design-brief-docs | Two-page brief format that an agent can load first: product schema (platform, stack, users, purpose, constraints, brand commitmen… |
| 12 | ui-component | gmblr | chip-badge-and-pill-set | Small status elements: DEMO chip (amber, 1px border, radius 6), preview pill (green-grey outline), status chip (clock + time), ne… |
| 12 | auth-identity | harness | phone-remote-signed-requests | A separate LAN server (default port 47821) for a phone browser. Pairing by QR with an HMAC proof, a masked per-device secret, eve… |
| 12 | observability-security | harness | exposure-tunnel-guard | Detects whether a URL is publicly exposed (a public-tunnel suffix list) and tightens limits accordingly; prints the Tailscale or … |
| 12 | third-party-integrations | harness | hermes-agent-link | Links a local agent runtime (Hermes) to the app: detect an install, merge configuration with a backup, read-back verification and… |
| 12 | third-party-integrations | harness | picture-finder | Finds licence-clear pictures from Wikipedia, Wikimedia Commons, Wikidata, Openverse, Simple Icons, a company's own site, and opti… |
| 12 | messaging-notifications | harness | telegram-bot-skeleton | The user's own Telegram bot (token kept in the secret store). The chat is linked by a one-time code, private work is never named … |
| 12 | jobs-queues-cron | harness | quota-buckets-and-reservations | Models subscription and API allowances as buckets with confidence (live, high, estimated, stale, unknown), polls providers every … |
| 12 | documents-pdf-export | harness | report-studio-pdf-pptx-export | Deterministic report and deck builder with layouts, charts, fonts, QA checks and PPTX export (pptxgenjs 4.0.1) and PDF via the of… |
| 12 | app-shell-desktop-mobile | harness | pty-terminal-signin | Embedded xterm.js terminals backed by node-pty (optional) used to let the user sign in to provider CLIs inside the app, with secr… |
| 12 | testing-qa | harness | simulated-provider-demo-workspace | A simulated adapter family and seeded demo workspace so the product can be shown and tested end to end with a frozen clock and no… |
| 12 | dev-process-agents | harness | spec-driven-pipeline | Pure decisions for spec-first requests (specify, clarify, plan, tasks, analyze under a constitution) with a consistency check: ev… |
| 12 | design-tokens-theme | harness | chamfer-surface-kit | CSS-only octagonal housings: clip-path cut with an even-odd ::after hairline that follows the cut, size and diagonal variants, pe… |
| 12 | ui-component | harness | status-vocabulary | Square LED (running glows, needs-you breathes), StatusPill for task/job kinds, P0-P4 PriorityTag, ConfidenceBadge (live/high/esti… |
| 12 | layout-page-template | harness | needs-you-inbox | Inbox of items waiting on the user: J/K selection, 1-4 option keys, calm AllClear celebrate state ('Nothing needs you. The city i… |
| 12 | layout-page-template | harness | onboarding-checklist | Checklist computed from live app state (onboardingModel) rather than a stored wizard, so progress cannot drift. |
| 12 | documents-pdf-export | harness | share-card-canvas-kit | Canvas-rendered shareable cards with fixed dark palette C and fonts F, chamfer frame, wordmark, segmented gauge and procedural sk… |
| 12 | domain-vertical | harness | job-dag-stepper-timeline | SVG DAG graph, progression stepper with keyboard scrubbing, timeline lanes with drag-to-hold, xterm task log, follow-up chips, Ti… |
| 12 | domain-vertical | harness | explain-why-drawer | Drawer that shows signed factor bars for any automated decision so the user sees why a choice was made. |
| 12 | storage-media | harness | image-analysis-toolkit | k-means palette in OKLab, perceptual dhash, ThumbHash placeholders and pixel utilities used by brand analysis and gallery. |
| 12 | ai-llm | harness | creative-engine-knowledge | 91 plus 18 files of palettes, type pairs, formulas, hooks, tells, territories; layout compose and recipes; post-processing (grade… |
| 12 | ui-component | harness | gallery-justified-virtual-grid | Justified-row layout algorithm, virtual scroll window hook, tiles with placeholder visuals and thumbnail drain. |
| 12 | messaging-notifications | isw | whatsapp-cloud-api-pipeline-inbox | One template pipeline: consent check, frequency caps (4 per 24 h and 2 per 7 d outside event windows) enforced under a Postgres a… |
| 12 | jobs-queues-cron | isw | automations-rule-engine | 1,224-line engine: rules fire from real call sites after the triggering write commits, run in after() so they never slow the user… |
| 12 | ai-llm | isw | ai-review-queue-budget-ui | Human-in-the-loop review of AI suggestions: accept, edit, reject; stalled-run display; per-feature budget and spend; self-test; r… |
| 12 | observability-security | isw | dpdp-erasure-workflow | Request intake from the member app and the website, a staff queue, anonymisation of personal fields across entities while keeping… |
| 12 | realtime-sync | isw | site-sync-change-stamps | Each content kind writes a change stamp (WebsiteSetting key sync:<kind>); the site calls a cheap /sync endpoint, revalidates tagg… |
| 12 | analytics-reporting | isw | saved-views-exports-digests | Users save filters as views, export to CSV, and subscribe to emailed digests. Authorization is re-checked for the recipient at se… |
| 12 | search-filtering | isw | command-palette-search | cmdk-based palette backed by /api/search that only returns entities the caller may see, plus navigation commands from nav-config. |
| 12 | app-shell-desktop-mobile | isw | offline-door-scanner | Camera scanner that works on a flaky venue network: roster download, IndexedDB queue, 10 s timeout and retry, 'Needs attention' l… |
| 12 | other | isw | staff-guide-generator | Guide content as typed TypeScript modules with screenshots regenerated by a dedicated Playwright config, so documentation can be … |
| 12 | dev-process-agents | isw | conformance-audit-method | 833 numbered requirements classified Done, Partial, Missing or Violated by 16 independent audits, then an adversarial second pass… |
| 12 | ui-component | isw | ui-kanban-board | Horizontal board with ResizeObserver edge fades, columns with drop highlight, count-flash and role=group aria-label, draggable ca… |
| 12 | ui-component | isw | sticky-mobile-cta-bars | Phone-only bottom bars that hide over the hero, final CTA and footer via IntersectionObserver, respect safe-area inset, and set v… |
| 12 | layout-page-template | isw | event-microsite-sections | A per-event landing page driven by CMS data and an accent colour: hero with city skyline, countdown and ticket card; sticky secti… |
| 12 | content-seo-marketing | isw | site-home-marketing-sections | Composable landing sections: StatsBand with CountUp, CityRail, Recap, ResourcesTeaser, PressStrip, SpeakerWall, LogoWall, hero wi… |
| 12 | content-seo-marketing | isw | og-share-card-renderers | 1200x630 OG card with title size by length (190/150/112/84) and an 18px tricolor bar; a 1080x1080 attendee share card whose headl… |
| 12 | content-seo-marketing | isw | club-editorial-landing | 'Bold editorial' membership landing: photo under navy wash with rings and a CSS member card, numbered benefit tiles with drawn UI… |
| 12 | content-seo-marketing | isw | legal-document-templates | Prose layout for Terms/Privacy/Refunds/Contact with a small in-house markdown renderer; the site rule is that legal pages never i… |
| 12 | admin-console | isw | in-app-staff-guide | A /guide route whose content is plain typed data (GuideGroup, GuideSection with summary, tour, tasks, tips, careful), screenshots… |
| 12 | domain-vertical | isw | offline-first-scanner-ui | Camera scanner for door staff: IndexedDB queue and roster download, service-worker offline shell, haptic patterns via navigator.v… |
| 12 | auth-identity | mrko | api-key-auth | pk_ + 32 random bytes hex, SHA-256 hash stored with 10-char prefix, scope read<write<admin, revoked_at, async last_used_at; raw k… |
| 12 | documents-pdf-export | mrko | shareable-proposal-links-with-tracking | Server-side JSON snapshot in proposal_shares keyed by a base64url(12 bytes) token; public server-rendered viewer; accepted/declin… |
| 12 | scraping-ingestion | mrko | portfolio-ingest-pipeline | ingestUrl fetches HTML metadata, builds a ScreenshotOne thumbnail, asks the LLM for title, description, project type, service typ… |
| 12 | search-filtering | mrko | postgres-fts-project-listing | Generated search_vector tsvector with GIN index; list routes filter by status, type, tag, search (plainto_tsquery english) and pa… |
| 12 | search-filtering | mrko | tag-taxonomy-manager | Tag CRUD, merge and featured toggles with transactional syncProjectTags maintaining usage_count and project_tags. |
| 12 | content-seo-marketing | mrko | seo-sitemap-robots-og | Next metadata routes generating sitemap from the database, robots and per-project OG image via next/og. |
| 12 | admin-console | mrko | agency-settings-singleton | agency_settings with CHECK (id = 1) holding webhook url and secret and branding; owner GET/PUT. |
| 12 | documents-pdf-export | mrko | print-and-pdf-documents | A4 portrait/landscape preview pages exported per child element with html2canvas (scale 2) and jsPDF (JPEG 0.95), plus @media prin… |
| 12 | analytics-reporting | mrko | csv-json-export-utils | downloadCSV(filename, headers, rows) and downloadJSON(filename, data) via Blob and anchor. |
| 12 | ui-component | mrko | toast-notification-store | zustand toast queue with success/error/info/warning and a useToast hook rendered by Toaster. |
| 12 | design-tokens-theme | mrko | theme-toggle-hook | useTheme toggles the dark class on html and persists agencyos-theme; CSS variables for glass and surface colours; brand colour ov… |
| 12 | design-tokens-theme | mrko | brand-tokens-tailwind | Tailwind theme extension: brand 50-900 scale (cyan #0094F0 at 400, violet #6749F6 at 600, magenta #CE00FC at 800), glass and surf… |
| 12 | ui-component | mrko | avatar-initials | Avatar with sizes xs(w-5, 8px text) / sm(w-8) / md(w-10) / lg(w-14), image or gradient-brand initials fallback. |
| 12 | ui-component | mrko | error-boundary-and-pages | Class ErrorBoundary (getDerivedStateFromError) used once in the dashboard layout; route-level error.tsx with glass card, AlertTri… |
| 12 | layout-page-template | mrko | dashboard-home-template | Time-based greeting, admin vs employee views, getting-started checklist, stat cards, Due Today, Needs Attention aggregate list (c… |
| 12 | documents-pdf-export | mrko | printable-a4-documents | Paper-white document pages with toolbar (copy link, portrait/landscape, download, send via WhatsApp), @media print @page A4 margi… |
| 12 | documents-pdf-export | mrko | pdf-export-html2canvas | Exports each .print-page child via html2canvas (scale 2) to a JPEG (quality .95) and stitches into jsPDF, portrait or landscape; … |
| 12 | content-seo-marketing | mrko | portfolio-seo-bundle | generateMetadata with canonical and OG, opengraph-image.tsx via next/og ImageResponse, sitemap.ts, robots.ts and a JSON-LD Creati… |
| 12 | messaging-notifications | nitksaa | bulk-send-guardrails | assertBulkSendDomain forces mail from a strict subdomain of a root domain; bulkSendPreflight (pure) orders checks bulk_disabled, … |
| 12 | third-party-integrations | nitksaa | ses-sns-webhook-ingest | Pure SNS signature verifier (canonical string per message type, cert URL must be https sns.<region>.amazonaws.com .pem, RSA-SHA1/… |
| 12 | testing-qa | nitksaa | ai-eval-gates-harness | Golden sets (field extraction 100 items F1 >= 0.90, merge pairs 200 pairs precision >= 0.95 with a recall guard, draft copy 50 it… |
| 12 | third-party-integrations | nitksaa | enrichment-waterfall-ledger | Provider interface with outcomes hit/miss/unavailable/error and normalised confidence; waterfall runs providers in a settings-def… |
| 12 | third-party-integrations | nitksaa | contact-verification-contract | EmailVerifier (NeverBounce, ZeroBounce) and PhoneValidator (Twilio Lookup) interfaces returning vendor-neutral verdicts (delivera… |
| 12 | domain-vertical | nitksaa | submission-intake-review-queue | Content moderation pipeline: login-free submission with reference code and consent, dedupe by normalised headline trigram, assign… |
| 12 | other | nitksaa | formatters-locale-utils | cn() (clsx + tailwind-merge), formatNumber (en-IN grouping), pct, initials, truncate, workingDaysBetween and a human-quotable ref… |
| 12 | ui-component | nitksaa | ui-radix-wrappers-switch-progress-tabs-tooltip-popover | Thin styled wrappers over Radix: Switch h-5 w-9, Progress with tones brand/success/warning/danger (duration-300), Tooltip that al… |
| 12 | ui-component | nitksaa | ui-dropdown-menu | Radix dropdown with Item (tone danger), CheckboxItem, Label, Separator and Sub* parts; used by the user menu and the roster expor… |
| 12 | ui-component | nitksaa | ui-table-primitives | Table, THead, TBody, TRow (interactive variant) and TableWrap at text-[0.8125rem] with px-3 py-2 cells, plus a server-rendered so… |
| 12 | ui-component | nitksaa | keyboard-shortcuts-registry-and-dialog | Shortcuts are declared as {keys, what, alsoAt} so the help dialog can print where each is also reachable by mouse; handlers ignor… |
| 12 | ui-component | nitksaa | link-tab-bars-and-segmented-controls | Five hand-built tab bars that are plain <Link>s with aria-current and URL-as-state (queue tabs add a mask-image fade for horizont… |
| 12 | ui-component | nitksaa | pager-link-based | Server-friendly previous/next pager with page counts, copied five times (assets, imports, merge-review, queue, roster). Pure link… |
| 12 | ui-component | nitksaa | copy-to-clipboard-controls | Copy button that tries navigator.clipboard, then a hidden textarea execCommand fallback, then selects the text for manual copy, a… |
| 12 | ui-component | nitksaa | review-action-bar-and-decision-dialogs | Sticky bottom action bar (Approve, Reject, Request info, Publish, Archive, Reopen) where each action opens a dialog that names th… |
| 12 | layout-page-template | nitksaa | loading-skeleton-per-route | Thirteen hand-built loading.tsx files (assets, batches x2, campaigns x2, coverage, dashboard, enrichment, merge-review x2, queue,… |
| 12 | forms-validation | nitksaa | smart-contact-input-parser | A single input accepts an email or an Indian phone number; parseContact, contactError and contactAssurance tell the user in plain… |
| 12 | search-filtering | nitksaa | filter-rail-get-form | Filters are an HTML GET form so state lives in the URL and works without JS; applied filters render as removable chips. Four near… |
| 12 | forms-validation | nitksaa | batch-capture-keyboard-first-form | Enter saves and returns the cursor to the name field, a debounced AbortController lookup flags duplicates and Enter diverts to a … |
| 12 | analytics-reporting | nitksaa | kpi-tiles-guardrail-dashboard | Two brand-soft headline tiles ('The two numbers that matter') with an explicit Goodhart note, a guardrails table with three state… |
| 12 | analytics-reporting | nitksaa | coverage-heatmap-grid-roving-tabindex | Year by branch grid with a five-step single-hue ramp (bg-surface, bg-brand/10, /22, /36, /52), the figure printed in every cell, … |
| 12 | analytics-reporting | nitksaa | progress-meters-and-threshold-scale | Since recharts is unused, quantitative display is Progress bars, a ThresholdScale bar (role=img with a text alternative), complet… |
| 12 | rbac-tenancy | nitksaa | rbac-matrix-and-users-panel | Roles and permissions matrix rendered by calling can(role, permission) for every cell, so documentation cannot drift from enforce… |
| 12 | storage-media | nitksaa | multi-photo-upload-public | Single large choose-photos button (no drop zone), object-URL previews, per-file status (uploading, done, failed), 90s timeout, ma… |
| 12 | content-seo-marketing | nitksaa | metadata-title-template-noindex | Root metadata with title template '%s · NITKAA Operations', a viewport that does not disable zoom, TooltipProvider, Inter via nex… |
| 12 | third-party-integrations | picasso | api-route-helpers-and-webhook-tokens | apiOk / apiError / apiErrorFrom map typed domain errors (security, budget, provenance, storage) to HTTP; unknown errors return a … |
| 12 | messaging-notifications | picasso | alerts-dedupe-sweep | alerts has a unique (tenant, dedupe_key). raiseAlert upserts by a key that encodes the condition (brand + period, credential + he… |
| 12 | dev-process-agents | picasso | open-questions-and-vocabulary | Unknown decisions are written to OPEN-QUESTIONS.md with a seam built instead of a plausible default. vocabulary.ts holds RETIRED_… |
| 12 | ai-llm | picasso | planner-orchestrator-seam | Orchestrator interface (plan drafting, failure diagnosis, candidate ranking) with a DeterministicOrchestrator that needs no model… |
| 12 | design-tokens-theme | picasso | type-voices-and-scale | UI sans (Schibsted Grotesk), display (Bricolage Grotesque with opsz and wdth), mono (JetBrains Mono) loaded via next/font with -f… |
| 12 | ui-component | picasso | disclosure-and-tabs | Thin Radix wrappers; Tabs has line and enclosed variants with icon and badge slots. |
| 12 | ui-component | picasso | honest-status-patterns | Patterns that refuse to fake certainty: live cost with no invented ETA, a status pill whose popover says what is switched off and… |
| 12 | forms-validation | picasso | editor-form-patterns | StringListField and Repeatable for list data, an InlineField popover editor that marks edited values, a scroll-tracking SectionRa… |
| 12 | layout-page-template | picasso | auth-split-login-template | Form on one side and a forced-light aside of real product frames on the other; one generic error message (no account enumeration)… |
| 12 | content-seo-marketing | picasso | vocabulary-registry-copy-governance | A Term registry (one, many, lower, lowerMany, gloss) mapping internal names to plain-English labels, plus a test that fails if a … |
| 12 | admin-console | picasso | permission-matrix-and-member-ui | A permission matrix generated from the RBAC module (roles down, permissions across, grouped by area, sticky first column, scrolls… |
| 12 | forms-validation | planet-group | zero-emoji-content-gate | One regex, (?!(c)/(R)/(TM))\p{Extended_Pictographic} with the copyright, registered and trademark signs excluded, is enforced at … |
| 12 | admin-console | planet-group | admin-review-queue-and-cms-console | App Router console. Home: fleet KPIs, city cards, new-city form. City page tabs: overview and review queue (filter, approve/rejec… |
| 12 | scraping-ingestion | planet-group | event-scraper-engine | Driven by per-tenant sources.json: JSON-LD Event extraction from any page (AllEvents, Townscript, custom jsonld_pages; walks @gra… |
| 12 | storage-media | planet-group | media-harvester-attribution-manifest | Finds and localises photography for guides, registry entries, hubs, dishes and events. Per asset the order is Wikidata P18 image … |
| 12 | storage-media | planet-group | media-library-admin-api | GET lists assets merged with manifest attribution; GET ?file= streams an image only from public/images (containment check); GET ?… |
| 12 | testing-qa | planet-group | content-validation-gate | Checks city.json required fields (cityId, brand.name, brand.domain, geo.shortName/lat/lng) and the bare-hostname rule; the five r… |
| 12 | content-seo-marketing | planet-group | og-favicon-headers-asset-generator | Generates per-tenant static assets: SVG favicon (four-quadrant mark plus city initial), default 1200x630 OG card (brand name, wra… |
| 12 | devops-deploy | planet-group | build-validate-audit-deploy-pipeline | Per tenant: assets -> validate -> astro build with CITY and PUBLISH_ONLY env -> audit. build-all discovers tenants then builds th… |
| 12 | devops-deploy | planet-group | railway-dashboard-runtime | railway.json: builder RAILPACK, buildCommand npm run build, startCommand npm run start, healthcheckPath /api/health (120 s), rest… |
| 12 | search-filtering | planet-group | client-side-instant-search | Build-time flat index of guides, registry entities, events and directory items ({title, type, badge, url, summary, text}); Ctrl/C… |
| 12 | third-party-integrations | planet-group | wikimedia-grounding-clients | Wikipedia opensearch plus REST page summary (extract, wikibase_item, URL); Wikipedia list=search; Wikidata wbgetclaims P18 then C… |
| 12 | layout-page-template | planet-group | guide-article-template | Long-form article page: sticker category + read time, H1, byline/published/updated meta with Save and Copy buttons, cover figure … |
| 12 | layout-page-template | planet-group | directory-dock-scrollspy | Utility directory (helplines, transit, hospitals, civic, climate): sticky pill dock of section anchors with IntersectionObserver … |
| 12 | layout-page-template | planet-group | events-calendar-page | Event cards with poster, category and price badges, timing/category pills, neighbourhood select, free count KPI, per-card Add to … |
| 12 | ui-component | planet-group | prose-markdown-article-styles | Typography for long-form HTML: 1.05rem base, bordered rounded tables with yellow-tint header, bordered images, h2/h3 scale; pipel… |
| 12 | ui-component | planet-group | cover-story-with-side-stack | 1.6fr/1fr grid: large cover card (350px image, gradient scrim, yellow flagship badge, meta row, display title, excerpt, CTAs) bes… |
| 12 | ui-component | planet-group | icon-hub-card-grid | Four-up grid (2 at 1100px, 1 at 600px) of cards with a tinted 44px icon tile, uppercase status badge, title, muted description an… |
| 12 | ui-component | planet-group | photo-overlay-card-grid | Full-bleed image cards with bottom gradient and text overlay: pillar hubs (auto-fit 260px), dark '35mm' filmstrip section with lo… |
| 12 | ui-component | planet-group | shortlist-bookmarks | Header pill with live count, toggle buttons on every profile and guide, modal listing saved items with remove, Copy Brief for Wha… |
| 12 | ui-component | planet-group | reading-progress-bar | Fixed 3px blue bar whose width tracks scroll percentage; aria-hidden; passive scroll listener. |
| 12 | ui-component | planet-group | city-map-leaflet-explorer | Map page: Leaflet 1.9.4 with CARTO Voyager tiles, colour-coded circle markers (hubs #0a84d0, events #f50a0a, tech #0bc5a5, cultur… |
| 12 | content-seo-marketing | planet-group | native-sponsor-slot-card | Tinted horizontal card (sticker badge, title, summary, CTA) rendered when monetization.json has an active sponsor for a named slo… |
| 12 | content-seo-marketing | planet-group | pricing-tier-cards-media-kit | Advertise page: yellow-tint hero panel, four stat cards, grid of tier cards (badge chip, monthly INR price in display font, summa… |
| 12 | messaging-notifications | planet-group | newsletter-html-email-template | 600px table-based inline-styled email: green header, optional sponsor block, latest guides, upcoming events, registry picks, dark… |
| 12 | admin-console | planet-group | admin-shell-topbar | Sticky white bar with the emblem and 'City OS Admin' wordmark, ghost pill nav (All Cities, Network CRM, 150-City Expansion, Sign … |
| 12 | admin-console | planet-group | tabbed-workspace-with-op-log | Header action cluster, KPI strip, eight pill tabs, shared runAction(action) that locks all buttons while busy and appends a times… |
| 12 | admin-console | planet-group | review-queue-lifecycle-table | Filterable table with status chip, type, title+slug, summary and row actions (Edit, Approve, Draft, Delete) plus 'Approve All Dra… |
| 12 | storage-media | planet-group | media-library-manager | Upload with folder select, Wikimedia Commons search with author/licence and Import, thumbnail grid with path, size, credit, Copy … |
| 12 | admin-console | planet-group | crm-leads-subscribers-console | Pipeline KPIs (total, sponsor count, pipeline INR, won INR, subscribers, waitlist votes), tab set with city/kind filters, lead ta… |
| 12 | ui-component | planet-group | terminal-log-panel | Dark mono pre block (max 260px, scroll) used for operation output; timestamp + action header; Clear button. |
| 12 | dev-process-agents | rolo | blast-ant-project-constitution | Agent operating protocol. Protocol 0 creates task_plan.md, findings.md, progress.md and a gemini.md 'constitution' before any cod… |
| 12 | testing-qa | rolo | link-handshake-verifier-scripts | One script per external dependency: load backend/.env with python-dotenv, reject placeholders ('replace-me', 'user:password'), ma… |
| 12 | database-data | rolo | drift-sqlite-local-store | Drift 2.28 database 'rolo_db.sqlite' in the app documents dir via NativeDatabase.createInBackground. Four tables (Contacts, Conta… |
| 12 | ai-llm | rolo | business-card-ocr-gemini-pipeline | Capture (camera or gallery) then three-tier extraction. Tier 1: Gemini vision with the image bytes and a JSON-only prompt with ex… |
| 12 | database-data | rolo | csv-vcard-import-export | CSV export with 14 columns (name, email, company, title, phone, location, industry, tier, health, fan stage, LinkedIn, tags, note… |
| 12 | search-filtering | rolo | smart-list-rules-engine | RuleField (12 fields), RuleOperator (equals, notEquals, contains, notContains, greaterThan, lessThan, greaterOrEqual, lessOrEqual… |
| 12 | devops-deploy | rolo | flutter-android-ios-build-baseline | Known-good pins: AGP 8.9.1, Gradle 8.11.1, Kotlin plugin 2.1.0, Java 17, compileSdk/targetSdk 36, minSdk 24, Flutter >=3.38.4 / D… |
| 12 | ui-component | rolo | glass-card | The single card primitive: rounded 16, 1px hairline border, 90% surface fill in dark (surface + outline in light), optional backd… |
| 12 | app-shell-desktop-mobile | rolo | floating-glass-bottom-nav-shell | 5-tab floating pill nav (64 high, blur 12, 90% surface, active accent icon + label + animated dot, raised centre action) on a go_… |
| 12 | ui-component | rolo | status-badge-pill | The tint recipe repeated across TierBadge, _StatusChip and _ChannelChip: pill radius, background colour at 10-15% alpha, border a… |
| 12 | layout-page-template | rolo | collapsing-profile-header-tabs | CustomScrollView with SliverAppBar (expanded 240, transparent, accent-tinted gradient banner, ringed avatar scale-in, name and 't… |
| 12 | search-filtering | rolo | rule-builder-sheet | Draggable sheet to edit a SmartRuleGroup: AND/OR toggle, rows of field dropdown + operator dropdown (is, is not, contains, >, <, … |
| 12 | ui-component | rolo | offline-sync-status-ui | Status card pattern: coloured dot + ONLINE/OFFLINE label, relative 'Last synced: 5m ago' (just now / m / h / d, then d/m/yyyy), a… |
| 12 | design-tokens-theme | rolo | icon-conventions-phosphor | One icon family everywhere (phosphor_flutter, Bold weight: 147 uses; 1 Fill) on a 16/20/24/32 size ladder; semantic icon choices … |
| 12 | database-data | stridez | cache-memory-ttl | A CacheDriver interface with an in-process LRU (2000 entries) and a named TTL registry (card 20s, today 30s, profile 120s, search… |
| 12 | payments-billing | stridez | gst-gapless-invoicing | Integer-paise GST at 18% (SAC 998439) backed out of tax-inclusive prices, CGST plus SGST versus IGST by place of supply with a st… |
| 12 | scraping-ingestion | stridez | entity-resolution-queue | Scores candidates for horses, people and courses, auto-resolves only at AUTO_RESOLVE_CONFIDENCE 0.86 with an AMBIGUITY_MARGIN of … |
| 12 | ai-llm | stridez | ai-guardrails-input-output | inputGuard neutralises and flags injection patterns without dropping content; output guards cover operator references, advice, in… |
| 12 | content-seo-marketing | stridez | content-immutable-publish-ledger | Selections are published before the race goes off and become immutable by a database trigger and by the repository, each carrying… |
| 12 | other | stridez | time-format-utils | time.ts holds the one 24-hour Asia/Kolkata clock (istDate, addDays, daysBetween, istInstant, istTime, isToday, relativeToNow, sea… |
| 12 | analytics-reporting | stridez | dataviz-pure-maths | Dependency-free geometry for hand-built SVG charts (D5, no chart library): scales, nice ticks, path builders, series and split he… |
| 12 | ui-component | stridez | ui-table-primitive | Table, THead, TBody, TFoot, TR, TH, TD with a required caption, a focusable horizontally scrolling container, numeric columns on … |
| 12 | content-seo-marketing | stridez | i18n-locale-catalogue | Cookie-based locale (stridez-locale, no URL prefix so shared URLs stay canonical); flat dot-namespaced catalogue with {name} inte… |
| 12 | forms-validation | stridez | auth-form-ui | Server-rendered sign-in and sign-up form that works without JavaScript; failures are carried as codes in the URL rather than mess… |
| 12 | content-seo-marketing | stridez | premium-pricing-surface | Pricing page with a gold-rule header and oversized serif title, PlanCard with a metallic gold header for the featured plan, Capab… |
| 12 | search-filtering | stridez | search-ui-surface | GET-form search that works without JS, grouped results with match highlighting, filters, and three non-list states (no query, too… |
| 12 | admin-console | stridez | ops-console-kit | Density-first admin kit: OpsPanel, StatusPill with glyph plus text, StatTile, SlaMeter, Fact/FactList, Stamp, OpsEmpty, Mono, Raw… |
| 12 | content-seo-marketing | stridez | copy-voice-and-content-guard | A documented tone (plain, specific, non-promotional, errors name the problem then the recovery, no urgency or scarcity) plus a bu… |
| 12 | observability-security | tcktng | signed-tokens-and-cron-auth | Purpose-bound HMAC signing for one-click links and a shared-secret check for externally triggered cron routes. |
| 12 | payments-billing | tcktng | promo-pricing-loyalty-engine | Pure integer-paise pricing functions: platform fee on top of the ticket price plus GST on the fee, promo rules, group discount at… |
| 12 | payments-billing | tcktng | payout-balance-and-finance-ledger | Single source of truth for an organizer's withdrawable balance (only gateway-collected money counts, open refunds and committed p… |
| 12 | scraping-ingestion | tcktng | discovery-review-queue-and-ingest | Review-queue pipeline: city gate, fingerprint dedupe that merges alternate links and never overwrites admin edits, auto-rejected … |
| 12 | domain-vertical | tcktng | reserved-seating-engine | About 32 server files plus a pure isomorphic client kit: one writer for seat state, a global lock order, holds with 10/15/30 minu… |
| 12 | content-seo-marketing | tcktng | legal-pages-registry | One source for entity name, address, GSTIN/PAN/CIN, mailboxes and grievance officer built only from environment variables (missin… |
| 12 | realtime-sync | tcktng | door-checkin-offline-queue | Offline-first scan queue as pure functions (never lose a scan, never double-count by per-scan ref, oldest first and one at a time… |
| 12 | other | tcktng | ist-timezone-date-utils | Every user-visible date in one fixed timezone: server TZ set at boot, day-key/offset/window helpers, datetime-local round-trip he… |
| 12 | design-tokens-theme | tcktng | light-theme-generator-layer | Retrofit tool that scans src/** for colour literals and emits theme.generated.css (2176 lines: 98 palette variables, 160 class ru… |
| 12 | design-tokens-theme | tcktng | surface-effects-utilities | Class utilities for .shadow-card/.shadow-card-hover/.shadow-float/.shadow-glow/.shadow-glow-sm/.shadow-glow-gold, .glass/.glass-p… |
| 12 | design-tokens-theme | tcktng | categorical-series-palettes | Contrast-checked categorical sets: six seat-tier colours (all >=3:1 on #070711, violet deliberately excluded because it means sel… |
| 12 | ui-component | tcktng | brand-logo-themeable-svg | Inline SVG (viewBox '24 12 686 356') whose word and dot colours come from CSS variables --logo-word and --logo-dot, so one asset … |
| 12 | ui-component | tcktng | skeleton-loading-patterns | ConsoleSkeleton with animate-pulse, motion-reduce:animate-none, role=status and aria-label=Loading; per-route loading.tsx files s… |
| 12 | ui-component | tcktng | status-verdict-overlay | Full-screen result with colour (#047857 admit, #b45309 warn, #b91c1c deny, white text), a glyph (check / ! / X) and a word so it … |
| 12 | ui-component | tcktng | combobox-search-bar | Proper ARIA 1.2 combobox (role=combobox, aria-expanded, aria-controls, aria-autocomplete=list, aria-activedescendant, listbox/opt… |
| 12 | ui-component | tcktng | quantity-stepper | 44px round minus/plus buttons with specific aria-labels ('Add one {name} ticket'), aria-live=polite count, max = min(10, remainin… |
| 12 | ui-component | tcktng | poster-event-card | Poster-ratio card with category chip, status badges (Sold Out, N left, Almost full, Today, Tomorrow), price in accent, going coun… |
| 12 | app-shell-desktop-mobile | tcktng | site-header-nav | Sticky z-50 header with blur(24px) saturate(200%) over rgba(7,7,17,0.75); desktop nav with active pill (bg-brand-500/15 text-bran… |
| 12 | app-shell-desktop-mobile | tcktng | site-footer-legal-payments | Four-column footer with accent hairline, legal hub links, payment-method badges (server component, PNG assets), 'Made in Bangalor… |
| 12 | content-seo-marketing | tcktng | host-landing-page | Hero (text-5xl sm:text-6xl lg:text-7xl), features, 'Live in 4 steps', event types, FAQ and final CTA. Worked examples are compute… |
| 12 | domain-vertical | tcktng | seat-map-kit | Pan/zoom seat grid (44px pitch, 36px seat, zoom bands far/overview/select), modes buy/door/live/preview, role=grid with roving ta… |
| 12 | domain-vertical | tcktng | lineup-schedule-grid | Day tabs, time grid (HOUR_PX 76), per-stage colours, starred sets in localStorage (en:lineup-stars:<eventId>), clash detection, I… |
| 12 | domain-vertical | tcktng | door-pass-ticket-ui | QR sheet with status chips (good #d1fae5/#065f46, info #dbeafe/#1e3a8a, warn #fef3c7/#78350f, bad #fee2e2/#7f1d1d, muted #e5e7eb/… |
| 12 | dev-process-agents | tcktng | ui-ux-pro-max-skill | Third-party agent skill with 14 CSV datasets (styles, colors, typography, charts, landing, icons, products, ux-guidelines, web-in… |
| 12 | auth-identity | vep | named-operator-admin-keys | Admin API access by x-admin-key. Named operators come from ADMIN_OPERATORS=Name:key,Name:key (keys under 16 chars ignored, timing… |
| 12 | observability-security | vep | dsr-export-erasure-retention | requestDsr (7-day due date), fulfilExport by the inversion rule (export every table keyed to the person unless named as excluded;… |
| 12 | jobs-queues-cron | vep | typed-event-bus | eventSchemas (zod, 13 topics) and BusEvent type, an EventBus port, and InMemoryEventBus that validates payloads and awaits handle… |
| 12 | database-data | vep | row-lock-capacity-guard | Pattern set for check-then-insert races: SELECT ... FOR UPDATE inside a transaction for capacity (library copies, hostel rooms, b… |
| 12 | ai-llm | vep | llm-cascade-router | FastAPI service /internal/ai/{complete,embed,health,stt,tts,ocr,kill-switch}. Cascade.complete order: kill switch, injection and … |
| 12 | ai-llm | vep | llm-guardrails | Prompt-injection regex list, moderation, sanitize_document_text fencing of retrieved text, and output checks (FINAL_ANSWER_PATTER… |
| 12 | ai-llm | vep | pii-deid-proxy | Regexes for Aadhaar, +91 phones, email and roll numbers plus literal StudentIdentifiers, with deidentify() and contains_direct_id… |
| 12 | ai-llm | vep | ai-kill-switches | Four switches (pilot_ai, maestro_grading, compass_ai, wellness_detection) mapped from request purpose to switch, flipped via an a… |
| 12 | search-filtering | vep | pgvector-rag-pipeline | chunkText (~500 tokens at 4 chars per token, paragraph based), ingestDocument (chunk by chunk, no transaction), retrieve() with p… |
| 12 | domain-vertical | vep | restricted-audience-escalation-sla | A recall-tuned classifier (regex, English and Kannada, threshold 0.5) piggybacks on each model call; raiseDistressFlag notifies c… |
| 12 | observability-security | vep | ci-forbidden-pattern-boundary-scanner | Fails the build if model-vendor SDK imports, endpoints or API-key names appear outside apps/ai-gateway, or if biometric patterns … |
| 12 | dev-process-agents | vep | module-boundary-check | An ALLOWED map (module to modules it may import) enforced by regex over relative imports; shared, context and workers are exempt.… |
| 12 | testing-qa | vep | web-quality-gates | check-bundle-budget enforces 250 KB gzip first-load JS per page from .next/app-build-manifest.json; check-a11y runs axe-core WCAG… |
| 12 | dev-process-agents | vep | requirements-traceability-and-compliance-docs | A convention of requirement IDs (FR-xx, EV-n, T1..T21, open questions Q-C..Q-F) that appear in code comments, test names and a tr… |
| 12 | design-tokens-theme | vep | display-typography-kit | Space Grotesk (500/600/700, latin, display swap, CSS variable --font-display) for headings and numerals; body is the system UI st… |
| 12 | ui-component | vep | empty-state-kit-art | EmptyArt: 96x72 inline SVG on tokens with six subjects (students, money, books, calendar, inbox, search); Empty (art + message + … |
| 12 | layout-page-template | vep | grouped-rail-console-shell | Console template: breakout container w-[min(100%,88rem)], page header with eyebrow, rail of grouped modules (Office/People/Academ… |
| 12 | app-shell-desktop-mobile | vep | session-bar-user-chip | Shows avatar, name and role list from /api/auth/me and a Sign out button; re-checks on a custom window event (vep:auth-changed) a… |
| 12 | content-seo-marketing | vep | landing-marketing-sections | Server-rendered marketing page: pill badge, balanced gradient h1 (3.6rem), lede, primary + secondary CTA, code-drawn illustration… |
| 12 | ui-component | vep | chat-thread-ui | Full-height chat (h-[calc(100vh-13rem)]): gradient user bubble with tail, bordered sunken assistant bubble, amber abstained varia… |
| 12 | ui-component | vep | markdown-lite-renderer | Renders bold, italic, code, blockquote, bullet and numbered lists, paragraphs, same-origin/https images with captions and YouTube… |
| 12 | admin-console | vep | audit-trail-viewer | Filter by person, area and from-date; entries rendered as 'Actor verb' with area label, entity + short id, reason code and en-IN … |
| 12 | admin-console | vep | crud-panel-pattern | 1,862-line panels.tsx with eight panel components (Admissions, Fees, Exams, Timetable, Staff and payroll, Library, Campus = hoste… |
| 12 | other | vep | locale-format-helpers | inr(n) = ₹ + Math.round(n).toLocaleString('en-IN') (lakh grouping); timestamps via toLocaleString('en-IN', {day:'2-digit', month:… |
| 12 | documents-pdf-export | vep | pdf-letterhead-documents | pdf-lib A4 template: institution name 20pt bold, subtitle grey, hairline rule, label/value rows (label x=50 grey, value x=240), s… |
| 12 | testing-qa | vep | bundle-budget-gate | Reads .next/app-build-manifest.json, gzips each page's JS and fails above 250 KB (worst page reported); designed for 10-20k INR A… |
| 12 | app-shell-desktop-mobile | vep | next-runtime-api-proxy | Route handler forwards content-type, accept, authorization, cookie, x-sso-subject, x-admin-key to API_URL read per request, passe… |
| 12 | content-seo-marketing | vep | microcopy-honesty-patterns | Reusable message rules: say what happened and what still works ('your question wasn't lost'), say what is not wrong ('your key is… |
| 12 | layout-page-template | vep | card-grid-dashboard-template | Self-service/summary page recipe: space-y-8 stack, PageHeader, 'stagger grid gap-5 lg:grid-cols-2' of Cards each with its own loa… |
| 12 | database-data | web-dashboard | history-jsonl-day-index | A check log in history.jsonl with 90-day retention and a size ceiling, indexed in memory per site per local day so uptime, latenc… |
| 12 | observability-security | web-dashboard | monitor-self-check-and-maintenance-windows | If every site fails in one sweep, probe DNS of reference hosts; if the monitor itself is blind the sweep is discarded, a monitor_… |
| 12 | payments-billing | web-dashboard | gst-invoicing-engine | Integer-paise money with BigInt half-up rounding, CGST/SGST versus IGST by state code, GSTIN check, export under LUT, financial-y… |
| 12 | testing-qa | web-dashboard | browser-ui-test-and-demo-seed | A real-browser walk of the seeded dashboard where any page error or console error fails the run, plus a seed script with a fixed … |
| 12 | third-party-integrations | web-dashboard | domain-expiry-rdap-registrars | Keyless RDAP expiry lookup via rdap.org, plus GoDaddy and Namecheap API adapters, registrableDomain helper, and a daily schedule. |
| 12 | scraping-ingestion | web-dashboard | bounded-site-crawl | A 30-page, depth-3, 4-concurrent crawl honouring robots.txt as Googlebot, producing findings only visible across pages (broken li… |
| 12 | content-seo-marketing | web-dashboard | seo-aeo-accessibility-audits | On-page SEO checks, answer-engine readiness (AI-crawler access in robots.txt weighs 6 of 12 points, llms.txt and FAQ schema repor… |
| 12 | observability-security | web-dashboard | hack-integrity-cloaking-detector | 2,278-line check that fetches a site as a browser, as Googlebot and as mobile-from-Google to detect cloaking and conditional redi… |
| 12 | analytics-reporting | web-dashboard | gsc-keyword-rank-history | Month-by-month tracked keyword position from the property's own Search Console data with a 16-month backfill, explicit null for n… |
| 12 | third-party-integrations | web-dashboard | dns-txt-only-writer | Writes only TXT records through GoDaddy PATCH or Hostinger PUT (overwrite:false), a one-entry allowlist re-checked before every s… |
| 12 | messaging-notifications | web-dashboard | outreach-send-gate-and-cadence | A single send() gate with about 15 refusals (do-not-contact keyed by contact detail, 20 h gap, in-flight claim before the first a… |
| 12 | app-shell-desktop-mobile | web-dashboard | vanilla-spa-shell-strict-csp | A 25,622-line hash-routed single-page app with no framework or bundler, served with script-src self, honest empty states and role… |
| 12 | forms-validation | web-dashboard | form-controls-and-validation-ux | .field/.input/.hint/.field-row, select with data-URI caret, mono textarea, aria-invalid red border, 3px accent-soft focus ring, .… |
| 12 | ui-component | web-dashboard | responsive-data-table | Sticky pinned columns (checkbox, domain, actions) with edge scrims, sortable headers with aria-sort, compact/comfortable density … |
| 12 | layout-page-template | web-dashboard | slide-over-drawer-tabs | min(720px,100%) right drawer with scrim, role=dialog aria-modal, a visibility transition so closed drawers leave the tab order, f… |
| 12 | ui-component | web-dashboard | issue-triage-card-list | issueCard() with a 3px severity rail, grouped collapsible sets (by severity, site or problem), CONSEQUENCE tiers that order by wh… |
| 12 | documents-pdf-export | web-dashboard | a4-invoice-document-gst-upi | renderInvoiceHtml(view, agency, {upi, qrSvg, pdfHref, backHref, forPdf}) with draft/void/paid status banners, titles by type (Tax… |
| 12 | documents-pdf-export | web-dashboard | a4-proposal-deck-packer-and-typesetter | A4 portrait sheets with mm tokens (--s1..--s6 = 2/4/6/9/13/18mm, --slide-w 210mm, --pad-x 17mm, --measure 74ch), h1 34pt/800, eye… |
| 12 | documents-pdf-export | web-dashboard | seo-monthly-report-html | renderSeoReportHtml with 24pt accent-deep title, 4-up headline figures, static SVG positionChart (dashed running month), keywordT… |
| 12 | layout-page-template | web-dashboard | client-status-portal-page | 1,566-line single-column (max 760px) private page with a coloured-edge 'Right now' card, uptime strip, speed hero and chart, vita… |
| 12 | observability-security | web-design | uptime-ssl-monitor | Threaded HTTP uptime check (8s timeout, 200-399 is up) plus SSL expiry via TLS handshake and GA4 ID auto-detect, with Telegram al… |
| 12 | search-filtering | web-design | client-search-palette | Client-side palette (YoganagariSearch) that fetches a pre-compiled search-index.json and ranks by substring match; docs claim fuz… |
| 12 | devops-deploy | web-design | railway-docker-node-python-deploy | node:20-alpine image with python3 venv, /health healthcheck and ON_FAILURE restart (max 5) on Railway. |
| 12 | design-tokens-theme | web-design | token-preset-mysore-khadi-terracotta | Terracotta #b04e2a, sandalwood, turmeric, marigold, forest #1b352a, khadi #fbf7ef, granite ink; five font roles; radii 10/16/24/3… |
| 12 | design-tokens-theme | web-design | token-preset-dark-premium-family | Three dark systems with the same shape: near-black canvas, 2 to 3 stepped surfaces, 8 percent white hairline, one warm or acid ac… |
| 12 | design-tokens-theme | web-design | token-preset-linear-ops-dark-admin | Canvas #010102, four stepped surfaces #0f1011 to #191a1b, three hairline strengths, primary #5e6ad2 / #828fff, ink scale, success… |
| 12 | ui-component | web-design | lightbox-gallery-with-filter-pills | Portfolio filter pills (opacity and scale transition), lightbox with prev, next, ESC and arrow keys, HD versus Airbrush compare t… |
| 12 | ui-component | web-design | marquee-countdown-progress-widgets | Straight marquee (35s, pause on hover), slanted ribbon marquee (rotate -1.5deg, 25s), countdown hero card, reading progress bar (… |
| 12 | ui-component | web-design | scroll-snap-carousel-testimonials | CSS scroll-snap carousel with 320px cards and 46px prev/next buttons, JS testimonial slider, HOR hero fade slider. |
| 12 | forms-validation | web-design | multi-step-quiz-matchmaker | Three-step quiz with progress dots (.quiz-dot), option cards, scored result list and GA4 completion event (shala_matchmaker_compl… |
| 12 | ui-component | web-design | budget-currency-calculator | Tier-button calculator with CURRENCY_RATES conversion, formatted totals and GA4 events (budget_calculator_*, gokulam_budget_tier_… |
| 12 | admin-console | web-design | admin-dashboard-shell-linear-dark | 260px sticky sidebar, header actions, four KPI cards, tabs (Overview, Sites, Domains, Settings), tables with badges, modal form, … |
| 12 | layout-page-template | web-design | wordpress-tailwind-theme-scaffold | Common spine of three WordPress themes: Tailwind 3.4 build from src/input.css to style.css, PHP templates (front-page, page, sing… |