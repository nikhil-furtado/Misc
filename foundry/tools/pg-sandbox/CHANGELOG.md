# Changelog: pg-sandbox

## 0.1.0

- [feat] `with-pg.mjs`: run one command against its own throwaway Postgres 16 cluster (initdb and pg_ctl as the
  `postgres` user through `runuser` when root), with `FOUNDRY_PG_URL` and libpq's variables set and every outer `PG*`
  variable removed; teardown on every exit path; exit 4 (`FND-E060`, `Fix:` line) without running the command when
  Postgres cannot start.
- [feat] `start.mjs` / `stop.mjs`: a cluster for a whole script (`--owner-pid`), `--check`, `--json`, `--stale`.
- [feat] A detached watcher removes a cluster whose owner process is gone (a SIGKILLed run leaves nothing behind).
- [feat] `REQUIRED-BY.md`: the units with a real-Postgres leg, checked against `BUILD-PLAN.json`.
- [security] `stop.mjs` removes only marked sandbox directories directly under `/tmp/foundry-pg` (INV-pg-sandbox-2).
