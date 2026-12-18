# Provenance: core-config-env

Never copied into apps (`files.exclude`).

## Sources

- getfit (primary): `src/lib/link-secret.ts`, `src/server/auth/secret.ts` (secret policy: in production a missing, short or public value is never used; a per-process random key with a boot warning; one secret per purpose). Tests read: `src/lib/link-secret.test.ts`.
- picasso (primary): `src/lib/config/env.ts`, `src/lib/config/problems.ts` (a pure reader over an injected source that collects `{ key, severity, message }` and never throws, boolean spellings, base64 key length measured not echoed, a blank value is unset, development warnings become errors in production). Tests read: `tests/unit/platform/env.test.ts`.
- nitksaa (secondary): `src/lib/env.ts` (absent means local; one schema of names). Tests read: `tests/unit/config/env-example.test.ts` (the example file covers every variable read).
- stridez (secondary): `src/lib/env.ts` (`has.*` flags for optional integrations, a production startup guard). Tests read: `tests/deployment/startup.test.ts`.
- web-dashboard (secondary): `src/openbao.js` (read for the precedence env, then vault, then stored value, and the https-only vault address; the AppRole client itself is not taken). Tests read: the OpenBao and credential-precedence cases in `scripts/smoke-test.js`.

## Absorbed candidates

- config-env
- secret-resolver

## Ledger lessons

| Ledger | Class | Where |
|---|---|---|
| L1010 | design | INV-core-config-env-15 -> AGENT.md#gotchas (one secret name end to end), backed by INV-core-config-env-13 (every variable read is declared in module.json env, so the generated `.env.example` covers it) |
| L1011 | defect | INV-core-config-env-3 (absent APP_ENV means local; anything unreadable is production; probe) and INV-core-config-env-2 (a secret never takes a default; probe) |
| L1014 | defect | INV-core-config-env-5 (ephemeral secret only outside production, only where declared, warned once by name; probe), `ephemeralNames()` for health |
| L1015 | defect | INV-core-config-env-1 (missing, placeholder, short or committed secret refuses production boot; probe) and INV-core-config-env-2 |

Lessons not from the ledger, found while building: INV-4 (no value in any problem or log line), INV-6 (a failing source refuses, never falls through), INV-8 (a boot hook judges the deployment the reading decided; a boot check without a source refuses), INV-16 (a failing boot hook refuses), INV-9 (no source fails closed), INV-10 (value length capped before any parser), INV-11 (every secret read is learned by the redaction registry), INV-12 (a platform signal only raises to production), INV-14 (linear-time judging).

Candidate verification items: "tsc --noEmit" -> the strict typecheck in verify; "each required var removed in turn yields exactly one problem" -> INV-7; "booleans" -> `accepts the shell spellings of a boolean, any case, and names anything else`; "smoke: foundry env:check against example app exits 0 and 1" -> run by hand on a scratch app made from the apply fixture template with this module copied in: `foundry env --check` exits 0 on a fresh app and 1 after `.env.example` is edited; `foundry env --prod` exits 1 with APP_URL and DATABASE_URL unset and 0 once set (recorded in the build report; the generated-file contract is also tested in `test/compose.test.ts`); "precedence order" -> `SecretSource precedence: env over vault over stored over absent`; "short secret in production derives with warning" -> changed: refused in production (INV-1), ephemeral with a warning outside it (INV-5), see Deviations; "retired default rejected" -> `rejects a retired default and a short value in production, ...`; "smoke: against a stub KV v2 server" -> not testable here: no vault client ships (Deviations).

## Ported tests

| Source test | Status | New test title or reason |
|---|---|---|
| getfit `src/lib/link-secret.test.ts`: outside production is the variable when set, else a fixed development value | changed | an unset secret outside production is ephemeral only where declared, and a warning, not a refusal (a fixed development value is never used: L1015) |
| getfit `link-secret.test.ts`: gives the kiosk its own value, never the portal's | not portable | one product's two link purposes; the rule (one name per purpose) is the AGENT.md gotcha INV-15 |
| getfit `link-secret.test.ts`: in production uses a configured value of 32 characters or more | ported | boots when everything production needs is set |
| getfit `link-secret.test.ts`: in production never uses a missing, short or public value, and makes one random key per process | changed | [INV-core-config-env-1] each required secret missing, placeholder, short or a committed value refuses boot and names the variable, never the value; [INV-core-config-env-5] for the random key outside production |
| getfit `link-secret.test.ts`: accepts only long, non-default values as production secrets | merged | rejects a retired default and a short value in production, warns outside it, and names only the variable |
| picasso `tests/unit/platform/env.test.ts`: reads a completely empty environment without throwing | ported | reads an empty environment, and anything that is not a record of strings, without throwing |
| picasso `env.test.ts`: falls back to the documented development defaults | changed | [INV-core-config-env-2] a secret never takes a default: no devDefault for a secret field, and no default at all in production |
| picasso `env.test.ts`: defaults the job driver to inline under test and durable otherwise | not applicable | that product's job driver setting |
| picasso `env.test.ts`: records a bad value, names it, and uses the fallback | merged | bounds integers, matches enums exactly and normalises URLs |
| picasso `env.test.ts`: names the invalid enum value and the alternatives | changed | bounds integers, matches enums exactly and normalises URLs (the alternatives are named, the value is not: INV-4) |
| picasso `env.test.ts`: treats a blank string as unset rather than as a value | ported | treats a blank value as unset, and a placeholder as unset with a warning |
| picasso `env.test.ts`: reports the cross-field case: s3 selected but not configured | changed | reports optional integrations by name and never by value |
| picasso `env.test.ts`: measures a secret rather than echoing it | merged | [INV-core-config-env-4] no problem message and no log line ever contains a value, secret or not |
| picasso `env.test.ts`: measures a wrong-length root key without printing it | ported | checks postgres URLs and base64 key lengths without printing them |
| picasso `env.test.ts`: escalates the development warnings to errors in production | merged | rejects a retired default and a short value in production, warns outside it, and names only the variable |
| picasso `env.test.ts`: names an unset DATABASE_URL in production | merged | [INV-core-config-env-7] each required variable removed in turn yields exactly one problem, naming it |
| picasso `env.test.ts`: accepts local storage in production on a mounted path | not applicable | that product's storage setting |
| picasso `env.test.ts`: clamps an out-of-range integer and says what it measured | changed | bounds integers, matches enums exactly and normalises URLs (out of range is an error, never clamped silently) |
| picasso `env.test.ts`: exposes the live problem list for the settings surface | ported | keeps the generated env file's contract: composeEnv(envSpecs, source) gives env and envProblems |
| picasso `env.test.ts`: is what a script calls when it genuinely cannot run | changed | [INV-core-config-env-16] asks every installed module's hook; a hook that throws or returns no list refuses, and a non-name is never printed |
| nitksaa `tests/unit/config/env-example.test.ts`: names every variable the env schema parses / read straight from process.env | changed | [INV-core-config-env-13] every name in envSpec is declared in module.json env with the same level, secrecy and default (the example file is generated from those declarations by `foundry wire`, checked by `foundry env --check`) |
| nitksaa `env-example.test.ts`: names the specific variables its findings required | not applicable | that product's variable list |
| nitksaa `env-example.test.ts`: ships no working secret, every value is one the schema accepts | changed | refuses the whole committed example file in production: every placeholder is named |
| stridez `tests/deployment/startup.test.ts`: starts when everything production needs is set | ported | boots when everything production needs is set |
| stridez `startup.test.ts`: refuses to start without each variable, and says what breaks | changed | [INV-core-config-env-7] each required variable removed in turn yields exactly one problem, naming it |
| stridez `startup.test.ts`: treats a short secret as no secret at all | merged | [INV-core-config-env-1] each required secret missing, placeholder, short or a committed value refuses boot and names the variable, never the value |
| stridez `startup.test.ts`: lets a preview run on the embedded defaults when asked by name | not portable | a production escape hatch by variable name is a fail-open bypass; staging refuses exactly as production (test: staging refuses exactly as production does) |
| stridez `startup.test.ts`: never fires outside production / not on the edge runtime | changed | [INV-core-config-env-3] an unreadable APP_ENV is production; NODE_ENV alone neither makes nor unmakes production (the reader is pure and runs anywhere) |
| web-dashboard `scripts/smoke-test.js`: credential precedence (platform, then vault, then encrypted store) | ported | SecretSource precedence: env over vault over stored over absent |
| web-dashboard `smoke-test.js`: OpenBao refuses a non-TLS remote address | changed | bounds integers, matches enums exactly and normalises URLs (OPENBAO_ADDR is an https-only url field) |
| web-dashboard `smoke-test.js`: AppRole loads only the selected credentials; caches a read; credentials redacted on read | not portable | no vault client ships in this unit; a driver implements `SecretSource` over a prefetched, allow-listed map, and every value it returns is learned by the redaction registry (secrets test: each found value is remembered for log redaction, labelled by name) |
| web-dashboard `smoke-test.js`: a credential that cannot be decrypted says so instead of reading as absent | changed | [INV-core-config-env-6] a source that fails refuses rather than falling through to a lower, possibly stale, source |
| none | new | [INV-core-config-env-9] without an environment source composeEnv fails closed in every environment |
| none | new | [INV-core-config-env-10] a value longer than the cap is refused before any parser sees it |
| none | new | [INV-core-config-env-11] every secret read is loaded into the log redaction registry, so a later log line cannot carry it |
| none | new | [INV-core-config-env-12] a platform signal raises the environment to production and never lowers it |
| none | new | [INV-core-config-env-14] judging values runs in linear time on hostile input at ascending sizes |
| none | new | [INV-core-config-env-17] a postgres URL whose password is a placeholder or committed value, or a user and host template, refuses by name |
| none | new | [INV-core-config-env-1] a base64 key whose bytes are all one value (all zeros included) is a placeholder and refuses boot |
| none | new | [INV-core-config-env-8] the decided deployment wins over the source's own APP_ENV, an absent one is production, and strict follows it |
| none | new | an ephemeral value is never derived from its name or from a literal |
| none | new | accepts a zod-like schema without depending on zod, and never repeats its message |
| none | new | refuses a name declared twice with different specs, and accepts the same spec twice |

## Deviations

- The brief calls this module "the only reader of process.env"; the foundation layer may not read the environment at all (check C06). The app's generated env file passes the record in: `composeEnv(envSpecs, process.env)`. Called without a source, `composeEnv` fails closed (INV-9) and reads strictly (appEnv production, no default, no ephemeral secret), so nothing reads as a development deployment. The generator in tools/apply currently emits `composeEnv(envSpecs)` with no source, so a generated app reports that problem until the generator passes `process.env` (open issue for the apply unit's owner).
- No `derive` policy: a short or missing secret in production is refused, never replaced by a random key (L1015 and the planet-group finding outrank the getfit policy). Outside production and staging, a required secret declared `ephemeralOk` gets a random per-process value, warned once by name (L1014). Policies are `require` and `optional`.
- No `createVaultSource`, no network I/O, no cache TTL: `SecretSource` is the interface and a vault driver is a later unit. `OPENBAO_ADDR` is declared (https only) because this unit owns the name; its role and secret id variables are left to the driver.
- Staging refuses exactly as production. An APP_ENV value that is not one of the four (a placeholder included) is production. A platform signal (`RAILWAY_ENVIRONMENT_NAME=production` by default) raises to production and never lowers.
- A secret core-observability's redaction registry cannot learn (it refuses values over its own length cap, under its minimum, not well-formed, or past its count cap) is refused rather than accepted unredacted (INV-11); the secret cap of 65,536 characters is otherwise unchanged.
- zod is optional by structure (`schemaField` takes any `{ safeParse }`), so no package is requested (no PINS-REQUEST.json).
- `redactedShape(value)` is not exported: `status()` and `problems` give configured or not and the variable name, never a hint of the value, and the redaction registry is core-observability's.
- Boot warnings are logged through core-observability (`warn("ephemeral secret", { variable, effect })`); boot-guard readiness is another unit's.
- A `BootHook` takes a second argument, `{ appEnv, strict }`, and its `env` carries `APP_ENV` as the reading decided it (the stricter of the reading and the source alone), because a hook that re-reads the raw source misses an app's own platform signals (review round 2).
- A `BootHook`'s entry is printed only when it names a variable present in the env handed to the hook; a name of an unset variable prints as the marker (the boot still refuses), because a value shaped like a name (an upper-case token) must never be printed (review round 3).
- A postgres URL is judged by its decoded password as well as its whole text, and a `user`@`host` template is a placeholder (INV-17, review round 3); outside production and staging these are warnings, so a local URL with a committed password still works.
- Review round 4: the DATABASE_URL password judgement adds short rules beside the word list: a square-bracketed text is a placeholder (for every value, not only passwords), a password equal to its user name (case folded) or under 8 characters refuses production and staging, the password may come from a `password=` query parameter, and a bad percent-escape no longer switches the judgement off (it is left as written). The word list gained the common committed database words. The 8-character floor applies to the database password only; the whole URL keeps its 16-character minimum. A word list still cannot know every committed password (the app's `denylist` covers its own), and only `postgresUrl` fields are judged by their password: a URL from `resolveSecret` or a plain `secret()` (another service's URL) is judged as a whole string (AGENT.md gotcha).
