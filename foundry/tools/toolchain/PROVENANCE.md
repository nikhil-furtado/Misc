# Provenance: toolchain-root

This file is never copied into an app. It names the repositories the unit learned from; nothing else in the unit may.

## Sources

| Source file (read only) | Candidate | What was taken |
|---|---|---|
| content-machine `tools/conftest.py` (364 lines) | test-fake-network-py | The idea of a per-run temporary directory, configuration forced through the environment, and a four-layer guard (socket, name lookup, HTTP libraries, proxy) that records a refusal and fails the test at the end of its phase. The code is rewritten, not copied: the guard records host and layer only, scrubs and restores proxy variables, is a pytest plugin with markers and an ini option, and forces `DB_PATH`, `APP_ENV`, `TMPDIR` and `FORCE_TEST_ENV` by assignment. |
| content-machine `tools/fake_postiz.py` (382 lines) | test-fake-network-py | The shape of a provider fake: routes, a request log, scripted failures. Generalised to `FakeHttpServer` plus a name registry (`register_fake`, `fake_provider`), loopback-only bind, free port, API key checked and never logged. No provider behaviour was kept. |
| content-machine `tools/test_fake_networks.py` (2822 lines) | test-fake-network-py | `TestNoRealNetworkGuard` (nine tests, lines 147 to 290): see the Ported tests table. |
| gmblr `package.json` (62 lines) | monorepo-ts-baseline | Script order (strict `tsc --noEmit` before the build), Vitest as the unit runner, ESLint flat config. Versions come from `pins.json`, not from this file. |
| gmblr `pyproject.toml` (15 lines), `requirements.txt` (31 lines) | pytest-ruff-dualdb-baseline | Ruff plus pytest settings, and the habit of running Python tests on SQLite and on Postgres. |
| isw `package.json` (40 lines), `pnpm-workspace.yaml` (3 lines) | monorepo-ts-baseline | pnpm 10 workspaces, Node 22, TypeScript strict with `noUncheckedIndexedAccess` and Bundler resolution, a hoisting setting for a code generator. Documented as policy in `TOOLCHAIN.md`; no workspace file ships. |

## Absorbed candidates

- `monorepo-ts-baseline`: root `package.json`, `tsconfig.base.json`, `eslint.config.mjs`, the standard script names (L1074), the pnpm workspace policy.
- `pytest-ruff-dualdb-baseline`: `pyproject.toml`, root `conftest.py`, the `db_backend` fixture (`sqlite|postgres`), L1105.
- `test-fake-network-py`: the `foundry_netguard` pytest plugin (fixtures `netguard`, `fake_provider`, `tmp_data_dir`; marker `allow_network`; fakes registry), L1082 and L1083.

Lessons: L1074 (design, `AGENT.md`), L1082 (design, `AGENT.md`, mechanical part INV-toolchain-root-2), L1083 (defect, INV-toolchain-root-1), L1105 (design, `AGENT.md`, mechanical part INV-toolchain-root-7).

## Ported tests

Source file `test_fake_networks.py`, class `TestNoRealNetworkGuard`. The new tests live in `py/tests/`.

| Source test | New test (`file::name`) | Note |
|---|---|---|
| test_every_test_runs_with_the_guard_armed_and_no_file_is_exempt | test_plugin_behaviour.py::test_a_marked_or_listed_test_is_not_guarded_and_the_reason_is_shown | Reworked: exemptions are explicit, need a reason and are listed in the summary. |
| test_a_connection_to_a_public_address_is_refused_and_remembered | test_guard_layers.py::test_connect_to_a_public_address_is_refused_at_the_socket_layer | Documentation address instead of a real one. |
| test_a_name_lookup_is_refused_but_an_address_that_is_numbers_needs_none | test_guard_layers.py::test_name_lookups_are_refused_at_the_dns_layer_but_an_address_needs_none | |
| test_a_datagram_to_a_public_address_is_refused | test_guard_layers.py::test_connect_ex_sendto_and_sendmsg_are_refused_too | Widened to connect_ex and sendmsg. |
| test_a_requests_call_is_refused_even_when_told_to_go_through_a_proxy_on_this_machine | test_guard_http_libraries.py::test_requests_names_the_real_host_even_through_a_loopback_proxy | Titled `[INV-toolchain-root-3]`. |
| test_a_tunnel_through_a_proxy_names_the_real_host_and_is_refused | test_guard_layers.py::test_a_tunnel_through_a_proxy_names_the_real_host | |
| test_this_machine_is_allowed_loopback_names_and_unix_sockets_included | test_guard_layers.py::test_this_machine_is_allowed_loopback_names_and_unix_sockets_included | |
| test_a_deliberate_connection_to_a_public_address_fails_the_test_even_when_swallowed | test_plugin_behaviour.py::test_a_swallowed_refusal_still_fails_the_test | Titled `[INV-toolchain-root-2]`; runs a scratch project in a subprocess. |
| test_a_guarded_test_that_stays_on_this_machine_passes_and_leaves_nothing_behind | test_plugin_behaviour.py::test_the_guard_does_not_leak_between_tests_or_leave_patches_armed | |

Not portable: the other classes of `test_fake_networks.py` (about 2500 lines: a generic OAuth authorization server fake, a Google sign-in fake, the Google API basics fake and its resumable-upload fake, and the classes after them) test one provider's behaviour. They belong to the units that own those providers and register their fakes through `register_fake`; this unit ships the registry and the server base, not a provider. The monorepo and Vite sources have no tests to port.

## Deviations

1. No monorepo template files or `templates/vite-react-ts` ship here (the brief's interface sketch lists them): the template and CLI units own scaffolds. The pnpm workspace policy, with a snippet, is in `TOOLCHAIN.md`.
2. Prettier, the React hooks ESLint plugin, the Vite React plugin and the `globals` package are not in `pins.json`, so nothing here uses them and no `PINS-REQUEST.json` was filed. The ESLint config lists Node globals inline.
3. The brief says Playwright browsers are not cached. A cache exists at `/opt/pw-browsers` but holds the browser revision of Playwright 1.63; the pinned 1.66 needs a different one, so for the pin the browser is absent. `TOOLCHAIN.md` says so.
4. `run-heavy` adds a fourth lock file (`foundry-heavy.gate.lock`) so two two-slot jobs cannot deadlock, and extras the brief does not list: `--slots`, `--chrome`, `--postgres`, `--wait`, `--status`, exit codes 64 and 75, `FOUNDRY_HEAVY_DIR` (tests) and `FOUNDRY_HEAVY_PAUSE` (a test hook that widens the race the queue lock exists to prevent). It also puts `node_modules/.bin` first on PATH: a global tsc here is 6.0 and a global eslint 10.1, against pins of 5.9.3 and 10.17.0.
5. The environment names `FOUNDRY_PG_URL` and `FOUNDRY_REQUIRE_PG` are chosen here; the brief only names the `db_backend` fixture. `FORCE_TEST_ENV=1` is set by the sandbox and read by nothing else in this unit.
6. `package.json` carries an `overrides` entry for postcss: Next 15.5.29 nests postcss 8.4.31, which `pins.json` does not allow and `npm audit` flags. The `check-pins` script treats a nested copy at another version as drift.
7. The root `.gitignore` replaces the bootstrap file's `catalog/` with `/catalog/`: the old line also hid the source directory `tools/catalog/`.
8. `ruff` and `eslint` skip the six orchestrator scripts in `tools/` (Python) and `tools/workflows/` (Node), which this unit does not own and which carry findings of their own; they are listed by name in `pyproject.toml` and `eslint.config.mjs`.
9. Two invariants (INV-toolchain-root-16, 17) are about root files outside `tools/toolchain`. A probe path in `lessons.json` is relative to the unit, so their probes are in `test/probes.test.mjs`, not in `lessons.json`.
10. There is no `module.json`: the unit is `kind: tool` and, like the other tool units, ships `AGENT.md`, `lessons.json` and `CHANGELOG.md` only.
11. The system `pytest` (9.1.1) and `ruff` (0.16.9) are older than the pins (9.2.0, 0.17.7), and `httpx` and `psycopg` are not installed system-wide. The Python suite passes on both; the httpx and Postgres legs run only in a virtual environment built from `node tools/toolchain/check-pins.mjs --pip`.
12. Nested `run-heavy` jobs (fix round 1): the brief's "a nested job runs at once" let nested jobs bypass the cap. They now share the parent's budget. A nested job that asks for more weight than its parent holds is refused rather than waiting for the difference: waiting could deadlock when every slot is held by parents whose children wait, so the outer job must carry the largest weight inside it. Node does not pass inherited descriptors to its children, so the nesting marker is checked against the process tree (an ancestor that holds the slot), not against inherited descriptors.
13. Host state is checked by `inventory.mjs`, not by the test suite: Google Chrome is not installed in this container, so the inventory row says absent and browser jobs are at most `verified-partial` here.
14. The lock files are still opened after a symlink and regular-file check, not with `O_NOFOLLOW` (bash cannot); the race needs a hostile local user on a host with `fs.protected_symlinks=0`, and the governor is fairness, not a security boundary.
15. `db_backend` decides the Postgres targets with libpq's parser through psycopg when psycopg imports, and otherwise with a port of libpq's `conninfo_parse` and `conninfo_uri_parse_options` in `foundry_dualdb.py` (fix round 2: a `urlsplit` reading let a host hide behind `#` or `?` in the user name). A test compares the port with libpq on every row of the target table plus edge cases; it runs where psycopg is installed and skips with a reason elsewhere. An outer `PGHOST`/`PGHOSTADDR`/`PGSERVICE` is still read for the refusal although the sandbox removes it from the environment libpq sees: a shell pointed at another machine is refused rather than silently redirected to the local socket.
