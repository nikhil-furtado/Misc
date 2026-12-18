# Pack: idempotency

Enforced by: manual

Stamped when the app takes payments or webhooks.

## Rule

| P-IDEMPOTENCY-1 | Every external payment or webhook carries an idempotency key, and a replay is a no-op. | Providers retry; without a key a retry charges or fulfils twice. | UNENFORCED |

## Invariant

| INV-IDEMPOTENCY-1 | Processing the same event twice leaves the same state as processing it once. | a replay test for each handler | manual |
