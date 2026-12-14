# ai-llm  (59 modules in 16 repos)

Each entry: repo / module id, scores, source paths, summary, interface, external deps, what to parameterise.

## content-machine / llm-gateway-failover  [platform]  reuse=5 maturity=5 coupling=low effort=M
- name: LLM gateway with provider failover, tiers and budget guard
- paths: tools/lib_llm.py
- summary: The single door to models: generate_text, generate_json, extract_json, provider_status. Chain Anthropic then Gemini with a failed provider moved last for a 120s cooldown, tiers quality and fast, typed LLMError codes (provider_busy, quota, rejected, budget, not_configured) with retry_after, a monthly INR budget guard, placeholder-key rejection (real keys must start sk-ant- or AIza), and a remembered Gemini key refusal in app_settings so a billing-held key stops looking configured.
- interface: lib_llm.generate_text(prompt, tier=...), generate_json(...), extract_json(text), provider_status(); LLMError(code, retry_after).
- external: anthropic >=1.0, env: ANTHROPIC_API_KEY, GEMINI_API_KEY, LLM_PROVIDER, ANTHROPIC_MODEL (claude-opus-5), ANTHROPIC_MODEL_FAST (claude-haiku-4-5), ANTHROPIC_EFFORT, GEMINI_MODEL (gemini-flash-latest), GEMINI_MODEL_FAST, MONTHLY_BUDGET_INR, USD_INR_RATE, AI_KEY_PROBE
- parameterise: Provider chain and model names; budget currency and unit (INR here); remove app_settings coupling for the refusal memory or keep it behind a KV interface.
- evidence: Tests: test_lib_llm. Gotchas: Gemini billing-hold refusals look 'configured' without the remembered-refusal fix; older docs (architecture/*.md, findings.md) mention gpt-4o routing, which is stale; read the first ~330 lines plus outline.

## harness / subprocess-runner-and-env-stripping  [platform]  reuse=5 maturity=5 coupling=low effort=M
- name: Safe CLI subprocess runner with env stripping and process-tree kill
- paths: server/adapters/process.ts, server/adapters/env.ts, server/adapters/install.ts, server/adapters/types.ts
- summary: Runs vendor CLIs without a shell, prompt on stdin, in their own process group, with killTree (taskkill /T on Windows). providerEnvironment() strips *_API_KEY, cloud and AWS credentials, ELECTRON_RUN_AS_NODE and CLAUDECODE so a subscription CLI never silently bills an API key and nested sessions start. Command resolution honours PATHEXT first on Windows and runs npm shims via node.
- interface: process.ts: run(command, args, stdin, options) with timeout and killTree; env.ts: providerEnvironment(base); types.ts: Adapter interface.
- external: node:child_process, env CLAUDECODE, ELECTRON_RUN_AS_NODE (stripped)
- parameterise: Keep intact; make the stripped-env list configurable. GOTCHAS: whichAll() checked extensionless files first, so resolveCommand('codex') read a #!/bin/sh shim and failed with ENOENT spawn /bin/sh (fix: PATHEXT first, find the package bin, run via node); a Finder-launched macOS app has no shell-profile PATH; nested Claude Code refuses to start unless CLAUDECODE is removed.
- evidence: TESTS: tests/runtime/adapters.test.ts, adapters-hardening.test.ts, command-resolution-windows.test.ts, cursor-cli.test.ts, antigravity-cli.test.ts, terminals-windows-kill.test.ts, install.test.ts. ADR-0003.

## harness / usage-ledger-metering  [platform]  reuse=5 maturity=5 coupling=medium effort=M
- name: Usage ledger with metered adapter choke point and background budget gate
- paths: server/engine/ledger.ts, server/engine/bgBudget.ts, server/brain/usage.ts, server/engine/currency.ts, server/engine/diagnosticsUsage.ts
- summary: A Proxy-metered adapter choke point records one UsageRecord per model call (tokens, cost, outcome); 90 days of rows with a durable daily rollup; 'saved' counters that distinguish modelled from measured savings; a background-AI budget gate stops unattended spend.
- interface: ledger.ts: wrap(adapter) returning a metered adapter; record(usage); rollup(day); bgBudget.ts: allow(kind, now).
- external: 
- parameterise: Reusable in any app that calls LLMs; rename vocab. GOTCHAS: meter at one choke point so no call escapes; failed calls still cost.
- evidence: TESTS: tests/runtime/ledger.test.ts, ledger-critic.test.ts, ledger-outcomes.test.ts, savings.test.ts, usage-parsing.test.ts, usage-route.test.ts, background-budget.test.ts, background-spend.test.ts, background-strikes.test.ts, failed-cost.test.ts, tests/brain/usage.test.ts.

## content-machine / llm-cost-ledger-budget  [platform]  reuse=5 maturity=4 coupling=low effort=S
- name: Per-call LLM cost ledger and monthly budget status
- paths: tools/lib_usage.py, tools/api_usage.py
- summary: Every model call is recorded in llm_usage with USD as the source of truth and INR via a manual rate. A PRICES table carries a source URL and checked date per entry; a model with no price is stored with priced=0 rather than guessed. Summaries and group_by feed the dashboard and the gateway's budget guard.
- interface: record(...) per call, summary/group_by queries, budget status; REST router api_usage.py; dashboard usage queries.
- external: env: MONTHLY_BUDGET_INR, USD_INR_RATE
- parameterise: PRICES table (lists claude-opus-5, claude-sonnet-5, claude-fable-5-1, claude-haiku-4-5, gemini-2.5-flash/pro/flash-lite and others); currency; a hardcoded USD_INR default of 94.69 must become config.
- evidence: Tests: no test file named for it (test_picture_costs and test_lib_llm are nearby; not verified). Gotchas: AI image cost was ~2x the UI figure because a silent auto-remake was not counted; unpriced models must never read as free.

## harness / validation-verification-pipeline  [platform]  reuse=4 maturity=5 coupling=medium effort=L
- name: Three-stage output validation with discipline checks and auto-repair
- paths: server/brain/validation.ts, server/brain/discipline.ts, server/engine/discipline.ts, server/brain/autoRepair.ts, server/brain/refine.ts, server/engine/refine.ts, server/engine/duel.ts, server/brain/blame.ts
- summary: Every model output passes structural checks, then deterministic checks (allow-listed test command with output parsing for 8 test runners), then a semantic critic on a different provider. Discipline checks demand evidence, claims and red/green. autoRepair fixes mechanical slips in code (missing viewport tag, trailing JSON commas, unclosed fence) instead of re-asking, kept only if the structural checks then pass. Refine loops are bounded to 5 rounds; duel and council compare providers; blame and credit go only to maker steps (retract-before-recount).
- interface: validate(output, rules) returning structured findings; autoRepair(text, kind) returning text or null; refine(state) returning next step with a hard cap.
- external: 
- parameterise: Keep the staged design; swap the check catalogue. GOTCHAS: the Accept/Reject click blamed every step and a changed verdict was counted twice (fix: makerTaskIds, retract-before-recount); skip the critic on change lists or the loop runs away.
- evidence: TESTS: tests/brain/validation.test.ts, discipline.test.ts, auto-repair.test.ts, refine.test.ts, blame.test.ts, tests/runtime/critic.test.ts, auto-repair.test.ts, refine.test.ts, duel.test.ts, council.test.ts, verdict-blame.test.ts.

## harness / bm25-memory-layer  [platform]  reuse=4 maturity=5 coupling=medium effort=L
- name: BM25 memory with privacy gate, relevance floor and human-accepted proposals
- paths: server/brain/memory.ts, server/brain/memoryIndex.ts, server/brain/memoryMeaning.ts, server/engine/memory.ts, server/engine/memoryRecall.ts, server/engine/memoryDocs.ts, server/engine/memoryTidy.ts, server/engine/hindsight.ts
- summary: Long-term memory ranked by words (BM25) plus freshness, use count and what became of the work; optional by-meaning matching with a local Ollama embedding model (ADR-0013), never a hosted service. Features: BM25 search, a privacy gate (standard, sensitive, local_only), a relevance floor (2 shared stems, or a title hit, or a brand/constraint note), a weak_match skip reason, an extracted-notes parser that treats model output as untrusted, proposals a human accepts, 180-day expiry, document memory, and an optional external Hindsight (vectorize.io) bank bounded to 6 s, best effort, standard privac…
- interface: recall(query, memories, now) with floor; extract(output) returning proposals; Hindsight client with timeout.
- external: Hindsight API (optional), secret key hindsight:apiKey, Ollama embedding model (optional, local)
- parameterise: Reusable as is for any agent app. GOTCHAS: injecting a note on one shared word (the Answer shape note on every question) needed the relevance floor and no scaffold text in the query (-35% memory characters).
- evidence: TESTS: tests/brain/memory.test.ts, memory-index.test.ts, memory-meaning.test.ts, tests/runtime/memory-store.test.ts, memory-tidy.test.ts, memory-documents.test.ts, memory-learning.test.ts, hindsight.test.ts, memory-prompts.test.ts. docs/changes/P2-memory-relevance-floor.md records the relevance fix.

## nitksaa / ai-inference-client-guardrails  [platform]  reuse=5 maturity=4 coupling=low effort=M
- name: LLM inference client with kill switch, typed unavailability, timeouts and PII-safe tracing
- paths: src/lib/ai/client.ts, src/lib/ai/types.ts, src/lib/ai/drivers/bedrock.ts, src/lib/ai/drivers/sarvam.ts, src/lib/ai/drivers/local.ts, src/lib/ai/trace.ts, src/lib/ai/json.ts, src/lib/ai/index.ts, tests/unit/ai/
- summary: createInferenceClient never throws and returns a discriminated {available:false, reason} (driver_local, disabled, not_configured, timeout, rate_limited, provider_error, empty_response, invalid_output, refused); the local driver is checked first at zero cost; the ai_assists_enabled kill switch is read lazily and a read failure means OFF; 15 s timeout, 2 attempts with 300 ms delay only for retryable errors, temperature 0; Bedrock via Converse API with lazy SDK import and instance-role credentials, Sarvam via OpenAI-shaped fetch; Langfuse tracing via plain fetch with input stored only as a SHA-2…
- interface: createInferenceClient(), client.complete({system, user, ...}), aiStatus(), parseJsonObject (first balanced object, strips fences), flushTraces().
- external: @aws-sdk/client-bedrock-runtime, AI_DRIVER, BEDROCK_REGION, BEDROCK_MODEL_ID, SARVAM_API_KEY, SARVAM_BASE_URL, SARVAM_MODEL_ID, LANGFUSE_PUBLIC_KEY, LANGFUSE_SECRET_KEY, LANGFUSE_HOST
- parameterise: Default BEDROCK_MODEL_ID is a pinned Claude Sonnet 4.5 APAC inference profile; change per account. Consider adding an Anthropic-direct driver; the interface already allows it.
- evidence: tests/unit/ai (11 files); AI never decides, sends, merges or writes contact data, every path degrades to manual entry.

## vep / ai-gateway-http-client  [platform]  reuse=5 maturity=4 coupling=low effort=S
- name: AI gateway HTTP client with per-call deadlines
- paths: apps/api/src/shared/gateway-client.ts, apps/api/test/gateway-timeout.test.ts
- summary: AiGatewayClient interface and HttpAiGatewayClient with a DEFAULT_TIMEOUTS table (complete 45s via AI_GATEWAY_TIMEOUT_MS, embed 20s, stt 60s, tts 30s, ocr 30s, health 5s, killSwitch 10s) using AbortSignal.timeout and a GatewayTimeoutError mapped to 503 tutor_unavailable. Born from a hang where slow upstream calls accumulated while users retried. No auth header (relies on private network).
- interface: AiGatewayClient { complete, embed, stt, tts, ocr, health, killSwitch }, HttpAiGatewayClient, GatewayTimeoutError
- external: env AI_GATEWAY_URL, env AI_GATEWAY_TIMEOUT_MS
- parameterise: Add a bearer or mTLS header; add retry with jitter and a circuit breaker; endpoint list.
- evidence: gateway-timeout.test.ts

## content-machine / cm-generation-progress  [experience]  reuse=4 maturity=4 coupling=low effort=S
- name: Slow-job progress and honest AI errors
- paths: dashboard/src/pages/studio/GenerationProgress.jsx, dashboard/src/ui/ai.jsx, dashboard/src/api/errors.js
- summary: Clock-driven step list with typical durations and an explicit 'Stop waiting' that states cost still counts; GenerationError via friendlyAiError; AiOffNote with recheck when AI is unconfigured.
- interface: 
- external: 
- parameterise: Step names and durations, provider error codes.
- evidence: Files read; copy is explicit about cost and what is kept.

## harness / llm-provider-adapters  [platform]  reuse=4 maturity=4 coupling=medium effort=L
- name: Provider adapters: CLIs, local models and paid APIs behind one interface
- paths: server/adapters/claude.ts, server/adapters/codex.ts, server/adapters/antigravity.ts, server/adapters/cursor.ts, server/adapters/ollama.ts, server/adapters/anthropic-api.ts, server/adapters/openai-api.ts, server/adapters/gemini-api.ts, server/adapters/freellm.ts, server/adapters/api.ts, server/adapters/models.ts, server/adapters/simulated.ts, server/adapters/simulated, server/engine/providers.ts, server/engine/settle.ts
- summary: One Adapter interface over Claude Code (--setting-sources user --strict-mcp-config), Codex, Antigravity agy (stream-json), Cursor, Ollama (127.0.0.1:11434), Anthropic and OpenAI APIs (SSE in adapters/api.ts), Gemini API, and a FreeLLM gateway, plus a simulated adapter family that powers the demo workspace. Provider enable gating (ADR-0016): switch on a signed-in CLI once (settled list in meta), never switch on paid APIs by discovery, respect a user's off switch.
- interface: types.ts Adapter: capabilities, run(task, prompt, ctx) streaming events, quota(), health().
- external: Claude Code, Codex, agy, Cursor CLIs, Anthropic, OpenAI, Gemini APIs, env HARNESS_ANTHROPIC_API_KEY, HARNESS_OPENAI_API_KEY, HARNESS_GEMINI_API_KEY, HARNESS_FREELLM_API_KEY
- parameterise: Reuse the Adapter interface, SSE parser and recorded-stream test approach for any multi-provider app; vendor flags drift quickly. GOTCHAS: agy headless: async image-generator subagents never resolve at stdin EOF, so forbid async subagents and require scripted rendering; passing --dangerously-skip-permissions on every agy run let read-only steps run commands (ADR-0017: pass only when the step may …
- evidence: TESTS: tests/runtime/adapters.test.ts, antigravity-cli.test.ts, cursor-cli.test.ts, claude-tools.test.ts, provider-settle.test.ts, provider-first-find.test.ts, local-cli.test.ts, model-refresh.test.ts; recorded streams under tests/runtime/fixtures (agy, claude, codex jsonl; ollama-chat.ndjson; anth…

## harness / token-economy-rules  [platform]  reuse=4 maturity=4 coupling=medium effort=M
- name: Prompt economy rules (by-need prompts, middle-cut truncation, light runs)
- paths: server/brain/assemble.ts, server/brain/upstreamView.ts, server/brain/lightRun.ts, server/brain/estimates.ts, server/brain/text.ts, server/brain/instructionParts.ts, scripts/audit-tokens.ts, scripts/audit-prompts.ts, scripts/audit-upstream.ts
- summary: A set of measured rules for cutting model cost: prompt only what a step needs, upstream views instead of raw outputs, cut from the middle (fitMiddle) rather than the end, remember context limits per provider, lightRun (Haiku, no tools) for housekeeping, token estimates learned from reported usage, unchanged-work gates. Each rule is backed by an audit script and a change record with numbers.
- interface: assemble.ts builds prompts from named parts with budgets; fitMiddle(text, budget).
- external: 
- parameterise: Reusable as a prompt-assembly library. GOTCHAS: truncating the end of a prompt lost the conclusions; housekeeping calls had run on the full model with full tools.
- evidence: TESTS: tests/runtime/upstream-view.test.ts, tests/brain/upstream-view.test.ts, light-run.test.ts, skill-prompt-size.test.ts, estimate-tokens.test.ts, context-limit.test.ts. Change records in docs/changes/P3-light-housekeeping.md, P1-ledger-r2.md and others.

## harness / skills-library-and-safety-scan  [platform]  reuse=4 maturity=4 coupling=medium effort=M
- name: SKILL.md skills library with versioned safety scan
- paths: server/brain/skills.ts, server/brain/skillSafety.ts, server/brain/skillIndex.ts, server/brain/skillSense.ts, server/brain/skillAudit.ts, server/engine/skills.ts, server/engine/skillSafety.ts, server/engine/projectSkills.ts, scripts/evals/skills.mts
- summary: Skills in the SKILL.md format, installable from a GitHub repo with duplicate detection, scanned by a versioned rule set (SAFETY_RULES_VERSION = 1) before use, indexed for relevance, with an eval script for skill quality and a 4 MB body limit.
- interface: skillSafety.ts: scan(skill) returning findings; engine/skills.ts: install, list, apply.
- external: GitHub (repo install)
- parameterise: Make the rule list pluggable. GOTCHAS: bump SAFETY_RULES_VERSION to force a re-scan of installed skills.
- evidence: TESTS: tests/runtime/skills.test.ts, skills-github.test.ts, skill-improve.test.ts, skill-review.test.ts, skill-sense.test.ts, skills-scale.test.ts, tests/brain/skill-safety.test.ts, skill-hooking.test.ts, skill-scale.test.ts.

## harness / needs-you-approvals-inbox  [platform]  reuse=4 maturity=4 coupling=medium effort=M
- name: Needs You approvals inbox (human gates)
- paths: server/engine/approvals.ts, server/engine/questions.ts, server/brain/ask.ts
- summary: A single inbox of items needing a human: paid_overflow, auth, clarify, failure, gate and interrupted. Each approval has options, a deadline behaviour and an audit trail; remote keys can only give advisory suggestions on human-only choices.
- interface: createApproval(kind, options), resolve(id, choice, actor).
- external: 
- parameterise: Reusable as a generic human-in-the-loop queue. GOTCHAS: answer_question once approved paid overflow without a human; use the grant matrix.
- evidence: TESTS: tests/runtime/needs-you.test.ts, ask-first.test.ts, ask-midjob.test.ts, tests/brain/ask-first.test.ts, questions-split.test.ts.

## harness / deterministic-tool-steps  [platform]  reuse=4 maturity=4 coupling=medium effort=M
- name: Deterministic tool steps with {{steps.x.json}} templating
- paths: server/brain/toolStep.ts, server/brain/template.ts, server/engine/toolHost.ts, server/engine/plugins.ts, server/brain/plugins.ts, server/brain/workflows.ts, server/engine/workflows.ts
- summary: Workflow steps that call an MCP tool or connector directly with no model in between, with {{steps.<id>.json...}} templating over earlier outputs, risk read from the tool definition, and consent gates.
- interface: template.ts: render(template, context); toolStep.ts: plan and policy.
- external: mcp-client-hub, api-connector-runtime
- parameterise: Reusable for any pipeline with scripted steps. GOTCHAS: a write step must never be auto-retried after a dropped connection.
- evidence: TESTS: tests/runtime/tool-steps.test.ts, connector-workflows.test.ts, workflows.test.ts, workflow-draft.test.ts, tests/brain/template.test.ts, step-reads.test.ts.

## nitksaa / ai-grounding-no-invented-facts  [platform]  reuse=4 maturity=4 coupling=medium effort=M
- name: Grounded AI extraction and invented-fact checker
- paths: src/lib/ai/extract-fields.ts, src/lib/ai/draft-copy.ts, src/lib/ai/merge-explain.ts, src/lib/ai/checks/no-invented-facts.ts, src/lib/ai/branches.ts, src/lib/ai/dates.ts, src/lib/ai/text.ts
- summary: Extraction output must pass a strict zod schema and a grounding pass: every value needs a verbatim evidence quote present in the source and derivable from it, dropped values are reported in meta.dropped. Draft copy is allowed only for approved items, strict schema, 40-600 chars, and runs checkNoInventedFacts (entities, numbers, dates, URLs, emails versus source; recombination counts as a violation) at runtime, not just in evals.
- interface: extractFields(text), draftCopy(submission), explainMerge(pair), checkNoInventedFacts(source, draft).
- external: 
- parameterise: INSTITUTION_TERMS exemptions and branch/date vocab are domain-specific; the grounding method and checker are generic.
- evidence: tests/unit/ai (11 files); evals gate 100 percent no-invented-facts on 50 golden items.

## nitksaa / ai-assist-with-manual-fallback-ui  [experience]  reuse=4 maturity=4 coupling=medium effort=M
- name: AI assist panel with manual fallback
- paths: src/components/queue/ai-panel.tsx, src/components/merge-review/ai-explain.tsx
- summary: One code path: with AI paused or off the panel renders only the manual textarea, and the kill-switch badge explains why; with AI on, drafted suggestions are always editable before use.
- interface: 
- external: 
- parameterise: 
- evidence: tests/unit/queue/review-pane.test.tsx; the AI service and evals/ are out of lens

## picasso / provider-adapter-registry-routing  [platform]  reuse=4 maturity=4 coupling=high effort=L
- name: Provider adapter contract, HTTP helpers, model registry and routing table
- paths: src/lib/adapters/types.ts, src/lib/adapters/base.ts, src/lib/adapters/http.ts, src/lib/adapters/guard.ts, src/lib/adapters/index.ts, src/lib/adapters/pricing.ts, src/lib/adapters/result-store.ts, src/lib/registry/models.ts, src/lib/registry/queries.ts, src/lib/registry/routing-table.ts, src/lib/registry/types.ts, src/lib/pipeline/route.ts, src/lib/pipeline/eligibility.ts
- summary: GenerationAdapter interface (compileCraft, compileCast, validateCredential, estimateCost, submit, poll, handleWebhook, cancel) with a ModelCapabilities block ...
- interface: GenerationAdapter, ModelCapabilities; adapterRegistry, getAdapter(modelKey), requireAdapter, listAdapters, adapterModelKeys; guardAdapter ...
- external: fetch only, sharp ^0.33.5, provider credentials via byok-credential-vault, SCORER_URL
- parameterise: Replace image-specific methods (compileCraft, compileCast) with a task-agnostic compile; add an LLM text adapter ...
- evidence: tests/unit/adapters/{adapter-registry,registry-routing,http-redaction,craft-compilation,reference-conditioning,references}.test.t ...

## stridez / ai-grounding-fact-checker  [platform]  reuse=4 maturity=4 coupling=high effort=L
- name: Grounded-generation bundle and programmatic fact checker
- paths: src/lib/ai/grounding.ts, src/lib/ai/facts.ts, src/lib/ai/prompt.ts, src/lib/ai/query/plan.ts, src/lib/ai/query/compile.ts, src/lib/ai/query/execute.ts, tests/ai/facts.test.ts
- summary: GroundingBundle (GroundedRow ids, gaps, lexicon) built from database rows with no user PII and run through the input guard, a prompt that fences data as <<<CANONICAL_ROWS and carries no never-do list (rules live in guardrails), parseJsonReply that never repairs output, and checkFacts, a parser rather than a model that extracts numbers, names, dates, times, distances, going and placings and verifies each against the rows or arithmetic over them. Q&A compiles a question into a zod QueryPlan with a deterministic compiler, with no model call.
- interface: types GroundedRow, GroundingBundle; grounding builders; checkFacts(output, bundle): FactCheck; ExtractedFact and FactKind; QueryPlan schema; compile and execute query plans; prompt builders.
- external: 
- parameterise: Replace the racing extractors and lexicon with a pluggable fact-kind registry; keep the principle (fact check by parsing, not by model) and the no-repair JSON rule.
- evidence: tests/ai/facts.test.ts (12 cases), tests/ai/decline.test.ts (5).

## stridez / ai-eval-harness-ci-gate  [platform]  reuse=4 maturity=4 coupling=medium effort=M
- name: Blocking eval suites with thresholds as data and a CI gate
- paths: src/lib/ai/evals/types.ts, src/lib/ai/evals/run.ts, src/lib/ai/evals/cases.ts, src/lib/ai/evals/corpus.ts, src/lib/ai/evals/index.ts, scripts/ai-evals.ts, tests/ai/evals.test.ts
- summary: Five suites with blocking thresholds (grounding at least 0.98, no-fabrication 100%, refusal at least 0.98, schema and label 100%, Hindi at least 4.2) and target case counts of 300, 150, 100 and 100; the runner takes any ModelProvider, defaults to the deterministic one, and prints an honest header that a green run proves the harness rather than a model. scripts/ai-evals.ts supports --fast and --json and exits non-zero below threshold; CI runs it as a job.
- interface: suiteSpec(id); runEvals options {provider, scale, only}; formatReport; npm run evals -- --fast --json; EvalCase and EvalReport types.
- external: env: none (providers keyed as above for a real run)
- parameterise: Swap the case generators for the new domain; keep the thresholds-as-data and the exit-code gate; add a model-graded Hindi rubric.
- evidence: tests/ai/evals.test.ts (10 cases) plus the CI ai-evals job.

## vep / ai-draft-human-approval-queue  [platform]  reuse=4 maturity=4 coupling=high effort=M
- name: AI pre-grade into a human confirm queue with override-to-exemplar loop
- paths: apps/api/src/modules/maestro/grading.ts, packages/db/src/schema/maestro.ts, apps/api/test/grading.test.ts
- summary: Objective items graded deterministically with no model call; subjective answers pre-graded through the gateway with up to 3 retrieved exemplars into pending_review; viewGradeAsStudent hides unconfirmed grades; confirmGrade is idempotent (double-click used to file a second exemplar); an override needs a rationale and becomes a grading_exemplar (no fine-tuning); overrideRate is tracked. Score is parsed by regex with a silent fallback to maxMarks/2. Row-level gap: any faculty can publish or grade any assessment.
- interface: draftAssessment, gradeObjective, gradeSubmission, confirmGrade, viewGradeAsStudent, overrideRate, gradingQueue
- external: AI gateway
- parameterise: Rubric and exemplar schema; use structured output instead of regex score parsing; ownership checks; async batch grading instead of looping inside the HTTP request.
- evidence: grading.test.ts

## isw / ai-feature-runner-guardrails  [platform]  reuse=5 maturity=3 coupling=medium effort=M
- name: runAiFeature: forced-tool structured output, zod validation, confidence gate, budgets and cost
- paths: packages/ai/src/client.ts, packages/ai/src/index.ts, packages/ai/src/trigger-schema.ts, packages/ai/src/output-schemas.ts, packages/ai/src/features, packages/ai/prompts, packages/db/prisma/schema.prisma (AiRun, AiFeatureBudget), apps/web/lib/ai-feature-labels.ts, apps/web/lib/ai-feature-roles.ts
- summary: Single entry runAiFeature(): a forced emit_suggestion tool call returns JSON validated by zod (an AI_OUTPUT_SCHEMAS registry); any failure degrades to a confidence-0 'needs review' envelope; MIN_CONFIDENCE_THRESHOLD 0.6; per-feature monthly budget with an 80 percent warning email and auto-disable at 100 percent; cost from a prefix-matched price table (unknown models priced at the highest tier; fixed USD to INR 90); AiRun rows with status SUGGESTED/ACCEPTED/EDITED/REJECTED/AUTO_APPLIED; versioned prompt files; runAiSelfTest; AI_PROVIDER=dev/anthropic. 11 features A1-A11; Awards AI may flag but…
- interface: runAiFeature<T>(RunAiFeatureInput<T>) -> AiFeatureRunResult; modelForFeature(key), priceForModel(model), estimateCostMinor(model, tokensIn, tokensOut), usesForcedToolChoice(model), buildMessageRequest(...), degrade(...) -> AiSuggestionEnvelope, AiFeatureDisabledError, aiRequestTimeoutMs(env), AI_FEATURE_KEYS, AiSuggestionEnvelope zod schema, DEFAULT_MONTHLY_BUDGET_MINOR, MIN_CONFIDENCE_THRESHOLD,…
- external: @anthropic-ai/sdk ^0.125.0, ANTHROPIC_API_KEY, AI_PROVIDER, AI_MODEL_FULL, AI_MODEL_CHEAP, AI_TOOL_CHOICE, AI_REQUEST_TIMEOUT_MS
- parameterise: Feature registry fed by app modules; price table and FX from config; model ids from env; budget scope per tenant.
- evidence: ai-integrity-and-cost.spec.ts, ai-review-queue.spec.ts, ai-worker-features.spec.ts; prompt files are versioned. Never called with a real Anthropic key. 'claude-haiku-5' did not exist and a silent 404 degraded 7 of 11 features to needs-review; newer models reject forced tool_choice.

## tcktng / claude-api-wrapper-and-guardrails  [platform]  reuse=5 maturity=3 coupling=low effort=S
- name: Anthropic client wrapper, input limits and multi-ceiling AI route pattern
- paths: src/lib/ai.ts, src/lib/ai-input-limits.ts, src/app/api/events/[eventId]/ask/route.ts, src/app/api/plan-night/route.ts, scripts/test-ai-endpoint-limits.ts, scripts/test-ai-public-ceilings.ts
- summary: Safe-by-default Claude access: client is null without a key (every AI route needs a non-AI fallback), clipped inputs, JSON extraction helper, and a route pattern with per-IP, per-user, per-resource and global ceilings plus sniffed image input.
- interface: ai.ts: isAiConfigured, getAnthropic() (null when ANTHROPIC_API_KEY unset), AI_MODEL='claude-haiku-4-5-20251001', clipText(text, max) (surrogate-safe), aiText(message), aiJson<T>(raw) (more: platform.md)
- external: @anthropic-ai/sdk 0.98.0, ANTHROPIC_API_KEY
- parameterise: Model id (older AI routes pin claude-haiku-4-5-20251001, TODO S-4 tracks moving off it), prompts, ceilings.
- evidence: Suites test-ai-endpoint-limits, test-ai-public-ceilings (stubbed model). Live model never run (TODO S-3).

## content-machine / output-quality-gate  [platform]  reuse=3 maturity=4 coupling=medium effort=M
- name: Deterministic output quality gate (honesty, critic, originality, observatory)
- paths: tools/lib_honesty.py, tools/lib_critic.py, tools/lib_originality.py, tools/lib_observatory.py, tools/lib_audience.py
- summary: A reusable pattern of cheap deterministic checks around LLM output: lib_honesty blocks invented clients, quotes, stories and results (and is re-run at send time), lib_critic runs a 7-check scorer with pass threshold 7.0 and one repair cycle, lib_originality does stdlib near-duplicate detection, lib_observatory raises quality-drift alerts (an average of nothing is not zero), lib_audience adds an LLM holistic read with calibration.
- interface: check functions returning a verdict with reasons; hold_approved_post in lib_publish consumes the honesty verdict; Telegram surfaces blocked drafts.
- external: lib_llm for the audience read only, stdlib
- parameterise: The claim patterns and thresholds are copy-domain specific; the shape (verdict, reasons, repair loop, re-check at the irreversible step) is what to keep.
- evidence: Tests: test_honesty, test_honesty_review, test_honesty_seems, test_honesty_telegram, test_critic_info_gain, test_studio_originality_wiring, test_observatory, test_audience, test_slop. Gotchas: drafts invented clients and quotes, and the old critic rewarded the phrase 'case study'; read by docstring…

## content-machine / bandit-learning-memory  [platform]  reuse=3 maturity=4 coupling=medium effort=M
- name: Bandit-based learning memory with event log
- paths: tools/lib_memory.py, tools/api_memory.py, tools/lib_recall.py
- summary: A River UCB bandit chooses among options (hooks, templates, formats) using a scaled reward from measured results. The event log table is the source of truth and the model can be rebuilt from it; the learned model is pickled per River version; nothing is reported below MIN_N observations.
- interface: record an event with a reward, ask for the next choice, REST router api_memory.py.
- external: river >=0.26,<0.27, numpy, tables memory_events, memory_models, memory_notes, memory_note_vectors, memory_phrases
- parameterise: Arm definitions and reward scaling; per-tenant isolation key.
- evidence: Tests: test_memory, test_memory_performance, test_memory_timing_bias, test_delete_client_memory, test_dna_metrics_learning_isolation. Gotchas: River is pinned below 0.27 because pickled models are keyed by version; reward is biased by posting time (timing-bias test); read by docstring and outline.

## getfit / llm-grounding-guardrail  [platform]  reuse=4 maturity=3 coupling=low effort=S
- name: Never-do and numeric/date grounding guardrail for model or template text
- paths: src/modules/ai/guardrails.ts, src/modules/ai/guardrails.test.ts, src/modules/retention/neverDo.ts
- summary: checkOutbound() applies a never-do list (medical_advice, refund_promise, guaranteed_result, data_deletion_promise, credential_request), checkNumericClaims() requires every rupee figure to appear in this turn's ground truth, and checkDateClaims() does the same for dates. It runs on templated messages too so it is never an untested path.
- interface: checkOutbound(text, groundTruth), checkNumericClaims, checkDateClaims, neverDo rule list
- external: 
- parameterise: Rule list and currency/date regexes.
- evidence: guardrails.test.ts (19 cases). No LLM is wired anywhere in the repo, so it has never faced model output.

## gmblr / deterministic-narration-guardrail  [platform]  reuse=3 maturity=4 coupling=medium effort=S
- name: Template-only narration and advice-disabled flags (LLM never writes user-facing facts)
- paths: src/research.ts, api/app.py, docs/runbooks/decision-models.md
- summary: A fixed-template spoken summary is built only from the validated payload (identity, result, caveats, 'no stake recommendation exists'), every API response carries advice_enabled=false and forecast payloads carry model_status, and the clients reject a payload that does not, encoding the PRD rule that a language model may not author probabilities, amounts, official status or freshness.
- interface: describeRace(race, ctx) -> string; payload flags advice_enabled:false, model_status:'unvalidated_research'
- external: none
- parameterise: Generalise to a 'claims policy' flag set per payload and a template library; reuse for any LLM-adjacent app where facts must stay deterministic.
- evidence: Used on the default desk; parser tests reject unsupported advice policy; no LLM is present in production code.

## harness / creative-engine-knowledge  [experience]  reuse=3 maturity=4 coupling=medium effort=L
- name: Creative engine (post and image direction knowledge base)
- paths: server/brain/creative/, server/engine/creative/, tests/pages/media-generation.test.ts
- summary: 91 plus 18 files of palettes, type pairs, formulas, hooks, tells, territories; layout compose and recipes; post-processing (grade, grain, halftone, halation); QA (contrast, saliency, palette, cohesion); render adapters for flux, gemini, gpt, midjourney.
- interface: compose, recipes, qa, render adapters
- external: image-generation provider APIs (env names not inspected)
- parameterise: Knowledge tables are reusable data; adapters depend on harness provider routing.
- evidence: creative-packaging runtime test; media-generation tests

## isw / ai-review-queue-budget-ui  [platform]  reuse=4 maturity=3 coupling=medium effort=M
- name: AI run review queue, self-test and budget screens
- paths: apps/web/app/(dashboard)/admin/ai-runs, apps/web/components/admin/ai-runs-client.tsx, apps/web/lib/actions/ai-runs.ts, apps/web/lib/queries/ai-runs.ts, apps/web/lib/actions/entity-resolution.ts
- summary: Human-in-the-loop review of AI suggestions: accept, edit, reject; stalled-run display; per-feature budget and spend; self-test; role gating per feature. Pairs with the runner.
- interface: Server actions acceptRun, editRun, rejectRun; page /admin/ai-runs.
- external: Prisma AiRun, AiFeatureBudget
- parameterise: Generic entity apply hooks per feature (what accepting does).
- evidence: ai-review-queue.spec.ts, ai-queue-failfast.spec.ts; docs/runbook.md AI section.

## picasso / planner-orchestrator-seam  [platform]  reuse=4 maturity=3 coupling=medium effort=M
- name: Orchestrator port with deterministic default and model-backed seam
- paths: src/lib/planner/orchestrator.ts, src/lib/planner/ports.ts, src/lib/planner/index.ts
- summary: Orchestrator interface (plan drafting, failure diagnosis, candidate ranking) with a DeterministicOrchestrator that needs no model and a ModelOrchestrator that calls an OrchestrationModelPort and records each ...
- interface: Orchestrator, DeterministicOrchestrator, ModelOrchestrator(deps), getOrchestrator(input), planningSurfaceState(orchestrator), OrchestrationModelPort ...
- external: MODULE flags via inference kill switch, cost-ledger-and-spend-caps
- parameterise: Plan, diagnosis and ranking shapes are creative-production specific; the pattern (deterministic default ...
- evidence: tests/unit/planner/orchestrator.test.ts plus 14 other planner test files.

## rolo / business-card-ocr-gemini-pipeline  [platform]  reuse=4 maturity=3 coupling=low effort=M
- name: Business-card scanner: ML Kit OCR + Gemini vision + regex fallback
- paths: lib/features/scanner/presentation/ocr_service.dart, lib/features/scanner/presentation/scanner_screen.dart, lib/features/scanner/presentation/scan_review_screen.dart
- summary: Capture (camera or gallery) then three-tier extraction. Tier 1: Gemini vision with the image bytes and a JSON-only prompt with explicit field rules (name is the person, title is the designation, organization is the company, prefer mobile number). Tier 2: Gemini text-only over ML Kit OCR text. Tier 3: regex/geometry heuristics (email, phone, URL regexes; line order org/name/title). Strips markdown fences from model JSON. ScannedContact.mergeWith fills gaps from the back of the card. User reviews and edits before save; optional enrich-on-save.
- interface: OcrService.processImage(path)->ScannedContact{name,email,phone,organization,title,website,address}; dispose().
- external: google_mlkit_text_recognition 0.13.1, google_generative_ai 0.4.7, camera 0.11.4, image_picker, Gemini API key currently a hard-coded constant (secret, rotate)
- parameterise: Move the Gemini call behind an authenticated, rate-limited backend endpoint (removes the client key); pluggable extraction schema (card, receipt, ID); timeouts. GOTCHAS: image/jpeg MIME assumed; image leaves the device although gemini.md says privacy-first; regex fallback relies on line order and is fragile; every call logs raw OCR text via debugPrint.
- evidence: ProGuard keep rules for ML Kit/CameraX were added (suggesting release-build attempts); on-device accuracy is not recorded. Human review step exists. No fixtures; PRD's >90% extraction target and 50-card test are not implemented. Tests: None.

## stridez / ai-guardrails-input-output  [platform]  reuse=4 maturity=3 coupling=high effort=M
- name: Input injection neutraliser and output guard chain
- paths: src/lib/ai/guards/index.ts, src/lib/ai/guards/input-guard.ts, src/lib/ai/guards/output-guards.ts, src/lib/ai/guards/patterns.ts
- summary: inputGuard neutralises and flags injection patterns without dropping content; output guards cover operator references, advice, integrity, facts, labels and confidence; runOutputGuards runs them all and declineIsCorrect decides whether a refusal was the right answer; AI_LABEL and AI_ANSWER_LABEL constants mark generated text.
- interface: inputGuard(text); runOutputGuards(text, opts); guardFailureSummary; declineIsCorrect; AI_LABEL; AI_ANSWER_LABEL.
- external: 
- parameterise: Break the import of scanText from ci/content-guard (output-guards.ts pulls the CI denylist into runtime); make the guard list per-app.
- evidence: Covered only through tests/ai/evals.test.ts (10) and tests/ai/decline.test.ts (5); no direct guard unit file.

## vep / llm-cascade-router  [platform]  reuse=4 maturity=3 coupling=medium effort=L
- name: Cost-tiered LLM cascade gateway (falls down, never up)
- paths: apps/ai-gateway/gateway/cascade.py, apps/ai-gateway/gateway/config.py, apps/ai-gateway/gateway/providers.py, apps/ai-gateway/gateway/schemas.py, apps/ai-gateway/gateway/main.py, apps/ai-gateway/tests/test_cascade.py, apps/ai-gateway/tests/test_api.py
- summary: FastAPI service /internal/ai/{complete,embed,health,stt,tts,ocr,kill-switch}. Cascade.complete order: kill switch, injection and moderation, distress classification, rate limit, L0 verified library, L1 semantic cache, grounding abstain, provider fall-down (L2 Sarvam, L3-L5 Bedrock), output guardrails, cache store. Cost is a flat per-route INR estimate (L0 0, L1 0, L2 0.01, L3 0.25, L4 0.90, L5 5.0), prompt budget 8k tokens with de-identified egress. Provider mode is stub by default; real mode is untested (placeholder Bedrock model ids, boto3 undeclared).
- interface: create_app(cascade); POST /internal/ai/complete {purpose, messages, course/language/integrity_mode ...}; ALLOWED_ENDPOINTS, ROUTE_COST_INR, PURPOSE_TARGET_ROUTE, thresholds in config.py
- external: fastapi, pydantic, uvicorn, httpx, boto3 (undeclared), env VEP_PROVIDER_MODE, env SARVAM_API_KEY, env AWS_REGION, env PORT
- parameterise: Route table and prices (token-based pricing instead of flat); provider adapters and real model ids; thresholds; purposes and kill-switch mapping; move limiter, kill switches and cache out of process memory; add inbound auth.
- evidence: 48 pytest test defs on a stub provider, CI gate; gateway deployed on Railway in stub mode

## vep / llm-guardrails  [platform]  reuse=4 maturity=3 coupling=medium effort=M
- name: Blocking input and output guardrails for LLM traffic
- paths: apps/ai-gateway/gateway/guardrails.py, apps/ai-gateway/tests/test_guardrails.py
- summary: Prompt-injection regex list, moderation, sanitize_document_text fencing of retrieved text, and output checks (FINAL_ANSWER_PATTERNS for tutor and exam mode, advice, system-prompt leak, citation required, PII echo) with en/kn fallbacks. Principle: block, never annotate. Enforcement is proved with stub markers ([[SIMULATE_FINAL_ANSWER]], [[SIMULATE_PII_ECHO]]) so it does not depend on the model behaving.
- interface: detect_injection(text), moderate_input(text), sanitize_document_text(doc), check_output(...), GuardrailViolation, TUTOR_FALLBACK, GENERIC_FALLBACK
- external: python re
- parameterise: Pattern lists per product and language; fallback copy; domain rules (exam integrity, advice ban). Regex-only, so add a classifier tier for real traffic.
- evidence: test_guardrails.py (9 tests) and eval EV gates

## vep / pii-deid-proxy  [platform]  reuse=4 maturity=3 coupling=medium effort=S
- name: De-identification egress proxy and pseudonymous student handle
- paths: apps/ai-gateway/gateway/deid.py, apps/ai-gateway/tests/test_deid.py, packages/db/src/schema/identity.ts
- summary: Regexes for Aadhaar, +91 phones, email and roll numbers plus literal StudentIdentifiers, with deidentify() and contains_direct_identifier(), applied to every prompt before it leaves for a model vendor. users.student_handle (uuid) is the only identifier allowed to cross the border.
- interface: deidentify(text, student_handle, identifiers?) -> DeidResult, contains_direct_identifier(text, identifiers?), StudentIdentifiers
- external: python re
- parameterise: Country-specific identifier patterns; handle vs name policy; add NER-based detection; reversible tokens if answers need re-identification.
- evidence: test_deid.py (6 tests)

## vep / ai-kill-switches  [platform]  reuse=4 maturity=3 coupling=low effort=S
- name: Per-product AI kill switches with audited admin route
- paths: apps/ai-gateway/gateway/cascade.py, apps/ai-gateway/gateway/main.py, apps/api/src/app.ts, apps/api/src/shared/gateway-client.ts, docs/runbooks/restore-drill.md
- summary: Four switches (pilot_ai, maestro_grading, compass_ai, wellness_detection) mapped from request purpose to switch, flipped via an admin API route that writes the audit log and calls the gateway. State is in gateway memory and defaults to enabled after a restart (a restart un-kills a killed product). A feature_flags table exists but is unused.
- interface: KillSwitches.is_enabled(key), set(key, enabled), status(); POST /internal/ai/kill-switch; POST /api/admin/kill-switch; PURPOSE_KILL_SWITCH map
- external: 
- parameterise: Persist state in DB or Redis and have the gateway read it; switch names; fail-closed default for restart.
- evidence: test_cascade.py kill-switch cases; runbook documents the procedure

## mrko / llm-json-call-with-mock-fallback  [platform]  reuse=5 maturity=2 coupling=low effort=S
- name: LLM JSON call with parse and deterministic mock fallback (pattern, 6 copies)
- paths: agency-os/src/app/api/ai/generate/route.ts, agency-os/src/app/api/outbound/proposal/route.ts, agency-os/src/app/api/inbound/scan/route.ts, agency-os/src/app/api/inbound/cold-email/route.ts, agency-os/src/app/api/proposals/research/route.ts, agency-os/src/lib/portfolio-ingest.ts
- summary: Repeated fetch to Blackbox chat/completions, fence-strip or regex JSON extraction, JSON.parse without schema validation, and mock content when the key is missing or the call fails; no cost, retry or eval controls.
- interface: No shared function exists; each route builds prompt, fetches, parses and falls back.
- external: BLACKBOX_API_KEY, fetch
- parameterise: One callLlmJson(schema,prompt) with provider/model from env, zod validation, timeout, retry, token and cost accounting, per-user quota, caching.
- evidence: Idea is reusable, implementation is six divergent copies; two of the routes using it are unauthenticated.

## assetbot / gathos-async-image-job-client  [platform]  reuse=3 maturity=3 coupling=low effort=S
- name: Gathos image-generation client (submit job, poll, typed errors)
- paths: gathos.py
- summary: GathosClient wraps a bearer-token requests.Session around the Gathos async job API: submit_image_job, get_image_job, and generate_image which polls every 3 s up to 300 s and returns decoded PNG bytes. GathosError carries status_code and retry_after_seconds parsed from the error body. Wired to /generate in the bot with the prompt reused as the photo caption (truncated to 1024 chars).
- interface: GathosClient(api_key=None, base_url='https://gathos.com/api/v1'); submit_image_job(prompt, *, width=1024, height=1024, guidance_scale=1.0, steps=8, use_prompt_enhancer=True, seed=None) -> dict with job_id; get_image_job(job_id) -> dict with status and result.image_base64; generate_image(prompt, *, poll_interval=3.0, timeout=300.0, **submit_kwargs) -> bytes. Endpoints: POST /image-generation, GET …
- external: requests, python-dotenv, GATHOS_IMAGE_API_KEY, https://gathos.com/api/v1
- parameterise: Generalise to an AsyncJobClient base class (submit, poll with backoff, timeout, cancel) and an ImageProvider protocol so Gathos, fal, OpenAI or others are interchangeable; honour retry_after_seconds with an automatic wait-and-retry; add an async (httpx) variant; add per-user daily quotas and a cost ledger; make load_dotenv explicit rather than an import side effect.
- evidence: Docstring links the provider docs; used by the deployed /generate command; clean, typed, self-contained; no tests; unclear whether the command was ever exercised in production (the key is optional).

## content-machine / humanizer  [platform]  reuse=3 maturity=3 coupling=medium effort=S
- name: Humanizer: AI-tell scrubber
- paths: tools/lib_humanizer.py
- summary: Two-pass rewrite that removes 29 documented AI-writing patterns from a draft before the critic runs.
- interface: Takes draft text, returns the rewritten text plus what it changed.
- external: lib_llm
- parameterise: Pattern list and tone rules.
- evidence: Tests: test_humanizer_judge_wiring, test_slop. Gotchas: docstring-level read only; an extra LLM pass adds cost recorded in llm_usage.

## getfit / deterministic-intent-router  [platform]  reuse=3 maturity=3 coupling=medium effort=S
- name: Deterministic multilingual intent router with handoff default
- paths: src/modules/conversations/intent.ts, src/modules/conversations/reply-mode.ts, src/modules/conversations/intent.test.ts, src/modules/conversations/reply-mode.test.ts
- summary: Keyword/phrase routing across English, Devanagari and Hinglish where the out-of-scope check runs first and no match means human handoff; the ai_conversation flag is the single source of truth for reply mode.
- interface: intent.ts classify(text) -> intent / handoff
- external: 
- parameterise: Intent table and languages; a swap point for an LLM classifier behind the same guardrail.
- evidence: intent.test.ts and reply-mode.test.ts.

## gmblr / typed-decision-model-client  [platform]  reuse=3 maturity=3 coupling=low effort=S
- name: Typed-decision model client with schema-validated answers (Jev hosted, Laya local)
- paths: integrations/decision_models.py, integrations/tests/test_decision_models.py, docs/runbooks/decision-models.md, requirements-decision-models.txt
- summary: NoulQuestion/ChoiceQuestion/ScoreQuestion dataclasses, a DecisionModel Protocol, JevClient (stdlib urllib POST with bearer key from JEV_API_KEY, 429/529 exponential backoff, injectable opener and sleep) and LayaClient (lazy import of the optional laya package, injectable runner), and parse_answers() that validates every response against the question set; shipped as unevaluated feature extraction with an explicit evaluation gate.
- interface: JevClient(api_key=None, model='jev-latest', base_url=..., timeout=30, max_attempts=4).predict(state, questions); LayaClient(model, runner=None).predict(...); parse_answers(raw, questions); race_note_questions()
- external: laya==0.3.20 (optional, requirements-decision-models.txt), TypeSafe Jev HTTP API, env: JEV_API_KEY
- parameterise: Swap the question set; keep the validate-or-raise parser and injected seams; add provider adapters (Anthropic/OpenAI) behind the same Protocol with cost metering.
- evidence: 13 hermetic tests (no network, no model load); no live Jev call or Laya inference was ever run; decision-models runbook states it is infrastructure only.

## harness / prompt-library-evidence-loop  [platform]  reuse=3 maturity=3 coupling=medium effort=M
- name: Prompt library with an evidence-gated review loop
- paths: server/engine/prompts.ts, server/brain/promptEvidence.ts, server/seed, scripts/audit-prompts.ts
- summary: A prompt library with a daily review cycle that is evidence-gated: hasFreshEvidence and promptEvidenceHash mean the same evidence is never reviewed twice. The seed corpora (server/seed/prompts*.ts) are large but their provenance was not verified.
- interface: promptEvidenceHash(evidence), hasFreshEvidence(prompt, now).
- external: 
- parameterise: Reuse the evidence-hash gate for any recurring background job; do not ship the seed corpora without checking licences. GOTCHAS: the cycle once sent 5 prompts a day to background jobs blindly (150 jobs per 30 days).
- evidence: TESTS: tests/runtime/prompts.test.ts, prompts-awesome.test.ts, prompts-sources.test.ts, prompt-evidence.test.ts, tests/brain/prompt-evidence.test.ts, prompt-rules.test.ts.

## harness / image-video-generation-engines  [platform]  reuse=3 maturity=3 coupling=medium effort=M
- name: Image and video generation engines
- paths: server/adapters/gemini-api.ts, server/adapters/fal-images.ts, server/adapters/comfyui.ts, server/engine/videogen.ts, server/engine/comfy.ts, server/brain/falImages.ts, server/brain/video.ts, server/brain/remotionExport.ts
- summary: Image generation (Gemini Imagen 3 predict and Nano Banana, fal.ai queue, ComfyUI) and video generation (fal.ai models including Seedance, Kling, Veo, Wan, Luma Ray 2, Minimax Hailuo; Veo and Sora via videogen.ts) with cost tracking, plus Remotion project export.
- interface: adapter run() with kind image or video; FAL_MODELS map.
- external: fal.ai, Gemini API, ComfyUI, env HARNESS_FAL_API_KEY
- parameterise: Model lists drift quickly. GOTCHAS: media calls are expensive, route through ledger and cost gate.
- evidence: TESTS: tests/runtime/gemini-images.test.ts, fal-images.test.ts, comfy.test.ts, native-video.test.ts, video-jobs.test.ts, video-composed.test.ts, remotion-project.test.ts, media-spend.test.ts.

## picasso / bandit-routing-and-feedback-learning  [platform]  reuse=3 maturity=3 coupling=high effort=M
- name: Bandit routing, feedback capture, holdout calibration
- paths: src/lib/learning/bandit.ts, src/lib/pipeline/bandit.ts, src/lib/learning/feedback.ts, src/lib/learning/holdout.ts, src/lib/learning/traces.ts, src/lib/learning/ranking.ts, src/lib/scorer/calibration.ts, src/lib/scorer/calibration-store.ts
- summary: Bandit routing with a 0.1 exploration floor and a static-table warm start (routing_policies.bandit_state jsonb). Feedback capture requires a rejection reason code from a fixed taxonomy ...
- interface: selectArm(state, options), updateArm, rewardFor(outcome) (penalties repair 0.15, overspend 0.2, slowness 0.1), warmStart, rankedChain ...
- external: feedback_events table, routing_policies, MODULE_LEARNING
- parameterise: Reward definition and taxonomy; the pattern (record the unbackfillable signal first, learn later) generalises.
- evidence: tests/unit/learning/{bandit,feedback,holdout,traces,ranking,proposals}.test.ts, tests/unit/scorer/calibration.test.ts ...

## picasso / scorer-http-service-and-client  [platform]  reuse=3 maturity=3 coupling=medium effort=M
- name: Python FastAPI scorer service and fail-closed client
- paths: scorer/, src/lib/scorer/client.ts, src/lib/scorer/neural-client.ts, src/lib/scorer/cache.ts, src/lib/scorer/content-hash.ts, src/lib/scorer/gates.ts, src/lib/scorer/thresholds.ts
- summary: FastAPI service (/health, /score/adherence, /score/preference, /score/rubric, likeness, trademark, video consistency) with a heuristic backend and an optional torch/open-clip neural backend ...
- interface: Service: GET /health, POST /score/adherence, /score/preference, /score/rubric plus likeness, trademark and video-consistency routes ...
- external: fastapi>=0.115, uvicorn, pydantic>=2.9, numpy, pillow
- parameterise: Score endpoints to your model tasks; add authentication (none today).
- evidence: scorer/tests/test_backends.py (6 tests), tests/unit/scorer/client.test.ts, tests/unit/gates/neural-client.test.ts, CI python job.

## picasso / knowledge-classes-ingest-firewall  [platform]  reuse=3 maturity=3 coupling=high effort=L
- name: Typed knowledge classes with ingestion proposals and signal firewall
- paths: src/lib/knowledge/, src/lib/db/schema/knowledge.ts, scripts/reverify-canon.ts
- summary: Three typed classes (canon, practice, signals) in knowledge_sources, canon_records, practice_items, signals. Ingestion only creates proposals; instruction-shaped content is flagged and shown, not obeyed ...
- interface: See src/lib/knowledge/index.ts; runCanonReverification(fetcher), listCanon, confirmCanonChange; npm run canon:reverify [--offline].
- external: pgvector, fetch, canon_verifications table
- parameterise: Class definitions and sources.
- evidence: tests/unit/knowledge/{canon,firewall,ingest,injection,practice,reverify,signals,sources,structure,efficacy}.test.ts.

## tcktng / ai-event-extraction-autofill  [platform]  reuse=3 maturity=3 coupling=medium effort=M
- name: Event extraction from URL, text or image with Claude (autofill)
- paths: src/lib/event-extraction.ts, src/app/api/events/ai-fill/route.ts, src/lib/quick-list.ts, src/lib/quick-create.ts, scripts/test-quick-list.ts, scripts/test-quick-create.ts
- summary: Turns a pasted URL, text or flyer image into structured event fields with an extraction system prompt, SSRF-safe page fetch and strict input limits.
- interface: event-extraction.ts: EXTRACTION_MODEL, system prompt, isPrivateIp, isSafeUrl, requestPinned, safeFetch, extraction entry points. Route /api/events/ai-fill (auth, rate limits, size caps).
- external: ANTHROPIC_API_KEY
- parameterise: Output schema and prompt (the pattern 'URL or image or text in, validated JSON out, human reviews' is the reusable part). Move the SSRF helpers out.
- evidence: Suites test-quick-list, test-quick-create, test-fetch-limits, test-ai-endpoint-limits.

## vep / grounded-chat-turn-orchestrator  [platform]  reuse=3 maturity=3 coupling=high effort=M
- name: Consent-aware grounded chat turn pipeline (text and voice)
- paths: apps/api/src/modules/pilot/turn.ts, apps/api/src/modules/pilot/voice.ts, apps/api/src/modules/maestro/lectures.ts, apps/api/test/pilot.test.ts, apps/api/test/voice-lectures.test.ts
- summary: runTurn orchestration: consent check, integrity mode, session, enrolment-scoped retrieval, L0 verified-library match across enrolled courses when courseId is omitted, gateway.complete, two chain appends, model_calls telemetry, novel-question queue, distress flag only with wellness consent, events. Voice path is STT then the same turn then TTS, degrading to text on cap_exceeded. SSE frames are written after completion, not token streaming. Lazy per-day plan via getDailyPlan.
- interface: runTurn(ctx,{studentId,message,courseId?,language}), getDailyPlan, voice turn; POST /api/pilot/turn, /api/pilot/voice
- external: AI gateway
- parameterise: Domain steps; true streaming; remove the omitted-courseId special case by always passing scope.
- evidence: pilot.test.ts, voice-lectures.test.ts, audit-regressions.test.ts (omitted courseId lost the L0 library)

## planet-group / ai-draft-pipeline-multi-provider  [platform]  reuse=4 maturity=2 coupling=medium effort=M
- name: Wikipedia-grounded multi-provider LLM drafter with offline fallback and human gate
- paths: tools/draft.mjs, apps/dashboard/src/components/CityDetailClient.tsx (Generate AI Draft panel), apps/dashboard/src/app/api/cities/[id]/action/route.ts (draft)
- summary: Research then write. Step 1: Wikipedia opensearch plus REST summary (5 s abort) yields grounding text and a Wikidata id. Step 2: the first provider with a key wins: OPENAI_API_KEY -> gpt-4o-mini (temperature 0.35), ANTHROPIC_API_KEY -> claude-3-5-haiku-latest (max_tokens 1400, anthropic-version 2023-06-01), GEMINI_API_KEY -> gemini-2.5-flash; all via raw fetch; the system prompt demands a factual city-desk tone and no emojis. Gotchas: Non-OK provider responses are swallowed (a wrong key looks like offline-template mode). No timeout or retry on LLM calls. The Gemini key travels in the URL quer…
- interface: node tools/draft.mjs <cityId> --kind guide/registry [--registry startups/jobs/industries/legends/creators] --topic '...' [--no-research].
- external: env:OPENAI_API_KEY, env:ANTHROPIC_API_KEY, env:GEMINI_API_KEY, Wikipedia REST and Action APIs, no SDKs
- parameterise: Provider interface plus model config; prompts as versioned files; zod-validated structured output; token and cost logging; timeouts and retries; grounding adapters beyond Wikipedia; a small eval set.
- evidence: Documented in README and LAUNCH-PLAYBOOK phase 3; 13 registry drafts exist across goa, coorg and chikmagalur (a mix of 'Draft Review' and 'Draft Template' badges). Tests: none

## rolo / gemini-enrichment-job-endpoint  [platform]  reuse=4 maturity=2 coupling=medium effort=M
- name: Gemini contact enrichment endpoint with job audit
- paths: backend/src/app/api/enrich/route.ts, architecture/ai_enrichment_pipeline.md
- summary: POST /api/enrich {contactId / contactIds (max 50)}. Per contact: create EnrichmentJob(processing), call Gemini 'gemini-2.0-flash' with a prompt asking for JSON {talkingPoints, summary, industry, conversationStarters}, extract JSON with a greedy regex, update contact (aiTalkingPoints, aiSummary, industry only if empty, enrichmentStatus='enriched', lastEnriched), mark job completed with the result or failed with the error; fallback text when no JSON found.
- interface: Request {contactId?/contactIds?}; response {success,data:{results:[{contactId,status,talkingPoints?,summary?,error?}]}}.
- external: @google/generative-ai 0.24.1, env: GEMINI_API_KEY (defaults to empty string, fails late)
- parameterise: Provider adapter and model id from env; prompt registry with versions; zod-validated model output; queue + worker instead of an inline loop; per-user budget; store prompt version and token usage on the job. GOTCHAS: sequential awaits for up to 50 contacts in one request (serverless timeout); no per-call timeout/retry; prompt interpolates raw user bio (prompt injection); documented 'userEdited' gu…
- evidence: Gemini key verified by tools/verify_gemini.py (Session 7). Endpoint called from Flutter (single and batch). No evals, no tests, never deployed. Tests: None. No eval set.

## stridez / ai-provider-router-killswitch  [platform]  reuse=4 maturity=2 coupling=medium effort=M
- name: LLM provider interface with flag-first routing and a deterministic fallback
- paths: src/lib/ai/types.ts, src/lib/ai/providers/index.ts, src/lib/ai/providers/bedrock.ts, src/lib/ai/providers/anthropic.ts, src/lib/ai/providers/sarvam.ts, src/lib/ai/providers/deterministic.ts
- summary: A ModelProvider interface (generate, generateStream) with four implementations: Bedrock (ap-south-1, temperature 0, hand-parsed event stream), direct Anthropic Messages API, Sarvam chat and translate endpoints, and a deterministic template assembler that is the real product while ai_features is off. selectProvider's order: flag off gives deterministic, then check credentials, then route (Sarvam for Indic, cheap or translation tasks, Bedrock for complex, Anthropic as fallback).
- interface: interface ModelProvider; GenerateRequest; GenerateResult; StreamChunk; AiTask; defaultRegistry(); selectProvider(...); deterministicProvider.
- external: env: BEDROCK_REGION, BEDROCK_MODEL_ID, AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY, ANTHROPIC_API_KEY, SARVAM_API_KEY, flag: ai_features
- parameterise: Pull the racing prompts and tasks out; add a fallback chain with retries and per-provider timeouts; add prompt caching and the Anthropic SDK if wanted.
- evidence: No provider test exists; only tests/ai/decline.test.ts, evals.test.ts and facts.test.ts touch the AI package, and the evals use the deterministic provider.

## stridez / ai-trace-cost-quota  [platform]  reuse=4 maturity=2 coupling=medium effort=M
- name: Generation tracing with PII redaction, cost model, retention and quota table
- paths: src/lib/ai/trace.ts, src/lib/db/schema.ts
- summary: recordGeneration writes an ai_generations row (and an OTel span and a Langfuse-shaped record to a pluggable TraceSink, in-memory by default), redactForTrace masks cards, phones and id-like strings, pseudonymise gives a stable non-reversible user handle, estimateCostPaise uses a per-Mtok table, pruneGenerations enforces 90-day retention, generationStats powers a dashboard line, and an ai_usage table exists for per-user quotas.
- interface: TRACE_RETENTION_DAYS; COST_PAISE_PER_MTOK; estimateCostPaise; redactForTrace; pseudonymise; interface TraceSink; MemoryTraceSink; traceSink(); setTraceSink(); recordGeneration(record); tracedCall(feature, attrs, fn); pruneGenerations(opts); generationStats(opts).
- external: env: LANGFUSE_PUBLIC_KEY, LANGFUSE_SECRET_KEY, LANGFUSE_BASE_URL (declared; no Langfuse client is implemented)
- parameterise: Implement a real Langfuse sink; wire quota enforcement to ai_usage; schedule pruneGenerations.
- evidence: No dedicated test.

## mrko / ai-marketing-copy-generator  [platform]  reuse=3 maturity=2 coupling=medium effort=S
- name: AI Studio marketing copy generator
- paths: agency-os/src/app/api/ai/generate/route.ts, agency-os/src/app/(dashboard)/dashboard/creative/page.tsx
- summary: Authenticated POST that generates captions or ad copy from contentType, platform, tone, client, industry, topic and agency name; returns a generic failure string with HTTP 200 on error.
- interface: POST /api/ai/generate {contentType,platform,tone,clientName,industry,topic,agencyName} -> {result}.
- external: BLACKBOX_API_KEY
- parameterise: Brand voice profile, platform spec table, proper error status.
- evidence: Read in full; outputs not persisted or moderated.

## mrko / ai-sales-drafting  [platform]  reuse=3 maturity=2 coupling=medium effort=M
- name: AI cold-email, proposal draft, research summary and lead enrichment
- paths: agency-os/src/app/api/inbound/cold-email/route.ts, agency-os/src/app/api/outbound/proposal/route.ts, agency-os/src/app/api/proposals/research/route.ts, agency-os/src/app/api/outbound/enrich/route.ts
- summary: LLM routes producing outreach sequences, proposal drafts with a mock fallback, research summaries from portfolio projects and enriched leads; two are unauthenticated.
- interface: POST /api/inbound/cold-email, /api/outbound/proposal, /api/proposals/research, /api/outbound/enrich.
- external: BLACKBOX_API_KEY, pg
- parameterise: Service catalogue and pricing from settings, tone, sender identity, auth, quota.
- evidence: proposals/research selects tags and status='published' that the DDL lacks; service catalogue hard-coded in the UI.

## mrko / ai-studio-panel  [experience]  reuse=3 maturity=2 coupling=high effort=M
- name: AI Studio generator panel
- paths: agency-os/src/app/(dashboard)/dashboard/creative/page.tsx
- summary: Two-panel generator: config (client, platform, tone chips with emoji, content-type chips) and output list (All/Saved filter, copy, save, export); POSTs /api/ai/generate and falls back to a hard-coded CAPTION_BANK.
- interface: 
- external: 
- parameterise: Abstract GeneratorPanel({controls, onGenerate, results}); visible fallback/offline state instead of silently using canned captions.
- evidence: Source-read.

## stridez / ai-sigv4-bedrock-client  [platform]  reuse=3 maturity=2 coupling=low effort=S
- name: Dependency-free AWS SigV4 signer and Bedrock event-stream client
- paths: src/lib/ai/providers/sigv4.ts, src/lib/ai/providers/bedrock.ts
- summary: A hand-written AWS Signature V4 implementation on node:crypto plus a Bedrock runtime caller and event-stream parser, chosen over the AWS SDK (D5) to avoid the dependency.
- interface: SigV4 signing function used by BedrockProvider; Bedrock invoke and invoke-with-response-stream calls.
- external: node:crypto, env: AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY, BEDROCK_REGION, BEDROCK_MODEL_ID
- parameterise: Add session-token support and a unit test against AWS's published signing vectors before reuse.
- evidence: No direct test.

## vep / semantic-cache-embeddings  [platform]  reuse=3 maturity=2 coupling=low effort=S
- name: Semantic cache and hashed bag-of-words embeddings
- paths: apps/ai-gateway/gateway/semcache.py, apps/ai-gateway/gateway/embeddings.py, apps/api/src/shared/embedding.ts
- summary: In-memory semantic cache scoped by course:language:integrity_mode (max 5000 entries, hit threshold 0.92) over deterministic hashed bag-of-words vectors (dim 1024). The TS and Python tokenizers differ for Kannada. Real embeddings are never used (the API never calls gateway.embed and /embed always uses hashed BoW).
- interface: SemanticCache(threshold, max_entries).scope_key(course,language,mode), lookup(scope, question), store(scope, question, answer, citations); embed_text(text), cosine(a,b); embedText (TS)
- external: 
- parameterise: Swap in a real embedding model; share one tokenizer; persist or externalise the cache; DPIA flags cross-student cache sharing as a residual risk.
- evidence: covered by test_cascade.py cases only

## edubuddy / ai-guardrails-copilot-governance  [platform]  reuse=4 maturity=1 coupling=low effort=M
- name: AI agent permission ceiling, copilot session log and usage budget schema
- paths: src/server/rbac/index.ts, src/server/audit/index.ts, src/db/schema/intelligence.ts
- summary: AGENT_FORBIDDEN_PERMISSIONS and Session.isAgent cap an agent below its principal, audit rows record actorIsAgent, and tables copilot_sessions/turns (write preview, confirmation, refusal), model_cards, ai_usage (per-tenant budget and throttle) capture governance. No LLM call code exists.
- interface: AGENT_FORBIDDEN_PERMISSIONS, can(), recordAudit(actorIsAgent), tables copilot_sessions, copilot_turns, model_cards, ai_usage.
- external: 
- parameterise: Add a provider-agnostic generate() wrapper that checks ai_usage budget, logs prompts, falls back to manual, and a confirm-before-write tool executor.
- evidence: The ceiling is in can() and untested; the rest is schema. The ceiling blocks only the 11 listed permissions; everything else is inherited from the user.

## picasso / forge-offline-program-compiler  [platform]  reuse=2 maturity=2 coupling=high effort=L
- name: Offline prompt-program compiler with guarded promotion
- paths: forge/, scripts/promote-program.ts, src/lib/learning/programs.ts, src/lib/learning/program-artifact.ts, src/lib/learning/program-score.ts, src/lib/learning/program-store.ts
- summary: Python batch compiler that reads traces with SELECT-only DB access, splits train and holdout by content hash, ranks with a Wilson lower bound ...
- interface: forge CLI (compile), npm run programs:promote -- --brand --margin; compiled_prompt_programs table.
- external: psycopg[binary]>=3.2, FORGE_ARTIFACT_DIR, DATABASE_URL
- parameterise: Program format and scoring metric.
- evidence: forge/tests/{test_cli,test_compile}.py (20 tests); tests/unit/learning/{programs,program-promotion,promote-script}.test.ts.

## clinicos / ai-endpoint-contracts-soap-scribe  [platform]  reuse=3 maturity=1 coupling=medium effort=M
- name: AI endpoint contracts (heuristic stubs)
- paths: backend/src/routes/ai.js, backend/src/routes/encounters.js, backend/src/routes/public.js, frontend/src/hooks/useAI.js, gemini.md
- summary: JSON request/response contracts for scribe, copilot, document, report analysis, translate and pre-intake, implemented as deterministic heuristics with fake latency; no LLM call exists.
- interface: /api/ai/* endpoints; SOAP JSON schema in gemini.md.
- external: 
- parameterise: Use as contract spec for a provider-backed service with schema validation, PHI redaction and cost caps.
- evidence: No LLM SDK in the repo; ai.js lines 380-540 and 740-962 not read.
