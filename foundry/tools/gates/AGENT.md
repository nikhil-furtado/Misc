# module-verify (tools/gates)

The `foundry verify` engine and the 14 static conformance checks (C01-C06, C11-C14, C17, C19, C23, C24). It reads files only, never runs module code, never opens a socket, and writes nothing but `.verify/<id>.json` receipts.

## Use when

- A module, a tooling unit or a fixture directory must be checked before it is called verified: `foundry verify <id|path...> [--strict]`.
- Re-checking only what changed: `foundry verify --changed --fast` (receipt key = content hash + requires closure + toolchain + pins.json).
- Checking an app built from Foundry: `foundry verify --app` (lock schema, managed-file drift, `wire --check`, `env --check`).
- A tool needs the source reader (comment-blanking lexer, import shapes, env reads, exports) or the check engine from code.

## Not for

- Running module code, tests, typecheck, sandbox copy-in, browsers or migrations: those are the runtime checks C07-C10, C15, C16, C18, C20-C22, C25 of module-verify-runtime (`tools/gates-runtime/checks`). Until it exists they are `not-installed`.
- Scanning a whole repository for secrets or names: use guard-scanners directly. C11-C13 call it per module.
- Release gating of an app (dead CI, deploy preflight): release-gates and `foundry doctor`.

## Install

Part of the Foundry checkout (no packages, Node 22). The CLI loads `tools/gates/verify.mjs` for `foundry verify`; `node tools/gates/verify.mjs <args>` is the same command. Each check runs alone: `node tools/gates/checks/C05.mjs <id|path> [--json]`.

## Wire

```
foundry verify core-errors --strict      # every check; strict fails on not-installed, blocked or crashed checks
foundry verify --all                     # every module and every built tooling unit, never stops at a failure
foundry verify --changed --fast          # skip unchanged passing receipts; only the fast subset
foundry verify modules/x --check C05,C06 # a subset while debugging (writes no receipt)
foundry verify --app --strict            # inside an app
```

- Statuses per check: pass, fail, error (crashed), pass-on-rerun, not-installed, not-applicable, skipped, blocked, partial, offline. Receipt status: draft, verified, verified-partial, verified-offline, deprecated. Exit 0 ok, 1 verification failed (FND-E050), 2 usage, 4 environment.
- A check file exports `meta` (`{id, title, fast, minScanned?, heavy?, rerunOnFail?, timeoutSec?, applies?(subject, ctx)}`) and `check(subject, ctx)` returning `{findings: [{rule, file, line, message, severity}], scanned, status?, reason?}`. Runtime checks follow the same contract in `tools/gates-runtime/checks/Cnn.mjs`; the engine discovers both directories.
- From code (`tools/gates/index.mjs`):
  - `verifyTargets(home, ids, {strict, fast, changed, all, only, denylist})` -> `{ok, targets}`; `targetLines(target)` prints one; `runOneCheck(id, target, {home})`; `discoverChecks(home)`; `statusOf(results, manifest)`; `STATIC_CHECKS`, `RUNTIME_CHECKS`.
  - `verifyApp(home, {cwd, strict, fast})` -> `{ok, failed, checks}`; `appLines(result)`.
  - `stripComments(text, kind, {strings})`, `importsOf(text, kind)`, `envReadsOf(text, kind)`, `exportsOf(file)`.
  - `finding(rule, file, line, message, severity)`, `applyAllows(checkId, findings, dir, {allowable})`, `envTable(manifest)` (the generated env block), `licenceAllowed(expr, allowlist)`.
- Data: `arch-rules.json` (devBypassHome `auth-bootstrap`, Math.random layers, allowable hatches, licence allowlist, size limits, AGENT.md headings), `layers.json` (import direction and file roles of 4.4), `areas.json` (id prefix -> area).
- A tooling unit (dest outside `modules/`) is verified from its plan record plus `lessons.json`; its receipt is `.verify/<unit>.json`.

## Gotchas

- Not-installed is never a pass. Without module-verify-runtime the best status is verified-partial and `--strict` fails; a stub runtime directory is how the tests prove the strict path.
- `--changed` skips only when the last run was full, passed and at least as strict; `--fast` and `--check` runs write no receipt.
- A rerun that passes is `pass-on-rerun`: the summary says "PASS-ON-RERUN: not a clean pass" and the receipt lists it under `flaky`. Heavy checks rerun once by default.
- A check that scanned less than its `minScanned` fails as vacuous. Every check reports what it scanned; the CLI prints the counts, so no count is typed by hand.
- Heavy checks run in a child through `tools/toolchain/run-heavy` with their weight (`--postgres`, `--chrome`) and a timeout. Never clean up with pkill: the child and its timeout own the process.
- Escape hatch: `// C05.deep-import-allow: <reason of 8+ characters>` on the line or the line above, only for rules listed in `arch-rules.json` `allowable`. A hatch without a reason, for another rule, or that suppresses nothing is itself a finding, so exceptions only shrink.
- The lexer is not an AST: comments are blanked, strings kept, and an import or env read inside a string is ignored. Design rules (C14) match code and strings, never comments. Python reads only `#` comments and plain imports.
- Rules are data with tests (`test/data.test.mjs`); change `layers.json` or `arch-rules.json`, not prose.
- C11-C13 load guard-scanners from this checkout at run time (`tools/scanners/index.mjs`); without it they are not-installed. Pass `denylist` to `verifyTargets` to scan without the survey index.
- C14 is an adapter: `skipped: design-lint-absent` until `modules/design-lint` exists; then its `lintTree(dir, opts)` or its `rules.json` (`{rules: [{id, pattern, flags?, ext?, layers?, message?, severity?}]}`).
- C17 compares blocks between `<!-- foundry:generated:env -->` and `<!-- /foundry:generated:env -->` with `envTable(manifest)`, and a module's CATALOG.md row with `foundry index`'s.
- C24 checks source paths in the survey root (`FOUNDRY_SURVEY_ROOT`, default two levels above the checkout); a repository that is not on the machine is a warning, never a silent pass of its paths.

## Verify

```
foundry verify module-verify --strict
TZ=Asia/Kolkata node --test tools/gates/test
TZ=UTC node --test tools/gates/test
```

`test/probes.test.mjs` applies every lesson probe to a scratch copy and requires the cited test to fail.
