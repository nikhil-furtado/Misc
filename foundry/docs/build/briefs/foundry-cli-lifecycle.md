# Brief: foundry-cli-lifecycle

Foundry CLI lifecycle: status, doctor, sync, upgrade, diff, accept, eject, detach, backport, fleet, install-skills

| field | value |
|---|---|
| layer | tooling |
| kind | tool |
| track | node |
| tier | A |
| wave | 3 |
| cut | core |
| priority | P0 |
| effort | L |
| weight | 0 |
| dest | tools/lifecycle |
| size_budget | {"src_lines": 2500} |
| also_writes | ["advisories/*.json"] |

Summary: How fixes reach apps that already copied a module: managed vs owned install modes, three-way merge from the committed .foundry/base copy, security advisories, back-port patches, fleet status, theme overrides preserved, explicit install-skills with --print first.

## Dependencies (must already be built; read their AGENT.md or README, import only through exports)

- `foundry-cli-apply` -> `tools/apply` (tooling/tool)

## Deliverables

- tools/lifecycle/src/{status,doctor,sync,upgrade,merge,diff,accept,eject,detach,backport,propose,fleet,install-skills,advisories}.mjs
- tools/lifecycle/test/*.test.mjs (fixture app, fixture kit at two versions)
- advisories/*.json offline advisory files generated from CHANGELOG [security] entries (written by the integrator index step)
- Commands: status [--ci], outdated, diff <id>, upgrade <id|--all> [--dry-run|--propose|--security-only|--major], accept, eject, detach, backport <id>, fleet status, doctor [--ci|--prod], install-skills [--print|--user]

## Acceptance (every item must be demonstrably true; run the commands)

- node --test tools/lifecycle/test passes
- Managed module: `upgrade` overwrites cleanly and `doctor` exits non-zero when a managed file hash differs from the lock
- Owned module edited locally and upstream: non-overlapping hunks merge automatically via git merge-file against .foundry/base; overlapping hunks leave markers, write UPGRADE-REPORT.md, exit 3 and leave the tree unchanged
- `upgrade --security-only` applies only [security] patch releases; `status --ci` exits non-zero on an unapplied security advisory or managed drift
- `backport <id>` emits a patch that `git apply` accepts against modules/<id>/ in the kit (paths rewritten)
- `upgrade` never needs the Foundry git history or an absolute Foundry path from the lock: the base lives in the app and Foundry home is FOUNDRY_HOME or the CLI's own location
- theme overrides.css is preserved across upgrades and the contrast gate runs over the final cascade (theme + overrides)
- `install-skills --print` prints exactly what would be written to ~/.claude and writes nothing; without --user it refuses; with --user it writes a skill and a pointer line only
- A [breaking] release ships MIGRATION: text and an optional codemods/<from>-to-<to>.mjs that the CLI runs before the merge

## Notes

- Two install modes: managed (default for auth, sessions, throttling, SSRF, redaction, money, idempotency, migrations, CSRF, headers: customise only through ports, drift fails doctor, sync overwrites) and owned (UI, design, process, templates: edit freely, merged with git merge-file).
- Zones for template-owned files: vendor, scaffold, generated, detached. Edited scaffold files never get overwritten: a proposal patch is written to .foundry/proposals/<id>/.
- Fleet registry lives in ~/.config/foundry/apps.json (local paths only, written by new/add); `fleet status` is offline.
- install-skills must never run implicitly: the build session is not allowed to write ~/.claude. The paste-ready prompt and the root pointer are the zero-context bootstrap; the skill is an opt-in convenience.
- Split seam if it overruns: (a) status, doctor, advisories, fleet, install-skills; (b) sync, upgrade, merge, diff, accept, eject, detach, backport, propose.
- Spec-driven unit: the behaviour is defined by FRAMEWORK-SPEC.md (sections 6, 7.5 and 12.5), not by a surveyed repository. Read those sections first; where a survey sketch below names a command or file that the spec does not, the spec wins.
- install-skills reads the opt-in skill text from tools/entry/skill/SKILL.md (owned by foundry-entry, a later tier): test it against a fixture skill file and treat a missing file as a clear error, not a crash. The skill-frontmatter-parser candidate is in the backlog: install-skills writes a fixed file and needs no frontmatter parsing.

## Sources (read-only repositories under /home/user/<repo>; read at the seam, not whole)


## Absorbed candidates (0)


## Ledger lessons mapped to this unit (0)

Every lesson below must end up as: a test whose title cites its invariant id (defect), a mutation probe (security severity), or a mapped place (design: AGENT.md gotcha, recipe or backlog entry). `class_hint` is a heuristic; you decide.


## Environment variables

Owned by this unit: none
Used (declare `uses_env`, do not own): none
