# Sample app: rules for coding agents

This file is the one source of rules for every coding agent working here; `AGENTS.md` only points to it. Keep it short
(the lint budget is 400 lines): detail belongs in `docs/`, because a long rules file is cut off in an agent's context.

## Read first

1. `docs/PROGRESS.md`: start at "Resume here"; it says where the last session stopped and what comes next.
2. `docs/ARCHITECTURE.md`: pinned stack, invariants (each with its enforcing check and status), env variables.
3. `docs/DECISIONS.md`: decisions already taken and every deviation from the requirements. Do not reopen one silently;
   add a new entry that supersedes it.

## Non-negotiables

Each rule carries its reason, so a case the rule did not foresee can still be judged, and the check that enforces it.
`UNENFORCED` means no check exists yet: the rule still holds, and adding its check is welcome work.

| id | rule | why | enforced by |
|---|---|---|---|
| N1 | Write the user's request or feedback into `docs/PROGRESS.md` before acting on it. | A session that ends or is compacted mid-task loses whatever lived only in its context. | UNENFORCED |
| N2 | Requirements and decisions live in files under `docs/`, never only in the conversation. | A requirements document has been lost to context compaction before. | `tools/agent-docs/protocol-lint.mjs` |
| N3 | Logs are append-only: add entries, never rewrite, shorten or summarise old ones. | A log cut short with a placeholder lost its history for good. | `tools/agent-docs/protocol-lint.mjs` |
| N4 | Committed agent documents use repository-relative paths only. | A machine-local path stops working on the next machine and leaks who built it. | `tools/agent-docs/check-rules-file.mjs`, `tools/agent-docs/protocol-lint.mjs` |
| N5 | No secret, credential or personal data in any committed file, documents included. | Protocol and rules files are committed and read by everyone who clones the repository. | UNENFORCED |
| N6 | Every invariant in `docs/ARCHITECTURE.md` names its enforcing check, or says manual or aspirational. | A rule with no check drifts while it still reads as a guarantee. | `tools/agent-docs/check-architecture-doc.mjs` |
| N7 | Every deviation from the requirements gets a `docs/DECISIONS.md` entry with its cost and how to reverse it. | Undocumented deviations read later as features that were never built. | `tools/agent-docs/check-architecture-doc.mjs` |
| N8 | Permissions live in `.claude/settings.json` (shared, least privilege) and `.claude/settings.local.json` (personal, untracked); this file grants none. | A permission written as prose cannot be reviewed or revoked, and a personal grant must not reach every clone. | `tools/agent-docs/skills-verify-lock.mjs` |
| N9 | Third-party skill packs are pinned in `.claude/skills.lock.json` and installed by script, never committed. | A pinned hash catches silent upstream changes; a committed pack carries a licence obligation. | `tools/agent-docs/skills-verify-lock.mjs` |
| P-MONEY-1 | Money is integer minor units (paise, cents) in every column, variable and API field; format only at the edge. | Floating point drops and invents fractions, and a rounding drift in a ledger is a real loss. | UNENFORCED |
| P-MONEY-2 | Balances are derived from the ledger, never stored as a mutable column. | A stored balance drifts from its ledger and nothing says which one is right. | UNENFORCED |
| P-TENANCY-1 | Every query is scoped to the tenant taken from the session, never from the request body. | A tenant id the client can send is a tenant id the client can change. | UNENFORCED |

## Stop and ask

- Before changing a frozen contract or an `enforced` invariant.
- Before anything that spends money, deletes data, or touches production configuration or secrets.
- Before adding a dependency or changing a pinned version.
- When a requirement is ambiguous: write the question into `docs/PROGRESS.md` and ask. Do not pick a plausible default.

## Commands

- `npm run verify`: must pass before work is reported as done.
- `node tools/agent-docs/check-rules-file.mjs`: this file and `AGENTS.md`.
- `node tools/agent-docs/protocol-lint.mjs --base HEAD`: the memory files, including the append-only check.
- `node tools/agent-docs/check-architecture-doc.mjs`: invariants, decisions and ownership.
- `node tools/agent-docs/skills-install.mjs` then `node tools/agent-docs/skills-verify-lock.mjs`: skills and settings.

## Conventions

- Before every push, add an entry under `## [Unreleased]` in `CHANGELOG.md` and cite the work by its task id (`T-12`).
- Dates are ISO (`YYYY-MM-DD`). Paths are relative to the repository root.
- At the end of a session, rewrite the "Resume here" block of `docs/PROGRESS.md`; append everything else.

## Generated blocks

Tools rewrite the text between each pair of markers below. Write your own notes outside them.

<!-- foundry:begin -->
<!-- foundry:end -->
