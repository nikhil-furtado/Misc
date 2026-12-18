# Changelog: pg-sandbox

## 0.1.3

- [security] The child environment judges each outer variable by its value as well as its name: any value that starts
  with `postgres://` or `postgresql://` (trimmed, any case) or reads as a libpq conninfo (`host=`/`hostaddr=` with
  `dbname=`/`port=`) is dropped whatever its name (`reachesADatabase`, INV-pg-sandbox-1). The name rule also covers
  `DATABASE_URI`, `*_DATABASE_URI` and `DATABASE_*_URL` (`DATABASE_PUBLIC_URL`, `DATABASE_PRIVATE_URL`, ...).
- [fix] `isSameProcess` keeps a live pid whose start time cannot be read (cannot tell, so nothing is removed).
- [feat] `sandboxRoot(root?)` takes the root path, so its refusal of a group- or other-writable root is tested.
- [test] A real-cluster test reads `sandbox.json` after `start.mjs --owner-pid` and checks the owner's and starter's
  start times and the watcher's command line.

## 0.1.2

- [security] New INV-pg-sandbox-11: a stale `postmaster.pid` naming another sandbox's live postmaster never makes
  teardown stop it (the data-directory cwd check), pinned by the INV-pg-sandbox-9 test and a probe.
- [security] `namesADatabase` also drops `DB_URL`, `*_DB_URL` and `POSTGRESQL_*` (case-insensitive).
- [fix] The marker records the owner's and starter's start time; `stop.mjs --stale` and the watcher compare pid and
  start time (`isSameProcess`, `isLeftOver`), so a reused pid keeps no sandbox alive.
- [test] The socket's 0700 mode, `--stale` during a slow start, a watcher whose owner pid was reused, and the root
  check (`rootProblem`, now a pure function) each have a test.

## 0.1.1

- [security] Exit 4 is reserved for "the sandbox could not start": a wrapped command's own 4 (pytest's usage or
  missing-file code) and a passing command whose cluster could not be removed now exit 1 with a `with-pg:` note, so
  `legStatus` never records them as verified-partial (`commandExit`, INV-pg-sandbox-8).
- [security] The child environment also drops `DATABASE_URL`, `*_DATABASE_URL`, `DATABASE_URL_*`, `POSTGRES_*`,
  `DIRECT_URL` and `*_DIRECT_URL`, and sets `DATABASE_URL` to the sandbox URL (`namesADatabase`, INV-pg-sandbox-1).
- [security] Teardown signals the pid in `postmaster.pid` only when `/proc` shows it is this cluster's postmaster; a
  stale pid file never makes it stop or SIGKILL another process (`proc.mjs`, INV-pg-sandbox-9).
- [security] The 0700, run-as-user-owned sandbox directory is now an invariant with a test and a probe, and the socket
  is created 0700 too (INV-pg-sandbox-10); a group- or other-writable `/tmp/foundry-pg` is refused.
- [fix] `stop.mjs --stale` also removes a marked sandbox whose server is not running (ownerless or crashed), and never
  one whose starting process is alive (`starter_pid` in the marker).
- [fix] `with-pg -- ""` is a usage error (exit 2) instead of an uncaught exception; a synchronous spawn failure removes
  the cluster at once.

## 0.1.0

- [feat] `with-pg.mjs`: run one command against its own throwaway Postgres 16 cluster (initdb and pg_ctl as the
  `postgres` user through `runuser` when root), with `FOUNDRY_PG_URL` and libpq's variables set and every outer `PG*`
  variable removed; teardown on every exit path; exit 4 (`FND-E060`, `Fix:` line) without running the command when
  Postgres cannot start.
- [feat] `start.mjs` / `stop.mjs`: a cluster for a whole script (`--owner-pid`), `--check`, `--json`, `--stale`.
- [feat] A detached watcher removes a cluster whose owner process is gone (a SIGKILLed run leaves nothing behind).
- [feat] `REQUIRED-BY.md`: the units with a real-Postgres leg, checked against `BUILD-PLAN.json`.
- [security] `stop.mjs` removes only marked sandbox directories directly under `/tmp/foundry-pg` (INV-pg-sandbox-2).
