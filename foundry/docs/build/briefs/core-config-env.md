# Brief: core-config-env

Typed env config, production boot refusal, secret resolution

| field | value |
|---|---|
| layer | foundation |
| kind | lib |
| track | node |
| tier | A |
| wave | 4 |
| cut | core |
| priority | P0 |
| effort | S |
| weight | 1.5 |
| dest | modules/core-config-env |
| size_budget | {"src_lines": 600} |
| also_writes | [] |

Summary: The only reader of process.env: typed per-module env specs composed into one aggregate, APP_ENV not NODE_ENV, secrets with no defaults, production refuses placeholders and committed-dev values by variable name, never by value.

## Dependencies (must already be built; read their AGENT.md or README, import only through exports)

- `core-observability` -> `modules/core-observability` (foundation/lib)
- `foundry-schemas` -> `tools/schema` (tooling/tool)
- `toolchain-root` -> `tools/toolchain` (tooling/tool)

## Deliverables

- modules/core-config-env/module.json (manifest per tools/schema/module.schema.json: discover block with capabilities from the closed vocabulary, requires, env, tables, routes, lessons with invariant ids, size budget)
- modules/core-config-env/AGENT.md (90 lines or fewer, fixed headings: Use when, Not for, Install, Wire, Gotchas, Verify)
- modules/core-config-env/PROVENANCE.md (sources and absorbed candidate ids, plus a Ported tests table: every test file named in this unit's sources is listed as ported (with the new test title) or not portable (with the reason); excluded from copy-in, never copied into apps)
- modules/core-config-env/CHANGELOG.md ([security] and [breaking] tags drive foundry upgrade)
- modules/core-config-env/src/index.ts (pure public surface: no react or next imports)
- modules/core-config-env/src/{server,next}.ts (framework glue only where framework APIs are needed)
- modules/core-config-env/test/*.test.ts (vitest; test titles cite invariant ids)
- modules/core-config-env/src/env.ts (exports envSpec: typed env names, read only here through core-config-env; feeds the generated .env.example; every name also listed in module.json env)

## Acceptance (every item must be demonstrably true; run the commands)

- foundry verify core-config-env --strict exits 0 once module-verify and module-verify-runtime exist; until then (Tier A bootstrap) accept on strict tsc, the unit's own tests under TZ=Asia/Kolkata and UTC, and guard-scanners over modules/core-config-env. kit-conformance re-runs verify --strict on every Tier A module and sends a failing unit back to its owner
- PROVENANCE.md lists every source test file of this unit as ported or not portable with a reason (check C24); every candidate verification item below maps to a test, a manifest lesson, an AGENT.md gotcha or a recorded not-testable reason
- tsc --noEmit
- vitest: each required var removed in turn yields exactly one problem; booleans
- smoke: foundry env --check against example app exits 0 and 1
- vitest: precedence order (env over stored over absent), a missing, short (under the declared minLength) or placeholder secret REFUSES boot in production and names the variable, a retired default is rejected; outside production an ephemeral random secret is allowed only when the field is declared `ephemeral_ok` and is logged once as ephemeral (never derived from a literal)
- vitest: SecretSource is an interface (read(name) -> value|undefined); a fake vault-style source is merged by precedence with env and a stored-value source and never logged. No vault client ships in this unit
- Every security-severity invariant has a mutation probe in module.json that makes its cited test fail when the guard is removed (check C25)
- Production boot with each required secret missing, placeholder or short refuses and names the variable; no code path derives a credential from a literal
- src line count is within the size budget for effort S

## Notes

- Fail-open default password finding (planet-group): a hard-coded fallback admin password and session secret let a mis-configured production deploy come up open. Required tests: boot in production with each secret missing/placeholder/short refuses and names the variable; no code path derives a credential from a literal.
- auth-bypass flags (AUTH_DISABLED, owned by auth-bootstrap) must refuse boot in production through that module's bootProblems(env)
- Absorbs candidates: config-env, secret-resolver.
- Interface sketches: [config-env] defineEnv(schema) -> {read(source=process.env): {value, problems}, assert(), has, status(), names}; field builders str/int/bool/url/postgresUrl/base64Key/enum/secret({minLength}); required: true|'production'|false; integrations({stripe:['STRIPE_SECRET_KEY',...]}) -> status() || [secret-resolver] resolveSecret(name, {policy:'require'|'derive'|'optional', minLength:32, sources:[env(), vault(), stored()]}); createVaultSource({url, roleId, secretId, mount, allowFields}); redactedShape(value) -> {configured:boolean, hint}; boot warnings via boot-guard-readiness.
- Lesson L1010 [config-env]: Keep ONE secret name end-to-end and test that .env.example covers every env read.
- Lesson L1011 [config-env]: Absent means local: never default a production secret.
- Lesson L1014 [secret-resolver]: A random per-process secret silently invalidates sessions on every restart; warn loudly.
- Lesson L1015 [secret-resolver]: Never fall back to a development default in production.
- Externals (pin each in pins.json, never in the unit): zod (optional)
- Tier A bootstrap: `foundry verify` does not exist yet when this unit is built. Accept on strict tsc, the unit's own tests (TZ=Asia/Kolkata and UTC) and guard-scanners over the unit directory; the unit is verified for real when kit-conformance re-runs `foundry verify --strict` over every Tier A module.
- Interface correction (plan critique): ignore the 'derive' policy and createVaultSource in the secret-resolver sketch below. Policies are require|optional only; there is no derive-with-warning path in production and no network I/O in this foundation unit. An OpenBao/Vault KV driver is in the backlog (needs-human-decision): the SecretSource interface is the extension seam.
- Dev-only flags are not known here: a module that owns one (auth-bootstrap owns AUTH_DISABLED) exports bootProblems(env), and the aggregate boot check calls every installed module's bootProblems. core-config-env therefore refuses boot in production without importing any auth module.
- Env ownership (docs/synthesis/ENV-OWNERS.json): owns APP_ENV, APP_URL, DATABASE_URL, OPENBAO_ADDR.

## Sources (read-only repositories under /home/user/<repo>; read at the seam, not whole)

- **getfit** (primary): [secret-resolver] Secret-resolution policy: in production a missing or <32-char secret becomes a per-process random key with a boot warning (sessions die on restart)
  - `/home/user/getfit/src/lib/link-secret.ts`  [68 lines]
  - `/home/user/getfit/src/server/auth/secret.ts`  [41 lines]
- **picasso** (primary): [config-env] config/env.ts + problems.ts: EnvReader collects EnvProblem{key,severity,message}, never throws, readEnv(source) is pure, assertEnvValid only at migration/boot, boolean spellings, base64Key
  - `/home/user/picasso/src/lib/config/env.ts`  [316 lines]
  - `/home/user/picasso/src/lib/config/problems.ts`  [189 lines]
- **nitksaa** (secondary): [config-env] ENV_KEYS test that diffs process.env reads in source against .env.example; absent-means-local convention.
  - `/home/user/nitksaa/src/lib/env.ts`  [138 lines]
- **stridez** (secondary): [config-env] has.* capability flags and register() startup guard with a test removing each var in turn.
  - `/home/user/stridez/src/lib/env.ts`  [88 lines]
- **web-dashboard** (secondary): [secret-resolver] Credential resolver: AppRole login to an HTTPS-only OpenBao KV v2 mount, per-group field allowlist
  - `/home/user/web-dashboard/src/openbao.js`  [151 lines]

## Absorbed candidates (2)

### config-env: Typed environment configuration and capability map  [P0/M]

A pure, testable env reader that collects problems instead of throwing, exposes capability flags for optional integrations, reports integration status without values, normalises public URLs

**best_of_breed_reason**:
picasso's never-throw collector is the most testable core; nitksaa's drift test and stridez's has.* map are the two features every app needs; assetbot's status registry powers the admin integrations page.

**interface**:
defineEnv(schema) -> {read(source=process.env): {value, problems}, assert(), has, status(), names}; field builders str/int/bool/url/postgresUrl/base64Key/enum/secret({minLength}); required: true|'production'|false; integrations({stripe:['STRIPE_SECRET_KEY',...]}) -> status()

**generalization**:
- Replace the app-specific key list with the schema object; keep the reader pure (source injected).
- Offer an optional zod adapter without making zod a hard dependency.
- Boolean spellings true/1/yes/on and false/0/no/off, anything else is a problem.

**verification**:
- tsc --noEmit
- vitest: each required var removed in turn yields exactly one problem; booleans
- smoke: foundry env:check against example app exits 0 and 1

**lessons**:
- Keep ONE secret name end-to-end and test that .env.example covers every env read.
- Absent means local: never default a production secret.

**external**: ["zod (optional)"]

### secret-resolver: Secret resolution policy and credential resolver  [P1/S]

Layered secret lookup (env, then vault such as OpenBao, then decrypted stored value) with a production policy for missing or short secrets: derive-and-warn or refuse

**best_of_breed_reason**:
getfit's policy encodes the failure semantics (what to do when a secret is missing) that nobody else wrote down; web-dashboard supplies the only vault-backed resolver.

**interface**:
resolveSecret(name, {policy:'require'|'derive'|'optional', minLength:32, sources:[env(), vault(), stored()]}); createVaultSource({url, roleId, secretId, mount, allowFields}); redactedShape(value) -> {configured:boolean, hint}; boot warnings via boot-guard-readiness.

**generalization**:
- Vault source is an interface; OpenBao/HashiCorp implementation is one driver, AWS/GCP secret managers are follow-ups.
- Per-process random derivation logs a warning once per name and marks the name as ephemeral in health.
- Cache TTL and field allowlists are configuration, not literals.

**verification**:
- tsc --noEmit
- vitest: precedence order, short secret in production derives with warning, retired default rejected
- smoke: against a stub KV v2 server

**lessons**:
- A random per-process secret silently invalidates sessions on every restart; warn loudly.
- Never fall back to a development default in production.

**external**: ["env: OPENBAO_ADDR, OPENBAO_ROLE_ID, OPENBAO_SECRET_ID, OPENBAO_MOUNT"]


## Ledger lessons mapped to this unit (4)

Every lesson below must end up as: a test whose title cites its invariant id (defect), a mutation probe (security severity), or a mapped place (design: AGENT.md gotcha, recipe or backlog entry). `class_hint` is a heuristic; you decide.

- L1010 [design] (config-env): Keep ONE secret name end-to-end and test that .env.example covers every env read.
- L1011 [defect] (config-env): Absent means local: never default a production secret.
- L1014 [defect] (secret-resolver): A random per-process secret silently invalidates sessions on every restart; warn loudly.
- L1015 [defect] (secret-resolver): Never fall back to a development default in production.

## Environment variables

Owned by this unit: APP_ENV, APP_URL, DATABASE_URL, OPENBAO_ADDR
Used (declare `uses_env`, do not own): none
Names the sources read (plan): ["APP_ENV", "APP_URL", "DATABASE_URL", "OPENBAO_ADDR"]
