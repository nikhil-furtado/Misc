# Provenance: module-verify

This file names the surveyed repositories and is never copied anywhere. Nothing else in `tools/gates` may name one.

## Sources

- getfit (primary): `scripts/check-zero-float.js` (111 lines), `src/modules/tenancy/call-sites.test.ts` (48 lines), `src/modules/portability/export.test.ts` (249 lines), `package.json` (64 lines). Taken: an inline escape hatch whose reason is mandatory (the allow comment of C05 and C06), a source-reading test that first asserts it found the code it guards (the `minScanned` vacuity rule and the sanity-count test), and one composite verify command. Not taken: the float lint itself (money rules belong to the content guard packs).
- isw (primary): `apps/web/e2e/authz-page-guards.spec.ts` (369 lines), `scripts/verify-all.sh` (131 lines). Taken: a sequential gate that never stops at the first failure, one rerun of a failing step reported as PASS-ON-RERUN, a status per step, a ratchet whose reviewed lists must still be needed, and "comments do not count" for source scans. Not taken: shell orchestration and a status text file (the receipt JSON is the record).
- picasso (primary): `tests/unit/architecture.test.ts` (552 lines), `docs/ARCHITECTURE.md` (253 lines), `src/lib/vocabulary.ts` (157 lines), `tests/unit/marketing/landing-claims.test.ts` (185 lines). Taken: walk, relative path, read and the import reader with four shapes plus comment stripping (C05; dynamic import and `require` added), layer rules as data, the companion check that the names a rule depends on still exist (C04 probe text must occur once), and allowlist staleness (stale hatches). Not taken: the product's own rules (providers, sealed secrets, scorer, vocabulary words).
- stridez (secondary): `tests/architecture/walls.test.ts` (243 lines). Taken: guard the guard (a test proves every check has a bad fixture) and scanning string literals and JSX text, not identifiers, for wording rules.
- tcktng (secondary): `scripts/test-copy-claims.ts` (204 lines), `scripts/run-tests.mjs` (38 lines). Taken: claims checked against code and suites run under more than one TZ (this unit's own suite; C20 belongs to module-verify-runtime).
- vep (secondary): `apps/api/scripts/check-module-boundaries.mjs` (59 lines), `.github/workflows/ci.yml` (89 lines). Taken: a zero-dependency boundary CLI that lists every violation and exits 1, and the list of CI jobs as local checks. Not taken: a relative-imports-only map (alias imports are judged too).
- gmblr (reference): `docs/runbooks/launch.md` (187 lines). Read for the dead-CI lesson only.

## Absorbed candidates

- arch-rules-enforcer: layer, boundary and vocabulary rules as data (`layers.json`, `arch-rules.json`) enforced by C05, C06 and C12; lessons L0376-L0382 as INV-module-verify-6, -7, -8, -17, -20, -21.
- test-source-invariants: source-reading invariants with sanity counts and ratchets; L1086 and L1087 as INV-module-verify-5, -19, -24.
- release-gate-runner: the engine (`verify.mjs`): every check of every target, rerun once, PASS-ON-RERUN, receipts with commit, dirty flag and node version; L0383-L0388 as INV-module-verify-3, -4, -15, -16, -22, -23, -24.

## Ported tests

| Source test | Status | New test title or reason |
|---|---|---|
| `tests/unit/architecture.test.ts` 1, 6 (pure layer, primitives without domain) | ported | [INV-module-verify-7] an alias import of app code and an import against the layer direction are reported, not bypassed |
| `tests/unit/architecture.test.ts` 2, 3, 4, 5, 7 (product boundaries by path) | changed | Rules of one product; the mechanism is C05 with `layers.json`, tested by [INV-module-verify-13] C05 fails its deliberately bad fixture |
| `tests/unit/architecture.test.ts` 3b (entry points still exist) | ported | [INV-module-verify-17] a security lesson's probe must name text that occurs exactly once in an existing file |
| `tests/unit/architecture.test.ts` 7b (allowlist cannot rot) | ported | [INV-module-verify-8] an escape hatch needs a reason, only works for allowable rules, and a hatch that allows nothing is stale |
| `tests/unit/architecture.test.ts` tracked tree (2 tests) | not portable | Git tracking of an app's sources is release-gates territory; this unit only reads git (commit and dirty flag in the receipt) |
| `tests/unit/architecture.test.ts` one definition of a blocking gate (2 tests) | changed | Status labels have one definition (`statusOf`); [INV-module-verify-1] a missing runtime check is not-installed |
| `tests/unit/architecture.test.ts` product boundaries and vocabulary (6 tests) | not portable | Product wording; the design-lint adapter C14 carries wording rules as data |
| `tests/unit/marketing/landing-claims.test.ts` (16 tests) | not portable | Marketing claims of one product; claims-match-code belongs to a docs or tour module |
| `src/modules/tenancy/call-sites.test.ts` finds the code it guards | ported | [INV-module-verify-19] a check run on real code finds the code it guards (sanity counts, never an empty pass) and [INV-module-verify-5] |
| `src/modules/tenancy/call-sites.test.ts` never calls can() outside the matrix | not portable | An authorisation rule of one app; rbac owns it |
| `src/modules/portability/export.test.ts` (21 tests) | not portable | Data export bundles of one product; nothing about verification |
| `apps/web/e2e/authz-page-guards.spec.ts` guard ratchets (4 tests) | not portable | Route guard rules of one app; route checks belong to C18 (runtime) and rbac |
| `apps/web/e2e/authz-page-guards.spec.ts` trusted wrappers still check | ported | [INV-module-verify-17] a security lesson's probe must name text that occurs exactly once in an existing file |
| `apps/web/e2e/authz-page-guards.spec.ts` comments do not count, every export form is seen | ported | [INV-module-verify-6] imports are found in all five shapes; commented-out imports and imports inside strings are ignored |
| `tests/architecture/walls.test.ts` FR-5 walls (5 tests) | changed | Import walls as data: [INV-module-verify-7] |
| `tests/architecture/walls.test.ts` FR-30 flag defaults (4 tests) | not portable | Feature flags of one product |
| `tests/architecture/walls.test.ts` photography and film (2 tests) | not portable | Content rules of one product |
| `tests/architecture/walls.test.ts` requirement numbers stay out of the product | changed | Copy-set hygiene is C13 (guard-scanners); wording in strings only is INV-module-verify-20 |
| `scripts/test-copy-claims.ts` | not portable | A script of product claims, not a test file of this mechanism |
| `scripts/verify-all.sh` never stop, rerun once, PASS-ON-RERUN | new test | [INV-module-verify-3] and [INV-module-verify-4] |

## Deviations

- guard-scanners is not in this unit's plan closure (depends_on: foundry-cli-core, toolchain-root), yet C11-C13 are defined as its scans. The checks import `tools/scanners/index.mjs` at run time by a computed path and report `not-installed` when it is absent; no static import crosses the closure.
- Tooling units have no `module.json`: a unit is verified from its BUILD-PLAN record (layer, kind, size budget) plus `lessons.json`, with C01 validating the lessons through the module schema. C03 is not applicable to a unit documented by README.md only.
- The licence allowlist is matched here (`licenceAllowed`, SPDX OR/AND) rather than imported from the CLI's pins merge, which does not export one; the pins resolution evidence is preferred when present.
- C14 runs before design-lint exists, so its contract is set here: `lintTree(dir, {layer, kind})` or `rules.json` `{rules: [{id, pattern, flags?, ext?, layers?, message?, severity?}]}`. design-lint must offer one of the two.
- C17's generated-block markers (`<!-- foundry:generated:<name> -->`) and the env table renderer are defined here; `foundry index` does not yet write AGENT.md blocks, so only blocks that exist are compared.
- Dead hosted CI detection (L0383) belongs to release-gates and `foundry doctor`; this unit records commit, dirty flag and toolchain in every receipt so a local receipt stands on its own.
- `--app` runs `wire --check` and `env --check` of foundry-cli-apply in a child process (`not-installed` when that unit is absent) and the runtime app checks of module-verify-runtime from `tools/gates-runtime/app.mjs`.
- `.verify/` receipts carry `verify_key` beside `content_hash`, which equals the index formula so `foundry index` records `verified_hash`. The key covers the full tree of the subject and its closure, the external inputs the checks read and the toolchain; the survey repositories enter it by presence and checked-out commit only (hashing 24 repositories per run would make `--changed` slower than a full run).
- C13 keeps guard-scanners' copy-set scan unchanged and drops only `copyset.dependency-dir` for a `node_modules` directory that git ignores and that holds no tracked file (read-only `git check-ignore` and `git ls-files`), because `foundry pins install` puts test packages there and `foundry add` never copies them.
- A computed env name (`process.env[a + b]`) cannot be judged by guard-scanners' secret-default rule (C12, not this unit's code); C06 reports it as a read (outside the env file) and as `C06.env-computed` in the env file, so it never passes silently.
- C17's "env entries but no env block" is a warning, not an error: FRAMEWORK-SPEC does not require the env block in AGENT.md, and an error would fail modules that document env in prose.
- In-process checks have a deadline, but a synchronous endless loop cannot be interrupted in-process; such a check should be `heavy` (child process with a kill timeout).
