# Build contract: {{project_name}}

Frozen contracts and directory ownership for parallel agents.

## Frozen contracts

(List each frozen interface: schema, API shapes, event names.) Change protocol: additive edits only, a version bump,
and the owner named in the change.

## Directory ownership

One owner per path; globs of different owners must not overlap.

```ownership
| glob | owner |
|---|---|
| docs/** | lead |
| src/** | lead |
```

## Migration number ranges

Each agent numbers its migrations inside its own range, so parallel work never collides on a number.

```migrations
| owner | first | last |
|---|---|---|
| lead | 1 | 99 |
```
