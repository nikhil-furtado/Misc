# payments-billing  (38 modules in 13 repos)

Each entry: repo / module id, scores, source paths, summary, interface, external deps, what to parameterise.

## getfit / money-engine-paise  [platform]  reuse=5 maturity=5 coupling=low effort=S
- name: Paise money engine (bigint, allocation, GST, INR formatting)
- paths: src/lib/money.ts, src/lib/money.test.ts, src/modules/billing/money.test.ts
- summary: All money is bigint paise. Provides largest-remainder allocate(), half-up mulDivRound, day and plan-change proration, versioned GST splitting (SAC 999723, 500 bp), inclusive-price back-out, interstate detection, Indian-grouped formatINR with lakh/crore compaction, and rupee-string parsing. Zero dependencies.
- interface: allocate, mulDivRound, prorateDays, proratePlanChange, splitGst, gstFromInclusive, isInterstate, TAX_RATE_VERSIONS, formatINR (+compact), paiseFromRupeeString, toDecimalString, CRORE_PROMOTION_PAISE, LAKH_PROMOTION_PAISE
- external: 
- parameterise: Move currency symbol, digit grouping and the GST/SAC constants behind a TaxRegime/Locale object so a non-India app can supply its own; keep allocate/mulDivRound/proration as-is.
- evidence: src/lib/money.test.ts and src/modules/billing/money.test.ts; the compact-format rounding bug and its fix are documented in code comments; wired into npm test via the zero-float lint.

## cohost / stripe-subscription-billing-engine  [platform]  reuse=5 maturity=4 coupling=medium effort=L
- name: Stripe subscription engine: events are triggers, plan derived from current subscriptions
- paths: lib/billing/subscription.ts, lib/billing/customer.ts, lib/billing/deadline.ts, lib/billing/quantity.ts, lib/billing/throttle.ts, lib/billing/api-error.ts, lib/stripe/client.ts, lib/stripe/webhooks.ts, app/api/webhooks/stripe/route.ts, app/api/stripe/checkout/route.ts, app/api/stripe/portal/route.ts
- summary: A pure, port-injected core (applyBillingEvent(event, ports)) where every webhook event only triggers a re-listing of the customer's CURRENT subscriptions, from which the plan is derived, confirmed by a bounded re-read loop (3 rounds) and written by atomic compare-and-set; leftover unpaid or paused subscriptions are cancelled once an active/trialing one exists; billed quantity is converged to the active property count; one Stripe customer per host via an idempotency key bucketed per minute; Stripe calls are bounded (8 s, no retries).
- interface: applyBillingEvent, derivePlanFromSubscriptions, reconcileProfile, cancelSupersededSubscriptions, healQuantity, convergeQuantity, isPermanentDataError, isWebhookEvent, desiredQuantity; resolveCustomerId, customerCreateKey; withDeadline; THROTTLE_POLICIES, throttle; getStripe, getQuickStripe, getOrCreateStripeCustomer, listCustomerSubscriptions, syncSubscriptionQuantity, readSubscriptionSummary, cr…
- external: stripe@17.7.0, env STRIPE_SECRET_KEY, env STRIPE_PRICE_ID_PER_PROPERTY, env STRIPE_WEBHOOK_SECRET, Stripe events: checkout.session.completed, customer.subscription.created/updated/deleted, invoice.payment_failed, invoice.paid, invoice.upcoming
- parameterise: Pricing model (per-property quantity: desiredQuantity min 1), plan vocabulary (PLAN_VALUES), tenant table names behind the ports, throttle policies, metadata key (still named supabase_user_id on Stripe customers; rename for a new app), apiVersion pin.
- evidence: Tests: billing-subscription, billing-customer, billing-deadline, billing-quantity-converge, billing-throttle, billing-webhook-shape, billing-api-error. Open items in TODO.md are copy and owner decisions, not engine bugs.

## evntx / money-primitives-inr  [platform]  reuse=4 maturity=5 coupling=low effort=S
- name: Integer money, rate and quantity primitives with Indian formatting
- paths: packages/domain/money/src/paise.ts, packages/domain/money/src/format.ts, packages/domain/money/src/parse.ts, packages/domain/money/src/dates.ts
- summary: Money as integer paise, rates as basis points, quantities as milli-units; half-away-from-zero rounding, largest-remainder allocate(), mulDivRound with a BigInt fallback
- interface: paise.ts: allocate, mulDivRound, mulQtyMilli, mulQty, applyBps, bpsOf, splitInclusive, roundToRupee, sum, add, sub
- external: none (pure TypeScript)
- parameterise: Currency symbol, grouping style and the FY start month
- evidence: 53 money tests including fast-check properties (docs); used by every module; docs/modules/money.md.

## evntx / double-entry-ledger-engine  [platform]  reuse=4 maturity=5 coupling=medium effort=L
- name: Append-only double-entry ledger with idempotent posting and maintained balances
- paths: packages/domain/ledger/src/accounts.ts, packages/domain/ledger/src/builders.ts, packages/domain/ledger/src/entry.ts, packages/domain/ledger/src/projection.ts
- summary: Pure builders produce balanced entry drafts with a deterministic postingKey, memo accounts, reversals and assertBalanced
- interface: core/ledger/posting.ts: postLedger(ctx, draft, {entryDate}) -> {entryId, postingKey, duplicate, skipped}
- external: @manch/money, drizzle-orm
- parameterise: Chart of accounts (ACCOUNT_INFO) and EVENT_BALANCE_FIELDS are event-agency specific
- evidence: 31 ledger tests with property tests (fast-check) plus core ledger.test.ts; docs/modules/ledger.md.

## isw / money-minor-units-currency  [platform]  reuse=5 maturity=4 coupling=low effort=S
- name: Money as integer minor units with per-currency totals and a disabled-currency list
- paths: packages/metrics/src/money.ts, packages/ui/src/lib/format.ts, apps/web/lib/currency.ts, apps/web/lib/gst.ts, apps/web/lib/api/club-pricing.ts
- summary: Rule: integer minor units plus ISO currency, never floats, and never a total across currencies (sumByCurrency returns one entry per currency, INR first). DISABLED_CURRENCIES switches a currency off for new records while keeping existing ones displayable; the matching HIDDEN_CURRENCIES list in the UI package must stay identical and a spec enforces that. gst.ts holds India GST maths (18 percent, export of service).
- interface: sumByCurrency(items, currencyOf, minorOf), isCurrencyEnabled(code), currencyDisabledMessage(code), formatMoney.
- external: none beyond TypeScript
- parameterise: Single source for the currency list shared by metrics and UI (the duplication is a known smell); tax logic as a plug-in per country.
- evidence: club-currency.spec.ts, signing-invoice-currency.spec.ts, a spec that keeps the two disabled lists identical; PRD section 6 money rules.

## stridez / billing-webhook-idempotent  [platform]  reuse=5 maturity=4 coupling=medium effort=M
- name: Signed webhook intake with exactly-once transaction
- paths: src/lib/billing/signature.ts, src/lib/billing/webhook.ts, src/app/api/billing/webhook/route.ts, tests/billing/webhook.test.ts, tests/billing/api.test.ts
- summary: HMAC-SHA256 over the raw body compared in constant time (x-razorpay-signature, x-razorpay-event-id), the signature verified before anything is written, a unique (provider, provider_event_id) index in webhook_events for idempotency, and payment, subscription, invoice and entitlement written in a single transaction. The simulator signs with a key derived from AUTH_SECRET.
- interface: SIGNATURE_HEADER; EVENT_ID_HEADER; signPayload; verifySignature; verifyCheckoutSignature; handleWebhook; handleWebhookRequest; webhookEventStatus; POST /api/billing/webhook.
- external: node:crypto, env: RAZORPAY_WEBHOOK_SECRET, AUTH_SECRET
- parameterise: Make the event-to-state mapping a table so another provider can register; keep the verify-then-store-then-act order.
- evidence: tests/billing/webhook.test.ts (18) and tests/billing/api.test.ts (18).

## cohost / trial-plan-entitlement-lifecycle  [platform]  reuse=4 maturity=4 coupling=medium effort=M
- name: Trial, plan vocabulary and entitlement gating
- paths: lib/billing/plans.ts, lib/billing/entitlement.ts, lib/billing/lifecycle.ts, lib/billing/reminder.ts, app/api/billing/trial-reminder/route.ts, components/billing, app/(dashboard)/billing
- summary: Plan states (trial / active / past_due / paused / cancelled), PAYING_PLANS for segmentation, hasEntitlement()/enforcementEnabled() behind an ENFORCE_SUBSCRIPTION flag so enforcement can be switched on after launch, a pure copy module (lifecycle.ts) that only claims 'automations pause' when enforcement is on, and an at-most-once trial-reminder cron.
- interface: PLAN_VALUES, PAYING_PLANS, isPlanValue; hasEntitlement(profile), entitlementReason, enforcementEnabled(); remindOnce; lifecycle copy helpers.
- external: env ENFORCE_SUBSCRIPTION, env INTERNAL_SYNC_SECRET (trial-reminder cron)
- parameterise: Trial length (14 days, 21 when referred), plan names, copy in lifecycle.ts (INR 999 per property per month, one-property minimum).
- evidence: Tests: billing-plans, billing-entitlement, billing-lifecycle, billing-paying-plans, billing-reminder, billing-trial-ring, billing-page-wiring.

## getfit / gst-invoicing-core  [platform]  reuse=4 maturity=4 coupling=medium effort=L
- name: GST invoicing core (numbering, credit notes, place of supply, notes frozen at issue)
- paths: src/modules/billing/invoice.ts, src/modules/billing/pricing.ts, src/modules/billing/proration.ts, src/modules/billing/place-of-supply.ts, src/modules/billing/gst-states.ts, src/modules/billing/amount-words.ts, src/modules/billing/invoice-notes.ts, src/modules/billing/carry.ts, src/modules/billing/receipts.ts, src/modules/billing/errors.ts
- summary: Issues financial-year-numbered tax invoices (AKH/2026-27/000123) and a separate credit-note series with negative amounts, freezes issued documents with Object.freeze, derives CGST/SGST vs IGST from place of supply (PlaceOfSupplyMismatchError), writes amounts in words and freezes notes at issue time.
- interface: invoice.ts issue/credit-note builders and series numbering; place-of-supply resolver; amount-words; receipts
- external: 
- parameterise: Series prefix, financial-year start, seller GSTIN/state, SAC/HSN code and line-item shape; pricing.ts is membership-specific (tax-inclusive plan prices backed out of gross, family and corporate payers, add-on plans on one invoice, statutory rate from TAX_RATE_VERSIONS beating the plan's configured rate).
- evidence: src/modules/billing has 15 test files and 134 cases (invoice, pricing, proration, place-of-supply, gst-states, amount-words, invoice-notes, receipts).

## stridez / payment-provider-abstraction  [platform]  reuse=4 maturity=4 coupling=medium effort=M
- name: Payment provider interface with Razorpay and a deterministic simulator
- paths: src/lib/billing/provider.ts, src/lib/billing/razorpay.ts, src/lib/billing/simulated.ts, src/lib/billing/checkout.ts, src/app/api/billing/checkout/route.ts, tests/billing/provider.test.ts, tests/billing/checkout.test.ts
- summary: PaymentProvider (createOrder, createSubscription, fetchPayment, verifyWebhookSignature, cancelSubscription) selected by has.razorpay(): RazorpayProvider uses plain fetch with Basic auth and a 15-second timeout, SimulatedProvider needs no credentials and signs its own webhooks. Includes the RBI mandate rules (assessMandate and assertMandateIsChargeable, Rs 15,000 AFA exemption cap in paise), checkout that creates a pending payment and grants nothing, and a setPaymentProvider test seam.
- interface: interface PaymentProvider; paymentProvider(); setPaymentProvider(p); assessMandate; assertMandateIsChargeable; AFA_EXEMPTION_CAP_PAISE; listPlans; planByCode; startCheckout; findPendingPayment.
- external: env: RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET, RAZORPAY_WEBHOOK_SECRET, node fetch (no Razorpay SDK)
- parameterise: Add a Stripe adapter behind the same interface; make the mandate rules an India-only plug-in; turn plan seeding into config.
- evidence: tests/billing/provider.test.ts (23), tests/billing/checkout.test.ts (14).

## stridez / subscription-state-machine  [platform]  reuse=4 maturity=4 coupling=medium effort=M
- name: Total subscription state machine with grace period and reconciler
- paths: src/lib/billing/subscriptions.ts, tests/billing/subscriptions.test.ts
- summary: States trialing, active, past_due, grace, cancelled, expired with an explicit TRANSITIONS table that throws SubscriptionTransitionError on illegal pairs, GRACE_DAYS of 7, syncEntitlement that keeps the entitlements row aligned, cancel and resume, a processDueSubscriptions reconciler, and NON_PAYMENT_PRESERVED_TABLES recording that data is never deleted for non-payment.
- interface: SUBSCRIPTION_STATES; GRACE_DAYS; TRANSITIONS; nextState; canTransition; eventsFrom; stateGrantsPremium; applySubscriptionEvent; applySubscriptionEventInTx; syncEntitlement; entitlementGrantFor; cancelSubscription; resumeSubscription; processDueSubscriptions.
- external: 
- parameterise: Move plan and tier names to config; schedule processDueSubscriptions (nothing does).
- evidence: tests/billing/subscriptions.test.ts (26 cases).

## tcktng / razorpay-gateway-client  [platform]  reuse=4 maturity=4 coupling=low effort=M
- name: Razorpay client, order creation, refunds and setup diagnostics
- paths: src/lib/razorpay.ts, src/lib/razorpay-client.ts, src/lib/payments-status.ts, src/app/api/checkout/verify/route.ts, src/app/api/checkout/callback/route.ts, src/app/api/webhooks/razorpay/route.ts, docs/payments-go-live.md, scripts/lib/gateway-stub.ts
- summary: Gateway wrapper (null when unconfigured), automatic-capture orders, idempotent refunds, HMAC verification of the browser callback and webhook, and a never-leaks-a-secret status report for the admin checklist.
- interface: razorpay.ts: getRazorpay() (null without keys), mockPaymentsAllowed, mockSettlementAllowed (no gateway AND mock allowed), ORDER_PAYMENT_CAPTURE and GATEWAY_AUTO_CAPTURE_WINDOW_MINUTES (3 days), createGatewayOrder, gatewayErrorMessage (more: platform.md)
- external: razorpay 2.9.6, RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET, RAZORPAY_WEBHOOK_SECRET, RAZORPAY_WEBHOOK_SECRET_PREVIOUS, ALLOW_MOCK_PAYMENTS
- parameterise: Currency (INR paise), the SEED-/DOOR- payment id conventions, the Order/Refund models, the checklist copy (more: platform.md)
- evidence: Suites test-razorpay-setup, test-refund-gateway, test-refund-failed, test-webhook-capture (more: platform.md)

## tcktng / idempotent-payment-fulfilment  [platform]  reuse=4 maturity=4 coupling=high effort=L
- name: Three-path idempotent order fulfilment (verify, webhook, reconcile)
- paths: src/lib/fulfil.ts, src/lib/checkout-orders.ts, src/lib/promo.ts, src/lib/jobs/reconcile-payments.ts, src/lib/jobs/expire-orders.ts, src/app/api/checkout/, src/app/api/webhooks/razorpay/route.ts, docs/designs/money-map.md, scripts/test-fulfil.ts
- summary: Payment confirmation by three independent paths (browser verify, webhook, 5-minute reconcile job) that all call one idempotent fulfilPaidOrder built on conditional updateMany claims, with a refund path for every way a paid order cannot be honoured.
- interface: fulfil.ts: fulfilPaidOrder(params) returning a FulfilResult (fulfilled, duplicate, oversold, event_cancelled, not_found, not_pending, plus promo_exhausted in the money-map design), OversoldReason, sendFulfilmentNotifications(orderId) (more: platform.md)
- external: Prisma transactions, Razorpay
- parameterise: Everything between the claim and the refund is ticketing specific (TicketType stock, add-ons, seats, waitlist) (more: platform.md)
- evidence: Suites test-fulfil, test-fulfil-claim-race, test-fulfil-refund-trace, test-checkout-races, test-promo-cap (more: platform.md)

## clinicos / invoicing-engine  [platform]  reuse=5 maturity=3 coupling=medium effort=M
- name: Invoicing engine with stock deduction trigger
- paths: backend/src/services/billing.js, backend/src/routes/billing.js, backend/migrations/005_billing.sql, backend/migrations/021_inventory.sql, frontend/src/hooks/useBilling.js, frontend/src/pages/Billing.jsx, frontend/src/pages/NewInvoice.jsx, frontend/src/pages/InvoiceDetail.jsx
- summary: Invoices, items and payments with status machine draft/sent/partial/paid/cancelled, generated balance column, service catalogue and a plpgsql trigger that deducts or returns inventory on status change.
- interface: services/billing.js create, items, payments, status; routes/billing.js; useBilling hooks.
- external: 
- parameterise: Catalogue, tax model, currency, number format via sequence module.
- evidence: Service-level tests in scratch; invoice numbers use Date.now() slices (collision risk); GST-specific tax model.

## ecom / stripe-checkout-portal-webhooks  [platform]  reuse=5 maturity=3 coupling=medium effort=M
- name: Stripe Checkout, Billing Portal and webhook subscription sync
- paths: billing.py:166-291, app.py:316-510, db.py:283-364
- summary: Subscription and one-time credit-pack Checkout sessions with user_id/plan_id/kind metadata, portal sessions, signature-verified webhook handling checkout.session.completed, customer.subscription.created/updated/deleted, invoice.paid, invoice.payment_failed, mirrored into a subscriptions table with COALESCE-preserving upsert.
- interface: create_subscription_checkout, create_checkout_session, create_portal_session, get_subscription, parse_webhook(payload, sig); routes /billing/subscribe, /billing/checkout, /billing/portal, /billing/webhook; db.upsert_subscription, set_subscription_status, get_subscription_by_stripe_id, active_plan_id
- external: stripe>=15.0.0, env: STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET
- parameterise: Plan/pack catalogue, product display names, stored Stripe Price IDs instead of inline price_data (portal plan switching), status-to-entitlement mapping (past_due loses access immediately), success/cancel URLs, add event-id idempotency table and unique index
- evidence: No tests or webhook fixtures. Deploy descriptors declare the Stripe env vars; code has fallback-to-metadata and invoice.paid usage-period logic recorded in comments. Risks: check-then-insert idempotency, no event ordering guard, Stripe API drift on current_period_* location.

## ecom / quota-then-wallet-metering  [platform]  reuse=5 maturity=3 coupling=medium effort=M
- name: Atomic plan-quota-then-credit-wallet usage metering
- paths: db.py:244-438, app.py:121-137, tasks.py:33-71
- summary: consume_scrape draws from a per-period usage_monthly counter with INSERT ... ON CONFLICT DO UPDATE ... WHERE used < quota RETURNING, then falls back to a credits wallet UPDATE ... WHERE credits > 0 RETURNING plus a signed credit_transactions ledger; billing_state() exposes plan/quota/used/remaining/credits for UI and API.
- interface: consume_scrape(user_id, quota) -> 'plan'/'credit'/None; add_credits(user_id, amount, description, stripe_session_id); get_credits; get_usage; reset_usage(user_id, period_start); billing_state(user_id); credit_transaction_exists(session_id)
- external: psycopg2
- parameterise: Metered unit and ledger descriptions, multiple meters, rollover/overage policy, admin adjustment actor, wrap meter + side effect in one transaction, per-unit idempotency keys
- evidence: No tests. Atomicity and 'bill only for data received' are recorded design decisions in comments; admin stats comment records that plan-quota scrapes bypass the ledger. Risks: re-metering on job requeue, period-key split if subscription lacks period dates.

## isw / payments-gateway-hosted-checkout  [platform]  reuse=5 maturity=3 coupling=medium effort=L
- name: Razorpay and Stripe hosted checkout with webhook as source of truth
- paths: apps/web/lib/payments, apps/web/lib/services/order-payment.ts, apps/web/lib/services/ticket-holds.ts, apps/web/lib/services/invoice-lifecycle.ts, apps/web/lib/actions/payments-review.ts, apps/web/app/api/webhooks/payments, apps/web/app/api/internal/reconcile-payments, apps/club/src/lib/payment-gateways, apps/club/src/lib/services/club-checkout.ts, apps/web/e2e-gateway, packages/db/prisma/schema.prisma (Order, Payment, PaymentEvent)
- summary: Raw fetch clients, no SDKs. PAYMENTS_PROVIDER=dev/razorpay/stripe/auto. Hosted checkout through Razorpay Payment Link or Stripe Checkout Session; the signed webhook is truth, never the browser redirect. confirmOrderPayment claims PENDING to PAID with a conditional update inside a transaction together with capacity; amount and currency must match; one gateway payment id can pay only one order; a durable POST_PAYMENT_PENDING/DONE marker makes follow-up recoverable; holds last 60 minutes and the gateway session 45; reconcile on read and by sweep; PaymentEvent NEEDS_REVIEW feeds a Finance review …
- interface: resolvePaymentProvider(currency, env) -> { ok, provider } or a plain reason (the provider can be chosen per currency in auto mode); createHostedSession(gateway, input), fetchHostedSession, fetchGatewayPayment, classifyGatewayReference; createHeldOrder (ORDER_HOLD_MINUTES 60, GATEWAY_SESSION_MINUTES 45, MAX_OPEN_HOLDS_PER_BUYER 3); confirmOrderPayment(orderId, claim) -> ConfirmOutcome; announceOrd…
- external: PAYMENTS_PROVIDER, RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET, RAZORPAY_WEBHOOK_SECRET, RAZORPAY_API_BASE_URL, STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET, STRIPE_API_BASE_URL, CHECKOUT_ALLOWED_RETURN_ORIGINS
- parameterise: Generic Order/Payment model with line items and capacity hooks; GST invoice rules moved out; one copy of the gateway clients shared by all apps; pluggable provider list.
- evidence: payments-clients, payments-webhook, payments-recovery, payments-to-review, checkout, invoice-payment-race, registration-payment-status specs; mock gateway (apps/web/e2e-gateway/mock-gateway.ts) with orders-gateway and memberships-gateway specs; ADR 0011 (memberships verify payment with the gateway)…

## ecom / plan-catalog-multicurrency-pricing  [platform]  reuse=4 maturity=3 coupling=medium effort=S
- name: Data-driven plan catalogue with USD/INR pricing and geo currency resolution
- paths: billing.py:1-163, app.py:94-118, templates/pricing.html
- summary: PLANS, CREDIT_PACKS and CURRENCIES in minor units, resolve_currency (override > session > CDN country header > Accept-Language) and plans_for_currency/packs_for_currency decorating display prices, per-month and per-scrape labels.
- interface: PLANS, FREE_PLAN, CREDIT_PACKS, CURRENCIES, resolve_currency(country, override), money(minor, currency), get_plan, plan_quota, plan_has_api, plans_for_currency(currency, interval), packs_for_currency(currency); app.visitor_currency()
- external: headers: CF-IPCountry, X-Vercel-IP-Country, X-Country-Code
- parameterise: Plan ids, quotas, per-currency minor-unit prices, api_access flags, feature bullets, INR country set, annual multiplier (10x), metered unit name; load from config or DB
- evidence: No tests. Author comment records the INR-for-India, USD-elsewhere decision and annual = 10x monthly. Marketing features (priority queue, history retention) are not enforced by code.

## edubuddy / ledger-event-engine  [platform]  reuse=4 maturity=3 coupling=medium effort=L
- name: Event-sourced double-entry ledger engine
- paths: src/server/ledger/engine.ts, src/db/schema/fees.ts, src/server/ledger/engine.test.ts
- summary: postEvent is the single writer of an append-only ledger: one transaction does an idempotency lookup, asserts debits equal credits, assigns a per-tenant seq, chains a SHA-256 hash to the previous event and writes an audit row. Balances are always derived by SQL aggregates; recipes build balanced postings per event type.
- interface: postEvent(input, tx?) -> {id, seq, hash, deduplicated}; recipes.{charge,payment,paymentReversal,concession,lateFee,lateFeeWaiver,refund,writeOff,settlement,rteClaimRaised,rteClaimReceived}; computeEventHash; familyBalance, studentBalance, balanceByHead, collectionSummary; UnbalancedPostingError, ReasonRequiredError; LEDGER_ACCOUNTS (13 accounts); tables ledger_events (UNIQUE school_id+idempotency…
- external: drizzle-orm, node:crypto, DATABASE_URL (via db client)
- parameterise: Chart of accounts and event-type enum into a per-app registry; rename schoolId/academicYearId to tenantId/periodId; make family/student/invoice/fee-head dimensions a typed extension; REASON_REQUIRED as config. Fix before reuse: chain head is read without a lock and there is no retry on a unique violation; hash omits dimensions, payload, actor and reason.
- evidence: 5 engine tests (unbalanced rejection, derived balance, advance liability, idempotent replay, reason required), seed raises about 10,900 events through it and then runs the invariant checker. Not executed by this survey. Only recipes charge, payment, concession and lateFee are used anywhere; the oth…

## edubuddy / money-paise-kit  [platform]  reuse=4 maturity=3 coupling=low effort=S
- name: Integer-paise money arithmetic and INR formatting
- paths: src/lib/money.ts
- summary: Paise type and helpers: toPaise, toRupees, formatINR via Intl en-IN (lakh/crore grouping), formatINRCompact (L, Cr, lowercase k), parseRupeeInput, exact splitPaise and allocateProportionally (largest remainder), applyBasisPoints, percent conversions.
- interface: Paise, toPaise, toRupees, formatINR(paise,{precise}), formatINRCompact, formatCount, parseRupeeInput, splitPaise, allocateProportionally, applyBasisPoints, percentToBp, bpToPercent.
- external: Intl.NumberFormat (full ICU)
- parameterise: Currency, locale and compact scale table (INR lakh/crore versus K/M/B). Gotchas: Paise is a plain number alias, toPaise multiplies a float, compact format mixes lowercase k with L and Cr.
- evidence: 2 tests (splitPaise and allocateProportionally sum exactly); used everywhere in the ledger and UI.

## evntx / payout-orchestration-maker-checker  [platform]  reuse=3 maturity=4 coupling=high effort=L
- name: Vendor payout batches with maker-checker, bank files and provider orchestration
- paths: packages/core/src/payouts/service.ts, packages/core/src/payouts/lifecycle.ts, packages/core/src/payouts/orchestration.ts, packages/core/src/payouts/orchestration-config.ts
- summary: Batch builder with distinct maker and checker enforced by service and DB CHECK, bank-file export
- interface: core/payouts/service.ts: createPayoutBatch, approvePayoutBatch, rejectPayoutBatch, resubmitPayoutBatch
- external: env: RAZORPAY_KEY_ID, env: RAZORPAY_KEY_SECRET, env: CASHFREE_ENV, feature flag payout_orchestration
- parameterise: Replace payee/bill model with the new app's payable object
- evidence: payouts.test.ts, payouts-jobs.test.ts, payouts.spec.ts, docs/modules/payouts.md

## evntx / payment-links-collections  [platform]  reuse=4 maturity=3 coupling=medium effort=M
- name: Payment links with webhook receipts and collection reminders
- paths: packages/integrations/src/paymentlinks/index.ts, packages/integrations/src/paymentlinks/types.ts, packages/integrations/src/paymentlinks/razorpay.ts, packages/integrations/src/paymentlinks/cashfree.ts
- summary: PaymentLinkProvider (Razorpay, Cashfree, sandbox) creating pay links per invoice and receiving paid or failed webhooks that book receipts idempotently; a daily collections.reminders job nudges overdue invoices
- interface: integrations/paymentlinks/types.ts: PaymentLinkProvider.createLink, getLink, cancelLink, parseWebhook
- external: env: RAZORPAY_KEY_ID, env: RAZORPAY_KEY_SECRET, env: RAZORPAY_WEBHOOK_SECRET, env: CASHFREE_PG_CLIENT_ID
- parameterise: The receivable object and receipt booking; provider list.
- evidence: Provider tests with fetch mocks; invoicing.spec.ts and collections tests

## getfit / recurring-billing-run-engine  [platform]  reuse=3 maturity=4 coupling=high effort=L
- name: Recurring billing run with ordered gates and idempotent debits
- paths: src/modules/payments/billingRun.ts, src/modules/payments/predebit.ts, src/modules/billing/run-preview.ts, src/modules/payments/billingRun.test.ts
- summary: 1,157-line engine with ordered gates: skip non-billable, require a live mandate, require a delivered pre-debit notice at least 24 hours old, headroom check, idempotent debit keyed on (membershipId, billingPeriod), retry/grace, then invoice. Tables are indexed once per run to avoid quadratic scans (target 5,000 memberships in under 10 minutes). run-preview reuses the run's own helpers.
- interface: runBillingRun(db, now, rail); previewBillingRun; MIN_NOTICE_HOURS
- external: 
- parameterise: Turn the gate list into an ordered array of gate functions per product; replace the membership noun with a subscription.
- evidence: billingRun.test.ts plus a test that runs the real run over the seeded gym and compares to the preview.

## stridez / gst-gapless-invoicing  [platform]  reuse=3 maturity=4 coupling=medium effort=M
- name: India GST maths, gapless invoice numbering and credit notes
- paths: src/lib/billing/gst.ts, src/lib/billing/invoices.ts, src/lib/billing/read.ts, src/app/api/billing/invoices/route.ts, src/app/api/billing/invoices/[id]/route.ts, tests/billing/gst.test.ts, tests/billing/invoices.test.ts
- summary: Integer-paise GST at 18% (SAC 998439) backed out of tax-inclusive prices, CGST plus SGST versus IGST by place of supply with a state-code table and GSTIN parsing, amountInWords, gapless numbers from the stridez_next_invoice_seq SQL function in the format SZ/2026-27/000123 (credit notes SZ/CN/...), the Indian fiscal year computed in IST, immutable invoice rows by trigger, and an HTML invoice renderer.
- interface: DEFAULT_GST_RATE_BP; GST_STATE_CODES; gstBreakupFromGross; placeOfSupplyFor; isIntraState; reconciles; negateBreakup; amountInWords; INVOICE_PREFIX; fiscalYearFor; formatInvoiceNumber; formatCreditNoteNumber; allocateDocumentSeq; supplierIdentity; issueInvoiceInTx; issueCreditNote; invoiceDocument; renderInvoiceHtml.
- external: env: GST_SUPPLIER_STATE, GST_SUPPLIER_GSTIN, GST_SUPPLIER_NAME, GST_SUPPLIER_ADDRESS
- parameterise: Split into a country-neutral gapless-numbering core and an India GST plug-in; make prefix, tax rate and supplier identity config; add a VAT variant.
- evidence: tests/billing/gst.test.ts (14), tests/billing/invoices.test.ts (16).

## tcktng / promo-pricing-loyalty-engine  [platform]  reuse=3 maturity=4 coupling=medium effort=M
- name: Fee, GST, promo, group and loyalty price calculation
- paths: src/lib/pricing.ts, src/lib/promo-math.ts, src/lib/loyalty.ts, src/lib/cover-pricing.ts, src/lib/resale-cap.ts, scripts/test-pricing.ts, scripts/test-promo-cap.ts, scripts/test-cover-bands.ts
- summary: Pure integer-paise pricing functions: platform fee on top of the ticket price plus GST on the fee, promo rules, group discount at 5 tickets and loyalty tiers by paid order count.
- interface: pricing.ts: PLATFORM_FEE_RATE 0.025, GST_RATE 0.18, priceWithFees(discountedSubtotal). promo-math.ts: PromoRule, promoDiscountFor(promo, subtotal), promoMinimumShortfall (more: platform.md)
- external: 
- parameterise: All rates and thresholds into config; fee rate must come from pricing.ts everywhere (typed fee numbers elsewhere drifted). INR/GST to a tax-plugin interface.
- evidence: Suites test-pricing, test-promo-cap, test-promo-reclaim, test-cover-bands, test-cover-credit, test-resale-cap (more: platform.md)

## tcktng / payout-balance-and-finance-ledger  [platform]  reuse=3 maturity=4 coupling=high effort=L
- name: Organizer payout balance, ledger, reconciliation, Tally and statements
- paths: src/lib/finance.ts, src/lib/finance-ledger.ts, src/lib/finance-reconcile.ts, src/lib/finance-export.ts, src/lib/finance-tally.ts, src/lib/finance-statement-html.ts, src/lib/finance-period.ts, src/lib/finance-expenses.ts, src/lib/finance-disputes.ts
- summary: Single source of truth for an organizer's withdrawable balance (only gateway-collected money counts, open refunds and committed payouts are held back) with a ledger, reconciliation, accountant pack, Tally export, statements and P&L on top; payouts are a manual Pending/Processing/Completed workflow.
- interface: finance.ts computeAvailableBalance(organizerId, client=db) returning available (clamped at 0) and shortfall (use inside a transaction holding the organizer row lock so the balance cannot move between check and insert) (more: platform.md)
- external: Prisma, Razorpay (reference ids only, no RazorpayX)
- parameterise: Model names, release rule (TODO T-01: release 24 h after event end with promoter commissions netted), tax treatment (informational only today) (more: platform.md)
- evidence: Suite test-finance (241 checks), test-organizer-money, test-payout-evidence, test-admin-commissions (more: platform.md)

## web-dashboard / gst-invoicing-engine  [platform]  reuse=3 maturity=4 coupling=high effort=L
- name: GST invoicing engine with series high-water mark
- paths: src/billing.js, src/invoiceHtml.js, src/store.js
- summary: Integer-paise money with BigInt half-up rounding, CGST/SGST versus IGST by state code, GSTIN check, export under LUT, financial-year numbering PREFIX/2026-27/0001 given only at issue, an invoice-series.json high-water mark written before invoices.json and never lowered, payments plus TDS tracked separately, derived balance and overdue, UPI QR, retainer-draft generation, amount in words (lakh and crore), and a billing-stopped 503 if the file is damaged.
- interface: billing.js validators and calculators (parseGstin, gstinCheck, parseRupees, parseSac, validTaxRate, payBy, agencyWarnings, issueWarnings, constants); store.js createInvoice, issueInvoice, recordInvoicePayment, voidInvoice, ensureInvoiceShareToken, addRetainerDrafts, getInvoiceIntegrity
- external: qrcode, DATA_DIR (invoices.json, invoices.json.bak, invoice-series.json)
- parameterise: Replace the GST layer with a tax-regime plug-in; keep paise integers, never-reused numbers, void instead of delete, restore-never-merges rule and agency-clock dates. SAC is never defaulted on purpose.
- evidence: About 38 smoke titles mention invoices. Numerous incident-driven rules in MONITORING.md.

## cohost / guest-checkout-webhook-hardening-kit  [platform]  reuse=3 maturity=3 coupling=high effort=L
- name: Guest checkout and webhook hardening kit (Stripe Checkout for end customers)
- paths: lib/payments/stripe-event.ts, lib/payments/raw-body.ts, lib/payments/serialization-retry.ts, lib/payments/quote-limit.ts, lib/payments/code-budget.ts, lib/payments/guest-key.ts, lib/payments/checkout-input.ts, lib/payments/discount-logic.ts, lib/payments/discount-input.ts, lib/payments/discount-window.ts, lib/payments/post-booking.ts, lib/payments/clash.ts, lib/payments/success-state.ts, lib/pricing/discount.ts, app/api/stripe/guest-webhook/route.ts
- summary: Pure event triage (triageGuestEvent classifies paid / expired / ignored before anything is read), SERIALIZABLE transactions with P2034 retry, discount-code seat holds (discount_reservations under SELECT ... FOR UPDATE, 35 min checkout expiry, 5 min grace), failed-lookup-only throttle budget, quote rate limit (120 per 10 min per IP), a pure post-booking plan, and clash handling that records a paid-but-clashing stay without announcing it as confirmed.
- interface: triageGuestEvent, readGuestMetadata, paidAmountPaise; readRawBody; retryOnSerializationFailure; takeSeat (discount-logic); planPostBooking; guestKey.
- external: stripe@17.7.0, env STRIPE_GUEST_WEBHOOK_SECRET, Stripe events: checkout.session.completed, async_payment_succeeded, expired
- parameterise: Replace booking-specific metadata and post-booking plan with the new app's order model; keep triage, retry, seat-hold and budget parts.
- evidence: Tests: payments-stripe-event, payments-raw-body, payments-serialization-retry, payments-quote-limit, payments-code-budget, payments-discount-*, payments-seat-hold, payments-clash, payments-wiring (source tripwire). Open MEDIUM: guest webhook should take lockPropertyStays.

## edubuddy / late-fee-engine  [platform]  reuse=3 maturity=3 coupling=medium effort=S
- name: Late-fee calculator with grace, cap and hardship suppression
- paths: src/server/ledger/hardship.ts, src/db/schema/fees.ts
- summary: Pure computeLateFee supports flat, per_day, percent (basis points) and slab modes with grace days and a cap, returns a human explanation, and returns exactly 0 while a hardship case is open; applyLateFees posts idempotent per-invoice-per-day events.
- interface: computeLateFee({rule, outstandingPaise, dueOn, asOf, hasOpenHardshipCase, isExemptHead}) -> {amountPaise, daysOverdue, explanation, suppressedByHardship}; applyLateFees({schoolId, academicYearId, asOf, actor}); table late_fee_rules.
- external: 
- parameterise: Rename the hardship pause to a generic dunning-pause predicate; tenant vocabulary; fix per_day cumulative double charge.
- evidence: 3 pure-function tests (accrual after grace, hardship stops accrual, cap). applyLateFees is untested; verified by reading that in per_day mode it posts the cumulative amount each day without netting earlier late fees, so daily runs over-charge.

## web-design / woocommerce-ajax-minicart-waitlist  [platform]  reuse=3 maturity=3 coupling=high effort=M
- name: WooCommerce AJAX mini-cart and waitlist
- paths: websites/brev-theme/functions.php, websites/brev-theme/woocommerce/, websites/brev-theme/js/
- summary: AJAX mini-cart drawer and fragments, India-only and INR-only restrictions, guest checkout and a nonce-protected waitlist signup stored in a WP option.
- interface: wp_ajax actions, woocommerce fragments filter, option brev_waitlist_leads.
- external: WooCommerce, Astra, WP nonces
- parameterise: Currency, country list, storage (custom table or CPT).
- evidence: Theme in use; waitlist stored in one autoloaded option that grows unbounded; admin notice if Astra/WooCommerce missing.

## edubuddy / payment-intent-safety-net  [platform]  reuse=4 maturity=2 coupling=high effort=L
- name: Payment intent, confirmation, receipt and watchdog flow
- paths: src/server/ledger/payments.ts, src/db/schema/fees.ts
- summary: Payment intent persisted before redirect with a precomputed allocation plan; callback, webhook, settlement and watchdog all converge on one ledger idempotency key per intent; receipt is issued from the ledger with a 60 s SLA that raises a sev1 reconciliation exception on breach; injected gateway-query watchdog polls stale intents.
- interface: planAllocation, initiatePayment, confirmPayment, issueReceipt, runWatchdog(schoolId, queryGateway, now), ingestWebhook, refreshInvoiceStatuses; RECEIPT_SLA_MS, WATCHDOG_THRESHOLD_MS = 60000; tables payment_intents, payments, receipts, gateway_webhooks.
- external: payment gateway (not implemented), channel dispatcher (not implemented)
- parameterise: Replace family/invoice/fee-head/school vocabulary; inject a GatewayAdapter {createOrder, verifyWebhook, fetchStatus}; make SLA, thresholds and receipt format config; wrap confirmPayment in one transaction or document the self-heal; replace hard-coded deliveredChannels with a real dispatcher result. Known bugs: planAllocation stamps every line with the lowest-priority fee head and head_priority so…
- evidence: 3 tests (webhook replayed 5x yields 1 payment and 1 receipt; three confirmation paths yield one payment; receipt SLA and number format). Watchdog, planAllocation and concurrency are untested. No gateway client, no webhook route, no signature verification exist.

## getfit / mandate-health-headroom  [platform]  reuse=2 maturity=4 coupling=high effort=L
- name: Mandate health, headroom and forecast (UPI autopay / eNACH rules as data)
- paths: src/modules/mandate/health.ts, src/modules/mandate/headroom.ts, src/modules/mandate/forecast.ts, src/modules/mandate/rails.ts, src/modules/mandate/bands.ts, src/modules/mandate/debits.ts, src/modules/mandate/remandate.ts, src/modules/mandate/revocation.ts
- summary: Deterministic, decomposable signals for mandate health, per-debit headroom against RBI/NPCI ceilings (rules held as dated data, framework effective 2026-04-21), debit forecast and re-mandate/revocation handling.
- interface: health.ts signals, headroom.ts, forecast.ts, rails.ts limits table
- external: 
- parameterise: Only useful for Indian recurring-debit products; keep the 'rules as dated data' shape.
- evidence: src/modules/mandate has 5 test files and 49 cases.

## gmblr / exact-money-settlement-kelly  [platform]  reuse=2 maturity=4 coupling=medium effort=M
- name: Exact-paise settlement, fractional odds parsing and capped Kelly staking (Python and TS parity)
- paths: engine/betting.py, engine/tests/test_betting.py, src/domain.ts, src/domain.test.ts
- summary: Money as integer paise and odds as Fraction/BigInt, returns floored to paise identically in Python and TypeScript, dead-heat and deduction settlement, unknown terms blocking settlement, isolated fractional Kelly with caps, paper-trial reporting with drawdown, price stress and a meeting-block interval, and evidence floors.
- interface: parse_fractional, decimal_price, breakeven_probability, Bet, Outcome, settle(bet, outcome), kelly_fraction, fractional_stake, paper_trial(bets, stress, repetitions, seed); TS totalReturn(paise, text)
- external: stdlib fractions, TypeScript BigInt
- parameterise: Extract the integer-minor-units + floor-rounding + parity-test pattern for any billing or ledger module; drop betting specifics.
- evidence: 35 + 11 tests including a PRD worked example; never connected to real money, advice disabled.

## mrko / invoice-numbering-and-gst-billing  [platform]  reuse=4 maturity=2 coupling=medium effort=M
- name: Invoice numbering, INR formatting and GST line math
- paths: agency-os/src/lib/utils.ts, agency-os/src/app/(dashboard)/dashboard/invoices/page.tsx, agency-os/src/app/(dashboard)/dashboard/invoices/[id]/preview/page.tsx, agency-os/src/lib/emailTemplates.ts
- summary: nextInvoiceNumber (max-parse+1, INV-0001), formatCurrency en-IN, GST 0.18 hard-coded, invoice status flow and email template; no payment gateway exists.
- interface: nextInvoiceNumber(invoices, offset), formatCurrency, invoiceEmailHtml.
- external: 
- parameterise: Tax rate(s) and currency from settings, numbering series per year, per-line tax, rounding, gateway integration.
- evidence: tax_rate means 18 in one schema and 0.18 elsewhere; numbering not concurrency-safe; invoices generated from contracts exist only locally.

## clinicos / billing-rules-presets  [platform]  reuse=3 maturity=2 coupling=medium effort=S
- name: Per-tenant billing rules
- paths: backend/migrations/037_billing_rules.sql, backend/src/routes/settings.js, frontend/src/pages/NewInvoice.jsx
- summary: tenants.billing_rules JSONB with owner-only GET/PUT /api/settings/billing consumed by the invoice form.
- interface: GET and PUT /api/settings/billing.
- external: 
- parameterise: Rule schema for discount, tax, rounding, terms.
- evidence: Shares an endpoint with Razorpay secrets; no tests.

## edubuddy / reconciliation-exception-queue  [platform]  reuse=3 maturity=2 coupling=medium effort=M
- name: Settlement reconciliation tables, exception queue and read models
- paths: src/db/schema/fees.ts, src/server/ledger/queries.ts, src/app/(app)/fees/reconciliation/page.tsx
- summary: settlement_batches, settlement_rows (match method enum) and reconciliation_exceptions (8 kinds, sev1-3) with read models for auto-match rate, receipt SLA percentiles, ageing, realisation and channel mix, plus a reconciliation screen. There is no ingestion or matching engine.
- interface: reconciliationStatus, receiptSlaStats (percentile_disc p50/p95/p99), agingBuckets, collectionByHead, collectionCurve, realisationByClass, recentPayments, paymentChannelMix, familiesWithDues, latestInvariantRun.
- external: 
- parameterise: Build the file ingester and auto-matcher; tenant-scope webhook counts.
- evidence: Populated only by the seed with fabricated rows and a narrative exception; reconciliationStatus webhook counts are not tenant-scoped. No tests. Treat as a UI and schema spec.

## evntx / bank-file-template-dsl  [platform]  reuse=2 maturity=3 coupling=medium effort=M
- name: Bank bulk-payment file generator with a template DSL and golden files
- paths: packages/integrations/src/bankfiles/generate.ts, packages/integrations/src/bankfiles/templates.ts, packages/integrations/src/bankfiles/types.ts, packages/integrations/src/bankfiles/validate.ts
- summary: Declarative column templates for HDFC, ICICI, Axis, SBI, Kotak, Yes and a generic CSV layout, pre-generation validation of IFSC, account and amount fields, deterministic output pinned by golden files
- interface: integrations/bankfiles: generateBankFile, validateBankFile, stripFormulaPrefix (generate.ts)
- external: none
- parameterise: Bank templates are India-specific and best-effort (marked VERIFY with partner samples).
- evidence: bankfiles.test.ts with seven golden files; layouts never validated with a real bank.

## clinicos / razorpay-webhook-and-payment-links  [platform]  reuse=5 maturity=1 coupling=low effort=M
- name: Razorpay payment links and webhook (stub)
- paths: backend/src/services/billing.js, backend/src/routes/public.js, backend/migrations/020_invoice_razorpay_links.sql
- summary: createPaymentLink fabricates a URL and the webhook accepts unsigned calls with no idempotency, trusting invoiceId and amount from the body; build fresh in Foundry.
- interface: POST /api/public/webhooks/razorpay; createPaymentLink(invoice).
- external: Razorpay (SDK not installed)
- parameterise: HMAC verification of raw body, event-id idempotency table, amount reconciliation, provider adapter.
- evidence: Stub verified by reading; exploitable webhook; no tests.

## web-design / razorpay-payment-link-redirect  [platform]  reuse=2 maturity=1 coupling=low effort=S
- name: Razorpay payment-link redirect
- paths: app.js, websites/aiui-forex-landing/app.js
- summary: Client redirect to a Razorpay payment link on form submit; no server-side order creation and no webhook.
- interface: window.location redirect on submit.
- external: Razorpay payment links (rzp.io)
- parameterise: Link, success URL; replace with orders API plus webhook.
- evidence: Live on a landing page; no verification of payment; sits beside a fake 24h countdown.
