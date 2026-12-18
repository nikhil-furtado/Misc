# Changelog

## 0.1.7

- [security] An attribute selector with whitespace or a comment inside its matcher or namespace prefix (`[lang | = "en"]`, `[lang |/**/= "en"]`, `[* | lang]`, `[ | lang]`) is malformed, as a browser reads it: the list it sits in is untrusted, so the taught repair plus such an item no longer certifies a failing theme. Any `@namespace` in overrides.css fails the gate closed, like `@import` (INV-12, INV-14).
- [security] `<!--` and `-->` are CDO/CDC tokens: ignored at the top level, kept in a value, which then is no colour and fails closed (INV-12).
- [fix] Nested rules are read in linear time: a declaration is tried only where an ident and `:` start one, and a non-custom one ends at its first `{}` block. Tests pin the three island guards (three compounds, a nested island selector, an untrusted list) and a nested-rule time ladder.

## 0.1.6

- [security] The contrast gate judges every forced-mode island as well as the page root: tokens.css themes a subtree with its own `data-mode` through `[data-theme="<id>"] [data-mode="<m>"]` at (0,2,0), so a root-only repair (`[data-theme="<id>"][data-mode="<m>"]` alone, or `:root { ... !important }`) no longer certifies a theme the islands render below AA. The repair is `[data-theme="<id>"][data-mode="<m>"], [data-theme="<id>"] [data-mode="<m>"]` (INV-12, INV-14).
- [security] A value holding an unmatched `)`, `]` or `}` at any depth, or a top-level `!` other than `!important`, is dropped as a browser drops it; a selector with a type or `*` after another simple selector (but `&`) is untrusted; colour text folds ASCII case only, so U+212A KELVIN SIGN is not `k` (INV-12, INV-14).
- [fix] A selector list of any length is read (no spread into `Math.max`), pinned with 300,000 selectors beside the depth cap.

## 0.1.5

- [security] The contrast gate no longer reads values a browser discards or cannot use: a declaration whose value holds a bad string (one a newline breaks) or a bad `url()` at any depth is dropped, so the theme value stays in play; a comment still separates two tokens (`#1a1/**/c20` is not `#1a1c20`); colours follow CSS Color 4 (the comma form only in `rgb()`/`hsl()` with a comma between every component, an alpha only after `/`, no commas in `oklch()`), and anything else is unreadable and fails closed (INV-12, INV-14).
- [fix] The gate indexes the declarations that surely set the root once per mode, so its time grows linearly with overrides.css. Tests pin the rule that one untrusted selector in a list makes nothing sure, and a parent list's specificity as the most specific of its selectors.

## 0.1.4

- [security] The contrast gate places the theme where tokens.css puts it: in `[data-theme="<id>"][data-mode="<m>"]`, specificity (0,2,0), before overrides.css. An override replaces a theme value only when it surely sets the root outside every @-rule and is `!important` or at least (0,2,0); `:root`, `[data-theme]` or `[data-mode]` alone no longer hide a failing theme value. `--color-<role>` is no longer read as the role (tailwind-theme.css is `@theme inline`), in declarations and in `var()`; its value is still gated as one that may show (INV-12, INV-14).
- [fix] An overrides.css nested deeper than 64 blocks fails the gate with a line that names it instead of an internal stack error. Tests pin the tokenizer's closer matching and newline-ended strings, and a git that fails `ls-files` (INV-12, INV-28).

## 0.1.3

- [security] The contrast gate reads CSS as a browser does: strings, comments, escapes and `url()` are tokens (a brace or comment opener in a string no longer drops or re-scopes declarations), idents, attribute values and property names are unescaped, the `i` flag folds case and `@import` fails closed. `prefers-color-scheme` is no longer read as the mode (the mode is `[data-mode]`); every @-rule may apply in every mode; `&` inside `:not()` and a mode test on an ancestor exclude nothing; `.dark` and `.theme-light` scope their mode. Each role's possible values are gated against every value of its partner, so independent rules are judged together (INV-12).
- [fix] Tests pin doctor's "git cannot answer" branch (git off the PATH, an unreadable .git above the app) and a repair attempt through `~=`/`|=` (INV-28, INV-12).

## 0.1.2

- [security] The contrast gate judges the final cascade conservatively: a mode or theme test inside `:not()`/`:is()`/`:where()`/`:has()` or under any @-rule but a bare `prefers-color-scheme` may apply in every mode, every value a role can take must pass (order, specificity and `!important` cannot hide one), nested rules keep their parent's declarations and an open block is closed (INV-12).
- [security] doctor's secrets scan asks git in a work tree: a tracked env file is scanned whatever .gitignore says; outside git, .gitignore is read as git reads it (directory-only patterns, leading whitespace, negation, anchoring); a checkout without tools/scanners fails `doctor --ci` (INV-18, INV-28).
- [security] A codemod whose module directory holds a symbolic link is refused; the codemod timeout is a parameter, and spawn, worker and SIGKILL are tested (INV-29). `doctor --prod` flags protection switches set off (`AUTH_ENABLED=false`, `REQUIRE_AUTH=0`, ...) (INV-20).
- [fix] upgrade gates contrast whenever it writes overrides.css or a theme copy (a template upgrade included); accept's FND-E030 names the first marker line and the setext case; a detached managed module's remedy is undo then upgrade; tests pin the lone CRLF middle marker, the deleted-in-app conflict, an ejected module's migrations, and run install-skills with cwd and HOME in a scratch directory.

## 0.1.1

- [security] accept sees every conflict marker line, CRLF and half-removed blocks included; a conflict nothing could merge (no git, no base, added on both sides, deleted in the app) is staged as whole-file markers, and a binary one needs `accept --take upstream|app` (INV-8, INV-25).
- [security] An edited overrides.css never enters a plan, a codemod's conflict path included; accept refuses it and gates a cascade change (INV-23).
- [security] Advisories unite the advisories file with the CHANGELOG, and a malformed file fails closed (INV-26, INV-27); doctor's secrets scan skips only ignored env files and `--ci` fails without a scanner (INV-28).
- [security] Release codemods run under Node's permission model and are killed with SIGKILL on timeout (INV-29); removed or renamed migrations are pinned (INV-24).
- [fix] The contrast gate parses `[data-mode]`, `prefers-color-scheme` and `[data-theme]` instead of guessing from substrings (INV-12).
- [fix] Bypass flags `DUMMY_*` and `MOCK_*`, any value but an explicit off counts as on; `fleet status --ci` fails on an unreadable fleet file; `detach --undo` and a detached-module remedy; reads refuse links out of the app; accurate texts for pre-rehearsal FND-E032 and `backport --out`; `install-skills` refuses a relative HOME.

## 0.1.0

- [feat] `foundry status [--ci]`, `outdated`, `diff <id>` and `fleet status`: where each app stands against the local checkout, offline.
- [feat] `foundry upgrade`: managed modules replaced, owned modules merged three-way against `.foundry/base` with `git merge-file`, conflicts staged with `UPGRADE-REPORT.md` and the tree unchanged (exit 3); `--dry-run`, `--propose`, `--security-only`, `--major` with release codemods, `--pins`; themes and template files with proposal patches for edited scaffold files.
- [feat] `foundry accept`, `eject`, `detach` and `backport` (a patch `git apply` accepts at the kit root).
- [feat] `foundry doctor [--ci|--prod [--url]]`: lock integrity, drift, generated set, env, advisories, unused modules, re-implemented capabilities, secrets scan, contrast over the final cascade, and the first-deploy preflight.
- [feat] `foundry install-skills --print|--user`, never implicit.
- [security] Drift refuses upgrades, released migrations are append-only, values and secrets are never printed, development bypasses fail `doctor --prod`, and every mutating command holds an exclusive app lock (INV-1, 2, 3, 5, 17 to 21).
