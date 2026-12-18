# Brief: guard-scanners

Guard scanners: secrets, brand/denylist, fail-open, raw colour, content guard

| field | value |
|---|---|
| layer | tooling |
| kind | tool |
| track | node |
| tier | A |
| wave | 1 |
| cut | core |
| priority | P0 |
| effort | M |
| weight | 1.0 |
| dest | tools/scanners |
| size_budget | {"src_lines": 1500} |
| also_writes | [] |

Summary: Dependency-free scanners shipped to Foundry and to every app: secret shapes (path, line, kind only, never the value), PII, a brand/domain denylist generated from the repo list and secrets-report, fail-open default patterns, raw colour literals, forbidden-pattern content guard, scan over the copy-set only.

## Dependencies (must already be built; read their AGENT.md or README, import only through exports)

- `foundry-schemas` -> `tools/schema` (tooling/tool)

## Deliverables

- tools/scanners/{secrets,pii,brand,failopen,content-guard,copy-set}.mjs and tools/scanners/patterns/*.json
- tools/scanners/build-denylist.mjs (generates denylist.json from the 25 repo names, client/product/city names and hostnames found in docs/portfolio/_index/secrets-report.md; the generated file is gitignored in apps and never contains secret values)
- tools/scanners/test/*.test.mjs with planted fake secrets built at test time (never committed)

## Acceptance (every item must be demonstrably true; run the commands)

- node --test tools/scanners/test passes
- Scanner output contains rule id, file and line only; a planted fake key never appears in stdout, stderr or the JSON report (assert)
- A planted `process.env.X ?? "literal"` on a name matching SECRET|PASSWORD|TOKEN|KEY|HASH, a `Math.random` in platform code and a dev-bypass flag (AUTH_DISABLED, fixed OTP, dummy login) outside auth-bootstrap are each reported
- Running the scanners over a fixture copy-set containing PROVENANCE.md with repo names passes (provenance is excluded) but fails when the same names appear in src/
- The brand denylist is generated at build time from the repository list and docs/portfolio/_index/secrets-report.md and written to a gitignored file; a committed denylist.json or any real hostname, chat id or person name in the scanner sources fails the scanner's own self-scan
- The PII scan fails a copy-set that contains a committed *.sqlite, *.db or *.dump file, or a CSV whose header row has email, phone or name-shaped columns with more than three data rows

## Notes

- secrets-report.md lists real credential shapes found in the source repos; the scanner encodes the shapes (prefixes, lengths, entropy), not values.
- Fail-open default password lesson (planet-group): a hard-coded fallback admin password and session secret made an unconfigured deploy open. The fail-open scanner and boot refusal (core-config-env) exist so it cannot be reproduced.
- Absorbs candidates: ci-guard-scanners.
- Interface sketches: [ci-guard-scanners] npm run guard -- run [--rules guard.config.ts]; rule types: denylist(strings, globs), boundary(from, notImportFrom), pattern(regex, message); gitleaks.toml template; rule packs money-no-float, contract-audit (client calls vs server routes), jsx-imports.
- Lesson L1052 [ci-guard-scanners]: Run guards first, they are cheap.
- Lesson L1053 [ci-guard-scanners]: A scanner must prove it finds what it guards.

## Sources (read-only repositories under /home/user/<repo>; read at the seam, not whole)

- **stridez** (primary): [ci-guard-scanners] content-guard denylist job run before everything else.
  - `/home/user/stridez/ci/content-guard.ts`  [188 lines]
  - `/home/user/stridez/ci/denylist.ts`  [218 lines]
- **vep** (secondary): [ci-guard-scanners] Forbidden-pattern boundary scanner and ci-secrets-scan.
  - `/home/user/vep/scripts/check-model-boundary.mjs`  [71 lines]
- **web-dashboard** (secondary): [ci-guard-scanners] Lint + gitleaks workflow.
  - `/home/user/web-dashboard/.github/workflows/ci.yml`  [80 lines]

## Absorbed candidates (1)

### ci-guard-scanners: CI guard scanners: content guard, forbidden patterns, secrets scan, lint rules  [P1/M]

Repo scanners run first in CI: a denylist content guard (strings that must never ship), a boundary scanner (forbidden import/call patterns by path), gitleaks wiring

**best_of_breed_reason**:
Combined they cover string denylists, architectural boundaries, secrets and money correctness; each is a few hundred lines.

**interface**:
foundry-guard run [--rules guard.config.ts]; rule types: denylist(strings, globs), boundary(from, notImportFrom), pattern(regex, message); gitleaks.toml template; rule packs money-no-float, contract-audit (client calls vs server routes), jsx-imports.

**generalization**:
- Rules as config; fail with file:line and fix hint.
- Self-test: each rule must have a fixture it flags.

**verification**:
- node:test: every rule flags its fixture and ignores clean fixtures; run on example app

**lessons**:
- Run guards first, they are cheap.
- A scanner must prove it finds what it guards.


## Ledger lessons mapped to this unit (2)

Every lesson below must end up as: a test whose title cites its invariant id (defect), a mutation probe (security severity), or a mapped place (design: AGENT.md gotcha, recipe or backlog entry). `class_hint` is a heuristic; you decide.

- L1052 [design] (ci-guard-scanners): Run guards first, they are cheap.
- L1053 [design] (ci-guard-scanners): A scanner must prove it finds what it guards.

## Environment variables

Owned by this unit: none
Used (declare `uses_env`, do not own): none
