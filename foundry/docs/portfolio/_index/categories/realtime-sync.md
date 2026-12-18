# realtime-sync  (17 modules in 12 repos)

Each entry: repo / module id, scores, source paths, summary, interface, external deps, what to parameterise.

## gmblr / versioned-event-log-state-machine  [platform]  reuse=4 maturity=4 coupling=medium effort=M
- name: Optimistic-version status events with commit-ordered durable catch-up
- paths: api/app.py, api/models.py, migrations/versions/0001_research.py, api/tests/test_api.py, api/tests/test_postgres.py
- summary: Operators post status events (open, delayed, started, finished, cancelled) with expected_version (optimistic concurrency), a strict transition table, strictly increasing non-future occurred_at and idempotent event ids; each event takes a sequence from a stream_cursor row incremented with UPDATE ... RETURNING so sequence order equals commit order; GET /events?after=N&limit<=500 returns next_cursor for durable catch-up (SSE still pending).
- interface: POST /operator/events {id, race_id, expected_version, status, occurred_at, source_reference, reason>=5 chars}; GET /events?after=0&limit=100; reasons STATE_VERSION_CHANGED, INVALID_STATUS_TRANSITION, FUTURE_EVENT, EVENT_TIME_NOT_INCREASING, EVENT_ID_REUSED:<fields>
- external: SQLAlchemy==2.0.52, PostgreSQL row locks
- parameterise: Make entity, statuses and transition table configuration; keep the cursor-lock allocation and idempotent-replay compare; add an SSE or long-poll transport on top.
- evidence: PostgreSQL test pauses the first insert via before_cursor_execute and proves a second writer blocks and /events never shows out-of-order commits; test_api covers transitions and idempotence; README and docs describe reconnect catch-up.

## gmblr / etag-conditional-polling  [platform]  reuse=4 maturity=4 coupling=medium effort=M
- name: Content-hash ETag board with client conditional polling and settled cadence
- paths: api/app.py, server.mjs, src/research.ts, src/ResearchView.tsx
- summary: The server hashes the whole board except observed_at into an ETag and answers If-None-Match with a bodiless 304 (weak comparison, '*'); the client keeps the last body per path (max 8), sends If-None-Match, reuses the already-parsed board on 304, takes observed time from the 304's Date, applies per-request timeouts (8 s, first load 20 s), polls every 5 s while a race is still to run and every 60 s once settled, pauses on hidden tabs and reacts to online/offline.
- interface: GET /meetings/{id}/board with ETag/If-None-Match; client loadBoard(venue, meeting, signal, ms, together); constants POLL_MS=5000, SETTLED_POLL_MS=60000, REQUEST_MS=8000, FIRST_LOAD_MS=20000
- external: fetch/AbortController (browser), FastAPI Response/JSONResponse
- parameterise: Generalise to a pollBoard(resource, parser) hook; make cadences and timeouts props; add an SSE transport later (the /events cursor is already there).
- evidence: Documented 7 KB to 0.5 KB per poll; 600 simulated desks produced no failures; research.test.ts (61) and verify-research.mjs cover offline/reconnect, auto-follow and polling; verify-server checks 304 handling.

## harness / event-bus-sse-stream  [platform]  reuse=4 maturity=4 coupling=medium effort=M
- name: In-process event bus with SSE StreamHub and snapshot store
- paths: server/engine/bus.ts, server/http.ts, src/lib/store.ts, src/lib/api.ts
- summary: One snapshot plus an SSE event stream: EventBus (engine/bus.ts) fans typed events out; StreamHub in server/http.ts pushes state at most once per second; the React client store (src/lib/store.ts) merges snapshot and events with equality checks to avoid re-renders.
- interface: EventBus.emit/on; GET snapshot and GET events (SSE) routes; client store subscribe/select.
- external: express, browser EventSource
- parameterise: Replace the event type union in shared/domain.ts. GOTCHAS: cap per-second state pushes or the UI thrashes; send a fresh snapshot on reconnect.
- evidence: TESTS: tests/foundation/store.test.ts, api.test.ts, tests/shell/events-notify.test.ts, tests/runtime/control-events.test.ts.

## clinicos / live-queue-token-board  [platform]  reuse=4 maturity=3 coupling=medium effort=M
- name: Live queue with tokens
- paths: backend/src/services/queue.js, backend/src/routes/queue.js, frontend/src/hooks/useQueue.js, frontend/src/pages/Queue.jsx, frontend/src/pages/QueueBoard.jsx
- summary: Daily token queue with status machine waiting, in_consultation, billing, done, skipped, reorder and display board refreshed by 10 s polling.
- interface: queue service issue, advance and reorder; GET queue; useQueue with refetchInterval.
- external: 
- parameterise: Statuses, token numbering via counter module, switch polling to Socket.IO or SSE.
- evidence: Queue tests in scratch; MAX+1 token without retry; ORDER BY references invalid status in_progress.

## ecom / job-event-sse-stream  [platform]  reuse=4 maturity=3 coupling=medium effort=M
- name: Persisted job events replayed to the browser over SSE
- paths: app.py:511-631, db.py:514-533
- summary: Server replays scrape_job_events in order as text/event-stream with idle backoff (0.25-2.0 s), keep-alive comment frames, X-Accel-Buffering: no, 30-minute cap and a synthetic closing frame when a crashed worker leaves no terminal event; owner-checked reattach and status endpoints.
- interface: _job_stream(job_id) -> Response; _enqueue_and_stream(kind, payload); GET /jobs/<id>/stream; GET /api/jobs/<id>; event types progress, result, error_item, credits_exhausted, discovering, discovered, sheets_writing, sheets_done, sheets_error, done, error
- external: flask stream_with_context, gevent for cheap long-lived connections
- parameterise: Event vocabulary, deadline, backoff, auth, event retention, emit SSE id: lines for Last-Event-ID, send job_id to the client
- evidence: No tests. Proxy-buffering and crashed-worker handling are recorded in comments. UI never calls the reattach endpoints.

## ecom / fetch-sse-client  [platform]  reuse=4 maturity=3 coupling=medium effort=S
- name: POST-based SSE consumer using fetch and ReadableStream
- paths: static/app.js:182-294
- summary: handleSseStream(fetchPromise, onFinish) reads resp.body.getReader(), splits frames on blank lines, parses data: JSON and dispatches by ev.type to progress, log, results and entitlement refresh; EventSource cannot POST so this is the recipe.
- interface: handleSseStream(fetchPromise, onFinish); event handler switch is domain-specific
- external: browser fetch/ReadableStream/TextDecoder
- parameterise: Handler map, endpoint, reconnect/backoff, AbortController cancel, escape all log text (addLog uses innerHTML)
- evidence: No tests. Known XSS: addLog sets innerHTML with scraped titles, URLs and error text.

## isw / site-sync-change-stamps  [platform]  reuse=3 maturity=4 coupling=medium effort=S
- name: Change-stamp sync between the console and the public website
- paths: apps/web/lib/site-sync.ts, apps/web/lib/site-sync-tags.ts, apps/web/lib/website-content.ts, apps/web/app/api/public/v1, apps/site/e2e/sync.spec.ts
- summary: Each content kind writes a change stamp (WebsiteSetting key sync:<kind>); the site calls a cheap /sync endpoint, revalidates tagged caches only when stamps move, and the console can ping SITE_REVALIDATE_URL. Avoids websockets and timers.
- interface: bumpSyncStamp(kind), GET /api/public/v1/sync, revalidate tags.
- external: SITE_REVALIDATE_URL, SITE_REVALIDATE_SECRET, SITE_URL, SITE_BASE_URL
- parameterise: Kinds as registry.
- evidence: apps/site e2e sync.spec.ts against a mock API; runbook 'Public website and API connection'.

## tcktng / door-checkin-offline-queue  [platform]  reuse=3 maturity=4 coupling=medium effort=M
- name: Door check-in with offline queue, roster and shift tracking
- paths: src/lib/door-queue.ts, src/lib/door-result.ts, src/lib/door-roster.ts, src/lib/door-server.ts, src/lib/door.ts, src/lib/device-data.ts, src/app/api/organizer/, scripts/test-door-logic.ts, scripts/test-door-phone.ts
- summary: Offline-first scan queue as pure functions (never lose a scan, never double-count by per-scan ref, oldest first and one at a time), a saved roster, camera QR scanning via jsqr and server-side replay recognition.
- interface: door-queue.ts: QueuedCheckin {qrCode,eventId,zone,buyerName,queuedAt,ref,override,attempts}, makeRef(deviceId, queuedAt, seq), legacyRef. door-result.ts, door-roster.ts, door-server.ts, door.ts.
- external: jsqr 1.4.0
- parameterise: The scan item type (any offline write queue can reuse the ref + ordered-replay rules).
- evidence: Suites test-door-logic, test-door-phone, test-door-shift, test-checkin-flow, test-guest-comp.

## clinicos / webrtc-signaling-socketio  [platform]  reuse=3 maturity=3 coupling=medium effort=M
- name: WebRTC signaling over Socket.IO
- paths: backend/src/services/signaling.js, frontend/src/pages/TeleConsult.jsx, frontend/src/pages/Telemedicine.jsx, frontend/src/pages/patient/PatientTelemedicine.jsx, frontend/src/pages/patient/PatientWaitingRoom.jsx
- summary: Room-based offer, answer and ICE relay with STUN only; documented race lessons.
- interface: Socket events join-room, offer, answer, ice-candidate, user-left.
- external: socket.io, socket.io-client, stun.l.google.com:19302
- parameterise: JWT-authenticate sockets, authorise room membership, add TURN, scope user-left to the room.
- evidence: Join-order races documented as fixed; unauthenticated sockets, any room joinable, disconnect broadcasts to everyone; client read by grep only.

## getfit / offline-edge-agent  [platform]  reuse=3 maturity=3 coupling=high effort=L
- name: Offline branch agent with signed policy snapshot and reconciliation
- paths: edge/agent/agent.ts, edge/agent/queue.ts, src/modules/access/snapshot.ts, src/modules/access/reconcile.ts, src/modules/access/drivers.ts, src/modules/access/agent.test.ts, src/modules/access/snapshot.test.ts, src/modules/access/reconcile.test.ts
- summary: createBranchAgent(loadSnapshot, setOnline, noteServerTime, status, evaluate, punch, override, flush, confirmUploaded) verifies the HMAC-signed snapshot on every punch and fails to staffed_override or deny_all, never open; PIN lockout 5 wrong in 10 minutes; two clocks (device and server) with drift tracking; checkinEventId is a deterministic sha256 id so at-least-once upload is safe; reconcile.ts records offline-grant-vs-revoked exceptions and raises a staff task for unknown members.
- interface: createBranchAgent(options) -> { loadSnapshot, setOnline, noteServerTime, status, evaluate, punch, override, flush, confirmUploaded }; compileSnapshot, verifySnapshot, decideFromSnapshot
- external: EDGE_SNAPSHOT_SECRET
- parameterise: Snapshot contents and decision rules; the sync transport.
- evidence: src/modules/access has 17 test files and 236 cases. There is no HTTP sync endpoint for the agent, so the edge-to-server path is untested end to end.

## isw / live-counter-display  [experience]  reuse=3 maturity=3 coupling=high effort=S
- name: Full-screen live counter (polling with stale marker)
- paths: apps/web/components/delegates/live-counter-client.tsx, apps/web/app/api/delegates/live-counter/route.ts
- summary: Navy projector screen with big numerals and per-type progress bars, polling every 8s with a 7s abort and a visible 'Connection lost, showing last known values' state.
- interface: <LiveCounterClient .../>
- external: fetch + AbortController
- parameterise: Metric list and endpoint.
- evidence: Pattern for any wall display.

## nitksaa / auto-refresh-server-poller  [experience]  reuse=3 maturity=3 coupling=low effort=S
- name: Auto-refresh poller
- paths: src/components/campaigns/auto-refresh.tsx, src/components/enrichment/auto-refresh.tsx, src/components/imports/auto-refresh.tsx
- summary: router.refresh() every 5 seconds while a job is active, stops when inactive, announces via an sr-only status. Three copies.
- interface: 
- external: 
- parameterise: Extract with an interval and an isActive prop.
- evidence: 

## rolo / flutter-offline-sync-queue  [platform]  reuse=4 maturity=2 coupling=medium effort=M
- name: Flutter offline mutation queue + connectivity auto-flush
- paths: lib/core/api/sync_queue.dart, lib/core/api/connectivity_monitor.dart, lib/main.dart, lib/core/providers/providers.dart
- summary: SharedPreferences-persisted FIFO of SyncOperation{type create/update/delete, resource, resourceId, data, timestamp}. flush() replays in order: success removes; 409 keeps and counts failed; >=500 or network error aborts the pass; other 4xx drops the op. connectivity_plus listener flushes on offline-to-online. Riverpod StateProviders for isOnline, pendingSyncCount, lastSyncTime, plus floating snackbars via a root ScaffoldMessengerKey.
- interface: SyncQueue(apiClient): init(), enqueue(op), flush()->SyncResult, getLastSync(), clear(); ConnectivityMonitor(queue): start(), stop(), isOnline.
- external: connectivity_plus 7.0.0, shared_preferences 2.5.4, flutter_riverpod 2.6.1
- parameterise: Resource handlers registered by name instead of a hard-coded switch; flush on enqueue, on app start and on resume; attempt counter plus backoff; id-remap table for offline creates; coalesce repeated edits; encrypt or move payloads to Drift; push state changes into providers. GOTCHAS: see Hard-won lessons (id mismatch, 404 drops).
- evidence: Wired in main.dart _initServices and ContactRepository (create/update/delete enqueue). Verified by reading: flush() is only called from ConnectivityMonitor on an offline-to-online edge, so ops enqueued while online are not sent until connectivity flips; isOnlineProvider/pendingSyncCountProvider/las…

## cc / team-chat-channels  [platform]  reuse=3 maturity=2 coupling=medium effort=L
- name: Slack-style team and client chat
- paths: agencyos/src/app/(dashboard)/chat/page.tsx, agencyos/src/app/api/chat/channels/route.ts, agencyos/src/app/api/chat/messages/route.ts, agencyos/prisma/schema.prisma
- summary: Channels (TEAM/CLIENT/DM), messages with reactions, threads (parentMessageId), @mentions, emoji picker, file attach UI, and 'shared content' cards (calendar/report/post with status and link) posted via URL params ?channel=&share=&title=. Persists channels and channel messages through two REST routes.
- interface: GET/POST /api/chat/channels; GET /api/chat/messages?channelId=; POST /api/chat/messages {channelId, senderId, senderName, content, contentType, sharedContent, reactions, parentMessageId}
- external: @prisma/client, lucide-react
- parameterise: Realtime transport (SSE/WebSocket/Pusher or polling), membership model + authorization per channel, sender from session, attachment storage, unread counts, search
- evidence: Channels and channel messages persist; everything else is client state

## mrko / local-first-zustand-writethrough-store  [platform]  reuse=3 maturity=2 coupling=high effort=M
- name: Local-first Zustand store with fire-and-forget DB write-through
- paths: agency-os/src/lib/store.ts, agency-os/src/lib/db-client.ts, agency-os/src/components/layout/AppShell.tsx
- summary: Persisted store (key agency-os-store-v5) mutates locally then calls db helpers; AppShell bulk-pulls 15 tables and replaces collections wholesale.
- interface: useAppStore with per-entity add/update/delete actions and syncFromSupabase().
- external: zustand@5.0.11
- parameterise: Server-assigned ids merged back, outbox with retry, conflict policy, do not persist PII.
- evidence: 706-line store; id divergence, last-write-wins and lost derived writes found by reading; no tests.

## rolo / optimistic-concurrency-409-protocol  [platform]  reuse=3 maturity=2 coupling=low effort=S
- name: Optimistic concurrency via lastUpdatedAt and HTTP 409
- paths: backend/src/app/api/contacts/[id]/route.ts, lib/features/contacts/domain/contact_repository.dart, lib/core/api/sync_queue.dart
- summary: Client sends lastUpdatedAt in the PUT body. Server rejects with 409 {success:false,error:'Sync Conflict',conflict:true,serverUpdatedAt,serverContact} when row.updatedAt > clientTime + 2000 ms (clock-skew margin). Client queue treats 409 as a conflict to resolve manually.
- interface: PUT body field lastUpdatedAt (ISO string); 409 response with serverContact.
- external: 
- parameterise: Use an integer version column plus If-Match instead of wall-clock. GOTCHAS: the client sends its own pre-edit local updatedAt (not a server-issued timestamp) so any server write more than 2 s after the local edit causes false conflicts; SyncQueue keeps 409 ops forever (counted failed, never removed, never surfaced).
- evidence: Session 8 'Conflict Resolution (409 logic)'. Not exercised: no UI resolves a conflict. No tests. Tests: None.

## edubuddy / offline-lamport-attendance-columns  [platform]  reuse=3 maturity=1 coupling=medium effort=L
- name: Offline-mergeable attendance columns (device id and Lamport clock)
- paths: src/db/schema/academics.ts
- summary: attendance_records(deviceId, lamport, syncedAt, source) with unique (enrolmentId, onDate, periodNo) intended for last-writer-wins offline merge.
- interface: table attendance_records.
- external: 
- parameterise: Generic entity key, merge function and tests.
- evidence: Schema only; no sync endpoint, merge function or client. period_no is nullable so daily rows are not deduplicated by the unique index (NULLs are distinct).
