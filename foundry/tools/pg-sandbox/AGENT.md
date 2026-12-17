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
  user and database all in the URL, so it survives a test sandbox that removes `PG*`), `FOUNDRY_PG_DIR`, and libpq's
  `PGHOST`, `PGPORT`, `PGUSER`, `PGDATABASE` for the sandbox. Every outer `PG*` variable is removed first.
- It also gets `FOUNDRY_REQUIRE_PG=1` unless the caller set a value, so the Python `db_backend` leg fails instead of
  skipping when psycopg is missing: under `with-pg`, "every database" means both.
- Exit codes: the command's own (128 + signal when killed); `2` usage (`FND-E001`); `4` environment (`FND-E060`, one
  cause line and a `Fix:` line on stderr), and then the command is not run at all.
- A verifier maps the exit code with `legStatus(code)` from `lib.mjs`: `0` pass, `4` verified-partial, else fail.
- `lib.mjs` also exports `startSandbox`, `teardown`, `childEnv`, `preflight`, `staleDirs` for tooling in Node.
- Each run lives in `/tmp/foundry-pg/<id>-<6 chars>/` (data, socket, `postgres.log`, `sandbox.json`).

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
  removes every sandbox whose owner is gone. `stop.mjs` touches only marked directories directly under the root.
- `fsync`, `full_page_writes` and `synchronous_commit` are off: fast and disposable, never a durability test.
- The cluster is `UTF8` with `C.UTF-8` collation; do not assert locale-specific sort orders.
- Units that need this fixture are in `REQUIRED-BY.md` (kept equal to `BUILD-PLAN.json` by a test).

## Verify

```
R=tools/toolchain/run-heavy
$R npx tsc -p tools/pg-sandbox && npx eslint tools/pg-sandbox
TZ=Asia/Kolkata $R --postgres node --test tools/pg-sandbox/test/*.test.mjs
TZ=UTC $R --postgres node --test tools/pg-sandbox/test/*.test.mjs
node tools/scanners/guard.mjs tools/pg-sandbox --config tools/scanners/guard.config.json
```

Without the binaries the real-cluster tests skip with the reason (`FOUNDRY_REQUIRE_PG=1` fails them instead). The
postgres-js test needs `npm install --no-save --no-package-lock --prefix tools/pg-sandbox postgres@4.3.0` and the
`db_backend` test a Python with the pinned psycopg and pytest on `PATH`; each skips with that reason otherwise.
