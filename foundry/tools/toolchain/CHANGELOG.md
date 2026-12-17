# Changelog

## 0.1.2

- [fix] `db_backend` reads the Postgres target with libpq's own parser (`psycopg.conninfo.conninfo_to_dict`), or a tested port of it when psycopg is missing, so a URL that hides another host behind `#` or `?` in its user name is refused; a conninfo libpq would reject is refused too.
- [fix] The test sandbox also removes libpq's `PG*` connection variables; an outer `PGHOST` that names another machine still makes `db_backend` refuse a host-less URL.
- [fix] `run-heavy`: the nesting marker must list exactly its weight in distinct slots, each held open by the ancestor and locked.
- [fix] The lint message no longer spells the restricted call literally; the rule covers three more spellings, and its text names the spellings it covers.

## 0.1.1

- [fix] `run-heavy`: jobs nested in a governed job share the parent's slots and take turns (a pool the size of the parent's weight), instead of all running at once; a nested job that needs more slots than its parent is refused (64). The nesting marker `FOUNDRY_HEAVY_HELD` counts only for a live ancestor that holds a locked slot. Playwright and programs behind `env`, `npx` and `node` get the right weight; a lock path that is not a regular file is refused.
- [fix] `tsconfig.base.json` adds `exactOptionalPropertyTypes`, which check C07 applies to every module.
- [fix] The test sandbox removes `DATABASE_URL` and every `*_DATABASE_URL`; `db_backend` refuses a Postgres target that is not this machine before connecting.
- [fix] The network guard is armed during collection; exemptions name a file by its path from the rootdir; proxy variables set while armed are dropped on disarm; only `localhost` and names mapped to loopback in `/etc/hosts` count as this machine.
- [fix] Host checks moved out of the test suite into `inventory.mjs`; the inventory says Chrome is absent here.
- [fix] `check-pins`: a lock without a packages map, or without an entry for a direct dependency, is drift; the `npm ls` classification is unit-tested.
- [fix] Caches go to the root `node_modules/.cache` and pytest writes no bytecode, so a test run leaves the copy set clean; the Math.random lint rule covers aliases, computed keys and `globalThis["Math"]`.

## 0.1.0

- [feat] Root toolchain: `package.json` with exact pins mirrored from `pins.json`, `tsconfig.base.json` (strict, `noUncheckedIndexedAccess`, Bundler resolution), `vitest.config.ts`, typed flat `eslint.config.mjs`, `pyproject.toml`, root `conftest.py`, `.gitignore`, `.nvmrc`, `.editorconfig`.
- [feat] `run-heavy`: a `flock` governor with three slots; Chrome and Postgres take two.
- [feat] `check-pins.mjs`: reports any version that differs from `pins.json`, in `package.json`, the lockfile or `npm ls`.
- [feat] Python harness: the `foundry_netguard` pytest plugin (four-layer network guard, forced test environment, fakes registry) and the `foundry_dualdb` fixture.
- [feat] `spike/` and `spike_py/`: proof that a copied module with extension-less sibling imports typechecks, tests and builds, and that the Python namespace package resolves.
- [feat] `TOOLCHAIN.md`: an honest inventory of what this environment can and cannot run.
