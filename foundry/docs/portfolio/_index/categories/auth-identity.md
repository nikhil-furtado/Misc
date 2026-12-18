# auth-identity  (59 modules in 23 repos)

Each entry: repo / module id, scores, source paths, summary, interface, external deps, what to parameterise.

## content-machine / password-session-auth  [platform]  reuse=5 maturity=5 coupling=low effort=M
- name: Single-password session auth with throttle and CSRF
- paths: tools/lib_security.py, tools/api_server.py, dashboard/src/app/Auth.jsx, dashboard/src/api/client.js
- summary: One door for a password: POST /api/auth/login returns a random session token stored only as a sha256 hash in auth_sessions, bound to a PBKDF2 (150k iterations) fingerprint of APP_PASSWORD so changing the password signs everyone out. Idle expiry 7 days, hard max 30. Cookie cm_session is HttpOnly, SameSite=Strict, Secure on https. CSRF by a required X-Requested-With: content-machine header plus an Origin check. Wrong-password limiter 5 per 15 min per visitor (IPv4 or IPv6 /64), 0.4s failure pause, a pre-check on bad bearer tokens, constant-time compare of digests. Optional bearer token via want…
- interface: POST /api/auth/login {password, want_token}; session/logout under /api/auth/*; auth_middleware protects /api*, /trigger, /docs; open paths /api/health, /api/auth/*, /api/telegram/webhook (own secret) and public prefixes /api/calendar/public/, /api/plan/public/, /api/bio/public/, /api/reports/public/; React <AuthGate>, api.login(), onUnauthorized(), setAuthRequired().
- external: env: APP_PASSWORD, IMAGE_API_KEYS, CORS_ORIGINS, TRUST_PROXY, stdlib hashlib/hmac/secrets
- parameterise: Cookie name, expiry numbers, limiter numbers, the public-path allowlist; for a multi-user app replace the single-password fingerprint with a users table (none exists here); lift the middleware out of the 4,750-line api_server.py.
- evidence: Tests: test_security_login, test_security_headers_on_401, test_ratelimit. Gotchas: the original defects were a static session token and unlimited guessing (~620/s via an X-App-Token header); with no APP_PASSWORD the API was open (now refused at boot); a stale 401 must still carry security headers; …

## evntx / staff-email-otp-sessions  [platform]  reuse=5 maturity=5 coupling=medium effort=M
- name: Passwordless staff sign-in: email OTP, opaque sessions, enumeration-safe limits
- paths: packages/core/src/identity/otp.ts, packages/core/src/identity/sessions.ts, packages/core/src/identity/signin.ts, packages/core/src/identity/user-agent.ts
- summary: Email 6-digit code stored as HMAC-SHA256 of challengeId:code with a 10 minute TTL; 5 requests per email per 15 min, 20 per IP, 50 verifies per IP, 5 wrong tries lock the email 15 min; uniform responses
- interface: identity/otp.ts: requestSignInCode, verifySignInCode, findUserForLogin, OTP_LIMITS
- external: Redis (rate limits), notify module for the OTP email, env: MANCH_SESSION_SECRET, env: MANCH_DEV_AUTH (dev only)
- parameterise: Cookie name and domain, TTLs and limits constants
- evidence: docs/modules/auth.md; wire-auth.test.ts; Playwright auth.spec.ts covers sign-in

## stridez / auth-sessions-password  [platform]  reuse=5 maturity=5 coupling=low effort=M
- name: Email and password auth with opaque server-side sessions
- paths: src/lib/accounts/auth.ts, src/lib/accounts/password.ts, src/lib/accounts/actions.ts, src/app/api/auth/login/route.ts, src/app/api/auth/logout/route.ts, src/app/api/auth/register/route.ts, tests/accounts/auth.test.ts, tests/accounts/password.test.ts, tests/accounts/api.test.ts
- summary: scrypt password hashing via node:crypto (N=2^15, r=8, p=1, parameters recorded in the hash string, needsRehash upgrades at login, NFKC normalisation, 10 to 256 characters, decoy hash against timing). Sessions are opaque 256-bit tokens stored as SHA-256 hashes in a sessions table, 30-day TTL with sliding renewal after half-life, httpOnly sameSite=lax cookie (secure in production), revoke one or all, list, purge expired, and React-cache()d currentUser and currentAuth for server components.
- interface: registerUser, signIn, setPassword, issueSession, resolveSession, revokeSession, revokeSessionById, revokeAllSessions, listSessions, purgeExpiredSessions, sessionCookie, clearedSessionCookie, readCookie, sessionTokenFromRequest, currentUser, currentAuth, requireUser, authFromRequest, userFromRequest, requireUserFromRequest; hashPassword, verifyPassword, needsRehash, passwordProblem, PASSWORD_POLIC…
- external: node:crypto (no auth library), env: AUTH_SECRET (not used by sessions), NODE_ENV
- parameterise: Rename the stridez_session cookie, move seedDemoUsers out of auth.ts, add email verification, password reset, OAuth and optional 2FA (none exist). Keep the opaque-token design.
- evidence: tests/accounts/auth.test.ts (18), password.test.ts (11), api.test.ts (28), actions.test.ts (7).

## web-dashboard / session-auth-login-throttle  [platform]  reuse=5 maturity=5 coupling=medium effort=M
- name: Owner session auth with layered login throttle
- paths: src/auth.js, scripts/hash-password.js, scripts/generate-api-token.js, dashboard/login.html, dashboard/login.js
- summary: Owner login from a scrypt hash or plaintext env, opaque 32-byte in-memory sessions in an HttpOnly SameSite=Strict cookie, optional SHA-256 bearer API token, same-origin CSRF check (Origin vs Host plus Sec-Fetch-Site), per-IP / per-username / global attempt buckets charged before the await and refunded on success, an async scrypt gate (2 running, 16 queued, overflow 429) and per-request credential-stamp re-check for managed users.
- interface: init, login, logout, requireAuth, requireAuthPage, sameOriginOnly, me, changePassword, destroySessionsForUser, unlockUser, userLockState, startSessionReaper, initApiToken, verifyApiToken, bearerToken, COOKIE_NAME
- external: DASHBOARD_PASSWORD_HASH, DASHBOARD_PASSWORD, DASHBOARD_API_TOKEN_HASH, DASHBOARD_API_TOKEN, SESSION_TTL_HOURS, TRUST_PROXY, LOGIN_GLOBAL_MAX_ATTEMPTS, LOGIN_CONCURRENT_CHECKS, LOGIN_QUEUED_CHECKS
- parameterise: Cookie name merako_session; sessions live in a Map so a restart signs everyone out and a second instance cannot share them (add a session store); single owner identity plus managed users from users.js.
- evidence: About 28 smoke-test titles cover login, throttle and session. Incident-driven fixes documented (throttle race, event-loop blocking scryptSync, trust proxy).

## cohost / auth-session-revocation-core  [platform]  reuse=5 maturity=4 coupling=medium effort=M
- name: Session core: NextAuth v5 credentials, Edge-safe callbacks, Node-side revocation
- paths: auth.ts, middleware.ts, types/next-auth.d.ts, lib/auth/session.ts, lib/auth/session-claims.ts, lib/auth/session-validity.ts, lib/auth/session-cache.ts, lib/auth/ttl-cache.ts, lib/auth/requireAdmin.ts, app/api/auth/[...nextauth]/route.ts, app/(dashboard)/layout.tsx
- summary: Credentials login with a dummy-hash timing equaliser and case-insensitive lookup; JWT sessions whose jwt/session callbacks never touch the database because they also run in Edge middleware. Middleware is only an early redirect; real enforcement is resolveSession() in Node, which checks the profile still exists and that the session was not revoked by a later password change (custom authTimeMs claim), using a 30 s per-user snapshot cache that is evicted on password, role, is_admin change and account deletion.
- interface: resolveSession({fresh?}); requireUser() for pages (redirects); getApiUser() + unauthorized() (401 JSON) / forbidden() (403) for route handlers; requireAdmin() / getApiAdmin() (read is_admin from the live row); evictSessionCache(userId); isSessionRevoked(); applyAuthTime()/sessionClaims() in session-claims.ts; createTtlCache() in ttl-cache.ts; PROTECTED_PREFIXES plus a literal matcher list in midd…
- external: next-auth@5.0.0-beta.31, bcryptjs@3.0.3, env NEXTAUTH_SECRET (or AUTH_SECRET), env NEXTAUTH_URL, env DATABASE_URL
- parameterise: Profile table and column names (profiles.password_hash, password_changed_at, is_admin), PROTECTED_PREFIXES and the middleware matcher (must stay a literal array), login path and the /login?expired=1 exception, snapshot TTL, claim name authTimeMs. Move the dashboard layout guard to the new app's shell.
- evidence: Tests: auth-session-claims, auth-session-validity, auth-ttl-cache, db-edge-safety; scripts/smoke-middleware.mjs builds for production and exercises Edge middleware. Documented across the audit rounds in CLAUDE.md; runs on Railway.

## cohost / auth-credentials-lifecycle  [platform]  reuse=5 maturity=4 coupling=medium effort=M
- name: Credential lifecycle: register, password reset, email verification, account delete
- paths: lib/auth/reset-token.ts, lib/auth/email-verification.ts, lib/auth/verification-email.ts, lib/auth/verification-budget.ts, lib/auth/verification-address.ts, lib/auth/verification-banner.ts, lib/auth/verification-message.ts, lib/auth/verification-text.ts, lib/auth/password-policy.ts, lib/auth/redirect.ts, lib/auth/settings-validation.ts, app/api/auth/register/route.ts, app/api/auth/forgot-password/route.ts, app/api/auth/reset-password/route.ts, app/api/auth/verify-email/route.ts, app/api/auth/resend-verification/route.ts, app/api/auth/profile/route.ts, app/api/account/delete/route.ts, app/(auth), app/verify-email
- summary: Stateless single-use password-reset token (HMAC-SHA256 over id, expiry and a fingerprint of the current password hash, 1 h TTL), email confirmation with a 43-char base64url token of which only the SHA-256 is stored (48 h, 60 s resend cooldown, previous link restored when a resend cannot be delivered), per-mailbox and global mail budgets, an address check that rejects control/format characters, password policy (8 chars, 72 bytes) and an open-redirect guard.
- interface: signResetToken / verifyResetToken / parseResetToken / passwordFingerprint / RESET_TOKEN_TTL_SECONDS; generateVerificationToken / hashVerificationToken / isVerificationTokenExpired / restorePreviousLink / resendCooldownSecondsLeft / isEmailVerified; deliverVerificationEmail() returns sent / logged / failed; spendMailBudget / verificationMailBudgets; isPlainEmailAddress; validateNewPassword; safeRe…
- external: env NEXTAUTH_SECRET or AUTH_SECRET (reset-token secret), env RESEND_API_KEY, env RESEND_FROM_EMAIL, env DEV_MAIL_LOG (local only, prints credential links), env NEXT_PUBLIC_APP_URL
- parameterise: EMAIL_VERIFICATION_CUTOFF (the 2026-11-06 grandfather date is duplicated in referral-rules.ts, guarded by a test), email copy and brand in verification-text/message, budgets (3 per mailbox per hour, 10 per day, 300 global per hour), the profiles columns email_verify_token / email_verify_sent_at / email_verified_at.
- evidence: Tests: auth-reset-token, auth-redirect, auth-settings-validation, signup-email-verification, signup-verification-{address,banner,budget,links,message,text}, signup-address-characters, validation.

## evntx / mfa-totp-recovery-passkeys  [platform]  reuse=5 maturity=4 coupling=medium effort=M
- name: Second factor: TOTP with replay guard, recovery codes, WebAuthn passkeys
- paths: packages/core/src/identity/mfa.ts, packages/core/src/identity/passkeys.ts, apps/web/src/lib/totp.ts, apps/web/src/app/login/mfa
- summary: otplib TOTP (SHA1, 6 digits, 30 s, plus or minus 1 step) with last_used_step replay guard and the secret encrypted by the platform key; 10 recovery codes stored as SHA-256
- interface: identity/mfa.ts: beginTotpEnrolment, confirmTotpEnrolment, checkTotp, verifySecondFactor, secondFactorBlocked
- external: otplib ^13.5, @simplewebauthn/server ^14.0.2, @simplewebauthn/browser ^14, qrcode ^1.5.4
- parameterise: Which roles must enrol, rp id and origin for WebAuthn, issuer label for TOTP, recovery code count.
- evidence: docs/modules/auth.md; totp.test.ts; Playwright auth journeys enrol TOTP from scratch

## getfit / auth-wall-middleware  [platform]  reuse=5 maturity=4 coupling=low effort=S
- name: Auth wall middleware with open-redirect guard
- paths: src/middleware.ts, src/server/auth/constants.ts, src/server/auth/mode.ts
- summary: In AKHARA_AUTH=required mode the middleware treats every non-public path as protected (isConsolePath), leaves /signin, /m, /kiosk, /g, /_next, /fonts and /icons open, checks only the cookie shape (a regex) and redirects with a safeNextPath-sanitised next parameter. Demo mode (default) lets anyone act as owner.
- interface: config.matcher, isConsolePath, safeNextPath, SESSION_COOKIE shape regex in constants.ts
- external: AKHARA_AUTH
- parameterise: Cookie name, open prefixes and mode variable name.
- evidence: src/server/auth/rules.test.ts; e2e/auth.spec.ts runs against three fresh servers via scripts/e2e-auth.sh. Middleware must run on the nodejs runtime because instrumentation.ts imports node:crypto.

## getfit / staff-otp-signin  [platform]  reuse=5 maturity=4 coupling=medium effort=M
- name: Phone OTP sign-in with enumeration-safe responses and rate limits
- paths: src/server/auth/otp.ts, src/server/auth/otp-flow.ts, src/server/auth/phone.ts, src/server/auth/address.ts, src/server/auth/rate-limit.ts, src/server/auth/otp-flow.test.ts, src/app/actions/auth.ts, src/app/signin/page.tsx, src/app/signin/SignInForm.tsx
- summary: 6-digit codes stored as an HMAC (keyed with AUTH_SECRET), 5 minute TTL, 5 wrong tries, single use, one live code per user. Send limits are 3 per number per 15 minutes, 10 per address per hour and 200 per install per hour; wrong tries 10 per pair per 15 minutes and 30 per address per hour, deliberately with no per-number try budget so a stranger cannot lock someone out. Unknown numbers get an indistinguishable response (same words, limits, timing-equalised hashing, send not awaited, decoy code in demo).
- interface: requestOtp, verifyOtp (otp-flow.ts), normaliseIndianMobile, client address resolver using TRUSTED_PROXY_HOPS
- external: AUTH_SECRET, AKHARA_AUTH_SHOW_CODE, TRUSTED_PROXY_HOPS, WHATSAPP_GATEWAY_URL, WHATSAPP_GATEWAY_TOKEN, SMS_GATEWAY_URL, SMS_GATEWAY_TOKEN
- parameterise: Phone normaliser (India +91 [6-9]\d{9} is hard-coded), message wording, limit constants in constants.ts.
- evidence: src/server/auth has 8 test files and 136 cases; e2e/auth.spec.ts. Never exercised against a real gateway.

## getfit / webauthn-passkeys  [platform]  reuse=5 maturity=4 coupling=medium effort=M
- name: Passkey (WebAuthn) registration and sign-in
- paths: src/server/auth/passkeys.ts, src/server/auth/challenges.ts, src/server/auth/webauthn-config.ts, src/server/auth/passkeys.test.ts
- summary: Platform authenticator with userVerification required, single-use challenges, a counter-must-rise check, decoy credentials for unknown numbers and a relying-party origin bound to PUBLIC_ORIGIN.
- interface: begin/finish registration and authentication in passkeys.ts; challenge store in challenges.ts
- external: @simplewebauthn/server 14.0.3, @simplewebauthn/browser 14.0.0, PUBLIC_ORIGIN
- parameterise: RP name and id, challenge store (swap in Redis or a DB table), credential table.
- evidence: passkeys.test.ts. Challenges are held in process memory, so a multi-instance deploy needs a shared store.

## getfit / session-cookie-and-device-list  [platform]  reuse=5 maturity=4 coupling=medium effort=M
- name: Opaque session tokens, hashed storage and device revoke list
- paths: src/server/auth/sessions.ts, src/server/auth/cookie.ts, src/server/auth/device.ts, src/server/auth/devices.ts, src/server/auth/context.ts, src/server/auth/demo-devices.ts, src/app/api/auth/session/route.ts, src/server/auth/sessions.test.ts, src/server/auth/devices.test.ts
- summary: Cookie akhara_session = <tenant>.<43-char token>.<hmac signature> (httpOnly, sameSite lax, Secure on https); only the SHA-256 of the token is stored; 30-day expiry with last-seen written at most once per 60 seconds; a device list with revoke at /settings/security.
- interface: createSession, resolveSession, revokeSession, cookie set/clear helpers, GET /api/auth/session
- external: AUTH_SECRET
- parameterise: Cookie name, tenant prefix, TTL and last-seen interval.
- evidence: sessions.test.ts and devices.test.ts.

## harness / loopback-service-guard  [platform]  reuse=4 maturity=5 coupling=low effort=S
- name: Loopback service guard (Host, origin, CSRF header, access token, CSP)
- paths: server/access.ts, server/http.ts, shared/api.ts
- summary: Door for a local-first service with no user accounts: loopback-only Host check, same-origin check, a custom CSRF header required on every non-GET request regardless of path case, a per-install access token (file 0600 or env, regex /^[A-Za-z0-9_-]{24,256}$/, timingSafeEqual) accepted via header or an HttpOnly SameSite=Strict cookie issued from a one-time /?token= link, plus nosniff, no-referrer, COOP and a strict CSP (default-src 'self', object-src 'none', frame-ancestors 'none'; artifact pages get their own CSP and a sandboxed iframe) and 256 KB zod-validated JSON bodies.
- interface: server/access.ts exports the token loader and checker, the cookie reader (cookieValue) and the LOOPBACK_HOSTS list; http.ts security() is the Express middleware; shared/api.ts exports API_HEADER (X-Harness-Client: desktop), ACCESS_TOKEN_HEADER (X-Harness-Token) and DEFAULT_PORT 4317.
- external: express 5.2.1, zod 3.25.76, env HARNESS_ACCESS_TOKEN, env HARNESS_API_PORT
- parameterise: Rename the X-Harness-* headers, harness-<port> cookie and HARNESS_* env prefix; pass the dev-origin allowance (Vite) in as an option; lift the CSP string into config. GOTCHAS: cookieValue() must not throw on a broken %-escape because cookies are shared across ports on localhost (a throw gave a 500 on every page); the Vite dev origin must be trusted only when running from source; the CSRF header c…
- evidence: TESTS: tests/runtime/http-hardening.test.ts, http.test.ts, security-small-fixes.test.ts, control-door-hardening.test.ts; scripts/service-auth.mjs end-to-end check. Documented in docs/ARCHITECTURE.md non-negotiables; in daily use as the desktop app's own door.

## isw / auth-authjs-staff-signin  [platform]  reuse=5 maturity=4 coupling=medium effort=M
- name: Auth.js v5 staff sign-in (no open sign-up, scanner-safe magic link)
- paths: apps/web/auth.ts, apps/web/auth.config.ts, apps/web/middleware.ts, apps/web/lib/auth-sign-in.ts, apps/web/lib/sign-in-access.ts, apps/web/lib/bootstrap-admin.ts, apps/web/app/(auth)/login, apps/web/app/api/auth, apps/club/src/lib/auth-sign-in.ts
- summary: Auth.js v5 with JWT sessions where roles are re-read from the DB on every request (revocation is immediate). Sign-in only works for emails that already have a User row. Magic link is mailed through the app's own email abstraction and opens a confirm page whose button spends the token, so mail scanners cannot burn it. Optional Google, a non-production dev-login credentials provider, and a serializable-transaction first-Super-Admin bootstrap from INITIAL_SUPER_ADMIN_EMAIL.
- interface: auth(), signIn, signOut, handlers from auth.ts; middleware matcher; sign-in-access policy function (who may sign in); bootstrap-admin first-user promotion; User/Account/Session/VerificationToken Prisma models.
- external: next-auth 5.0.0-beta.32, @auth/prisma-adapter 2.11.3, AUTH_SECRET, AUTH_URL, NEXTAUTH_URL (e2e), GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, INITIAL_SUPER_ADMIN_EMAIL, AUTH_ALLOW_DEV_LOGIN, DEV_LOGIN_PASSCODE, DISABLE_AUTH, EMAIL_PROVIDER
- parameterise: Replace the email abstraction import with the Foundry mail module; make the allowed-sign-in policy a config hook (role grant or invitation row); move the DISABLE_AUTH bypass behind a single preflight-checked flag or delete it; drop the Club-specific duplicate.
- evidence: bootstrap-super-admin.spec.ts, admin-super-admin-guards.spec.ts, the web-signin and club-signin Playwright projects (playwright.signin.config.ts), club e2e signin-link.spec.ts and login.spec.ts; guard rules and lessons documented in docs/runbook.md and docs/launch-hardening-rules.md. Not exercised …

## nitksaa / magic-link-auth-sessions  [platform]  reuse=5 maturity=4 coupling=low effort=M
- name: Passwordless magic-link login with DB-backed sessions
- paths: src/lib/auth/magic-link.ts, src/lib/auth/session.ts, src/lib/auth/errors.ts, src/lib/tokens.ts, src/server/actions/auth.ts, src/app/(auth)/, src/middleware.ts, src/db/schema/org.ts
- summary: 256-bit single-use link token (SHA-256 at rest, 15 min TTL, atomic UPDATE...RETURNING consume), DB-count rate limits (5 per email per 15 min, 20 per IP per hour), no user enumeration, 30-day revocable session rows with httpOnly sameSite=lax cookie, open-redirect-safe returnTo, dev-link shown on screen only when EMAIL_DRIVER=local and not production. There is no password column anywhere.
- interface: requestMagicLink(email, ip), consumeMagicLink(token), createSession/destroySession, getCurrentUser(), requireUser(), requirePermission(p), requireScopedUser(p), AuthError(kind, reason), sanitiseReturnTo(), requirePageAccess(). Routes: /login, /login/sent, /login/link-expired, /verify (route handler).
- external: EMAIL_DRIVER, APP_URL, TRUSTED_PROXY_HOPS, cookie nitkaa_session, cookie nitkaa_dev_link
- parameterise: Rename cookies and copy strings; swap app_user shape; the email template lives in src/lib/email/templates/auth.ts. Middleware only checks cookie presence (convenience), the DB is the authority.
- evidence: tests/unit/auth (6 files), tests/e2e/security/authorization.spec.ts (17 checks on a production build) and tokens.spec.ts; AUDIT-2 hardening applied.

## picasso / session-auth-stepup  [platform]  reuse=5 maturity=4 coupling=medium effort=M
- name: Custom session auth with step-up and revoke-all
- paths: src/lib/auth/session.ts, src/lib/auth/context.ts, src/lib/auth/errors.ts, src/lib/auth/db.ts, src/lib/auth/index.ts, src/server/actions/session.ts, src/lib/crypto/password.ts, src/lib/crypto/hash.ts, src/app/(app)/layout.tsx
- summary: No auth library. Opaque 256-bit session token in the cd_session cookie (httpOnly, sameSite lax, secure in production, 30-day TTL); only the SHA-256 digest is stored in sessions ...
- interface: getActor(), requireActor(), actorFromSession, actorTenantContext(actor), assertBrandAccess(actor, brandId), assertAssetVisible ...
- external: node:crypto (scrypt, randomBytes, timingSafeEqual), next/headers cookies, AUTH_SECRET, NEXT_PUBLIC_APP_URL
- parameterise: Cookie name, TTLs and step-up window to config; users/memberships/sessions tables are generic ...
- evidence: tests/unit/security/{session,password,rbac}.test.ts; DB-backed session tests; e2e login walkthrough in tests/e2e/fixtures.ts ...

## tcktng / phone-otp-session-auth  [platform]  reuse=5 maturity=4 coupling=medium effort=M
- name: Phone OTP sign-in with server session cookie
- paths: src/lib/auth.ts, src/lib/firebase-admin.ts, src/lib/firebase.ts, src/app/api/auth/sync/route.ts, src/app/api/auth/dummy-login/route.ts, src/app/api/auth/make-admin/route.ts, src/app/(auth)/, src/middleware.ts, src/lib/gated-paths.ts
- summary: Firebase phone-OTP sign-in exchanged for a 7-day httpOnly server session cookie, with a gated demo mode, suspension checks on every request and a pure edge-safe path gate for the middleware.
- interface: auth.ts: SESSION_COOKIE='__session', SESSION_MAX_AGE_SECONDS (7 days), normalizePhone, signInPhoneFromClaims (phone only from the VERIFIED token claim, exactly +91 and 10 digits), isPlaceholderUid, sessionCookieOptions, getSession, getSessionUser, requireUser (more: platform.md)
- external: firebase 11.10.0, firebase-admin 13.10.0, NEXT_PUBLIC_FIREBASE_API_KEY, NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN, NEXT_PUBLIC_FIREBASE_PROJECT_ID, NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET, NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID, NEXT_PUBLIC_FIREBASE_APP_ID, FIREBASE_SERVICE_ACCOUNT_KEY
- parameterise: The +91 / 10-digit rule in signInPhoneFromClaims and normalizePhone (make the country rule a config) (more: platform.md)
- evidence: Suites test-auth-sync, test-middleware-gates, test-admin-power, test-admin-user-revoke (more: platform.md)

## vep / session-cookie-auth  [platform]  reuse=5 maturity=4 coupling=low effort=S
- name: Signed stateless session cookie with fail-closed dev-identity gate
- paths: apps/api/src/modules/identity/session.ts, apps/api/test/session-auth.test.ts
- summary: HMAC-SHA256 signed cookie token base64url(subject/expiry/nonce).sig, 12h TTL, HttpOnly, SameSite=Lax, Secure in production, plus trustsSsoHeader() which refuses the dev-only x-sso-subject identity header in production. Born from an incident where one curl read a counsellor distress queue because the header was honoured on the public internet.
- interface: mintSession(subject), readSession(cookieHeader), sessionCookie(token), clearSessionCookie(), readCookie(header,name), trustsSsoHeader(), SESSION_COOKIE constant
- external: node:crypto, env SESSION_SECRET, env TRUST_SSO_HEADER, env NODE_ENV
- parameterise: Cookie name and TTL; read the secret lazily instead of at module import; add key id for rotation and a server-side revocation list; subject is the only payload, swap for your user id; add a CSRF token if cross-site form posts are ever allowed (today only SameSite=Lax protects).
- evidence: session-auth.test.ts trust-boundary tests; readiness blocker sso_header_trusted; documented incident in code comments and docs/deploy-railway.md

## cohost / capability-token-link-portals  [platform]  reuse=4 maturity=4 coupling=high effort=M
- name: Capability-token link portals (cleaner, guest, invite, calendar export)
- paths: lib/guest-access.ts, lib/cleaning/schedule.ts, lib/cleaning/assign.ts, lib/guest/stay-phase.ts, app/cleaner/[token], app/api/cleaner, app/api/guest-portal, app/stay, app/invite, app/api/ical
- summary: Public, login-free pages protected only by an unguessable uuid token in the URL: cleaning_jobs.portal_token, bookings.guest_portal_token, properties.ical_token, property_staff.invite_token. Companion rules: expire links (cleaner links 30 days after scheduled_for), rotate the token when a cleaner is unassigned (shouldRotatePortalToken), gate secrets (door code, wifi) by stay state through staySecretsState, noindex token pages, rate limit lookups.
- interface: staySecretsState, canRevealStaySecrets, redactGuide, isCleanerLinkExpired, shouldRotatePortalToken, stayPhase.
- external: 
- parameterise: Token columns, TTL, the secrets list, phase definitions.
- evidence: Tests: guest-access, guest-stay-phase, cleaning-schedule, cleaning-link-rotation, cleaning-closed-job.

## content-machine / oauth-connect-engine  [platform]  reuse=4 maturity=4 coupling=medium effort=L
- name: OAuth connect engine with token refresh and account chooser
- paths: tools/lib_oauth.py, tools/lib_direct_auth.py, tools/api_oauth.py, dashboard/src/pages/brands/OAuthCallback.jsx, dashboard/src/lib/oauthReturn.js, tools/fake_oauth.py
- summary: One fixed callback (/oauth/callback) for every network, with state stored hashed in oauth_pending (15-minute TTL, survives restart), adapters for Google, Meta, X (PKCE), LinkedIn and LinkedIn Page, an account/page chooser, capabilities derived from the scopes actually granted, revoke on disconnect, token refresh under a per-channel lock that persists a rotated refresh token before use, NeedsReconnect signalling, and a channel_identity fingerprint so a reconnect keeps the Live switch.
- interface: GET /oauth/callback (outside /api, sign-in enforced by AuthGate), connect/start endpoints in api_oauth.py, lib_direct_auth.expiry_view and refresh helpers.
- external: env: LINKEDIN_CLIENT_ID, LINKEDIN_CLIENT_SECRET, LINKEDIN_CMA_CLIENT_ID, LINKEDIN_CMA_CLIENT_SECRET, X_CLIENT_ID, X_CLIENT_SECRET, META_APP_ID, META_APP_SECRET, META_LOGIN_CONFIG_ID, META_GRAPH_VERSION, YOUTUBE_CLIENT_ID, YOUTUBE_CLIENT_SECRET, PUBLIC_BASE_URL
- parameterise: Provider adapter table and scope sets; the channels table shape; the post-connect landing route.
- evidence: Tests: test_oauth_flow, test_oauth_redirect_safety, test_direct_auth, test_channel_identity, test_connect_status, test_ui_connect, with fake_oauth/fake_google/fake_meta/fake_x/fake_linkedin. Gotchas: OAuth state held in memory was lost on restart; X refresh tokens raced; Google apps in 'Testing' ex…

## evntx / magic-link-external-party-access  [platform]  reuse=4 maturity=4 coupling=medium effort=M
- name: Single-purpose magic links for external parties with scoped portal actor
- paths: packages/core/src/identity/access.ts, packages/core/src/portal/links.ts, packages/db/sql/070_portal_functions.sql, apps/web/src/server/trpc.ts
- summary: Token stored as SHA-256 only, default 14-day TTL, single-use for decisions but viewable until expiry, bound to one document or event
- interface: identity/access.ts: issueMagicLink, resolveMagicLink, redeemMagicLink, revokeMagicLink, userActorFor
- external: notify module for delivery, env: APP_URL (link base)
- parameterise: Link scope vocabulary, TTL, which actions are single-use, copy for the email template.
- evidence: docs/modules/portal.md and auth.md; portal.test.ts and access.test.ts

## evntx / auth-screens  [experience]  reuse=4 maturity=4 coupling=medium effort=M
- name: Authentication screens
- paths: apps/web/src/app/login, apps/web/src/app/ops/login
- summary: Split-screen login (brand statement, five-node chain track and numbered claims on the left, form on the right), email OTP code form with auto-submit, passkey button, MFA enrol and verify pages, mobile single column.
- interface: login/layout.tsx, LoginForm, CodeForm, passkey.ts
- external: @simplewebauthn/browser, input-otp
- parameterise: Copy, claims, chain track; errors should adopt FormMessage.
- evidence: auth.spec.ts e2e and axe check; screenshots shots/05 and shots/06.

## getfit / owner-setup-key-bootstrap  [platform]  reuse=4 maturity=4 coupling=low effort=S
- name: First-owner bootstrap via one-time setup key
- paths: src/server/auth/setup-key.ts, src/server/auth/setup-key.test.ts
- summary: A key of at least 24 characters in AKHARA_OWNER_SETUP_KEY, entered at /signin?setup=1, creates the first owner once; use is audited by a keyed fingerprint and the key never appears in logs.
- interface: setup-key.ts verify/consume functions
- external: AKHARA_OWNER_SETUP_KEY
- parameterise: Env var name and the object created.
- evidence: setup-key.test.ts; e2e/auth.spec.ts starts a dedicated server for it because the once-only state is in memory.

## getfit / signed-link-access  [platform]  reuse=4 maturity=4 coupling=medium effort=M
- name: Signed-token public surfaces (member portal, kiosk, poster check-in)
- paths: src/lib/kiosk-token.ts, src/lib/staff-session.ts, src/server/portal.ts, src/server/kiosk.ts, src/modules/access/posterCheckin.ts, src/components/portal/link-origin.ts, src/components/portal/link-request.ts, src/lib/staff-session.test.ts, src/modules/access/posterCheckin.test.ts, src/components/portal/link-origin.test.ts
- summary: /m/<token> is an HMAC of the member id with per-call re-verification and no login; /kiosk/<token> carries a signed device id (payload kiosk:<id>) with its hash stored; poster check-in uses a different purpose string (kiosk-poster:<id>) and answers only 'Checked in' or 'see the desk'. Links are built from PUBLIC_ORIGIN, never the request Host header.
- interface: token mint/verify per purpose string; portal.ts and kiosk.ts resolvers
- external: PORTAL_LINK_SECRET, KIOSK_LINK_SECRET, PUBLIC_ORIGIN
- parameterise: Purpose strings, token payload and what the portal exposes.
- evidence: Unit tests listed; e2e/portal.spec.ts and e2e/door-and-portal-2.spec.ts.

## gmblr / operator-bearer-token-guard  [platform]  reuse=4 maturity=4 coupling=low effort=S
- name: Shared-secret operator bearer guard with pre-body refusal
- paths: api/app.py, scripts/import_meeting.py, .env.example
- summary: Write routes under /operator/ require 'Authorization: Bearer <OPERATOR_TOKEN>', compared with hmac.compare_digest in middleware before any body is read and again in a dependency; the app refuses to start with a token under 16 characters, an unset token disables writes (503 OPERATOR_ACCESS_NOT_CONFIGURED), chunked or length-less writes get 411 and bodies over 1 MiB get 413. CLI clients read the token only from OPERATOR_TOKEN.
- interface: Header Authorization: Bearer <token>; create_app(operator_token=...); routes prefixed /operator/
- external: env: OPERATOR_TOKEN
- parameterise: Make the path prefix, minimum length and body limit configuration; replace with real user auth and roles (FR12 requires role-based operator access) before any multi-operator or public use.
- evidence: Tests for 401/503/411/413 and short-token refusal; documented operator-only exposure (API has no public domain, proxy never forwards writes); explicitly 'an initial operator boundary, not the final role-based user system'.

## harness / scoped-api-keys-and-grants  [platform]  reuse=4 maturity=4 coupling=medium effort=M
- name: Scoped API keys with grants, caps, expiry and a human-only decision matrix
- paths: server/control/tokens.ts, server/control/store.ts, server/brain/control.ts, server/control/schemas.ts
- summary: Remote-control keys shaped hct_<6-char id>_<43 base64url>, stored only as SHA-256 hashes and shown once. Each key carries scopes and grants (approve_paid, approve_publish, see_sensitive, edit_files, schedule, accept_memory, pair_phone) with spend caps and expiry; rotation grace 10 minutes, default expiry 90 days, at most 20 keys; a legacy hmcp_ MCP key is registered as tok_legacy. Pure decision functions (judgeAnswer, clampSubmit) refuse choices that only a human may make, so a key cannot approve paid overflow or raise its own cost policy.
- interface: Token store API (create, rotate, revoke, verify by hash), grant names as a string-literal union in shared/api.ts, and the pure brain/control.ts gate functions that take (key, request) and return allow/deny with a reason.
- external: node:crypto, env HARNESS_MCP_TOKEN (legacy key)
- parameterise: Replace the grant list with the new app's privileged actions; keep hashing, one-time display, rotation grace and the human-only matrix. GOTCHAS: a policy bypass existed where submit_job accepted 'paid API is fine up to $500' text via costPolicy: o.costPolicy ?? intent.costPolicy (jobs.ts:512), so any free text a key can send must be clamped, not trusted; the matrix lives in a pure function precis…
- evidence: TESTS: tests/runtime/control-tokens.test.ts, control-legacy.test.ts, api-restricted-keys.test.ts, control-private-jobs.test.ts, tests/brain/control.test.ts. ADRs and docs/specs/mcp-api-both-ways.md and hermes-control.md explain the design.

## isw / signed-token-links  [platform]  reuse=4 maturity=4 coupling=low effort=S
- name: Signed, expiring no-login links (HMAC) and unguessable tokens
- paths: apps/web/lib/qr.ts, apps/web/lib/signing-secret.ts, apps/web/lib/survey-tokens.ts, apps/web/lib/investor-portal.ts, apps/web/lib/exec-share-rules.ts, apps/web/lib/exhibitor-live-link.ts, apps/web/lib/comms/unsubscribe.ts, apps/club/src/lib/card-link.ts, apps/club/src/lib/signing-secret.ts
- summary: No-login access for badges, agendas, recaps, surveys, investor and sponsor portals, exhibitor live views, member cards and unsubscribe. Tokens are 128-bit hex (qrToken, personalPortalToken) or an HMAC wrapper with sig and exp using PORTAL_LINK_SIGNING_SECRET. usableSigningSecret() treats a placeholder or a secret shorter than 32 characters as NOT SET in production, which stops links being signed and refuses marketing email. Staff can revoke investor links.
- interface: generateQrToken(), generatePersonalPortalToken(), signPortalUrl(url, token, opts), verifyPortalLink(...) returning valid, invalid or expired, portalLinkExpiry(), usableSigningSecret(value, env), signUnsubscribeToken/verifyUnsubscribeToken/unsubscribeUrl(personId), renderQrSvg(text).
- external: PORTAL_LINK_SIGNING_SECRET, APP_BASE_URL
- parameterise: One generic sign/verify pair with a purpose string baked into the MAC (domain separation) to replace the per-feature copies.
- evidence: Exercised through badge, agenda, survey, exec and investor specs in apps/web/e2e and the member-card spec in apps/club/e2e; authz-page-guards.spec.ts keeps token-gated pages on a reviewed list. No dedicated unit spec confirmed.

## nitksaa / scoped-access-token-store  [platform]  reuse=4 maturity=4 coupling=medium effort=M
- name: Purpose-scoped login-free token store (prefill, info-request, batch-rep, unsubscribe)
- paths: src/lib/tokens.ts, src/db/schema/content.ts, src/lib/submissions/prefill-token.ts, src/lib/submissions/info-token.ts, src/lib/submissions/info-request.ts, src/lib/outreach/unsubscribe.ts, src/app/b/, src/app/(public)/s/, src/app/(public)/unsubscribe/
- summary: One access_token table (purpose enum, SHA-256 token_hash, subject_id, jsonb payload, expires_at, consumed_at, max_uses, use_count, revoked_at) backs four different link types with different lifetimes: reusable 180-day prefill link, single-use 30-day info request, 180-day batch-rep link, and a never-expiring never-consumed unsubscribe link. Raw token is never persisted or logged; comparison via timingSafeEqual.
- interface: generateToken(), hashToken(), safeEqual(), TOKEN_TTL, expiryFor(purpose); issue/verify/consume helpers per purpose.
- external: APP_URL
- parameterise: Replace the purpose enum values; keep the table. The file-serving route (src/app/api/files) accepts a submission-scoped token as an alternative to a session, a pattern worth copying.
- evidence: tests/e2e/security/tokens.spec.ts, tests/unit/public (11 files), tests/unit/submissions (9 files).

## picasso / share-links-external-review  [platform]  reuse=4 maturity=4 coupling=medium effort=M
- name: Tokenised share links for external reviewers
- paths: src/lib/delivery/share.ts, src/lib/auth/context.ts, src/lib/db/schema/tenancy.ts
- summary: 256-bit share token stored only as a digest in share_links. getShareActor turns a token into an external_reviewer actor scoped to an explicit asset list (an empty list shares nothing) ...
- interface: createShareLink(input), resolveShareLink(token) -> ShareLinkContext, revokeShareLink, loadShareView(...), SHARE_VIEW_FORBIDDEN_KEYS ...
- external: share_links table, rbac external_reviewer role
- parameterise: Scope (asset ids today) to a generic resource list; expiry and password options.
- evidence: tests/unit/compliance/share-link.test.ts, tests/unit/security/share-object-access.test.ts; e2e surfaces.

## vep / consent-ledger-guardian  [platform]  reuse=4 maturity=4 coupling=medium effort=M
- name: Per-purpose consent ledger with guardian verification and live checks
- paths: apps/api/src/modules/consent/service.ts, packages/db/src/schema/identity.ts, apps/api/src/modules/identity/service.ts, apps/api/test/consent.test.ts, apps/api/test/guardian-consent.test.ts
- summary: consent_records per purpose with revoked_at, guardian_links with verified_at and verification_method, a rule that a child can only be consented by a verified guardian, hasConsent() checked live on every path (not cached), consent.revoked event, and an age-transition job (runAgeTransitionJob) that flips is_child.
- interface: grantConsent, revokeConsent, hasConsent, deriveIsChild(dob, at), runAgeTransitionJob(db, clock); POST /api/consent, GET /api/me/consents
- external: env INSTITUTION_TIMEZONE
- parameterise: Purpose list, age of majority (18 hard-coded, DPDP), guardian verification methods, regulation-specific wording.
- evidence: consent.test.ts and guardian-consent.test.ts; consent enforced inside notify() and the AI turn path

## web-dashboard / managed-users-fail-closed-store  [platform]  reuse=4 maturity=4 coupling=medium effort=M
- name: Managed users file that fails closed
- paths: src/users.js
- summary: A users.json (mode 0600) of limited-role accounts with a username and password policy, generated passwords, per-user session cap and disable/reset/delete that end sessions at once. A damaged file is treated as an error that blocks sign-in and writes instead of being quarantined and defaulted.
- interface: POLICY, status, list, get, findActive, authenticate, create, setDisplayName, setDisabled, resetPassword, changeOwnPassword, remove, noteLogin, generatePassword, checkUsername, checkPassword
- external: DATA_DIR, store.enqueueWrite and store.atomicRewrite (shared write queue), secrets.js
- parameterise: Only one non-admin role (seo) exists; generalise to a roles column and add email. Policy numbers (username 3-32 chars [a-z0-9._-], password 10-256 with common-password check, 50 users, 20 sessions per user) are constants in POLICY.
- evidence: One smoke title names fail-closed; the SEO route-walk and login tests exercise the rest.

## clinicos / jwt-local-auth-backend  [platform]  reuse=5 maturity=3 coupling=low effort=M
- name: JWT local email/password auth (backend)
- paths: backend/src/routes/auth.js, backend/src/middleware/auth.js
- summary: bcrypt login issuing a 7-day HS256 JWT; authenticate middleware re-queries user and tenant every request so deactivation is instant; separate superadmin token; login rate limiter.
- interface: POST /api/auth/login, POST /api/auth/register-tenant (open), POST /api/auth/register-user, GET /api/auth/me, GET /api/auth/users; authenticate sets req.user and req.tenant.
- external: bcryptjs, jsonwebtoken, express-rate-limit, env JWT_SECRET
- parameterise: Token TTL and claims, role list, make tenancy optional, add refresh tokens, password reset, MFA, and disambiguate login when emails are unique only per tenant.
- evidence: Production on Railway; indirect coverage by scratch/test-e2e.js; no middleware unit tests; no refresh, reset, MFA or revocation.

## clinicos / react-auth-context-protected-routes  [platform]  reuse=5 maturity=3 coupling=low effort=S
- name: React AuthContext and ProtectedRoute
- paths: frontend/src/contexts/AuthContext.jsx, frontend/src/components/ProtectedRoute.jsx
- summary: Auth provider with localStorage token, axios interceptor integration and role-gated route wrapper.
- interface: AuthContext (user, tenant, login, logout), ProtectedRoute with allowed roles.
- external: react-router-dom, axios
- parameterise: Token storage (cookie versus localStorage), role names, redirect targets, replace hard redirect with router navigation.
- evidence: Used across the whole app in production; no tests; 401 interceptor hard-redirects even on failed login.

## ecom / email-token-flows  [platform]  reuse=5 maturity=3 coupling=low effort=M
- name: Email verification and password reset single-use token flows
- paths: db.py:200-241, db.py:620-662, app.py:195-237, templates/forgot_password.html, templates/reset_password.html
- summary: secrets.token_urlsafe(32) tokens in two tables with 24 h (verify) and 1 h (reset) expiry, enumeration-safe forgot-password, one active reset token per user, verification that atomically grants signup credits exactly once.
- interface: create_verification_token, verify_email_token, create_password_reset_token, verify_password_reset_token, reset_password; routes /verify-email/<token>, /forgot-password, /reset-password/<token>; email_utils.send_verification_email/send_password_reset_email
- external: secrets, env: RESEND_API_KEY (optional; without it signup is instant)
- parameterise: TTLs, merge into one auth_tokens(kind, token_hash, user_id, expires_at, used_at) table, hash tokens at rest, fixed BASE_URL instead of request.host_url, what verification unlocks
- evidence: No tests. Author comments record: do not block signup if email fails, always show 'sent' to avoid enumeration, grant credits only after verification (anti-abuse). Double-click safe via UPDATE ... WHERE email_verified = FALSE.

## ecom / api-key-bearer-auth  [platform]  reuse=5 maturity=3 coupling=low effort=S
- name: Hashed API keys with Bearer decorator and plan gating
- paths: db.py:566-617, app.py:656-692, app.py:695-742
- summary: Generates shq_ + token_urlsafe(32) keys, stores only SHA-256 plus a 12-char display prefix, supports name/revoke/last_used_at, and a Bearer decorator that resolves the user then gates on plan api_access with a 402 and upgrade_url.
- interface: create_api_key(user_id, name) -> raw key shown once; get_api_keys; revoke_api_key(user_id, key_id); user_for_api_key(raw) -> user_id/None; @api_key_required injects user_id; routes POST /api/keys, DELETE /api/keys/<id>, GET /api/v1/usage
- external: hashlib, secrets
- parameterise: Key prefix (brand), plan gate predicate, scopes, expiry, per-key rate limit and usage metering (none today)
- evidence: No tests; used by the public REST API v1. Good pattern: hash-only storage, show-once, last_used stamp.

## expenseflow / telegram-access-gatekeeper  [platform]  reuse=4 maturity=3 coupling=medium effort=M
- name: Telegram access gatekeeper with boss-approved access requests
- paths: bot/handlers/auth_check.py, tools/user_crud.py
- summary: authorized_only decorator plus an access_requests flow: unregistered Telegram users get a Request Access button, the approver gets Approve as Employee / Approve as Accounts / Reject buttons, and the boss id is pre-approved so the system cannot lock itself out.
- interface: check_user_authorized(update, context) -> bool; authorized_only(handler); handle_auth_callback(update, context) -> bool handling request_access, auth_approve:{tid}:{role}, auth_reject:{tid}; tools.user_crud upsert_user/get_user/get_role/list_users/update_user_role/delete_user/_resolve_role. auth_check.py lines 22-139, 141-291, 294-302.
- external: sqlite3, python-telegram-bot, env: BOSS_TELEGRAM_ID, ACCOUNTS_CHAT_ID, DATABASE_PATH
- parameterise: Role list and approver buttons from config; approver ids as a list from settings instead of one id read at import; message copy; unblock path for rejected users; escape user names in messages; include access_requests in backups.
- evidence: Used on every handler in the live bot; progress.md records the gatekeeping feature; no tests. Rejected users are blocked until a manual DB edit.

## expenseflow / telegram-access-request-gate-ux  [experience]  reuse=4 maturity=3 coupling=medium effort=M
- name: Access request gate with admin role-approval card
- paths: bot/handlers/auth_check.py:22-138, bot/handlers/auth_check.py:141-291
- summary: Unregistered user sees Access Restricted with a Request Access button; admin receives a New Access Request card with stacked buttons (approve as employee, approve as accounts, reject and block); user gets pending, declined and granted messages; single-use 5-minute dashboard login link generated by button or /login. Cross-lens with the platform survey.
- interface: authorized_only decorator, check_user_authorized, handle_auth_callback; callback data request_access, auth_approve:{id}:{role}, auth_reject:{id}, approve_login:{token}, generate_login
- external: python-telegram-bot 21.x, SQLite tables access_requests and pending_logins
- parameterise: Role list and admin id from config, copy via locale file, storage adapter, notification channel abstraction.
- evidence: Shipped in production per progress.md (Dynamic Gatekeeping for Unregistered Users). Copy exists for every state; no tests.

## harness / phone-remote-signed-requests  [platform]  reuse=3 maturity=4 coupling=medium effort=M
- name: Phone remote: QR pairing and HMAC-signed LAN requests
- paths: server/remote.ts, server/remoteCrypto.ts, server/remotePage.ts
- summary: A separate LAN server (default port 47821) for a phone browser. Pairing by QR with an HMAC proof, a masked per-device secret, every request signed (HMAC over method, path, time and body hash) and accepted only within +/-5 minutes and never twice, at most 10 devices, ntfy push for notifications.
- interface: remoteCrypto.ts holds the signing and verify primitives (pure); remote.ts owns pairing state and the HTTP server; remotePage.ts is the served single-page client.
- external: node:crypto, ntfy.sh (default push server), env HARNESS_URL
- parameterise: Swap the routes served to the phone; keep remoteCrypto.ts as is. GOTCHAS: replay protection needs a seen-nonce store sized to the +/-5 min window; the LAN server must stay a separate listener from the loopback door.
- evidence: TESTS: tests/runtime/remote.test.ts, remote-hardening.test.ts, control-phone.test.ts.

## mrko / api-key-auth  [platform]  reuse=4 maturity=3 coupling=low effort=S
- name: Scoped API keys (hashed, revocable) with v1 REST guard
- paths: agency-os/src/lib/api-key-auth.ts, agency-os/src/app/api/portfolio/api-keys/route.ts, agency-os/src/app/api/portfolio/api-keys/[id]/route.ts, agency-os/src/app/api/v1/portfolio, agency-os/src/app/(dashboard)/dashboard/portfolio/api-keys/page.tsx
- summary: pk_ + 32 random bytes hex, SHA-256 hash stored with 10-char prefix, scope read<write<admin, revoked_at, async last_used_at; raw key shown once; Bearer validation helper and CORS headers.
- interface: generateApiKey() -> {raw,hash,prefix}; validateApiKey(req, 'read'/'write'/'admin') -> {ok,scope}/{ok:false,status,error}; corsHeaders().
- external: pg, node crypto, table api_keys
- parameterise: Key prefix, table name, scope list, CORS origin allowlist instead of *, per-key rate limit and expiry.
- evidence: Read in full (57 lines); used by 5 v1 routes; no tests.

## vep / named-operator-admin-keys  [platform]  reuse=4 maturity=3 coupling=low effort=S
- name: Named operator admin keys with break-glass shared key
- paths: apps/api/src/modules/identity/service.ts, apps/api/src/app.ts, apps/api/test/admin-auth.test.ts
- summary: Admin API access by x-admin-key. Named operators come from ADMIN_OPERATORS=Name:key,Name:key (keys under 16 chars ignored, timingSafeEqual compare) so the audit log names a person; the shared ADMIN_PORTAL_KEY stays as break-glass. Each operator maps to a deterministic user row operator:<name>.
- interface: parseOperators(raw), ensureOperatorUser(db,name), ensureSuperadminUser(db), resolvePrincipal(db,ssoSubject); principal resolution order in the app.ts preHandler: admin key, session cookie, trusted dev header
- external: env ADMIN_OPERATORS, env ADMIN_PORTAL_KEY
- parameterise: Replace header-key admin with a login that exchanges credentials for a session; add attempt throttling (none today); store only key hashes; make the granted role configurable.
- evidence: admin-auth.test.ts; deploy doc explains why named keys replaced the single shared key (audit log could only say Superadmin). Weakness: web admin page keeps the key in browser sessionStorage and sends it on every call.

## cc / authjs-v5-session-auth  [platform]  reuse=5 maturity=2 coupling=low effort=M
- name: Auth.js v5 session auth (Google + demo credentials, JWT)
- paths: agencyos/src/lib/auth.ts, agencyos/src/app/api/auth/[...nextauth]/route.ts, agencyos/src/app/login/page.tsx, agencyos/src/app/(dashboard)/layout.tsx, agencyos/src/app/page.tsx, agencyos/src/components/providers.tsx
- summary: Auth.js v5 (next-auth 5.0.0-beta.30) config exporting {handlers, signIn, signOut, auth}: Google OAuth (prompt=consent, access_type=offline), a Credentials 'demo' provider, JWT sessions (30 days), trustHost for Vercel, same-origin redirect callback, custom /login page with error-code mapping, server-layout guard that redirect()s unauthenticated users, session type augmentation (id, role).
- interface: server: `const session = await auth()`; route file re-exports `handlers` (GET, POST); client: <SessionProvider>, signIn('google'/'demo', {callbackUrl}), signOut({callbackUrl}); login page maps ?error=Configuration/AccessDenied/Verification
- external: next-auth 5.0.0-beta.30 (@auth/core 0.41.1), @auth/prisma-adapter 2.11.1 (installed, NOT wired), env: AUTH_SECRET or NEXTAUTH_SECRET, NEXTAUTH_URL, GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET
- parameterise: Gate the demo provider behind an explicit env flag and remove the literal secret fallback (throw at boot if no secret in production); load role from the DB (PrismaAdapter or jwt-callback lookup) instead of constant; email/domain allow-list; provider list and brand copy from config; typed role enum shared with RBAC
- evidence: Verified on a local production build with no auth env vars: demo login succeeds (302) and /api/auth/session returns a session; used by 7 authenticated route files and the dashboard layout

## ecom / flask-session-auth  [platform]  reuse=5 maturity=2 coupling=medium effort=M
- name: Flask username/password session auth with signup credit grant
- paths: app.py:76-90, app.py:140-243, app.py:246-270, db.py:160-198, templates/login.html, templates/register.html
- summary: Username + email + password signup/login/logout on Flask signed-cookie sessions with login_required and current_user; signup grants 20 credits immediately or, when email is configured, only after email verification. Lacks CSRF, rate limits and cookie hardening.
- interface: login_required(f), current_user(), routes /login /register /logout; db.get_user_by_username/get_user_by_id/create_user(username, password_hash, email, grant_credits); generate_password_hash/check_password_hash
- external: flask, werkzeug, env: SECRET_KEY
- parameterise: Login identifier, password policy (6 chars today), signup grant amount, post-login redirect, move credits/stripe columns out of users, fail closed without SECRET_KEY, add CSRF + cookie flags + login rate limit, make logout POST
- evidence: No tests. Used by every route in app.py. Known gaps: random SECRET_KEY fallback, login ignores email_verified, register enumerates usernames, no CSRF/rate limits.

## expenseflow / telegram-dashboard-login  [platform]  reuse=5 maturity=2 coupling=low effort=M
- name: Passwordless Telegram-to-web dashboard login
- paths: app.py, bot/handlers/auth_check.py, tools/db_init.py, dashboard/index.html
- summary: Three login routes from a Telegram identity to a web session: /login deep link with a 5-minute single-use token, username request with an Approve button in Telegram and browser polling, and a legacy telegram_id route. Contains two verified unauthenticated bypasses and must be rebuilt, not copied.
- interface: POST /api/auth/request-link {username} -> {success, token}; POST /api/auth/poll {token}; POST /api/auth/token {token}; legacy POST /api/auth {telegram_id}; bot /login, callbacks generate_login and approve_login:{token}; client checkAuth, requestTelegramLogin, startPolling (2 s), sessionStorage key user. app.py lines 131-318; auth_check.py lines 151-214, 305-345; dashboard lines 925-1058.
- external: sqlite3 tables pending_logins, sessions, python-telegram-bot inline buttons, env: WEBAPP_URL, DATABASE_PATH
- parameterise: Delivery channel abstraction (Telegram now, email or WhatsApp later); TTLs (5 min link, 24 h session); secrets.token_urlsafe; hash tokens at rest; single exchange endpoint requiring approved=1; separate poll handle from approval secret; rate limits and pruning; remove the legacy endpoint.
- evidence: Used by the live dashboard; no tests; verified by code reading that POST /api/auth issues a session with no proof and /api/auth/token ignores the approved flag.

## legalflow / fastapi-jwt-session  [platform]  reuse=5 maturity=2 coupling=low effort=S
- name: FastAPI JWT session + current-user dependency
- paths: auth.py (create_access_token L47-53, decode_token L56-60), main.py (get_current_user L41-51)
- summary: HS256 JWT {sub, role, exp} (30 days) via python-jose. get_current_user parses the Bearer header, decodes, reloads the User row on every request and rejects inactive users, so deactivation is instant revocation; the role claim is not trusted, the DB role is. Gotchas: SECRET_KEY falls back to the literal 'dev-insecure-key-change-this' and the app boots silently with it. render.yaml generates JWT_SECRET but the code reads SECRET_KEY, so the generated secret is never used and a Render deploy would run on the insecure default. ALGORITHM and ACCESS_TOKEN_EXPIRE_MINUTES in .env.example are dead; exp…
- interface: create_access_token(user_id, role) -> str; decode_token(token) -> dict / None; get_current_user(authorization: Header, db) -> User
- external: env: SECRET_KEY (render.yaml uses JWT_SECRET), python-jose[cryptography]
- parameterise: Fail-fast on missing/default secret; configurable algorithm and TTL; access+refresh pair; swap lib to PyJWT; cookie or header transport.
- evidence: Exercised in local dev only; no tests.

## mrko / nextauth-credentials-owner-employee  [platform]  reuse=5 maturity=2 coupling=medium effort=M
- name: NextAuth v5 credentials login (env owner + DB employees)
- paths: agency-os/src/auth.ts, agency-os/src/lib/auth.ts, agency-os/src/middleware.ts, agency-os/src/app/api/auth/[...nextauth]/route.ts, agency-os/src/app/login/page.tsx, agency-os/src/app/providers.tsx
- summary: Credentials provider with JWT sessions; owner comes from ADMIN_* env, employees from portfolio_users with bcrypt; role and id copied into token and session; middleware redirects /dashboard and /api/notion to /login with callbackUrl.
- interface: src/auth.ts exports handlers, auth, signIn, signOut; session.user.role and id; middleware matcher ["/dashboard/:path*","/api/notion/:path*"].
- external: next-auth@5.0.0-beta.31, bcryptjs, pg, NEXTAUTH_SECRET, NEXTAUTH_URL, ADMIN_EMAIL, ADMIN_PASSWORD, ADMIN_NAME, DATABASE_URL
- parameterise: Hash the owner password; add next-auth type augmentation; make role list and user table configurable; protect /api/* by default with a public-route allowlist; add login rate limit and constant-time compare.
- evidence: In daily use by the owner (code read, not executed); no tests; plain === owner password compare, no lockout, role never revalidated, matcher leaves most /api routes open.

## content-machine / cm-auth-signin-gate  [experience]  reuse=3 maturity=3 coupling=medium effort=S
- name: Shared-password sign-in gate
- paths: dashboard/src/app/Auth.jsx
- summary: AuthGate checks /api/health and /api/auth/session, shows a centred SignIn card (password input with lock icon) with distinct 401 vs 429 copy. Single shared login, not multi-user; useful as a layout and copy reference.
- interface: 
- external: /api/auth/session, /api/health
- parameterise: Product name, auth endpoints, multi-user fields.
- evidence: 78 lines read; Settings copy confirms 'one shared login, not separate accounts'.

## getfit / rotating-credential-and-pin-store  [platform]  reuse=3 maturity=3 coupling=medium effort=S
- name: Rotating QR tokens and peppered PIN storage
- paths: src/modules/access/credentials.ts, src/modules/access/credentials.test.ts
- summary: Rotating QR credential tokens and PINs stored as pin:v2:<salt>:<hmac> with a pepper derived from the snapshot secret, plus a weak-PIN check.
- interface: credentials.ts issue/verify QR token and hash/verify PIN
- external: EDGE_SNAPSHOT_SECRET
- parameterise: Token TTL and the pepper source.
- evidence: credentials.test.ts.

## isw / oidc-provider-club-sso  [platform]  reuse=3 maturity=3 coupling=medium effort=M
- name: Minimal OpenID Connect provider for cross-app single sign-on
- paths: apps/web/lib/services/oidc-provider.ts, apps/web/app/api/oauth, apps/web/app/.well-known/openid-configuration, apps/club/src/lib/services/isw-os-oidc.ts
- summary: The staff app acts as an OIDC provider (authorize, token, userinfo, discovery) so the member Club app can sign in against one identity store. Client id, secret and redirect URIs come from env.
- interface: /api/oauth/authorize, /api/oauth/token, /api/oauth/userinfo, /.well-known/openid-configuration.
- external: OIDC_CLUB_CLIENT_ID, OIDC_CLUB_CLIENT_SECRET, OIDC_CLUB_REDIRECT_URIS, CLUB_BASE_URL
- parameterise: Multi-client registry from DB; PKCE required; key rotation; consider replacing with a maintained OIDC library for new apps.
- evidence: apps/club e2e club-identity.spec.ts and login.spec.ts cover the hand-off (names read, bodies not opened); ADR 0004 (club as a separate app). Not security reviewed by a third party.

## vep / signed-verifiable-credential  [platform]  reuse=3 maturity=3 coupling=medium effort=M
- name: Ed25519-signed verifiable credential with public verify route
- paths: apps/api/src/modules/compass/passport.ts, packages/db/src/schema/compass.ts, apps/web/src/app/verify/[id]/route.ts, apps/api/test/compass.test.ts
- summary: Signs a W3C-style VC JSON-LD over canonical key-sorted JSON with Ed25519, stores it in passport_credentials, and serves a public GET /verify/:credentialId. Issuer is did:web:vidhyaashram.edu.in but no DID document or public-key endpoint exists, so verification only works through this server. Ephemeral key if PASSPORT_SIGNING_KEY_PEM is unset (credentials then fail to verify after restart).
- interface: canonicalJson, issuePassport, verifyCredential, addSkillClaim, issuerPublicKeyPem (exported, unrouted)
- external: node:crypto, env PASSPORT_SIGNING_KEY_PEM
- parameterise: Issuer DID and domain; publish /.well-known/did.json and a key endpoint; key rotation with key ids; claim gating rules.
- evidence: compass.test.ts; readiness warns on the missing key

## assetbot / telegram-chat-allowlist-guard  [platform]  reuse=4 maturity=2 coupling=low effort=S
- name: Telegram chat-ID allowlist guard (chat-level access control)
- paths: assetbot.py, /home/user/nikhil-furtado/oc/assetbot.py
- summary: Access control by Telegram chat ID read from the comma-separated ALLOWED_CHAT_IDS env var. Main repo: is_allowed(chat_id) returns True when the set is empty (fail-open) and replies 'Unauthorized.'. oc variant: the env var is required (fail-closed), IDs are parsed to int, private chats are ignored, and non-allowed chats get no reply at all. Merge the strict parts of both.
- interface: Main: ALLOWED_CHAT_IDS = set(filter(None, os.environ.get('ALLOWED_CHAT_IDS','').split(','))); def is_allowed(chat_id: int) -> bool: return not ALLOWED_CHAT_IDS or str(chat_id) in ALLOWED_CHAT_IDS (assetbot.py 25-27, 401-402); called at the top of cmd_status, cmd_generate, handle_message. oc: allowed_chat_ids() -> {int(x.strip()) ...} stored in app.bot_data['allowed']; handler returns silently if …
- external: ALLOWED_CHAT_IDS (env var name), python-telegram-bot ChatType (oc)
- parameterise: Default to fail-closed (empty list denies everyone, with an explicit ALLOW_ALL=1 escape hatch for dev); strip whitespace and parse ints; optional per-user allowlist and an admin role on top of chat-level allow; silent-drop vs 'Unauthorized.' as a setting; store the list in a DB table and expose /allow and /deny for admins; apply the guard through a decorator or PTB filter (filters.Chat(chat_id=..…
- evidence: In use in the deployed bot (README documents the semantics: groups have negative IDs, chat-based not per-user); oc variant adds the stricter behaviour but its file does not parse; no tests.

## legalflow / telegram-webapp-auth  [platform]  reuse=4 maturity=2 coupling=low effort=S
- name: Telegram Mini App initData login (invite-only)
- paths: auth.py (verify_telegram_init_data L16-44), main.py (telegram_auth L106-135, get_me L138-145), static/app.js (App.telegramLogin L46-56), architecture/user_roles.md
- summary: Verifies Telegram Mini App initData with the documented HMAC-SHA256 scheme (secret = HMAC('WebAppData', bot_token); hash over sorted key=value lines; hmac.compare_digest), then maps telegram_id to a pre-provisioned users row (unknown id returns 403 'Access not granted. Contact admin.') and issues a JWT. Invite-only by design. Gotchas: No auth_date freshness check, so a captured initData string stays valid forever. parse_qsl(unquote(init_data)) double-decodes; values containing & = or + may mis-parse (inferred from code, not run). Fails open: if TELEGRAM_BOT_TOKEN is unset, /api/auth/telegram …
- interface: verify_telegram_init_data(init_data: str) -> dict / None; POST /api/auth/telegram {init_data} -> {token, role, name}; GET /api/auth/me -> {user_id, name, role, telegram_id}
- external: env: TELEGRAM_BOT_TOKEN, python stdlib hmac/hashlib/urllib.parse, Telegram WebApp JS (telegram-web-app.js, missing)
- parameterise: Settings object for the bot token; max auth_date age; provisioning policy (invite-only vs auto-create with default role); remove or hard-gate the dev bypass behind an explicit ENV=dev; configurable role claim.
- evidence: Bot token verified for the bot (progress.md 2026-05-14); local dev 'fully functional' per progress.md; no automated tests; no production evidence.

## mrko / owner-managed-user-accounts  [platform]  reuse=4 maturity=2 coupling=medium effort=M
- name: Owner-managed employee accounts and invite join
- paths: agency-os/src/app/api/portfolio/employees/route.ts, agency-os/src/app/(dashboard)/dashboard/portfolio/employees/page.tsx, agency-os/src/app/api/auth/join/route.ts, agency-os/src/app/api/auth/verify-invite/route.ts, agency-os/src/app/(public)/join/page.tsx
- summary: Owner-only CRUD of portfolio_users with bcrypt hashes; invite-code gated self-join page; the join route writes to the wrong table and non-existent columns.
- interface: GET/POST/PATCH/DELETE /api/portfolio/employees (owner); POST /api/auth/verify-invite; POST /api/auth/join.
- external: bcryptjs, pg, INVITE_CODE
- parameterise: User table, roles, password policy, email-based invites instead of a shared code, password reset.
- evidence: employees route works against portfolio_users; auth/join broken by code reading (not executed).

## planet-group / shared-password-admin-auth  [platform]  reuse=4 maturity=2 coupling=low effort=S
- name: Shared-password admin login with HMAC session cookie and edge middleware gate
- paths: apps/dashboard/src/lib/auth.ts, apps/dashboard/src/middleware.ts, apps/dashboard/src/app/api/auth/route.ts, apps/dashboard/src/app/login/page.tsx, apps/dashboard/src/components/TopBar.tsx
- summary: Single-operator login. POST /api/auth compares the body password with DASHBOARD_PASSWORD and sets cookie city_os_session = '<user>.<expiryMs>.<hex HMAC-SHA256>' (7 days, httpOnly, sameSite lax, secure when NODE_ENV=production). The Next.js middleware verifies the token with Web Crypto (edge safe, constant-time hex compare), answers 401 JSON for /api/* or redirects to /login, and allow-lists /login, /api/auth, /api/health, /api/public/leads, /_next and /favicon.ico. Logout is POST {action:'logout'} which deletes the cookie. Gotchas: Both DASHBOARD_PASSWORD and SESSION_SECRET silently fall back…
- interface: createSessionToken(user='admin'), verifySessionToken(token), getDashboardPassword(), SESSION_COOKIE; POST /api/auth {password} or {action:'logout'}; middleware matcher '/((?!_next/static/_next/image/favicon.ico).*)'.
- external: env:DASHBOARD_PASSWORD, env:SESSION_SECRET, Web Crypto subtle (no npm deps), next 15 middleware
- parameterise: Cookie name, TTL and allow-list paths into config; refuse to boot in production unless both secrets are set and long; timing-safe password compare; login rate limit; keep verifySessionToken as the seam so a user table, OAuth or magic link can replace the password later.
- evidence: Gates the deployed Railway dashboard (dashboardUrl in cities/_network/network.json); security checklist in docs/DEPLOYMENT.md section 5. Tests: none

## rolo / nextauth-v4-google-prisma-adapter  [platform]  reuse=4 maturity=2 coupling=medium effort=S
- name: NextAuth v4 + Google OAuth + Prisma adapter
- paths: backend/src/lib/auth.ts, backend/src/app/api/auth/[...nextauth]/route.ts, backend/src/types/next-auth.d.ts, backend/prisma/schema.prisma (Account, Session, VerificationToken, User)
- summary: NextAuth route handler with PrismaAdapter, GoogleProvider requesting openid/email/profile plus Contacts scopes, access_type=offline and prompt=consent (to receive a refresh token), database session strategy, session callback copying user.id onto session.user, module augmentation for Session.user.id.
- interface: Exports authOptions (NextAuthOptions) and GET/POST handlers for /api/auth/[...nextauth]. Session shape {user:{id,name,email,image}}.
- external: next-auth 4.24.13, @auth/prisma-adapter 2.11.1, env: GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, NEXTAUTH_SECRET (NEXTAUTH_URL is not referenced anywhere)
- parameterise: Provider list and scopes from config; sign-in page; session strategy. GOTCHAS: pages.signIn='/auth/signin' has no page in the repo; the jwt callback is unreachable with strategy 'database'; LinkedIn/Twitter providers are only a comment ('Sprint 4'); refresh-token rotation is not implemented.
- evidence: Credentials recorded and NEXTAUTH_SECRET generated (progress.md Session 7). Browser sign-in was a 'Manual Step' in the SOP and is not recorded as completed. No tests. Tests: None.

## rolo / dual-mode-session-or-bearer-guard  [platform]  reuse=4 maturity=2 coupling=low effort=S
- name: API guard: NextAuth session or Google Bearer token, plus response envelope
- paths: backend/src/lib/api-utils.ts
- summary: getAuthUser(req?) returns {user,error}. Tries getServerSession first (web), else reads 'Authorization: Bearer <Google access token>', verifies it by calling googleapis oauth2/v3/userinfo, finds or creates the User by email (mobile path). apiSuccess(data,status) and apiError(message,status) produce {success,data} / {success:false,error}.
- interface: getAuthUser(req?: NextRequest): Promise<{user:{id,email}/null,error:NextResponse/null}>; apiSuccess; apiError.
- external: next-auth getServerSession, fetch to googleapis.com
- parameterise: Make the verifier pluggable (JWT/JWKS, API keys for agents as in PRD 5.1). GOTCHAS: token travels in the URL query string; no audience (aud) check so any valid Google token auto-provisions a user; no cache so one extra Google round trip per request; no rate limit; /api/lists calls getAuthUser() without req so Bearer callers always get 401; 409 responses use a different envelope.
- evidence: Used by all 9 route handlers. Written in Session 8 so the Flutter client can call the API with its Google access token. No tests. Tests: None.

## clinicos / superadmin-impersonation  [platform]  reuse=3 maturity=2 coupling=medium effort=S
- name: Superadmin impersonation
- paths: backend/src/routes/superadmin.js, frontend/src/hooks/useSuperAdmin.js
- summary: POST /api/superadmin/impersonate/:tenantId signs a 2h token for a tenant; client swaps tokens. Currently broken because claims do not match authenticate (needs userId).
- interface: POST /api/superadmin/impersonate/:tenantId returning a token with is_impersonated and impersonated_by.
- external: jsonwebtoken
- parameterise: Claims must match the auth middleware; keep and restore the operator token; write an audit row.
- evidence: Defect verified by reading, not executed; test only checks jwt sign/verify.

## nitksaa / auth-disabled-dev-bypass  [platform]  reuse=3 maturity=2 coupling=low effort=S
- name: AUTH_DISABLED development bypass (with its audit findings)
- paths: src/lib/auth/session.ts, src/middleware.ts, src/lib/env.ts, tests/unit/auth/auth-disabled.test.ts, docs/AUDIT-2.md
- summary: A flag that supplies a synthetic identity (auth-disabled@local.invalid) rather than skipping checks, so every permission path still runs. The audit found the first version skipped checks and created phantom-admin, mail-to-.invalid and sticky-banner bugs; three are fixed in code, production refusal and stale-cookie behaviour are still open.
- interface: bypassUser() inside getCurrentUser(); AUTH_DISABLED_EMAIL constant; last-admin guard excludes it; send() refuses .invalid.
- external: AUTH_DISABLED
- parameterise: Copy only with the fixes: throw at boot if AUTH_DISABLED and NODE_ENV=production, ignore stale cookies consistently, sticky visible banner, exclude from assignee pickers, document in README.
- evidence: tests/unit/auth/auth-disabled.test.ts; AUDIT-2 D1-D10.

## rolo / multi-account-oauth-linking  [platform]  reuse=3 maturity=2 coupling=medium effort=M
- name: Multi-account linking (secondary Google accounts)
- paths: backend/src/app/api/auth/link/route.ts, backend/src/app/api/auth/accounts/route.ts, lib/features/settings/presentation/connected_accounts_screen.dart
- summary: POST /api/auth/link verifies a secondary account's access token via userinfo, refuses if that Google account is already linked to another user (403), upserts Account(provider, providerAccountId=email) and a SyncConfig (direction pull). GET /api/auth/accounts merges Account rows with SyncConfig status. Client signs out, authenticates a new Google account, posts tokens.
- interface: POST /api/auth/link {provider, access_token, refresh_token?, expires_at?}; GET /api/auth/accounts -> [{id,provider,providerAccountId,scope,syncStatus,lastSyncAt,direction}].
- external: Google userinfo endpoint, Prisma Account model
- parameterise: Use server-side auth-code exchange to obtain real refresh tokens; key accounts by provider subject id not email; encrypt tokens at rest. GOTCHAS: client sends the access token as refresh_token; DELETE /api/auth/accounts/[id] is called by the client but not implemented (a comment only); linking signs out the primary Google session; tokens stored in plaintext columns.
- evidence: Session 8 deliverable ('Multi-Google-Account support'). Client comment admits the refresh token is faked. No tests. Tests: None.

## rolo / flutter-google-signin-v7-service  [platform]  reuse=3 maturity=1 coupling=medium effort=M
- name: Flutter Google Sign-In v7 service
- paths: lib/core/api/auth_service.dart, lib/core/api/google_auth_client.dart
- summary: Wraps google_sign_in 7.x singleton: GoogleSignIn.instance.initialize(clientId), attemptLightweightAuthentication (silent), authenticate(scopeHint), authorizationClient.authorizationForScopes/authorizeScopes to obtain an access token, which is handed to ApiClient. GoogleAuthClient is an http.BaseClient that injects auth headers for googleapis calls.
- interface: AuthService(apiClient): init(), signIn()->bool, signOut(), getFreshToken(), getAuthHeaders(), currentUser, isSignedIn, userEmail.
- external: google_sign_in 7.2.0, googleapis_auth 2.0.0 (unused import), http ^1.6.0, Google OAuth client id (hard-coded)
- parameterise: Client id and scopes via --dart-define; serverClientId so the backend can exchange an auth code for a refresh token; remove mock tokens. GOTCHAS: signIn() returns true and stores 'mock_android_token' on any exception, desktop stores 'mock_desktop_token', and isSignedIn is just 'token != null' (auth bypass); scopes are contacts.readonly while the backend asks for contacts write; iOS Info.plist has…
- evidence: Code comments imply Android sign-in was attempted on a device without a registered SHA-1. No tests. Every failure path ends in a mock token. Tests: None.

## edubuddy / demo-actor-session  [platform]  reuse=2 maturity=1 coupling=medium effort=S
- name: Demo role-switcher session (cookie identity)
- paths: src/server/session.ts, src/app/api/actor/route.ts
- summary: Cookie sahayak_actor holds a raw unsigned user id; getSession resolves a Session {userId, groupId, schoolId, role, sectionIds, familyIds, overrides, isAgent} per request (WeakMap memoised); POST /api/actor switches identity; falls back to the first principal when no cookie. A demo device, not authentication.
- interface: getSession(), listActors(), setActor(userId), getActiveSchool(session), getGroupSchoolIds(session); POST /api/actor.
- external: next/headers cookies, sahayak_actor cookie name
- parameterise: Keep only the Session shape and the real-user role switcher idea for demos; gate it behind a DEMO_MODE env var; replace with real OTP or password auth and signed sessions. The comment claims auth swap changes this file and nothing else.
- evidence: Documented in the file as a deliberate stand-in; no tests. Anyone can POST any userId and any visitor is a principal, so deploying as-is is a full authentication bypass.
