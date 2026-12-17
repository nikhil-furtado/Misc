# release-gates

Local release gate and repository integrity check. Zero dependencies, Node 22, git on PATH.

## Use when

Before a merge or release, especially when hosted CI is absent, unpaid or untrusted: `npm run gate` runs every check in order, never stops at the first failure, reruns a failure once and writes `.gate/status.txt` and `.gate/status.json` with PASS, PASS-ON-RERUN (flaky), FAIL, UNAVAILABLE or NOT-RUN per step. `npm run integrity` checks what typecheck cannot: would a fresh clone have the source, do committed docs leak secrets, personal data or machine paths, and do docs, `.env.example` and code agree.
If you need "run everything and tell me all that is red", use `gate`. If you need "is this repository what a clone would get", use `integrity`.

## Not for

- Per-module conformance inside Foundry: `foundry verify <id>`. Deploy preflight against a running service: `foundry doctor --prod`.
- A full secret, brand and fail-open scan of a tree: guard-scanners (`npm run guard`). This check scans committed docs with a conservative list and can delegate to gitleaks.
- Rotating or purging a leaked secret: it reports the location; the owner rotates.

## Install

`foundry add release-gates` adds the scripts `gate` (`node bin/gate.mjs`) and `integrity` (`node bin/integrity.mjs`). No env names, no packages; git must be installed, gitleaks is optional.

## Wire

```
npm run gate                          # steps from gate.config.json, else package.json typecheck/lint/test/build + integrity
npm run gate -- --only lint,test      # PARTIAL: the rest is NOT-RUN, never PASS
npm run gate -- --shard 2/4 --out .gate/s2 && npm run gate -- merge .gate/s*/status.json --out .gate
npm run gate -- --last-failed         # rerun what failed or could not run last time
npm run integrity -- --json           # --only tree,scan,drift  --config integrity.config.json  --gitleaks
```

`gate.config.json` (or `.mjs` with a default export): `{ "outDir": ".gate", "steps": [{ "id": "e2e", "cmd": "npx playwright test", "rerun": "npx playwright test --last-failed", "needs": ["psql"], "blocking": true, "retry": 1, "timeoutSec": 1800, "cwd": "." }] }`. `cmd` is a shell string or an argv array (no shell). Logs go to `<outDir>/<id>.log`.

`integrity.config.json` (every key optional): `sourceDirs`, `ignoredOk`, `docs`, `docsExclude`, `envFiles`, `envDocs`, `envIgnore`, `code`, `codeExclude`, `artefacts`, `artefactOk`, `maxFileBytes`, `secretPatterns` `[{id, regex, flags}]`, `emailDomainsOk`, `counts`, `allow` `[{path, kind?, line?, reason}]`.

Exit codes: 0 ok (PASS, or PARTIAL whose steps passed), 1 a blocking step failed or could not run / integrity findings, 2 usage, 4 an integrity check could not run.

From code (`src/index.mjs`):
- `runGate(steps, {root, outDir, selected, selection?, now?, onStep?})` -> status; `normaliseSteps(raw)`, `defaultSteps(root)`, `loadGateConfig(root, path?)`, `selectSteps(steps, {only, shard, lastFailed})`, `parseShard("k/n")`.
- `blocksRelease(result)` is the one definition of "keeps the release red"; `verdictOf(results)`, `buildStatus`, `formatStatusText`, `writeStatus(outDir, status)`, `mergeStatuses(list)`; `STATUS_SCHEMA`, `STEP_STATUSES`.
- `parseTestCounts(output)` -> `{passed, failed, skipped, total, framework} | null`; `stripAnsi(text)`.
- `runIntegrity(root, {only, config, configFile, gitleaks})` -> `{schema, ok, root, git, checks, findings}`; `resolveConfig(raw)`, `loadIntegrityConfig(root, path?)`, `applyAllow(findings, allow)`, `runGitleaks(root)`; `CHECKS`, `DEFAULTS`, `REPORT_SCHEMA`.
- `findShadowedSource(root, opts)`, `findLocalOnlyFiles(root, opts)`, `scanDocs(root, files, opts)`, `findArtefacts(root, files, opts)`, `SECRET_RULES`, `checkDocPaths(root, docs)`, `diffEnvNames(root, opts)`, `findHandTypedCounts(root, docs)`.
- `gateMain(argv, io)`, `integrityMain(argv, io)`, `UsageError`. Findings are `{check, path, line, kind, hint}`.
- Output shapes: `schema/status.schema.json`, `schema/integrity.schema.json`.

## Gotchas

- UNAVAILABLE is not a pass: a missing command (spawn error, shell exit 126/127), a missing `needs` executable or a missing `cwd` blocks the release like a failure. Mark a step `"blocking": false` only when red should be advisory.
- PASS-ON-RERUN means the first run failed. The verdict stays PASS, but status.txt says flaky; fix it, do not ignore it. `"retry": 0` for steps that must not run twice (a migration, a deploy).
- `--only`, `--shard` and `--last-failed` write PARTIAL with NOT-RUN rows. A release needs a complete run, or `gate merge` of every shard: a step no shard ran becomes UNAVAILABLE.
- Steps run one after another (suites often start their own servers on fixed ports). Parallelise with shards in separate processes.
- A step's output is its log only; status files carry counts parsed from the log (node:test, TAP, vitest, jest, pytest, mocha), so docs can point at `.gate/status.txt` instead of typing "143 tests passing", which the drift check flags.
- Ignore rules: `storage/` matches `src/lib/storage/` too. The tree check asks `git check-ignore --no-index`, so a tracked file under such a rule is still reported; anchor the rule (`/storage/`). Caches in `ignoredOk` (node_modules, __pycache__) are expected.
- Findings never carry the matched text. Secret heuristics have false positives: add `{path, kind, line?, reason}` to `allow` (reason of 8+ characters). An entry that suppresses nothing is itself a finding (`unused-allow`), so exceptions only shrink. Never allow a whole tree without a `kind`.
- The env comparison needs `.env.example` (or `envFiles`); without one it is skipped with a note. Names owned by installed modules (`src/foundry/*/module.json` `env`) count as declared.
- Doc paths: a backticked span with a slash and an extension is checked only when one of its parent directories exists here, so paths into other repositories are left alone.
- `--gitleaks` runs `gitleaks detect --no-git --redact` and keeps rule, file and line; asking for it when it is not installed makes the report not ok.

## Verify

```
foundry verify release-gates --strict
TZ=Asia/Kolkata node --test modules/release-gates/test/*.test.mjs
TZ=UTC node --test modules/release-gates/test/*.test.mjs
```

Green: every test passes in both time zones and in any file order; the security invariants (INV-2, INV-4, INV-5, INV-12, INV-13) fail under their probes.
