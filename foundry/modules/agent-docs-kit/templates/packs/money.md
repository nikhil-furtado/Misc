# Pack: money

Enforced by: manual

Stamped when the product handles money. The Foundry module gates do not lint app code for floating-point money, so
review enforces this until the app adds its own check.

## Rule

| P-MONEY-1 | Money is integer minor units (paise, cents) in every column, variable and API field; format only at the edge. | Floating point drops and invents fractions, and a rounding drift in a ledger is a real loss. | UNENFORCED |
| P-MONEY-2 | Balances are derived from the ledger, never stored as a mutable column. | A stored balance drifts from its ledger and nothing says which one is right. | UNENFORCED |

## Invariant

| INV-MONEY-1 | Every money amount is an integer count of minor units; no money column is a float or decimal of major units. | money columns reviewed in each migration | manual |
