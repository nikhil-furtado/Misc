# Provenance: core-observability

Never copied into apps (`files.exclude`).

## Sources

- picasso (primary): `src/lib/observability/logger.ts` (JSON-line records, scoped children, redaction at emit, swappable sink, LOG_LEVEL), `src/lib/observability/redaction.ts` (structural walker, counted redactions, word-based key detection that leaves `*_key` data fields readable), `src/lib/crypto/redaction.ts` (ordered detector table, labelled credentials keeping the label, idempotent `[redacted:Nchars]` placeholder), `src/lib/observability/trace.ts` (read for the redaction boundary only; spans are not taken). Tests read: `tests/unit/security/redaction.test.ts`, `tests/unit/platform/observability.test.ts`.
- gmblr (secondary): `server.mjs` (log hygiene: only `error.name` for uncaught and unhandled errors, request line on finish without query or body, SIGTERM `server.close` with a 10 s forced exit). No tests in the repository for these seams.
- harness (secondary): `server/redact.ts` (learned-secret registry by value, personal-detail mode for reports, Basic/Key prose guard), `server/problems.ts` (bounded problem ring of warn/error lines with repeat counts). Tests read: `tests/runtime/diagnostics.test.ts`, `tests/runtime/security-small-fixes.test.ts`.
- rolo: not available in this container; not needed by this unit.

## Absorbed candidates

- structured-logging
- secret-redaction

## Ledger lessons

| Ledger | Class | Where |
|---|---|---|
| L0998 | defect | INV-core-observability-1 (security, probe on the logger's redaction call), INV-core-observability-12 (a throwing redactor never lets the raw value through) |
| L0999 | design | INV-core-observability-10 (made a tested invariant with a probe: summary-mode errors and fatal handlers log name/code/reference only) and the AGENT.md gotcha on error messages |
| L1000 | design | INV-core-observability-2 (learned values, probe) and INV-core-observability-16 -> AGENT.md#gotchas (learn secrets at boot) |
| L1001 | design | INV-core-observability-3 (idempotence across detectors and passes, probe on the placeholder pass-through) |

Lessons not from the ledger, found while porting: INV-4 (subtree under a credential name), INV-5 (Error cause, Map/Set, cycles), INV-6 (registry bounds), INV-7 (linear-time detectors; two source regexes were super-linear), INV-8 (redact before truncate), INV-9 (caller fields cannot overwrite record keys), INV-11 (logging never throws), INV-13 (no query string in request lines), INV-14 (drain), INV-15 (label kept, value gone), INV-19 (a labelled value is judged by the whole name and taken whole: suffixes, quotes, escapes, several words; found in verify round 2). Design INV-17 (high-entropy ids may be redacted) and INV-18 (edge runtimes need a sink) map to AGENT.md#gotchas.

Candidate verification items: "tsc --noEmit" -> the tsc command in AGENT.md Verify; "secrets in message, fields, nested objects and Error causes never reach the sink" -> INV-1 in `test/logger.test.ts`; "SIGTERM to an http server with an in-flight request and asserts drain" -> the two child-process smokes in `test/server.test.ts` (INV-14); "table-driven leak tests for each shape, nested Error.cause, Map/Set, circular refs" -> the label table (INV-15) and shape rows in `test/redact.test.ts`, INV-5 in `test/walk.test.ts`; "ReDoS guard test passes on adversarial input" -> INV-7 in `test/redos.test.ts`.

## Ported tests

| Source test | Status | New test title or reason |
|---|---|---|
| picasso `tests/unit/security/redaction.test.ts`: leaves no plaintext credential anywhere in a provider 500 payload | ported | a provider 500 echoing its request headers leaves no credential anywhere, and the layer counts it |
| picasso `redaction.test.ts`: keeps the payload diagnosable | ported | status, method, url and shape stay readable |
| picasso `redaction.test.ts`: redacts any value under a credential-shaped key | ported | any value under a credential name is replaced whole, numbers included, with its length |
| picasso `redaction.test.ts`: strips an Error message and stack | changed | [INV-core-observability-5] an Error's message, stack, own properties and its whole cause chain are walked, AggregateError members too |
| picasso `redaction.test.ts`: records how many substitutions it made | ported | zero redactions is a claim: clean input reports zero, a credential reports more |
| picasso `redaction.test.ts`: is idempotent (payload twice; across detectors and passes) | merged | [INV-core-observability-3] is idempotent across detectors and across passes: a second pass changes nothing and counts nothing |
| picasso `redaction.test.ts`: survives a circular object | changed | [INV-core-observability-5] a cycle becomes [circular] without throwing; a shared but acyclic reference is walked twice, not mislabelled |
| picasso `redaction.test.ts`: does not shred ordinary prose, timestamps or identifiers; leaves an entity id, a timestamp and a storage key readable | merged | ordinary prose, timestamps, UUIDs and storage paths are not shredded |
| picasso `redaction.test.ts`: redacts a credential in each labelled form (table) | ported | [INV-core-observability-15] Bearer, Basic, query, URL-password and labelled credentials lose their value and keep their label |
| picasso `redaction.test.ts`: strips a credential from a nested provider error dump | ported | strips a credential from a nested provider error dump |
| picasso `redaction.test.ts`: treats a credential name as a credential; leaves key-named columns alone | ported | credential names are credentials / ordinary key-named and id-named data fields are not |
| picasso `redaction.test.ts`: audited publication before/after readable; a real change is not no change | changed | two different values of equal length under a data key stay distinguishable (audit diffs keep the change); the audit diff itself belongs to the audit unit |
| picasso `redaction.test.ts`: does not empty a subtree under *_key; still empties under a credential name | merged | [INV-core-observability-4] everything beneath a credential name is a credential; a *_key data field is not, and its subtree stays readable |
| picasso `redaction.test.ts`: still catches a credential under an innocent name | ported | a real key under an innocent name is still caught by its shape |
| picasso `tests/unit/platform/observability.test.ts`: withSpan rows, span ring, per-provider health, OTLP export | not portable | spans, the span ring, provider health and OTLP export are tracing, not logging; they belong to a later observability unit |
| picasso `observability.test.ts`: the redaction boundary (strips attribute, counts, provider error message, zero is a claim) | changed | [INV-core-observability-1] secrets in the message, fields, nested objects and Error causes never reach the sink; zero redactions is a claim |
| picasso `observability.test.ts`: redactValue survives a value that cannot be walked | changed | a getter that throws costs only its own entry; a revoked proxy, functions, symbols, bigint, dates, binary and non-finite numbers do not throw |
| picasso `observability.test.ts`: emits one record per line; redacts fields and counts | merged | emits one flat JSON-safe record with ts, level, service and msg, and counts redactions only when there were some |
| picasso `observability.test.ts`: binds scope and fields through a child logger | ported | child loggers join scopes with a dot and merge bound fields under each call's fields |
| harness `tests/runtime/diagnostics.test.ts`: redaction removes known keys and key-shaped strings; personal details in reports | changed | [INV-core-observability-2] a remembered value of no known shape is replaced in text, in nested values, in keys and in its URL-encoded form; personal mode removes emails, non-loopback IPv4 and home-folder user names |
| harness `diagnostics.test.ts`: remembers every secret the store saves or hands out | changed | the env loader takes secret-named variables and passwords inside URLs from a record the caller passes (the secret store is not in this unit) |
| harness `diagnostics.test.ts`: problems count repeats and catch the service's own error lines | ported | keeps warn and error lines, counts repeats, stays bounded, and its report is redacted with personal details removed |
| harness `diagnostics.test.ts`: the report (job, attempts, tokens) and GET /api/diagnostics/report | not portable | the report assembles that product's jobs and HTTP route; this unit offers only the redacted problem list |
| harness `tests/runtime/security-small-fixes.test.ts`: keeps prose that starts with Key or Basic | ported | ordinary prose, timestamps, UUIDs and storage paths are not shredded (Basic/Key prose rows) |
| harness `security-small-fixes.test.ts`: other rows (not redaction) | not applicable | they test that product's other fixes, outside this unit |
| gmblr `server.mjs` (no tests) | new | [INV-core-observability-14] SIGTERM during an in-flight request: the request completes, new connections are refused, the process exits 0 |
| none | new | [INV-core-observability-7] every detector runs in linear time on adversarial input |
| none | new | [INV-core-observability-8] a long string is redacted before it is cut, so a secret straddling the cut never leaves a recognisable half |
| none | new | [INV-core-observability-9] caller fields can never overwrite ts, level, service, msg or the request id: they live under fields |
| none | new | [INV-core-observability-13] a request line carries method, route, status and duration, never a query string or fragment |
| none | new (fix round 1) | [INV-core-observability-7] every detector has hostile seeds, and each runs in linear time on them at ascending sizes |
| none | new (fix round 1) | [INV-core-observability-7] runs of 'eyJ-' (a token start that recurs inside its own run) stay linear, alone and through a logged field |
| none | new (fix round 1) | [INV-core-observability-11] logging never throws into the caller: revoked proxies, throwing traps and getters as err, fields or bindings |
| none | new (fix round 1) | [INV-core-observability-15] a Cookie or Set-Cookie line keeps its cookie names and loses every value |
| none | new (fix round 1) | [INV-core-observability-15] an Authorization value goes whole: a token followed by prose, an unknown scheme, a Digest parameter list |
| none | new (fix round 1) | [INV-core-observability-1] a boxed String, Number or Boolean is walked as its primitive, even with its prototype changed |
| none | new (fix round 1) | [INV-core-observability-14] a shutdown hook that never settles (and holds no handle) cannot end the process with 0: it exits 1 at the drain budget |
| none | new (fix round 2) | [INV-core-observability-19] labelled credentials in text: a suffixed or long name, a quoted value with spaces or punctuation, an escaped JSON key, several words |
| none | new (fix round 2) | [INV-core-observability-19] the same spellings never reach a sink through log.info, in the message or in a non-credential field |
| none | new (fix round 2) | [INV-core-observability-15] a value only partly replaced by a remembered secret loses the rest too |
| none | new (fix round 2) | [INV-core-observability-15] an Authorization or Cookie value past any length keeps nothing |
| none | new (fix round 2) | [INV-core-observability-15] a JSON-escaped private key (a service-account file) loses its whole body |
| none | new (fix round 2) | [INV-core-observability-2] a remembered value holding a quote or a backslash is found JSON-escaped inside JSON text |
| none | new (fix round 2) | a '__proto__' key keeps its entry, and an Error from another realm is flattened as an Error with its cause chain |
| none | new (fix round 2) | a child logger keeps an Error, an array or a '__proto__' binding passed beside its bound fields |
| none | new (fix round 3) | [INV-core-observability-19] extraKeys name text labels too: in a message, a query and a logger built with that redactor |
| none | new (fix round 3) | the OpenPGP armored private key shape is replaced inside prose (and its JSON-escaped form); rows added to INV-3, INV-4, INV-19, the env loader and the ReDoS seeds |
| none | new (fix round 4) | [INV-core-observability-15] an armor past 8 KB, or with a backslash in a header line, loses every body line |
| none | new (fix round 4) | [INV-core-observability-15] a token after a raw backslash (a domain user, a Windows path) goes whole; the shape-table-is-data tests moved to test/shape-table.test.ts (size limit); rows added to INV-1, INV-3 (Set-Cookie attributes, empty logout value), INV-4, INV-19, the env loader (run-together names, PWD/OLDPWD skipped), the shape table and the ReDoS seeds |

## Deviations

- `LOG_STACKS` and `SERVICE_NAME` (named by the candidate) are options (`stacks`, `service`), not environment variables: the foundation layer reads no environment and only `LOG_LEVEL` is owned by this unit. `logLevelFromEnv(env)` and `rememberSecretsFromEnv(env)` take an env record from the caller.
- `redactDeep` returns `JsonValue`, not `T`: the redacted value is a different shape (Errors flattened, Maps to objects), so claiming `T` would lie to the type checker.
- The logger's default redactor flattens errors in summary mode (name, code, status, reason, reference, cause chain, frames-only stack); the full message is available only through `createRedactor({ errors: "full" })`. This follows L0999 rather than the source logger, which logged the message.
- Personal mode is off for logs by default and on only for the problem-ring report (the harness applied it to reports only as well); its placeholders `[email]`, `[ip]` and `[user]` are kept.
- The learned-secret registry, unbounded in the harness, has a minimum length of 8, a maximum of 4096 and a cap of 256 values; beyond the cap `rememberSecret` refuses and returns false instead of evicting, so a secret learned at boot is never silently dropped.
- Bearer and Basic credentials keep the scheme word and lose the value (picasso's pattern replaced the scheme word together with the value).
- The upstream harness Basic/Key prose regex is exponential and picasso's labelled separator is quadratic; both were rewritten (INV-7) and AGENT.md says not to copy them.
- The problem ring is a sink (`teeSink`) rather than a wrapper around the console, because module code writes no console output.
- `./next` imports nothing from `next/*`: it wraps a route handler of any argument list, so it runs on any Fetch-style handler and needs no pin.
- Fix round 1: picasso's `\beyJ` JWT pattern (crypto/redaction.ts) is quadratic on `eyJ-eyJ-...` because `-` is in its class; it starts behind a look-behind here. Its substring field-name rule (observability/redaction.ts) is kept for the unambiguous stems only (`password`, `secret`, `credential`, `cookie`, `sessionid`, ...; `token` at a word's end), so `*_key`, `*_id` and `max_tokens` fields stay readable.
- Fix round 1: text labels are matched as a bounded name ending in a credential word and decided by the field-name rule on the whole name, where the sources anchored on a word boundary before a fixed label (which missed `DB_PASSWORD=` and `"dbPassword":`). An `Authorization:` value is redacted whole up to its line or JSON string end, keeping only a known scheme word.
- Fix round 1: `rememberSecretsFromEnv` takes `*_KEY`, `*_AUTH`, `*_SALT` and `*_PEPPER` names as well as `*_PASS`, `*_PWD` and `*_PAT`: an env variable named like that is treated as secret even when it is public (a site key), which over-redacts that value and never leaks it.
- Fix round 2: a text label is any name of up to 128 characters (the look-behind refuses a start inside a longer run, so a longer name is not a label) and is decided by the whole-name rule, so a bare `token_count: 1234567` line has its value redacted (the field rule already called `token_count` a credential name); `max_tokens`, `*_key` and `*_id` stay readable.
- Fix round 2: an unquoted labelled value takes the rest of its line up to the next `name=`/`name:` pair (at most 4096 characters past its first word), which goes beyond the verdict's "up to whitespace" so that `passphrase=blue monkey river` does not leak its last words; prose after `password:` is redacted with it. An unquoted value also stops at a `"` (or `\"`) that can close a JSON string (followed by `,`, `}`, `]`, `:`, a line end or the text end), because inside JSON text that quote ends the string holding it; a raw value whose own `"` is followed by one of those keeps what follows; quoted values have no such limit.
- Fix round 2: the general labelled detector leaves `Authorization`, `Proxy-Authorization`, `Cookie` and `Set-Cookie` to their own detectors (which redact to the line end), and a value beside an existing placeholder keeps only spacing, closing punctuation or a scheme word unredacted.
- Fix round 2: a Proxy wrapping a String object is written as `[unreadable]` (its internal slot cannot be read through the proxy), not walked as an object; base64 forms of learned values were not added.
- Fix round 3: the abbreviations `pass`, `pwd` and `sid` count before suffix words only (digits, `v<n>`, old, new, prev, previous, next, current, live, test, prod, dev, staging, backup, hash, enc, b64, plain), so `pass_test` is now a credential name while `pass_count` and `boarding_pass_id` stay data. The high-entropy detector no longer starts on the letter of an escape (`\\n`) nor takes the `=` of `=>` or of a `name=value` pair after the token (padding is kept before a blank, quote, punctuation or the end); a URL user part never holds `[`. A random-soup idempotence fuzz (200,000 strings) still finds a few changes on lines holding several `Authorization:`/`Cookie:` headers mixed with other shapes (31, down from 313); no secret leaks in them.
- Fix round 4: the abbreviations (now also `pw`, `pswd`, `pword`) count written as one word whatever the case: after a fixed prefix list (db, admin, root, user, smtp, mail, mysql, pg, postgres, redis, ftp, sftp, ssh, sql, ldap, bind, proxy, app, api, master, sa, session, connect, login, auth), `pwd` after any 0 to 12 letters or digits, or with a suffix word run on (`pwdhash`, `passold`, `sidv2`); `compass`, `bypass`, `passenger`, `passport`, `ssid` and `pwdpolicy` stay data, and a run-together `pass` after an unlisted prefix (`vaultpass`) is data. `github_tokens` and `device_tokens` are credential names; `passes`, `sids` stay data. The env rule takes the same names through the field rule; `PWD` and `OLDPWD` are skipped unless named. OpenPGP armor bodies are bounded at 65536 characters and a header value may hold a backslash not followed by `r` or `n` (a header path segment that starts with `r` or `n` right after a backslash, raw or escaped, still ends the header there). An unquoted labelled value that is empty or starts with a placeholder ends at `; `, so Set-Cookie attributes survive; a bare `sid=<v>; Secure` outside a Cookie header still takes `Secure` into the value.
