# Changelog

## 0.1.0

- [feat] Ids: prefixed monotonic ULIDs (`newId`, `createIdSource` with injectable clock and randomness), a prefix registry (`definePrefixes`), random public codes, SHA-256 `deterministicId` over type- and length-framed parts, `deterministicUuid` (RFC 9562 v8 layout) and `parseId`.
- [feat] Ports and adapters: `defineDriver` selects a driver from a name and settings the app passes in, reports `PortStatus` (missing settings by name, never values), answers `Result` with `retryable` and never throws; `createAppContext` with clock and test overrides; `TestClock`, `StubAdapter` (down toggle, idempotency replay) and `RecordingSink`.
- [feat] Cache: `defineCache` with TTL, LRU memory driver, Redis driver over a caller's client, single-flight loads, version keys for append-only data, tenant namespaces, fail-open on a throwing, slow or garbled tier, and metrics events.
- [feat] Events: `defineEvents` validates every payload with its schema, numbers events, keeps a replay ring with gap detection, streams transient events without buffering them, and isolates failing subscribers and adapters.
- [feat] QR: `encodeQr` (numeric, alphanumeric and UTF-8 byte modes, all levels, versions 1-40, ISO mask penalty) and `qrToSvg` with validated options; checked module for module against reference symbols.
