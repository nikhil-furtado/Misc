# Changelog

## 0.1.0

- [feat] Secret scanner: provider key shapes, private keys, tokens, credential URLs, password hashes, high-entropy strings, committed env and key files. Reports rule, file and line only.
- [feat] PII scanner: e-mail, phone, local home paths, national ids, card numbers (Luhn) and IBAN (mod 97), committed database files and dumps, CSV with personal columns over three rows.
- [feat] Brand scanner: hostnames, public addresses, chat ids, survey references, and a generated, git-ignored denylist with substring, whole-token, case-sensitive and reference-only modes.
- [feat] Fail-open scanner: literal defaults on secret names (JS, TS, Python), `Math.random` in platform code, dev bypass flags, fixed codes and dummy logins outside the bootstrap module, `NODE_ENV` alone, swallowed errors answered with an empty list.
- [feat] Content guard: denylist, pattern and boundary rules as configuration, allow entries with reasons, packs `money-no-float` and `raw-colour`; every rule must carry a flag and a clean fixture.
- [feat] Copy-set scanner and hygiene rules; `guard.mjs` CLI with exit codes 0, 1, 2, 4 and `--json`; `build-denylist.mjs`; programmatic API in `index.mjs`.
- [test] 20 defect invariants with tests, 1 design lesson, 20 mutation probes; self-scan of the unit; seeded shuffle entry point.
