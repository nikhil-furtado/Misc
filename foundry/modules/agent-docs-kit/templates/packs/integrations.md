# Pack: integrations

Enforced by: C12

Stamped when the app calls or receives calls from third parties. Foundry modules are held to this by the fail-open
scan (no default for a declared secret); the app keeps the same rule for its own glue.

## Rule

| P-INTEGRATIONS-1 | A webhook or API secret has no default: an unset secret rejects the request, it never falls back to a literal. | A literal fallback secret is public the moment the repository is. | UNENFORCED |

## Invariant

| INV-INTEGRATIONS-1 | An inbound webhook with an unset or wrong secret is rejected. | a test per webhook route | manual |
