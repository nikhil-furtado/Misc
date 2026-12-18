# core-observability

## Use when
Any server code that writes a log line. One JSON line per event (`ts`, `level`, `service`, `msg`, the request's `requestId`/`actorId`/`tenantId`, then `err` and `fields`), redacted at the emit boundary by credential field name, by credential shape and by the value of every secret the app loaded, so a provider error that echoes your headers cannot leak a key. Also: the same redaction engine for error reports, audit diffs and API answers, a problem ring for a pasteable diagnostics report, and process handlers that drain on SIGTERM.
- If you need "log this, safely", use `createServerLogger` (Node) or `createLogger` (edge, tests).
- If you need "scrub this payload before it leaves", use `redactDeep` / `createRedactor`.

## Not for
- Spans, traces, metrics (ops-observability). Error responses, references and request ids themselves (core-errors).
- Audit trails of who changed what (sec-audit-log): it may call `redactDeep` on its diffs, it does not log through here.
- Client-side analytics, or logging in the browser.

## Install
`foundry add core-observability` (requires `core-errors@1`). Env name declared in `src/env.ts` (`envSpec`, data only): `LOG_LEVEL` (optional: debug, info, warn, error; default info); the app reads it and passes the record to `logLevelFromEnv`, this module reads no environment variable.

<!-- foundry:generated:env -->
| Variable | Required | Secret | Dev default | Purpose |
| --- | --- | --- | --- | --- |
| `LOG_LEVEL` | no | no | `debug` | debug, info, warn or error (default info). Read by logLevelFromEnv(env) from the record the app passes; this module never reads the environment itself. |
<!-- /foundry:generated:env -->

## Wire
```ts
const log = createServerLogger({ service: "orders", level: logLevelFromEnv(process.env) }); // "./server"
rememberSecretsFromEnv(process.env);                    // at boot: every secret-named variable, URL passwords too
installProcessHandlers({ logger: log, server });        // "./server": fatal errors by name, SIGTERM drains (10 s)
```
Main entry (pure, no Node builtin; `envSpec` is the env name as data):
- `createLogger({ service, level?, sink?, redact?: Redactor, context?: () => LogContext, now? }): Logger`; `LoggerOptions`, `LogContext`
- `Logger`: `debug|info|warn(msg, fields?: LogFields)`, `error(msg, err?, fields?)` or `error(msg, fields)`, `child({ scope?, ...bound })`, `isLevelEnabled(level)`
- `LogRecord` (what a `LogSink = (record) => void` receives); `LogLevel`, `LOG_LEVELS`; `logLevelFromEnv(env, fallback = "info")`
- Tests: `captureLogs() -> { records, lines(), restore() }`, `setLogSink(sink | null)`, `assertNoLeak(output, secrets)` (raw, JSON, URL, base64 forms; names the index, never the value)
- `createRedactor({ detectors?, extraKeys?, personal?, learned?, errors?: "full" | "summary", stacks?, maxDepth?, maxEntries?, maxStringLength?, maxNodes?, maxChars? }: RedactorOptions): Redactor` with `.text(s)`, `.deep(v): JsonValue`, `.counted(v) -> { value, redactions }`, `.isSensitiveKey(k)`
- `redactText(s, opts?)`, `redactDeep(v, opts?): JsonValue`, `containsCredentialShape(v)`, `isSensitiveKey(key)`
- `DEFAULT_DETECTORS: Detector[]` (`{ name, pattern, keepsLabel?, accept?(secret, label, extra?), pairs?, acceptLabel?(label, extra?), valueEnd?(text, from, label) }`; `extra` is the redactor's `extraKeys` matcher, if any): extend with `[...DEFAULT_DETECTORS, mine]`
- `rememberSecret(value, { label? }): boolean`, `forgetSecret(value)`, `clearSecrets()`, `rememberSecretsFromEnv(env, { names? }): number`, `knownSecretLabels()` (labels and lengths only)
- `createProblemRing({ max = 200 }): ProblemRing` with `.sink`, `.list(sinceIso?): Problem[]`, `.report()`, `.clear()`; `teeSink(...sinks)`
- `requestFields(r: RequestLine)`, `logRequest(logger, { method, route?, path?, status, durationMs })`

`./server` (Node): `stdoutSink`, `createServerLogger(opts)` (stamps core-errors' request context), `installProcessHandlers({ logger, server?, drainMs?, exitOnFatal?, signals?, onShutdown?, proc? }) -> uninstall`, `requestLogMiddleware({ logger })` (Express/Connect). `./next`: `withRequestLog(handler, { logger, route })`, wrapped inside core-errors' `withRequestContext`.

## Gotchas
- Never redact at call sites and never pass `redact` a no-op: the logger redacts every record itself. A redactor that throws yields `msg: "[unloggable]"`, never the raw line. Logging never throws: fields that cannot be listed are written as `"[unreadable]"`; an unknown `level` means `info`.
- Shape matching misses secrets of unknown shape: call `rememberSecretsFromEnv(process.env)` at boot (it takes credential names, `*_PASS`, `*_PWD`, `*_PAT`, `*_KEY`, `*_AUTH`, `*_SALT`, `*_PEPPER`, `*_PW`, each also with rotation or environment suffixes such as `_OLD`, `_2`, `_V2`, `_PROD`, run-together names such as `DBPASS`, `MYSQLPWD`, `PWDHASH`, and URL passwords; never the shell's `PWD`/`OLDPWD`) and `rememberSecret` for every secret read from a vault or database. Values under 8 characters or with a lone surrogate are refused; the registry holds 256. A value is also found percent-encoded (either hex case) and form-encoded.
- `log.error(msg, err)` writes the error's name, code, status, reason, reference and cause chain, never its message: an upstream message can carry a body, a path or a customer. Opt in with `redact: createRedactor({ errors: "full" })` only where messages are your own.
- Placeholders are `[redacted:Nchars]` and redaction is idempotent; a transport that redacts again changes nothing.
- A field name decides only when it says credential (`api_key`, `accessToken`, `password`, `session_id`, `cookie`, and run-together, camel-split or short forms: `sessionid`, `PGPASSWORD`, `clientsecret`, `csrftoken`, `connect.sid`, `DB_PASS`, `privKey`, `passPhrase`, `sessId`, `authkey`, `masterkey`). The short forms `pass`, `pwd`, `pw`, `pswd`, `pword`, `sid` count as the last word or before suffix words only (`DB_PASS_OLD`, `MYSQL_PWD_2`, `dbPwd2`, `pwdHash`), and run together in any case after a known prefix or with a suffix (`dbpass`, `DBPWD2`, `mysqlpwd`, `pwdhash`, `sessionsid`); `pass_count`, `boarding_pass_id`, `compass`, `bypass`, `passport`, `gate_key`, `model_key`, `idempotency_key`, `user_id`, `max_tokens` stay readable (`access_tokens` does not). Add your own words with `extraKeys`: they name fields and text labels (`pan=`, `?mfa_code=`) alike.
- Labels in text are judged by the same whole name, suffixes included (`JWT_SECRET_OLD=`, `DB_PASSWORD_2=`, `token_count:` go; `gate_key=` stays; names over 128 characters are not labels). `:`, `=` and `=>` (Ruby and PHP dumps) separate. A quoted value goes up to its closing quote (escapes honoured, a JSON body inside a JSON string too); an unquoted one goes with the rest of its line up to the next `name=`/`name:` or a `"`, so prose after `password:` is redacted as well.
- An `Authorization:` value is replaced whole up to the line end (a known scheme word such as `Bearer`, `Token` or `Digest` is kept); a `Cookie:`/`Set-Cookie:` line keeps its cookie names and attributes and loses every value.
- Identifiers with a run of 20+ letters and digits (ULID-like) are redacted as high-entropy inside fields. Carry request, actor and tenant ids in the context (written as they are) or use dashed UUIDs.
- Caller fields always sit under `fields`; a field called `level` or `requestId` cannot forge the line.
- Request lines: pass the route template (`/orders/:id`); a path is cut at `?` and `#`. Never log headers or bodies.
- Edge runtimes have no stdout: `createLogger` there needs a `sink`. `./server` and `./next` are Node only.
- `exitOnFatal: false` keeps a process alive after an uncaught exception: only for a supervisor that restarts it.
- Keep-alive sockets are swept during the drain, so a SIGTERM exits as soon as in-flight requests finish; set `drainMs` below your platform's kill grace period.
- Do not copy: a `\s*["']?\s*` separator (quadratic on a long run of spaces), `[A-Za-z]?[a-z]+` repeated (exponential), or a `\b` start before a class holding `-` or `.` (`\beyJ[A-Za-z0-9_-]...` restarts inside `eyJ-eyJ-...`: use a look-behind). A new detector needs seeds in the ReDoS test, which fails until it has them.
- One record is bounded: strings are cut (after redaction, read with an 8 KB margin past `maxStringLength`), at most `maxEntries` members of an object, array, Map or Set are read, and `maxChars` (256 K) caps the record's text.

## Verify
```
foundry verify core-observability --strict
TZ=Asia/Kolkata npx vitest run modules/core-observability && TZ=UTC FOUNDRY_TEST_SHUFFLE=7 npx vitest run modules/core-observability
node tools/scanners/guard.mjs modules/core-observability --copy-set --layer foundation --kind lib
npx tsc -p tools/toolchain/tsconfig.root.json --noEmit   # every unit at once
```
Green: the first three exit 0 (verify exits 1 only on runtime checks not installed yet); the drain smoke starts a child Node process on a loopback ephemeral port and it exits. The root typecheck covers every unit, so read it for `modules/core-observability` paths: none may appear (errors in other units fail it too). In an app, `npx tsc --noEmit` over the app covers the copied module.
