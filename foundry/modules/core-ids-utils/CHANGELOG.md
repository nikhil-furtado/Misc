# Changelog

## 0.1.0

- [feat] Ids: prefixed monotonic ULIDs (`newId`, `createIdSource` with injectable clock and randomness), a prefix registry (`definePrefixes`), random public codes, SHA-256 `deterministicId` over type- and length-framed parts, `deterministicUuid` (RFC 9562 v8 layout) and `parseId`.
- [feat] Ports and adapters: `defineDriver` selects a driver from a name and settings the app passes in, reports `PortStatus` (missing settings by name, never values), answers `Result` with `retryable` and never throws; `createAppContext` with clock and test overrides; `TestClock`, `StubAdapter` (down toggle, idempotency replay) and `RecordingSink`.
- [feat] Cache: `defineCache` with TTL, LRU memory driver, Redis driver over a caller's client, single-flight loads, version keys for append-only data, tenant namespaces, fail-open on a throwing, slow or garbled tier, and metrics events.
- [feat] Events: `defineEvents` validates every payload with its schema, numbers events, keeps a replay ring with gap detection, streams transient events without buffering them, and isolates failing subscribers and adapters.
- [feat] QR: `encodeQr` (numeric, alphanumeric and UTF-8 byte modes, all levels, versions 1-40, ISO mask penalty) and `qrToSvg` with validated options; checked module for module against reference symbols.
- [fix] Cache: keys are laid out `name:tenant:version:key`; a tenant view's `clear()` drops only that tenant, `clearAll()` and `forTenant` exist on the root cache only (`RootCache<V>`). Keys and versions with a lone surrogate, or that cannot be turned into text, no longer throw: they are encoded injectively or fail open. An invalidate or clear keeps a load already running from caching its value.
- [fix] QR: `qrToSvg` checks the `QrCode` symbol (version, size, module grid) and refuses a non-text title; `encodeQr` refuses text over 7089 characters before building it and text with a lone surrogate.
- [fix] Ids: `deterministicId` and `deterministicUuid` refuse parts with a lone surrogate and non-finite numbers.
- [fix] Events: `startSeq` must be a whole number, a non-integer `since` cursor answers `gap: true`, subscribers get a deep-frozen copy of the payload (a payload that is not plain data is a TypeError), and `deliveryTimeoutMs` stops `publish` waiting for a hung subscriber or adapter.
- [fix] Cache: an invalidate retires only the running loads of its key and namespace, and a clear only its own namespace's, so one tenant's writes no longer stop another tenant's loads from collapsing or caching; key and version segments over 256 encoded characters are stored as a SHA-256 (`%h` + hex).
- [fix] QR: hostile colours that start or end with a valid keyword or hex value are pinned as refused.
