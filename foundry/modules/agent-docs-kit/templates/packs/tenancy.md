# Pack: tenancy

Enforced by: manual

Stamped when one deployment serves several organisations.

## Rule

| P-TENANCY-1 | Every query is scoped to the tenant taken from the session, never from the request body. | A tenant id the client can send is a tenant id the client can change. | UNENFORCED |

## Invariant

| INV-TENANCY-1 | A tenant never reads or writes another tenant's rows. | a cross-tenant test for every new query | manual |
