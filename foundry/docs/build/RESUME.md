# Resuming the Foundry build

Everything needed to continue is in this repository, on branch `claude/happy-hamilton-1wvjsq`. A session, a container or a person can pick the build up from a clean checkout at any time. [PROGRESS.md](PROGRESS.md) is the latest snapshot (refreshed and committed every 30 minutes), [LOG.md](LOG.md) is one line per snapshot.

## Status: PAUSED (2026-12-18 03:45 UTC, at the user's request)

Nothing is running: no builder, verifier or fixer, and the 30-minute loop (`tools/autocheckpoint.sh`) is stopped. **20 of 129 units pass** (Tier A 20/26). Wave 0 to 3 are done; wave 4 has core-config-env and core-money; wave 5 has test-vitest-pglite.

Units in progress when paused:

| Unit | State | Next step on resume |
|---|---|---|
| `agent-docs-kit` (wave 5) | Verify round 2 `fail`: 3 majors (Stop hook fails open when a stamped check cannot load; legacy gemini.md / root progress.md never scanned next to the canonical files; in a Foundry app `foundry add` writes CLAUDE.md first so the rules file is never stamped). Fix round 2 **finished** and its report is committed. Its new `test/snapshots/CLAUDE.md` gives 27 `missing-path` findings in the release-gates integrity smoke: the verifier should judge that. | Verifier, round 3. |
| `db-client` (wave 5) | Verify round 2 `fail`: 1 major (the DL4 boot-guard heuristic: any one accepted file clears every DL4 in the repo; eight plausible app files and an in-file warning switch the edubuddy rule off). Fix round 2 was **stopped part-way**: a small edit in `test/client.test.ts` is committed, the fix itself is not done. | Fixer, round 2 again (from the verdict), then verifier round 3. |
| `design-base-css` (wave 4) | Built (round 1). Verify round 1 `fail`: 3 majors (safe-area helpers in `@layer components` lose to any app rule or Tailwind utility; `data-motion` reduced/static never reaches `<html>`, so smooth page scrolling survives; the 44px coarse-pointer floors are forced on every `<button>`, including Radix/shadcn checkboxes, radios and switches) plus minors in the verdict. | Fixer, round 1. |
| `module-verify-runtime` (wave 6) | Builder round 1 was **stopped part-way**. Partial files are committed under `tools/gates-runtime/` (no report, no verdict). | Builder, round 1 again (it should read and finish or replace the partial files). |
| `db-migrate` (wave 6) | Not started; needs `db-client`. | Builder after db-client passes. |
| `kit-conformance` (wave 7) | Needs every Tier A unit. Tier B waits for it. | |

Extra rounds beyond the plan's 2 fix rounds have been used on guard-scanners, module-verify, pg-sandbox, foundry-cli-lifecycle, release-gates, core-observability, design-tokens-build (11 verify rounds) and core-config-env; the final report lists them.

Prompts for the units were generated with `INSTALLS_ALLOWED=yes node tools/workflows/gen-prompt.mjs <builder|fixer|verifier> <unit> <round> > prompt.txt` (it cuts the agent prompts out of `tools/workflows/foundry-build.js`) and run as background subagents, four at a time. A fixer prompt embeds only the main finding: tell the fixer to read the whole verdict. Pinned test packages used during the build lived in `/tmp` (tailwindcss 4.3.5 and postcss 8.5.35 in `/tmp/fdtb-tw` as `FOUNDRY_TAILWIND_DIR`, jsdom 31.3.0 as `FOUNDRY_JSDOM_DIR`); reinstall the pinned versions into a temp prefix outside the repo in a new container.

The user said yes (2026-12-18) to installing the build's pinned packages on the cloud computer, and asked on 2026-12-18 to take out two lines with work email addresses in `docs/portfolio/cc/platform.md`: done in the pause commit, and the two release-gates smoke allow entries that pinned them are removed. The addresses remain in earlier commits of this public repository.

Integrator decisions still open: root devDependencies for test packages (zod, ioredis, qrcode, express, fast-check, @vitest/coverage-v8, jsdom, tailwindcss, postcss, react, react-dom, @electric-sql/pglite; root tsc shows errors in other units until then), a test-only lightningcss pin, stylelint 18.2.0 pin request (design-base-css), which module owns `createTestDb` (db-client and test-vitest-pglite both export one), ENV-OWNERS.json for db-client's five variables, the core-config-env assertBoot message masking a hook's variable name, `tools/apply` composeEnv wiring, `foundry new` calling agent-docs-kit init, and the secondary/spot naming in design-color-science.

To resume: run the "First five minutes" commands, restart the loop, then launch the "Next step" column above.

In a fresh container: clone the branch to `/home/user/Misc` (the briefs use `/home/user/Misc/foundry`), run `npm ci` in `foundry/`, clone the source repositories read-only to `/home/user/<repo-lowercase>` (`rolo` was not granted on 2026-12-17), restart the loop with `nohup tools/autocheckpoint.sh >/tmp/autocheckpoint.log 2>&1 &`, and continue from the table. `tools/checkpoint.sh` adds the current attribution line and pushes with `push.negotiate` (works from a shallow clone).

**Main already holds the work up to the pause (2026-12-18 04:03 UTC, at the user's request).** The repo had no `main`, so `main` was created as a merge of the repo's default branch `claude/general-session-b55af` (AssetBot only, identical files) and this branch at the pause, with `--allow-unrelated-histories`, and pushed. No other branch was changed. In that main, only the 20 passing units are finished: agent-docs-kit and db-client (failed verify round 2), design-base-css (failed verify round 1) and module-verify-runtime (partial build, no report) are in it unfinished, and the other 105 units are not built. When the build is done, merge this branch into `main` again (ordinary merge, no force) as the instruction below says.

**User instruction (2026-12-17 19:53 UTC): merge to main once done.** When the build finishes and every unit has a verdict, merge `claude/happy-hamilton-1wvjsq` into `main` and push, then report the merge commit. If the branch conflicts with `main`, or the build ends with units failing, ask the user before merging; never force it.

## What this is

A reusable kit built from 25 existing apps: verified copy-in modules, one zero-dependency Node CLI, a design system, 9 app templates and 34 recipes. The authority is [`FRAMEWORK-SPEC.md`](../../FRAMEWORK-SPEC.md). The work list is [`BUILD-PLAN.json`](../../BUILD-PLAN.json): 129 units (Tier A 26, Tier B 86, Tier C 17) in waves 0 to 17. The builder protocol every agent follows is [`CLAUDE.md`](../../CLAUDE.md) at the kit root. Survey and design evidence is under `docs/portfolio/` and `docs/synthesis/`.

## Where state lives

| What | Where | Notes |
|---|---|---|
| Is a unit done? | `docs/build/verdicts/<unit>.json`, field `verdict` | `pass` means done. Written by the independent verifier, last. |
| What the builder claimed | `docs/build/reports/<unit>.json` | Status, commands run, tests, invariants, deviations. |
| What a builder is told | `docs/build/briefs/<unit>.md` | Regenerate with `python3 tools/unit_brief.py <unit>`. |
| Dependency order | `BUILD-PLAN.json` `depends_on` and `wave` | Checked by `python3 tools/check_build_plan.py`. |
| Which workflows were launched | `docs/build/active-workflows.json` | Run ids. They resume only while the transcript directory survives. |
| The unit's code | the unit's `dest` and `also_writes` in the plan | Builders write only there. |

A unit's status is `verified`, `verified-partial` (a gate or service that did not exist yet could not run), `verified-offline` (provider adapters checked against fakes) or `draft`. `verified-partial` is expected for Tier A units until `module-verify` and `module-verify-runtime` exist (waves 2 and 6).

## First five minutes in a fresh session

```bash
git fetch origin claude/happy-hamilton-1wvjsq && git checkout claude/happy-hamilton-1wvjsq
cd foundry
python3 tools/build_status.py          # done / ready / failed-verdict
python3 tools/check_build_plan.py      # expect problems=0
cat docs/build/PROGRESS.md
```

## Relaunching work

Units run through one Workflow script, [`tools/workflows/foundry-build.js`](../../tools/workflows/foundry-build.js): a builder agent, then an independent adversarial verifier, then a fixer for up to 2 rounds with re-verification. The script has no filesystem access, so its arguments carry the unit records. Generate them:

```bash
python3 tools/build_status.py --args foundry-cli-core,guard-scanners          # new units
python3 tools/build_status.py --args foundry-cli-core --skip-build             # unit already built: verify and fix only
```

`--skip-build` adds `skipBuild` and `reports` so a unit that already has `docs/build/reports/<unit>.json` goes straight to a verifier. Use it for every unit that has a report but no `pass` verdict. Without it the builder runs again over the existing files.

Rules for choosing what to launch:

- Launch only units that `build_status.py` lists as ready (all `depends_on` verified). Run one Workflow per 1 to 3 units; each workflow runs at most 2 agents at once, so parallelism comes from several workflows (about 8 at a time on 4 cores).
- A failed verdict means a fix round is owed: relaunch the unit with `--skip-build`; the verifier re-checks, and a fixer runs if it still fails.
- **Tier B (waves 8 to 14) must not start until `kit-conformance` (wave 7) has a `pass` verdict.** Every Tier B unit depends on it. Tier C units start when their own dependencies pass.
- Only the integrator (the top-level session) commits. Builders and verifiers never run git commands that modify the repository.
- If a container restart interrupts workflows and their transcript directory (`~/.claude/projects/*/subagents/workflows/<run_id>`) still exists, relaunch the Workflow with `resumeFromRunId: "<run_id>"` and the same args; finished agent calls replay from cache. If it is gone, use the fresh-container path above.
- The Workflow tool needs the user's opt-in to multi-agent orchestration. The original request had it (ultracode); in a new session ask the user for it, or run the units by hand with the briefs.

## Wave map

| Waves | Units |
|---|---|
| 0 | foundry-schemas |
| 1 | foundry-cli-core, guard-scanners, toolchain-root |
| 2 | foundry-cli-apply, module-verify, pg-sandbox, core-errors, core-ids-utils, design-color-science, design-tokens-contract, release-gates |
| 3 | foundry-cli-lifecycle, core-observability, core-time, ui-scaffold, design-tokens-build |
| 4 | core-config-env, core-money, design-base-css |
| 5 | test-vitest-pglite, db-client, agent-docs-kit |
| 6 | db-migrate, module-verify-runtime |
| 7 | kit-conformance (Tier A exit gate) |
| 8 to 14 | Tier B modules (86), worked examples are `core-config-env`, `db-client`, `ui-scaffold` |
| 11 to 17 | Tier C: templates, recipes, `foundry-entry`, `e2e-generated-apps`, `final-scan-and-docs` |

Five units are stretch (`ops-observability`, `themes-expressive`, `ui-motion-kanban`, `shell-pwa`, `flutter-app-kit`); the rest are core.

## Standing rules

- Branch `claude/happy-hamilton-1wvjsq`. Commit and push there. Do not open a pull request unless the user asks.
- `tools/checkpoint.sh "<message>"` is the only commit path: it scans for credential shapes, refuses staged `node_modules`, adds the attribution lines, commits `foundry/` and pushes with retries.
- A scheduled task (id `trig_01NtLXqvGEujd1MBaJ6KtH2j`, hourly, bound to the original session) is the safety net: it restarts the loop after a container restart, refreshes the snapshot and relaunches interrupted workflows. The scheduler's minimum interval is 1 hour, which is why the 30-minute cadence comes from the in-container loop.
- `tools/autocheckpoint.sh` runs `tools/progress.py` and then `checkpoint.sh` every 30 minutes. It dies with the container; restart it: `nohup tools/autocheckpoint.sh >/tmp/autocheckpoint.log 2>&1 &`.
- Never print or copy a secret value; record path and kind only. Foundry must never reproduce a fail-open default. No brand, repository or person names inside module copy sets (`PROVENANCE.md` is never copied and is the one place sources are named).
- The environment: Node 22, npm 10, Python 3.13, Postgres 16 binaries in `/usr/lib/postgresql/16/bin` (initdb refuses root: use `tools/pg-sandbox` once it exists, `runuser -u postgres` before that), no Chrome in the 2026-12-17 container (browser jobs are verified-partial), no Docker, 4 shared cores. The git proxy allows one clone at a time.

## Carry-forward for the final report to the user

Source repositories were read-only and are untouched. Findings from the survey, paths and kinds only (no values are recorded anywhere in this repo), to be reported with rotation advice:

- `getfit`: a Railway API token and project ids hardcoded in 6 scripts under `scripts/`. Rotate it and purge it from history.
- `web-design`: `inventory.json` holds SSH credentials for 3 hosting sites in plaintext and `server.js` serves it at `GET /api/inventory`; `docker-compose.yml` has hardcoded MySQL and WordPress passwords; `tools/setup_wordpress.py` has a default admin password.
- `planet-group`: a fail-open fallback admin password and session secret in `apps/dashboard/src/lib/auth.ts`, the default password documented in the README. Lead and subscriber stores are committed by design.
- `clinicos`: a fallback production Postgres connection string with a password in `backend/scripts/seed-all-modules.js`; a default superadmin with a known password hash in `backend/migrations/012_superadmin_schema.sql`.
- `stridez`: demo-user plaintext passwords in `src/lib/seed/demo-users.ts` and a development fallback auth secret.
- `picasso`: demo owner password literals in seed and e2e files; webhook signing secrets stored as plaintext jsonb.
- `isw`: `WebhookEndpoint.secret` stored plaintext; the launch checklist documents auth disabled on the live demo.
- `evntx`: committed development keys, labelled dev-only. `assetbot`: chat identifiers in comments and a flagged `cookies` directory. `cohost` and others: hosting project ids and hostnames in docs (identifiers, not credentials).

Per-repo disposition and coverage are in `docs/synthesis/DISPOSITION.md` and `docs/synthesis/COVERAGE.json`.

## Final deliverable

A summary, the per-repo disposition and coverage, the security report above, and everything committed and pushed to the branch with no pull request, then merged into `main` as the user asked on 2026-12-17 (ask first if there are conflicts or failing units). Optionally publish the catalog as an artifact.
