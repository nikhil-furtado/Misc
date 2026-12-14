# harness (Taskmith): platform survey

Lens: platform. Repo: `/home/user/harness` (read only). One line: harness is Taskmith (npm package harness-desktop 0.3.0), a local-first Electron desktop AI workload OS: a TypeScript, Express 5 and node:sqlite core with a pure deterministic scheduler and a React 19 + Pixi UI, and a rich set of reusable security, integration, subprocess, ledger, memory, test-infra and dev-process modules.

## Overview

Repo: `/home/user/harness` (read only). Product name Taskmith; npm package `harness-desktop` v0.3.0, `private: true`. The internal prefix is still "harness" (`HARNESS_*` env vars, `X-Harness-*` headers, appId `dev.harness.desktop`).

Taskmith is a local-first **AI workload operating system** for the desktop. A user describes an outcome. Taskmith plans a task DAG, routes each task across the AI subscriptions the user already has (Claude Code, Codex, Antigravity `agy`, Cursor, Ollama, paid APIs), checks the output, retries and fails over, and explains every decision. It runs as an Electron app that embeds an Express 5 server on a random loopback port; a headless mode exists (`npm run preview`). There are no user accounts and no telemetry (a hard rule).

Size: 1,937 tracked files, about 586k lines of ts/tsx. By area: `server/brain` 74k lines (190 files, pure logic), `server/engine` 47k, `server/report` 37k, `server/site` 26k, `src` 126k (379 files), `shared` 21k, `tests` 220k (676 files, 523 `.test.ts`), `server/adapters` 12k, `server/control` 13k, `server/integrations` 10k, `server/seed` 12k, `docs` 23k (122 files). About 7,554 `it(`/`test(` declarations (README and TESTING.md still say about 930 and about 980).

Why it matters for Foundry: the product domain (AI job routing, creative studio, site builder) is not reusable, but its platform layer is unusually mature: loopback service security, an SSRF-safe network gate, scoped API keys, a hash-chained audit log, a SQLite entity store with migrations, signed webhook delivery, an API platform with OpenAPI and RFC 9457 errors, an MCP client and server, a usage ledger, BM25 memory, test infrastructure with fake services, and a thorough agent-facing dev process (ADRs, change records, constitution files).

## Stack

Resolved from `package-lock.json` (versions are what is installed, not just ranges):

- Runtime: Node >=22.13 using the built-in `node:sqlite` (WAL). No native database dependency.
- Server: Express 5.2.1, zod 3.25.76 (one file imports `zod/v4`), TypeScript 5.9.3 strict with explicit `.ts` import extensions, run by tsx 4.23.15, bundled by esbuild 0.25.12 into `dist-server/index.js`.
- Renderer: React 19.3.0, Vite 6.4.3, pixi.js 8.21.0 (isometric city), `@xterm/xterm` 6, marked 18.0.14, dompurify 3.4.16, lucide-react, about 50 `@fontsource*` families.
- Desktop and packaging: Electron 44.4.5, electron-builder 26.15.3 (fuses: runAsNode false, asar integrity, onlyLoadAppFromAsar), node-pty 1.1.0 (optional), tesseract.js 7.0.0 (optional).
- Documents and media: pptxgenjs 4.0.1, jszip, `@resvg/resvg-wasm` 2.6.2, fontkit 2.0.4, `@jsquash/webp`, pngjs, jpeg-js, qrcode.
- Test and format: `node:test` through `tsx --test`, Playwright 1.56.1, Prettier 3.9.9.
- CI: GitHub Actions. No Docker, no hosted deploy of the app itself.

Hard-coded dependency discipline: many things other projects pull in are written by hand and dependency-free (zip reader in `officeText.ts`, `miniYaml.ts`, BM25 in `search.ts`, PNG synthesiser on `node:zlib`, recurrence parser).

## Architecture

Three layers (the "A.N.T." protocol in `gemini.md`, plus ADR-0001 "code decides, models only write"):

1. `server/brain/*` is pure and deterministic. No I/O; every function takes `now` explicitly and is unit tested (`tests/brain`, 3,218 declarations). Examples: `scheduler.ts` (2,182 lines), `validation.ts` (1,567), `memory.ts` (1,037), `quota.ts`, `failures.ts`, `connectorPolicy.ts`, `skillSafety.ts`, `mcpSafety.ts`.
2. `server/engine/*` holds the side effects (116 files): the Engine, adapters calls, files, ledger, routines, watch, hosting. One Engine per workspace (`demo` simulated, `local` real), each with its own Clock.
3. `shared/` holds the contracts used by both server and renderer: `domain.ts` (3,147 lines, 163 exported types) and `api.ts` (1,710 lines, with the `ROUTES` table).

Tick order (500 ms, `engine/engine.ts`): quota, then DAG, then Opportunity Engine, then Night Shift, then scheduler, then executions, then validation and recovery, then jobs, then derived views.

Runtime shape: Electron main (`electron/main.cjs`) calls `startServer()` from `server/index.ts` on a random loopback port. The renderer reads one snapshot plus an SSE event stream (`StreamHub` in `server/http.ts`, state at most 1 Hz). A second listener on 127.0.0.1:4319 serves only `/mcp` and `/control/v1/*` for outside agents; a third LAN server (default port 47821) serves the phone remote.

Renderer: React 19 with a Pixi "World" city and "Operations" pages, plain hash-route table in `src/lib/routes.ts`, a snapshot store in `src/lib/store.ts`. Docs (`docs/ARCHITECTURE.md`) include a file-ownership table so parallel agents do not collide.

## Data model

Primary store `server/db.ts`: SQLite at `<dataDir>/harness.sqlite`, WAL, `synchronous=NORMAL`, `busy_timeout=5000`. `SCHEMA_VERSION = 8`; forward migrations are an if-chain in `migrate()` (v2 memories, v3 routines, v4 skills, v5 workflows, v6 usage, v7 goals, v8 todos).

- 19 `EntityTable`s: projects, jobs, tasks, providers, reservations, approvals, artifacts, executions, observations, quota_snapshots, reports, milestones, memories, routines, skills, workflows, usage, goals, todos. All share `(workspace, id, ref, status, at, data JSON)` with indexes on ref, at and status.
- `meta (workspace, key, value)`, workspace `"*"` for global keys.
- `events` is append-only `(workspace, seq, id, type, at, job_id, task_id, provider_id, data)`; archived to `<dataDir>/archive/events-local.jsonl` beyond 250,000 events; the demo workspace trims at 60,000 events and 1,200 jobs.
- Writes are queued and flushed in one transaction at most every 250 ms and on shutdown; reads flush first.
- Data dir is created 0700, files 0600 (`privateDir`). Artifact bodies are files under `<dataDir>/artifacts/<ws>/`; logs under `logs/<ws>/<taskId>.log`; run records under `run/<ws>/`.
- Sidecar `<dataDir>/integrations.sqlite` (lazy) with its own append-only `MIGRATIONS` array and `PRAGMA user_version`; refuses a file written by a newer version. Tables `tool_approvals`, `tool_calls`, `api_idempotency`.

Domain vocabulary: Job (planning, queued, active, waiting, needs_you, paused, complete, failed, cancelled), Task (DAG via `dependsOn`, 14 statuses), Provider, Artifact, Approval ("Needs You"), Reservation, Execution, RoutingObservation, MemoryEntry, Routine, Skill, Workflow, ToolPlugin, ApiConnector, Priority P0 to P4. Privacy levels: standard, sensitive, local_only. Cost modes: subscription_only, subscription_preferred, paid_allowed, ask_before_spending. Quota confidence: live, high, estimated, stale, unknown.

## Auth and access model

There is no user login. The security model is "one trusted local user, hostile web pages and hostile model output".

- Door (`server/access.ts`, `security()` in `server/http.ts`): loopback-only Host check (`LOOPBACK_HOSTS`), same-origin check (Vite dev origin trusted only when running from source), a custom CSRF header `X-Harness-Client: desktop` required on every non-GET whatever the path's case, and a per-install access token read from `<dataDir>/access-token` (0600) or `$HARNESS_ACCESS_TOKEN`, matching `/^[A-Za-z0-9_-]{24,256}$/`, compared with `timingSafeEqual`, presented in `X-Harness-Token` or an HttpOnly SameSite=Strict cookie `harness-<port>` that a one-time `/?token=` link sets.
- Response headers: nosniff, `Referrer-Policy: no-referrer`, COOP, and a strict CSP (`default-src 'self'; ... object-src 'none'; frame-ancestors 'none'`); artifact pages get their own CSP and a sandboxed iframe. JSON bodies capped at 256 KB (4 MB skills, 1 MB designs) and zod validated.
- Remote control keys (`server/control/tokens.ts`): `hct_<6 id>_<43 base64url>`, SHA-256 hashed, shown once, with scopes and grants (approve_paid, approve_publish, see_sensitive, edit_files, schedule, accept_memory, pair_phone), caps and expiry; rotation grace 10 minutes, default expiry 90 days, at most 20 keys; legacy `hmcp_` MCP key registered as `tok_legacy`. Limits: per key read 120/min (burst 60), write 30/min (burst 10), public tunnels 60/10, whole install 600/min; ten failed sign-ins in a minute lock out for 60 s doubling to 15 min.
- Audit: hash-chained JSONL, one line per call, `<dataDir>/control/audit-YYYY-MM.jsonl` with head file, gzip of past months, 12-month or 50 MB retention with an anchor.
- Phone remote (`server/remote.ts`): QR pairing with HMAC proof, masked per-device secret, requests signed over method, path, time and body hash within +/-5 min and never accepted twice, at most 10 devices, ntfy push.
- Telegram: the user's own bot, chat linked by a one-time code, private work never named, 60 messages per hour, `/lockdown`.
- Secrets: OS keychain `SecretStore` (Electron `safeStorage`) with in-memory and env fallbacks; `server/redact.ts` remembers every secret it has seen and pattern-matches key shapes; a personal mode also redacts emails, IPs and home-folder usernames.
- Tenancy: only the two-workspace isolation (`?ws=` plus a `workspace` column). No RBAC.

## Integrations

- Provider CLIs: spawned without a shell, prompt on stdin, own process group, `killTree`; `providerEnvironment()` strips `*_API_KEY`, cloud credentials, `ELECTRON_RUN_AS_NODE` and `CLAUDECODE`. Claude Code runs with `--setting-sources user --strict-mcp-config`; Codex quota comes from `codex app-server` JSON-RPC; Antigravity uses `agy` stream-json plus `agy -p /usage`; Claude quota is read from the account usage feed.
- Other adapters: Ollama (127.0.0.1:11434), Anthropic and OpenAI APIs (SSE), Gemini API (Imagen 3 predict, Nano Banana), FreeLLM gateway, fal.ai queue (Seedance, Kling, Veo, Wan, Luma Ray 2, Minimax Hailuo), ComfyUI, Veo and Sora via `engine/videogen.ts`.
- `NetGate` (`server/net/gate.ts`, 931 lines, `cidr.ts`): the SSRF-safe outbound door (see module notes). `control/ssrf.ts` is a smaller variant.
- API connectors (`server/integrations/connectors/*`, `brain/connectorPolicy.ts`, `seed/connectorTemplates.ts`): WordPress REST, Shopify Admin GraphQL, Shopify app, Google Analytics, Google Ads, Meta Ads, YouTube; auth kinds none, bearer, basic, header, query, `oauth2_cc`, `oauth2_refresh`; GET and HEAD only by default.
- MCP client hub (`server/integrations/mcp/*`) and MCP server plus REST mirror (`server/mcp.ts`, `server/control/*`).
- API platform (`server/integrations/api/*`): operation registry, OpenAPI 3.1 with golden file, RFC 9457 problems `urn:harness:problem:*`, `Idempotency-Key`, `RateLimit-Policy`, `RateLimit`, `Retry-After`.
- Outbound push: Standard Webhooks signing or Hermes V2 HMAC, on-disk queue, retry ladder 5 s, 30 s, 5 min, 30 min, 2 h with jitter, circuit breaker (5 failures, 10 min), 20 pushes a minute cap.
- Hermes agent link, Hindsight (vectorize.io) memory bank (optional, 6 s bound, standard privacy only), Vercel (REST v13) and Railway publish, picture sources (Wikipedia, Commons, Wikidata, Openverse, Simple Icons, optional Google PSE or Pexels), Telegram API, ntfy.sh, GitHub (skill install).

## Background work

No external queue or cron. Everything runs inside the single Node process:

- 500 ms engine tick (`engine/engine.ts`) with an injectable Clock.
- Routines (`engine/routines.ts`, `brain/recurrence.ts`): natural-language schedules, at most 50, "runs once when back, never a burst".
- Watched folders (`engine/watch.ts`): polled every 30 s, each file handled once by content hash, taken only after it stops changing, at most 5 per look, 20 MB each.
- Goals (`engine/goals.ts`) with budget gates and an auto-job cap.
- Night Shift (`brain/nightshift.ts`, `engine/nightshift.ts`) for P3 and P4 unattended work, plus Electron `powerSaveBlocker`.
- Housekeeping every 60 s (`engine/housekeeping.ts`); provider quota polling every 5 min; morning summary; daily review and prompt cycle (evidence-gated).
- Process sweep after a crash (`engine/processes.ts`, run records in `<dataDir>/run/<ws>/`).
- Restart recovery (`engine/recovery.ts`): read-only tasks become `retry_pending`; edit tasks become `waiting_user` with an `interrupted` approval.
- Outbound push queue with retry ladder (`control/pushQueue.ts`).
- Background-AI budget gate (`engine/bgBudget.ts`) and the usage ledger bound unattended spend.

## AI and LLM usage

AI is the product, but the design rule is that code decides and models only write.

- Deterministic scheduler: signed ranking factors, wait as a first-class decision, reservations, aging and deadline pressure, hard constraints (privacy, cost policy, quota, concurrency), per-folder editing locks (ADR-0018). Every decision is explained.
- Validation: structural, then deterministic (allow-listed test command, output parsing for 8 test runners), then a semantic critic on a different provider; discipline checks (evidence, claims, red/green); `autoRepair` fixes mechanical slips in code.
- Memory: BM25 plus freshness, use and outcome, privacy gate, relevance floor, untrusted-output note parser, proposals a human accepts, 180-day expiry, document memory; optional by-meaning matching with a local Ollama embedding model (ADR-0013); optional Hindsight bank (ADR-0002).
- Skills: SKILL.md format, versioned safety scan (`SAFETY_RULES_VERSION = 1`), GitHub install, duplicate detection. Prompt library with an evidence loop. Decision records are memory entries a person accepts (ADR-0008).
- Usage ledger (`engine/ledger.ts`, 781 lines): Proxy-metered adapter choke point, one `UsageRecord` per call, 90 days of rows, durable daily rollup, "saved" counters that separate modelled from measured.
- Token economy: prompt by need, upstream views, cut from the middle, per-provider context-limit memory, `lightRun` (Haiku, no tools) for housekeeping, estimates learned from reported usage, blame and credit only to maker steps, unchanged-work gates.
- Human gates: Needs You approvals (paid_overflow, auth, clarify, failure, gate, interrupted); remote keys are refused human-only choices; graph steps `when`, `repeat` (capped at 5 rounds), `pause`; spec-driven pipeline; duel and council; refine loops.
- Image and video generation through Gemini, fal.ai, ComfyUI and Veo/Sora, all metered by the ledger.

## Deploy and operations

- Desktop installers: Windows NSIS (unsigned, one-click, per-user); macOS arm64 DMG and ZIP built on a `macos-15` runner, ad-hoc signed unless `MAC_CSC_LINK`, `MAC_CSC_KEY_PASSWORD`, `APPLE_ID`, `APPLE_APP_SPECIFIC_PASSWORD` and `APPLE_TEAM_ID` secrets are set (ADR-0019); Linux AppImage configured. `installers/Taskmith-Setup.exe` is a git-LFS pointer (about 106 MB; `.gitattributes` has `installers/*.exe filter=lfs`).
- `.github/workflows/ci.yml` "Verify Taskmith": format check, Playwright install, tests, build, e2e, e2e:aha, then an Electron desktop smoke under xvfb with chrome-sandbox setuid. `windows-installer.yml` and `macos-installer.yml` publish to the `installer-<branch>` GitHub Release (not Actions artifacts, because the artifact quota filled).
- Runtime env names: `HARNESS_DATA_DIR`, `HARNESS_EMBEDDED`, `HARNESS_ACCESS_TOKEN`, `HARNESS_USER_DATA`, `HARNESS_STATIC_DIR`, `HARNESS_API_PORT`, `VITE_PORT`, `PORT`, `HARNESS_SMOKE*`, `HARNESS_BUILD_DIR`, `HARNESS_KEEP_TMP`, `HARNESS_NODE`, `HARNESS_MCP_TOKEN`, `HARNESS_GW_TOKEN`, `HARNESS_WEBHOOK_SECRET`, `HARNESS_URL`, `HARNESS_OFFLINE`, `CODEX_HOME`, `CLAUDE_CONFIG_DIR`, `HERMES_HOME`, `HERMES_BIN`, `TZ`, `PERF_*`, `E2E_*`; provider keys `HARNESS_ANTHROPIC_API_KEY`, `HARNESS_OPENAI_API_KEY`, `HARNESS_GEMINI_API_KEY`, `HARNESS_FAL_API_KEY`, `HARNESS_FREELLM_API_KEY`. Names only; no values were read.
- Headless mode: `npm run preview`. Health: `GET /api/health` (open). No Docker, no Railway/Render/Vercel deploy of the app itself, no telemetry and no external error tracking: just the in-memory `problems.ts` ring (200 entries, repeats counted) and the redacted Markdown diagnostics report (`engine/diagnostics.ts`).

## Testing

- `npm test` = `tsx --import ./tests/tmp-cleanup.ts --test "tests/**/*.test.ts"`. 523 `.test.ts` files and about 7,554 declarations: brain 3,218, runtime 2,613, site 1,205, pages 335, plus foundation, shell, shared and world suites.
- Helpers: `tests/runtime/helpers.ts` (`ManualClock`, `tempDir`, a fake long-running adapter, sets `HARNESS_EMBEDDED=1`, `TZ=UTC` and a temp `CLAUDE_CONFIG_DIR`), `tests/brain/fixtures.ts` (a fixed NOW), `tests/tmp-cleanup.ts` (preload that removes `mkdtemp` folders at exit).
- Fake services in `tests/runtime/fixtures/`: fake-dns, fake-api, fake-mcp-http, fake-mcp-stdio, fake-wordpress, fake-shopify, fake-youtube, fake-google, fake-meta, fake-hermes; recorded CLI streams (agy, claude, codex jsonl, ollama-chat.ndjson, anthropic-sse.txt, openai-sse.txt); `openapi-v1.golden.json`. Golden files under `tests/site/golden/` (85).
- Scripts: `scripts/e2e.mjs` (1,052 lines, Playwright golden paths that fail on any console error or off-loopback request), `scripts/aha.mjs` (PRD section 63 replay), `scripts/desktop-smoke.cjs` (packaged Electron under xvfb, fails if a request leaves 127.0.0.1, asserts the preload bridge is exactly openPath, pickFolder, platform, saveFile), `scripts/perf.mjs`, `scripts/service-auth.mjs`, plus measurement and eval scripts (`audit-tokens.ts`, `audit-prompts.ts`, `audit-upstream.ts`, `measure/*`, `evals/*`).
- Honest limit: real providers were only tested against scripted fakes and recorded formats.

## Conventions and rules

From `CLAUDE.md` and `AGENTS.md` (identical, 1,160 bytes), `gemini.md`, `docs/ARCHITECTURE.md` and `docs/TESTING.md`:

- Read `docs/ARCHITECTURE.md` and `PRD.md` first; follow the ADRs in `docs/decisions` (MADR 4.0, each with a Confirmation section naming tests).
- Code decides, models only write (ADR-0001). Brain is pure; engine does I/O; shared holds the contracts.
- Every behaviour change has a test. Every function in brain takes `now`.
- Never commit secrets, keys, tokens or server addresses.
- No telemetry. Privacy levels and local-only handling are first class.
- Record each work package in `docs/changes/*.md` with "The problem / What changed / Measured / Tests / Not done"; label research as verified, docs or inferred; keep "Non-negotiables" and "Current boundaries (honest)" sections in the architecture and testing docs.
- Phase memory files `task_plan.md`, `findings.md`, `progress.md` (phases 0 to 12) and SOPs in `architecture/`.
- Parallel agents: a file-ownership table and a section 6 verification checklist in `docs/ARCHITECTURE.md`.
- Commit helper `scripts/checkpoint.sh` commits only the given paths and retries on index.lock and push races. It hard-codes a trailer with a session URL and model name, so do not copy that trailer as is.
- Code style: TypeScript strict, explicit `.ts` import extensions on the server, Prettier format check in CI, kebab-case test file names, one `*.test.ts` per feature.

## Hard-won lessons

- **windows** whichAll() checked extensionless files first, so resolveCommand('codex') read a #!/bin/sh shim and failed with ENOENT spawn /bin/sh. Fix: PATHEXT first, then locate the package bin and run it via node (ADR-0003).
- **windows** A case collision between StyleBuilder.tsx and styleBuilder.ts, a temporal-dead-zone bug in server/control/exposure.ts, and a Windows temp-dir lock cleanup in tests/runtime/helpers.ts were all found only by running on Windows.
- **macos** A Finder-launched app has no shell-profile PATH (Homebrew, ~/.local/bin); node-pty needs the arm64 prebuild and spawn-helper chmod 755; a DMG can only be built and tested on a macOS runner (ADR-0019).
- **providers** Antigravity headless: async image-generator subagents never resolve at stdin EOF, so a prompt that forbade writing code produced no picture. Fix: forbid async subagents, require scripted rendering, add a zero-dependency PNG synthesiser fallback built on node:zlib.
- **providers** Passing --dangerously-skip-permissions on every agy run let read-only research steps run commands. ADR-0017: pass it only when the step may edit and has tools, and only if --help lists the flag.
- **providers** Provider enable gating: Codex quota was hidden because p.enabled was false and polling was gated on enabled. ADR-0016: switch on a signed-in CLI once (settled list in meta), never switch on paid APIs by discovery, respect a user's off switch.
- **providers** Nested Claude Code sessions refuse to start; delete CLAUDECODE (and strip *_API_KEY, cloud credentials and ELECTRON_RUN_AS_NODE) from the child environment.
- **security** cookieValue() in server/access.ts must not throw on a broken %-escape, because cookies are shared across ports on localhost (otherwise a 500 on every page).
- **security** A policy bypass: submit_job accepted 'paid API is fine up to $500' text through costPolicy: o.costPolicy ?? intent.costPolicy, and answer_question could approve paid overflow. Fix: grants and a human-only decision matrix (judgeAnswer, clampSubmit).
- **security** The MCP hub reopened a dropped connection and re-sent a write call, which could do the change twice. Fix: reopen only for reads. A tool's structuredContent also reached the screen unmasked and unbounded; it is now masked and size-dropped.
- **security** Hermes does not expand ${VAR} in a webhook route secret and would silently accept the literal placeholder. The pairing flow writes the real secret and runs a negative test (forged and placeholder-signed events must get 401).
- **privacy** Chromium's spellchecker silently downloads a dictionary from Google. A desktop smoke test that fails on any non-127.0.0.1 request caught it; fix: disable the spellchecker on session-created.
- **concurrency** Two editing steps on one folder overwrote each other and tested a half-changed tree. ADR-0018 folderLock.ts: one editing step per folder, the others wait with a stated reason.
- **loops** The refine loop was unbounded: a model that answered with a change list produced 300 model calls in 150 ticks. Fix: skip the critic on change lists, bound the history, cap at 5 rounds. Every loop needs a hard cap.
- **loops** The daily prompt cycle sent 5 prompts a day to background jobs blindly (150 jobs per 30 days). Fix: hasFreshEvidence and promptEvidenceHash, never review the same evidence twice; watched files are handled once by content hash; the routine-unread pause suggestion waits for 4 unread results.
- **memory** Memory injected a note on one shared word (the Answer shape note on every question). Fix: a relevance floor (2 shared stems, or a title hit, or a brand/constraint note), a weak_match skip reason, and no scaffold text in the query (-35% memory characters).
- **prompts** Truncation at the end of a prompt lost the conclusions. Fix: cut from the middle (fitMiddle); a CONTEXT_LIMIT failure is remembered per provider and notes shrink too on retry.
- **cost** Housekeeping calls ran on the full model with full tools. Fix: lightRun (Haiku, no tools). Background AI spend is gated by bgBudget and metered at a single adapter choke point.
- **quality** Mechanical slips (missing viewport tag, trailing JSON commas, unclosed fence) were regenerated by a model. Fix: autoRepair in code, kept only if the structural checks then pass.
- **quality** The Accept/Reject click blamed every step, and a changed verdict was counted twice in skill and workflow stats. Fix: brain/blame.ts makerTaskIds and retract-before-recount.
- **quality** Website intent detection had 51 of 204 false positives ('blog post announcing our new website'). Fix: participle and noun clause rules, with a sweep measuring 0 of 204.
- **rendering** PDF table breaking left an empty bordered strip. Fix: draw the outline on the cells, not on an overflow:hidden clipping box.
- **testing** The test suite filled disks with temp folders. Fix: tests/tmp-cleanup.ts preload deletes mkdtemp folders at process end; a failing run keeps its folders.
- **testing** Real providers are only tested against scripted fakes and recorded CLI streams; the docs say plainly 'never run against a real Codex or Claude'. Label unverified integrations as such.
- **ci** The GitHub Actions artifact quota filled up. Fix: publish installers to an installer-<branch> GitHub Release. node_modules was once tracked as a symlink in a worktree.
- **docs** Counts in README (about 930 tests) and TESTING.md (about 980) are stale against about 7,554 test declarations; every doc number needs a generation step or a date.
- **process** Evidence discipline: every audit finding was reproduced first, research specs label claims verified, docs or inferred, and savings counters distinguish measured from modelled.

## Module inventory

Scores: reuse 5 = needed in nearly every app; maturity 5 = tests plus production use plus documented lessons; coupling = entanglement with this repo's domain; effort S = hours, M = a day, L = several days.

| id | category | paths | reuse | maturity | coupling | effort |
|---|---|---|---|---|---|---|
| loopback-service-guard | auth-identity | `server/access.ts`, `server/http.ts`, `shared/api.ts` | 4 | 5 | low | S |
| scoped-api-keys-and-grants | auth-identity | `server/control/tokens.ts`, `server/control/store.ts`, `server/brain/control.ts` (+1 more) | 4 | 4 | medium | M |
| phone-remote-signed-requests | auth-identity | `server/remote.ts`, `server/remoteCrypto.ts`, `server/remotePage.ts` | 3 | 4 | medium | M |
| workspace-scoped-engines | rbac-tenancy | `server/index.ts`, `server/engine/engine.ts`, `server/engine/demo.ts` (+1 more) | 2 | 4 | high | M |
| sqlite-entity-store | database-data | `server/db.ts` | 5 | 5 | medium | M |
| sqlite-migration-ladder-sidecar | database-data | `server/integrations/store.ts`, `server/integrations/canonical.ts`, `server/integrations/privateFile.ts` | 5 | 5 | low | S |
| secret-store-and-redactor | observability-security | `server/secrets.ts`, `server/redact.ts`, `electron/main.cjs` | 5 | 5 | low | S |
| ssrf-safe-net-gate | observability-security | `server/net/gate.ts`, `server/net/cidr.ts`, `server/control/ssrf.ts` | 5 | 5 | low | M |
| hash-chained-audit-log | observability-security | `server/control/audit.ts` | 4 | 4 | low | S |
| rate-limit-and-lockout | observability-security | `server/control/limits.ts`, `server/integrations/api/ratelimit.ts` | 5 | 5 | low | S |
| diagnostics-report-and-problem-ring | observability-security | `server/problems.ts`, `server/engine/diagnostics.ts`, `server/engine/diagnosticsUsage.ts` (+1 more) | 5 | 4 | low | S |
| exposure-tunnel-guard | observability-security | `server/control/exposure.ts`, `server/control/listener.ts` | 3 | 4 | medium | S |
| event-bus-sse-stream | realtime-sync | `server/engine/bus.ts`, `server/http.ts`, `src/lib/store.ts` (+1 more) | 4 | 4 | medium | M |
| api-platform-registry-openapi | third-party-integrations | `server/integrations/api/registry.ts`, `server/integrations/api/platform.ts`, `server/integrations/api/openapi.ts` (+7 more) | 5 | 4 | medium | M |
| idempotency-keys | third-party-integrations | `server/integrations/api/idempotency.ts`, `server/integrations/store.ts` | 5 | 5 | low | S |
| api-connector-runtime | third-party-integrations | `server/integrations/connectors/runtime.ts`, `server/integrations/connectors/engine.ts`, `server/brain/connectorPolicy.ts` (+3 more) | 5 | 4 | medium | L |
| mcp-client-hub | third-party-integrations | `server/integrations/mcp/hub.ts`, `server/integrations/mcp/client.ts`, `server/integrations/mcp/wire.ts` (+5 more) | 5 | 4 | medium | L |
| mcp-server-control-surface | third-party-integrations | `server/mcp.ts`, `server/control/mcpRpc.ts`, `server/control/tools.ts` (+5 more) | 4 | 4 | medium | L |
| hermes-agent-link | third-party-integrations | `server/control/miniYaml.ts`, `server/control/hermesConfigMerge.ts`, `server/control/hermes.ts` (+4 more) | 3 | 4 | medium | M |
| picture-finder | third-party-integrations | `server/pictures/sources.ts`, `server/pictures`, `server/engine/pictureRefs.ts` (+1 more) | 3 | 4 | medium | M |
| signed-webhook-push-outbox | messaging-notifications | `server/control/push.ts`, `server/control/pushQueue.ts`, `server/control/callbacks.ts` (+1 more) | 5 | 5 | low | M |
| telegram-bot-skeleton | messaging-notifications | `server/telegram.ts` | 3 | 4 | medium | S |
| engine-tick-dag-job-runner | jobs-queues-cron | `server/engine/engine.ts`, `server/engine/dispatch.ts`, `server/engine/lifecycle.ts` (+9 more) | 4 | 5 | high | L |
| deterministic-explainable-scheduler | jobs-queues-cron | `server/brain/scheduler.ts`, `server/brain/constraints.ts`, `server/brain/folderLock.ts` (+3 more) | 4 | 5 | high | L |
| quota-buckets-and-reservations | jobs-queues-cron | `server/brain/quota.ts`, `server/engine/quota.ts`, `server/adapters/quota` (+1 more) | 3 | 4 | medium | M |
| failure-classification-recovery | jobs-queues-cron | `server/brain/failures.ts`, `server/engine/errors.ts`, `server/brain/contextLimit.ts` (+1 more) | 4 | 5 | medium | M |
| routines-and-watch-scheduler | jobs-queues-cron | `server/engine/routines.ts`, `server/brain/recurrence.ts`, `server/brain/dates.ts` (+7 more) | 4 | 4 | medium | M |
| night-shift-window | jobs-queues-cron | `server/brain/nightshift.ts`, `server/engine/nightshift.ts`, `server/brain/opportunity.ts` (+2 more) | 2 | 3 | high | M |
| subprocess-runner-and-env-stripping | ai-llm | `server/adapters/process.ts`, `server/adapters/env.ts`, `server/adapters/install.ts` (+1 more) | 5 | 5 | low | M |
| llm-provider-adapters | ai-llm | `server/adapters/claude.ts`, `server/adapters/codex.ts`, `server/adapters/antigravity.ts` (+12 more) | 4 | 4 | medium | L |
| validation-verification-pipeline | ai-llm | `server/brain/validation.ts`, `server/brain/discipline.ts`, `server/engine/discipline.ts` (+5 more) | 4 | 5 | medium | L |
| usage-ledger-metering | ai-llm | `server/engine/ledger.ts`, `server/engine/bgBudget.ts`, `server/brain/usage.ts` (+2 more) | 5 | 5 | medium | M |
| token-economy-rules | ai-llm | `server/brain/assemble.ts`, `server/brain/upstreamView.ts`, `server/brain/lightRun.ts` (+6 more) | 4 | 4 | medium | M |
| bm25-memory-layer | ai-llm | `server/brain/memory.ts`, `server/brain/memoryIndex.ts`, `server/brain/memoryMeaning.ts` (+5 more) | 4 | 5 | medium | L |
| skills-library-and-safety-scan | ai-llm | `server/brain/skills.ts`, `server/brain/skillSafety.ts`, `server/brain/skillIndex.ts` (+6 more) | 4 | 4 | medium | M |
| prompt-library-evidence-loop | ai-llm | `server/engine/prompts.ts`, `server/brain/promptEvidence.ts`, `server/seed` (+1 more) | 3 | 3 | medium | M |
| needs-you-approvals-inbox | ai-llm | `server/engine/approvals.ts`, `server/engine/questions.ts`, `server/brain/ask.ts` | 4 | 4 | medium | M |
| deterministic-tool-steps | ai-llm | `server/brain/toolStep.ts`, `server/brain/template.ts`, `server/engine/toolHost.ts` (+4 more) | 4 | 4 | medium | M |
| image-video-generation-engines | ai-llm | `server/adapters/gemini-api.ts`, `server/adapters/fal-images.ts`, `server/adapters/comfyui.ts` (+5 more) | 3 | 3 | medium | M |
| bm25-search-index | search-filtering | `server/engine/search.ts`, `server/brain/memoryIndex.ts` | 4 | 4 | low | S |
| typed-api-contract-and-client | forms-validation | `shared/api.ts`, `server/schemas.ts`, `server/control/schemas.ts` (+2 more) | 4 | 5 | medium | M |
| nl-date-and-recurrence-parser | forms-validation | `server/brain/dates.ts`, `server/brain/time.ts`, `server/brain/recurrence.ts` | 4 | 4 | low | S |
| results-folder-outbox-and-event-archive | storage-media | `server/engine/outbox.ts`, `server/engine/files.ts`, `server/engine/artifacts.ts` (+2 more) | 4 | 4 | medium | M |
| electron-offscreen-pdf-video-renderer | documents-pdf-export | `electron/main.cjs`, `server/engine/renderDoc.ts`, `server/brain/renderDoc.ts` (+1 more) | 4 | 4 | medium | M |
| report-studio-pdf-pptx-export | documents-pdf-export | `server/report`, `server/report/studio`, `server/engine/reportStudio.ts` (+5 more) | 3 | 4 | high | L |
| static-site-compiler | content-seo-marketing | `server/site`, `server/brain/site`, `shared/site.ts` (+5 more) | 2 | 4 | high | L |
| electron-secure-shell | app-shell-desktop-mobile | `electron/main.cjs`, `electron/preload.cjs`, `electron/platform.cjs` (+2 more) | 5 | 5 | low | M |
| pty-terminal-signin | app-shell-desktop-mobile | `server/terminals.ts`, `server/adapters/install.ts`, `server/brain/signIn.ts` | 3 | 4 | medium | M |
| renderer-lib-routes-shortcuts-store | app-shell-desktop-mobile | `src/lib/store.ts`, `src/lib/routes.ts`, `src/lib/shortcuts.ts` (+4 more) | 4 | 4 | medium | M |
| hosting-publish-vercel-railway | devops-deploy | `server/engine/hosting.ts`, `server/engine/siteApi.ts` | 3 | 3 | medium | M |
| installer-ci-pipeline | devops-deploy | `.github/workflows/ci.yml`, `.github/workflows/windows-installer.yml`, `.github/workflows/macos-installer.yml` (+3 more) | 4 | 4 | medium | M |
| e2e-playwright-golden-path-harness | testing-qa | `scripts/e2e.mjs`, `scripts/aha.mjs`, `scripts/service-auth.mjs` (+1 more) | 4 | 4 | medium | M |
| desktop-offline-smoke-test | testing-qa | `scripts/desktop-smoke.cjs` | 4 | 5 | low | S |
| test-infra-fixtures-and-cleanup | testing-qa | `tests/tmp-cleanup.ts`, `tests/runtime/helpers.ts`, `tests/brain/fixtures.ts` (+2 more) | 5 | 5 | low | M |
| simulated-provider-demo-workspace | testing-qa | `server/adapters/simulated.ts`, `server/adapters/simulated`, `server/engine/demo.ts` (+1 more) | 3 | 4 | high | M |
| agent-protocol-files-kit | dev-process-agents | `CLAUDE.md`, `AGENTS.md`, `gemini.md` (+5 more) | 5 | 4 | low | S |
| adr-decision-records | dev-process-agents | `docs/decisions`, `shared/adr.ts`, `server/brain/adr.ts` (+2 more) | 5 | 5 | low | S |
| change-record-and-spec-templates | dev-process-agents | `docs/changes`, `docs/specs`, `docs/research` (+2 more) | 5 | 4 | low | S |
| agent-checkpoint-script | dev-process-agents | `scripts/checkpoint.sh` | 3 | 3 | low | S |
| spec-driven-pipeline | dev-process-agents | `server/brain/specdriven.ts`, `server/engine/specFiles.ts`, `shared/dev.ts` | 3 | 4 | medium | M |
| creative-direction-engine | domain-vertical | `server/brain/creative`, `server/engine/creative`, `shared/creative.ts` (+2 more) | 1 | 3 | high | L |
| city-world-visualization | domain-vertical | `src/world`, `tests/world` | 1 | 3 | high | L |

## Module notes

### loopback-service-guard (Loopback service guard (Host, origin, CSRF header, access token, CSP))

- Summary: Door for a local-first service with no user accounts: loopback-only Host check, same-origin check, a custom CSRF header required on every non-GET request regardless of path case, a per-install access token (file 0600 or env, regex /^[A-Za-z0-9_-]{24,256}$/, timingSafeEqual) accepted via header or an HttpOnly SameSite=Strict cookie issued from a one-time /?token= link, plus nosniff, no-referrer, COOP and a strict CSP (default-src 'self', object-src 'none', frame-ancestors 'none'; artifact pages get their own CSP and a sandboxed iframe) and 256 KB zod-validated JSON bodies.
- Paths: `server/access.ts`, `server/http.ts`, `shared/api.ts`
- Interface: server/access.ts exports the token loader and checker, the cookie reader (cookieValue) and the LOOPBACK_HOSTS list; http.ts security() is the Express middleware; shared/api.ts exports API_HEADER (X-Harness-Client: desktop), ACCESS_TOKEN_HEADER (X-Harness-Token) and DEFAULT_PORT 4317.
- External deps and env var names: express 5.2.1; zod 3.25.76; env HARNESS_ACCESS_TOKEN; env HARNESS_API_PORT
- What to parameterise: Rename the X-Harness-* headers, harness-<port> cookie and HARNESS_* env prefix; pass the dev-origin allowance (Vite) in as an option; lift the CSP string into config.
- Gotchas: cookieValue() must not throw on a broken %-escape because cookies are shared across ports on localhost (a throw gave a 500 on every page); the Vite dev origin must be trusted only when running from source; the CSRF header check must be case-insensitive on the path.
- Tests that exist: tests/runtime/http-hardening.test.ts, http.test.ts, security-small-fixes.test.ts, control-door-hardening.test.ts; scripts/service-auth.mjs end-to-end check. Documented in docs/ARCHITECTURE.md non-negotiables; in daily use as the desktop app's own door.
- Scores: reuse 4, maturity 5, coupling low, effort S

### scoped-api-keys-and-grants (Scoped API keys with grants, caps, expiry and a human-only decision matrix)

- Summary: Remote-control keys shaped hct_<6-char id>_<43 base64url>, stored only as SHA-256 hashes and shown once. Each key carries scopes and grants (approve_paid, approve_publish, see_sensitive, edit_files, schedule, accept_memory, pair_phone) with spend caps and expiry; rotation grace 10 minutes, default expiry 90 days, at most 20 keys; a legacy hmcp_ MCP key is registered as tok_legacy. Pure decision functions (judgeAnswer, clampSubmit) refuse choices that only a human may make, so a key cannot approve paid overflow or raise its own cost policy.
- Paths: `server/control/tokens.ts`, `server/control/store.ts`, `server/brain/control.ts`, `server/control/schemas.ts`
- Interface: Token store API (create, rotate, revoke, verify by hash), grant names as a string-literal union in shared/api.ts, and the pure brain/control.ts gate functions that take (key, request) and return allow/deny with a reason.
- External deps and env var names: node:crypto; env HARNESS_MCP_TOKEN (legacy key)
- What to parameterise: Replace the grant list with the new app's privileged actions; keep hashing, one-time display, rotation grace and the human-only matrix.
- Gotchas: a policy bypass existed where submit_job accepted 'paid API is fine up to $500' text via costPolicy: o.costPolicy ?? intent.costPolicy (jobs.ts:512), so any free text a key can send must be clamped, not trusted; the matrix lives in a pure function precisely so a test can enumerate it.
- Tests that exist: tests/runtime/control-tokens.test.ts, control-legacy.test.ts, api-restricted-keys.test.ts, control-private-jobs.test.ts, tests/brain/control.test.ts. ADRs and docs/specs/mcp-api-both-ways.md and hermes-control.md explain the design.
- Scores: reuse 4, maturity 4, coupling medium, effort M

### phone-remote-signed-requests (Phone remote: QR pairing and HMAC-signed LAN requests)

- Summary: A separate LAN server (default port 47821) for a phone browser. Pairing by QR with an HMAC proof, a masked per-device secret, every request signed (HMAC over method, path, time and body hash) and accepted only within +/-5 minutes and never twice, at most 10 devices, ntfy push for notifications.
- Paths: `server/remote.ts`, `server/remoteCrypto.ts`, `server/remotePage.ts`
- Interface: remoteCrypto.ts holds the signing and verify primitives (pure); remote.ts owns pairing state and the HTTP server; remotePage.ts is the served single-page client.
- External deps and env var names: node:crypto; ntfy.sh (default push server); env HARNESS_URL
- What to parameterise: Swap the routes served to the phone; keep remoteCrypto.ts as is.
- Gotchas: replay protection needs a seen-nonce store sized to the +/-5 min window; the LAN server must stay a separate listener from the loopback door.
- Tests that exist: tests/runtime/remote.test.ts, remote-hardening.test.ts, control-phone.test.ts.
- Scores: reuse 3, maturity 4, coupling medium, effort M

### workspace-scoped-engines (Two-workspace isolation (demo and local engines))

- Summary: Tenancy is only workspace isolation: a ?ws= parameter plus a workspace column; one Engine per workspace ('demo' simulated, 'local' real), each with its own Clock. No user accounts exist. The demo workspace trims at 60,000 events and 1,200 jobs.
- Paths: `server/index.ts`, `server/engine/engine.ts`, `server/engine/demo.ts`, `server/db.ts`
- Interface: startServer(options) returns RunningServer; engines looked up by workspace id.
- External deps and env var names: none
- What to parameterise: Only the pattern transfers (scoping column plus per-scope engine and clock); real multi-user RBAC would need new design.
- Gotchas: simulated and real adapters must never share state.
- Tests that exist: tests/runtime/demo-switch.test.ts, demo-flow.test.ts, tests/foundation/demo-switch.test.ts.
- Scores: reuse 2, maturity 4, coupling high, effort M

### sqlite-entity-store (SQLite entity store (JSON rows, queued writes, WAL))

- Summary: node:sqlite (built-in, Node >=22.13) store at <dataDir>/harness.sqlite with WAL, synchronous=NORMAL and busy_timeout=5000. 19 entity tables share the shape (workspace, id, ref, status, at, data JSON) with indexes on ref, at and status, plus a meta key/value table (workspace '*' for globals) and an append-only events table with archive to JSONL beyond 250,000 events. Writes are queued and flushed in one transaction at most every 250 ms and on shutdown; reads flush first. Data dir 0700, files 0600. SCHEMA_VERSION 8 with an if-chain migrate().
- Paths: `server/db.ts`
- Interface: Db class with typed EntityTable accessors (put, get, list, remove), meta get/set, appendEvent, flush(), close(), migrate().
- External deps and env var names: node:sqlite; env HARNESS_DATA_DIR
- What to parameterise: Replace the 19 table names with the new domain; keep the generic table shape.
- Gotchas: reads must flush the write queue first or tests see stale data; shut down in order (flush before close, see shutdown-order test); JSON-in-a-column means queries are by indexed ref/status/at only.
- Tests that exist: tests/runtime/persistence.test.ts, shutdown-order.test.ts, memory-store.test.ts. Eight schema versions migrated in the field.
- Scores: reuse 5, maturity 5, coupling medium, effort M

### sqlite-migration-ladder-sidecar (Sidecar SQLite with an append-only migration array)

- Summary: A second database (<dataDir>/integrations.sqlite, lazily created) whose schema is an append-only MIGRATIONS array applied by PRAGMA user_version; it refuses a file written by a newer version. Tables tool_approvals, tool_calls, api_idempotency. canonical.ts gives a stable JSON form for hashing; privateFile.ts writes 0600 files.
- Paths: `server/integrations/store.ts`, `server/integrations/canonical.ts`, `server/integrations/privateFile.ts`
- Interface: openStore(dir) returning typed table helpers; MIGRATIONS array; canonicalJson(value); writePrivateFile(path, data).
- External deps and env var names: node:sqlite
- What to parameterise: Replace table definitions.
- Gotchas: never edit a shipped migration, only append; downgrade must refuse rather than guess.
- Tests that exist: tests/runtime/integrations-store.test.ts.
- Scores: reuse 5, maturity 5, coupling low, effort S

### secret-store-and-redactor (Secret store and output redactor)

- Summary: SecretStore backed by the OS keychain through Electron safeStorage with in-memory and environment fallbacks, plus a redactor that remembers every secret value it has seen and also pattern-matches key shapes (sk-ant-, sk-, AIza, gh*_, github_pat_, xox*, shp*, hmcp_, hct_, hgw_/hak_/hhk_, whsec_, Telegram bot tokens, JWTs, fal keys, Bearer, password=). An optional personal mode also redacts emails, IPs and home-folder usernames. Used on logs, diagnostics, tool output and events.
- Paths: `server/secrets.ts`, `server/redact.ts`, `electron/main.cjs`
- Interface: secrets.ts: get/set/delete by string key (names such as connector:<id>:<name>, hosting:<target>, hindsight:apiKey) and an env-name map; redact.ts: redact(text), remember(secret), personal-mode toggle.
- External deps and env var names: electron safeStorage; env HARNESS_ANTHROPIC_API_KEY, HARNESS_OPENAI_API_KEY, HARNESS_GEMINI_API_KEY, HARNESS_FAL_API_KEY, HARNESS_FREELLM_API_KEY
- What to parameterise: Rename env prefix and key namespaces; keep pattern list extensible per app.
- Gotchas: pattern matching alone misses unknown key shapes, so the learn-every-secret-seen behaviour is the important part; add new vendor prefixes when adding connectors.
- Tests that exist: tests/runtime/diagnostics.test.ts, control-audit.test.ts, terminals-secrets.test.ts, hindsight.test.ts, memory-documents-hardening.test.ts. Fixtures use fake or documented-example keys only.
- Scores: reuse 5, maturity 5, coupling low, effort S

### ssrf-safe-net-gate (SSRF-safe outbound network gate)

- Summary: The single outbound door for user-configured URLs. Resolves every A/AAAA answer, judges each with a BlockList (private, loopback, link-local, 169.254/16, 100.100.100.200 and others), connects only to the validated address through a pinned lookup so DNS rebinding cannot swap it, applies scheme, port and userinfo policy, host allow and deny lists, a redirect policy, size and time caps, and keeps an attribution log of who fetched what. control/ssrf.ts is a smaller variant for webhook callbacks.
- Paths: `server/net/gate.ts`, `server/net/cidr.ts`, `server/control/ssrf.ts`
- Interface: NetGate class: fetch-like request(url, opts) returning a bounded body plus attribution; cidr.ts exports range parsing helpers; ssrf.ts exports a simpler assertPublicUrl-style check.
- External deps and env var names: node:dns; node:net BlockList; node:http/https
- What to parameterise: Inject the allow and deny lists and attribution sink; drop the Taskmith attribution strings.
- Gotchas: pin the connection to the validated IP but keep the Host header and SNI of the original name; re-validate on every redirect hop; enforce the body cap while streaming, not after.
- Tests that exist: tests/runtime/net-gate.test.ts (cidr), control-ssrf.test.ts, fixtures fake-dns.ts; used by connectors, MCP hub and push, each with tests. 931-line gate.ts with a documented threat model in head comments.
- Scores: reuse 5, maturity 5, coupling low, effort M

### hash-chained-audit-log (Hash-chained JSONL audit log with retention)

- Summary: Append-only audit log, one JSONL line per call, each line hash-chained to the previous; monthly files control/audit-YYYY-MM.jsonl, a head file, gzip of past months, 12-month or 50 MB retention that leaves an anchor so the chain stays verifiable.
- Paths: `server/control/audit.ts`
- Interface: append(entry), verify(), rotate/retain; entry holds key id, route, outcome and a redacted summary.
- External deps and env var names: node:crypto; node:zlib
- What to parameterise: Parameterise directory and retention numbers.
- Gotchas: always redact before hashing so the log can be shared; keep the anchor when pruning or verification breaks.
- Tests that exist: tests/runtime/control-audit.test.ts.
- Scores: reuse 4, maturity 4, coupling low, effort S

### rate-limit-and-lockout (Token-bucket rate limits with sign-in lockout)

- Summary: Per-key token buckets (read 120/min burst 60, write 30/min burst 10; public tunnels 60/10; whole install 600/min) and an escalating lockout (ten failed sign-ins in a minute causes 60 s doubling to 15 min). The API layer emits RateLimit-Policy, RateLimit and Retry-After headers.
- Paths: `server/control/limits.ts`, `server/integrations/api/ratelimit.ts`
- Interface: bucketTake(bucket, now) style pure function taking an explicit clock; limits.ts wraps it per key and per route class.
- External deps and env var names: none
- What to parameterise: Move the numeric limits into config.
- Gotchas: takes explicit now so tests need no timers; report remaining quota in headers or clients will retry blindly.
- Tests that exist: tests/runtime/control-limits.test.ts, api-problem.test.ts, api-openapi.test.ts.
- Scores: reuse 5, maturity 5, coupling low, effort S

### diagnostics-report-and-problem-ring (Problem ring buffer and redacted diagnostics report)

- Summary: No telemetry by hard rule. Instead an in-memory ring of the last 200 problems (repeats counted, not duplicated) and a one-click redacted Markdown diagnostics report the user can read and send themselves.
- Paths: `server/problems.ts`, `server/engine/diagnostics.ts`, `server/engine/diagnosticsUsage.ts`, `server/quiet.ts`
- Interface: record(problem), list(), buildDiagnostics(engine) returning Markdown.
- External deps and env var names: none
- What to parameterise: Swap the sections of the report for the new app's state.
- Gotchas: run the redactor over the whole report, not per section.
- Tests that exist: tests/runtime/diagnostics.test.ts, diagnostics-usage.test.ts.
- Scores: reuse 5, maturity 4, coupling low, effort S

### exposure-tunnel-guard (Public-exposure guard for tunnels)

- Summary: Detects whether a URL is publicly exposed (a public-tunnel suffix list) and tightens limits accordingly; prints the Tailscale or Cloudflare commands instead of running them; a dedicated listener on 127.0.0.1:4319 serves only /mcp and /control/v1/*.
- Paths: `server/control/exposure.ts`, `server/control/listener.ts`
- Interface: classifyExposure(url) and a listener factory restricting the path set.
- External deps and env var names: Tailscale or Cloudflare tunnels (user-run)
- What to parameterise: Update the tunnel suffix list.
- Gotchas: a temporal-dead-zone bug was once fixed in exposure.ts; keep module-level constants above their first use.
- Tests that exist: tests/runtime/control-exposure.test.ts, control-host.test.ts, control-door-hardening.test.ts.
- Scores: reuse 3, maturity 4, coupling medium, effort S

### event-bus-sse-stream (In-process event bus with SSE StreamHub and snapshot store)

- Summary: One snapshot plus an SSE event stream: EventBus (engine/bus.ts) fans typed events out; StreamHub in server/http.ts pushes state at most once per second; the React client store (src/lib/store.ts) merges snapshot and events with equality checks to avoid re-renders.
- Paths: `server/engine/bus.ts`, `server/http.ts`, `src/lib/store.ts`, `src/lib/api.ts`
- Interface: EventBus.emit/on; GET snapshot and GET events (SSE) routes; client store subscribe/select.
- External deps and env var names: express; browser EventSource
- What to parameterise: Replace the event type union in shared/domain.ts.
- Gotchas: cap per-second state pushes or the UI thrashes; send a fresh snapshot on reconnect.
- Tests that exist: tests/foundation/store.test.ts, api.test.ts, tests/shell/events-notify.test.ts, tests/runtime/control-events.test.ts.
- Scores: reuse 4, maturity 4, coupling medium, effort M

### api-platform-registry-openapi (Declarative API platform: operation registry, OpenAPI 3.1, RFC 9457 errors, rate-limit headers)

- Summary: A public REST surface defined once as a declarative operation registry; from it come the routes, an OpenAPI 3.1 document (checked against a golden file), an offline docs page, RFC 9457 application/problem+json errors (type urn:harness:problem:*), and RateLimit-Policy / RateLimit / Retry-After headers. Keys are scoped per operation.
- Paths: `server/integrations/api/registry.ts`, `server/integrations/api/platform.ts`, `server/integrations/api/openapi.ts`, `server/integrations/api/problem.ts`, `server/integrations/api/headers.ts`, `server/integrations/api/docsPage.ts`, `server/integrations/api/catalog.ts`, `server/integrations/api/dto.ts`, `server/integrations/api/system.ts`, `tests/runtime/fixtures/openapi-v1.golden.json`
- Interface: registry.ts: declare operations (id, method, path, scopes, zod input/output, handler); platform.ts mounts them; openapi.ts renders the document; problem.ts builds problem+json.
- External deps and env var names: zod 3.25.76; express 5.2.1
- What to parameterise: Replace the operation catalog (catalog.ts) and the urn prefix; keep registry, openapi generator and problem helpers.
- Gotchas: regenerate the golden file deliberately in the same commit as an API change; the token-priced tool list for MCP is derived from the same registry and has a size budget test.
- Tests that exist: tests/runtime/api-registry.test.ts, api-openapi.test.ts, api-problem.test.ts, api-platform.test.ts, api-contract.test.ts, api-restricted-keys.test.ts; golden file tests/runtime/fixtures/openapi-v1.golden.json; tests/runtime/openapi-check.ts. Spec: docs/specs/mcp-api-both-ways.md.
- Scores: reuse 5, maturity 4, coupling medium, effort M

### idempotency-keys (Idempotency-Key store with fingerprint check)

- Summary: Idempotency-Key handling persisted in api_idempotency: 24 h retention, request-fingerprint comparison, 409 while the first request is in flight, 422 when the key is reused with a different body, and an Idempotent-Replayed response header on replay.
- Paths: `server/integrations/api/idempotency.ts`, `server/integrations/store.ts`
- Interface: begin(key, fingerprint) returning proceed, replay or conflict; complete(key, response).
- External deps and env var names: node:sqlite
- What to parameterise: Plug in the store of the new app.
- Gotchas: fingerprint over the canonical JSON body (integrations/canonical.ts), not raw bytes.
- Tests that exist: tests/runtime/api-idempotency.test.ts.
- Scores: reuse 5, maturity 5, coupling low, effort S

### api-connector-runtime (API connector runtime with consent policy and templates)

- Summary: User-defined connectors to outside HTTP APIs with auth kinds none, bearer, basic, header, query, oauth2_cc and oauth2_refresh. Secrets are stored as connector:<id>:<name>. Policy: GET and HEAD by default, writes and deletes need explicit consent, GraphQL risk is read from the document (mutation or not), size and rate limits, idempotency, and retry only when safe. Templates (2,289 lines) for WordPress REST (Application Passwords), Shopify Admin GraphQL, a Shopify app (client secret and refresh token), Google Analytics, Google Ads, Meta Ads and YouTube. All traffic goes through the NetGate.
- Paths: `server/integrations/connectors/runtime.ts`, `server/integrations/connectors/engine.ts`, `server/brain/connectorPolicy.ts`, `server/brain/connectorRequest.ts`, `server/brain/connectorTemplates.ts`, `server/seed/connectorTemplates.ts`
- Interface: brain/connectorPolicy.ts: judge(request, connector) returning allow, needs-consent or deny with reason (pure); connectors/runtime.ts executes; templates are data.
- External deps and env var names: ssrf-safe-net-gate; secret-store-and-redactor; vendor APIs (WordPress, Shopify, Google, Meta, YouTube)
- What to parameterise: Keep policy and runtime; swap template catalog per app.
- Gotchas: templates were verified only against fakes, so mark vendor fields unverified; OAuth refresh tokens must be written back to the secret store atomically.
- Tests that exist: tests/runtime/connectors.test.ts, connector-routes.test.ts, connector-templates.test.ts, connector-upload.test.ts, connector-marketing.test.ts, connector-youtube.test.ts, connector-workflows.test.ts, tests/brain/connector-policy.test.ts, connector-request.test.ts, connector-templates.test.ts. Fakes: fake-wordpress, fake-shopify, fake-youtube, fake-google, fake-meta fixtures. Never run against live vendors.
- Scores: reuse 5, maturity 4, coupling medium, effort L

### mcp-client-hub (MCP client hub with approval-by-hash, safety scan and tool selection)

- Summary: Client for external MCP servers over stdio and HTTP/SSE speaking both the 2025 protocol family (initialize) and the 2026-07-28 era (server/discover). No-model health check, hash-based approval of every tool definition (a changed definition needs re-approval: rug-pull protection), a safety scan of tool descriptions, top-K tool selection by intent, a test console, and masked, size-capped structuredContent.
- Paths: `server/integrations/mcp/hub.ts`, `server/integrations/mcp/client.ts`, `server/integrations/mcp/wire.ts`, `server/integrations/mcp/catalog.ts`, `server/integrations/mcp/sse.ts`, `server/brain/mcpSafety.ts`, `server/brain/toolSelect.ts`, `server/engine/toolHost.ts`
- Interface: hub.ts: connect, list tools, approve, call; wire.ts holds the JSON-RPC framing; mcpSafety.ts scans definitions (pure).
- External deps and env var names: node:child_process; ssrf-safe-net-gate; secret-store-and-redactor
- What to parameterise: Keep as is.
- Gotchas: the hub once reopened a dropped connection and re-sent a write call, which could do the change twice (fix: reopen only for reads); structuredContent once reached the screen unmasked and unbounded.
- Tests that exist: tests/runtime/mcp-hub.test.ts, mcp-wire.test.ts, mcp-routes.test.ts, tool-selection.test.ts, tests/brain/mcp-safety.test.ts, tool-select.test.ts, tool-planner.test.ts. Fakes: fake-mcp-http and fake-mcp-stdio fixtures.
- Scores: reuse 5, maturity 4, coupling medium, effort L

### mcp-server-control-surface (MCP server and REST mirror for remote control)

- Summary: Exposes the app to outside agents as an MCP server (dedicated listener 127.0.0.1:4319 serving only /mcp and /control/v1/*) and as the same operations over REST. The tool list is token-priced and size-budgeted by a test; every call goes through key scopes, rate limits and the audit log; events can be subscribed.
- Paths: `server/mcp.ts`, `server/control/mcpRpc.ts`, `server/control/tools.ts`, `server/control/rest.ts`, `server/control/plane.ts`, `server/control/service.ts`, `server/control/events.ts`, `server/control/routes.ts`
- Interface: tools.ts: the tool catalog with zod schemas; mcpRpc.ts: JSON-RPC handler; rest.ts: mirror routes.
- External deps and env var names: scoped-api-keys-and-grants; hash-chained-audit-log; rate-limit-and-lockout
- What to parameterise: Replace the tool catalog.
- Gotchas: keep a test that fails if the tool list grows past its token budget; human-only choices must be refused for remote keys.
- Tests that exist: tests/runtime/control-mcp.test.ts, mcp.test.ts, control-service.test.ts, control-events.test.ts, control-sdk.test.ts, control-http.ts helper.
- Scores: reuse 4, maturity 4, coupling medium, effort L

### hermes-agent-link (Agent-link pairing helpers (dependency-free YAML reader, safe config merge))

- Summary: Links a local agent runtime (Hermes) to the app: detect an install, merge configuration with a backup, read-back verification and restore, write the real webhook secret, and run a negative test that forged and placeholder-signed events get 401. miniYaml.ts is a dependency-free YAML reader. The generic parts (miniYaml, config merge with backup and restore) are reusable; the rest is Hermes-specific.
- Paths: `server/control/miniYaml.ts`, `server/control/hermesConfigMerge.ts`, `server/control/hermes.ts`, `server/control/hermesDetect.ts`, `server/control/hermesSkill.ts`, `server/control/hermesSnippets.ts`, `server/control/routesHermes.ts`
- Interface: miniYaml: parse(text); hermesConfigMerge: merge(existing, patch) with backup, readback and restore.
- External deps and env var names: env HERMES_HOME; env HERMES_BIN
- What to parameterise: Extract miniYaml and the merge-with-restore pattern into a generic 'edit another tool's config safely' module.
- Gotchas: Hermes does not expand ${VAR} in a webhook route secret and would silently accept the literal placeholder; always run a negative signature test after pairing.
- Tests that exist: tests/runtime/control-hermes-merge.test.ts, control-hermes-apply.test.ts, control-hermes-checks.test.ts, control-hermes-detect.test.ts, control-hermes-delivery.test.ts, control-hermes-poller.test.ts, control-hermes-probe.test.ts, control-hermes-routes.test.ts, control-hermes-skill.test.ts. Fakes: fake-hermes fixtures.
- Scores: reuse 3, maturity 4, coupling medium, effort M

### picture-finder (Picture finder across open image sources)

- Summary: Finds licence-clear pictures from Wikipedia, Wikimedia Commons, Wikidata, Openverse, Simple Icons, a company's own site, and optionally Google PSE or Pexels keys, with attribution kept per image.
- Paths: `server/pictures/sources.ts`, `server/pictures`, `server/engine/pictureRefs.ts`, `server/brain/pictures.ts`
- Interface: findPictures(query, options) returning candidates with licence and attribution.
- External deps and env var names: Wikimedia APIs; Openverse; optional Google PSE key, Pexels key
- What to parameterise: Make source list pluggable.
- Gotchas: all fetches pass through the NetGate; keep attribution with the file.
- Tests that exist: tests/runtime/pictures.test.ts, pictures-fetch.test.ts, image-attribution.test.ts, tests/brain/pictures.test.ts, real-pictures.test.ts.
- Scores: reuse 3, maturity 4, coupling medium, effort M

### signed-webhook-push-outbox (Signed outbound webhooks with disk queue, retry ladder and circuit breaker)

- Summary: Outbound event push signed as Standard Webhooks (webhook-id, webhook-timestamp, webhook-signature: v1,<b64>) or Hermes V2 HMAC. On-disk queue, retry ladder 5 s, 30 s, 5 min, 30 min, 2 h with jitter, circuit breaker opening after 5 failures for 10 minutes, cap of 20 pushes a minute with burst coalescing, and callback_url jobs restricted by a callbackHosts allowlist (through the SSRF gate).
- Paths: `server/control/push.ts`, `server/control/pushQueue.ts`, `server/control/callbacks.ts`, `server/control/webapps.ts`
- Interface: push.ts: enqueue(event) and a worker; pushQueue.ts: durable queue; callbacks.ts: job callback delivery.
- External deps and env var names: ssrf-safe-net-gate; node:crypto; env HARNESS_WEBHOOK_SECRET
- What to parameterise: Rename header prefix and secret env var; reuse as the generic outbound-webhook module.
- Gotchas: sign over the exact bytes sent; coalesce bursts or the receiver gets flooded.
- Tests that exist: tests/runtime/control-push.test.ts, control-webapps.test.ts, control-ssrf.test.ts.
- Scores: reuse 5, maturity 5, coupling low, effort M

### telegram-bot-skeleton (Telegram bot skeleton with one-time-code linking)

- Summary: The user's own Telegram bot (token kept in the secret store). The chat is linked by a one-time code, private work is never named in messages, 60 messages per hour cap, and a /lockdown command.
- Paths: `server/telegram.ts`
- Interface: start(botToken), link(code), send(text) with privacy filter.
- External deps and env var names: Telegram Bot API; secret-store-and-redactor
- What to parameterise: Swap the command set and the message formatter.
- Gotchas: long-poll offset must be persisted or restarts replay updates.
- Tests that exist: tests/runtime/telegram.test.ts, control-telegram.test.ts.
- Scores: reuse 3, maturity 4, coupling medium, effort S

### engine-tick-dag-job-runner (Tick-driven DAG job runner with restart recovery)

- Summary: A 500 ms tick drives everything in a fixed order: quota, DAG, opportunity engine, night shift, scheduler, executions, validation and recovery, jobs, derived views. Jobs hold tasks with dependsOn edges (14 task statuses, 9 job statuses); graph steps support when, repeat (capped at 5 rounds) and pause. All time comes from an injected Clock so tests drive a ManualClock. Restart recovery: read-only tasks become retry_pending, edit tasks become waiting_user with an interrupted approval; a process sweep kills stray children from run records in <dataDir>/run/<ws>/.
- Paths: `server/engine/engine.ts`, `server/engine/dispatch.ts`, `server/engine/lifecycle.ts`, `server/engine/actions.ts`, `server/engine/execution.ts`, `server/engine/graph.ts`, `server/engine/recovery.ts`, `server/engine/processes.ts`, `server/engine/clock.ts`, `server/engine/state.ts`, `server/brain/graph.ts`, `server/brain/jobs.ts`
- Interface: Engine class with tick(), submitJob(), per-task executions, EventBus; Clock interface (now(), ManualClock in tests).
- External deps and env var names: node:child_process
- What to parameterise: The tick skeleton, injected Clock and restart-recovery policy transfer; job and task vocabulary is domain-specific.
- Gotchas: a refine loop once produced 300 model calls in 150 ticks, so every loop needs a hard round cap; two editing steps on one folder overwrote each other (see folder lock).
- Tests that exist: tests/runtime/actions.test.ts, recovery.test.ts, processes.test.ts, stall.test.ts, job-action-integrity.test.ts, graph-steps.test.ts, rerun.test.ts, tests/brain/jobs.test.ts, graph.test.ts. 523 test files overall; docs/ARCHITECTURE.md describes the tick order.
- Scores: reuse 4, maturity 5, coupling high, effort L

### deterministic-explainable-scheduler (Deterministic scheduler with signed ranking factors and wait-as-decision)

- Summary: Pure scheduler (2,182 lines, no I/O, takes now explicitly) that ranks ready tasks by signed factors with aging and deadline pressure, enforces hard constraints (privacy, cost policy, quota, concurrency), treats 'wait' as a first-class decision with a reason and reservations, and applies per-folder editing locks (ADR-0018). Every decision is explained in plain language.
- Paths: `server/brain/scheduler.ts`, `server/brain/constraints.ts`, `server/brain/folderLock.ts`, `server/brain/estimates.ts`, `server/brain/progression.ts`, `server/brain/planner.ts`
- Interface: scheduler.ts: plan(state, now) returning start, wait and skip decisions each with a factor list; folderLock.ts: one editing step per folder.
- External deps and env var names: none
- What to parameterise: The pattern (pure function, explicit now, explanation per decision, wait as a decision) transfers to any job router; the factors and provider vocabulary are domain-specific.
- Gotchas: two editing steps on one folder overwrote each other and tested a half-changed tree, hence the lock.
- Tests that exist: tests/brain/scheduler.test.ts, folder-lock.test.ts, runout-routing.test.ts, free-models.test.ts, estimate-tokens.test.ts, planner.test.ts, constraints via brain-hardening.test.ts. ADR-0001 (code decides, models only write), ADR-0018.
- Scores: reuse 4, maturity 5, coupling high, effort L

### quota-buckets-and-reservations (Quota buckets, confidence levels and reservations)

- Summary: Models subscription and API allowances as buckets with confidence (live, high, estimated, stale, unknown), polls providers every 5 minutes (Codex via codex app-server JSON-RPC, Antigravity via agy -p /usage, Claude from the account usage feed) and lets the scheduler reserve capacity.
- Paths: `server/brain/quota.ts`, `server/engine/quota.ts`, `server/adapters/quota`, `server/brain/lightRun.ts`
- Interface: brain/quota.ts: bucket math and confidence; adapters/quota/*: per-provider pollers.
- External deps and env var names: Claude, Codex, Antigravity CLIs; ~/.claude/.credentials.json (read by the Claude quota poller)
- What to parameterise: Generalise 'bucket' to any metered resource (API credits, rate limits).
- Gotchas: quota was hidden because polling was gated on p.enabled (ADR-0016); do not poll an account the user switched off.
- Tests that exist: tests/brain/quota.test.ts, runout-routing.test.ts, tests/runtime/claude-quota.test.ts, claude-usage.test.ts, antigravity-quota-resets.test.ts, quota-nightshift.test.ts.
- Scores: reuse 3, maturity 4, coupling medium, effort M

### failure-classification-recovery (Failure classification and retry/failover policy)

- Summary: Maps raw provider failures into 13 ErrorClass values (AUTH_REQUIRED, QUOTA_EXHAUSTED, RATE_LIMIT, PROVIDER_UNAVAILABLE, NETWORK_ERROR, PROCESS_CRASHED, TIMEOUT, OUTPUT_INVALID, VALIDATION_FAILED, USER_INPUT_REQUIRED, CONTEXT_LIMIT, PROVIDER_CONFIG, UNKNOWN), each with a retry, failover or ask-the-user policy; a CONTEXT_LIMIT failure is remembered per provider.
- Paths: `server/brain/failures.ts`, `server/engine/errors.ts`, `server/brain/contextLimit.ts`, `server/engine/contextLimits.ts`
- Interface: classify(rawError) returning ErrorClass; policyFor(class) returning next action.
- External deps and env var names: none
- What to parameterise: Keep the taxonomy, replace the pattern list.
- Gotchas: classification is regex over CLI output so each provider needs recorded-stream fixtures.
- Tests that exist: tests/brain/failures.test.ts, context-limit.test.ts, tests/runtime/retry-avoid.test.ts.
- Scores: reuse 4, maturity 5, coupling medium, effort M

### routines-and-watch-scheduler (Natural-language routines and content-hash folder watcher)

- Summary: Scheduling features without a cron daemon: natural-language recurrence parsing, at most 50 routines, 'runs once when back, never a burst' after a sleep; a folder watcher polled every 30 s that handles each file once by content hash, takes a file only after it has stopped changing, at most 5 per look and 20 MB each; goals with budget gates and an auto-job cap; housekeeping every 60 s.
- Paths: `server/engine/routines.ts`, `server/brain/recurrence.ts`, `server/brain/dates.ts`, `server/brain/time.ts`, `server/engine/watch.ts`, `server/brain/routineUnread.ts`, `server/engine/goals.ts`, `server/brain/goals.ts`, `server/engine/housekeeping.ts`, `server/engine/background.ts`
- Interface: recurrence.ts: parse(text) and nextRun(rule, now); watch.ts: poll(dir, seen).
- External deps and env var names: none
- What to parameterise: Parameterise limits (50 routines, 30 s poll, 20 MB).
- Gotchas: the routine-unread pause suggestion needs 4 unread results before nagging; the daily prompt cycle once ran blind 5 prompts a day (150 jobs per 30 days).
- Tests that exist: tests/runtime/routines.test.ts, watch.test.ts, watch-content.test.ts, goals.test.ts, routine-unread.test.ts, tests/brain/recurrence.test.ts, goals.test.ts, routine-unread.test.ts, intake.test.ts.
- Scores: reuse 4, maturity 4, coupling medium, effort M

### night-shift-window (Night Shift: unattended low-priority work window)

- Summary: P3 and P4 work runs unattended inside a user-set window; the opportunity engine proposes background work when quota would otherwise go unused; Electron powerSaveBlocker keeps the machine awake during the window.
- Paths: `server/brain/nightshift.ts`, `server/engine/nightshift.ts`, `server/brain/opportunity.ts`, `server/engine/opportunity.ts`, `electron/main.cjs`
- Interface: brain/nightshift.ts: isInWindow(now, settings); opportunity.ts: propose(state, now).
- External deps and env var names: electron powerSaveBlocker
- What to parameterise: Pattern only.
- Gotchas: gate by budget before running anything unattended.
- Tests that exist: tests/runtime/quota-nightshift.test.ts, tests/brain/opportunity.test.ts, tests/pages/nightshift.test.ts.
- Scores: reuse 2, maturity 3, coupling high, effort M

### subprocess-runner-and-env-stripping (Safe CLI subprocess runner with env stripping and process-tree kill)

- Summary: Runs vendor CLIs without a shell, prompt on stdin, in their own process group, with killTree (taskkill /T on Windows). providerEnvironment() strips *_API_KEY, cloud and AWS credentials, ELECTRON_RUN_AS_NODE and CLAUDECODE so a subscription CLI never silently bills an API key and nested sessions start. Command resolution honours PATHEXT first on Windows and runs npm shims via node.
- Paths: `server/adapters/process.ts`, `server/adapters/env.ts`, `server/adapters/install.ts`, `server/adapters/types.ts`
- Interface: process.ts: run(command, args, stdin, options) with timeout and killTree; env.ts: providerEnvironment(base); types.ts: Adapter interface.
- External deps and env var names: node:child_process; env CLAUDECODE, ELECTRON_RUN_AS_NODE (stripped)
- What to parameterise: Keep intact; make the stripped-env list configurable.
- Gotchas: whichAll() checked extensionless files first, so resolveCommand('codex') read a #!/bin/sh shim and failed with ENOENT spawn /bin/sh (fix: PATHEXT first, find the package bin, run via node); a Finder-launched macOS app has no shell-profile PATH; nested Claude Code refuses to start unless CLAUDECODE is removed.
- Tests that exist: tests/runtime/adapters.test.ts, adapters-hardening.test.ts, command-resolution-windows.test.ts, cursor-cli.test.ts, antigravity-cli.test.ts, terminals-windows-kill.test.ts, install.test.ts. ADR-0003.
- Scores: reuse 5, maturity 5, coupling low, effort M

### llm-provider-adapters (Provider adapters: CLIs, local models and paid APIs behind one interface)

- Summary: One Adapter interface over Claude Code (--setting-sources user --strict-mcp-config), Codex, Antigravity agy (stream-json), Cursor, Ollama (127.0.0.1:11434), Anthropic and OpenAI APIs (SSE in adapters/api.ts), Gemini API, and a FreeLLM gateway, plus a simulated adapter family that powers the demo workspace. Provider enable gating (ADR-0016): switch on a signed-in CLI once (settled list in meta), never switch on paid APIs by discovery, respect a user's off switch.
- Paths: `server/adapters/claude.ts`, `server/adapters/codex.ts`, `server/adapters/antigravity.ts`, `server/adapters/cursor.ts`, `server/adapters/ollama.ts`, `server/adapters/anthropic-api.ts`, `server/adapters/openai-api.ts`, `server/adapters/gemini-api.ts`, `server/adapters/freellm.ts`, `server/adapters/api.ts`, `server/adapters/models.ts`, `server/adapters/simulated.ts`, `server/adapters/simulated`, `server/engine/providers.ts`, `server/engine/settle.ts`
- Interface: types.ts Adapter: capabilities, run(task, prompt, ctx) streaming events, quota(), health().
- External deps and env var names: Claude Code, Codex, agy, Cursor CLIs; Anthropic, OpenAI, Gemini APIs; env HARNESS_ANTHROPIC_API_KEY, HARNESS_OPENAI_API_KEY, HARNESS_GEMINI_API_KEY, HARNESS_FREELLM_API_KEY
- What to parameterise: Reuse the Adapter interface, SSE parser and recorded-stream test approach for any multi-provider app; vendor flags drift quickly.
- Gotchas: agy headless: async image-generator subagents never resolve at stdin EOF, so forbid async subagents and require scripted rendering; passing --dangerously-skip-permissions on every agy run let read-only steps run commands (ADR-0017: pass only when the step may edit and --help lists the flag).
- Tests that exist: tests/runtime/adapters.test.ts, antigravity-cli.test.ts, cursor-cli.test.ts, claude-tools.test.ts, provider-settle.test.ts, provider-first-find.test.ts, local-cli.test.ts, model-refresh.test.ts; recorded streams under tests/runtime/fixtures (agy, claude, codex jsonl; ollama-chat.ndjson; anthropic-sse.txt; openai-sse.txt). Never tested against live providers.
- Scores: reuse 4, maturity 4, coupling medium, effort L

### validation-verification-pipeline (Three-stage output validation with discipline checks and auto-repair)

- Summary: Every model output passes structural checks, then deterministic checks (allow-listed test command with output parsing for 8 test runners), then a semantic critic on a different provider. Discipline checks demand evidence, claims and red/green. autoRepair fixes mechanical slips in code (missing viewport tag, trailing JSON commas, unclosed fence) instead of re-asking, kept only if the structural checks then pass. Refine loops are bounded to 5 rounds; duel and council compare providers; blame and credit go only to maker steps (retract-before-recount).
- Paths: `server/brain/validation.ts`, `server/brain/discipline.ts`, `server/engine/discipline.ts`, `server/brain/autoRepair.ts`, `server/brain/refine.ts`, `server/engine/refine.ts`, `server/engine/duel.ts`, `server/brain/blame.ts`
- Interface: validate(output, rules) returning structured findings; autoRepair(text, kind) returning text or null; refine(state) returning next step with a hard cap.
- External deps and env var names: none
- What to parameterise: Keep the staged design; swap the check catalogue.
- Gotchas: the Accept/Reject click blamed every step and a changed verdict was counted twice (fix: makerTaskIds, retract-before-recount); skip the critic on change lists or the loop runs away.
- Tests that exist: tests/brain/validation.test.ts, discipline.test.ts, auto-repair.test.ts, refine.test.ts, blame.test.ts, tests/runtime/critic.test.ts, auto-repair.test.ts, refine.test.ts, duel.test.ts, council.test.ts, verdict-blame.test.ts.
- Scores: reuse 4, maturity 5, coupling medium, effort L

### usage-ledger-metering (Usage ledger with metered adapter choke point and background budget gate)

- Summary: A Proxy-metered adapter choke point records one UsageRecord per model call (tokens, cost, outcome); 90 days of rows with a durable daily rollup; 'saved' counters that distinguish modelled from measured savings; a background-AI budget gate stops unattended spend.
- Paths: `server/engine/ledger.ts`, `server/engine/bgBudget.ts`, `server/brain/usage.ts`, `server/engine/currency.ts`, `server/engine/diagnosticsUsage.ts`
- Interface: ledger.ts: wrap(adapter) returning a metered adapter; record(usage); rollup(day); bgBudget.ts: allow(kind, now).
- External deps and env var names: none
- What to parameterise: Reusable in any app that calls LLMs; rename vocab.
- Gotchas: meter at one choke point so no call escapes; failed calls still cost.
- Tests that exist: tests/runtime/ledger.test.ts, ledger-critic.test.ts, ledger-outcomes.test.ts, savings.test.ts, usage-parsing.test.ts, usage-route.test.ts, background-budget.test.ts, background-spend.test.ts, background-strikes.test.ts, failed-cost.test.ts, tests/brain/usage.test.ts.
- Scores: reuse 5, maturity 5, coupling medium, effort M

### token-economy-rules (Prompt economy rules (by-need prompts, middle-cut truncation, light runs))

- Summary: A set of measured rules for cutting model cost: prompt only what a step needs, upstream views instead of raw outputs, cut from the middle (fitMiddle) rather than the end, remember context limits per provider, lightRun (Haiku, no tools) for housekeeping, token estimates learned from reported usage, unchanged-work gates. Each rule is backed by an audit script and a change record with numbers.
- Paths: `server/brain/assemble.ts`, `server/brain/upstreamView.ts`, `server/brain/lightRun.ts`, `server/brain/estimates.ts`, `server/brain/text.ts`, `server/brain/instructionParts.ts`, `scripts/audit-tokens.ts`, `scripts/audit-prompts.ts`, `scripts/audit-upstream.ts`
- Interface: assemble.ts builds prompts from named parts with budgets; fitMiddle(text, budget).
- External deps and env var names: none
- What to parameterise: Reusable as a prompt-assembly library.
- Gotchas: truncating the end of a prompt lost the conclusions; housekeeping calls had run on the full model with full tools.
- Tests that exist: tests/runtime/upstream-view.test.ts, tests/brain/upstream-view.test.ts, light-run.test.ts, skill-prompt-size.test.ts, estimate-tokens.test.ts, context-limit.test.ts. Change records in docs/changes/P3-light-housekeeping.md, P1-ledger-r2.md and others.
- Scores: reuse 4, maturity 4, coupling medium, effort M

### bm25-memory-layer (BM25 memory with privacy gate, relevance floor and human-accepted proposals)

- Summary: Long-term memory ranked by words (BM25) plus freshness, use count and what became of the work; optional by-meaning matching with a local Ollama embedding model (ADR-0013), never a hosted service. Features: BM25 search, a privacy gate (standard, sensitive, local_only), a relevance floor (2 shared stems, or a title hit, or a brand/constraint note), a weak_match skip reason, an extracted-notes parser that treats model output as untrusted, proposals a human accepts, 180-day expiry, document memory, and an optional external Hindsight (vectorize.io) bank bounded to 6 s, best effort, standard privacy only.
- Paths: `server/brain/memory.ts`, `server/brain/memoryIndex.ts`, `server/brain/memoryMeaning.ts`, `server/engine/memory.ts`, `server/engine/memoryRecall.ts`, `server/engine/memoryDocs.ts`, `server/engine/memoryTidy.ts`, `server/engine/hindsight.ts`
- Interface: recall(query, memories, now) with floor; extract(output) returning proposals; Hindsight client with timeout.
- External deps and env var names: Hindsight API (optional); secret key hindsight:apiKey; Ollama embedding model (optional, local)
- What to parameterise: Reusable as is for any agent app.
- Gotchas: injecting a note on one shared word (the Answer shape note on every question) needed the relevance floor and no scaffold text in the query (-35% memory characters).
- Tests that exist: tests/brain/memory.test.ts, memory-index.test.ts, memory-meaning.test.ts, tests/runtime/memory-store.test.ts, memory-tidy.test.ts, memory-documents.test.ts, memory-learning.test.ts, hindsight.test.ts, memory-prompts.test.ts. docs/changes/P2-memory-relevance-floor.md records the relevance fix.
- Scores: reuse 4, maturity 5, coupling medium, effort L

### skills-library-and-safety-scan (SKILL.md skills library with versioned safety scan)

- Summary: Skills in the SKILL.md format, installable from a GitHub repo with duplicate detection, scanned by a versioned rule set (SAFETY_RULES_VERSION = 1) before use, indexed for relevance, with an eval script for skill quality and a 4 MB body limit.
- Paths: `server/brain/skills.ts`, `server/brain/skillSafety.ts`, `server/brain/skillIndex.ts`, `server/brain/skillSense.ts`, `server/brain/skillAudit.ts`, `server/engine/skills.ts`, `server/engine/skillSafety.ts`, `server/engine/projectSkills.ts`, `scripts/evals/skills.mts`
- Interface: skillSafety.ts: scan(skill) returning findings; engine/skills.ts: install, list, apply.
- External deps and env var names: GitHub (repo install)
- What to parameterise: Make the rule list pluggable.
- Gotchas: bump SAFETY_RULES_VERSION to force a re-scan of installed skills.
- Tests that exist: tests/runtime/skills.test.ts, skills-github.test.ts, skill-improve.test.ts, skill-review.test.ts, skill-sense.test.ts, skills-scale.test.ts, tests/brain/skill-safety.test.ts, skill-hooking.test.ts, skill-scale.test.ts.
- Scores: reuse 4, maturity 4, coupling medium, effort M

### prompt-library-evidence-loop (Prompt library with an evidence-gated review loop)

- Summary: A prompt library with a daily review cycle that is evidence-gated: hasFreshEvidence and promptEvidenceHash mean the same evidence is never reviewed twice. The seed corpora (server/seed/prompts*.ts) are large but their provenance was not verified.
- Paths: `server/engine/prompts.ts`, `server/brain/promptEvidence.ts`, `server/seed`, `scripts/audit-prompts.ts`
- Interface: promptEvidenceHash(evidence), hasFreshEvidence(prompt, now).
- External deps and env var names: none
- What to parameterise: Reuse the evidence-hash gate for any recurring background job; do not ship the seed corpora without checking licences.
- Gotchas: the cycle once sent 5 prompts a day to background jobs blindly (150 jobs per 30 days).
- Tests that exist: tests/runtime/prompts.test.ts, prompts-awesome.test.ts, prompts-sources.test.ts, prompt-evidence.test.ts, tests/brain/prompt-evidence.test.ts, prompt-rules.test.ts.
- Scores: reuse 3, maturity 3, coupling medium, effort M

### needs-you-approvals-inbox (Needs You approvals inbox (human gates))

- Summary: A single inbox of items needing a human: paid_overflow, auth, clarify, failure, gate and interrupted. Each approval has options, a deadline behaviour and an audit trail; remote keys can only give advisory suggestions on human-only choices.
- Paths: `server/engine/approvals.ts`, `server/engine/questions.ts`, `server/brain/ask.ts`
- Interface: createApproval(kind, options), resolve(id, choice, actor).
- External deps and env var names: none
- What to parameterise: Reusable as a generic human-in-the-loop queue.
- Gotchas: answer_question once approved paid overflow without a human; use the grant matrix.
- Tests that exist: tests/runtime/needs-you.test.ts, ask-first.test.ts, ask-midjob.test.ts, tests/brain/ask-first.test.ts, questions-split.test.ts.
- Scores: reuse 4, maturity 4, coupling medium, effort M

### deterministic-tool-steps (Deterministic tool steps with {{steps.x.json}} templating)

- Summary: Workflow steps that call an MCP tool or connector directly with no model in between, with {{steps.<id>.json...}} templating over earlier outputs, risk read from the tool definition, and consent gates.
- Paths: `server/brain/toolStep.ts`, `server/brain/template.ts`, `server/engine/toolHost.ts`, `server/engine/plugins.ts`, `server/brain/plugins.ts`, `server/brain/workflows.ts`, `server/engine/workflows.ts`
- Interface: template.ts: render(template, context); toolStep.ts: plan and policy.
- External deps and env var names: mcp-client-hub; api-connector-runtime
- What to parameterise: Reusable for any pipeline with scripted steps.
- Gotchas: a write step must never be auto-retried after a dropped connection.
- Tests that exist: tests/runtime/tool-steps.test.ts, connector-workflows.test.ts, workflows.test.ts, workflow-draft.test.ts, tests/brain/template.test.ts, step-reads.test.ts.
- Scores: reuse 4, maturity 4, coupling medium, effort M

### image-video-generation-engines (Image and video generation engines)

- Summary: Image generation (Gemini Imagen 3 predict and Nano Banana, fal.ai queue, ComfyUI) and video generation (fal.ai models including Seedance, Kling, Veo, Wan, Luma Ray 2, Minimax Hailuo; Veo and Sora via videogen.ts) with cost tracking, plus Remotion project export.
- Paths: `server/adapters/gemini-api.ts`, `server/adapters/fal-images.ts`, `server/adapters/comfyui.ts`, `server/engine/videogen.ts`, `server/engine/comfy.ts`, `server/brain/falImages.ts`, `server/brain/video.ts`, `server/brain/remotionExport.ts`
- Interface: adapter run() with kind image or video; FAL_MODELS map.
- External deps and env var names: fal.ai; Gemini API; ComfyUI; env HARNESS_FAL_API_KEY
- What to parameterise: Model lists drift quickly.
- Gotchas: media calls are expensive, route through ledger and cost gate.
- Tests that exist: tests/runtime/gemini-images.test.ts, fal-images.test.ts, comfy.test.ts, native-video.test.ts, video-jobs.test.ts, video-composed.test.ts, remotion-project.test.ts, media-spend.test.ts.
- Scores: reuse 3, maturity 3, coupling medium, effort M

### bm25-search-index (BM25 text search index)

- Summary: Small dependency-free BM25 search (153 lines) used for command search and memory.
- Paths: `server/engine/search.ts`, `server/brain/memoryIndex.ts`
- Interface: index(docs), search(query, k).
- External deps and env var names: none
- What to parameterise: Tokeniser and stemmer language settings.
- Gotchas: words only; by-meaning matching is a separate optional local-model layer (ADR-0013).
- Tests that exist: tests/runtime/search.test.ts, tests/brain/memory-index.test.ts.
- Scores: reuse 4, maturity 4, coupling low, effort S

### typed-api-contract-and-client (Typed route table shared by server and client with zod validation)

- Summary: shared/api.ts (1,710 lines) holds a ROUTES table and request and response types used by both the Express server and the React client; server/schemas.ts validates every body with zod; shared/domain.ts (3,147 lines, 163 exported types) is the vocabulary.
- Paths: `shared/api.ts`, `server/schemas.ts`, `server/control/schemas.ts`, `src/lib/api.ts`, `shared/domain.ts`
- Interface: ROUTES map from route id to method, path, schema; typed fetch wrapper in src/lib/api.ts.
- External deps and env var names: zod 3.25.76
- What to parameterise: Keep the pattern, replace the route set.
- Gotchas: one file imports zod/v4 while the rest use zod 3.
- Tests that exist: tests/foundation/api.test.ts, tests/runtime/api-contract.test.ts, http.test.ts.
- Scores: reuse 4, maturity 5, coupling medium, effort M

### nl-date-and-recurrence-parser (Natural-language date, time and recurrence parser)

- Summary: Pure parsing of 'every weekday at 9', 'tomorrow noon' and similar into rules and instants with an injected now and TZ handling; no dependency.
- Paths: `server/brain/dates.ts`, `server/brain/time.ts`, `server/brain/recurrence.ts`
- Interface: parseRecurrence(text), nextRun(rule, now), parseDate(text, now).
- External deps and env var names: none
- What to parameterise: Add locales.
- Gotchas: tests run with TZ=UTC.
- Tests that exist: tests/brain/recurrence.test.ts, intake.test.ts, brain-hardening.test.ts.
- Scores: reuse 4, maturity 4, coupling low, effort S

### results-folder-outbox-and-event-archive (Results folder outbox and event archive)

- Summary: Artifact and log file store: artifact bodies as files under <dataDir>/artifacts/<ws>/<id>.<ext>, size-capped append-buffered logs under logs/<ws>/<taskId>.log, attachments stored as attachments/<id>/<name> plus meta.json, and an outbox that also copies each delivered result into a user-chosen folder (OneDrive, Dropbox, Drive sync) without ever failing the job. officeText.ts reads text out of .docx/.xlsx/.pptx with a hand-rolled zip reader on node:zlib and hard caps.
- Paths: `server/engine/outbox.ts`, `server/engine/files.ts`, `server/engine/artifacts.ts`, `server/engine/attachments.ts`, `server/engine/officeText.ts`
- Interface: files.ts: write/read artifact body, appendLog; outbox.ts: deliver(artifact); attachments.ts: store(upload) returning an Attachment; officeText(buffer, ext) returning bounded text or null.
- External deps and env var names: node:zlib; node:fs
- What to parameterise: Rename directory layout constants.
- Gotchas: log writes are buffered and capped so a long-lived workspace never grows unbounded; an outbox failure is reported once as an event and swallowed by design.
- Tests that exist: tests/runtime/results-folder.test.ts, attachments.test.ts, office-text.test.ts, thumbs-lifecycle.test.ts.
- Scores: reuse 4, maturity 4, coupling medium, effort M

### electron-offscreen-pdf-video-renderer (Electron offscreen renderer for PDF and video)

- Summary: Hidden BrowserWindows with JavaScript disabled and network-denying sessions render HTML to PDF and frames to video.
- Paths: `electron/main.cjs`, `server/engine/renderDoc.ts`, `server/brain/renderDoc.ts`, `server/engine/designRender.ts`
- Interface: renderPdf(html), renderVideo(frames).
- External deps and env var names: electron
- What to parameterise: Keep.
- Gotchas: PDF table breaking left an empty bordered strip until the outline was drawn on the cells and not on an overflow:hidden box.
- Tests that exist: tests/runtime/design-render.test.ts, studio-pptx-render.test.ts, tests/brain/reportPrintFixes.test.ts.
- Scores: reuse 4, maturity 4, coupling medium, effort M

### report-studio-pdf-pptx-export (Report and deck studio (PDF, PPTX export))

- Summary: Deterministic report and deck builder with layouts, charts, fonts, QA checks and PPTX export (pptxgenjs 4.0.1) and PDF via the offscreen renderer; about 37k lines in server/report. Read only at the head level.
- Paths: `server/report`, `server/report/studio`, `server/engine/reportStudio.ts`, `shared/pptx.ts`, `shared/deck.ts`, `shared/deckChecks.ts`, `shared/report.ts`, `shared/studio.ts`
- Interface: buildReport(spec) returning html and optional pptx.
- External deps and env var names: pptxgenjs 4.0.1; @resvg/resvg-wasm 2.6.2; fontkit 2.0.4
- What to parameterise: Domain-heavy; extract the layout and QA engine only.
- Gotchas: not read in depth.
- Tests that exist: tests/brain/report*.test.ts, deck.test.ts, studio*.test.ts (about 40 studio files), tests/runtime/report.test.ts, studio-api.test.ts, studio-oracle.test.ts, studio-html-oracle.test.ts.
- Scores: reuse 3, maturity 4, coupling high, effort L

### static-site-compiler (Static site compiler and QA)

- Summary: Compiles a plan of sections and personalities into a static website with QA checks, merge and edit operations; about 26k lines plus 1,205 tests and 85 golden files. Intent detection was tuned from 51 of 204 false positives to 0 of 204.
- Paths: `server/site`, `server/brain/site`, `shared/site.ts`, `shared/siteOps.ts`, `shared/siteSections.ts`, `server/engine/siteJob.ts`, `server/engine/siteFiles.ts`, `tests/site`
- Interface: compileSite(plan) returning files.
- External deps and env var names: none
- What to parameterise: Domain-specific; consider for the content-seo lens.
- Gotchas: golden files must be regenerated deliberately.
- Tests that exist: tests/site (1,205 declarations), tests/runtime/site-*.test.ts, tests/brain/site-*.test.ts, golden files in tests/site/golden.
- Scores: reuse 2, maturity 4, coupling high, effort L

### electron-secure-shell (Hardened Electron shell with embedded server)

- Summary: Electron main embeds startServer() on a random loopback port, with a preload bridge exposing exactly openPath, pickFolder, platform and saveFile; electron-builder fuses (runAsNode false, asar integrity, onlyLoadAppFromAsar); Chromium spellchecker disabled on session-created; offline-capable CSP; powerSaveBlocker; safeStorage for secrets.
- Paths: `electron/main.cjs`, `electron/preload.cjs`, `electron/platform.cjs`, `server/index.ts`, `package.json`
- Interface: main.cjs: createWindow, startServer wiring; preload.cjs: contextBridge API; platform.cjs: OS helpers.
- External deps and env var names: electron 44.4.5; electron-builder 26.15.3; env HARNESS_EMBEDDED, HARNESS_USER_DATA, HARNESS_STATIC_DIR
- What to parameterise: Parameterise app id (dev.harness.desktop), port, window options.
- Gotchas: Chromium's spellchecker silently downloads a dictionary from Google (caught only by the offline smoke test); Finder-launched macOS apps lack shell PATH.
- Tests that exist: tests/shell/electron-main.test.ts, desktop-platform.test.ts; scripts/desktop-smoke.cjs launches the packaged app under xvfb and fails on any request that leaves 127.0.0.1 or any change to the bridge surface.
- Scores: reuse 5, maturity 5, coupling low, effort M

### pty-terminal-signin (In-app PTY terminal for CLI sign-in)

- Summary: Embedded xterm.js terminals backed by node-pty (optional) used to let the user sign in to provider CLIs inside the app, with secret masking and Windows tree-kill.
- Paths: `server/terminals.ts`, `server/adapters/install.ts`, `server/brain/signIn.ts`
- Interface: open(command), write, resize, kill.
- External deps and env var names: node-pty 1.1.0 (optional); @xterm/xterm 6
- What to parameterise: Make the command allow-list configurable.
- Gotchas: macOS arm64 needs prebuild and spawn-helper chmod 755.
- Tests that exist: tests/runtime/terminals-secrets.test.ts, terminals-windows-kill.test.ts, install.test.ts, claude-signin-steady.test.ts, tests/brain/sign-in.test.ts.
- Scores: reuse 3, maturity 4, coupling medium, effort M

### renderer-lib-routes-shortcuts-store (Renderer lib: router, shortcuts, desktop bridge, store)

- Summary: A small non-framework client toolkit: hash-route table, keyboard shortcut registry, desktop bridge wrapper, snapshot store with selectors, formatters and a theme switcher (dark default, light via data-theme).
- Paths: `src/lib/store.ts`, `src/lib/routes.ts`, `src/lib/shortcuts.ts`, `src/lib/desktop.ts`, `src/lib/api.ts`, `src/lib/format.ts`, `src/lib/theme.ts`
- Interface: routes.ts: route table and match; shortcuts.ts: register(keys, handler).
- External deps and env var names: react 19.3.0; vite 6.4.3
- What to parameterise: Swap route list.
- Gotchas: none recorded.
- Tests that exist: tests/foundation/store.test.ts, routes-shortcuts.test.ts, routes-memory.test.ts, format.test.ts, selectors-ui.test.ts, api.test.ts.
- Scores: reuse 4, maturity 4, coupling medium, effort M

### hosting-publish-vercel-railway (One-click publish to Vercel and Railway)

- Summary: Publishes a generated static site to Vercel (REST v13) or Railway using a token kept as hosting:<target> in the secret store; Railway has a 90,000 base64-character limit handled in code.
- Paths: `server/engine/hosting.ts`, `server/engine/siteApi.ts`
- Interface: publish(target, files) returning URL or error.
- External deps and env var names: Vercel REST v13; Railway API; secret key hosting:<target>
- What to parameterise: Add a target per provider.
- Gotchas: Railway payload limit; tokens must not appear in problem reports.
- Tests that exist: tests/runtime/hosting.test.ts, site-publish.test.ts. Only exercised against fakes.
- Scores: reuse 3, maturity 3, coupling medium, effort M

### installer-ci-pipeline (Installer CI/CD: verify workflow, Windows and macOS installers, Release publishing)

- Summary: Verify Taskmith CI (format check, Playwright install, tests, build, e2e, e2e:aha, Electron smoke under xvfb with chrome-sandbox setuid); installer workflows build NSIS (unsigned, one-click, per-user) and macOS arm64 DMG and ZIP on a macos-15 runner (ad-hoc signed unless MAC_CSC_LINK, MAC_CSC_KEY_PASSWORD, APPLE_ID, APPLE_APP_SPECIFIC_PASSWORD, APPLE_TEAM_ID are set) and publish to an installer-<branch> GitHub Release.
- Paths: `.github/workflows/ci.yml`, `.github/workflows/windows-installer.yml`, `.github/workflows/macos-installer.yml`, `package.json`, `.gitattributes`, `docs/decisions/0019-apple-silicon-installers-are-built-and-tested-on-macos.md`
- Interface: npm run dist scripts; workflow_dispatch triggers.
- External deps and env var names: GitHub Actions; electron-builder; git-lfs; secrets MAC_CSC_LINK, MAC_CSC_KEY_PASSWORD, APPLE_ID, APPLE_APP_SPECIFIC_PASSWORD, APPLE_TEAM_ID (names only)
- What to parameterise: Parameterise app name and branch naming.
- Gotchas: Actions artifact quota filled up so installers go to a Release; a DMG can only be built and tested on a macOS runner; installers/Taskmith-Setup.exe is a git-LFS pointer.
- Tests that exist: the workflows are the tests. Documented in ADR-0019 and docs/TESTING.md.
- Scores: reuse 4, maturity 4, coupling medium, effort M

### e2e-playwright-golden-path-harness (Playwright golden-path e2e with console and network guards)

- Summary: scripts/e2e.mjs (1,052 lines) drives golden paths and fails on any console error or off-loopback request; aha.mjs replays the PRD section 63 audit-by-morning flow; service-auth.mjs checks the door; perf.mjs measures.
- Paths: `scripts/e2e.mjs`, `scripts/aha.mjs`, `scripts/service-auth.mjs`, `scripts/perf.mjs`
- Interface: npm run e2e, npm run e2e:aha.
- External deps and env var names: playwright 1.56.1; env E2E_*, PERF_*
- What to parameterise: Replace the paths driven.
- Gotchas: none recorded.
- Tests that exist: run in CI as e2e and e2e:aha.
- Scores: reuse 4, maturity 4, coupling medium, effort M

### desktop-offline-smoke-test (Packaged-app offline smoke test)

- Summary: Launches the real Electron app under xvfb, fails if any request leaves 127.0.0.1 and verifies the preload bridge exposes exactly the four expected functions.
- Paths: `scripts/desktop-smoke.cjs`
- Interface: node scripts/desktop-smoke.cjs.
- External deps and env var names: env HARNESS_SMOKE*
- What to parameterise: Rename bridge function list.
- Gotchas: caught the Google spellchecker dictionary download.
- Tests that exist: it is the test, run in CI.
- Scores: reuse 4, maturity 5, coupling low, effort S

### test-infra-fixtures-and-cleanup (Test infrastructure: ManualClock, temp cleanup, fake services)

- Summary: node:test via tsx with a preload that deletes mkdtemp folders at process end (the suite once filled a disk with tens of thousands), a ManualClock, tempDir helper, fake long-running adapter, a fixed NOW, and a family of fake services (dns, api, mcp http and stdio, wordpress, shopify, youtube, google, meta, hermes) plus recorded CLI streams and an OpenAPI golden.
- Paths: `tests/tmp-cleanup.ts`, `tests/runtime/helpers.ts`, `tests/brain/fixtures.ts`, `tests/runtime/fixtures`, `tests/runtime/control-fixture.ts`
- Interface: npm test runs tsx --import ./tests/tmp-cleanup.ts --test 'tests/**/*.test.ts'.
- External deps and env var names: node:test; tsx 4.23.15
- What to parameterise: Lift tmp-cleanup.ts and helpers into a Foundry test kit.
- Gotchas: a failing run keeps its folders; Windows temp-dir lock cleanup needed a fix.
- Tests that exist: tests/foundation/tmp-cleanup.test.ts; the harness runs 523 test files (about 7,554 declarations).
- Scores: reuse 5, maturity 5, coupling low, effort M

### simulated-provider-demo-workspace (Simulated providers and demo workspace)

- Summary: A simulated adapter family and seeded demo workspace so the product can be shown and tested end to end with a frozen clock and no real provider.
- Paths: `server/adapters/simulated.ts`, `server/adapters/simulated`, `server/engine/demo.ts`, `server/seed`
- Interface: demo engine creation with seed data.
- External deps and env var names: none
- What to parameterise: Pattern only.
- Gotchas: demo and local must be isolated.
- Tests that exist: tests/runtime/demo-flow.test.ts, demo-switch.test.ts, demo-filler.test.ts, simulated-pictures.test.ts.
- Scores: reuse 3, maturity 4, coupling high, effort M

### agent-protocol-files-kit (Agent protocol files kit (CLAUDE.md, AGENTS.md, A.N.T. constitution, phase memory files))

- Summary: A set of repo-root files that steer coding agents: identical CLAUDE.md and AGENTS.md (read ARCHITECTURE and PRD first, follow ADRs, code decides and models only write, MADR 4.0, every behaviour change has a test, never commit secrets), a project constitution (A.N.T. 3-layer protocol, non-negotiables, core schema), phase checklists and SOPs.
- Paths: `CLAUDE.md`, `AGENTS.md`, `gemini.md`, `task_plan.md`, `findings.md`, `progress.md`, `architecture/SOP_SERVER_CORE.md`, `architecture/SOP_DESKTOP_SHELL.md`
- Interface: Markdown conventions only.
- External deps and env var names: none
- What to parameterise: Replace project names and rules.
- Gotchas: findings.md here contains personal data and a local path; do not copy it.
- Tests that exist: In use across phases 0 to 12 per progress.md.
- Scores: reuse 5, maturity 4, coupling low, effort S

### adr-decision-records (ADR tooling and MADR 4.0 records)

- Summary: MADR 4.0 decision records 0001 to 0019, each with a Confirmation section naming tests, plus code that lists and reads them in-app.
- Paths: `docs/decisions`, `shared/adr.ts`, `server/brain/adr.ts`, `server/engine/adr.ts`, `server/engine/adrFiles.ts`
- Interface: listAdrs(dir), parseAdr(text).
- External deps and env var names: none
- What to parameterise: Copy the template.
- Gotchas: none recorded.
- Tests that exist: tests/runtime/adr.test.ts, tests/brain/adr.test.ts, adr-docs.test.ts.
- Scores: reuse 5, maturity 5, coupling low, effort S

### change-record-and-spec-templates (Change records, specs and architecture ownership table)

- Summary: Per-work-package change records (The problem, What changed, Measured, Tests, Not done), research specs with verified/docs/inferred labels, a file-ownership table for parallel agents and a verification checklist, and honest 'current boundaries' sections.
- Paths: `docs/changes`, `docs/specs`, `docs/research`, `docs/ARCHITECTURE.md`, `docs/TESTING.md`
- Interface: Markdown templates.
- External deps and env var names: none
- What to parameterise: Copy templates.
- Gotchas: docs drift (README says about 930 tests, actual about 7,554).
- Tests that exist: About 8.5k lines under docs/changes. Some counts in README and TESTING.md are stale.
- Scores: reuse 5, maturity 4, coupling low, effort S

### agent-checkpoint-script (Agent checkpoint commit script)

- Summary: Commits only the given paths, retries on index.lock and push races.
- Paths: `scripts/checkpoint.sh`
- Interface: scripts/checkpoint.sh <message> <paths...>
- External deps and env var names: none
- What to parameterise: Remove the hard-coded trailer containing a session URL and model name.
- Gotchas: do not copy trailer as is.
- Tests that exist: None beyond use.
- Scores: reuse 3, maturity 3, coupling low, effort S

### spec-driven-pipeline (Spec-driven development pipeline)

- Summary: Pure decisions for spec-first requests (specify, clarify, plan, tasks, analyze under a constitution) with a consistency check: every rule has a task, every task serves a rule, sections present, no [needs answer] left.
- Paths: `server/brain/specdriven.ts`, `server/engine/specFiles.ts`, `shared/dev.ts`
- Interface: specdriven.ts: plan and analyze functions (pure).
- External deps and env var names: none
- What to parameterise: Rename.
- Gotchas: none recorded.
- Tests that exist: tests/brain/specdriven.test.ts, tests/runtime/spec-driven.test.ts.
- Scores: reuse 3, maturity 4, coupling medium, effort M

### creative-direction-engine (Creative direction engine (design and brand))

- Summary: Brand and creative direction logic (about 91 files in brain/creative, 18 in engine/creative); domain vertical, belongs to the experience lens.
- Paths: `server/brain/creative`, `server/engine/creative`, `shared/creative.ts`, `server/brain/brand.ts`, `server/engine/brand.ts`
- Interface: n/a
- External deps and env var names: none
- What to parameterise: Not reused.
- Gotchas: not read in depth.
- Tests that exist: tests/runtime/creative-*.test.ts, tests/brain/creative-*.test.ts, brand*.test.ts.
- Scores: reuse 1, maturity 3, coupling high, effort L

### city-world-visualization (Pixi isometric city visualisation)

- Summary: A Pixi.js 8 isometric 'city' that visualises jobs and providers; design lens territory.
- Paths: `src/world`, `tests/world`
- Interface: n/a
- External deps and env var names: pixi.js 8.21.0
- What to parameterise: Not reused.
- Gotchas: not read in depth.
- Tests that exist: tests/world/*.test.ts (input, inspector, render, roads, scene).
- Scores: reuse 1, maturity 3, coupling high, effort L

## Not reusable

- Product domain: Job/Task/Provider vocabulary, `server/brain/jobs.ts`, `planner.ts`, `intake.ts` (intent parsing tuned to this product), and the 14-status task state machine. Reuse only the patterns.
- Creative and brand engines: `server/brain/creative` (91 files), `server/engine/creative`, `shared/creative.ts`, brand modules. Belong to the experience lens and are deeply coupled to the product's studio.
- Report studio, deck and site compilers (`server/report`, `server/report/studio`, `server/site`, `server/brain/site`): large and tied to Taskmith's content model; possibly mine for layout and QA ideas.
- World visualisation `src/world` and `src/features/*`: product UI.
- `server/seed/*` prompt corpora and connector template data: big, provenance unverified.
- Provider-specific adapter flags (agy, Codex app-server, Claude usage feed): drift fast, valuable only as an example of recorded-stream testing.
- `legacy/v0`: superseded prototype.
- `installers/Taskmith-Setup.exe`: LFS pointer, nothing to reuse.
- The `harness` naming (`HARNESS_*`, `X-Harness-*`, `dev.harness.desktop`) is baked in everywhere and must be parameterised on extraction.

## Risks and secrets hygiene

- No real credentials were found in tracked files. A grep of tracked files for common key shapes matched only test fixtures: fake Google-style key prefixes in `tests/runtime/connector-youtube.test.ts` and `tests/runtime/fixtures/fake-youtube.ts`, the documented AWS example key in `tests/runtime/hindsight.test.ts`, and a fake `sk-ant-` string in `tests/brain/control.test.ts`. Do not copy these into Foundry as if they were real shapes.
- `findings.md` contains personal data (a git user email, a Google account email and a local Windows username path). Do not copy it into a template.
- No `.env` files are tracked; `.gitignore` covers node_modules, dist, release*, .harness/, .tmp/, output/, images/.
- `scripts/checkpoint.sh` embeds a session URL and model name trailer.
- `installers/Taskmith-Setup.exe` is a 106 MB git-LFS pointer; the Windows build is unsigned and the macOS build is ad-hoc signed unless Apple secrets are set.
- Doc staleness: README and TESTING.md test counts are far off; PRD is 3,129 lines and was not read in full.
- Integrations with WordPress, Shopify, Google, Meta, YouTube, Vercel, Railway, Hindsight and every provider CLI were verified only against fakes and recorded formats.
- Large single files (`server/http.ts` 2,127 lines, `server/brain/scheduler.ts` 2,182, `shared/domain.ts` 3,147) are hard to lift; extract by function not by file.
- JSON-in-a-column entity tables are flexible but cannot be queried by field without scanning.
- Single-process design: everything (tick, push queue, watchers) shares one Node event loop and one SQLite writer.

Secret findings (path and kind only, no values):

- `findings.md`: personal data: a git user email, a Google account email and a local Windows username path (values not copied)
- `tests/runtime/connector-youtube.test.ts`: fake Google-style API key prefix used as a test fixture (not a real key)
- `tests/runtime/fixtures/fake-youtube.ts`: fake Google-style API key prefix used as a test fixture (not a real key)
- `tests/runtime/hindsight.test.ts`: documented AWS example access key id used as a redaction fixture (not a real key)
- `tests/brain/control.test.ts`: fake sk-ant style string used as a test fixture (not a real key)
- `installers/Taskmith-Setup.exe`: git-LFS pointer to a 106 MB unsigned installer binary (not a secret; binary absent from the clone)

## Coverage

- Read in full or nearly in full: CLAUDE.md, AGENTS.md, gemini.md, task_plan.md, findings.md, progress.md, PRODUCT.md, README.md, package.json, tsconfig.json, vite.config.ts, .gitignore, .gitattributes, architecture/SOP_*.md, docs/ARCHITECTURE.md (976 lines), docs/TESTING.md, .github/workflows/ci.yml, server/access.ts, server/db.ts (to line 330 plus migration notes), server/secrets.ts, server/redact.ts, electron/preload.cjs, electron/platform.cjs, tests/runtime/helpers.ts, tests/tmp-cleanup.ts.
- Read at head or key-section level: server/http.ts, server/index.ts, server/net/*, server/control/*, server/integrations/*, server/adapters/*, server/engine/* (heads of about 25 files), server/brain/* (heads of about 20 files), server/remote*.ts, server/telegram.ts, server/terminals.ts, server/mcp.ts, shared/domain.ts and shared/api.ts (identifiers), electron/main.cjs, scripts/*, src/lib/*, windows-installer.yml and macos-installer.yml (heads), ADRs 0001, 0002, 0003, 0008, 0009, 0011, 0013, 0016, 0017, 0018, 0019, about 20 docs/changes records, docs/specs and docs/research heads.
- Listed and sized only (design or domain lens, or too large): server/brain/creative (91 files), server/report and server/report/studio (88 files), server/site (sections, personalities, qa, targets), server/brain/site, server/engine/creative, src/components/ui, src/world, src/features/*, src/app/*, src/styles (tokens.css head only), tests/site/golden (85 generated files), tests/site/fixtures.
- Skipped with reason: legacy/v0 (superseded prototype, excluded from tsconfig, imported by nothing), server/seed prompt corpora (very large, provenance unverified), package-lock.json (versions resolved by grep only), docs/*.png and docs/brand images, installers/Taskmith-Setup.exe (git-LFS pointer, binary absent), node_modules and build output.
- Counts measured: 1,937 tracked files; about 586k lines of ts and tsx; 523 test files with about 7,554 it/test declarations (brain 3,218, runtime 2,613, site 1,205, pages 335).
- Not found: TODO.md and WORK_LOG.md named in the task do not exist in this repo; PRD exists only as docs/PRD.md (3,129 lines) and was read at heading level only.
- Secret scan: grep of tracked files for key-shape patterns found only test fixtures; no .env files are tracked. Personal data was found in findings.md (path and kind recorded only).
