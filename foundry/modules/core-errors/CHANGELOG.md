# Changelog

## 0.1.0

- [feat] AppError with thirteen closed codes, default HTTP status per code and a userMessage that never derives from the internal message; `defineAppErrors` for app reasons; opt-in `mapPgError`; structural Zod mapping.
- [feat] `errorResponse` answers JSON with an 8-hex reference that the log sink also receives; 5xx and unknown throwables answer a generic sentence; `bodyError` and `readJsonBody` answer 400 and 413 for bad and oversize bodies.
- [feat] Request context: strict inbound x-request-id, trusted-hop client IP, user agent capped at 400 code points; AsyncLocalStorage, `setActor`, Express-style middleware (`./server`) and a Next route-handler wrapper (`./next`).
- [feat] Retry: `backoffMs` with none, full and half jitter, `retryPolicy` with Retry-After, named presets, `classify` rule list, `withRetry`, and `settleAttempt` for queue and outbox rows (a missing handler is a failed attempt).
