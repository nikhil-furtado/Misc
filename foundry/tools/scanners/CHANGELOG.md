# Changelog

## 0.1.0

- [feat] Secret scanner: provider key shapes, private keys, tokens, credential URLs, password hashes, high-entropy strings, committed env and key files. Reports rule, file and line only.
- [feat] PII scanner: e-mail, phone, local home paths, national ids, card numbers (Luhn) and IBAN (mod 97), committed database files and dumps, CSV with personal columns over three rows.
- [feat] Brand scanner: hostnames, public addresses, chat ids, survey references, and a generated, git-ignored denylist with substring, whole-token, case-sensitive and reference-only modes.
- [feat] Fail-open scanner: literal defaults on secret names (JS, TS, Python), `Math.random` in platform code, dev bypass flags, fixed codes and dummy logins outside the bootstrap module, `NODE_ENV` alone, swallowed errors answered with an empty list.
- [feat] Content guard: denylist, pattern and boundary rules as configuration, allow entries with reasons, packs `money-no-float` and `raw-colour`; every rule must carry a flag and a clean fixture.
- [feat] Copy-set scanner and hygiene rules; `guard.mjs` CLI with exit codes 0, 1, 2, 4 and `--json`; `build-denylist.mjs`; programmatic API in `index.mjs`.
- [test] 24 defect invariants with tests, 1 design lesson, 23 mutation probes; self-scan of the unit with real names; seeded shuffle entry point; 100 percent line and branch coverage.
- [fix] Review round 1: a copy-set scan requires a denylist (built in memory from the survey index when no file exists; `--no-denylist` opts out), a tree scan warns without one; a copy set skips only `.git` and reports build output and dependency directories; `NODE_ENV` assigned to a flag such as `isProduction` is still a lone guard; secret names without an underscore (`APIKEY`, `JWTSECRET`); anchored env regex and binary-searched line numbers keep a 1 MB line under 2 s; unreadable files and directories are tested to fail; an empty secret default is an error; a code file holding NUL bytes is reported; `index.mjs` is reduced to the app-facing surface, each export with a signature in AGENT.md.
