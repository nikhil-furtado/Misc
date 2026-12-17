# Changelog

## 0.1.0

- [feat] `createLogger`: one JSON record per line with ts, level, service and msg; caller fields nested under `fields`; scoped children; `LOG_LEVEL` read from an env record the caller passes; request id, actor and tenant stamped from a context provider (`createServerLogger` in `./server` reads the core-errors request context).
- [security] Redaction at the emit boundary: every message, field, nested object and Error cause goes through the redactor before the sink; a redactor that throws writes only `[unloggable]`; logging never throws into the caller.
- [security] Redaction engine: ordered detector table as data (labels kept, values replaced by an idempotent `[redacted:Nchars]`), word-based sensitive-key detection that leaves `*_key` data fields readable, a learned-secret registry by value (raw and URL-encoded, bounded), personal mode for reports, and every detector linear-time.
- [security] Errors are logged by name, code, status, reason and reference in summary mode; fatal process handlers log the error name only.
- [feat] Structural walk over Error causes, AggregateError, Map, Set, cycles, toJSON, throwing getters and revoked proxies, with depth, width, node and string budgets; long strings are redacted before they are cut.
- [feat] `installProcessHandlers`: SIGTERM/SIGINT drain (the listener closes before the shutdown line is written) with an idle keep-alive sweep, shutdown hooks and a forced exit after the drain budget; `requestLogMiddleware` and `withRequestLog` write route templates, never query strings.
- [feat] Bounded problem ring with repeat counts and a redacted report; `teeSink`, `captureLogs`, `setLogSink` and `assertNoLeak` for tests.
