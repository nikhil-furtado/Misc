# Decisions and deviations: {{project_name}}

Every place the build departs from the requirements, and every costly-to-reverse choice. Nothing is decided silently.
Entries are numbered `## D<n>. <title>` and are never deleted: a later entry supersedes an earlier one. Each entry
has these lines (`node tools/agent-docs/check-architecture-doc.mjs` checks them):

```text
## D1. <what was decided>

PRD clause: <the requirement or section this touches, or "none">
Built: <what exists now>
Why: <the reason, with evidence>
Preserved: <what of the requirement still holds>
Lost: <what does not>
Cost: <what this costs now and later>
Reversal: <how to undo it, and what that would take>
```
