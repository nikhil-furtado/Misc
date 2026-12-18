# Provenance: release-gates

Never copied into apps (`files.exclude`).

## Sources

- isw (primary): `scripts/verify-all.sh` (sequential steps, never stop at a failure, one rerun of a failure with `--last-failed`, PASS / PASS-ON-RERUN / FAIL per step in a status text file plus a log per step, exit 0 only when every step passed; the step list became data), `scripts/e2e-db.sh` (read for the per-step database prerequisite only; became the `needs` field, no database code taken), `docs/prd-conformance.md` (the evidence that "Done" claims went unverified: 79 overturned by an adversarial pass; drives the doc-path check)
- nitksaa (primary): `scripts/check-tracked-tree.mjs` (the two fresh-clone checks: tracked paths and their parents through `git check-ignore --no-index --verbose --stdin`, and source files on disk that git does not have; the source-directory list became config)
- picasso (secondary): `src/lib/gates/runner.ts` (seams: the runner header rules and `runOne`: a gate that throws, has no input or is left out is `unavailable` and keeps a blocking suite red; blocking comes from one definition), `tests/unit/architecture.test.ts` (seam: "the repository contains the product": `git ls-files --others --ignored --exclude-standard --directory src scripts` and the untracked-source test; "the decrypt entry points this rule names still exist" as the idea behind the doc-path check)
- harness (reference): `server/brain/validation.ts` (seams `stripAnsi` and `parseTestCounts`: counts generated from runner output instead of typed)
- rolo: not available in this container; not needed by this unit.

## Absorbed candidates

- verify-all-gate
- repo-integrity-check

## Ledger lessons

| Ledger | Class | Where |
|---|---|---|
| L1097 | defect | INV-release-gates-1 (and INV-3: a rerun pass is reported as flaky) |
| L1098 | defect | INV-release-gates-2 (security, probe), INV-4 (security, probe: partial runs and missing shards), INV-12 (security, probe: integrity checks that cannot run) |
| L0389 | design | made a tested invariant: INV-release-gates-8 (shadowing ignore rule) and INV-9 (local-only file); AGENT.md#gotchas line on anchoring rules |
| L0390 | design | made a tested invariant: INV-release-gates-10 (artefacts and personal data) |
| L0391 | defect | INV-release-gates-6 |
| L0392 | defect | INV-release-gates-7 |
| L0393 | defect | INV-release-gates-5 (security, probe) and INV-13 (security, probe: gitleaks delegation) |

INV-14 (generated counts, hand-typed counts flagged) and INV-15 (cheap allow-list workflow; unused entries are findings) are design lessons from the candidate's generalisation and risk notes, mapped to AGENT.md#gotchas; both also have tests ("status.json validates ... counts are parsed from output", "allow entries need a reason ...").

Verification round 1 findings (verdict docs/build/verdicts/release-gates.json) became invariants: exit 0 with runner-reported failures and pipes without pipefail -> INV-release-gates-16; forged or garbled shard records and shards with different step lists -> INV-17; super-linear doc and log patterns and the unbounded read -> INV-18; allow entries that silence secrets -> INV-19 (config refusal) and INV-20 (applyAllow scoping). Minor findings are covered by tests in `test/hardening.test.mjs`, `test/counts.test.mjs` (last summary) and the INV-8 negation row.

Verification round 2 findings became invariants: a JWT longer than the window overlap split at a window edge -> INV-release-gates-21 (built-in rules read whole lines) and INV-22 (custom patterns keep the overlap; a window no larger than its overlap is refused); scope keys (`docs`, `docsExclude`, `maxFileBytes`) silencing the secret scan -> INV-23; line-pinned personal-data entries that cannot tell a new value -> INV-24 (value fingerprint). Minor findings are covered in `test/scope.test.mjs` (globstar runs, pipefail without bash, root config symlink, tree count, code-shaped assignment values) and in the INV-17 test (impossible attempts or exit codes, empty step lists, duplicate ids).

Verification rounds 3 and 4 findings became invariants: the code-shape exception hiding credentials outside program source -> INV-release-gates-25; credential names in any case and quoted -> INV-26; secrets read from the working tree only -> INV-27 (and the index streamed one batch at a time, round 4); secret allow entries pinning their value -> INV-28 (an entry without a fingerprint is named in a note, round 4); keyed fingerprints -> INV-29; values holding quotes, commas or semicolons and literals the pattern cannot close (over 512 characters, a space inside) -> INV-30 (round 4), with code-comment cases added to INV-25 and pass, passphrase and SECRETKEY-style names to INV-26. Round 4's stale smoke pins on a verdict file were deleted, and the build plan's interface sketch is no longer pinned: a call followed by `->` is not a value.

Candidate verification items:
- "self-tests with passing, failing, flaky and unavailable steps" -> `test/gate.test.mjs` "status.json validates against schema/status.schema.json for every kind of step ..." and INV-1 to INV-4.
- "run on example app" -> `test/gate.test.mjs` "run on an example app: package.json scripts become steps, the integrity check is the last step" (a generated app fixture in a temporary git repository; verdict PASS, exit 0).
- "node:test creating temp git repos: shadowed directory, local-only file, secret-shaped string in a markdown file (assert the value is absent from output), missing path reference, env name drift" -> INV-8, INV-9, INV-5, INV-6, INV-11 in `test/integrity.test.mjs`.
- "Smoke: run on this repository and on a clean fixture (exit 0)" -> clean fixture: "smoke: a clean fixture repository exits 0 ..."; this repository: `node modules/release-gates/bin/integrity.mjs --root . --config modules/release-gates/smoke/foundry.integrity.json` is run on a fresh clone (the config is excluded from the copy set; it allows survey and build-report kinds by path and kind, and secrets only by exact path, kind, line and value fingerprint: guard-scanners test fixture and pattern lines that are secret-shaped on purpose). Files rewritten every round (verdicts, reports, the build plan) are never pinned; secret-shaped or personal-data text there is redacted at its source, and the report names any that is left.
- "Run with --json and validate the schema of the output" -> both smoke tests validate against `schema/integrity.schema.json` and `schema/status.schema.json`.

## Ported tests

| Source test | Status | New test title or reason |
|---|---|---|
| picasso `tests/unit/architecture.test.ts` "no source file is excluded from version control" | ported | "[INV-release-gates-8] an unanchored ignore rule that shadows a source directory is found even when its files are tracked" |
| picasso same file "every source file git would keep is one git actually has" | ported | "[INV-release-gates-9] a source file that exists on disk but is not tracked is reported as local-only" |
| picasso same file "3b. the decrypt entry points this rule names still exist" | changed | the idea became the doc-path check: "[INV-release-gates-6] a backticked path in a doc that does not exist is a finding ..." |
| picasso same file "blocksApproval counts an unmeasured blocking gate" | ported | "[INV-release-gates-2] a step that cannot run is unavailable and blocks the release, never a pass" |
| picasso same file "nobody re-derives what blocks an approval by hand" | not portable | a source-grep over that product's UI; here `blocksRelease` is the single exported definition used by `verdictOf` |
| picasso same file import rules 1 to 7b, product boundaries, "the words a person reads" | not portable | architecture and vocabulary rules of one product (domain purity, provider names, credentials, RLS allowlist, copy rules); Foundry enforces import rules in its own gates |
| harness `tests/brain/validation.test.ts` "validation · test-count parsing": jest, vitest, mocha, node:test, tap, pytest, generic | ported | "counts from a jest summary line", "counts from a vitest summary, colour codes and all", "counts from mocha's passing, pending and failing lines", "counts from node:test with the TAP and the spec reporter", "counts from plain TAP and tape output, SKIP lines counted as skipped", "counts from pytest full and quiet summaries; errors count as failures", "generic phrasing is counted and output with no summary gives null" |
| harness same file "cargo test sums every test binary", "go test -v, and package-level fallback" | not portable | Foundry apps run Node and Python suites only; the cargo and go branches were not taken |
| harness same file "countWords ignores markdown punctuation; stripAnsi removes colour codes" | changed | stripAnsi half ported as "stripAnsi removes colour and OSC sequences and leaves text"; countWords is not part of this unit |
| isw `scripts/verify-all.sh` (no test file; behaviour) | new | "[INV-release-gates-1] ...", "[INV-release-gates-3] ...", "a step over its timeout is killed, reported as a failure and retried", "a rerun command replaces the original on the retry ...", "--last-failed reruns only the steps that failed or could not run last time" |
| nitksaa `scripts/check-tracked-tree.mjs` (no test file; behaviour) | new | INV-8 and INV-9 above, written against temporary git repositories |

## Deviations

- The interface sketch's `verify.config.ts` is `gate.config.json` or `gate.config.mjs`: the tool has no dependencies and Node 22 does not load TypeScript without a flag. The sketch's `foundry verify [--only] [--shard]` is the module script `npm run gate` (spec 5.1: modules add npm scripts, not top-level `foundry` commands); inside Foundry, `foundry verify --all` remains the module-verify engine.
- The sketch's `node tools/integrity/check.mjs` is `node bin/integrity.mjs` (`npm run integrity`), with the same flags and the same `{check, path, line, kind, hint}` findings.
- Hand-typed counts are flagged only when a number is followed by a pass word ("143 tests passing", "12/12 checks green"), not for every number before "tests" or "modules", to keep false positives cheap; lines naming `status.txt` are exempt.
- A shell exit of 126 or 127 is read as "could not run" (unavailable). A suite that itself exits 127 for a test failure would be misreported as unavailable; it still blocks the release.
- An integrity check that cannot run exits 4 (environment), not 1, following the CLI exit-code convention; findings take precedence (exit 1).
- git and gitleaks are system executables, not npm or pip packages, so there is no PINS-REQUEST.json; pins.json has no section for binaries (see open issues in the build report).
- Linear-time patterns change three edge cases: a JWT or an assignment name directly after a `-` or `_` run is not a match start; an email local part over 64 characters, a URL user over 256 or password over 512 characters, and an assignment name over 128 characters are not matched. Real secrets and addresses are far shorter.
- status@1 step records gained `firstCounts`, `rerunCounts` and `rerunCommand` (required); `gate merge` refuses records without them, so shard files from before this change must be regenerated.
- Each step's process group is killed when the step exits: a step cannot leave a server running for a later step (start it inside the step that needs it).
- The secret rules read every tracked text file, code included, so in program source files (by extension) the assignment rule skips a value that is not a closed quoted literal and is a dotted identifier path, a call, a regex literal or the tail after a string, and a whole-value `{name}` format field. Docs and config files never get the exception (round 3 had applied it to every file and to any value with a parenthesis or a slug, which hid real passwords). An unquoted credential in a code comment that is shaped like a call is missed; a quoted one is found.
- Credential names are judged by their words (any case, `_ . -` and camelCase): one ends in secret, token, password, passwd or passphrase, starts with secret, token or password but not a plural (`SECRETKEY`), is `pass`, or is `key` after api, private, access, secret, signing or encryption. Plural names (`tokens`, `AUTH_SIGNING_SECRETS`), `TOKENS_MODULE`-style names and `PWD` are not credential names; a value that is a `process.env.NAME`-style reference or a `[redacted:..]` marker is not a value, in any file.
- The scan reads the index (`git ls-files -s`, `git cat-file --batch`) and the working copy, scanning both when they differ; gitleaks still reads the working copy of the tracked files.
- Binary files are those with a NUL in their first 8000 bytes (git's test), except known text extensions and names (`.md`, `.json`, code, `.env*`, ...), which are always read; binaries get no secret scan (as gitleaks). A text file over 64 MB (`SECRET_SCAN_CAP`) is not read but reported as `secret:unscanned`, which no allow entry covers.
- Allow entries may carry a `fingerprint`: 16 hex characters of an HMAC-SHA-256 over every value on the line, keyed with `fingerprintKey` (default: a fixed key, which does not protect a low-entropy value from a report reader who guesses). Secret findings print theirs only with `--secret-fingerprints`, so default output stays rule, file and line. Entries without one behave as before.
- When bash is absent, shell steps run under `/bin/sh -o pipefail` if that sh accepts it (probed once); dash does not, and then a runner's own failure summary is the remaining guard.
- `globToRegExp` collapses runs of globstars (`**/**/`, `***`). Globstars separated by literals (`**/a/**/b`) still compile to one optional group each: polynomial in the path length, and globs come from the repository's own config.
- An unquoted assignment value runs to whitespace only in env-style files (`.env*`, properties, ini, cfg, conf, YAML, TOML, shell). In docs, JSON and code it still ends at a quote, because there a quote usually opens a string inside a call or quoted code (`ENV('NAME', ...)`, `"x = os.environ[\"K\"]"`): an unquoted value with a quote in a doc or a code comment is read only up to the quote. A call followed by `->` is an interface sketch in any file and is not a value; a credential written as `name: Ab(cd...) -> x` would be missed.
