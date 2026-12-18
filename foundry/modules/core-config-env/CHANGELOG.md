# Changelog

## 0.1.0

- [feat] Field builders (`str`, `int`, `bool`, `url`, `enumOf`, `secret`, `postgresUrl`, `base64Key`, `schemaField`) and per-module `envSpec` data; `composeEnv(specs, source)` merges every installed module's spec, refuses a name declared twice differently and reads the record the app passes, collecting problems and never throwing.
- [security] Production and staging refuse boot when a required variable is missing, a placeholder, a committed development value, on the app's denylist or (for a secret) under its minimum length; problems name the variable, never the value. A secret never takes a default.
- [security] `APP_ENV` decides the deployment: unset means local development, any other value is production, a platform signal only raises it, and `NODE_ENV` alone decides nothing (`assertNotProduction` refuses an unset `APP_ENV` beside `NODE_ENV=production`).
- [security] Secret resolution over ordered `SecretSource`s (env, vault-style, stored value) with `require` and `optional` policies; a failing source refuses instead of falling through; every value found is learned by core-observability's redaction registry and never logged.
- [feat] Ephemeral secrets outside production only, for required secrets declared `ephemeralOk`: random from the platform CSPRNG, stable per process, warned once by name, listed by `ephemeralNames()`.
- [feat] `bootProblems` / `assertBoot`: the aggregate boot check asks every installed module's `BootHook`; a hook that throws or returns no list refuses boot.
- [feat] Optional integrations by the variables each needs (`has`, `status`), reported by name only.
- [security] Values over 65,536 characters are refused before any parser runs; placeholder and value checks run in linear time.
- [security] Review fixes: the app's denylist applies at any length and to base64 keys; a secret is learned for redaction before parsing (a postgres URL's password alone too) and one the registry cannot learn is refused in production; `composeEnv` without a source reads strictly (production, no default, no ephemeral secret); `has`/`status` judge undeclared names for placeholders and the cap.
- [security] Round-2 review fixes: a `BootHook` now receives the deployment the reading decided (`env.APP_ENV` and `{ appEnv, strict }`, the stricter of reading and source), so a platform signal cannot let a dev-only flag boot in production, and `bootProblems`/`assertBoot` without a source refuse; `resolveSecret` reads an `appEnv` outside the four as production; a denylisted base64 key is refused in any spelling (decoded bytes compared); a full redaction registry is named in its refusal.
