# guard-scanners

Zero-dependency Node scanners that keep secrets, personal data, project names, fail-open defaults and build junk out of a repository and out of every module copy set. One command, rule + file + line output, exit code for CI.

## Use when

- A tree (an app, a module, a template) must be checked for committed secrets, personal data, real hostnames or chat ids, dev bypasses, `Math.random` in platform code or a secret read with a literal default.
- A module or template is about to be copied into an app: scan exactly what would be copied (`--copy-set`).
- You need project rules as configuration (forbidden strings, forbidden patterns, import boundaries) or a built-in pack (`money-no-float`, `raw-colour`).
- You need the scanners from code: `import { scanSecrets, scanCopySet, runScanners } from "./index.mjs"`.

## Not for

- Finding vulnerabilities in dependencies, SAST of business logic, or runtime secret detection: this reads files, it does not run them.
- Rewriting or redacting findings: it reports, a person fixes.
- Replacing a history scan: it checks the working tree, not old commits.

## Install

Copy the directory as plain source (`tools/scanners`). No packages, Node 22 or newer. The generated `denylist.json` and optional `denylist.extra.txt` are git-ignored on purpose and never copied.

## Wire

```
node tools/scanners/guard.mjs .                        # secrets, pii, brand, failopen over a tree
node tools/scanners/guard.mjs modules/x --copy-set     # what an app would receive
node tools/scanners/guard.mjs . --config guard.json --pack raw-colour
node tools/scanners/build-denylist.mjs                 # build the (ignored) denylist from the survey index
node tools/scanners/guard.mjs --self-test              # every rule flags its fixture and ignores its clean one
```

- Exit codes: 0 clean, 1 findings, 2 usage, 4 environment. `--json` prints `{ok, summary, findings}`; each finding is `{rule, file, line, message, severity}`.
- `guard.json`: `{ "allow": [{rule, path, reason}], "rules": [...], "packs": [...] }`. Rule ids are `area.name` and may not use `secret`, `pii`, `brand`, `failopen`, `scan`, `copyset`, `hygiene`.
- Extra denylist names that no survey file holds (clients, people, cities): one `kind:term` per line in `denylist.extra.txt` (or a file named by `FOUNDRY_DENYLIST_EXTRA`). A bare line is a client.
- Layers: `--layer ui|design` skips the `Math.random` rule; `--kind tool` or a tooling layer allows console output; `--module-id auth-bootstrap` is the one home of dev bypass flags.

From code, `import { ... } from "tools/scanners/index.mjs"` (every export; `opts` keys are all optional unless named):

```
scanCopySet(dir, {denylist, rules, packs, layer, kind, moduleId, allow}) -> {ok, findings, summary}   # names always required
scanSecrets|scanPii|scanBrand|scanFailOpen(root, opts) -> {findings, stats}     # one scanner over a tree
scanContent(root, {rules, packs}, opts) -> {findings, stats}                    # config rules and packs only
runScanners(scanners, {root | files+skipped, allow, allowEmpty, denylist, requireDenylist, layer, kind, moduleId, devBypassHome}) -> {findings, stats}
secretsScanner, piiScanner, brandScanner, failopenScanner                        # {id, prepare?(opts), scan(file, state, opts)}
contentScanner({rules, packs}) -> scanner;  PACK_NAMES: string[]
summarize(findings, stats) -> {files, text, binary, skipped, skippedDirs, scanners, findings, errors, warnings, byRule}
formatText(findings) -> "file:line  rule  message" lines
loadConfig(path) -> {allow, rules, packs}       # validated; throws ScannerError with static text
selfTestAll() / selfTestRules({rules, packs}) -> [{rule, problem}]   # empty list = every rule proves itself
buildDenylist({root, extraFiles}) -> {version, counts, terms}   # in memory, from the survey index; throws when absent
writeDenylist(data, path?) -> void              # refuses a path git would commit
ScannerError                                    # every thrown error; message is static, never file content
```

`denylist` is a path, an object, `false` (deliberately none, an app without a survey) or omitted: every entry point (`scanCopySet`, `scanBrand`, `runScanners` with `brandScanner`, the CLI) then builds it in memory from the survey index merged with the generated file, or uses the file without a survey; a corrupt generated file throws `ScannerError` everywhere. A list with no terms counts as missing. A finding is `{rule, file, line, message, severity}`.

## Gotchas

- Run guards first, they are cheap: make the guard command the first verify step, ahead of tests and builds, so a leaked name or key fails in seconds.
- A scanner must prove it finds what it guards: every rule carries a flag fixture and a clean fixture. A configured rule without both is refused before any scan, and `--self-test` runs them all.
- Output never contains matched text, a denylist term or a pattern. Do not add an excerpt "to help": the report is the leak.
- Fixtures that need a secret-shaped, personal or identifying string build it at test time from segments. Never commit one whole, not even a fake.
- The copy set is exactly what `add` copies (`tools/cli/src/fsx.mjs` copySet): `.git`, `node_modules` and `.verify` are skipped; `PROVENANCE.md`, `PINS-REQUEST.json` and each `files.exclude` entry match as an exact path or a basename, never as a glob. A glob in `files.exclude` is `copyset.manifest-invalid` and hides nothing. If the CLI rule changes, change `copySet` here too (a test compares the two).
- Names in `src`, `docs` or a manifest that does not list `PROVENANCE.md` fail. A name or real hostname used as a file or directory name in a copy set fails too, at line 0.
- A copy-set scan always requires names: `requireDenylist: false` cannot turn that off, an empty or repo-less list counts as missing, and a stale `denylist.json` is merged with the survey build, never preferred to it. Only `--no-denylist` / `denylist: false` opts out.
- An allow entry names one rule, one path (anchored at the scan root: `index.ts` is the root file only) and a reason of at least 8 characters, and never a catch-all or a top-level directory. Findings about the scan itself (`scan.*`, `copyset.*`, `brand.denylist-missing`, `brand.denylist-committed`, anything on `.`) can never be allowed. Prefer fixing the file.
- The fail-open rules read code with comments blanked by a lexer that errs toward not blanking: template and f-string nesting are tracked, a `/` after `)` is read both as a regex and as division, and only what every reading calls a comment is blanked. A line comment ends at a lone CR and at U+2028/U+2029; in `.vue`, `.svelte` and `.astro` files only `<script>` bodies and the Astro `---` fence are lexed. `Math.random` named inside a plain quoted string is not a finding (a call in `${...}` is); a bypass flag in a string still is (`env["X"]` is a read).
- Shell, compose, `.env` and Dockerfile defaults on a secret (`${JWT_SECRET:-dev}`, `ARG JWT_SECRET=dev`, `ENV JWT_SECRET dev`) are `failopen.secret-default`; write `${JWT_SECRET:?}` so an unset value stops the deploy.
- Keep rules linear: a rule `context` may not hold an unbounded `.*` (use `contextOrder` pairs), and repetition inside a pattern is bounded.
- Symbolic links are never followed (an error in a copy set). A scan of zero files, a file over the size cap or an unreadable file fails; use `--allow-empty` only for a deliberately empty tree.
- Short names in the denylist match as whole tokens, two-letter names case-sensitively, ordinary-word names only next to `/`, `\` or `@`. Do not "fix" a miss by widening to substring.
- Never commit `denylist.json`: it names what must not leak, so the writer refuses a path git would commit and a committed copy is a finding.
- Do not copy these defects from older guards: printing the term or an excerpt, directory-prefix allow lists, following links, extension lists that skip unknown file types.

## Verify

```
node tools/scanners/build-denylist.mjs                  # needs the survey index; writes the ignored denylist
node tools/scanners/guard.mjs tools/scanners --config tools/scanners/guard.config.json --require-denylist   # guards first
node tools/scanners/guard.mjs --self-test
node --test tools/scanners/test
```

`guard.config.json` allows brand findings in the one provenance file and nothing else.

Run the tests under `TZ=UTC` and `TZ=Asia/Kolkata`; `FOUNDRY_TEST_SHUFFLE=<n>` imports the test files in a seeded random order. `test/probes.test.mjs` applies every mutation probe to a scratch copy and requires the cited test to fail.
