# messaging-notifications  (61 modules in 23 repos)

Each entry: repo / module id, scores, source paths, summary, interface, external deps, what to parameterise.

## content-machine / telegram-notifier-ops-alerts  [platform]  reuse=5 maturity=5 coupling=low effort=M
- name: Telegram notifier with verified delivery and deduplicated ops alerts
- paths: tools/lib_telegram.py, tools/lib_ops_alerts.py, tools/fake_telegram.py, tools/api_telegram.py
- summary: lib_telegram sends through the Bot API with a Result object, retry on 5xx/429, fallback from HTML parse mode to plain text, delivery state, webhook secret and TELEGRAM_API_BASE for tests. lib_ops_alerts keeps a fingerprint set so each problem alerts once, repeats after 6h, verifies delivery, and records system_alerts; evaluated every 5 minutes.
- interface: send(...) returning Result; ops alert evaluation returning the active fingerprint set; fake_telegram server for tests.
- external: env: TELEGRAM_BOT_TOKEN, TELEGRAM_CHAT_ID, TELEGRAM_MODE (auto/webhook/polling/off), TELEGRAM_WEBHOOK_SECRET, TELEGRAM_API_BASE, OPS_ALERT_INTERVAL_SECONDS, requests
- parameterise: Alert rule list and the transport (swap Telegram for email/Slack behind the Result interface).
- evidence: Tests: test_telegram, test_ops_alerts, test_stuck_approval_alert, test_telegram_chat_auth. Gotchas: Telegram buttons did nothing in production until a webhook or polling mode ran inside the server; HTML messages fail on stray angle brackets so a plain-text fallback exists; docstring and outline rea…

## harness / signed-webhook-push-outbox  [platform]  reuse=5 maturity=5 coupling=low effort=M
- name: Signed outbound webhooks with disk queue, retry ladder and circuit breaker
- paths: server/control/push.ts, server/control/pushQueue.ts, server/control/callbacks.ts, server/control/webapps.ts
- summary: Outbound event push signed as Standard Webhooks (webhook-id, webhook-timestamp, webhook-signature: v1,<b64>) or Hermes V2 HMAC. On-disk queue, retry ladder 5 s, 30 s, 5 min, 30 min, 2 h with jitter, circuit breaker opening after 5 failures for 10 minutes, cap of 20 pushes a minute with burst coalescing, and callback_url jobs restricted by a callbackHosts allowlist (through the SSRF gate).
- interface: push.ts: enqueue(event) and a worker; pushQueue.ts: durable queue; callbacks.ts: job callback delivery.
- external: ssrf-safe-net-gate, node:crypto, env HARNESS_WEBHOOK_SECRET
- parameterise: Rename header prefix and secret env var; reuse as the generic outbound-webhook module. GOTCHAS: sign over the exact bytes sent; coalesce bursts or the receiver gets flooded.
- evidence: TESTS: tests/runtime/control-push.test.ts, control-webapps.test.ts, control-ssrf.test.ts.

## web-dashboard / alert-gating-quiet-hours-deferral  [platform]  reuse=5 maturity=5 coupling=medium effort=M
- name: Alert gating, rate limiting, quiet hours and deferred delivery
- paths: src/notifyRules.js, src/notify.js
- summary: Category and severity gates with defaults (critical availability, security and domain always notify), burst summary above 5, 6 per hour cap, first-audit baseline suppression, zone-aware quiet hours that defer alerts to pending-alerts.json instead of dropping them, Telegram MarkdownV2 sender with escaping and plain explanation when api.telegram.org is unreachable, and a generic webhook sender.
- interface: shouldNotify, selectNotifications, RateLimiter, DEFAULT_NOTIFICATION_SETTINGS, notifyTransitions, sendTelegram, sendPlainTelegram, sendWebhook, inQuietHours, escapeMarkdown, sendTestMessage
- external: TELEGRAM_BOT_TOKEN, TELEGRAM_CHAT_ID, TELEGRAM_API_BASE, ALERT_WEBHOOK_URL, QUIET_HOURS_TZ, TELEGRAM_MAX_SITE_MESSAGES
- parameterise: Category names (availability, security, domain, audit) and the incident category list; make channels pluggable (email, Slack).
- evidence: About 7 smoke titles on quiet hours, rate limit and burst, plus 9 on Telegram; the stand-in server rejects malformed MarkdownV2.

## cohost / resend-email-sender-and-abuse-budgets  [platform]  reuse=5 maturity=4 coupling=medium effort=M
- name: Resend email sender with templates and abuse budgets
- paths: lib/resend/emails.ts, lib/auth/verification-email.ts, lib/auth/verification-budget.ts, lib/cleaning/mail-limits.ts, lib/automations/email.ts
- summary: sendEmail() over raw fetch (15 s abort, opt-in replyTo per call), escapeHtml and a branded wrap(), plus the budgets that keep a platform sender from becoming an open relay: 300 automatic mails per host per rolling 24 h, cleaner mail 3 per job+cleaner per day, 20 per address per day, 30 per host per hour, verification mail per mailbox and global.
- interface: sendEmail({to, subject, html, replyTo?}), escapeHtml, sendNewBookingEmail / sendAddonOrderEmail / sendMaintenanceAlertEmail / sendDirectEnquiryEmail / sendGuestBookingReceipt; budget helpers.
- external: env RESEND_API_KEY, env RESEND_FROM_EMAIL (default hello@hostivate.app), env DEV_MAIL_LOG
- parameterise: Brand name and colour (hard-coded 'Hostivate' and #E8441A in wrap()), from-address default, per-event templates, limits.
- evidence: Tests: automations-guards, cleaning-mail-limits, signup-verification-budget, bookings-enquiry, cleaning-link-rotation, payments-clash. The sender has no dedicated unit test.

## cohost / transactional-email-shell  [experience]  reuse=5 maturity=4 coupling=low effort=S
- name: Inline-styled HTML email shell
- paths: lib/resend/emails.ts
- summary: Private wrap(content, footer) builds a 600px table layout with a brand header bar (#E8441A), detail table on #f9fafb, CTA button #E8441A, WhatsApp button #25D366 and urgent banner #dc2626; escapeHtml() is applied to interpolated values and a settings link sits in the footer.
- interface: escapeHtml(value), sendEmail({...}), sendNewBookingEmail, sendAddonOrderEmail, sendMaintenanceAlertEmail, sendDirectEnquiryEmail, sendGuestBookingReceipt (wrap and sendRaw are module-private)
- external: resend
- parameterise: Brand colours, logo, footer; move colours to the token source.
- evidence: Imported by automations-guards.test.ts and bookings-enquiry.test.ts.

## evntx / notify-dispatcher-consent  [platform]  reuse=5 maturity=4 coupling=medium effort=M
- name: Transactional notification dispatcher with channels, preferences and WhatsApp consent
- paths: packages/core/src/notify/service.ts, packages/core/src/notify/branding.ts, packages/core/src/notify/inbound.ts, packages/core/src/notify/outbox.ts
- summary: notify(ctx, {template, to, channels, payload, subject}) resolves recipients (contact id, staff user, raw email or E.164), applies tenant preferences and WhatsApp opt-in, renders a typed registry template
- interface: notify/service.ts: notify(ctx, NotifyInput), deliverNotification, markNotificationDeadLetter, applyDeliveryStatus
- external: messaging providers (SES, WhatsApp Cloud), jobs runtime, feature flag whatsapp_interactive, consent_log table
- parameterise: Template registry keys, preference keys, branding, default channels per recipient type.
- evidence: docs/modules/notify.md; messaging tests; notification-fixtures in integrations tests

## isw / email-resend-suppression-unsubscribe  [platform]  reuse=5 maturity=4 coupling=medium effort=M
- name: Email provider abstraction (Resend) with suppression and one-click unsubscribe
- paths: apps/web/lib/comms/email.ts, apps/web/lib/comms/email-template.ts, apps/web/lib/comms/email-template-legal.ts, apps/web/lib/comms/unsubscribe.ts, apps/web/lib/comms/webhook-signatures.ts, apps/web/app/api/webhooks/email, apps/web/app/api/webhooks/unsubscribe, packages/db/src/email-send.ts, apps/web/components/admin/email-suppression-panel.tsx, apps/club/src/lib/comms, packages/db/prisma/schema.prisma (EmailSuppression)
- summary: EMAIL_PROVIDER=dev/resend (dev outside production; unset in production fails closed). Resend client with 15 s timeout, one retry and Idempotency-Key; separate transactional and marketing sender identities; EmailSuppression (hard bounce stops everything except sign-in mail, spam complaint stops marketing only); signed webhook intake; List-Unsubscribe and one-click unsubscribe; HTML template renderer with plain-text fallback.
- interface: sendEmail(SendEmailInput) -> SendEmailResult in lib/comms/email.ts; renderEmailTemplate, htmlToPlainText; packages/db email-send.ts: emailProviderMode(), emailSuppressionReason(), pinSignInUrl(), signInConfirmUrl() (/login/confirm), storedEmailBody() which redacts sign-in links from the stored Message body; HARD_BOUNCE_REASON, SPAM_COMPLAINT_REASON.
- external: EMAIL_PROVIDER, RESEND_API_KEY, RESEND_WEBHOOK_SECRET, EMAIL_FROM_TRANSACTIONAL, EMAIL_FROM_MARKETING, SUPPORT_EMAIL, PORTAL_LINK_SIGNING_SECRET
- parameterise: Provider list (Resend, SES, Postmark) behind one interface; brand tokens in the template; sender identities from config.
- evidence: consent-and-unsubscribe.spec.ts, webhook-signatures.spec.ts, club intake-consent-and-email.spec.ts; ADR 0002 and 0011 (consent); docs/runbook.md integration turn-on steps. Never sent through a real Resend account (no key yet).

## nitksaa / email-adapter-ses-local  [platform]  reuse=5 maturity=4 coupling=low effort=M
- name: Email facade with SES v2 driver, local .eml driver, templates and hard send rules
- paths: src/lib/email/send.ts, src/lib/email/types.ts, src/lib/email/drivers/ses.ts, src/lib/email/drivers/local.ts, src/lib/email/eml.ts, src/lib/email/templates/, src/lib/email/index.ts
- summary: send(email, class) rejects implausible addresses, the .invalid TLD, a missing subject, and any message lacking an html OR text part; bulk class additionally requires a sending-domain check and an http(s) List-Unsubscribe URL (BulkEmailContractError). SES v2 driver sets configuration set, sanitised tags (max 256 chars) and RFC 8058 List-Unsubscribe + List-Unsubscribe-Post headers; local driver writes .eml files to ./storage/outbox with readOutbox/lastMessageTo helpers for tests.
- interface: send(email, 'transactional'/'bulk') -> result; emailStatus(); EmailDriver {name, send, isConfigured}; templates auth/campaign/layout/operations/submissions returning {subject, html, text}.
- external: @aws-sdk/client-sesv2, EMAIL_DRIVER, AWS_REGION, AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY, SES_CONFIGURATION_SET, MAIL_FROM_EMAIL, MAIL_FROM_NAME, MAIL_REPLY_TO, MAIL_FROM_DOMAIN, MAIL_ROOT_DOMAIN
- parameterise: Swap template copy and brand layout; keep contract checks. Local driver makes e2e magic-link tests possible without SMTP.
- evidence: tests/unit/adapters, tests/unit/outreach (13 files).

## nitksaa / email-layout-block-dsl  [experience]  reuse=4 maturity=5 coupling=low effort=S
- name: Email layout with block DSL
- paths: src/lib/email/templates/layout.ts, tests/unit/adapters/email-templates.test.ts, src/lib/notifications/render.ts
- summary: Table-based 600px layout driven by a block DSL (heading, text, reference, callout, button, link, list, details, divider, raw); 18px/1.6 body, never below 16px, big button, no images or tracking pixel, HTML and text from one source, visible unsubscribe line. Its own hex palette drifts from the oklch tokens.
- interface: renderEmail(input: LayoutInput): RenderedEmail; exports EmailBlock, ORG_NAME, escapeHtml, safeUrl, wrapText
- external: 
- parameterise: Generate the hex constants from the token file; make ORG_NAME configurable.
- evidence: email-templates tests

## tcktng / in-app-notifications-and-web-push  [platform]  reuse=5 maturity=4 coupling=medium effort=M
- name: In-app notifications plus Web Push with mute lists
- paths: src/lib/notify.ts, src/lib/push.ts, src/lib/push-client.ts, src/components/NotificationBell.tsx, src/components/PushSubscribeButton.tsx, src/app/api/notifications/, src/app/api/push/, prisma/schema.prisma (Notification, PushSubscription), scripts/test-service-worker-push.ts
- summary: Notification rows plus VAPID web push through an SSRF-checked agent, per-user mute lists, bulk helpers and admin alerts; dead subscriptions are pruned.
- interface: notify.ts: notify(input), notifyMany(inputs), mutedFor, createNotifications, pushNotifications, notifyWaitlistTopN, notifyWaitlistTop, notifyCapacityMilestone (more: platform.md)
- external: web-push 3.6.7, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT
- parameterise: Notification type vocabulary; event-specific helpers (waitlist top N, capacity milestone) are domain and should be left behind.
- evidence: Suites test-service-worker-push, test-push-ssrf, test-follower-notify-once.

## evntx / email-whatsapp-template-system  [platform]  reuse=4 maturity=4 coupling=low effort=M
- name: Typed email and WhatsApp template registry with SES and WhatsApp Cloud adapters
- paths: packages/integrations/src/messaging/index.ts, packages/integrations/src/messaging/types.ts, packages/integrations/src/messaging/ses.ts, packages/integrations/src/messaging/whatsapp-cloud.ts
- summary: NotificationKey registry mapping each key to typed payload, subject, HTML and text email layout and WhatsApp template (with optional interactive variant)
- interface: integrations/messaging: MessagingProvider, SendEmailInput, SendWhatsAppTemplateInput, combineMessaging, EmailSender
- external: @aws-sdk/client-sesv2, env: SES_REGION, env: SES_CONFIGURATION_SET, env: EMAIL_FROM
- parameterise: Template keys and copy, layout brand tokens, default from address.
- evidence: messaging.test.ts; preview script; docs/modules/notify.md.

## evntx / email-template-layout  [experience]  reuse=4 maturity=4 coupling=low effort=S
- name: Branded transactional email layout
- paths: packages/integrations/src/messaging/templates/layout.ts, packages/integrations/src/messaging/templates/registry.ts, packages/integrations/src/messaging/templates/format.ts
- summary: Table-based 600px tenant-branded email with typed blocks (p, kv, amount, cta, code, quote, note, table, link), contrast-safe button text, DPDP footer, plain-text alternative, plus a 1200-line copy registry and WhatsApp parameter rules. Light-only.
- interface: renderEmail(blocks, branding), template registry, WhatsApp format rules
- external: 
- parameterise: Accent default, footer, block set; replace the indigo default and add dark-mode support.
- evidence: 254-line layout; 25 integration test files in the package.

## getfit / outbound-message-guard  [platform]  reuse=4 maturity=4 coupling=medium effort=M
- name: Outbound message pipeline (opt-out, consent, frequency cap, honest delivery)
- paths: src/modules/conversations/outbound.ts, src/modules/conversations/cap.ts, src/modules/conversations/optout.ts, src/modules/conversations/delivery.ts, src/modules/conversations/index.ts, src/modules/conversations/outbound.test.ts, src/modules/conversations/cap.test.ts
- summary: Every outbound text passes guardrail, then STOP opt-out, then marketing consent, then a rolling 30-day cap (default 8, transactional exempt) before it is written to the member's thread. messagesCarried() returns false while no sender exists so the UI says 'Recorded for N' instead of 'Sent to N'.
- interface: outbound.ts send pipeline; cap.ts; optout.ts; delivery.ts messagesCarried()
- external: 
- parameterise: Cap size and window, consent purpose names, channel set.
- evidence: src/modules/conversations has 4 test files and 35 cases.

## getfit / message-template-approval-gate  [platform]  reuse=4 maturity=4 coupling=medium effort=M
- name: Template variables, copy rules and one-time approval gate
- paths: src/modules/retention/templates.ts, src/modules/broadcasts/templates.ts, src/modules/broadcasts/variables.ts, src/modules/broadcasts/values.ts, src/modules/retention/templates.test.ts, src/modules/broadcasts/templates.test.ts, src/modules/broadcasts/values.test.ts
- summary: Message templates with typed variables, COPY_RULES, never-do checks and a once-per-variant approval gate before a template can be sent.
- interface: template render with variable table; approval state per variant
- external: 
- parameterise: Variable catalogue and the rule list.
- evidence: Tests in retention and broadcasts (broadcasts has 10 test files and 114 cases).

## getfit / broadcast-automation-engine  [platform]  reuse=4 maturity=4 coupling=high effort=L
- name: Broadcast audiences, date-offset automations and scheduler
- paths: src/modules/broadcasts/audience.ts, src/modules/broadcasts/automations.ts, src/modules/broadcasts/scheduler.ts, src/modules/broadcasts/run.ts, src/modules/broadcasts/outcome.ts, src/modules/broadcasts/scope.ts, src/modules/broadcasts/days.ts, src/app/actions/broadcasts-scheduler.ts
- summary: Audience planning, automations as pure functions of data and date with day offsets, outcome tracking, and a scheduler that acts as the scheduling person (their preset still checked) with a system session for the unattended tick.
- interface: runScheduledWork (broadcasts-scheduler.ts), audience and automation definitions
- external: AUTOMATIONS_DAILY_AT, AKHARA_SCHEDULER
- parameterise: Audience filters and automation catalogue; message sender is a stub (Recorded, not Sent).
- evidence: 10 test files and 114 cases in src/modules/broadcasts; e2e/messages.spec.ts.

## isw / consent-ledger  [platform]  reuse=4 maturity=4 coupling=low effort=S
- name: Append-only consent ledger with a single rule function
- paths: packages/db/src/consent.ts, apps/web/lib/consent.ts, apps/web/lib/comms/consent-contact.ts, apps/web/lib/queries/person-consent.ts, packages/db/prisma/schema.prisma (ConsentRecord), docs/decisions/0011-whatsapp-session-replies.md
- summary: ConsentRecord is append-only; changeConsent() is the one rule function. An opt-out is permanent until a fresh opt-in and a ticked website box can never undo a withdrawal. isConsentWithdrawnForContact is checked by the WhatsApp, email, sequence and automation senders. Purposes are an enum (service, marketing, and so on).
- interface: recordConsentRecord(input), changeConsent(input), changeConsentForContact(...), changeOwnConsent(...), isConsentWithdrawn(personId, purpose), isConsentWithdrawnForContact(...), withdrawnPersonIds(...), siblingPersonIds(...) (one phone or email shared by several people); an audit writer is injectable.
- external: Prisma ConsentRecord, Person
- parameterise: Purposes and channels as registries; contact resolution by email or phone configurable.
- evidence: consent-and-unsubscribe.spec.ts, shared-contact-consent.spec.ts, orders-consent-and-phone.spec.ts, club consent-withdrawal.spec.ts and intake-consent-and-email.spec.ts. Born from a bug where website form boxes overwrote consent and undid STOP.

## isw / branded-email-shell  [experience]  reuse=4 maturity=4 coupling=medium effort=S
- name: Branded HTML email shell with plain-text fallback
- paths: apps/web/lib/comms/email-template.ts, apps/web/lib/comms/email-template-legal.ts, apps/club/src/lib/comms/email-footer.ts
- summary: Table-based 560px white card on a paper background with navy header (28px logo), a 5px tricolor gradient row, ink text, hidden preheader, unsubscribe footer and htmlToPlainText fallback.
- interface: renderEmailTemplate(bodyHtml, options: EmailTemplateOptions), htmlToPlainText(html)
- external: 
- parameterise: Colours, logo URL, footer legal text.
- evidence: Used for all outbound comms from the console; inline hexes duplicate the tokens.

## nitksaa / transactional-outbox-notifications  [platform]  reuse=4 maturity=4 coupling=medium effort=M
- name: Transactional-outbox user notifications with retry ladder
- paths: src/lib/notifications/dispatch.ts, src/lib/notifications/render.ts, src/lib/notifications/index.ts, src/db/schema/content.ts, src/lib/submissions/jobs.ts
- summary: The notification row (status queued/sending/sent/failed/failed_permanent/skipped_no_address, attempts, provider_message_id, rendered subject/body) is inserted INSIDE the state-change transaction and dispatched after commit; an atomic claim UPDATE also reclaims 'sending' rows older than 10 minutes; MAX 4 attempts with backoff 60 s / 300 s / 1800 s measured from original queued_at; never throws into the caller; recipients with no email get skipped_no_address with the full wording preserved plus a 'submitter not told' filter.
- interface: queueSubmissionNotification(..., tx), dispatchNotification(id), listFailedNotifications(), retryPendingNotifications().
- external: EMAIL_DRIVER
- parameterise: Rename the kind enum and templates; keep the outbox semantics. Store rendered copy before sending so an audit shows exactly what was (not) said.
- evidence: tests/unit/submissions, tests/unit/queue; retryPendingNotifications driven by the 5-minute cron task.

## picasso / signed-outbound-webhooks  [platform]  reuse=4 maturity=4 coupling=low effort=S
- name: Signed outbound webhooks with retries and verify helper
- paths: src/lib/delivery/webhooks.ts, src/app/api/webhooks/outbound/test/route.ts
- summary: HMAC-SHA256 over timestamp.body with headers x-creative-director-signature, -timestamp, -event-id and -event. Four event types (asset.internally_approved, asset.client_approved, asset.delivered ...
- interface: deliverWebhook(...), buildWebhookEvent(input), signWebhook(secret, timestamp, body), webhookHeaders(...), verifyWebhookSignature(...) ...
- external: node:crypto, tenants.settings.webhooks[]
- parameterise: Header prefix and event names; move the secret to envelope-encrypted storage; add endpoint create/edit UI and a delivery log.
- evidence: tests/unit/compliance/webhooks.test.ts. Signing and verification are covered; secret storage is plaintext (risk).

## stridez / notification-fanout-dedupe  [platform]  reuse=4 maturity=4 coupling=high effort=L
- name: Consent-gated notification fan-out with dedupe keys and templates
- paths: src/lib/notify/fanout.ts, src/lib/notify/templates.ts, src/lib/notify/inbox.ts, src/lib/notify/types.ts, src/lib/notify/index.ts, src/app/api/notifications/route.ts, src/app/api/notifications/read/route.ts, tests/notify/fanout.test.ts, tests/notify/inbox.test.ts, tests/notify/templates.test.ts
- summary: A DomainNotificationEvent union fanned out to followers: a unique dedupeKey gives exactly-once delivery, consent decides the channels, CHANNEL_PRIORITY is push then email then in_app, TRANSACTIONAL_KINDS (billing, system) bypass marketing consent, corrections go to the original recipients, templates render per kind and locale with a reviewed-Hindi set, and an in-app inbox with read state.
- interface: fanout(event); fanoutAll(events); dedupeKeys; renderNotification(kind, ctx, locale); templateFor; HI_REVIEWED; NOTIFICATION_KINDS; inbox listing and mark-read; GET /api/notifications; POST /api/notifications/read.
- external: 
- parameterise: Replace the event union and templates; keep dedupe and consent gating; extract channel preference as data.
- evidence: tests/notify/fanout.test.ts (18), inbox (7), templates (11).

## web-dashboard / telegram-two-way-bot  [platform]  reuse=4 maturity=4 coupling=medium effort=M
- name: Telegram long-poll bot with persistent action tokens
- paths: src/telegramBot.js
- summary: getUpdates long poll (50s) with backoff, obeys only the configured chat id, commands /status /down /site /recheck /help, inline buttons Acknowledge, Snooze 7d and Re-check that carry opaque persistent tokens (30-day TTL, max 2000) minted atomically, and edits messages without losing the keyboard.
- interface: start(runner), stop, handleUpdate, handleCommand, applyAction, siteKeyboard, mintToken, resolveToken, prune, fleetSummary, siteReport, HELP
- external: TELEGRAM_BOT_TOKEN, TELEGRAM_CHAT_ID, TELEGRAM_BOT_DISABLED, TELEGRAM_API_BASE, alert-actions.json
- parameterise: Commands and button actions are monitor-specific; the poll loop, chat-id guard and token store are generic.
- evidence: About 9 smoke titles on Telegram. The concurrent mint-token lost-update bug is documented and fixed.

## web-dashboard / weekly-digest-builder  [platform]  reuse=4 maturity=4 coupling=medium effort=M
- name: Idempotent weekly digest builder
- paths: src/digest.js
- summary: Pure functions that summarise the last complete week (sections only when there is data), render under the 4096-character Telegram limit, and send exactly once per week through a recorded sentWeek with retry; configured by agency clock.
- interface: summariseWeek, renderDigest, digestDue, owedWeek, recordedWeek, lastCompleteWeek, weekWindow, mondayOf, parseDigestSettings, digestSwitch, SEND_AT, TELEGRAM_LIMIT
- external: agency time zone setting
- parameterise: Section content; send day and hour (SEND_AT).
- evidence: About 20 smoke titles mention digest.

## mrko / smtp-mailer-and-email-templates  [platform]  reuse=5 maturity=3 coupling=low effort=S
- name: SMTP mailer and branded HTML email templates
- paths: agency-os/src/lib/mailer.ts, agency-os/src/lib/emailTemplates.ts, agency-os/src/app/api/email/send/route.ts
- summary: Cached nodemailer transport (Gmail shorthand or custom SMTP), from-address helper, proposal/outreach/invoice HTML builders and a send route that currently has no auth.
- interface: getTransport(), fromAddress(), proposalEmailHtml(), outreachEmailHtml(), invoiceEmailHtml(), buildOutreachBody(); POST /api/email/send.
- external: nodemailer@7.0.13, SMTP_USER, SMTP_PASS, SMTP_HOST, SMTP_PORT, SMTP_FROM, NEXT_PUBLIC_APP_URL
- parameterise: Brand and colours from settings, escape all interpolations, provider abstraction (SES/Resend), plain-text part, auth and rate limit.
- evidence: Used for proposal, outreach and invoice sends; templates do not HTML-escape input; send route is an open relay.

## tcktng / email-sms-whatsapp-senders  [platform]  reuse=5 maturity=3 coupling=low effort=M
- name: Email (Resend), SMS (Twilio) and WhatsApp (Meta Cloud) senders with stub fallbacks
- paths: src/lib/email.ts, src/lib/sms.ts, src/lib/whatsapp.ts, src/lib/booking-whatsapp.ts, src/lib/invite-mail.ts, src/app/api/unsubscribe/, prisma/schema.prisma (EmailSuppression), scripts/test-whatsapp.ts, scripts/test-announce-limits.ts
- summary: Transactional channels over plain fetch that fall back to a console stub when unconfigured, with one-click unsubscribe, suppression list, CRLF flattening, per-recipient SMS limits and send-hour windows.
- interface: email.ts: unsubscribeUrl(userId), sendBookingConfirmation, sendEventReminder, sendEventAnnouncement, sendPostEventSummary, sendThankYouEmail, sendOrganizerPayoutNotification (more: platform.md)
- external: RESEND_API_KEY, FROM_EMAIL, TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_FROM, WHATSAPP_TOKEN, WHATSAPP_PHONE_NUMBER_ID, WHATSAPP_BADGE_TEMPLATE, WHATSAPP_BOOKING_TEMPLATE
- parameterise: Split into a channel-agnostic send(kind, to, template, vars) interface; move ticket-specific templates out. Send-hour window timezone (more: platform.md)
- evidence: Suites test-whatsapp, test-announce-limits, test-consent. Live providers never exercised.

## web-design / telegram-alert-dispatcher  [platform]  reuse=5 maturity=3 coupling=low effort=S
- name: Telegram alert dispatcher
- paths: tools/telegram_alerts.py, tools/check_uptime.py, tools/check_domains.py
- summary: Telegram Bot API sendMessage helper (Markdown) with state-change de-dup and a test endpoint; duplicated in three scripts.
- interface: python tools/telegram_alerts.py <token> <chat_id> <message>; send_telegram_alert helper; POST /api/test-telegram.
- external: Telegram Bot API, TELEGRAM_BOT_TOKEN, TELEGRAM_CHAT_ID
- parameterise: Read token and chat id from env, one shared function, Markdown escaping, rate limiting, channel abstraction (email, Slack).
- evidence: Used by uptime and domain jobs and /api/test-telegram; shell-injection risk in the server's exec call; alert text has emojis.

## assetbot / telegram-bot-skeleton-python  [platform]  reuse=4 maturity=3 coupling=medium effort=S
- name: Telegram bot skeleton (python-telegram-bot 21, long polling, status-message UX)
- paths: assetbot.py
- summary: Polling Telegram bot shell: module-level env config, dual-sink logging, Application builder, /start /help /status /generate command handlers plus one catch-all text handler, fail-fast on a missing bot token, drop_pending_updates on start. The reusable UX pattern is: reply with a placeholder status message, run blocking work in an executor, then edit the status message into the result or an error and delete it on success. Lines 1-44, 396-585 of assetbot.py.
- interface: Application.builder().token(BOT_TOKEN).build(); app.add_handler(CommandHandler('start', cmd_start)) (also help, status, generate); app.add_handler(MessageHandler(filters.TEXT & ~filters.COMMAND, handle_message)); app.run_polling(drop_pending_updates=True). Handler signature async def cmd_x(update: Update, _ctx: ContextTypes.DEFAULT_TYPE). Blocking work: await asyncio.get_event_loop().run_in_execu…
- external: python-telegram-bot==21.10, TELEGRAM_BOT_TOKEN, Telegram Bot API (long polling, no webhook)
- parameterise: Replace the hard-coded handler wiring with a command registry (name, help text, needs_auth, handler) so /start, /help and /status are generated; move user-facing strings to constants; use asyncio.to_thread (the oc variant already does) instead of get_event_loop().run_in_executor; add app.add_error_handler; switch parse_mode to HTML or escape Markdown; offer a webhook mode behind an env flag; make…
- evidence: Runs as a systemd service on a VPS (assetbot.service, README Operations section); commands documented in README; no tests; one commit visible (shallow clone).

## cohost / automation-message-scheduler-and-outbox  [platform]  reuse=3 maturity=4 coupling=high effort=L
- name: Message automation scheduler, sender and Outbox for undeliverable messages
- paths: lib/automations/scheduler.ts, lib/automations/sender.ts, lib/automations/templates.ts, lib/automations/timing.ts, lib/automations/status.ts, lib/automations/duplicates.ts, lib/automations/outbox.ts, lib/automations/toggle.ts, lib/automations/whatsapp.ts, lib/outbox/where.ts, app/api/automations, app/api/message-templates, app/api/outbox, components/automations, components/outbox
- summary: Recipe-based message automation: a pure timing core (RECIPE_TRIGGERS, zonedWallClockToUtc), a scheduler that writes automation_logs rows under advisory locks, a sender that claims rows atomically (scheduled -> processing -> sent / needs_manual / failed / skipped / cancelled), merge-field templates with limits (20,000 chars, 40 placeholders), and an Outbox for anything the app cannot send (no guest email, WhatsApp). One status-label table; no exception text is ever stored.
- interface: RECIPES, expandMergeFields, recipeChannels, parseTemplateInput; RECIPE_TRIGGERS, zonedWallClockToUtc; describeSendFailure, friendlyLogReason; outboxWhere; scheduleMessagesForBooking.
- external: env INTERNAL_SYNC_SECRET, Resend
- parameterise: Recipe list and merge fields (hospitality-specific), trigger table, channels, caps.
- evidence: Tests: automations-channels, -delivery, -duplicates, -guards, -outbox, -status, -templates, -timing, -toggle, -ui-copy, -whatsapp, -wiring, outbox-where, log-status-consistency, whatsapp-consistency.

## cohost / in-app-notifications  [platform]  reuse=4 maturity=3 coupling=medium effort=S
- name: In-app notifications with per-type preference flags
- paths: app/api/notifications, lib/host-input/notification-filters.ts, components/notifications, app/(dashboard)/notifications, prisma/schema.prisma
- summary: A notifications table (type, is_read), per-type notif_* opt-out flags on profiles, unread-count and mark-read routes with rate limits, and shared filter helpers.
- interface: GET unread-count, POST mark-read, POST [id]/read; filters in notification-filters.ts.
- external: 
- parameterise: Notification type list and the preference flags on profiles.
- evidence: Tests: misc-notification-filters, misc-notifications-ui.

## content-machine / comments-inbox-reply-pipeline  [platform]  reuse=3 maturity=4 coupling=high effort=L
- name: Comments inbox with approved-reply send pipeline
- paths: tools/lib_comments.py, tools/lib_comments_sync.py, tools/api_comments.py, dashboard/src/pages/inbox
- summary: A short-retention store of other people's comments (upsert once by (channel, external_id), statuses new/seen/replied/hidden/ignored, retention_until) with a reply pipeline reusing the post safety layer: a draft is only a suggestion until a person approves that exact text, an edit revokes approval, claim_reply is atomic, Test channels rehearse, Unconfirmed replies are looked up, and a partial UNIQUE index allows one live reply per comment. A sync clock reads YouTube, Instagram, Facebook and X mentions within per-channel budgets.
- interface: upsert_comment, list_inbox, save_draft, approve_reply, claim_reply, finish_reply, press_send, sweep_replies; sync_comments(); REST router and an inbox page.
- external: env: COMMENTS_SYNC_SECONDS, COMMENTS_SYNC_START_DELAY, COMMENTS_DIGEST_PREVIEWS, X_MENTION_NAMES
- parameterise: Network list and budgets; generic to any inbox-with-approved-replies feature.
- evidence: Tests: test_comments_store, test_comments_reply, test_comments_sync, test_comments_x, test_comments_telegram, test_ui_inbox. Gotchas: comment text is untrusted input (prompt injection) and is fenced as data; X mentions cost money so reading is off by default; reading is safe so the pause switch doe…

## content-machine / telegram-approval-bot  [platform]  reuse=3 maturity=4 coupling=medium effort=M
- name: Telegram approve / rewrite / reject bot
- paths: tools/lib_telegram_bot.py, tools/api_telegram.py, tools/send_telegram_approval.py, tools/telegram_receiver.py
- summary: Inline-button approvals for drafts. Button callbacks carry a revision of the draft; only the saved chat may press; a stale button states what already happened; failed sends go to an unsent retry queue; modes webhook, polling or auto. telegram_receiver.py is a legacy standalone receiver.
- interface: webhook endpoint /api/telegram/webhook (own secret), polling loop, callback handler.
- external: env: TELEGRAM_BOT_TOKEN, TELEGRAM_CHAT_ID, TELEGRAM_MODE, TELEGRAM_WEBHOOK_SECRET
- parameterise: Callback actions and the object being approved.
- evidence: Tests: test_telegram, test_telegram_chat_auth, test_comments_telegram, test_honesty_telegram, test_send_back_rewrite. Gotchas: revision-in-callback prevents approving text that has since changed; test tokens like 123456789:AAH... are fixtures.

## expenseflow / telegram-bot-host-fastapi  [platform]  reuse=4 maturity=3 coupling=low effort=M
- name: Telegram bot hosted inside FastAPI (webhook or polling)
- paths: bot/main.py, run_bot.py, app.py
- summary: python-telegram-bot Application factory with every handler wrapped by an authorization decorator, hosted in a FastAPI lifespan that optionally registers a webhook, plus a separate polling runner for local dev and a /health route.
- interface: bot.main.create_application() -> Application (ValueError if token missing); app.lifespan (init_db, restore, initialize, start, optional set_webhook(url=WEBAPP_URL/webhook), scheduler); POST /webhook -> Update.de_json -> process_update; GET /health -> {status, bot}; run_bot.py polling with allowed_updates [message, callback_query]. app.py lines 29-61, 121-127, 569-578; bot/main.py lines 26-86.
- external: python-telegram-bot[webhooks]==21.9, fastapi==0.115.0, uvicorn[standard]==0.32.0, env: TELEGRAM_BOT_TOKEN, USE_WEBHOOK (exact string True), WEBAPP_URL, PORT
- parameterise: Handler registry as data; webhook path plus set_webhook(secret_token) and X-Telegram-Bot-Api-Secret-Token verification; persistence backend for user_data; role gate injected not hard-wired to this repo's tables; strict boolean parsing of USE_WEBHOOK; allowed_updates in one place.
- evidence: Described as production ready in gemini.md; run in webhook mode on a free PaaS; no automated tests. Webhook has no secret_token check.

## expenseflow / telegram-notification-dispatcher  [platform]  reuse=4 maturity=3 coupling=medium effort=S
- name: Role-addressed Telegram notification dispatcher
- paths: tools/notify.py, app.py, bot/handlers/callback_handler.py
- summary: Async helpers that send the new-expense card (photo with caption, Approve and Reject inline buttons, text fallback) to the boss, the payment card to accounts, and status messages to the employee, plus a never-raising _notify for the REST path and caption-aware message editing.
- interface: notify_boss, notify_accounts, notify_employee_approved/rejected/paid(bot, expense); app._notify(chat_id, text, button_text, button_url/button_data); get_dashboard_markup(); _edit_message_or_caption(query, text, ...). tools/notify.py lines 23-112; app.py lines 72-90; callback_handler.py lines 9-22.
- external: python-telegram-bot, env: BOSS_TELEGRAM_ID, ACCOUNTS_CHAT_ID, WEBAPP_URL
- parameterise: Recipient resolution by role from the DB; one formatter with escaping (HTML mode plus html.escape); event templates; retry with backoff; delivery log table; multiple approvers.
- evidence: Exercised by the live flow; no tests; about 40 lines use legacy Markdown parse mode with no escaping; two parallel implementations differ.

## expenseflow / telegram-notification-templates  [experience]  reuse=4 maturity=3 coupling=medium effort=M
- name: Telegram notification, welcome and list message templates with inline keyboards
- paths: tools/notify.py, bot/handlers/status_handler.py, bot/handlers/start_handler.py, bot/handlers/callback_handler.py, app.py:346-447
- summary: Consistent pattern: bold headline, blank line, one emoji-prefixed bold-label line per field, closing next-step sentence, short ID in backticks, money as rupee sign plus :,.2f. Photo-caption variant with text fallback. Keyboards: Approve/Reject, Mark as Paid, Open Dashboard plus Request Login Link, per-role welcome with command list. Actor confirmation echoes carry a dashboard link. Lists truncate at 4000 chars.
- interface: notify_boss, notify_accounts, notify_employee_approved/rejected/paid(bot, expense); _expense_line; get_dashboard_markup(); _notify(chat_id, text, button_text, button_url, button_data)
- external: python-telegram-bot 21.x
- parameterise: Template registry keyed by event with typed fields, single parse mode (HTML with escaping), shared status map and Intl-style formatters, domain nouns (expense, narration, boss, accounts) from config, locale files.
- evidence: In production; progress.md lists the inline dashboard buttons. Mixed parse modes (legacy Markdown and HTML) with unescaped user text; western grouping differs from dashboard lakh grouping; status emoji colours disagree with dashboard badges; developer 'Local Testing Notice' copy shown to users.

## getfit / owner-morning-summary  [platform]  reuse=3 maturity=4 coupling=medium effort=M
- name: Owner morning summary message
- paths: src/modules/summary/owner-summary.ts, src/modules/summary/settings.ts, src/server/owner-summary.ts, src/server/views/owner-summary.ts, src/server/owner-summary.test.ts, src/app/actions/owner-summary.test.ts, e2e/owner-summary.spec.ts
- summary: Builds a short daily WhatsApp/SMS summary from existing figures and sends it once per local day through the staff transport; the tick calls runDueOwnerSummaries.
- interface: runDueOwnerSummaries(now), summary builders
- external: AUTOMATIONS_DAILY_AT
- parameterise: Figures included and the send time per tenant.
- evidence: Unit, action and e2e tests (summary has 2 test files and 18 cases).

## harness / telegram-bot-skeleton  [platform]  reuse=3 maturity=4 coupling=medium effort=S
- name: Telegram bot skeleton with one-time-code linking
- paths: server/telegram.ts
- summary: The user's own Telegram bot (token kept in the secret store). The chat is linked by a one-time code, private work is never named in messages, 60 messages per hour cap, and a /lockdown command.
- interface: start(botToken), link(code), send(text) with privacy filter.
- external: Telegram Bot API, secret-store-and-redactor
- parameterise: Swap the command set and the message formatter. GOTCHAS: long-poll offset must be persisted or restarts replay updates.
- evidence: TESTS: tests/runtime/telegram.test.ts, control-telegram.test.ts.

## isw / whatsapp-cloud-api-pipeline-inbox  [platform]  reuse=4 maturity=3 coupling=medium effort=M
- name: WhatsApp Cloud API template pipeline with caps, quiet hours and shared inbox
- paths: packages/db/src/whatsapp-send.ts, apps/web/lib/comms/whatsapp.ts, apps/web/lib/comms/audience.ts, apps/web/lib/comms/roles.ts, apps/web/app/api/webhooks/whatsapp, apps/web/app/api/internal/flush-queued-whatsapp, apps/web/app/(dashboard)/comms, apps/web/components/comms, packages/db/prisma/schema.prisma (Message, Thread, MessageTemplate)
- summary: One template pipeline: consent check, frequency caps (4 per 24 h and 2 per 7 d outside event windows) enforced under a Postgres advisory lock together with the Message reservation, quiet hours 21:00-08:00 in the edition timezone, queued messages expire after 24 h, 15 s provider timeout, positional Cloud API parameters. Session replies only inside the 24 h window, by a human, from the shared inbox. Signed webhook for delivery status and inbound.
- interface: sendWhatsApp(SendWhatsAppInput) via lib/comms/whatsapp.ts over packages/db whatsapp-send.ts; FrequencyCapExceededError, WHATSAPP_DAILY_CAP 4, WHATSAPP_WEEKLY_CAP 2, WHATSAPP_QUEUE_EXPIRY_MS 24 h, isWhatsAppQuietHours(tz), quietHoursEnd(tz), isEventDay(edition, now), renderWhatsAppTemplate, templatePlaceholders, missingTemplateVariables, whatsappBodyParameters, whatsappProviderMode(); inbound webh…
- external: WHATSAPP_PROVIDER, WHATSAPP_ACCESS_TOKEN, WHATSAPP_PHONE_NUMBER_ID, WHATSAPP_APP_SECRET, WHATSAPP_WEBHOOK_VERIFY_TOKEN
- parameterise: Caps and quiet hours as config; timezone from tenant; provider interface to allow other BSPs.
- evidence: ADR 0002 and 0011 (session replies); specs on sequences and send-failure escalation; dev provider tested only. Never sent through Meta; templates are not yet approved.

## nitksaa / bulk-send-guardrails  [platform]  reuse=3 maturity=4 coupling=medium effort=L
- name: Bulk email safety: sending-domain guard, preflight policy, circuit breaker, daily cap, warming, unsubscribe and suppression
- paths: src/lib/email/guard.ts, src/lib/email/policy.ts, src/lib/outreach/rates.ts, src/lib/outreach/warming.ts, src/lib/outreach/send.ts, src/lib/outreach/unsubscribe.ts, src/lib/outreach/segment.ts, src/lib/outreach/campaigns.ts, src/lib/outreach/shared.ts, src/lib/outreach/alerts.ts, tests/e2e/security/send-loop-fr33.spec.ts
- summary: assertBulkSendDomain forces mail from a strict subdomain of a root domain; bulkSendPreflight (pure) orders checks bulk_disabled, sending_domain, circuit_breaker, no_recipients, daily_cap, confirmation; the send loop re-checks breaker, cap, kill switch, unsubscribe and deliverability between every chunk; circuit breaker uses rolling 7-day distinct messages with hard bounces only, compares the raw quotient and gates on a minimum volume; suppression is keyed on normalised value so it survives merges; unsubscribe link never expires and is idempotent.
- interface: assertBulkSendDomain(from), bulkSendPreflight(input), confirmationRequired(count, threshold), getDailySendUsage/recordSends, issueUnsubscribeToken/unsubscribeUrl, WARMING_RUNGS.
- external: bulk_send_enabled, daily_send_cap, bulk_confirm_threshold, bounce_rate_threshold_pct, complaint_rate_threshold_pct, circuit_breaker_min_volume
- parameterise: Still-open hole: guard.ts does not check that MAIL_ROOT_DOMAIN is a registrable domain (org, co.uk accepted); add a public-suffix check. Segment code is roster-specific; extract only the policy, breaker, suppression and unsubscribe parts.
- evidence: tests/unit/outreach (13 files) plus e2e acceptance/outreach.spec.ts and send-loop spec; AUDIT D2, D12, D14, D15 list the bugs found and fixed.

## picasso / alerts-dedupe-sweep  [platform]  reuse=4 maturity=3 coupling=low effort=S
- name: Alert table with condition-keyed dedupe and sweep
- paths: src/lib/ledger/alerts.ts, src/lib/ledger/raise.ts, src/server/queries/ops.ts, src/lib/db/schema/governance.ts
- summary: alerts has a unique (tenant, dedupe_key). raiseAlert upserts by a key that encodes the condition (brand + period, credential + health, job), not the moment ...
- interface: raiseAlert(tx, AlertInput) -> RaisedAlert; sweepAlerts(tx, SweepArgs) -> SweepResult; openAlerts(...); BLOCKED_JOB_ALERT_AFTER_MS (1 hour).
- external: JOB_BLOCKED_ALERT_MINUTES, alerts table
- parameterise: Alert kinds; delivery channel (none today, in-app only: no email or push).
- evidence: tests/unit/ledger/alerts.db.test.ts.

## planet-group / newsletter-html-email-template  [experience]  reuse=4 maturity=3 coupling=medium effort=M
- name: Weekly dispatch HTML + text email template
- paths: tools/newsletter.mjs
- summary: 600px table-based inline-styled email: green header, optional sponsor block, latest guides, upcoming events, registry picks, dark footer; also .txt and .json meta. Compiled per city on demand.
- interface: node tools/newsletter.mjs <city/--all>
- external: 
- parameterise: Uses a different palette (#14532D green, #C2410C) from the Brisk site: align tokens; add dark-mode meta, preheader, unsubscribe footer, MJML or react-email.
- evidence: cities/goa/newsletters/2026-12-11.{html,txt,json} exist; dashboard previews it in an iframe.

## web-dashboard / outreach-send-gate-and-cadence  [platform]  reuse=3 maturity=4 coupling=high effort=L
- name: Outreach send gate, cadence and opt-out handling
- paths: src/outreach.js, src/cadence.js, src/inbound.js
- summary: A single send() gate with about 15 refusals (do-not-contact keyed by contact detail, 20 h gap, in-flight claim before the first await, hourly caps WhatsApp 20 / email 40 / call 15, stale audit over 30 d, repeated-failure channel skipping), a 5-touch sequence on days 0/3/8/15/25, WhatsApp via AiSensy templates, email via Brevo, calls via a vendor-agnostic webhook, and inbound reply handling that records opt-outs.
- interface: outreach: send, gate, sendWhatsApp, sendEmail, dispatchCall, logTouch, DEFAULT_LIMITS; cadence: DEFAULT_SEQUENCE, nextTouch, schedule, dueNow, isOptOut, deadChannels; inbound: read, apply
- external: AISENSY_API_KEY, AISENSY_WEBHOOK_SECRET, BREVO_API_KEY, BREVO_WEBHOOK_SECRET, OUTREACH_FROM_EMAIL, OUTREACH_FROM_NAME, OUTREACH_REPLY_TO, CALL_WEBHOOK_URL, CALL_WEBHOOK_TOKEN
- parameterise: Channels, limits and sequence; the gate-as-single-choke-point design is the reusable idea. No working-hours rule and no consent record exist.
- evidence: About 16 smoke titles mention outreach or gate. Only the first 300 lines of outreach.js read.

## clinicos / messaging-dispatcher-comm-logs  [platform]  reuse=5 maturity=2 coupling=medium effort=M
- name: Messaging dispatcher with communication log
- paths: backend/src/services/communication.js, backend/migrations/006_communication_audit.sql, backend/migrations/025_expand_communication_logs.sql, frontend/src/hooks/useComms.js
- summary: sendMessage routes a channel to a provider function and always writes a communication_logs row with status and error; providers are console.log stubs.
- interface: sendMessage({tenantId, patientId, appointmentId, channel, messageType, templateName, variables, phone}), getPatientCommsHistory.
- external: AiSensy (not called), MSG91 (not called)
- parameterise: Provider adapters, templates, retries, delivery webhooks, per-tenant quotas.
- evidence: Stubs verified by reading; delivered and read statuses never set; CHECK drift required migration 025.

## legalflow / telegram-notifier-fanout  [platform]  reuse=5 maturity=2 coupling=medium effort=M
- name: Role + assignment notification fan-out via Telegram
- paths: tools/ecourts_sync.py (_send_telegram L170-183, notify_update L186-204), tools/reminder_engine.py (send_reminder L23-55), tools/sync_engine.py (notify_users L24-50), architecture/user_roles.md ('Notification Logic')
- summary: Resolves recipients as all active bosses plus the lawyers assigned to the case, then sends a Telegram message with a deep link back to the Mini App. Implemented three times: raw urllib JSON POST to the Bot API (ecourts_sync) and telebot (reminder_engine, sync_engine). Docs define alert tiers: High immediate, Medium 7/3/1-day reminders, Low digest. Gotchas: Markdown parse_mode with unescaped user text (titles containing _ * [ or backtick can make sendMessage fail). reminder_engine and sync_engine use **bold**, which is not legacy Markdown bold (likely renders literal asterisks or errors; not r…
- interface: notify_update(db, case, new_date); send_reminder(db, hearing, case, reminder_type); notify_users(db, case, date) (three separate copies)
- external: env: TELEGRAM_BOT_TOKEN, WEBAPP_URL, pytelegrambotapi or urllib
- parameterise: Notifier interface per channel (telegram, email, WhatsApp); recipient resolver (role + assignment); templates with proper MarkdownV2/HTML escaping; delivery-log table; retry queue.
- evidence: Sync notification described as implemented (progress.md 2026-09-01); no live delivery evidence beyond token verification; no tests.

## vep / notification-dispatcher-ladder  [platform]  reuse=5 maturity=2 coupling=low effort=M
- name: Consent-gated multi-channel notification dispatcher
- paths: apps/api/src/modules/notifications/service.ts, packages/db/src/schema/ops.ts
- summary: notify() walks a channel ladder whatsapp then sms then email, honours consentGated plus consentUserId, persists a notifications row, and delegates delivery to a NotificationSink port. Only RecordingNotificationSink exists (with failChannels for tests): the deployed build delivers nothing. A missing consent returns false silently with no record, and sends are inline and sequential.
- interface: notify(db, sink, {userId, template, payload, purpose, consentGated, consentUserId?}) -> boolean; NotificationSink.send({userId, channel, template, payload}); RecordingNotificationSink (sent[], failChannels)
- external: WhatsApp BSP (not integrated), SMS and email providers (not integrated)
- parameterise: Write real adapters; move delivery onto the outbox worker; log suppressed sends; template and locale store.
- evidence: features.test.ts and grading/pilot/dashboards tests use the recording sink

## cohost / notification-feed-item  [experience]  reuse=3 maturity=3 coupling=medium effort=S
- name: Notification feed item and list
- paths: components/notifications/NotificationItem.tsx, components/notifications/NotificationsClient.tsx, components/notifications/MarkAllReadButton.tsx
- summary: Type-to-icon/border/tint config map, timeAgo(), mark-all-read, with count surfaced in the sidebar badge.
- interface: <NotificationItem notification/>, <NotificationsClient/>, <MarkAllReadButton/>
- external: lucide-react
- parameterise: Type map and routes.
- evidence: NotificationItem derives read state from the server (is_read) and shows an inline failure message; misc-forms-feedback.test.ts asserts host forms surface server errors.

## cohost / message-template-editor  [experience]  reuse=3 maturity=3 coupling=high effort=M
- name: Message template editor with WhatsApp-style preview
- paths: components/automations/TemplateDrawer.tsx, components/automations/TemplateEditor.tsx, components/automations/RecipeCard.tsx, components/automations/RecipePreviewModal.tsx
- summary: Drawer with variable chips inserted into a textarea, live preview rendered like a WhatsApp bubble, recipe cards with role=switch toggles, blocker messages and Preview/Configure/Test send actions.
- interface: <TemplateDrawer recipe propertyId savedRecipeId messageTemplate triggerOffsetHours onClose onSaved onTextSaved/>, <RecipeCard recipe propertyId propertyName isEnabled blockers warnings deliveryChannels savedRecipeId .../>
- external: lucide-react
- parameterise: Variable catalogue, channel styling, recipe schema.
- evidence: automations-ui-copy.test.ts asserts honest wording; automations-wiring.test.ts.

## isw / wallet-passes-web-push  [platform]  reuse=3 maturity=3 coupling=low effort=M
- name: Apple/Google wallet passes and Web Push built on Node crypto only
- paths: packages/db/src/wallet, apps/club/src/lib/wallet, apps/club/e2e-wallet, apps/club/playwright.wallet.config.ts, docs/decisions/0012-club-member-card-wallet-passes.md, docs/club-member-card.md
- summary: No SDKs: Apple .pkpass is a stored ZIP plus SHA-1 manifest plus a hand-written DER CMS signature verified with OpenSSL; Google Wallet is an RS256 save-link JWT; Web Push is RFC 8291 encryption plus VAPID verified against the RFC test vector; the Apple pass-changed push is an HTTP/2 push to APNs. Partner desks have no accounts: key hash stored, signed cookie bound to the hash, a replaced link revokes all sessions.
- interface: buildPkpass(card), googleSaveLink(card), sendWebPush(subscription, payload), notify.ts, redemptions.ts, generate-vapid script.
- external: APPLE_WALLET_CERT, APPLE_WALLET_KEY, APPLE_WALLET_KEY_PASSPHRASE, APPLE_WALLET_WWDR_CERT, APPLE_WALLET_PASS_TYPE_ID, APPLE_WALLET_TEAM_ID, APPLE_WALLET_ORG_NAME, GOOGLE_WALLET_ISSUER_ID, GOOGLE_WALLET_SERVICE_ACCOUNT_EMAIL, GOOGLE_WALLET_PRIVATE_KEY, GOOGLE_WALLET_CLASS_SUFFIX, WEB_PUSH_VAPID_PUBLIC_KEY, WEB_PUSH_VAPID_PRIVATE_KEY, WEB_PUSH_SUBJECT
- parameterise: Pass layout and colours as tokens; split the generic crypto (zip, cms, web-push, apns) from the membership card model.
- evidence: club wallet Playwright project and member-card specs; RFC test vector and OpenSSL verification noted in ADR 0012. Nothing has been tried on a real phone.

## isw / sequences-drip-runner  [platform]  reuse=3 maturity=3 coupling=medium effort=M
- name: Sequence (drip) enrolment and runner
- paths: apps/web/lib/services/sequence-runner.ts, apps/web/lib/actions/sequences.ts, apps/web/lib/queries/sequences.ts, apps/web/components/sequences, apps/web/app/api/internal/run-sequences, packages/db/prisma/schema.prisma (Sequence, SequenceEnrolment)
- summary: Multi-step email or WhatsApp sequences with a unique enrolment index, step delays, consent and quiet-hour awareness, send-failure escalation to a task, and an admin UI. Runs only when the job is called.
- interface: enrol(personId, sequenceId), runDueSteps(now).
- external: INTERNAL_JOBS_SECRET
- parameterise: Trigger entity generic; steps as data; channel plug-ins.
- evidence: sequence-runner-rules, sequence-enrolment-hygiene and sequence-send-failure-escalation specs; ADR 0006 explains the no-queue boundary.

## rolo / contact-channel-deeplink-launcher  [platform]  reuse=3 maturity=3 coupling=medium effort=S
- name: Contact channel availability and deep-link launcher
- paths: lib/features/communication/domain/communication_service.dart, lib/features/communication/presentation/channel_picker_sheet.dart
- summary: CommChannel enum (phone, sms, email, whatsapp, linkedin, twitter, instagram, telegram) with ChannelInfo metadata; getAvailableChannels(contact) derives options from which contact fields exist; communicate(contact, channel, message?) builds tel:, sms:?body=, mailto:?body=, https://wa.me/<digits>?text=, t.me, x.com and instagram URLs, calls launchUrl(externalApplication) and logs an Interaction row on success.
- interface: CommunicationService(repo).getAvailableChannels(Contact), communicate(Contact, CommChannel, {message}).
- external: url_launcher 6.3.2
- parameterise: Channel registry (id, label, icon, builder, requires) and templated message variables ({first_name}); optional real provider adapters (Twilio, WhatsApp Business) behind the same interface. GOTCHAS: AndroidManifest has no <queries> entries for tel/sms/mailto/https (needed for canLaunchUrl on Android 11+); Telegram fallback t.me/<phone> is unreliable; socials JSON is read from a column the update p…
- evidence: Used from contact detail and the channel picker sheet. Logs only 'initiated' (cannot confirm delivery). No tests. Tests: None.

## ecom / resend-email-sender  [platform]  reuse=4 maturity=2 coupling=low effort=S
- name: Resend transactional email sender
- paths: email_utils.py
- summary: 59-line module posting HTML mail to the Resend REST API with is_configured() degrade-gracefully guard and two inline-styled templates (verification, password reset).
- interface: is_configured(), send_verification_email(to, username, url), send_password_reset_email(to, username, url), _send(to, subject, html)
- external: requests, env: RESEND_API_KEY, FROM_EMAIL
- parameterise: Brand and from-address default, move HTML to Jinja files, escape username, add reply_to/text part/retry, provider interface for SES or Postmark
- evidence: No tests. 10 s timeout, raise_for_status, callers swallow exceptions so failures are invisible; username is interpolated unescaped.

## legalflow / telegram-bot-webapp-launcher  [platform]  reuse=4 maturity=2 coupling=low effort=S
- name: Telegram bot /start launcher for a Mini App (polling + webhook)
- paths: tools/bot_engine.py (45 lines), main.py (telegram_webhook L150-181), architecture/case_management.md ('Webhook Logic')
- summary: pyTelegramBotAPI bot whose /start replies with a ReplyKeyboard WebAppInfo button that opens the Mini App. Two run modes: long polling (tools/bot_engine.py, infinity_polling) and a stateless webhook route POST /api/telegram/webhook, documented as the deploy-time choice. Gotchas: The webhook has no secret_token (X-Telegram-Bot-Api-Secret-Token) check, so anyone can post forged updates and make the bot message arbitrary chat ids. No code ever calls set_webhook although deployment.md says the bot engine 'will automatically try to set the webhook'. A new TeleBot is built per request; bot_engine ra…
- interface: python tools/bot_engine.py (polling); POST /api/telegram/webhook (Telegram Update JSON)
- external: env: TELEGRAM_BOT_TOKEN, WEBAPP_URL (.env.example also lists TWA_URL, unused), pytelegrambotapi
- parameterise: Bot username/welcome copy; setWebhook bootstrap with secret token on startup; command registry; one shared bot client.
- evidence: Token verified for the live bot and polling engine marked ready (progress.md); webhook path not live-tested; no tests.

## mrko / html-email-templates  [experience]  reuse=4 maturity=2 coupling=medium effort=S
- name: HTML email templates
- paths: agency-os/src/lib/emailTemplates.ts
- summary: Table-based 600 px HTML emails (proposalEmailHtml, outreachEmailHtml, invoiceEmailHtml, buildOutreachBody) with indigo-to-violet gradient header (#4f46e5 to #7c3aed), CTA button and #f9fafb footer.
- interface: 
- external: 
- parameterise: HTML-escape every interpolated string (none escaped today), tokenise colours from brand, add plain-text parts, dark-mode meta, preview route.
- evidence: Security finding: unescaped interpolation.

## stridez / notification-transports-webpush  [platform]  reuse=4 maturity=2 coupling=low effort=M
- name: Notification transports (in-app, logging email, Web Push seam) with retry
- paths: src/lib/notify/transport.ts, src/app/api/notifications/subscribe/route.ts, public/sw.js, tests/notify/transport.test.ts
- summary: A NotificationTransport interface with InAppTransport, a log-only LoggingEmailTransport and WebPushTransport over a WebPushDriver that defaults to NoopWebPushDriver; transports never throw, failures are stored and retryUnsent re-attempts up to MAX_DELIVERY_ATTEMPTS; push subscriptions are saved and removed through a subscribe route.
- interface: interface NotificationTransport; InAppTransport; LoggingEmailTransport; interface WebPushDriver; NoopWebPushDriver; WebPushTransport; transports(); transportFor; registerTransport; resetTransports; dispatch; MAX_DELIVERY_ATTEMPTS; retryUnsent; savePushSubscription; removePushSubscriptions.
- external: jose ^6 (declared, intended for VAPID signing but unused), env: none yet (no VAPID or email provider variables exist)
- parameterise: Write the real RFC 8291 and VAPID web-push driver and an email driver (SES, Resend or SMTP); add VAPID_* and email env vars.
- evidence: tests/notify/transport.test.ts (12 cases).

## isw / calling-exotel-twilio  [platform]  reuse=2 maturity=3 coupling=medium effort=M
- name: Click-to-call provider abstraction (Exotel, Twilio) with call log and guards
- paths: apps/web/lib/comms/calling.ts, apps/web/lib/comms/call-guards.ts, apps/web/lib/services/calls.ts, apps/web/lib/actions/calls.ts, apps/web/app/api/webhooks/calls, packages/db/prisma/schema.prisma (CallLog)
- summary: CALLING_PROVIDER=dev/exotel/twilio, call logging with webhook status updates, a callback token for Exotel, call guards, and notes that feed the call_notes_to_structure AI feature.
- interface: placeCall(personId, staffId), webhook handler, CallLog model.
- external: CALLING_PROVIDER, EXOTEL_SID, EXOTEL_API_KEY, EXOTEL_API_TOKEN, EXOTEL_CALLER_ID, EXOTEL_WEBHOOK_TOKEN, TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_CALLER_ID
- parameterise: Useful only for sales-heavy apps; keep as optional module.
- evidence: Dev provider only; the launch check adds an Exotel callback-token rule. No dedicated spec confirmed.

## mrko / whatsapp-aisensy-sender  [platform]  reuse=3 maturity=2 coupling=low effort=S
- name: AiSensy WhatsApp campaign sender
- paths: agency-os/src/app/api/outbound/whatsapp/route.ts
- summary: Authenticated route that calls the AiSensy campaign API with template params and returns a configured:false mock when the key is missing.
- interface: POST /api/outbound/whatsapp.
- external: fetch, AISENSY_API_KEY
- parameterise: Provider adapter (Twilio/Meta Cloud), template ids from settings, opt-in tracking.
- evidence: Read in full; the calling UI sends the dashboard preview URL instead of the public share link.

## mrko / notification-dropdown  [experience]  reuse=3 maturity=2 coupling=high effort=M
- name: Notification dropdown (derived alerts)
- paths: agency-os/src/components/layout/Header.tsx
- summary: Bell dropdown with a red dot; alerts are derived, not stored: overdue deliverables and invoices, sent/viewed proposals, follow-ups within 7 days; empty state 'All caught up!'.
- interface: 
- external: 
- parameterise: Make it a feed component fed by NotificationSource[] with read/unread persistence, severity tones, deep links and aria-live.
- evidence: Click-outside via a manual mousedown listener; no Escape close observed.

## planet-group / newsletter-compiler  [platform]  reuse=3 maturity=2 coupling=medium effort=M
- name: Weekly newsletter HTML/text compiler with sponsor slot
- paths: tools/newsletter.mjs, apps/dashboard/src/app/api/cities/[id]/newsletter/route.ts, apps/dashboard/src/components/cms/MonetizationTab.tsx, cities/<id>/newsletters/*
- summary: Compiles a weekly edition per tenant from the content store: latest 4 non-draft guides, next 6 upcoming events, up to 3 featured registry picks and one sponsor block (slot guide-inline, else the first active) into an email-safe table layout (600 px, inline styles), a plain-text twin and a meta JSON (subject, counts, sponsor title) plus latest.json. The dashboard previews it and can recompile. Runs in CI daily and via fleet. Gotchas: Compile-only: no ESP or SMTP integration, no send queue, no unsubscribe link or preference centre (compliance gap); subscribers just sit in cities/_network/subscr…
- interface: node tools/newsletter.mjs <cityId/--all>; GET/POST /api/cities/{id}/newsletter -> {meta, html, txt}.
- external: gray-matter, no ESP
- parameterise: Template engine (MJML or React Email); content-source adapters; send adapter (Resend/SES/Postmark) with unsubscribe tokens and bounce handling; per-tenant theme.
- evidence: Editions dated 2026-12-11 committed for six tenants. Tests: none

## cc / notification-bell-dropdown  [platform]  reuse=4 maturity=1 coupling=low effort=M
- name: Notification bell dropdown
- paths: agencyos/src/components/layout/header.tsx
- summary: Bell icon with unread badge, dropdown list with per-type icon/color (task, deadline, feedback, collaboration, review), mark one/all read, clear, click-through navigation via router.push(link). Data is a static mockNotifications array with manifesto subtext.
- interface: notifications[] = {id,type,title,message,subtext,time,read,link}; markAsRead, markAllAsRead, clearNotification
- external: lucide-react, next/navigation
- parameterise: Notification table + API (list, mark read), delivery channels (email/WhatsApp/Telegram/push), per-user preferences, realtime or polling, relative-time formatting
- evidence: UI only; no persistence or sender anywhere in the repo; PRD lists WhatsApp/Telegram as unbuilt

## edubuddy / attention-budget-notification-ledger  [platform]  reuse=4 maturity=1 coupling=medium effort=L
- name: Per-recipient notification budget (Attention Ledger) schema
- paths: src/db/schema/comms.ts, src/lib/datetime.ts
- summary: Tiers (emergency to informational), per-school attention_policies (daily cap, quiet hours, digest time), per-family-per-day attention_budgets, attention_spend debit lines with outcomes (delivered, deferred_to_digest, suppressed_quiet_hours, suppressed_preference, failed), preferences, messages, deliveries and digests.
- interface: tables attention_policies, attention_budgets, attention_spend, notification_preferences, messages, message_deliveries, digests; isWithinQuietHours.
- external: 
- parameterise: family -> recipient; tiers and categories as config; implement dispatch(), digest batcher and impact preview.
- evidence: Schema plus isWithinQuietHours only. src/server/comms/attention.ts, which CLAUDE.md calls the only door for notifications, does not exist.

## mrko / chat-channel-ui  [experience]  reuse=2 maturity=2 coupling=high effort=M
- name: Channel chat UI
- paths: agency-os/src/app/(dashboard)/dashboard/chat/page.tsx
- summary: Channel list plus message pane, rounded-2xl bubbles, Today/Yesterday day headers, emoji reactions, share menu, mobile list/pane toggle.
- interface: 
- external: 
- parameterise: Presentation only (local store, no realtime); split ChannelList, MessageList, Composer.
- evidence: Source-read.

## edubuddy / whatsapp-voice-surface-schema  [platform]  reuse=3 maturity=1 coupling=medium effort=L
- name: WhatsApp flow sessions and voice interaction schema
- paths: src/db/schema/comms.ts
- summary: whatsapp_sessions (12 flow states, context json, step-up verification, expiry), whatsapp_events, voice_interactions (ASR and intent confidence, authorised student ids, refusal flag, latency), conversations and messages with SLA fields.
- interface: tables whatsapp_sessions, whatsapp_events, voice_interactions, conversations, conversation_messages.
- external: WhatsApp BSP (not chosen), ASR/TTS (not chosen)
- parameterise: Flow enum and refusal rules per product; refusal must not disclose that another child exists.
- evidence: Schema only; no BSP, ASR or telephony integration chosen (PRD open question).

## rolo / notification-center-sheet  [experience]  reuse=3 maturity=1 coupling=low effort=S
- name: Notification list sheet
- paths: lib/features/dashboard/presentation/dashboard_screen.dart
- summary: Bottom sheet with title/close and tinted-icon notification tiles (icon circle, title, relative time, subtitle). Content is hard-coded; the layout puts Expanded in a min-size Column.
- interface: _NotificationsSheet, _NotificationTile({icon, color, title, subtitle, time})
- external: phosphor_flutter
- parameterise: NotificationList(items[], onTap, onMarkRead) with unread dot, grouping by day, empty state.
- evidence: Static content only. No tests (repo has no test/ dir).
