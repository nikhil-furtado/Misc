# Brief: module-verify-runtime

Conformance runtime checks: typecheck, tests, offline smoke, copy-in sandbox, accessibility, contrast, database, lint, mutation probes

| field | value |
|---|---|
| layer | tooling |
| kind | tool |
| track | node |
| tier | A |
| wave | 6 |
| cut | core |
| priority | P0 |
| effort | L |
| weight | 0 |
| dest | tools/gates-runtime |
| size_budget | {"src_lines": 2500} |
| also_writes | [] |

Summary: The conformance checks that execute code: strict typecheck, tests with coverage floors, offline smoke with sockets blocked, copy-in sandbox through the real add path, axe, contrast gate, determinism, database on PGlite and real Postgres, lint, changelog discipline and mutation probes (anti-vacuity).

## Dependencies (must already be built; read their AGENT.md or README, import only through exports)

- `module-verify` -> `tools/gates` (tooling/tool)
- `foundry-cli-apply` -> `tools/apply` (tooling/tool)
- `pg-sandbox` -> `tools/pg-sandbox` (tooling/tool)
- `test-vitest-pglite` -> `modules/test-vitest-pglite` (tooling/lib)
- `design-tokens-build` -> `modules/design-tokens-build` (design/lib)
- `toolchain-root` -> `tools/toolchain` (tooling/tool)

## Deliverables

- tools/gates-runtime/checks/{C07,C08,C09,C10,C15,C16,C18,C20,C21,C22,C25}.mjs (plain node; each prints {rule,file,line,message} and a summary; --json; registered with the engine of module-verify by directory)
- tools/gates-runtime/lib/{sandbox,no-network,tz-shuffle,probe-runner,coverage}.mjs (sandbox copies a module and its requires closure into a temp tree through the real `add` path of foundry-cli-apply; no-network is a node --require preload that fails any non-loopback socket; probe-runner copies a module, applies the manifest probe {file,find,replace}, runs only the cited test and requires it to fail)
- tools/gates-runtime/eslint.kit.config.mjs (typed flat config, typescript-eslint pinned in pins.json: no-floating-promises, no-misused-promises, Math.random restricted in foundation and platform, unused exports) and the ruff settings used for py-* modules
- tools/gates-runtime/test/*.test.mjs (every check against one good and one bad fixture; fixtures migrate to tests/kit/fixtures when kit-conformance lands)

## Acceptance (every item must be demonstrably true; run the commands)

- node --test tools/gates-runtime/test passes
- Each runtime check (C07, C08, C09, C10, C15, C16, C18, C20, C21, C22, C25) fails on its deliberately bad fixture and passes on the good one
- C10 (G8): a module that imports outside its declared requires closure passes inside Foundry but FAILS in the sandbox copy-in, because the sandbox uses the real src/foundry layout and the real add path
- C25: a probe that does not make its cited test fail is reported as a failure (anti-vacuity); probe-runner runs only the cited test and leaves the module directory untouched (assert a checksum before and after)
- C09: examples/usage.* that opens a non-loopback socket or runs longer than 20 seconds fails; C20: tests run under TZ=Asia/Kolkata and TZ=UTC and twice in shuffled order
- C21: migrations run on PGlite and, through pg-sandbox, on real Postgres 16, are idempotent on re-run and match schema.ts; when the Postgres binaries are absent the module is recorded verified-partial and never verified
- C15 runs vitest-axe in jsdom over every specimen state in two themes and both modes (the colour-contrast rule excluded: contrast is C16 and the catalog's real-browser pass); modules without specimens skip with a receipt note
- C16 runs the token pairs gate over a design module's final cascade (theme plus overrides) and fails on a missing contract role or a light-only theme that does not declare itself
- C22 runs the kit ESLint config over TypeScript and ruff over Python; C18 compares against the last release tag and fails on a changed file without a version bump and CHANGELOG entry, or a [breaking] entry without MIGRATION:
- Heavy steps (tsc, vitest, next build, Chrome, Postgres) acquire a slot from tools/toolchain/run-heavy: at most 3 run at once on the 4-core build box (assert with sleep jobs)
- Bootstrap: running `foundry verify --all --strict` over the Tier A modules built before this unit records a receipt for each and lists every failure by unit id in tools/gates-runtime/BOOTSTRAP-REPORT.md

## Notes

- Never calls the network; sandbox temp trees live under .verify/sandbox/<id> and are removed on exit.
- Reads (does not own) the probe format and invariant ids defined by foundry-schemas and enforced statically by C04 in module-verify.
- kit-conformance owns the bad fixtures and the 'check the checks' tests; this unit owns the check implementations and their own tests.
- Also reads sources of: release-gate-runner, test-source-invariants.

## Sources (read-only repositories under /home/user/<repo>; read at the seam, not whole)

- **getfit** (reference): [test-source-invariants ref] call-sites.test.ts: walk src, assert offenders [] AND 'finds the code it guards' sanity counts. | [release-gate-runner ref] `verify` composite script (check:money, typecheck, lint, vitest, check:fr).
  - `/home/user/getfit/src/modules/tenancy/call-sites.test.ts`  [48 lines]
  - `/home/user/getfit/src/modules/portability/export.test.ts`  [249 lines]
  - `/home/user/getfit/package.json`  [64 lines]
- **gmblr** (reference): [release-gate-runner ref] 'Freeze and verify locally': record the SHA, run the full set, keep the output; git status clean.
  - `/home/user/gmblr/docs/runbooks/launch.md`  [187 lines]
- **isw** (reference): [test-source-invariants ref] Authz guard ratchet specs: every route must call an authz helper | [release-gate-runner ref] Sequential gate that never stops at first failure, reruns failures once with --last-failed, statuses PASS / PASS-ON-RERUN / FAIL, writes status.txt and per-step logs.
  - `/home/user/isw/apps/web/e2e/authz-page-guards.spec.ts`  [369 lines]
  - `/home/user/isw/scripts/verify-all.sh`  [131 lines]
- **tcktng** (reference): [test-source-invariants ref] Invariant guard suites. | [release-gate-runner ref] Runs scripts/test-*.ts files and TZ variants of the suite.
  - `/home/user/tcktng/scripts/test-copy-claims.ts`  [204 lines]
  - `/home/user/tcktng/scripts/run-tests.mjs`  [38 lines]
- **vep** (reference): [release-gate-runner ref] Job list (boundary check, sbom, typescript, ai-gateway, web-vitals) to be expressed as gate steps.
  - `/home/user/vep/.github/workflows/ci.yml`  [89 lines]

## Absorbed candidates (0)


## Ledger lessons mapped to this unit (0)

Every lesson below must end up as: a test whose title cites its invariant id (defect), a mutation probe (security severity), or a mapped place (design: AGENT.md gotcha, recipe or backlog entry). `class_hint` is a heuristic; you decide.


## Environment variables

Owned by this unit: none
Used (declare `uses_env`, do not own): none
