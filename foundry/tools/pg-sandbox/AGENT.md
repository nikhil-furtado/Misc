# pg-sandbox

A throwaway, real Postgres 16 cluster per command or per script, for the legs PGlite cannot run: the postgres-js
driver path, advisory locks, `SKIP LOCKED`, row-level security, concurrency races. Zero dependencies (Node 22).

## Use when

- A test or check must run against real Postgres 16 on this machine (`test/pg/` legs, the Python `db_backend` leg,
  the end-to-end boot of a Postgres-backed template).
- The session runs as root: `initdb` refuses root, so this tool runs `initdb` and `pg_ctl` as `postgres` via `runuser`.

## Not for

- Development databases (use PGlite) or anything that must survive the command: every cluster is deleted.
- Docker: there is no daemon here, and nothing defaults to `docker compose`.
- TCP clients: the cluster listens on its unix socket only (`listen_addresses=''`); the port names the socket.

## Install

Nothing to install: it uses `/usr/lib/postgresql/16/bin` (`FOUNDRY_PG_BINDIR` points elsewhere), `runuser` and the
`postgres` user when root (an ordinary user runs the binaries directly). `start.mjs --check` says whether it can run.

## Wire

```
node tools/pg-sandbox/with-pg.mjs [--id <name>] -- <command> [args...]       # one command, then teardown
tools/toolchain/run-heavy node tools/pg-sandbox/with-pg.mjs -- npx vitest run test/pg   # takes two heavy slots
eval "$(node tools/pg-sandbox/start.mjs --id my-unit --owner-pid $$)"         # exports FOUNDRY_PG_URL, FOUNDRY_PG_DIR
node tools/pg-sandbox/stop.mjs "$FOUNDRY_PG_DIR"                              # or: stop.mjs --stale
node tools/pg-sandbox/start.mjs --check [--json]                              # can a cluster start here?
```

- The command gets `FOUNDRY_PG_URL=postgresql://postgres@/postgres?host=<dir>&port=<port>` (socket directory, port,
  user and database all in the URL, so it survives a test sandbox that removes `PG*`), `DATABASE_URL` set to the same
  URL (what apps and `core-config-env` read), `FOUNDRY_PG_DIR`, and libpq's `PGHOST`, `PGPORT`, `PGUSER`,
  `PGDATABASE`. Every outer variable that points at a database is removed first. By name (`namesADatabase`): `PG*`,
  `DATABASE_URL`/`_URI`, `*_DATABASE_URL`/`_URI`, `DATABASE_URL_*`, `DATABASE_*_URL`, `POSTGRES_*`, `POSTGRESQL_*`,
  `[*_]DB_URL`, `[*_]DIRECT_URL`; and by value (`reachesADatabase`), whatever the name: a trimmed value starting
  `postgres://` or `postgresql://` (any case), or a libpq conninfo (`host=`/`hostaddr=` with `dbname=`/`port=`).
  Map a second database variable inside the command: `sh -c 'ORDERS_DATABASE_URL="$FOUNDRY_PG_URL" npm test'`.
- It also gets `FOUNDRY_REQUIRE_PG=1` unless the caller set a value, so the Python `db_backend` leg fails instead of
  skipping when psycopg is missing: under `with-pg`, "every database" means both.
- Exit codes: the command's own (128 + signal when killed); `2` usage (`FND-E001`); `4` ONLY when the sandbox could
  not start (`FND-E060`, one cause line and a `Fix:` line), and then the command is not run at all. A command's own
  `4` (pytest: usage error, missing file) and a passing command whose cluster could not be removed exit `1`, with a
  `with-pg:` note on stderr; `127` when the command cannot be started.
- A verifier maps the exit code with `legStatus(code)` from `lib.mjs`: `0` pass, `4` verified-partial, else fail.
- `lib.mjs` exports: `startSandbox`, `teardown`, `staleDirs`, `isLeftOver`, `preflight`, `childEnv`, `namesADatabase`,
  `reachesADatabase`, `legStatus`, `commandExit` (exit-code rule), `urlFor`, `assertSandboxDir`, `sandboxRoot([root])`,
  `rootProblem`, `freePort`, `checkId`, `isAlive`, `isSameProcess`, `startTime`, `SandboxError`, `unavailable`,
  `usage`, `describeError`, `EXIT`, constants (`SANDBOX_ROOT`, `MARKER`, `*_ENV`, ...). A run lives in
  `/tmp/foundry-pg/<id>-<6 chars>/` (data, socket, `postgres.log`, `sandbox.json`).

## Gotchas

- PGlite is not Postgres. Row-level security for a non-superuser role, advisory locks across sessions, `SKIP LOCKED`
  and the postgres-js pooled-transaction path only behave for real here: a raw `BEGIN` on a postgres-js pool raises
  `UNSAFE_TRANSACTION` (a first managed-Postgres deploy failed on exactly that path); use `sql.begin`.
- The connecting role is a superuser and superusers bypass row-level security: test policies with
  `SET LOCAL ROLE <a nosuperuser nobypassrls role>` and `FORCE ROW LEVEL SECURITY` (see `test/fixtures/`).
- `with-pg -- psql "$FOUNDRY_PG_URL"` typed in a shell expands the variable before `with-pg` runs (to an empty
  string); it still works because `psql ""` reads the `PG*` variables set for the child. For anything else, quote
  it for the inner shell: `with-pg -- sh -c 'mytool "$FOUNDRY_PG_URL"'`.
- `new URL(FOUNDRY_PG_URL)` throws (WHATWG refuses an empty host). libpq, psycopg, postgres-js and node-postgres all
  read it; parse it with your driver, never by hand.
- `start.mjs` without `--owner-pid` leaves the cluster running until `stop.mjs`; with it, a watcher removes the
  cluster when that process ends. With `eval "$(...)"`, pass `$$` (the script), not the subshell.
- A run killed with SIGKILL is cleaned by its watcher within seconds; if the watcher died too, `stop.mjs --stale`
  removes every sandbox whose owner is gone or whose server is not running (never one a live watcher or a still
  starting process holds; owner and starter are matched by pid and start time, so a reused pid holds nothing).
  `--stale` acts on the whole shared `/tmp/foundry-pg`: it also removes other agents' leftovers, never a live run.
  `stop.mjs` touches only marked directories directly under the root, and signals the pid in `postmaster.pid` only
  when `/proc` shows it is that cluster's postmaster (exe and data-directory cwd: a stale pid file is never trusted).
- Access control is the 0700 sandbox directory (owned by `postgres` when root) and a 0700 socket: the cluster trusts
  local connections as the superuser. Connect as the run-as user or root; another local user is refused.
- `fsync`, `full_page_writes`, `synchronous_commit` off (no durability tests); `UTF8`, `C.UTF-8`. See `REQUIRED-BY.md`.

## Verify

```
R=tools/toolchain/run-heavy
$R npx tsc -p tools/pg-sandbox && npx eslint tools/pg-sandbox
TZ=Asia/Kolkata $R --postgres node --test tools/pg-sandbox/test/*.test.mjs
TZ=UTC $R --postgres node --test tools/pg-sandbox/test/*.test.mjs
node tools/scanners/guard.mjs tools/pg-sandbox --config tools/scanners/guard.config.json
```

Without the binaries the real-cluster tests skip with the reason (`FOUNDRY_REQUIRE_PG=1` fails them instead). The
postgres-js test needs the root install (`npm ci`; `postgres` 4.3.0 is a root devDependency) and the
`db_backend` test a Python with the pinned psycopg and pytest on `PATH`; each skips with that reason otherwise.
