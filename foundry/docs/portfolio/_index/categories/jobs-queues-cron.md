# jobs-queues-cron  (40 modules in 20 repos)

Each entry: repo / module id, scores, source paths, summary, interface, external deps, what to parameterise.

## content-machine / supervised-background-loops  [platform]  reuse=5 maturity=5 coupling=medium effort=M
- name: Supervised in-process loops with graceful shutdown
- paths: tools/lib_runtime.py, tools/api_server.py, tools/lib_writer.py
- summary: A small runtime for background work inside one server process: asyncio loops each on their own clock (autonomy pulse 900s, posting clock 60s, Postiz/direct/metrics/comments syncs, ops alerts every 5 minutes, backup run_if_due, session pruning), restarters limited to 3 restarts per hour per loop, probes feeding health, tracked child processes for auto_cycle.py and blog_scheduler.py (run_tracked), and graceful stop (begin_stop, track_pass/wait_for_passes, track_thread, terminate_children, SHUTDOWN_PATIENCE_SECONDS). lib_writer is a bounded write-on-approve worker pool.
- interface: lib_runtime.run_tracked, restarters, track_pass/wait_for_passes, track_thread, begin_stop, terminate_children; the loops are declared in api_server startup; DISABLE_WORKERS stops all of them.
- external: env: DISABLE_WORKERS, AUTONOMOUS_MODE, AUTONOMY_INTERVAL_SECONDS, POSTING_CLOCK_SECONDS, WRITE_ON_APPROVE, WRITER_WORKERS, SHUTDOWN_PATIENCE_SECONDS, RAILWAY_DEPLOYMENT_DRAINING_SECONDS, uvicorn --timeout-graceful-shutdown 25
- parameterise: The loop registry (names, intervals, probe ids) lives in api_server.py and must be extracted into a declarative table; swap to a real queue if multi-replica.
- evidence: Tests: test_auto_cycle_pulse_lock, test_stale_sweep, test_write_on_approve, test_api_startup. Gotchas: posting once ran only inside the drafting pulse so a stuck draft blocked sends (now a separate clock); sync clocks are deliberately immune to the engine pause switch; everything is in-process so n…

## evntx / jobs-bullmq-runtime  [platform]  reuse=5 maturity=5 coupling=medium effort=M
- name: BullMQ job runtime with job_run bookkeeping, dead letters, sweeps and IST schedules
- paths: packages/core/src/jobs/definitions.ts, packages/core/src/jobs/queue.ts, packages/core/src/jobs/runs.ts, packages/core/src/jobs/maintenance.ts
- summary: enqueueJob(ctx, ...) inserts a job_run row in the caller's transaction and adds the BullMQ job after commit (jobId = job_run.id); jobs.sweep re-adds stale queued runs
- interface: jobs/queue.ts: enqueueJob, addTenantJob, enqueueSystemJob, queuePrefix, jobQueue, closeQueues, staleQueuedJobRuns
- external: bullmq ^5.81.5, ioredis 5.11.1, Redis 7, tsx
- parameterise: Job names, queue concurrency map, schedule table and timezone, backoff constants, prefix env name.
- evidence: apps/worker/test/worker.test.ts and payouts-jobs.test.ts run against a real Redis with an isolated queue prefix; docs/modules/worker.md

## web-dashboard / scheduler-catchup-and-job-runner  [platform]  reuse=5 maturity=5 coupling=medium effort=M
- name: Scheduler with boot catch-up, time-of-day jobs and overlap guard
- paths: src/scheduler.js, src/util.js, src/runner.js
- summary: Interval jobs recorded in state.last_run so overdue jobs run on boot (staggered 5s + index*20s, jitter 0.85-1.15), zone-aware time-of-day jobs with exactly-once catch-up (digest Monday 09:00 agency time), reconfigure on settings save guarded by a generation counter, runner.once overlap prevention, bounded mapWithConcurrency that never rejects, withTimeout and zoned date math.
- interface: scheduler: start, stop, reconfigure, describe, buildJobs, planAtJob, DEFAULTS; util: withTimeout, mapWithConcurrency, zonedInstant, previousOccurrence, nextOccurrence, wallClock, httpGet; runner: once and runTask (extract only these)
- external: UPTIME_*, AUDIT_*, DOMAIN_INTERVAL_HOURS, VITALS_*, SERVER_*, SEO_*, SITE_CRAWL_*, UPTIME_CONCURRENCY, AUDIT_CONCURRENCY, VITALS_CONCURRENCY, SEO_RANK_CONCURRENCY
- parameterise: buildJobs table and job names are domain; lift the arming, catch-up and generation logic. runner.js is 2,668 lines of domain tasks, only once/runTask belong here.
- evidence: About 12 smoke titles on scheduler, catch-up and overdue. Weekly jobs that never ran under daily restarts is the documented origin.

## cohost / cron-endpoint-guard  [platform]  reuse=5 maturity=4 coupling=low effort=S
- name: Shared-secret guard for cron-triggered HTTP jobs
- paths: lib/auth/cron.ts, app/api/cron/calendar-sync/route.ts, app/api/automations/trigger/route.ts, app/api/cleaning/create-jobs/route.ts, app/api/billing/trial-reminder/route.ts
- summary: hasValidCronSecret() compares the x-trigger-secret header with INTERNAL_SYNC_SECRET using timingSafeEqual and fails closed when the env var is unset. All background work in the app is a POST endpoint guarded this way and hit by an external scheduler; there are no in-process workers.
- interface: hasValidCronSecret(request): boolean.
- external: env INTERNAL_SYNC_SECRET, an external cron caller (Railway cron or similar; config is not in the repo)
- parameterise: Header name and env var name.
- evidence: Exercised through cleaning-reconcile test and the route wiring; used by four cron routes.

## cohost / postgres-advisory-lock-and-claim-patterns  [platform]  reuse=5 maturity=4 coupling=medium effort=S
- name: Advisory-lock, atomic-claim and serialisation-retry patterns for Postgres
- paths: lib/bookings/stay-lock.ts, lib/billing/quantity.ts, lib/billing/reminder.ts, lib/payments/serialization-retry.ts, lib/guest/addon-orders.ts, lib/ical/feed-register.ts, lib/automations/scheduler.ts
- summary: The recurring concurrency toolkit: pg_advisory_xact_lock(hashtext(namespace), hashtext(id)) inside an interactive $transaction to serialise check-then-act; claim-by-updateMany (scheduled -> processing, stale claims released after 10 min); per-row leases (calendar_feeds.last_status = 'syncing', 60 s TTL with hold() renewal); remindOnce (marker check, send, record); and an 8-attempt, jittered retry on Prisma P2034 for SERIALIZABLE transactions.
- interface: lockPropertyStays(tx, propertyId); retryOnSerializationFailure(fn, opts); isSerializationFailure; remindOnce(steps); syncHostSubscriptionQuantity().
- external: Postgres direct connection (or pgbouncer session mode)
- parameterise: Lock namespaces (documented list in CLAUDE.md third and fourth rounds), the resource id, retry counts.
- evidence: Tests: payments-serialization-retry, billing-reminder, billing-quantity-converge, booking-lifecycle-guards, bookings-reclaim-dates, guest-addon-orders, guest-order-commit.

## content-machine / exactly-once-send-claim  [platform]  reuse=4 maturity=5 coupling=high effort=L
- name: Exactly-once send engine: claim, Unconfirmed, lookup, heartbeat
- paths: tools/lib_publish.py, tools/lib_post_state.py, tools/lib_gate.py, tools/db.py
- summary: The pattern for any irreversible external call. A job moves Draft, Planned, Pending Approval, Scheduled, Posted, Rejected, Error, Unconfirmed, Ready to post. Before the network is touched an atomic claim writes '[attempting] provider ts UTC' into last_publish_error; a lost response after the network may have accepted the post becomes Unconfirmed and is never auto-retried, the network is asked, and a person resolves it. Long uploads call send_heartbeat/touch_claim so the stale-claim sweep (10 min) does not settle them as dead; sent_json records what went out; the honesty check is re-run at sen…
- interface: lib_publish.publish_job and the per-provider send path; lib_post_state status constants and transitions; publish_log rows; Ready to post for manual hand-off.
- external: env: USE_LIVE_POSTING, POSTIZ_RELEASE_ATTEMPTS, POSTIZ_RELEASE_INTERVAL, MAX_VIDEO_UPLOAD_MB
- parameterise: Replace 'job/post' with a generic outbox row (id, status, claim marker, provider, sent record); keep the state machine and claim primitive; the 4,455-line lib_publish.py mixes in platform content rules that must be split out.
- evidence: Tests: test_publish_core, test_publish_gate, test_publish_ownership, test_publish_rehearsal, test_stale_sweep, test_crosspost_partial_failure, test_integration_send, test_finalize_job_attribution, test_postiz_regressions. Gotchas: the go-live brief found an auto-retry after a lost response produced…

## harness / engine-tick-dag-job-runner  [platform]  reuse=4 maturity=5 coupling=high effort=L
- name: Tick-driven DAG job runner with restart recovery
- paths: server/engine/engine.ts, server/engine/dispatch.ts, server/engine/lifecycle.ts, server/engine/actions.ts, server/engine/execution.ts, server/engine/graph.ts, server/engine/recovery.ts, server/engine/processes.ts, server/engine/clock.ts, server/engine/state.ts, server/brain/graph.ts, server/brain/jobs.ts
- summary: A 500 ms tick drives everything in a fixed order: quota, DAG, opportunity engine, night shift, scheduler, executions, validation and recovery, jobs, derived views. Jobs hold tasks with dependsOn edges (14 task statuses, 9 job statuses); graph steps support when, repeat (capped at 5 rounds) and pause. All time comes from an injected Clock so tests drive a ManualClock. Restart recovery: read-only tasks become retry_pending, edit tasks become waiting_user with an interrupted approval; a process sweep kills stray children from run records in <dataDir>/run/<ws>/.
- interface: Engine class with tick(), submitJob(), per-task executions, EventBus; Clock interface (now(), ManualClock in tests).
- external: node:child_process
- parameterise: The tick skeleton, injected Clock and restart-recovery policy transfer; job and task vocabulary is domain-specific. GOTCHAS: a refine loop once produced 300 model calls in 150 ticks, so every loop needs a hard round cap; two editing steps on one folder overwrote each other (see folder lock).
- evidence: TESTS: tests/runtime/actions.test.ts, recovery.test.ts, processes.test.ts, stall.test.ts, job-action-integrity.test.ts, graph-steps.test.ts, rerun.test.ts, tests/brain/jobs.test.ts, graph.test.ts. 523 test files overall; docs/ARCHITECTURE.md describes the tick order.

## harness / deterministic-explainable-scheduler  [platform]  reuse=4 maturity=5 coupling=high effort=L
- name: Deterministic scheduler with signed ranking factors and wait-as-decision
- paths: server/brain/scheduler.ts, server/brain/constraints.ts, server/brain/folderLock.ts, server/brain/estimates.ts, server/brain/progression.ts, server/brain/planner.ts
- summary: Pure scheduler (2,182 lines, no I/O, takes now explicitly) that ranks ready tasks by signed factors with aging and deadline pressure, enforces hard constraints (privacy, cost policy, quota, concurrency), treats 'wait' as a first-class decision with a reason and reservations, and applies per-folder editing locks (ADR-0018). Every decision is explained in plain language.
- interface: scheduler.ts: plan(state, now) returning start, wait and skip decisions each with a factor list; folderLock.ts: one editing step per folder.
- external: 
- parameterise: The pattern (pure function, explicit now, explanation per decision, wait as a decision) transfers to any job router; the factors and provider vocabulary are domain-specific. GOTCHAS: two editing steps on one folder overwrote each other and tested a half-changed tree, hence the lock.
- evidence: TESTS: tests/brain/scheduler.test.ts, folder-lock.test.ts, runout-routing.test.ts, free-models.test.ts, estimate-tokens.test.ts, planner.test.ts, constraints via brain-hardening.test.ts. ADR-0001 (code decides, models only write), ADR-0018.

## harness / failure-classification-recovery  [platform]  reuse=4 maturity=5 coupling=medium effort=M
- name: Failure classification and retry/failover policy
- paths: server/brain/failures.ts, server/engine/errors.ts, server/brain/contextLimit.ts, server/engine/contextLimits.ts
- summary: Maps raw provider failures into 13 ErrorClass values (AUTH_REQUIRED, QUOTA_EXHAUSTED, RATE_LIMIT, PROVIDER_UNAVAILABLE, NETWORK_ERROR, PROCESS_CRASHED, TIMEOUT, OUTPUT_INVALID, VALIDATION_FAILED, USER_INPUT_REQUIRED, CONTEXT_LIMIT, PROVIDER_CONFIG, UNKNOWN), each with a retry, failover or ask-the-user policy; a CONTEXT_LIMIT failure is remembered per provider.
- interface: classify(rawError) returning ErrorClass; policyFor(class) returning next action.
- external: 
- parameterise: Keep the taxonomy, replace the pattern list. GOTCHAS: classification is regex over CLI output so each provider needs recorded-stream fixtures.
- evidence: TESTS: tests/brain/failures.test.ts, context-limit.test.ts, tests/runtime/retry-avoid.test.ts.

## isw / jobs-registry-claims-internal-endpoints  [platform]  reuse=5 maturity=4 coupling=medium effort=M
- name: Job registry, claim-before-send locks and secret-guarded internal endpoints
- paths: apps/web/lib/services/job-runner.ts, apps/web/lib/services/job-claims.ts, apps/web/lib/services/job-route.ts, apps/web/lib/services/job-schedule.ts, apps/web/lib/services/job-constants.ts, apps/web/lib/api/internal-auth.ts, apps/web/app/api/internal, apps/web/app/(dashboard)/admin/operations, packages/db/prisma/schema.prisma (AuditLog rows with entityType ScheduledJob)
- summary: Because there is deliberately no recurring scheduler (owner decision), jobs are a registry run from Admin > Operations or by POST /api/internal/<job> with an x-internal-jobs-secret header (constant-time compare; only failed attempts are rate limited) or a single tick endpoint with documented cadences. withClaim uses pg_try_advisory_xact_lock(hashtext(key)) for claim-before-send so concurrent runs do not double-send. Every run writes ScheduledJob audit rows (AuditLog entityType ScheduledJob; there is no separate model). 19 job routes exist (digests, reminders, reconcile payments, retry badges …
- interface: JobDefinition registry (listJobs, getJob, jobsMissingBehaviour), runJob(name, { via: console/http/tick, actorUserId }) -> JobRunOutcome, dueState(job, lastRunAt) with intervalMinutes, daytimeOnly and oncePerDay, lastRuns(), withClaim(key, fn) -> { claimed, value }, jobRoute(name) route wrapper, POST /api/internal/tick.
- external: INTERNAL_JOBS_SECRET, DIGEST_RECIPIENTS, Railway cron services or an external pinger (not configured)
- parameterise: Swap the trigger (Railway cron, GitHub Actions cron, BullMQ repeatable) without touching job bodies; make cadence data.
- evidence: Covered through the specs for each job (membership-aging, sequence-runner-rules, saved-view-digest-authz, system-health, seed-demo-data-guard); cadence table in docs/runbook.md. Many scheduled-job rows in the runbook were never wired to a real scheduler.

## nitksaa / job-queue-pgboss-inline-fallback  [platform]  reuse=5 maturity=4 coupling=low effort=M
- name: pg-boss job queue with advisory-lock liveness and inline fallback
- paths: src/lib/jobs/types.ts, src/lib/jobs/registry.ts, src/lib/jobs/handlers.ts, src/lib/jobs/queue.ts, src/lib/jobs/worker-entry.ts, src/lib/jobs/index.ts, railway.worker.json, tests/unit/adapters/jobs-queue.test.ts
- summary: jobs().enqueue(name, payload, opts) with modes auto/inline/queue. In auto mode the web process checks worker liveness through a shared Postgres advisory lock (pg_locks, 10 s cache); if no worker is alive or pg-boss fails, the job runs inline in the calling process with a loud log and never throws into the caller. Handlers self-register in a side-effect barrel; worker-entry takes the shared lock, creates every queue, work batchSize 1, graceful SIGTERM with 30 s grace.
- interface: JOB_NAMES, JobOptions {startAfterSeconds, retryLimit, singletonKey, priority}, register(name, handler), runInline, jobs(), createJobQueue, resetJobQueue, queue status()/check() for Settings. Worker started with npm run worker (tsx --conditions=react-server).
- external: pg-boss ^10.1.5, JOBS_DRIVER, DATABASE_URL
- parameterise: Replace JOB_NAMES and handlers barrel. Gotchas: the worker needs --conditions=react-server or server-only throws; pg-boss and postgres are serverExternalPackages in next.config.ts; web instance uses migrate:false, supervise:false, schedule:false.
- evidence: tests/unit/adapters/jobs-queue.test.ts, tests/unit/imports/engine.test.ts; NODE_ENV=test forces inline.

## nitksaa / cron-endpoint-scheduler  [platform]  reuse=5 maturity=4 coupling=low effort=S
- name: HTTP-tick cron: pure schedule function, secret-guarded endpoint, dependency-free scheduler
- paths: src/lib/cron/schedule.ts, src/lib/cron/secret.ts, src/app/api/cron/route.ts, scripts/scheduler.ts, railway.cron.json, tests/unit/cron/
- summary: dueTasks(now, lastRun) is a pure function tested by walking 48 simulated hours; /api/cron (POST/GET) authenticates with a bearer or ?token= using timingSafeEqual, runs each task isolated and returns 500 if any failed; scripts/scheduler.ts is a fetch loop (1-minute tick, 5-minute timeout, refuses to start with a bad secret). cronSecretProblem() refuses unset secrets and, in production, published placeholders and values under 16 characters. Chosen over pg-boss schedule so the trigger does not live in the process that may be down.
- interface: CRON_TASKS, dueTasks, lastScheduledInstant, TICK_MS; POST /api/cron?task=<name>; npm run cron.
- external: CRON_SECRET, APP_URL
- parameterise: Replace CRON_TASKS and IST constants (fixed +5:30 offset). Every task must be idempotent because restart re-runs nightly tasks. Check logs the morning after the first deploy.
- evidence: tests/unit/cron/schedule.test.ts; AUDIT D11 (scheduled work nothing called) is the origin of shipping the scheduler.

## picasso / job-queue-pgboss-inline  [platform]  reuse=5 maturity=4 coupling=medium effort=M
- name: Job queue abstraction: pg-boss driver, inline driver, deterministic ids, fairness
- paths: src/lib/jobs/queue.ts, src/lib/jobs/inline.ts, src/lib/jobs/names.ts, src/lib/jobs/start.ts, src/lib/jobs/ids.ts, src/lib/jobs/types.ts, src/lib/jobs/limits.ts, src/lib/jobs/fairness.ts, src/lib/jobs/index.ts
- summary: JobQueue interface (send, work, schedule, stop) with two drivers: PgBossQueue (pg-boss ^10.1.6, schema pgboss, per-queue retry policy, batchSize 1 with N workers ...
- interface: getQueue(), currentQueue(), setQueue(), stopQueue(), queueStatus(); JobQueue {driver, send(name, data, opts) -> id or null, work(name, handler ...
- external: pg-boss ^10.1.6, JOB_DRIVER (inline/pgboss), DATABASE_URL, IMAGE_CONCURRENCY, VIDEO_CONCURRENCY
- parameterise: Queue names and JOB_POLICY; timezone for schedules; the group key for fairness (brand today) ...
- evidence: tests/unit/platform/{jobs-inline,fairness}.test.ts; tests/setup.ts forces JOB_DRIVER=inline so all tests run without pg-boss.

## tcktng / leased-job-scheduler  [platform]  reuse=5 maturity=4 coupling=low effort=M
- name: In-process scheduler with Postgres lease so a job runs once per period across replicas
- paths: src/lib/scheduler-core.ts, src/lib/scheduler.ts, src/lib/jobs/runner.ts, src/lib/jobs/index.ts, src/instrumentation.ts, src/app/api/cron/, prisma/schema.prisma (JobRun model), scripts/test-event-jobs.ts, scripts/test-fix3-jobs.ts
- summary: No Redis or queue server: a 60-second in-process tick starts each registered job through a conditional-update lease on a JobRun row, with a per-job time budget, an in-flight map so a slow job is never started twice, and HTTP cron routes as an alternative trigger.
- interface: runner.ts: runLeasedJob(name, periodMs, fn) (ensureJobRow via createMany skipDuplicates, then updateMany where leaseUntil <= now sets leaseUntil = now + periodMs; count 0 means another holder; record() writes lastOk/lastResult/lastError), runJobNow (more: platform.md)
- external: SCHEDULER_ENABLED, CRON_SECRET
- parameterise: Job registry and periods. JobRun table name. Replace the 20 s boot delay and 15 s budget with config (more: platform.md)
- evidence: Suites test-event-jobs, test-fix3-jobs, test-sales-open, test-nudges, test-follower-notify-once (more: platform.md)

## vep / transactional-outbox-worker  [platform]  reuse=5 maturity=4 coupling=low effort=S
- name: Postgres outbox with idempotency keys and backoff worker
- paths: apps/api/src/modules/integration/outbox.ts, apps/api/src/modules/integration/erp.ts, packages/db/src/schema/ops.ts, apps/api/test/outbox-resilience.test.ts
- summary: enqueue() inserts with onConflictDoNothing on a unique idempotency_key; runOutboxWorker() reads a batch of 200 oldest first, retries with exponential backoff 2s*2^(n-1) up to MAX_ATTEMPTS 10, and treats a missing handler as a failure (the old version re-read such rows forever). Safe for one instance only: no SKIP LOCKED.
- interface: enqueue(db, clock, {topic, idempotencyKey, payload}), runOutboxWorker(db, clock, handlers) -> {delivered, failed}; outbox table (idempotency_key, status, attempts, next_attempt_at)
- external: 
- parameterise: Handler registry; add FOR UPDATE SKIP LOCKED claim and a dead-letter state; make batch size and attempts configurable; call enqueue inside the same transaction as the business write (attendance close does not).
- evidence: outbox-resilience.test.ts; used for ERP attendance sync

## vep / in-process-job-scheduler  [platform]  reuse=5 maturity=4 coupling=low effort=S
- name: Overlap-safe in-process interval scheduler
- paths: apps/api/src/shared/scheduler.ts, apps/api/test/scheduler.test.ts, apps/api/src/server.ts
- summary: every(name, ms, tick, logger) with overlap skip, try/catch/finally error containment, timer.unref(), and a JobHandle {stop, running, skipped}. Replaced setInterval(() => void job()) whose unhandled rejection killed the API process. Jobs run on every replica, so the app must stay single-instance.
- interface: every(name, ms, tick, logger): JobHandle
- external: 
- parameterise: Add leader election or a DB advisory lock for multi-replica; add jitter; swap for a real queue when scaling out.
- evidence: scheduler.test.ts; four jobs wired in server.ts (outbox 15s, wellness SLA 5min, age transition 24h, at-risk sweep 24h)

## cohost / fair-batch-and-run-budget-toolkit  [platform]  reuse=4 maturity=4 coupling=low effort=S
- name: Fair batching, per-run time budgets and bounded concurrency for cron jobs
- paths: lib/automations/fair-batch.ts, lib/cleaning/run-limits.ts, lib/ical/pool.ts, lib/ical/schedule.ts
- summary: Pure helpers that keep one tenant from starving the rest of a batch run: planFairBatch/interleave share a due batch (50 rows) equally between hosts, createRunLimits enforces a wall-clock budget (45 s) and a per-host action cap (25), runPool bounds concurrency, and fairOrder/isFeedDue serve calendar feeds round-robin.
- interface: planFairBatch, interleave, DUE_BATCH_SIZE; createRunLimits, CREATE_JOBS_BUDGET_MS, MAX_ACTIONS_PER_HOST_PER_RUN, CRON_PAGE_SIZE; runPool(items, worker, {concurrency}); isFeedDue, fairOrder.
- external: 
- parameterise: Row shape (host id key), budgets and batch sizes, stale thresholds.
- evidence: Tests: automations-delivery, cleaning-reconcile, cleaning-ui-truth, ical-pool.

## getfit / durable-retry-queue  [platform]  reuse=4 maturity=4 coupling=medium effort=M
- name: Durable row-based debit queue with backoff and dead letter
- paths: src/modules/payments/queue.ts, src/modules/payments/queue.test.ts
- summary: A queue stored as table rows: backoff 5 min x2 capped at 240 min, 6 attempts, then a dead letter that raises a staff task. Unreachable-rail failures requeue without counting as dunning.
- interface: enqueue/claim/complete/fail over payment-attempt rows; QUEUE_BACKOFF { firstDelayMinutes: 5, factor: 2, maxDelayMinutes: 240, maxAttempts: 6 }
- external: 
- parameterise: Decouple the row type from payment attempts (generic job row + handler registry) and persist in Postgres with SELECT ... FOR UPDATE SKIP LOCKED.
- evidence: src/modules/payments/queue.test.ts; QUEUE_BACKOFF constant is the single policy.

## getfit / exception-task-queue  [platform]  reuse=4 maturity=4 coupling=medium effort=S
- name: Deduplicated exception work queue (staff tasks with dedupeKey)
- paths: src/modules/payments/tasks.ts, src/server/db/types.ts
- summary: raisePaymentTask raises a StaffTask keyed by dedupeKey and escalates an existing open task in place instead of creating a duplicate, so the work queue stays readable. Used for dead letters, unknown check-ins and reconciliation exceptions.
- interface: raisePaymentTask(db, {dedupeKey, ...}); StaffTask type in src/server/db/types.ts
- external: 
- parameterise: Generalise the task kind enum and severity, and add assignment/SLA fields.
- evidence: Covered through payments and access reconcile tests; the dedupe lesson is documented in code.

## harness / routines-and-watch-scheduler  [platform]  reuse=4 maturity=4 coupling=medium effort=M
- name: Natural-language routines and content-hash folder watcher
- paths: server/engine/routines.ts, server/brain/recurrence.ts, server/brain/dates.ts, server/brain/time.ts, server/engine/watch.ts, server/brain/routineUnread.ts, server/engine/goals.ts, server/brain/goals.ts, server/engine/housekeeping.ts, server/engine/background.ts
- summary: Scheduling features without a cron daemon: natural-language recurrence parsing, at most 50 routines, 'runs once when back, never a burst' after a sleep; a folder watcher polled every 30 s that handles each file once by content hash, takes a file only after it has stopped changing, at most 5 per look and 20 MB each; goals with budget gates and an auto-job cap; housekeeping every 60 s.
- interface: recurrence.ts: parse(text) and nextRun(rule, now); watch.ts: poll(dir, seen).
- external: 
- parameterise: Parameterise limits (50 routines, 30 s poll, 20 MB). GOTCHAS: the routine-unread pause suggestion needs 4 unread results before nagging; the daily prompt cycle once ran blind 5 prompts a day (150 jobs per 30 days).
- evidence: TESTS: tests/runtime/routines.test.ts, watch.test.ts, watch-content.test.ts, goals.test.ts, routine-unread.test.ts, tests/brain/recurrence.test.ts, goals.test.ts, routine-unread.test.ts, intake.test.ts.

## tcktng / claim-once-fanout-notifications  [platform]  reuse=4 maturity=4 coupling=medium effort=S
- name: Told-once fan-out: claim row and notification in one transaction
- paths: src/lib/jobs/runner.ts, src/lib/notify.ts, src/lib/follower-notify.ts, prisma/schema.prisma (EventMessage, EventReminder), scripts/test-follower-notify-once.ts
- summary: Pattern for 'tell each user exactly once' jobs: a unique (userId, eventId, kind) claim row written in the same db.$transaction as the notification rows, then push sent after commit.
- interface: runner.ts claimRecipients; notify.ts mutedFor(userIds, type), createNotifications(tx, inputs, muted) returns what was written, pushNotifications(sent) fires push after commit. Model EventMessage unique (userId, eventId, kind).
- external: 
- parameterise: Replace eventId with a generic subject id; kind vocabulary.
- evidence: Suites test-follower-notify-once, test-follower-notify-scale, test-nudges (more: platform.md)

## ecom / postgres-skip-locked-job-queue  [platform]  reuse=5 maturity=3 coupling=medium effort=M
- name: Postgres job queue with heartbeat, stale requeue and inline or standalone worker
- paths: db.py:441-563, tasks.py, worker.py, app.py:57-73, Procfile
- summary: scrape_jobs + scrape_job_events tables, claim_job via UPDATE ... WHERE id = (SELECT ... FOR UPDATE SKIP LOCKED LIMIT 1), per-step heartbeat, requeue_stale_jobs(300 s) sweep every 60 s, one-job-at-a-time worker loop with graceful SIGTERM stop, runnable as inline daemon thread (INLINE_WORKER) or python worker.py.
- interface: create_job, claim_job, get_job, heartbeat_job, finish_job, requeue_stale_jobs, add_job_event, get_job_events, prune_job_events; tasks.run_job, work_once, work_forever(stop_event); worker.py main
- external: psycopg2, env: INLINE_WORKER, WORKER_POLL_SECONDS, DATABASE_URL
- parameterise: Kind-to-handler registry (hard-coded urls/category today), concurrency, poll vs LISTEN/NOTIFY, stale threshold, priority and per-user fairness/caps, attempt counter and dead-letter state, jsonb payload and timestamptz columns, schedule prune_job_events
- evidence: No tests. Mentioned lessons: restart mid-job leaves 'running' forever, memory bounded by serial execution. Risks: heartbeat only per URL (duplicate execution on long steps), no max attempts, unlimited enqueue per user.

## expenseflow / scheduled-jobs-fastapi-lifespan  [platform]  reuse=5 maturity=3 coupling=low effort=S
- name: APScheduler interval jobs inside the FastAPI lifespan
- paths: app.py
- summary: AsyncIOScheduler created in the lifespan context manager with one interval job and a non-waiting shutdown.
- interface: scheduler = AsyncIOScheduler(); scheduler.add_job(fn, 'interval', minutes=N, id=...); scheduler.start(); scheduler.shutdown(wait=False). app.py lines 29-51.
- external: apscheduler==3.10.4, env: SHEETS_SYNC_INTERVAL_MINUTES
- parameterise: Config-driven job registry (id, trigger, callable, enabled); misfire and coalesce settings; run-on-start; persistent job store; single-runner guard for multiple workers; last-run status endpoint.
- evidence: Runs the production Sheets sync; no tests; interval is read once from the environment; first run only after one interval.

## content-machine / posting-clock-and-pause-gates  [platform]  reuse=3 maturity=4 coupling=medium effort=M
- name: Posting clock, persisted pause switches and go-live readiness
- paths: tools/lib_gate.py, tools/lib_autonomy.py, tools/lib_golive.py, tools/api_golive.py, tools/api_server.py, dashboard/src/app/PublishingBanner.jsx
- summary: Publishing pause is stored in app_settings (survives restart), with an engine-enabled switch, per-brand pause, posting rules (daily_cap 2, spacing 30 min, late window 60 min, max 3 sends per sweep) and a readiness checklist (lib_golive) plus a stricter autonomy readiness gate for unattended runs. A separate 60s posting clock sends due posts with per-channel caps.
- interface: gate state getters/setters, readiness checklist endpoints under api_golive.py, a banner component showing paused state.
- external: env: USE_LIVE_POSTING, AUTONOMOUS_MODE, POSTING_CLOCK_SECONDS
- parameterise: Rule numbers; the checklist items; generalise 'posting' to any irreversible outbound action.
- evidence: Tests: test_publish_gate, test_scheduling_slots. Gotchas: the pause flag was originally in memory and reset on restart; the posting clock must not share a pulse with drafting; times are UTC internally so a '9am' post must be converted through the brand zone.

## getfit / in-process-scheduler-tick  [platform]  reuse=4 maturity=3 coupling=low effort=S
- name: Single-process scheduler tick via instrumentation.register()
- paths: src/instrumentation.ts, src/instrumentation.test.ts, src/app/actions/broadcasts-scheduler.ts
- summary: register() starts a 60-second setInterval guarded by a globalThis Symbol and a running flag and unref()'d, calling runScheduledWork and runDueOwnerSummaries; also logs boot-time secret warnings. AKHARA_SCHEDULER=off disables it. It is single-process only: no external queue, no cron.
- interface: export async function register()
- external: AKHARA_SCHEDULER, AUTOMATIONS_DAILY_AT, NEXT_RUNTIME
- parameterise: Job list and interval; add a Postgres advisory lock for multi-instance.
- evidence: instrumentation.test.ts. Needs a lock or an external scheduler before running two instances.

## harness / quota-buckets-and-reservations  [platform]  reuse=3 maturity=4 coupling=medium effort=M
- name: Quota buckets, confidence levels and reservations
- paths: server/brain/quota.ts, server/engine/quota.ts, server/adapters/quota, server/brain/lightRun.ts
- summary: Models subscription and API allowances as buckets with confidence (live, high, estimated, stale, unknown), polls providers every 5 minutes (Codex via codex app-server JSON-RPC, Antigravity via agy -p /usage, Claude from the account usage feed) and lets the scheduler reserve capacity.
- interface: brain/quota.ts: bucket math and confidence; adapters/quota/*: per-provider pollers.
- external: Claude, Codex, Antigravity CLIs, ~/.claude/.credentials.json (read by the Claude quota poller)
- parameterise: Generalise 'bucket' to any metered resource (API credits, rate limits). GOTCHAS: quota was hidden because polling was gated on p.enabled (ADR-0016); do not poll an account the user switched off.
- evidence: TESTS: tests/brain/quota.test.ts, runout-routing.test.ts, tests/runtime/claude-quota.test.ts, claude-usage.test.ts, antigravity-quota-resets.test.ts, quota-nightshift.test.ts.

## isw / automations-rule-engine  [platform]  reuse=4 maturity=3 coupling=high effort=L
- name: Trigger-condition-action automations engine with a run log
- paths: apps/web/lib/automations/engine.ts, apps/web/lib/automations/task-owner.ts, apps/web/lib/services/automation-trigger.ts, apps/web/lib/actions/automations.ts, apps/web/components/automations, apps/web/app/api/internal/run-automations, apps/web/app/api/internal/fire-automation-trigger, packages/db/prisma/schema.prisma (AutomationRule, AutomationRun)
- summary: 1,224-line engine: rules fire from real call sites after the triggering write commits, run in after() so they never slow the user request, plus a date-offset and gate sweep. Actions: SEND_MESSAGE_TEMPLATE, CREATE_PLAYBOOK_TASK, ASSIGN, ESCALATE, WEBHOOK. evaluateAutomations never throws; one AutomationRun row per matching rule records why a rule did or did not fire.
- interface: evaluateAutomations(triggerEvent, context), sweep(now), rule CRUD actions, AutomationRun log.
- external: next/server after(), Prisma
- parameterise: Trigger and action registries so each Foundry module registers its own; split the 1.2k-line file.
- evidence: automations-engine, automations-actions and automation-rule-guardrails specs; ADR 0007 and 0006. Domain triggers are baked into the call sites.

## vep / typed-event-bus  [platform]  reuse=4 maturity=3 coupling=low effort=S
- name: Zod-typed event contracts with in-memory bus and SNS stub
- paths: packages/events/src/bus.ts, packages/events/src/contracts.ts, packages/events/src/sqs.ts, packages/events/src/index.ts
- summary: eventSchemas (zod, 13 topics) and BusEvent type, an EventBus port, and InMemoryEventBus that validates payloads and awaits handlers inline. SqsSnsEventBus takes an injected SnsPublisher but subscribe() throws and nothing selects it (EVENT_BUS=sns is only mentioned in comments), so it is unexercised code.
- interface: EventBus { publish, subscribe }, InMemoryEventBus, eventSchemas, BusEvent
- external: zod, @aws-sdk/client-sns (mentioned, not imported)
- parameterise: Replace topic list; decide inline-await vs fire-and-forget semantics; implement a real durable bus before scaling out.
- evidence: exercised indirectly by api tests; no dedicated bus test

## clinicos / scan-and-dispatch-recall-jobs  [platform]  reuse=5 maturity=2 coupling=medium effort=M
- name: Scan-and-dispatch recall jobs (HTTP-triggered)
- paths: backend/src/services/vaccinations.js, backend/src/routes/vaccinations.js, backend/src/routes/followUps.js, backend/src/routes/marketing.js, backend/migrations/026_vaccination_scheduler.sql, backend/migrations/034_follow_up_reminders.sql
- summary: Due-item scanners and dispatch endpoints made idempotent by NOT EXISTS checks on alert or log tables; nothing schedules them.
- interface: POST /api/vaccinations/cron/dispatch, POST /api/follow-ups/dispatch-due, GET /api/marketing/health-recalls/scan-due, POST /api/marketing/health-recalls/dispatch.
- external: external cron needed
- parameterise: Generic due-item scanner (window, channel, template), shared-secret protection, real scheduler.
- evidence: No scheduler exists; bull dependency unused; vaccination tests in scratch.

## assetbot / gdrive-retention-cleanup-job  [platform]  reuse=3 maturity=3 coupling=low effort=S
- name: Drive retention sweeper (trash files older than N days) with systemd timer
- paths: gdrive_cleanup.py, assetbot-cleanup.service, assetbot-cleanup.timer
- summary: One-shot script run daily by a systemd timer: lists files in the Shared Drive created before now minus GDRIVE_RETENTION_DAYS (default 7), PATCHes each with trashed=true, logs each result and continues past individual failures. Deliberately trashes rather than permanently deleting.
- interface: python gdrive_cleanup.py (exit code 0 on success; an uncaught HTTP error exits non-zero and marks the unit failed). Query: "'<id>' in parents and trashed=false and createdTime < '<cutoff>'" with corpora=drive, driveId=<id>, includeItemsFromAllDrives=true, supportsAllDrives=true, pageSize=100. Timer: OnCalendar=daily, RandomizedDelaySec=1h, Persistent=true.
- external: google-auth, requests, python-dotenv, GDRIVE_SERVICE_ACCOUNT_JSON, GDRIVE_FOLDER_ID, GDRIVE_RETENTION_DAYS
- parameterise: Turn it into a provider-agnostic retention sweeper (Drive, local directory, S3 prefix) with dry-run, pagination, per-run limit and a summary notification to the admin chat; add the timer enablement to the setup docs; add an alert when the unit fails.
- evidence: Docstring records why trash is used (role limits and recovery window); unit and timer are complete; no tests; not documented in the README install steps.

## getfit / jsonl-ack-queue  [platform]  reuse=3 maturity=3 coupling=low effort=S
- name: Append-only JSONL event queue with acks and atomic compaction
- paths: edge/agent/queue.ts, src/modules/access/agent.test.ts
- summary: QueueStore port with a JSONL file implementation: append events, record acks, compact through a temp file (path.compacting) after compactAfterAcks (default 256) acknowledgements.
- interface: QueueStore port, createJsonlQueue(path, {compactAfterAcks})
- external: 
- parameterise: Event type; storage backend behind the port (SQLite).
- evidence: Exercised by agent.test.ts; 215 lines.

## planet-group / fleet-cli-orchestrator  [platform]  reuse=3 maturity=3 coupling=high effort=M
- name: Multi-tenant fleet CLI: status, validate, scrape, build, seed from blueprint, launch autopilot
- paths: tools/fleet.mjs, tools/events.mjs, package.json (fleet:* and city:* scripts)
- summary: Subcommand CLI over all tenants. status prints a table (domain, status, guides, registry count, events, images, built, newsletter date); validate --all; scrape (events + media + discover per tenant); media; newsletter; build (validate all then build each); seed <id/batch N> scaffolds via new-city.mjs, enriches brand/geo/hubs from expansion-blueprint.json and registers the tenant in network.json; launch <id> is an autopilot: seed, events, media, discover, newsletter, build plus audit. Children run via execFileSync with stdio inherit. Gotchas: Sequential and the first failing child aborts the r…
- interface: node tools/fleet.mjs status/validate/scrape/media/newsletter/build/seed/launch [id/batch N/--city=id]; npm run fleet:*.
- external: node:child_process
- parameterise: Command table from config; continue-on-error with per-tenant result summary; bounded concurrency; dry-run.
- evidence: Used to seed the six tenants per README; no run logs retained. Tests: none

## isw / bullmq-worker-ai-queue  [platform]  reuse=4 maturity=2 coupling=medium effort=M
- name: BullMQ worker and fail-fast AI queue readiness
- paths: apps/worker/src, apps/worker/package.json, apps/web/lib/services/ai-run-queue.ts, docs/decisions/0006-background-jobs-deferred.md
- summary: Separate Node worker (BullMQ plus ioredis, tsx) consuming the ai-runs queue with graceful shutdown (WORKER_SHUTDOWN_GRACE_MS 25000). The web side checks readiness with a roughly 2 s Redis probe for connected workers and waits ENQUEUE_WAIT_MS 5 s; a pending run is identified by latencyMs IS NULL; AI_RUN_STALL_MINUTES (15) marks stalled runs. The worker is NOT deployed in production, so every AI feature is a dead end live.
- interface: enqueueAiRunJob(payload), aiQueueReadiness() (ready or not, with a message), AiQueueUnavailableError, AI_NOT_SET_UP_MESSAGE; worker src/index.ts, process-ai-run.ts and redis.ts.
- external: bullmq ^5.34.4, ioredis ^5.4.2, REDIS_URL, AI_RUN_QUEUE_NAME, WORKER_SHUTDOWN_GRACE_MS, AI_RUN_STALL_MINUTES
- parameterise: Queue name, job processors registry; add Sentry and a health endpoint to the worker.
- evidence: ai-worker-queue, ai-queue-failfast and ai-worker-features specs; ADR 0006 (confirmed on 2026-09-17 that the worker was never deployed and every AI feature sat 'processing' forever).

## legalflow / date-offset-reminder-engine  [platform]  reuse=4 maturity=2 coupling=medium effort=M
- name: Date-offset reminder engine with idempotency table
- paths: tools/reminder_engine.py (check_reminders L57-104), models.py (Reminder L97-107), architecture/case_management.md ('Telegram Reminders')
- summary: Daily scan: for offsets 7, 3 and 1 days compute the target date, select events on that date, skip when a Reminder row (hearing_id, reminder_type, sent=True) already exists, send, then insert a Reminder row with sent/sent_at. The Reminder table makes re-runs safe. Gotchas: Not scheduled anywhere: docs say 08:00 daily but render.yaml has no cron job and there is no APScheduler or systemd timer; it only runs as 'python tools/reminder_engine.py'. Uses datetime.now() (server timezone, usually UTC) instead of IST. A failed send inserts a new sent=False row on every run (unbounded duplicates); no ca…
- interface: python tools/reminder_engine.py; check_reminders(); Reminder(hearing_id, reminder_type, sent, sent_at)
- external: env: TELEGRAM_BOT_TOKEN, WEBAPP_URL, DATABASE_URL, pytelegrambotapi
- parameterise: Offsets list; event query (any dated entity); timezone; channel list; scheduler binding (Render cron job, APScheduler, systemd timer); unique constraint on (event_id, reminder_type).
- evidence: Designed in SOP; manual-run script only; no tests.

## planet-group / script-action-runner-api  [platform]  reuse=4 maturity=2 coupling=low effort=M
- name: Whitelisted CLI action dispatcher exposed as authenticated HTTP routes
- paths: apps/dashboard/src/app/api/cities/[id]/action/route.ts, apps/dashboard/src/app/api/network/fleet/route.ts, apps/dashboard/src/app/api/cities/route.ts, apps/dashboard/src/app/api/cities/[id]/newsletter/route.ts
- summary: POST /api/cities/[id]/action {action} maps a fixed verb set (validate, assets, media, audit, gsc, discover, scrape/events, draft, build, dry-deploy, deploy, newsletter) to tools/<script>.mjs and runs execFileSync(process.execPath, [script, id, ...flags], {cwd: REPO_ROOT, env: process.env}), returning {ok, action, output, city} or {error, output: stdout+stderr}. The same pattern drives /api/network/fleet (seed, seed-batch (cap 10), launch, validate, scrape, newsletter, build, media, status) and POST /api/cities (new-city). Gotchas: execFileSync is synchronous: it blocks the whole Next.js serve…
- interface: POST /api/cities/{id}/action {action, kind?, registry?, topic?, publishOnly?}; POST /api/network/fleet {action, cityId?, limit?}; response {ok, output, city}.
- external: node:child_process, process.env pass-through
- parameterise: Replace sync exec with a job table, spawn, SSE log streaming, per-resource lock and timeout; declare actions in a manifest with arg schemas; pass children a minimal env.
- evidence: Core of the dashboard workflow in production. Tests: none

## stridez / job-runner-seam  [platform]  reuse=4 maturity=2 coupling=low effort=M
- name: Job runner interface with an inline synchronous driver (queue and cron absent)
- paths: src/lib/notify/jobs.ts, tests/notify/jobs.test.ts
- summary: A typed JobRunner (JobName and JobPayloads maps, enqueue, register, drain) with SynchronousJobRunner that runs handlers inline, the singleton accessors jobs() and setJobRunner(), registerDefaultHandlers, and enqueueFanout, enqueueRetrySweep and enqueueRetentionSweep. The comment documents the pg-boss mapping: enqueue to boss.send, register to boss.work, drain a no-op.
- interface: type JobName, JobPayloads, Job, JobHandle, JobHandler; interface JobRunner; class SynchronousJobRunner; jobs(); setJobRunner(r); resetJobRunner(); registerDefaultHandlers(r); enqueueFanout; enqueueRetrySweep; enqueueRetentionSweep.
- external: pg-boss (documented, not installed), env: REDIS_URL (unused)
- parameterise: Implement the pg-boss driver on the existing Postgres, add a cron scheduler for the sweeps, and move the file out of notify/.
- evidence: tests/notify/jobs.test.ts (7 cases).

## harness / night-shift-window  [platform]  reuse=2 maturity=3 coupling=high effort=M
- name: Night Shift: unattended low-priority work window
- paths: server/brain/nightshift.ts, server/engine/nightshift.ts, server/brain/opportunity.ts, server/engine/opportunity.ts, electron/main.cjs
- summary: P3 and P4 work runs unattended inside a user-set window; the opportunity engine proposes background work when quota would otherwise go unused; Electron powerSaveBlocker keeps the machine awake during the window.
- interface: brain/nightshift.ts: isInWindow(now, settings); opportunity.ts: propose(state, now).
- external: electron powerSaveBlocker
- parameterise: Pattern only. GOTCHAS: gate by budget before running anything unattended.
- evidence: TESTS: tests/runtime/quota-nightshift.test.ts, tests/brain/opportunity.test.ts, tests/pages/nightshift.test.ts.

## legalflow / manual-trigger-background-sync  [platform]  reuse=3 maturity=2 coupling=medium effort=M
- name: Boss-only manual trigger + status for background jobs
- paths: main.py (trigger_ecourts_sync L629-655, ecourts_sync_status L658-682; BackgroundTasks use at L281, L316, L651)
- summary: POST endpoint queues a job through FastAPI BackgroundTasks (optionally scoped to one case_id) and returns immediately; a GET status endpoint reports readiness counts. The same BackgroundTasks mechanism mirrors cases to Google Sheets after create/update. Gotchas: In-process only: jobs are lost on restart, no retry, no job table, no result retrieval ('check next_hearing_date after a few seconds'). The job uses a blocking time.sleep(5) per case inside the worker thread. Docs contradict: case_management.md specifies a 12-hour automatic sync while gemini.md says never auto-sync (code follows manua…
- interface: POST /api/sync/ecourts[?case_id=] (boss); GET /api/sync/ecourts/status (boss)
- external: fastapi BackgroundTasks
- parameterise: Persisted job table (id, status, started, finished, stats); queue/worker (RQ, Arq, Celery or DB-polling); scheduler; progress endpoint.
- evidence: Implemented 2026-09-01 (progress.md); no tests.

## web-design / interval-exec-scheduler  [platform]  reuse=3 maturity=2 coupling=low effort=S
- name: Interval and exec job scheduler
- paths: server.js
- summary: In-process setInterval scheduler (24h uptime, 7d metrics, 5s boot run) launching Python tools through child_process.exec.
- interface: setInterval blocks plus manual POST /api/trigger-* endpoints.
- external: 
- parameterise: Job registry, cron expressions, overlap guard, failure alerts; use execFile/spawn with arg arrays.
- evidence: Running in production on Railway; no overlap lock, no retries, restart re-runs jobs.

## edubuddy / outbox-event-bus-schema  [platform]  reuse=4 maturity=1 coupling=low effort=M
- name: Domain event outbox and signed webhook subscription tables
- paths: src/db/schema/core.ts
- summary: domain_events (type, payload, correlationId, occurredAt, deliveredAt, attempts) and webhook_subscriptions (url, eventTypes, secret, active) designed for transactional outbox and outbound webhooks. No publisher or dispatcher code exists.
- interface: tables domain_events, webhook_subscriptions.
- external: 
- parameterise: Build publisher inside the business transaction, dispatcher with backoff and dead letter, HMAC signer, secret encryption.
- evidence: Schema only; nothing reads or writes either table. webhook_subscriptions.secret is plain text.
