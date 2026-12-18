# Constitution: {{project_name}}

The law of this project: short, stable, and changed only with a Maintenance log entry. It is not a data dump: schemas,
client data and long specifications live in code or in `docs/`, and this file points to them.

## Purpose

(One paragraph: what the project is and who it serves.)

## North star

(One sentence: the outcome that decides trade-offs.)

## Behavioural rules

1. Protocol 0: no tools code until the discovery questions are answered, the schema is pointed to below and the
   blueprint in `task_plan.md` is approved.
2. Data first: define the shape of the data before the code that moves it.
3. Save first, work second: write the request into `WORK_LOG.md` before acting on it.
4. Self-annealing: when a tool fails, analyse, patch, test, then update the SOP in `architecture/` so it cannot recur.
5. Intermediate files go in `.tmp/` (git-ignored); deliverables go to their destination, and only then is work done.

## Invariants

(Numbered rules that must always hold. Each one also appears in the invariants table of `docs/ARCHITECTURE.md` with
its enforcing check.)

## Schema

The schema is owned by code: `src/db/schema.ts` (replace with the real path). Do not copy it here; the drift check
compares the code with the documentation, not this file.

## Maintenance log

Newest entry last: date, what changed in this file, why.
