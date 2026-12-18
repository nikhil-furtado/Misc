# Architecture: {{project_name}}

The contract every contributor, human or agent, builds against. `node tools/agent-docs/check-architecture-doc.mjs`
keeps it honest; frozen contracts and directory ownership are in `docs/BUILD_CONTRACT.md`.

## 1. Stack

Pin exact versions (no ranges): frameworks have changed under agents mid-project.

| component | version |
|---|---|
| runtime | (exact version) |
| framework | (exact version) |
| database | (exact version) |
| ORM or query layer | (exact version) |
| test runner | (exact version) |

## 2. Layout

(The top-level directories and what each holds, one line each.)

## 3. Module boundaries

(Which part may import which; the check that enforces it, or "manual".)

## 4. Invariants

Status is `enforced` (enforced_by names files that exist and mention the id), `manual` (enforced_by names who or what
reviews it) or `aspirational` (nothing checks it yet, and the table says so).

```invariants
| id | statement | enforced_by | status |
|---|---|---|---|
| INV-1 | Configuration is read in one place, and a secret has no default. | `tests/config.test.ts` | aspirational |
| INV-2 | Every route denies access unless a permission allows it. | code review of each new route | manual |
{{pack_invariants}}
```

## 5. Testing

(What must have a test: invariants first, then anything with an acceptance criterion. The verify command.)

## 6. Environment variables

| name | required | secret | dev_default | doc |
|---|---|---|---|---|
| APP_ENV | yes | no | development | development, test, staging or production |

## 7. Deviations

Every departure from the requirements is an entry in `docs/DECISIONS.md` with its cost and reversal path.

## 8. Git workflow for agents

- One branch per task; a task id in every commit and in the CHANGELOG entry.
- Write only inside the paths `docs/BUILD_CONTRACT.md` assigns to you; migration numbers come from your range there.
- Never rewrite published history; never commit generated output or `.tmp/`.
