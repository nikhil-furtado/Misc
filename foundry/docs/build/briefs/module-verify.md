# Brief: module-verify

Verify engine and the fast static conformance checks (C01-C06, C11-C14, C17, C19, C23, C24)

| field | value |
|---|---|
| layer | tooling |
| kind | tool |
| track | node |
| tier | A |
| wave | 2 |
| cut | core |
| priority | P0 |
| effort | L |
| weight | 2.5 |
| dest | tools/gates |
| size_budget | {"src_lines": 2500} |
| also_writes | [] |

Summary: The verify engine (receipts, areas, arch rules, layers, --changed, --fast, --app) and the static conformance checks that only read files and never run module code: manifest, layout, AGENT.md lint, invariant linkage, import graph, env discipline, secret/fail-open/hygiene scans, design-lint adapter, docs sync, size, dependencies and provenance. The runtime checks live in module-verify-runtime.

## Dependencies (must already be built; read their AGENT.md or README, import only through exports)

- `foundry-cli-core` -> `tools/cli` (tooling/tool)
- `toolchain-root` -> `tools/toolchain` (tooling/tool)

## Deliverables

- tools/gates/verify.mjs (engine: discovers checks in tools/gates/checks and tools/gates-runtime/checks, runs heavy ones through tools/toolchain/run-heavy, writes receipts, supports --changed, --fast, --strict, --json and --app)
- tools/gates/checks/{C01,C02,C03,C04,C05,C06,C11,C12,C13,C14,C17,C19,C23,C24}.mjs (plain node, no npm dependency; each prints {rule,file,line,message} findings and a summary; --json)
- tools/gates/{receipt.mjs,areas.json,arch-rules.json,layers.json} (arch-rules.json names the single dev-bypass home, devBypassHome: auth-bootstrap, and the layer rules of FRAMEWORK-SPEC 4.4)
- tools/gates/test/*.test.mjs (each check against one good and one bad fixture; minimal inline fixtures until kit-conformance supplies tests/kit/fixtures)
- Receipts in .verify/<id>.json keyed on sha256(module + requires closure + toolchain versions + pins.json); `--changed` skips unchanged modules
- Statuses recorded per module: draft, verified, verified-partial (needs a service the verifier could not start), verified-offline (provider verified against fakes/fixtures only), deprecated

## Acceptance (every item must be demonstrably true; run the commands)

- node --test tools/gates/test passes
- `foundry verify <good-fixture> --strict` exits 0 and writes a receipt; an unchanged re-run with --changed is skipped. When module-verify-runtime is not installed the runtime checks report `not-installed` and --strict fails, so a half-installed gate can never print green
- Each static check (C01..C06, C11..C14, C17, C19, C23, C24) fails on its deliberately bad fixture and passes on the good one (fixtures live in tests/kit/fixtures once kit-conformance lands; minimal inline fixtures until then)
- C12 reports a planted `process.env.X ?? "literal"` on a SECRET|PASSWORD|TOKEN|KEY|HASH name, a `Math.random` in foundation or platform code, and a dev bypass flag (AUTH_DISABLED, fixed OTP, dummy login route) anywhere outside the module named by arch-rules.json devBypassHome (auth-bootstrap)
- C06 reports process.env read outside src/env.ts, an undeclared variable, a secret with a default, and a variable owned twice inside one app composition (docs/synthesis/ENV-OWNERS.json is the owner table; owners on different tracks, e.g. py-runtime and core-config-env for APP_ENV, are allowed only when listed there)
- C14 runs design-lint's rules.json when `design-lint` is in the module's closure; before design-lint exists it records `skipped: design-lint-absent` and the kit-conformance re-run after design-lint lands must show zero skips for ui, design and template modules
- G8 (static half): a module whose source imports outside its declared requires closure is reported by C05 inside Foundry; the copy-in half is C10 in module-verify-runtime
- Layering rules are stated per layer (FRAMEWORK-SPEC 4.4): foundation and platform index.ts import no react or next; ui modules may import react but never next/* or server-only code; framework glue lives in next.ts/server.ts/client.ts entry points
- Never calls the network and never writes outside .verify/ and the temp sandbox (assert with a socket-blocking preload and a directory listing diff)

## Notes

- Port of picasso's architecture.test.ts and getfit's source-reading invariant tests, with the 'check the checks' companion tests and sanity counts so a check cannot pass vacuously.
- Never calls the network. Never writes outside .verify/ and the temp sandbox.
- Split seam if it overruns: (a) engine, receipts, C01-C06; (b) C11-C14, C17, C19, C23, C24 (b) uses only (a)'s exported types.
- Absorbs candidates: arch-rules-enforcer, test-source-invariants, release-gate-runner.
- Interface sketches: [arch-rules-enforcer] `defineRules({ root, srcGlobs, tsconfigPaths?, layers:[{name,paths,mayImport}], forbidden:[{id,pattern,outside,mustExist?}], banned:[{id,regex,scope:'string-literals'|'jsx-text'|'any',in,allowComment?}], single:[{id,symbol,definedIn}], tracked:[{id,mustBeTracked}] })`; `runRules(rules): Violation[]` (pure, file:line:r… || [test-source-invariants] defineInvariant({id, glob, find: regex|ast, expectAtLeast, forbid?, allow:[...]}); runInvariants(); ratchet({id, current, baseline file}); claimsMatchCode(docFile, claims). || [release-gate-runner] gate.config.json: `{ steps:[{id, cmd, cwd?, timeoutSec?, env?, tz?:[...], shard?, required:true, rerunOnFail:true}] }`. CLI `node tools/gate/run.mjs [--only id,id] [--last-failed] [--out .gate]`. Outputs .gate/status.txt (overall status, SHA, dirty flag, node version, step table with duration and status, parsed test c…
- Lesson L0376 [arch-rules-enforcer]: picasso rule 3 grepped openSecret( while the code used openSecretBuffer(, so the rule passed forever; every rule needs a companion proving the symbol it names still exists (check 3b).
- Lesson L0377 [arch-rules-enforcer]: Allowlists rot; fail when an exempted file no longer needs the exemption (check 7b).
- Lesson L0378 [arch-rules-enforcer]: Import scanning must handle static, side-effect, dynamic and re-export shapes and strip comments first, or commented-out code triggers or hides violations.
- Lesson L0379 [arch-rules-enforcer]: Escape hatches must require a reason (getfit) so exceptions are reviewable.
- Lesson L0380 [arch-rules-enforcer]: Scan only string literals and JSX text for vocabulary rules; scanning identifiers produces false positives.
- Lesson L0381 [arch-rules-enforcer]: vep's boundary map covered only relative imports; alias imports bypassed it.
- Lesson L0382 [arch-rules-enforcer]: Prose rules without tests drift: raw hex despite a tokens rule, 366 emoji despite a no-emoji rule.
- Lesson L1086 [test-source-invariants]: A source-reading test must assert it found the code it guards.
- Lesson L1087 [test-source-invariants]: Ratchet exceptions: they may only shrink.
- Lesson L0383 [release-gate-runner]: Hosted CI went dark in two repos (gmblr, isw: every run since 24 September failed at billing before any job started); the local gate is the only reliable signal, and the gate should detect dead CI.
- Lesson L0384 [release-gate-runner]: Never stop at the first failure; one run should list every failing step (isw).
- Lesson L0385 [release-gate-runner]: A rerun that passes is data about flakiness: report PASS-ON-RERUN, never plain green.
- Lesson L0386 [release-gate-runner]: Test counts typed into READMEs went stale (vep, harness); generate them.
- Lesson L0387 [release-gate-runner]: Keep each Playwright run to about 20 spec files and never use pkill -f to clean up servers (evntx).
- Lesson L0388 [release-gate-runner]: TZ variants of the suite catch date bugs that a single timezone hides (tcktng).
- Risk [arch-rules-enforcer]: Regex scanning has false positives and negatives compared with an AST; document the limits.
- Risk [arch-rules-enforcer]: Python repos need an analogue (import-linter or pytest architecture tests); see gaps.
- Risk [release-gate-runner]: Overlaps a CI/CD cluster candidate; merge at synthesis and keep this runner as the single local entry point.
- Risk [release-gate-runner]: Windows shell differences for step commands; document using argv arrays in config.
- Externals (pin each in pins.json, never in the unit): bash (optional wrapper), gh CLI (optional, for doctor), git (for tracked-tree rules), node >= 20, tsx (npm, dev), vitest (npm, dev)
- Bootstrap order: this unit lands first (wave 2); it can verify only the checks it owns until module-verify-runtime exists. The engine must treat a missing runtime check set as `not-installed`, never as pass.
- Env ownership (docs/synthesis/ENV-OWNERS.json): owns TZ.

## Sources (read-only repositories under /home/user/<repo>; read at the seam, not whole)

- **getfit** (primary): [arch-rules-enforcer] Line lint for float arithmetic on money with a mandatory-reason inline escape hatch (`// zero-float-allow: <reason>`). | [test-source-invariants] call-sites.test.ts: walk src, assert offenders [] AND 'finds the code it guards' sanity counts. | [release-gate-runner] `verify` composite script (check:money, typecheck, lint, vitest, check:fr).
  - `/home/user/getfit/scripts/check-zero-float.js`  [111 lines]
  - `/home/user/getfit/src/modules/tenancy/call-sites.test.ts`  [48 lines]
  - `/home/user/getfit/src/modules/portability/export.test.ts`  [249 lines]
  - `/home/user/getfit/package.json`  [64 lines]
- **isw** (primary): [test-source-invariants] Authz guard ratchet specs: every route must call an authz helper | [release-gate-runner] Sequential gate that never stops at first failure, reruns failures once with --last-failed, statuses PASS / PASS-ON-RERUN / FAIL, writes status.txt and per-step logs.
  - `/home/user/isw/apps/web/e2e/authz-page-guards.spec.ts`  [369 lines]
  - `/home/user/isw/scripts/verify-all.sh`  [131 lines]
- **picasso** (primary): [arch-rules-enforcer] Helpers walk/rel/read/importsOf (four import shapes) and stripComments; rules 1-7; companion check 3b (named entry points still exist); allowlist-staleness check 7b; tracked-tree tests; single-definition-of-blocking-gate check; banned requ…
  - `/home/user/picasso/tests/unit/architecture.test.ts`  [552 lines]
  - `/home/user/picasso/docs/ARCHITECTURE.md`  [253 lines]
  - `/home/user/picasso/src/lib/vocabulary.ts`  [157 lines]
  - `/home/user/picasso/tests/unit/marketing/landing-claims.test.ts`  [185 lines]
- **stridez** (secondary): [arch-rules-enforcer] 'Guard the guard' pattern: tests that assert the wall tests themselves still cover the directories they claim to.
  - `/home/user/stridez/tests/architecture/walls.test.ts`  [243 lines]
- **tcktng** (secondary): [test-source-invariants] Invariant guard suites. | [release-gate-runner] Runs scripts/test-*.ts files and TZ variants of the suite.
  - `/home/user/tcktng/scripts/test-copy-claims.ts`  [204 lines]
  - `/home/user/tcktng/scripts/run-tests.mjs`  [38 lines]
- **vep** (secondary): [arch-rules-enforcer] ALLOWED map of module to permitted imports as a zero-dependency CLI that exits 1 with a violation list; module exemptions for shared/context/workers. | [release-gate-runner] Job list (boundary check, sbom, typescript, ai-gateway, web-vitals) to be expressed as gate steps.
  - `/home/user/vep/apps/api/scripts/check-module-boundaries.mjs`  [59 lines]
  - `/home/user/vep/.github/workflows/ci.yml`  [89 lines]
- **gmblr** (reference): [release-gate-runner] 'Freeze and verify locally': record the SHA, run the full set, keep the output; git status clean.
  - `/home/user/gmblr/docs/runbooks/launch.md`  [187 lines]

## Absorbed candidates (3)

### arch-rules-enforcer: Architecture rules enforcer (declarative rules run as vitest tests and CLI)  [P0/M]

A small rule engine that turns prose architecture rules into failing tests. A declarative config lists layers and who may import whom, forbidden identifiers outside an allowlist (provider names only in adapters, decrypt entry points), banned patterns in UI text (requirement ids, retired vocabulary, emoji, raw hex), single-definition checks and tracked-tree checks. Every rule is paired with a companion check that the entry points it names still exist, and every allowlist with a staleness check, so a rule cannot silently become unfalsifiable. Runs under vitest and as a CLI for the release gate.

**best_of_breed_reason**:
picasso's test is the only implementation with falsifiability built in (companion and staleness checks) and the only one covering string-literal and JSX scans, so it is the engine. vep's ALLOWED-map CLI is simpler but regex-on-relative-imports only (alias imports bypass it), so it contributes only the config shape and CLI. getfit's reason-required escape hatch and stridez's guard-the-guard are fused as first-class features. Inferior: ad hoc grep rules in edubuddy/nitksaa that live only in prose.

**interface**:
`defineRules({ root, srcGlobs, tsconfigPaths?, layers:[{name,paths,mayImport}], forbidden:[{id,pattern,outside,mustExist?}], banned:[{id,regex,scope:'string-literals'|'jsx-text'|'any',in,allowComment?}], single:[{id,symbol,definedIn}], tracked:[{id,mustBeTracked}] })`; `runRules(rules): Violation[]` (pure, file:line:rule-id); `registerArchitectureTests(rules)` for vitest; CLI `node tools/arch/check.mjs --config architecture.rules.mjs [--json]`; `// <rule-id>-allow: <reason>` inline escape requires a non-empty reason; meta tests: `assertEntryPointsExist`, `assertAllowlistsNotStale`.

**generalization**:
- Strip product specifics from picasso: provider list, PROHIBITED_OWNERSHIP_ASSERTIONS, blocksApproval, refused surfaces, RETIRED_TERMS contents; keep them as an example config.
- Make directories, layers and allowlists config-driven; resolve '@/' style aliases from tsconfig paths so alias imports cannot bypass layers.
- Return structured violations with file, line, rule id and fix hint; keep the engine pure so it is unit-testable on fixture trees.
- Support .ts/.tsx/.js/.mjs; remain dependency-free (regex scanner with documented limits) and leave an AST option for later.
- Generate the rules table for ARCHITECTURE.md from the config so prose and tests cannot diverge.

**verification**:
- vitest fixtures: for each rule kind one passing tree and one failing tree; assert the violation message names file and line.
- Meta tests: a rule whose named entry point is renamed fails with 'entry point missing'; an allowlist entry that no longer needs exemption fails as stale.
- Typecheck (tsc --noEmit) on the package; smoke: run the CLI against the template app (exit 0) and a deliberately broken fixture (exit 1).

**risks**:
- Regex scanning has false positives and negatives compared with an AST; document the limits.
- Python repos need an analogue (import-linter or pytest architecture tests); see gaps.

**lessons**:
- picasso rule 3 grepped openSecret( while the code used openSecretBuffer(, so the rule passed forever; every rule needs a companion proving the symbol it names still exists (check 3b).
- Allowlists rot; fail when an exempted file no longer needs the exemption (check 7b).
- Import scanning must handle static, side-effect, dynamic and re-export shapes and strip comments first, or commented-out code triggers or hides violations.
- Escape hatches must require a reason (getfit) so exceptions are reviewable.
- Scan only string literals and JSX text for vocabulary rules; scanning identifiers produces false positives.
- vep's boundary map covered only relative imports; alias imports bypassed it.
- Prose rules without tests drift: raw hex despite a tokens rule, 366 emoji despite a no-emoji rule.

**external**: ["vitest (npm, dev)", "tsx (npm, dev)", "git (for tracked-tree rules)"]

### test-source-invariants: Source-reading invariant and ratchet tests  [P1/M]

Tests that read source files to enforce architecture and security invariants (call sites, authz guards on every route, no raw SQL outside the data layer, claims in docs match code)

**best_of_breed_reason**:
getfit's sanity-count rule prevents vacuous passes (the most common failure of this test type); isw's ratchet makes legacy exceptions shrinkable.

**interface**:
defineInvariant({id, glob, find: regex|ast, expectAtLeast, forbid?, allow:[...]}); runInvariants(); ratchet({id, current, baseline file}); claimsMatchCode(docFile, claims).

**generalization**:
- Invariants as config objects.
- Ratchet baseline file committed, only decreases.
- AST helpers via ts-morph optional.

**verification**:
- vitest/node:test self-tests: a missing guard is reported, a vacuous invariant (finds 0) fails

**lessons**:
- A source-reading test must assert it found the code it guards.
- Ratchet exceptions: they may only shrink.

### release-gate-runner: Release gate runner (one verify command, local source of truth)  [P0/S]

One command that runs every check a release needs, in order, from a config file: typecheck, lint, unit, architecture rules, repo integrity, traceability, build, e2e. It never stops at the first failure, reruns each failed step once, reports PASS, PASS-ON-RERUN or FAIL, writes per-step logs and a status.txt (commit SHA, dirty flag, step table, test counts) and supports a timezone matrix. CI calls the same command, so the local run remains the source of truth when hosted CI is dead.

**best_of_breed_reason**:
isw is the only repo whose gate reports every failure in one run and distinguishes a flaky pass from a clean pass. It is bash only, so the fused version is a thin Node core with a config file (works for Windows-hosted repos too) and keeps a bash wrapper. tcktng contributes TZ variants; getfit proves the composite verify script idea. Inferior: per-repo ad hoc npm scripts with && chains that stop at the first failure.

**interface**:
gate.config.json: `{ steps:[{id, cmd, cwd?, timeoutSec?, env?, tz?:[...], shard?, required:true, rerunOnFail:true}] }`. CLI `node tools/gate/run.mjs [--only id,id] [--last-failed] [--out .gate]`. Outputs .gate/status.txt (overall status, SHA, dirty flag, node version, step table with duration and status, parsed test counts), .gate/logs/<step>.log, .gate/summary.json; exit 0 only for PASS or PASS-ON-RERUN (the latter prints a warning). Includes a .github/workflows/verify.yml stub that runs the same command and a `gate:doctor` command that reports recent CI run failures via the gh CLI when available.

**generalization**:
- Port verify-all.sh to a config-driven Node runner with a thin bash wrapper; steps live in config, not code.
- Add per-step timeouts, TZ matrix, shard arguments and env redaction in logs.
- Record the commit SHA and dirty-tree flag, and generate test counts into status.txt so README and docs link to it instead of typing counts.
- Ship a default step list that includes arch-rules-enforcer, repo-integrity-check and requirements-trace --check when present.
- Add 'unpushed commits' to the report to cover the checkpoint script's exit-0-on-push-failure behaviour.

**verification**:
- node:test with fixture commands: passing step, failing step, flaky step (fails once via counter file) giving PASS, FAIL, PASS-ON-RERUN; a failing step does not stop later steps.
- Smoke: run the gate on a tiny fixture project with three steps and check status.txt contents.
- Verify exit codes and that no secret env values appear in logs.

**risks**:
- Overlaps a CI/CD cluster candidate; merge at synthesis and keep this runner as the single local entry point.
- Windows shell differences for step commands; document using argv arrays in config.

**lessons**:
- Hosted CI went dark in two repos (gmblr, isw: every run since 24 September failed at billing before any job started); the local gate is the only reliable signal, and the gate should detect dead CI.
- Never stop at the first failure; one run should list every failing step (isw).
- A rerun that passes is data about flakiness: report PASS-ON-RERUN, never plain green.
- Test counts typed into READMEs went stale (vep, harness); generate them.
- Keep each Playwright run to about 20 spec files and never use pkill -f to clean up servers (evntx).
- TZ variants of the suite catch date bugs that a single timezone hides (tcktng).

**external**: ["node >= 20", "bash (optional wrapper)", "gh CLI (optional, for doctor)", "env: TZ, CI"]


## Ledger lessons mapped to this unit (15)

Every lesson below must end up as: a test whose title cites its invariant id (defect), a mutation probe (security severity), or a mapped place (design: AGENT.md gotcha, recipe or backlog entry). `class_hint` is a heuristic; you decide.

- L0376 [design] (arch-rules-enforcer): picasso rule 3 grepped openSecret( while the code used openSecretBuffer(, so the rule passed forever; every rule needs a companion proving the symbol it names still exists (check 3b).
- L0377 [defect] (arch-rules-enforcer): Allowlists rot; fail when an exempted file no longer needs the exemption (check 7b).
- L0378 [design] (arch-rules-enforcer): Import scanning must handle static, side-effect, dynamic and re-export shapes and strip comments first, or commented-out code triggers or hides violations.
- L0379 [design] (arch-rules-enforcer): Escape hatches must require a reason (getfit) so exceptions are reviewable.
- L0380 [design] (arch-rules-enforcer): Scan only string literals and JSX text for vocabulary rules; scanning identifiers produces false positives.
- L0381 [design] (arch-rules-enforcer): vep's boundary map covered only relative imports; alias imports bypassed it.
- L0382 [design] (arch-rules-enforcer): Prose rules without tests drift: raw hex despite a tokens rule, 366 emoji despite a no-emoji rule.
- L0383 [defect] (release-gate-runner): Hosted CI went dark in two repos (gmblr, isw: every run since 24 September failed at billing before any job started); the local gate is the only reliable signal, and the gate should detect dead CI.
- L0384 [defect] (release-gate-runner): Never stop at the first failure; one run should list every failing step (isw).
- L0385 [defect] (release-gate-runner): A rerun that passes is data about flakiness: report PASS-ON-RERUN, never plain green.
- L0386 [design] (release-gate-runner): Test counts typed into READMEs went stale (vep, harness); generate them.
- L0387 [defect] (release-gate-runner): Keep each Playwright run to about 20 spec files and never use pkill -f to clean up servers (evntx).
- L0388 [design] (release-gate-runner): TZ variants of the suite catch date bugs that a single timezone hides (tcktng).
- L1086 [design] (test-source-invariants): A source-reading test must assert it found the code it guards.
- L1087 [design] (test-source-invariants): Ratchet exceptions: they may only shrink.

## Environment variables

Owned by this unit: TZ
Used (declare `uses_env`, do not own): none
Names the sources read (plan): ["TZ"]
