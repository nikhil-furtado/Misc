# module-verify (tools/gates)

The `foundry verify` engine and the 14 static conformance checks (C01-C06, C11-C14, C17, C19, C23, C24). It reads files only, never runs module code, never opens a socket, and writes nothing but `.verify/<id>.json` receipts.

## Use when

- A module, a tooling unit or a fixture directory must be checked before it is called verified: `foundry verify <id|path...> [--strict]`.
- Re-checking only what changed: `foundry verify --changed` (receipt key = full tree of the subject and its closure + every external input a check reads + toolchain).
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
foundry verify core-errors --strict      # every check; strict fails on not-installed, blocked, skipped or crashed checks
foundry verify --all                     # every dir under modules/ and every built plan unit, never stops at a failure
foundry verify --changed --fast          # skip unchanged passing receipts; only the fast subset
foundry verify modules/x --check C05,C06 # a subset while debugging (writes no receipt)
foundry verify --app --strict            # inside an app
```

- Statuses per check: pass, fail, error (crashed, hung, malformed), pass-on-rerun, not-installed, not-applicable, skipped, blocked, partial, offline. Receipt status: draft, verified, verified-partial (something did not run), verified-offline, deprecated. Exit 0 ok, 1 verification failed (FND-E050), 2 usage, 4 environment.
- A check file exports `meta` (`{id, title, fast, minScanned?, heavy?, rerunOnFail?, timeoutSec?, applies?(subject, ctx)}`) and `check(subject, ctx)` returning `{findings: [{rule, file, line, message, severity}], scanned, status?, reason?}`. Runtime checks follow the same contract in `tools/gates-runtime/checks/Cnn.mjs`; the engine discovers both directories. An id defined in both (or a runtime id among the static checks) is that check's `error`: neither replaces the other.
- Judging a result: not an object with a findings array, a finding that is not an object, a non-count `scanned` or an unknown `status` is `error` (malformed); severity is `error` unless it is exactly `warning` or `info`; any error finding makes it `fail` whatever status it declares. A throw, a file that does not load, or no settle within `timeoutSec` (600 s in process, 900 s heavy) is `error`.
- Heavy checks run `lib/child.mjs` with a per-run nonce; the result is the one stdout line `FOUNDRY_RESULT:<nonce> {json}` of a child that exited 0 in time.
- `--app` A05: `tools/gates-runtime/app.mjs` exports `check(appDir, {home, env})` returning the same result shape; judged like a check, with a deadline. `--fast` leaves A05 out.
- From code (`tools/gates/index.mjs`):
  - `verifyTargets(home, ids, {strict, fast, changed, all, only, denylist})` -> `{ok, targets}`; `targetLines(target)` prints one; `runOneCheck(id, target, {home})`; `discoverChecks(home)`; `statusOf(results, manifest)`; `STATIC_CHECKS`, `RUNTIME_CHECKS`.
  - `verifyApp(home, {cwd, strict, fast, timeoutSec})` -> `{ok, failed, checks}`; `appLines(result)`.
  - `stripComments(text, kind, {strings})`, `importsOf(text, kind)`, `envReadsOf(text, kind)`, `exportsOf(file)`.
  - `finding(rule, file, line, message, severity)`, `applyAllows(checkId, findings, dir, {allowable})`, `envTable(manifest)` (the generated env block), `licenceAllowed(expr, allowlist, exceptions, name, ecosystem)`.
- Data: `arch-rules.json` (devBypassHome `auth-bootstrap`, Math.random layers, allowable hatches, licence allowlist, `licenceExceptions` `{ecosystem, package, licence, reason}` (all four required) (owner decisions, e.g. postgres under Unlicense), size limits, AGENT.md headings), `layers.json` (import direction and file roles of 4.4), `areas.json` (id prefix -> area).
- A tooling unit (dest outside `modules/`) is verified from its plan record plus `lessons.json`; its receipt is `.verify/<unit>.json`. A path outside `modules/` (a kit fixture) gets `.verify/paths/<id>-<hash>.json`.

## Gotchas

- Not-installed, blocked and skipped are never a pass. Without module-verify-runtime (or, for ui/design/template modules, without design-lint) the best status is verified-partial and `--strict` fails; a stub runtime directory is how the tests prove the strict path.
- `--changed` skips only when the key is equal and the last run was full, passed and at least as strict; editing PROVENANCE.md, an excluded file, design-lint, CATALOG.md, a tool or the brand denylist (a newly surveyed repository, `FOUNDRY_DENYLIST_EXTRA`) re-verifies. `--fast` and `--check` runs write no receipt.
- A synchronous endless loop cannot be interrupted in process: give such a check `heavy` so its child has a kill timeout.
- C13 accepts a `node_modules` only when git ignores it and it holds no tracked file (`foundry pins install`); elsewhere, or outside a git checkout, it is `copyset.dependency-dir`. Git gets `./<dir>` and literal pathspecs, never pathspec magic; the verify key records the answer, so `git add -f` or an edited `.gitignore` re-verifies under `--changed`.
- A rerun that passes is `pass-on-rerun`: the summary says "PASS-ON-RERUN: not a clean pass" and the receipt lists it under `flaky`. Only a rerun whose status is exactly `pass` clears a failure; a rerun that did not run (partial, skipped, offline...) keeps the failure. Heavy checks rerun once by default.
- A check that scanned less than its `minScanned` fails as vacuous. Every check reports what it scanned; the CLI prints the counts, so no count is typed by hand.
- Heavy checks run in a child through `tools/toolchain/run-heavy` with their weight (`--postgres`, `--chrome`) and a timeout. Never clean up with pkill: the child and its timeout own the process.
- Escape hatch: `// C05.deep-import-allow: <reason of 8+ characters>` on the line or the line above, only for rules listed in `arch-rules.json` `allowable`. A hatch without a reason, for another rule, or that suppresses nothing is itself a finding, so exceptions only shrink.
- The lexer is not an AST: comments are blanked, strings kept, and an import or env read inside a string is ignored. A computed env name (`process.env[a + b]`) is a read with no name (C06 `env-computed`); `process["env"]`, a chain split over lines, `const { env } = process`, `Reflect.get(process, "env")`, `(process as T).env` and the process module imported or required (`import { env } from "node:process"`, a namespace or default import, `require("process")`) are reads too, but `const p = process; p.env` is not followed. Design rules (C14) match code and strings, never comments. Python reads only `#` comments and plain imports.
- Rules are data with tests (`test/data.test.mjs`); change `layers.json` or `arch-rules.json`, not prose.
- C11-C13 load guard-scanners from this checkout at run time (`tools/scanners/index.mjs`); without it they are not-installed. Pass `denylist` to `verifyTargets` to scan without the survey index.
- C14 is an adapter: `skipped: design-lint-absent` until `modules/design-lint` exists; then its `lintTree(dir, opts)` or its `rules.json` (`{rules: [{id, pattern, flags?, ext?, layers?, message?, severity?}]}`).
- C17 compares blocks between `<!-- foundry:generated:env -->` and `<!-- /foundry:generated:env -->` with `envTable(manifest)`, and a module's CATALOG.md row with `foundry index`'s; an unpaired or misspelled marker is a finding.
- C24 checks source paths in the survey root (`FOUNDRY_SURVEY_ROOT`, default two levels above the checkout); a repository that is not on the machine is a warning, never a silent pass of its paths.

## Verify

```
foundry verify module-verify --strict
TZ=Asia/Kolkata node --test tools/gates/test
TZ=UTC node --test tools/gates/test
```

`test/probes.test.mjs` applies every lesson probe to a scratch copy and requires the cited test to fail.
