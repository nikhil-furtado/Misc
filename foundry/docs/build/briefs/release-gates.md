# Brief: release-gates

Local verify-all gate and repo integrity check

| field | value |
|---|---|
| layer | tooling |
| kind | tool |
| track | node |
| tier | A |
| wave | 2 |
| cut | core |
| priority | P0 |
| effort | M |
| weight | 2.0 |
| dest | modules/release-gates |
| size_budget | {"src_lines": 1500} |
| also_writes | [] |

Summary: foundry verify --all as the release gate: runs everything, never stops at the first failure, retries once and reports pass/fail/flaky; fresh-clone integrity and protocol-file checks. Independent of the deploy kit.

## Dependencies (must already be built; read their AGENT.md or README, import only through exports)

- `foundry-schemas` -> `tools/schema` (tooling/tool)
- `toolchain-root` -> `tools/toolchain` (tooling/tool)
- `foundry-cli-core` -> `tools/cli` (tooling/tool)
- `guard-scanners` -> `tools/scanners` (tooling/tool)

## Deliverables

- modules/release-gates/module.json (manifest per tools/schema/module.schema.json: discover block with capabilities from the closed vocabulary, requires, env, tables, routes, lessons with invariant ids, size budget)
- modules/release-gates/AGENT.md (90 lines or fewer, fixed headings: Use when, Not for, Install, Wire, Gotchas, Verify)
- modules/release-gates/PROVENANCE.md (sources and absorbed candidate ids, plus a Ported tests table: every test file named in this unit's sources is listed as ported (with the new test title) or not portable (with the reason); excluded from copy-in, never copied into apps)
- modules/release-gates/CHANGELOG.md ([security] and [breaking] tags drive foundry upgrade)
- modules/release-gates/bin/*.mjs (zero-dependency CLI, --json, stable exit codes)
- modules/release-gates/src/*.mjs and modules/release-gates/test/*.test.mjs (node:test)

## Acceptance (every item must be demonstrably true; run the commands)

- foundry verify release-gates --strict exits 0 (manifest, layering, env parity, invariant linkage, typecheck, tests, determinism under TZ=Asia/Kolkata and UTC, sandbox copy-in, hygiene scans, size budget)
- PROVENANCE.md lists every source test file of this unit as ported or not portable with a reason (check C24); every candidate verification item below maps to a test, a manifest lesson, an AGENT.md gotcha or a recorded not-testable reason
- self-tests with passing, failing, flaky and unavailable steps
- run on example app
- node:test creating temp git repos: shadowed directory, local-only file, secret-shaped string in a markdown file (assert the value is absent from output), missing path reference, env name drift.
- Smoke: run on this repository and on a clean fixture (exit 0).
- Run with --json and validate the schema of the output.
- src line count is within the size budget for effort M

## Notes

- isw verify-all.sh semantics: keep going, retry a failure once, report flaky. Two surveyed repos lost hosted CI to billing failures, so the gate is local and mechanical.
- Absorbs candidates: verify-all-gate, repo-integrity-check.
- Interface sketches: [verify-all-gate] foundry verify [--only a,b] [--shard 3/6]; verify.config.ts steps: [{id, cmd, blocking, retry}]; output status.json + status.txt. || [repo-integrity-check] `node tools/integrity/check.mjs [--only tree,scan,drift] [--json] [--config integrity.config.json]`; config: docs globs, env files, allowlisted paths, extra secret patterns, size thresholds. Exit 1 on any finding. Findings are `{check, path, line, kind, hint}` and never include matched secret text. Exports `findShadow…
- Lesson L1097 [verify-all-gate]: Never stop at the first failure; report all.
- Lesson L1098 [verify-all-gate]: A gate that cannot run is not a pass.
- Lesson L0389 [repo-integrity-check]: Unanchored .gitignore patterns such as `storage/` swallowed src/lib/storage in nitksaa and picasso: the code existed locally and was absent from a fresh clone.
- Lesson L0390 [repo-integrity-check]: Committed artefacts: __pycache__ in a skill (tcktng), a diff dump (rolo), an inventory file with personal data (web-design), a findings file with personal data (harness).
- Lesson L0391 [repo-integrity-check]: Docs reference files and tests that do not exist (isw's conformance audit overturned 79 'Done' claims); verify paths mechanically.
- Lesson L0392 [repo-integrity-check]: Machine-local paths in progress logs (legalflow, clinicos) break other machines.
- Lesson L0393 [repo-integrity-check]: Never print a matched secret value; report location and kind.
- Risk [repo-integrity-check]: Secret heuristics produce false positives; keep the allowlist workflow cheap.
- Risk [repo-integrity-check]: Env drift check needs a parsable env convention; config-env defines it.
- Externals (pin each in pins.json, never in the unit): git, gitleaks (optional)

## Sources (read-only repositories under /home/user/<repo>; read at the seam, not whole)

- **isw** (primary): [verify-all-gate] local-verify-all-gate: typecheck, lint, builds, web suite in six shards, a11y, etc., --last-failed rerun, status.txt. | [repo-integrity-check] Evidence that documents claim files and tests that do not exist.
  - `/home/user/isw/scripts/verify-all.sh`  [131 lines]
  - `/home/user/isw/scripts/e2e-db.sh`  [15 lines]
  - `/home/user/isw/docs/prd-conformance.md`  [1490 lines]
- **nitksaa** (primary): [repo-integrity-check] Two checks: ignore-rule shadowing using `git check-ignore --no-index` (unanchored patterns like `storage/` swallowing `src/lib/storage`), and untracked source files. Keep the algorithm, drop repo specifics.
  - `/home/user/nitksaa/scripts/check-tracked-tree.mjs`  [126 lines]
- **picasso** (secondary): [verify-all-gate] Quality gate runner: re-stamps blocking from one definition, throws become unavailable. | [repo-integrity-check] Tracked-tree tests using `git ls-files --others --ignored --exclude-standard --directory src scripts`; the 'entry points named by a rule still exist' idea reused for doc path references.
  - `/home/user/picasso/src/lib/gates/runner.ts`  [476 lines]
  - `/home/user/picasso/tests/unit/architecture.test.ts`  [552 lines]
- **harness** (reference): [repo-integrity-check] parseTestCounts and stripAnsi for generating counts instead of typing them.
  - `/home/user/harness/server/brain/validation.ts`  [1567 lines]

## Absorbed candidates (2)

### verify-all-gate: Local verify-all gate and quality-gate runner  [P1/M]

One command that runs every check sequentially or sharded without stopping at the first failure, reruns failures once, and writes a PASS / PASS-ON-RERUN / FAIL status per step

**best_of_breed_reason**:
isw's runner is what makes CI-less repos safe (isw CI never ran); picasso's semantics prevent silent passes.

**interface**:
foundry verify [--only a,b] [--shard 3/6]; verify.config.ts steps: [{id, cmd, blocking, retry}]; output status.json + status.txt.

**generalization**:
- Steps are data; CI calls the same runner.
- Status file machine readable.

**verification**:
- self-tests with passing, failing, flaky and unavailable steps
- run on example app

**lessons**:
- Never stop at the first failure; report all.
- A gate that cannot run is not a pass.

### repo-integrity-check: Repo integrity check (fresh-clone, protocol-file scan, docs-vs-code drift)  [P1/M]

One script with checks typecheck cannot do. Fresh-clone check: .gitignore patterns that shadow needed source (via git check-ignore --no-index) and source files that exist locally but are untracked. Document scan: machine-local absolute paths, secret-shaped and personal-data-shaped strings, truncated-log markers and stray artefacts (committed __pycache__, diff dumps) in committed docs, reporting path:line and kind only, never the value. Drift check: backticked repo paths in docs exist, env var names in README, .env.example and code agree, and hand-typed counts are flagged.

**best_of_breed_reason**:
nitksaa's script is the only complete fresh-clone check and was written after real data loss; picasso's variant is embedded in a test and covers fewer cases. The scan and drift checks have no good existing implementation; they are specified from lessons seen in nearly every repo and the secrets report (which lists paths and kinds only, never values).

**interface**:
`node tools/integrity/check.mjs [--only tree,scan,drift] [--json] [--config integrity.config.json]`; config: docs globs, env files, allowlisted paths, extra secret patterns, size thresholds. Exit 1 on any finding. Findings are `{check, path, line, kind, hint}` and never include matched secret text. Exports `findShadowedSource()`, `findLocalOnlyFiles()`, `scanDocs()`, `checkDocPaths()`, `diffEnvNames()` for tests.

**generalization**:
- Make roots and doc globs configurable; default to docs, README, protocol files, *.md and *.json at repo root and docs/.
- Use a conservative secret list (known key prefixes plus high-entropy assignment values) with an allowlist file and an option to delegate to gitleaks when installed.
- Redact: print only path, line and kind; unit-test that the offending value never appears in output.
- Read env var names from config-env's schema when present, else from .env.example, and diff against process.env usages in code.
- Flag, rather than parse, hand-typed counts (tests, modules) in docs and suggest linking to .gate/status.txt.

**verification**:
- node:test creating temp git repos: shadowed directory, local-only file, secret-shaped string in a markdown file (assert the value is absent from output), missing path reference, env name drift.
- Smoke: run on this repository and on a clean fixture (exit 0).
- Run with --json and validate the schema of the output.

**risks**:
- Secret heuristics produce false positives; keep the allowlist workflow cheap.
- Env drift check needs a parsable env convention; config-env defines it.

**lessons**:
- Unanchored .gitignore patterns such as `storage/` swallowed src/lib/storage in nitksaa and picasso: the code existed locally and was absent from a fresh clone.
- Committed artefacts: __pycache__ in a skill (tcktng), a diff dump (rolo), an inventory file with personal data (web-design), a findings file with personal data (harness).
- Docs reference files and tests that do not exist (isw's conformance audit overturned 79 'Done' claims); verify paths mechanically.
- Machine-local paths in progress logs (legalflow, clinicos) break other machines.
- Never print a matched secret value; report location and kind.

**external**: ["git", "gitleaks (optional)"]


## Ledger lessons mapped to this unit (7)

Every lesson below must end up as: a test whose title cites its invariant id (defect), a mutation probe (security severity), or a mapped place (design: AGENT.md gotcha, recipe or backlog entry). `class_hint` is a heuristic; you decide.

- L0389 [design] (repo-integrity-check): Unanchored .gitignore patterns such as `storage/` swallowed src/lib/storage in nitksaa and picasso: the code existed locally and was absent from a fresh clone.
- L0390 [design] (repo-integrity-check): Committed artefacts: __pycache__ in a skill (tcktng), a diff dump (rolo), an inventory file with personal data (web-design), a findings file with personal data (harness).
- L0391 [defect] (repo-integrity-check): Docs reference files and tests that do not exist (isw's conformance audit overturned 79 'Done' claims); verify paths mechanically.
- L0392 [defect] (repo-integrity-check): Machine-local paths in progress logs (legalflow, clinicos) break other machines.
- L0393 [defect] (repo-integrity-check): Never print a matched secret value; report location and kind.
- L1097 [defect] (verify-all-gate): Never stop at the first failure; report all.
- L1098 [defect] (verify-all-gate): A gate that cannot run is not a pass.

## Environment variables

Owned by this unit: none
Used (declare `uses_env`, do not own): none
