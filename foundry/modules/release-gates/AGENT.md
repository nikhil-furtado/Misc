# release-gates

Local release gate and repository integrity check. Zero dependencies, Node 22, git on PATH.

## Use when

Before a merge or release, especially when hosted CI is absent, unpaid or untrusted: `npm run gate` runs every check in order, never stops at the first failure, reruns a failure once and writes `.gate/status.txt` and `.gate/status.json` with PASS, PASS-ON-RERUN (flaky), FAIL, UNAVAILABLE or NOT-RUN per step. `npm run integrity` checks what typecheck cannot: would a fresh clone have the source, do committed docs leak secrets, personal data or machine paths, and do docs, `.env.example` and code agree.
If you need "run everything and tell me all that is red", use `gate`. If you need "is this repository what a clone would get", use `integrity`.

## Not for

- Per-module conformance inside Foundry: `foundry verify <id>`. Deploy preflight against a running service: `foundry doctor --prod`.
- A full secret, brand and fail-open scan of a tree: guard-scanners (`npm run guard`). This check runs a conservative secret list over every tracked text file and can delegate to gitleaks.
- Rotating or purging a leaked secret: it reports the location; the owner rotates.

## Install

`foundry add release-gates` adds the scripts `gate` (`node bin/gate.mjs`) and `integrity` (`node bin/integrity.mjs`). No env names, no packages; git must be installed, gitleaks is optional.

## Wire

```
npm run gate                          # steps from gate.config.json, else package.json typecheck/lint/test/build + integrity
npm run gate -- --only lint,test      # PARTIAL: the rest is NOT-RUN, never PASS
npm run gate -- --shard 2/4 --out .gate/s2 && npm run gate -- merge .gate/s*/status.json --out .gate
npm run gate -- --last-failed         # rerun what failed or could not run last time
npm run integrity -- --json           # --only tree,scan,drift  --config integrity.config.json  --gitleaks  --secret-fingerprints
```

`gate.config.json` (or `.mjs` with a default export): `{ "outDir": ".gate", "steps": [{ "id": "e2e", "cmd": "npx playwright test", "rerun": "npx playwright test --last-failed", "needs": ["psql"], "blocking": true, "retry": 1, "timeoutSec": 1800, "cwd": "." }] }`. `cmd` is a shell string (run by `bash -o pipefail -c` when bash exists, else `/bin/sh -o pipefail -c` when that sh takes it, else `/bin/sh -c`) or an argv array (no shell). Logs go to `<outDir>/<id>.log`.

`integrity.config.json` (every key optional): `sourceDirs` (one-level globs such as `apps/*/src` allowed), `ignoredOk`, `docs`, `docsExclude`, `envFiles`, `envDocs`, `envIgnore`, `code`, `codeExclude`, `artefacts`, `artefactOk`, `maxFileBytes`, `secretPatterns` `[{id, regex, flags}]`, `emailDomainsOk`, `fingerprintKey` (a key, or `"env:NAME"`), `counts`, `allow` `[{path, kind, line?, fingerprint?, reason}]`. `docs`, `docsExclude` and `maxFileBytes` scope only the doc checks (personal data, machine paths, truncated logs, drift); the secret rules read every tracked text file.

Exit codes: 0 ok (PASS, or PARTIAL whose steps passed), 1 a blocking step failed or could not run / integrity findings, 2 usage, 4 an integrity check could not run. Release automation must check `verdict` is `PASS` in `status.json`, not only the exit code: exit 0 also means PARTIAL.

From code (`src/index.mjs`):
- `runGate(steps, {root, outDir, selected, selection?, now?, onStep?})` -> status; `normaliseSteps(raw)`, `defaultSteps(root)`, `loadGateConfig(root, path?)`, `selectSteps(steps, {only, shard, lastFailed})`, `parseShard("k/n")`.
- `blocksRelease(result)` is the one definition of "keeps the release red"; `verdictOf(results)`, `buildStatus`, `formatStatusText`, `writeStatus(outDir, status)`, `mergeStatuses(list)`, `stepRecordError(record)` (why a shard record is invalid, or null); `STATUS_SCHEMA`, `STEP_STATUSES`.
- `parseTestCounts(output)` -> `{passed, failed, skipped, total, framework} | null`; `stripAnsi(text)`.
- `runIntegrity(root, {only, config, configFile, gitleaks, secretScanCap?, secretFingerprints?, env?})` -> `{schema, ok, root, git, checks, findings}` (`checks.scan`: `scanned` files read, `docs`, `excluded` = secret rules only, `binary`, `unread`); `resolveConfig(raw)`, `loadIntegrityConfig(root, path?)`, `applyAllow(findings, allow)`, `runGitleaks(root)`; `CHECKS`, `DEFAULTS`, `REPORT_SCHEMA`.
- `findShadowedSource(root, opts)`, `findLocalOnlyFiles(root, opts)`, `expandSourceDirs(root, patterns)`, `scanFiles(root, files, opts)`, `scanDocs(root, files, opts)`, `scanLine(line, {code?, env?})` -> kinds (`code: true` for a program source line, `env: true` for an env-style one), `SCAN_WINDOW`, `findArtefacts(root, files, opts)`, `SECRET_RULES`, `checkDocPaths(root, docs)`, `diffEnvNames(root, opts)`, `findHandTypedCounts(root, docs)`.
- `gateMain(argv, io)`, `integrityMain(argv, io)`, `UsageError`. Findings are `{check, path, line, kind, hint, fingerprint?}`.
- Output shapes: `schema/status.schema.json`, `schema/integrity.schema.json`.

## Gotchas

- UNAVAILABLE is not a pass: a missing command (spawn error, shell exit 126/127), a missing `needs` executable or a missing `cwd` blocks the release like a failure. Mark a step `"blocking": false` only when red should be advisory.
- A step that exits 0 while its runner's summary reports failures is a failed attempt; a shell pipe keeps the suite's exit code (pipefail). Counts come from each attempt's last summary: `counts`, `firstCounts`, `rerunCounts`, and `rerunCommand` when a narrower `rerun` produced the pass.
- PASS-ON-RERUN means the first run failed. The verdict stays PASS, but status.txt says flaky; fix it, do not ignore it. `"retry": 0` for steps that must not run twice (a migration, a deploy).
- `--only`, `--shard` and `--last-failed` write PARTIAL with NOT-RUN rows. A release needs a complete run, or `gate merge` of every shard: a step no shard ran becomes UNAVAILABLE.
- Steps run one after another (suites often start their own servers on fixed ports). Each step leads its own process group: a timeout kills the group, and anything a step leaves running is killed when it exits, so a step cannot start a server for a later one. Parallelise with shards in separate processes.
- `gate merge` refuses a shard record that is not a valid status@1 step (exit 2); a step some shard files do not list becomes UNAVAILABLE.
- A step's output is its log only; status files carry counts parsed from the log (node:test, TAP, vitest, jest, pytest, mocha), so docs can point at `.gate/status.txt` instead of typing "143 tests passing", which the drift check flags.
- Ignore rules: `storage/` matches `src/lib/storage/` too. The tree check asks `git check-ignore --no-index`, so a tracked file under such a rule is still reported; anchor the rule (`/storage/`). Caches in `ignoredOk` (node_modules, __pycache__) are expected.
- Findings never carry the matched text. Heuristics have false positives: add `{path, kind, line?, reason}` to `allow` (reason of 8+ characters). `kind` is required; a prefix such as `pii:*` is allowed, but no wildcard may cover secret kinds, and a `secret:*` finding is allowed only by its exact kind, file path (no glob) and line. Add the `fingerprint` too (printed with a `pii:*` finding; for a secret, run with `--secret-fingerprints`): it covers every value on that line, so a new address or a credential written onto or beside a reviewed fixture is reported again. An entry that suppresses nothing is itself a finding (`unused-allow`), so exceptions only shrink; a secret entry without a fingerprint is named in a note, since it covers any value on its line. Never pin lines of files rewritten every round (generated reports): redact at the source. Expected ignored files go in `ignoredOk`, not `allow`.
- Fingerprints are an HMAC keyed with `fingerprintKey` (a key of 16+ characters, or `"env:NAME"` to read it from a CI secret). Without a key, or with the key committed in a public repository, anyone holding a report can recover a pinned phone number or common address by guessing: keep the key out of the reports' readers' reach. Changing the key changes every pinned fingerprint.
- Credential names match in any case and style (`API_KEY`, `apiKey`, `client_secret`, `"db.password":`, `DB_PASS`, `GPG_PASSPHRASE`, `SECRETKEY`); plurals (`tokens`, `SECRETS`), `PWD`, `process.env.NAME`-style references and `[redacted:..]` markers are not values. A quoted literal runs to its own quote (other quotes, `,` `;` inside). Unquoted, a value runs to whitespace in env-style files (`.env*`, properties, ini, YAML, TOML, shell) and to whitespace or a quote elsewhere (a string opening in code or quoted code); a trailing `,` or `;` is dropped. So an unquoted value in a doc or a code comment that holds a quote is read only up to it.
- In program source only (`.ts`, `.js`, `.py`, `.go`, ...), a value that is not a literal and is a dotted path, a call, a regex literal or the tail after a short string, or a whole `{name}` format field, is an expression and is skipped; a value a quote opened is a literal when that quote closes later on the line or it runs past 512 characters. Docs and config never get the exception: a value with `(` or `{xy}` or a word passphrase there is a finding. In any file a call followed by `->` (`auth.password: hash(plain) -> str`, an interface sketch) is not a value. An unquoted credential in a code comment that looks like a call (`Ab3x(9Kd...`) is missed.
- In a git work tree the secret and doc rules read the staged content (the index, streamed one ~64 MB batch of blobs at a time) and the working copy when they differ: a key deleted or edited away locally is still found until it is unstaged, and an unstaged one is found too. A tracked entry with no readable content (a submodule, a symlink out of the root) is counted as `unread` with a note.
- Built-in patterns are linear on hostile text, so they read whole lines of any length (a long JWT on a minified line is never split). A `secretPatterns` regex is the repository's own and is not checked for cost, so it reads 16 KB windows with a 1 KB overlap: keep its matches under 1 KB. Lines over 16 KB are skipped by the drift checks.
- The repository's config cannot narrow the secret scan: `docsExclude ["**"]` or a tiny `maxFileBytes` still leave every tracked text file under the secret rules (a large-file allow silences only the size finding). A text file over 64 MB is `secret:unscanned`, which no allow entry covers; binary files (a NUL in the first 8000 bytes, known text extensions excepted) are counted and skipped.
- The env comparison needs `.env.example` (or `envFiles`); without one it is skipped with a note. Names owned by installed modules (`src/foundry/*/module.json` `env`) count as declared.
- Doc paths: a backticked span with a slash and an extension is checked only when one of its parent directories exists here, so paths into other repositories are left alone.
- `--gitleaks` runs `gitleaks detect --no-git --redact` over a private copy of the tracked files (an untracked local `.env` is not a finding) and keeps rule, file and line; asking for it when it is not installed makes the report not ok.

## Verify

```
foundry verify release-gates --strict
TZ=Asia/Kolkata node --test modules/release-gates/test/*.test.mjs
TZ=UTC node --test modules/release-gates/test/*.test.mjs
```

Green: every test passes in both time zones and in any file order; the security invariants (INV-2, 4, 5, 12, 13, 16 to 23 and 25 to 30) fail under their probes.
