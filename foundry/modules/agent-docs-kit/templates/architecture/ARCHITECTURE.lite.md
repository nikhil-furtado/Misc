# Architecture: {{project_name}}

The contract code is built against. `node tools/agent-docs/check-architecture-doc.mjs` keeps it honest.

## Stack

Pin exact versions (no ranges): frameworks have changed under agents mid-project.

| component | version |
|---|---|
| runtime | (exact version) |
| framework | (exact version) |
| database | (exact version) |
| test runner | (exact version) |

## Invariants

Status is `enforced` (enforced_by names files that exist and mention the id), `manual` (enforced_by names who or what
reviews it) or `aspirational` (nothing checks it yet, and the table says so).

```invariants
| id | statement | enforced_by | status |
|---|---|---|---|
| INV-1 | Configuration is read in one place, and a secret has no default. | `tests/config.test.ts` | aspirational |
| INV-2 | Every route denies access unless a permission allows it. | code review of each new route | manual |
{{pack_invariants}}
```

## Environment variables

| name | required | secret | dev_default | doc |
|---|---|---|---|---|
| APP_ENV | yes | no | development | development, test, staging or production |
