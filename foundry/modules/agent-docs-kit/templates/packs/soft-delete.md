# Pack: soft-delete

Enforced by: manual

Stamped when records must be recoverable.

## Rule

| P-SOFTDELETE-1 | Records are soft-deleted (a deleted-at column), never hard-deleted by application code. | A hard delete cannot be undone and breaks the audit trail. | UNENFORCED |

## Invariant

| INV-SOFTDELETE-1 | Lists and counts exclude soft-deleted rows; restoring a row brings it back unchanged. | review of each list query | manual |
