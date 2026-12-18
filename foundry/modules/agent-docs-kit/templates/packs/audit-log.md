# Pack: audit-log

Enforced by: manual

Stamped when changes to money, records, permissions or consent must be traceable.

## Rule

| P-AUDIT-1 | Every write that touches money, records, permissions or consent records an audit entry in the same transaction. | An audit entry written after the commit is lost exactly when something fails. | UNENFORCED |

## Invariant

| INV-AUDIT-1 | The audit write and the change it records commit or roll back together. | review of each audited write | manual |
