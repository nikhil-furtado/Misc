# Brief: foundry-schemas

Contract schemas, capability vocabulary, alias table and pins seed

| field | value |
|---|---|
| layer | tooling |
| kind | tool |
| track | cross |
| tier | A |
| wave | 0 |
| cut | core |
| priority | P0 |
| effort | L |
| weight | 0 |
| dest | tools/schema |
| size_budget | {"src_lines": 2500} |
| also_writes | ["pins.json", "CLAUDE.md"] |

Summary: JSON Schemas (module, theme, template, recipe, lock, registry), the closed capability vocabulary, aliases.json seeded with the 16 dangling cluster ids, and the single pins.json seeded from the cluster external lists.

## Dependencies (must already be built; read their AGENT.md or README, import only through exports)

- none

## Deliverables

- tools/schema/module.schema.json
- tools/schema/theme.schema.json
- tools/schema/template.schema.json
- tools/schema/recipe.schema.json
- tools/schema/lock.schema.json
- tools/schema/registry.schema.json
- tools/schema/capabilities.json (closed dotted vocabulary, one entry per capability with default provider)
- tools/schema/aliases.json (seeded from docs/synthesis/aliases.seed.json; includes the ui-primitives bundle)
- tools/schema/synonyms.json (search synonyms: login->auth, payments->razorpay/stripe, dark mode->theme-runtime ...)
- pins.json (exact versions for every npm and pip package, seeded from docs/synthesis/EXTERNALS.json; one key per line, sorted)
- tools/schema/errors.json (FND-Exxx catalogue with Fix lines)
- tools/schema/README.md (schema change protocol: additive only after the contract freeze)
- tools/schema/test/*.test.mjs (every schema validates the good fixtures and rejects the bad ones)
- CLAUDE.md (builder protocol for sessions working on Foundry, 12 lines, a copy of FRAMEWORK-SPEC section 11.3)

## Acceptance (every item must be demonstrably true; run the commands)

- node --test tools/schema/test passes
- node -e "for (const f of require('fs').readdirSync('tools/schema').filter(x=>x.endsWith('.schema.json'))) JSON.parse(require('fs').readFileSync('tools/schema/'+f))" exits 0
- Every dangling cluster dependency id listed in docs/synthesis/aliases.seed.json resolves through tools/schema/aliases.json (kit test alias-closure, built by kit-conformance, reads it)
- pins.json contains an exact (no ^ or ~) version for every package named in docs/synthesis/EXTERNALS.json that is an npm or pip dependency; a package with no resolvable exact version is listed in tools/schema/PINS-TODO.md, never guessed

## Notes

- Tier A contract-freeze unit: other units read these schemas as the single source of truth. After the contract freeze (kit-conformance green) schema changes are additive only; a rename is an alias plus a codemod.
- pins.json is pre-seeded here so no unit builder ever writes it. A builder that needs a package not yet pinned writes modules/<id>/PINS-REQUEST.json (name, range, reason); the integrator step merges requests with `foundry pins merge`.
- Also reads sources of: config-env, tokens-core.

## Sources (read-only repositories under /home/user/<repo>; read at the seam, not whole)

- **edubuddy** (reference): [tokens-core ref] `data-theme` single-attribute resolution, status pairs good/warning/serious/critical, `color-scheme` per theme.
  - `/home/user/edubuddy/src/app/globals.css`  [334 lines]
- **evntx** (reference): [tokens-core ref] Structure of the file: tokens on `:root,.theme-light` and `.dark`, shadcn alias block redeclared on every scope, `@theme inline` map, canvas/surface-1..3/ink-1..3/line-1/line-ink/signal(+ink,+wash)/state (mark+wash) roles, viz-1..8, radius…
  - `/home/user/evntx/apps/web/src/app/globals.css`  [752 lines]
  - `/home/user/evntx/docs/DESIGN.md`  [576 lines]
- **getfit** (reference): [tokens-core ref] Layering discipline (raw hex vars, then `@theme inline`), scoped landing token set (`[data-board]`) living beside light and dark, `chart` series and state pairs with documented ratios.
  - `/home/user/getfit/src/app/globals.css`  [955 lines]
- **nitksaa** (reference): [config-env ref] ENV_KEYS test that diffs process.env reads in source against .env.example; absent-means-local convention. | [tokens-core ref] OKLCH authoring with hue-locked neutrals, and every state carrying soft + border + ink variants so badges never invent colours.
  - `/home/user/nitksaa/src/lib/env.ts`  [138 lines]
  - `/home/user/nitksaa/src/app/globals.css`  [219 lines]
- **picasso** (reference): [config-env ref] config/env.ts + problems.ts: EnvReader collects EnvProblem{key,severity,message}, never throws, readEnv(source) is pure, assertEnvValid only at migration/boot, boolean spellings, base64Key
  - `/home/user/picasso/src/lib/config/env.ts`  [316 lines]
  - `/home/user/picasso/src/lib/config/problems.ts`  [189 lines]
- **stridez** (reference): [config-env ref] has.* capability flags and register() startup guard with a test removing each var in turn. | [tokens-core ref] Layered ramps (paper, turf, gold) with going/grade ramps rebuilt in OKLCH monotonic lightness.
  - `/home/user/stridez/src/lib/env.ts`  [88 lines]
  - `/home/user/stridez/src/styles/tokens.css`  [566 lines]
  - `/home/user/stridez/src/styles/globals.css`  [544 lines]

## Absorbed candidates (0)


## Ledger lessons mapped to this unit (0)

Every lesson below must end up as: a test whose title cites its invariant id (defect), a mutation probe (security severity), or a mapped place (design: AGENT.md gotcha, recipe or backlog entry). `class_hint` is a heuristic; you decide.


## Environment variables

Owned by this unit: none
Used (declare `uses_env`, do not own): none
