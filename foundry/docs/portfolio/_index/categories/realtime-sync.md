# realtime-sync  (10 modules in 7 repos)

Each entry: repo / module id, scores, source paths, summary, interface, external deps, what to parameterise.

## gmblr / versioned-event-log-state-machine  [platform]  reuse=4 maturity=4 coupling=medium effort=M
- name: Versioned state machine with commit-ordered event log and cursor catch-up
- paths: api/app.py (race_event, events, transitions table), api/models.py (RaceEvent, StreamCursor), api/tests/test_api.py, api/tests/test_postgres.py
- summary: POST /operator/events applies a status transition guarded by optimistic concurrency (expected_version must equal state_version: 409 STATE_VERSION_CHANGED), a transitions table (INVALID_STATUS_TRANSITION), no future events (FUTURE_EVENT) and strictly increasing occurred_at (EVENT_TIME_NOT_INCREASING). Event ids are idempotent: same payload returns the stored row, a different payload is 409 'EVENT_ID_REUSED: <fields that differ>'. The sequence is allocated with UPDATE stream_cursor ... RETURNING so the row lock is held to commit and allocation order equals visibility order (PostgreSQL sequences…
- interface: POST /operator/events {id, race_id, expected_version, status, occurred_at, source_reference, reason>=5 chars}; GET /events?after=&limit= -> {events, next_cursor}.
- external: SQLAlchemy 2.0.52, PostgreSQL row locks
- parameterise: Inject the status set and transitions mapping, entity table and payload schema; add an SSE or WebSocket tail over the same cursor; add per-event authorisation.
- evidence: test_race_event_idempotence_and_no_timer_advance, test_event_requires_current_version_and_valid_progression, test_older_event_cannot_reopen_newer_delay, PG test that pauses the first insert to prove commit order; passes on PG16.

## gmblr / etag-conditional-polling  [platform]  reuse=4 maturity=4 coupling=medium effort=M
- name: ETag board snapshot, 304 proxy and adaptive polling client
- paths: api/app.py (meeting_board), server.mjs (fresh, proxy 304), src/research.ts (json, conditionalJson, limited, heldBoards, loadBoard, ServiceError, REQUEST_MS, FIRST_LOAD_MS), src/ResearchView.tsx (polling effect lines 213-297, URL-state effect lines 299-311)
- summary: Server builds one consistent snapshot per request and tags it with a sha256 of everything except observed_at (weak-comparison If-None-Match, '*' supported, 304 with ETag). The proxy answers a held tag with a bodiless 304 carrying the upstream read time as Date, which the client uses as 'observed at'. Client: per-request AbortController time limits (8 s, 20 s for first load) built without AbortSignal.any for old phones, tag and parsed board held per path (LRU of 8), unchanged boards not re-parsed. Poll loop: 5 s while any race is open, 60 s once all races have a result or are cancelled, stops …
- interface: GET /api/meetings/{id}/board with If-None-Match; loadBoard(venue, meeting, signal, ms, together); conditionalJson(path, signal, ms) -> {body, unchanged, confirmedAt}; ResearchView connection states loading/connected/offline/error.
- external: browser fetch/AbortController, express-free node:http proxy
- parameterise: Extract the poll loop into a usePolling(fetcher, {activeMs, settledMs, isSettled}) hook; make heldBoards size and timeouts options; parse step injected; add SSE fallback.
- evidence: src/research.test.ts (61 tests), scripts/verify-research.mjs (1,490 lines: real API + production server + Chromium: confirmed starts, auto-follow toggle, offline/reconnect, empty meetings), scripts/verify-server.mjs (304 and shared-read checks); 600 simulated desks polling produced no failures (doc…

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
