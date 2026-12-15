# sec-rate-limit

## Use when
A public endpoint needs request budgets.
If you need to slow clients down, use this.

## Not for
Queueing work: use a job queue.

## Install
`foundry add sec-rate-limit`

## Wire
Call `limit(request)` once per route.

## Gotchas
Key the limiter by the trusted client address, never the raw header.

## Verify
`foundry verify sec-rate-limit --strict`
