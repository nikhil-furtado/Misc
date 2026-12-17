# Provenance: core-ids-utils

## Sources

- getfit (primary): `src/modules/access/qr.ts`, `src/modules/access/qr.test.ts`
- nitksaa (primary): `src/lib/email/types.ts`, `src/lib/email/send.ts`, `src/lib/email/drivers/`, `src/lib/storage/types.ts`, `src/lib/storage/driver.ts`, `src/lib/ai/types.ts`, `src/lib/ai/client.ts`, `src/lib/enrichment/providers/types.ts`
- stridez (primary): `src/lib/db/ids.ts`, `src/lib/cache.ts`
- vep (primary): `apps/api/src/context.ts`, `apps/api/src/server.ts`, `apps/api/src/modules/integration/erp.ts`, `apps/api/src/modules/notifications/service.ts`, `apps/api/src/shared/gateway-client.ts`, `apps/api/test/helpers.ts`, `packages/events/src/bus.ts`, `packages/events/src/contracts.ts`, `packages/events/src/sqs.ts`
- clinicos (secondary): `backend/src/config/redis.js`
- edubuddy (secondary): `src/lib/id.ts`
- gmblr (secondary): `api/app.py`
- harness (secondary): `server/engine/bus.ts`
- isw (reference): `apps/web/lib/site-sync.ts`
- picasso (reference): `src/lib/jobs/ids.ts`

## Absorbed candidates

- ids-ulid-prefixed
- ports-adapters-di
- cache-kit
- typed-event-bus
- qr-svg-encoder

## Ported tests

| Source test | Status | New test title or reason |
|---|---|---|

## Deviations

none
