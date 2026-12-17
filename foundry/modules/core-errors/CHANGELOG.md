# Changelog

## 0.1.0

- [feat] AppError with thirteen closed codes, default HTTP status per code and a userMessage that never derives from the internal message; `defineAppErrors` for app reasons; opt-in `mapPgError`; structural Zod mapping.
- [feat] `errorResponse` answers JSON with an 8-hex reference that the log sink also receives; 5xx and unknown throwables answer a generic sentence; `bodyError` and `readJsonBody` answer 400 and 413 for bad and oversize bodies.
- [feat] Request context: strict inbound x-request-id, trusted-hop client IP, user agent capped at 400 code points; AsyncLocalStorage, `setActor`, Express-style middleware (`./server`) and a Next route-handler wrapper (`./next`).
- [feat] Retry: `backoffMs` with none, full and half jitter, `retryPolicy` with Retry-After, named presets, `classify` rule list, `withRetry`, and `settleAttempt` for queue and outbox rows (a missing handler is a failed attempt).
- [fix] Middleware slot 10 is now `requestIdMiddleware(request): Headers` from the pure main entry (edge-safe); the Node/Express `requestContextMiddleware` is wired by hand and no longer registered in the chain.
- [fix] The edge-safety invariant scans every import form (static, re-export, bare side effect, dynamic `import()`, `require`) and unprefixed builtin names, follows every relative specifier, and covers the slot-10 file; it carries a mutation probe.
- [fix] `bodyError` maps every exposed body-parser 4xx (too many parameters 413, unsupported charset or encoding 415); Retry-After is whole seconds from 1 to a year; client IPs are parsed (port and brackets stripped, non-addresses null); `maxRetryAfterMs` must be finite and NaN or negative hints are ignored; `withRetry` sleeps in setTimeout-sized chunks; `withRequestContext` passes `Response.error()` through; `readJsonBody` on a used body is an internal AppError.
