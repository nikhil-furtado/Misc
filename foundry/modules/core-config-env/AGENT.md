# core-config-env

## Use when
An app needs one typed environment for every installed module, and production must refuse to boot when a variable it needs is missing, a placeholder, a committed development value or too short. Each module declares an `envSpec` (data); the generated env file composes them once and passes the process environment in. The deployment is named by `APP_ENV` (and a platform signal), never by `NODE_ENV` alone.
- If you need "read my module's settings", declare an `envSpec` with the field builders and read `env` from the app's generated env file.
- If you need "a secret from env or a vault, never a default", use `requireSecret` with an ordered list of `SecretSource`s.

## Not for
- Fetching from a vault over the network: no vault client ships. Implement `SecretSource` over a prefetched, allow-listed map.
- Deciding whether auth may be bypassed: auth-bootstrap owns that flag and contributes a `BootHook`.
- Feature flags, per-tenant settings, anything a host edits at run time.

## Install
`foundry add core-config-env` (requires `core-observability@1`). This module reads no environment itself: the app's generated env file passes its record. Its own variables, from `src/env.ts`:

<!-- foundry:generated:env -->
| Variable | Required | Secret | Dev default | Purpose |
| --- | --- | --- | --- | --- |
| `APP_ENV` | no | no | `development` | development, test, staging or production. Unset means local development; any other value is treated as production. NODE_ENV alone never decides. |
| `APP_URL` | yes | no | `http://localhost:3000` | The app's public origin. Required and https in production and staging; the local default applies only outside them. |
| `DATABASE_URL` | yes | yes (min 16) | none | postgres:// or postgresql:// connection URL. Required in production and staging; never defaulted, never logged; a placeholder, committed, user-name or short password inside it is refused in production. |
| `OPENBAO_ADDR` | no | no | none | Optional https address of a vault-style secret store, for an app that supplies its own SecretSource. This module ships no vault client. |
<!-- /foundry:generated:env -->

## Wire
```ts
export const envSpec = { SESSION_SECRET: secret({ required: "production", ephemeralOk: true, doc: "Signs sessions." }) } as const;
const reading = composeEnv(envSpecs, process.env);          // in the app's env file only
assertBoot(reading, process.env, [authBootProblems]);       // at boot: throws EnvError naming variables, never values
const key = requireSecret("SIGNING_KEY", { sources: [envSource(process.env), vault], appEnv: reading.appEnv });
```
Fields (each returns a `FieldSpec`; `required` is `true`, `false` or `"production"`, `doc` is required):
- `str(o)`, `int(o & { min?, max? })`, `bool(o)` (true/1/yes/on, false/0/no/off), `url(o & { https?: true | "production" })`, `enumOf(values, o)`
- `secret(o & { minLength? = 32, ephemeralOk? })`, `postgresUrl(o & { minLength? = 16 })`, `base64Key(o & { bytes })`, `schemaField(parser: { safeParse }, o)`; `APP_ENVS`
- Types: `AppEnv`, `FieldSpec`, `EnvSpec`, `EnvSource` (a record of strings), `EnvValues<S>`
Reading:
- `composeEnv(specs, source?, opts?: EnvOptions): EnvReading` merges specs (a name declared twice differently is an error); no source fails closed
- `defineEnv(spec, opts?) -> { spec, names, read(source): EnvReading }` for one module's spec
- `EnvReading`: `env`, `appEnv`, `problems: EnvProblem[]` (`{ key, severity, message }`), `envProblems: string[]` (errors), `has(integration)`, `status()`, `assert()`
- `EnvOptions`: `{ denylist?, integrations?: { name: [VARS] }, logger?, platformSignals? }`; `DEFAULT_PLATFORM_SIGNALS`, `PlatformSignal` (`{ name, equals? }`)
- `bootProblems(reading, source, hooks: BootHook[]): string[]`, `assertBoot(reading, source, hooks)`; `BootHook = (env, { appEnv, strict }) => readonly string[]` of variable names
- `appEnvOf(source, opts?): AppEnv`, `isProduction(source, opts?): boolean` (production or staging), `assertNotProduction(source, what?, opts?)` throws
- `resolveSecret(name, { policy: "require" | "optional", sources, appEnv, minLength?, ephemeralOk?, denylist?, logger? }) -> { value, from, problems }`, `requireSecret(name, opts): string`
- `SecretSource` (`{ name, read(variable): string | undefined }`), `recordSource(name, record)`, `envSource(env)`, `ephemeralNames(): string[]`
- `isPlaceholder(value)`, `COMMITTED_DEV_VALUES`, `EnvError` (`code: "ENV_REFUSED"`, `lines`), `envSpec` (this module's own variables)

## Gotchas
- One secret name end to end: read each secret under one variable name everywhere (no alias, no fallback name) and declare it in a spec, so `.env.example` lists every variable the app reads.
- The generated env file must pass the source: `composeEnv(envSpecs, process.env)`. Called without one, `envProblems` says so and the reading is strict: `appEnv` is production, no default, no ephemeral secret.
- `APP_ENV` unset means local development; an unknown value or a placeholder is production. Staging refuses exactly as production. `NODE_ENV=production` with no `APP_ENV` is a warning and makes `assertNotProduction` throw.
- A secret never takes a default. `devDefault` on a non-secret applies outside production and staging only.
- A placeholder (`CHANGE_ME_*`, `<...>`, `[...]`, `${...}`, `your_...`, `xxx`, `todo`) counts as unset. In production a short secret or a committed development value refuses boot; outside it, a warning. Add your app's retired values with `denylist` (exact match after folding case and spaces, at any length; a base64 key matches by its bytes in any spelling). A base64 key whose bytes are all one value (all zeros) is a placeholder.
- A `postgresUrl` field's password (userinfo, else a `password=` query parameter; decoded, a bad escape left as written) is judged too: a placeholder, a committed or denylisted word (`postgres`, `root`, `pass` ...), equal to its user name (case folded), under 8 characters, or a `user`@`host` template refuses production. Limits: a word list cannot know every committed password (add yours to `denylist`); only `postgresUrl` fields are judged this way, so a URL read through `resolveSecret` (a vault) or kept in a plain `secret()` (a `REDIS_URL`, an AMQP URL) is judged as a whole string only.
- `ephemeralOk` makes an unset required secret a random per-process value outside production only, warned once by name: sessions signed with it end on restart. Report `ephemeralNames()` in health.
- Every secret read (and a postgres URL's password alone) goes into core-observability's redaction registry before parsing. A secret the registry cannot learn (too short or long for it, or the registry full) is refused in production and staging, unset with a warning elsewhere. Problems and logs name variables, never values (a `schemaField` problem never repeats the parser's message).
- A `SecretSource` that throws refuses resolution; it never falls through to a lower source. A placeholder in a higher source falls through with a warning.
- Values over 65,536 characters are refused before any parser runs. A failing `BootHook` (throw, or not a list) refuses boot. A hook's entry is printed only when it names a variable present in the env it was handed; anything else (a value returned by mistake, upper-case or not, or an unset name) prints as `[not a variable name]` and still refuses.
- A `BootHook` is handed the deployment as decided: `env.APP_ENV` is the reading's `appEnv` (platform signals included, never laxer than the source alone), and the second argument is `{ appEnv, strict }`. Judge `strict` (or `isProduction(env)`), never your own re-read of the raw platform variables. `assertBoot` without a source refuses.
- core-observability's redaction registry holds 256 secrets for the whole process; past that a new production secret is refused with "it is full (256 secrets held)". Remember each secret once at boot, never per request.
- Do not copy: `process.env.X ?? "dev-secret"`, `NODE_ENV !== "production"` as the only gate, a random secret made without a warning, or a secret derived from its name.

## Verify
```
foundry verify core-config-env --strict
TZ=Asia/Kolkata npx vitest run modules/core-config-env && TZ=UTC FOUNDRY_TEST_SHUFFLE=7 npx vitest run modules/core-config-env
node tools/scanners/guard.mjs modules/core-config-env --copy-set --layer foundation --kind lib
foundry env --check     # in an app: exit 0 when .env.example is current, 1 when stale
```
Green: all exit 0 (verify exits 1 only on runtime checks not installed yet). In an app, `foundry env --prod` exits 0 once every variable production needs is set.
