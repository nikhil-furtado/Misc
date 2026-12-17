# Provenance: guard-scanners

This file names the surveyed repositories and is excluded from every copy set. Nothing else in this directory may name one.

## Sources

- stridez (primary): `ci/content-guard.ts` (188 lines), `ci/denylist.ts` (218 lines), `tests/content-guard.test.ts` (11 tests). Taken: the idea of a denylist content guard that runs before everything else, word and phrase matching so ordinary English does not trip it, an allow list for the file whose purpose is the wall. Not taken: the domain-specific denylist content, the printing of the matched term and an excerpt in the failure message, the directory-prefix allow list, following symbolic links.
- vep (secondary): `scripts/check-model-boundary.mjs` (71 lines). Taken: a boundary scanner that forbids an import or call by path. Not taken: printing the forbidden pattern, a closed extension list that skips unknown file types, a report without line numbers.
- web-dashboard (secondary): `.github/workflows/ci.yml` (80 lines). Taken: the order (guards and secret scan before lint and tests) and the full-history secret scan as a CI job; the scan itself is a working-tree scan here, a history scan remains a CI job.
- Survey inputs read at build time, never copied: the repository index and the secrets report under the survey directory, which feed `build-denylist.mjs` (repository names, product and city names, hostnames).

## Absorbed candidates

- ci-guard-scanners (CI guard scanners: content guard, forbidden patterns, secrets scan, lint rules). Lessons L1052 (run guards first, design: AGENT.md Gotchas and Verify order) and L1053 (a scanner must prove it finds what it guards, INV-guard-scanners-15 and the self-test).

## Ported tests

Every row below is a test of `tests/content-guard.test.ts` (the primary source).

| Source test | Status | New test title or reason |
|---|---|---|
| FR-29: the repository is clean | ported | [INV-guard-scanners-19] the scanner unit passes its own copy-set scan, and a planted violation fails it |
| FR-29: catches an operator brand in an ad creative, naming the asset | ported | a denylist rule catches a listed name in copy and in code, every listed string is found |
| FR-29: catches every operator on the denylist | ported | a denylist rule catches a listed name in copy and in code, every listed string is found |
| FR-29: catches wagering affordances in copy | ported | word and phrase modes do not fire on ordinary words that contain the string |
| FR-29: catches a transactional identifier appearing in code | ported | a pattern rule catches a forbidden identifier in code; files and except globs scope it |
| FR-29: the wagering rules are precise enough not to fire on ordinary English | ported | word and phrase modes do not fire on ordinary words that contain the string |
| FR-29: still catches an actual staking instruction | ported | word and phrase modes do not fire on ordinary words that contain the string |
| FR-29: does not fire on ordinary racing prose | ported | word and phrase modes do not fire on ordinary words that contain the string |
| FR-29: the allowlist covers only files whose purpose is the wall itself | ported | [INV-guard-scanners-11] an allow entry needs a reason and may never cover the whole tree |
| FR-29: the one allowlisted src file is data only, so the exception cannot grow | ported | [INV-guard-scanners-11] an allow entry needs a reason and may never cover the whole tree (an allow entry covers exactly the named file, never its directory) |
| FR-29: reports line and column so the failure is actionable | changed | a finding line number is exact and the secret value is not in the report of a planted generic assignment. Foundry reports the line only: a column adds nothing a line does not, and any position inside the match edges toward echoing it. |

The two other sources have no tests (a script and a workflow). The domain words of the source tests (a regulated-activity vocabulary) are replaced by neutral listed names and phrases; the behaviour under test (whole-word and phrase matching, per-file exceptions, line reporting) is kept.

## Deviations

- The brief's interface sketch names a `guard.config.ts` file and a `foundry-guard run` command. Plain JSON (`guard.config.json`) and `guard.mjs run` are used: a TypeScript config cannot be loaded without a dependency, and a config that is data cannot run code at scan time.
- Raw colour literals (named in the brief summary, not in its deliverables) and money correctness are rule packs of the content guard (`raw-colour`, `money-no-float`), not separate scanner files; each rule has fixtures and runs in the self-test. The sketch's `contract-audit` and `jsx-imports` packs and the `gitleaks.toml` template are not built: no source or acceptance item defines them, and gitleaks is not installed in this environment, so a template could not be run.
- `bin/guard.mjs` is a two-line entry point added to the brief's file list; `index.mjs` is the programmatic surface; `selftest.mjs` runs every rule's fixtures; `AGENT.md`, `lessons.json` and `guard.config.json` are the unit's own docs and data. Tests ship a `test/index.js` that imports every test file, because `node --test <directory>` does not search a directory on Node 22; `FOUNDRY_TEST_SHUFFLE=<n>` imports them in a seeded random order.
- The denylist cannot be built from the survey alone: client names, person names and cities that are not in the index come from the git-ignored `denylist.extra.txt` or the `FOUNDRY_DENYLIST_EXTRA` file. Hosting hostnames are also mined from the other survey notes, not only from the secrets report. The generator drops terms shaped like a secret and prints counts only.
- Strictness beyond the sources: a scan of zero files, a text file over 2,000,000 bytes, an unreadable entry, a symbolic link in a copy set and an unknown command-line option each fail instead of passing quietly; an allow entry may not name a wildcard in its first two path segments; the fail-open scanner also reports `NODE_ENV` used as the only production check and a handler that swallows an error into a 200 with an empty list (warning).
- The fail-open scanner skips test files and non-code files, so a fixture in a test may hold a literal default. The secret, PII and brand scanners do not skip tests; documented example keys and test cards are allowed in test files only, by sha-256.
- Gates: `foundry verify guard-scanners --strict` (through run-heavy) now runs module-verify: every static check passes (C01-C06, C11-C13, C17, C19, C23, C24; C14 not applicable), and the runtime checks C07-C10, C15, C16, C18, C20-C22 and C25 are reported not installed (module-verify-runtime comes later), so the command exits 1 and the status is `verified-partial`. The interim Tier A acceptance also holds (own tests under two time zones, glob form, seeded shuffle, self-scan, eslint, node coverage at 100 percent lines, branches and functions).
- INV-31 names several lexer mechanisms but carries one probe: the manifest schema allows one `probe` object per lesson. Each of the other mechanisms (agreement across readings, brace depth inside `${...}`, a regex after a keyword including `default` and `extends`, an unclosed `/*`, the raw f-string backslash, every divide-or-regex trigger `)`, `]`, `}`, `!`, `++`, `--` and a closed template in one loop, a line comment ending at a lone CR, U+2028 and U+2029, and script-only lexing of `.vue`, `.svelte` and `.astro` files) is pinned by its own input in the INV-31 test, and each was checked by removing it in a scratch copy: the INV-31 test fails every time.
- `index.mjs` exports only the app-facing surface (21 names, each with a signature under Wire in AGENT.md). Internal helpers (walk, rule tables, validators, csvShape, copySet, loadDenylist) are imported from their own files by the tests and are not a stable interface.
- The copy set mirrors `tools/cli/src/fsx.mjs` copySet rather than importing it, so a copied guard keeps working without the CLI; `test/copyset.test.mjs` [INV-guard-scanners-26] compares the two sets on a fixture whenever the CLI sources are present. Where the two must differ, the scanner errs closed: an exclusion holding a glob character, or one that is not a canonical relative path, is `copyset.manifest-invalid` and excludes nothing here, and a `node_modules` directory (which `add` drops) is still reported as `copyset.dependency-dir`, unread.
- The fail-open scanner's comment lexer errs closed where JavaScript is ambiguous: a `/` after `)`, `]`, `}`, `!`, `++` or `--` that could open a regex followed by a member access or an expression end is read both ways, and a character is blanked only where both readings agree, so a comment on such a line can stay visible (more findings, never fewer). Block comments that span lines but do not start their line are not blanked for the same reason, and `://` never opens a line comment (a URL in JSX or template markup text), so `case 1:// note` stays visible. Line numbers count LF and a lone CR (a CR-only file is numbered by its CRs); U+2028 and U+2029 end a JavaScript line comment but are not counted as lines, so a finding after one is reported on its physical line. Markup outside `<script>` is never blanked; JSX text in `.tsx` is still lexed as JavaScript, so a `//` in JSX text can hide the rest of its line (open issue). The `Math.random` rule still applies to the tooling layer (wider than C12's foundation and platform wording) because it fails closed.
- Repository names and hostnames in copy-set paths are reported at line 0 (the path's own line); a tree scan checks content only, because a working tree legitimately holds directories such as the survey index.
