# Provenance: core-ids-utils

Never copied into apps (`files.exclude`).

## Sources

- getfit (primary): `src/modules/access/qr.ts` (the whole encoder: segments, Reed-Solomon, placement, masks, ISO penalty, SVG path; split here into the codewords file and the drawing file), `src/modules/access/qr.test.ts` (reference vectors and the parts tests, ported below)
- nitksaa (primary): `src/lib/email/types.ts` (seam `EmailDriver`, `SendResult`, `EmailStatus`: one driver shape with a reported status), `src/lib/email/send.ts`, `src/lib/email/drivers/` (local twin beside the real driver), `src/lib/storage/types.ts`, `src/lib/storage/driver.ts` (seam `storage()` and `StorageStatus`: memoised selection, status without values), `src/lib/ai/types.ts`, `src/lib/ai/client.ts`, `src/lib/enrichment/providers/types.ts` (the same shape repeated per service: the reason for one generic `defineDriver`)
- stridez (primary): `src/lib/db/ids.ts` (seams `encodeTime`, `ulid`, `newId`, `deterministicId`, `isId`: prefixed Crockford ULID; the prefix table became `definePrefixes`), `src/lib/cache.ts` (seams `CacheDriver`, `cache()`, `cached`, `cacheKeys`: memory TTL driver behind an interface with a Redis seam)
- vep (primary): `apps/api/src/context.ts` (AppContext with an injectable clock), `apps/api/src/server.ts`, `apps/api/src/modules/integration/erp.ts`, `apps/api/src/modules/notifications/service.ts`, `apps/api/src/shared/gateway-client.ts` (ports returning results), `apps/api/test/helpers.ts` (seams `TestClock`, `StubGatewayClient`, `makeWorld`: test doubles), `packages/events/src/bus.ts`, `packages/events/src/contracts.ts` (schema-checked event contracts), `packages/events/src/sqs.ts` (the forwarder seam that became `BusAdapter`)
- clinicos (secondary): `backend/src/config/redis.js` (seams `cacheGet`, `cacheSet`, `cacheDel`: every Redis error is a miss)
- edubuddy (secondary): `src/lib/id.ts` (seams `newPublicCode`, `deterministicId`: unambiguous alphabet; SHA-256 replacing the hash that collided)
- gmblr (secondary): `api/app.py` (seam `_cached_marginals`: an LRU over immutable, append-only rows; the version-key idea)
- harness (secondary): `server/engine/bus.ts` (seam `EventBus`: monotonic seq, ring of 300, transient types, a listener that throws is caught)
- isw (reference): `apps/web/lib/site-sync.ts` (seams `stampTags`, `readSiteSyncVersions`: change stamps as cache versions)
- picasso (reference): `src/lib/jobs/ids.ts` (a SHA-256 id shaped as a uuid so a uuid primary key dedupes jobs)
- rolo: not available in this container; not needed by this unit.

## Absorbed candidates

- ids-ulid-prefixed
- ports-adapters-di
- cache-kit
- typed-event-bus
- qr-svg-encoder

## Ledger lessons

| Ledger | Class | Where |
|---|---|---|
| L0106 | design | INV-core-ids-utils-1 (made a tested invariant: framing plus SHA-256, 100k near-identical seeds) |
| L0107 | defect | INV-core-ids-utils-2 |
| L0486 | defect | INV-core-ids-utils-4, INV-core-ids-utils-6 |
| L0487 | defect | INV-core-ids-utils-5 |
| L0488 | design | INV-core-ids-utils-14 -> AGENT.md#gotchas; `StubAdapter.down`, `failNext`, `RecordingSink.down` |
| L0489 | design | INV-core-ids-utils-15 -> AGENT.md#gotchas |
| L0155 | defect | INV-core-ids-utils-7 (memory driver in `test/cache.test.ts`, a stopped real Redis in `test/cache-redis.test.ts`) |
| L0156 | defect | INV-core-ids-utils-8 |
| L0201 | defect | INV-core-ids-utils-10 |
| L0202 | defect | INV-core-ids-utils-11 |
| L0495 | design | INV-core-ids-utils-16 -> AGENT.md#gotchas; `test/qr-reference.test.ts` |
| L0496 | design | INV-core-ids-utils-17 -> AGENT.md#gotchas; the short-token test in `test/qr.test.ts` |

Added by this build: INV-core-ids-utils-3 (monotonic ids), INV-core-ids-utils-9 (tenant keys, security, probe), INV-core-ids-utils-12 (schema rejection before numbering), INV-core-ids-utils-13 (SVG options cannot break out of an attribute, security, probe); in fix rounds INV-18 (injective key layout), INV-19 (checked SVG numbers and symbol), INV-20 (anchored colour pattern) and INV-21 (one tenant's invalidate or clear never stops another tenant's load), all security with probes.

Candidate verification items: "10k ids unique and ordered" -> `test/ids.test.ts`; "deterministicId stable across runs" -> the pinned-values test; "Id<'usr'> not assignable to Id<'inv'>" -> `@ts-expect-error` lines in `test/ids.test.ts` (checked by tsc); "contract test per port" -> `test/port-contract.ts` run against the memory and Redis cache drivers and the example notifier; "example app boots with zero env vars" -> `examples/usage.ts` smoke in `test/ports.test.ts`; Redis leg -> `test/cache-redis.test.ts` against the system redis-server.

## Ported tests

| Source test | Status | New test title or reason |
|---|---|---|
| getfit `src/modules/access/qr.test.ts` "matches the reference for … text at version …, mask …" | changed | "equals the reference symbol for … text at …, mask …" (8 vectors: 4 from the source; the 4 that carried product URLs and names were replaced by neutral texts whose matrices come from the pinned node qrcode at the same version, level and forced mask) |
| getfit `src/modules/access/qr.test.ts` "chooses the smallest version that fits when none is forced" | ported | "picks the smallest version that holds the text when none is forced" |
| getfit `src/modules/access/qr.test.ts` "picks the lowest-penalty mask, and that symbol equals the one forced to the same mask" | ported | "chooses the lowest-penalty mask, and that symbol equals the one forced to the same mask" |
| getfit `src/modules/access/qr.test.ts` "encodes HELLO WORLD at 1-M into the published data and error-correction codewords" | ported | "HELLO WORLD at 1-M yields the standard's published data and error-correction codewords" |
| getfit `src/modules/access/qr.test.ts` "writes the fifteen format bits for every level and mask" | ported | "format bits: all 32 level and mask pairs give the standard's fifteen-bit words" |
| getfit `src/modules/access/qr.test.ts` "writes the eighteen version bits from version 7" | ported | "version bits: versions 7 and 40 give the standard's eighteen-bit words" |
| getfit `src/modules/access/qr.test.ts` "places the alignment patterns where the standard puts them" | ported | "alignment pattern centres match the standard's table from version 1 to 40" |
| getfit `src/modules/access/qr.test.ts` "knows the data capacity at the extremes" | ported | "data codeword capacity at versions 1 and 40 matches the standard" |
| getfit `src/modules/access/qr.test.ts` "uses the narrowest mode that holds the whole text" | changed | "uses the narrowest single mode that holds the whole text, UTF-8 in byte mode" |
| getfit `src/modules/access/qr.test.ts` "refuses text that no allowed version can hold, rather than truncating it" | changed | "refuses text no allowed version can hold, and bad options, rather than truncating" |
| getfit `src/modules/access/qr.test.ts` "raises the level only when the version already chosen has room" | changed | "raises the level only when the version already chosen has room (all four levels exposed)" |
| getfit `src/modules/access/qr.test.ts` "draws every dark module once, inside a four-module quiet zone" | ported | "the SVG path covers each dark module exactly once, offset by the four-module quiet zone" |
| getfit `src/modules/access/qr.test.ts` "reports the side with its quiet zone for the viewBox" | changed | "renders a standalone SVG whose viewBox is the side with its quiet zone" (`qrDrawing` became `qrToSvg`) |
| (none) | new | `test/qr-reference.test.ts`: 200 seeded payloads and masks 0-7 compared module for module with the pinned node qrcode, and the same 200 payloads decoded back with the pinned jsqr 1.4.0 |

## Deviations

- `encodeQr` returns a `QrCode` record (`version`, `ecc`, `mode`, `mask`, `size`, `modules`) rather than the bare `boolean[][]` of the interface sketch: callers need the version and mask for checks and layout. `qrToSvg(code, options)` replaces the source's `qrDrawing`; options are validated (INV-13).
- No `QrImage` React component: the foundation layer bans React. Render the SVG string (inline or as an image data URL) from a UI module.
- `redisCacheDriver(client)` takes a client the app built (an ioredis instance fits `RedisLike`) instead of `redisCache(url)`: a foundation module opens no connections and reads no URL.
- `defineDriver(port, { default, drivers })` returns a registry whose `select(choice, settings)` takes the driver name and settings from the app's env spec, instead of reading `env: 'EMAIL_DRIVER'` itself: the layer forbids environment reads and driver variables belong to their service modules. `AI_DRIVER` is declared in module.json for the env owner map but is not read here.
- An unknown driver name is an error (`configured: false`), never the default; the sketch did not say.
- `withSingleFlight(key, fn)` is `singleFlight<V>()` returning `(key, fn)`, so each cache owns its in-flight map.
- `deterministicId` frames each part with type and length before hashing instead of joining with a separator, so shifted separators cannot collide (the edubuddy collision lesson, made stricter).
- `deterministicUuid` uses the RFC 9562 version 8 layout over SHA-256, not version 5 (which is defined over SHA-1).
- The integration test runs against the system redis-server on a unix socket in a temporary folder instead of ioredis-mock (not pinned, and a mock would not show a real outage); ioredis 6.2.0 is the pinned client.
- The jsQR decode round trip runs against the pinned jsqr 1.4.0 (a root devDependency); without it installed the test is skipped and names `foundry pins install`. The module-for-module comparison with the pinned node qrcode covers 200 payloads and every mask. node qrcode's own automatic mask choice disagrees with the ISO penalty about a third of the time, so automatic choice is checked as "lowest ISO penalty", not against that library.
- Fix round 1 (verifier findings): the cache key layout became `name:tenant:version:key` so a tenant view's `clear()` drops that tenant only, `clearAll()` and `forTenant` moved to the root cache (`RootCache<V>`); key and version encoding cannot throw (lone surrogates are encoded code unit by code unit under `%u`) and any key-building failure is a fail-open miss; INV-18 (injective key layout) and INV-19 (checked numbers and symbol in `qrToSvg`) split out of INV-9 and INV-13 so each carries its own probe, the schema allowing one probe per lesson.
- Fix round 2 (verifier findings): the cache's global invalidation counter is gone. Each running load is a record keyed by its stored key; an invalidate retires the loads of its own key in its own namespace, a clear those of its own namespace and clearAll every one, so another tenant's writes never stop a load from being shared or cached (INV-21, security, probe). This is the per-key and per-namespace generation the finding asked for, held on the running load instead of in counters that outlive it, so nothing grows with the number of keys ever invalidated. Key and version segments over 256 encoded characters are stored as `%h` plus the SHA-256 of their UTF-16 code units (not `h`: `h` plus hex is a possible encodeURIComponent output). The colour pattern's anchors got their own lesson and probe (INV-20) because INV-13 already carries one. Bus payloads: Date, Map, Set and typed arrays are documented as not deep-protected rather than cloned per subscriber.
- Four source vectors named a product and a place; they were replaced by neutral texts with matrices from the pinned node qrcode (the source's came from python-qrcode and were decoded by ZXing). The other four are the source's, unchanged.
