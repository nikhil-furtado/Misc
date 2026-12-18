# core-ids-utils

## Use when
Any app that needs ids, swappable drivers for outside services, a cache, in-process events or a QR code. Prefixed sortable ids (`ord_01J...`) and SHA-256 deterministic ids for seeds and idempotent upserts; one ports-and-adapters selector so every external service has a zero-credential local twin, reports its status and answers `Result` instead of throwing; a fail-open cache keyed by tenant and data version; a schema-checked event bus with sequence numbers and a replay ring for SSE; a QR encoder that renders SVG.
- If you need "a driver chosen by `<X>_DRIVER` that never crashes the app when credentials are missing", use `defineDriver`.
- If you need "an id that is the same on every run for the same input", use `deterministicId` or `deterministicUuid`.

## Not for
- Human document numbers (invoices, receipts): use db-numbering; ids and public codes are not sequence numbers.
- Durable queues, outboxes and their runners (jobs-queue, jobs-outbox); throttling (sec-rate-limit).
- Cross-process delivery guarantees: put a broker behind a `BusAdapter`. Reading QR codes from a camera.
- Rendering the QR as a component: this module returns an SVG string; a UI module wraps it.

## Install
`foundry add core-ids-utils`. Env name declared in `src/env.ts` (`envSpec`, data only): `AI_DRIVER` (optional, default `local`); the app's env layer reads it and passes it to `select`, this module reads no environment variable. No tables. Redis is optional: pass your own client (see Gotchas for its options).

<!-- foundry:generated:env -->
| Variable | Required | Secret | Dev default | Purpose |
| --- | --- | --- | --- | --- |
| `AI_DRIVER` | no | no | `local` | Name of the AI driver the app selects; the app reads it and passes it to defineDriver(...).select(choice, settings). This module reads no environment variable. |
<!-- /foundry:generated:env -->

## Wire
```ts
const mail = defineDriver<Mailer>("email", { default: "local", drivers: { local: { create: localMailer }, smtp: { needs: ["SMTP_HOST", "SMTP_PASSWORD"], create: smtpMailer } } });
const ctx = createAppContext({ mail: mail.select(env.EMAIL_DRIVER, env), bus: defineEvents({ "order.paid": OrderPaid }) });
const id = newId(definePrefixes({ order: "ord" }).order);                    // "ord_01J..."
```
Ids: `newId(prefix): Id<P>`; `createIdSource({ now?, random? })` -> `{ newId, newPublicCode }` (monotonic per source); `definePrefixes({ name: "abc" })` (2-8 chars, unique, frozen); `newPublicCode(length = 12)` (6-64 Crockford chars, random); `deterministicId(prefix, ...parts)`; `deterministicUuid(namespace, key)` (RFC 9562 v8 layout); `parseId(value, expectedPrefix?) -> { prefix, ts } | null`; `type Id<P>`.

Ports: `defineDriver<P>(port, { default, drivers: { name: DriverSpec<P> { needs?, create(settings), describe? } } })` -> `{ port, names, select(choice, settings) }` -> `DriverHandle<P> { port, driver, status(): PortStatus, get(): Result<P> }`. `PortStatus { port, driver, configured, missing, detail }`. `type Result<T>`, `ok(value)`, `err(message, retryable)`. `createAppContext(services, { clock?, overrides? }) -> AppContext { clock, services, integrations(): PortStatus[] }`. `type Clock`, `systemClock`.

Testing: `new TestClock(start?)` (`now`, `ms`, `advance`, `set`); `new StubAdapter<I, O>(respond)` (`down`, `failNext(error, retryable)`, `call(input, idempotencyKey?)`, `calls`); `new RecordingSink<T>()` (`send`, `sent`, `down`, `clear`).

Cache: `defineCache<V>({ name, ttlMs, max?, version?, driver?, clock?, driverTimeoutMs = 250, onEvent? }) -> RootCache<V> { get, getOrLoad, invalidate, clear, stats, forTenant(id): Cache<V>, clearAll }`; `type Cache<V>` (one namespace: no `forTenant`, no `clearAll`); `memoryCacheDriver({ max?, clock? })`; `redisCacheDriver(client: RedisLike)` (an ioredis client fits); `singleFlight<V>()` -> `(key, fn)`; `type CacheDriver`.

Events: `defineEvents(schemas, { transient?, ringSize = 300, clock?, startSeq?, onError?, deliveryTimeoutMs? }) -> EventBus { publish, subscribe(name | "*", fn), since(seq) -> { events, gap }, use(adapter), lastSeq }`; `type SchemaLike<T>` (a zod schema fits), `BusEvent { seq, name, payload, at, transient }`, `BusAdapter { name, forward }`.

QR: `encodeQr(text, { ecc = "M", minVersion?, maxVersion?, mask?, boostEcc? }) -> QrCode { version, ecc, mode, mask, size, modules }`; `qrToSvg(code, { size?, margin = 4, fg?, bg?, title? })`; `QrCapacityError` when the text does not fit; `type QrOptions`.

## Gotchas
- `select` never throws: a missing setting, an unknown driver name or a `create` that throws all give `configured: false` and `get()` an `err`. Show `ctx.integrations()` on the settings screen; `status()` names missing settings, never their values.
- An unknown driver name is an error, not the default: a typo in `EMAIL_DRIVER` must not silently fall back to the local twin in production.
- Ports return `Result` with `retryable`; the queue decides on retries. Not configured is non-retryable, an outage is retryable.
- Test outages with `StubAdapter.down` / `failNext` and `RecordingSink.down`; never assume the happy path.
- A port that holds messages for later (outbox, held notifications) needs a scheduled runner; this module ships none, the jobs module owns it.
- `deterministicId` frames each part with its type and length before SHA-256: `("a b", "c")` and `("a", "b c")` differ, and so do `1` and `"1"`. Never replace it with a hand-rolled hash or a joined string. Parts with a lone surrogate, `NaN` or `Infinity` are refused.
- `newPublicCode` is random and carries no time; do not slice `Date.now()` for references.
- The cache fails open: a driver that throws, hangs past `driverTimeoutMs` or returns garbage, or a key or version that cannot be encoded, is a miss and the loader runs. It is never a dependency of the request. Keys may hold any text, lone surrogates included; a key or version over 256 encoded characters is stored as its SHA-256 (`%h` + hex), so stored keys stay short.
- Redis: create the client with `{ enableOfflineQueue: false, maxRetriesPerRequest: 0 }` so an outage errors at once and fails open; with ioredis defaults every call waits `driverTimeoutMs` while commands pile up in the offline queue.
- For append-only data pass `version` (a cheap count or change stamp) instead of a short TTL; a failing version read loads fresh and caches nothing.
- Use `forTenant(tenantId)` for any tenant data; the plain cache is one shared namespace. Hand tenant code the `Cache<V>` view only: its `clear` drops that tenant's entries, and it cannot reach another tenant. `clearAll` (root only) drops every tenant and version.
- `invalidate` drops the current version's key and keeps a load of that key already running from caching its value, and later callers do not join it; `clear` does the same for its own namespace, `clearAll` for all. Another key's or another tenant's writes never stop a load. Another process's load is not stopped, so prefer `version` for data that changes.
- `since(seq)` with `gap: true` means events were evicted: resync the client from the source. Mark token deltas and progress ticks `transient`; they never reach the ring or adapters.
- A subscriber or adapter that throws is reported to `onError` and never breaks `publish`. `publish` waits for every one unless `deliveryTimeoutMs` is set; set it when a subscriber does I/O. Subscribers get a deep-frozen copy of the payload, so it must be plain data (no functions: TypeError). Only objects and arrays are deep-protected: a Date, Map or Set in a payload stays mutable, so one subscriber's `setTime` or `set` changes what the others and `since()` see, and a non-empty typed array is refused (TypeError); send ISO strings, arrays and plain objects instead.
- A non-integer `since` cursor (a bad `Last-Event-ID` parsed with `Number`) answers `gap: true`: resync. `startSeq` must be a whole number.
- The encoder is checked module-for-module against a reference encoder at every forced mask, not only by decoding; keep that check when changing it.
- Keep QR payloads short (a signed token or id, not JSON) so the symbol stays at a low version and scans from a screen. Text over 7089 characters is refused before any work (`QrCapacityError`), text with a lone surrogate with RangeError.
- `qrToSvg` refuses colours other than hex, `currentColor`, `transparent` or a keyword, non-integer or out-of-range size (1-8192) and margin (0-64), and a `QrCode` that is not a well-formed symbol (it may come from JSON or a cache); pass the title as text, it is escaped.

## Verify
```
foundry verify core-ids-utils --strict
npx tsc -p tools/toolchain/tsconfig.root.json --noEmit
TZ=Asia/Kolkata npx vitest run modules/core-ids-utils && TZ=UTC FOUNDRY_TEST_SHUFFLE=7 npx vitest run modules/core-ids-utils
node tools/scanners/guard.mjs modules/core-ids-utils --copy-set --layer foundation --kind lib
```
Green: every command exits 0. The Redis leg starts redis-server on a unix socket in a temporary folder and stops it; without redis-server it is skipped and the run is verified-partial.
