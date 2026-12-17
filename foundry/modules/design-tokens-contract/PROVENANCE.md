# Provenance: design-tokens-contract

Never copied into apps (`files.exclude`).

## Sources

- **evntx** (primary): `apps/web/src/app/globals.css` (the three-layer token file: raw values per scope, the shadcn alias block redeclared on every scope, the `@theme inline` map; role vocabulary canvas, surface-1..3, ink-1..3, line-1, line-ink, signal with ink and wash, four state tones with mark and wash, viz-1..8, density), `docs/DESIGN.md` (the pairs table, the two contrast regressions, the chart rules), `apps/web/test/tokens.test.ts` (ported below)
- **nitksaa** (primary): `src/app/globals.css` (hue-locked neutrals, every state with soft, border and ink steps; radius, tinted shadow and motion tokens beside the palette)
- **getfit** (secondary): `src/app/globals.css` (layering discipline: raw variables, then `@theme inline`; chart and state pairs with documented ratios)
- **stridez** (secondary): `src/styles/tokens.css`, `src/styles/globals.css` (ramps rebuilt with monotonic lightness; grain)
- **tcktng** (secondary): `src/app/globals.css`, `src/app/theme.css` (shadows, glass, grain and the light layer)
- **vep** (secondary): `apps/web/src/app/globals.css` (ink-tinted elevation, coloured glows, page atmosphere, glass)
- **edubuddy** (reference): `src/app/globals.css` (single-attribute theme resolution, `color-scheme` per theme, dark status pairs re-picked)
- **mrko** (reference): `agency-os/src/styles/globals.css` (glass whose light mode needs `!important` remaps: the thing not to copy)
- rolo: not available in this container; not needed by this unit.

Not copied: product prefixes, product colours (the reference theme is new and neutral), a card with both a border and a
6% shadow (vep), a density reset inside the dark scope (found in the primary source; density now lives only on `:root`
and `[data-density]`), glass light-mode patches with `!important` (mrko).

## Absorbed candidates

- tokens-core
- surface-elevation

## Ledger lessons

| Ledger | Class | Where |
|---|---|---|
| L0286 | defect | INV-design-tokens-contract-1 (raw variables per scope plus the `@theme` map); INV-12 (dark: variant) and INV-4 (no self-reference) follow from it |
| L0287 | defect | INV-design-tokens-contract-2 (made a tested invariant: aliases and shadows on every scope, checked in the cascade and through Tailwind) |
| L0288 | defect | INV-design-tokens-contract-13 (made a tested invariant on the reference theme); also AGENT.md#gotchas |
| L0325 | defect | INV-design-tokens-contract-14 (made a tested invariant with a probe); also AGENT.md#gotchas |
| L0326 | defect | INV-design-tokens-contract-15 (made a tested invariant); also AGENT.md#gotchas |

Added by this build: INV-3 (every role in every scope, no undeclared var), INV-5 (density and motion outside mode
scopes), INV-6 (pairs table, both modes), INV-7 (text on glass over the worst backdrop), INV-8 (glass fallbacks),
INV-9 (theme completeness), INV-10 (unreadable colours fail closed, probe), INV-11 (chart hue gap from the signal,
probe), INV-16 (anchored colour values, security, probe), INV-17 (glass budget and the solid preset, design ->
AGENT.md#gotchas, the surface-elevation risk), INV-18 (Tailwind v3 consumers, design -> AGENT.md#gotchas, the
tokens-core risk), INV-19 (JSON manifest equals the code), INV-20 (roles equal the theme schema).

Candidate verification items: tsc on the entry -> strict tsc over `src/index.ts`; every role in every scope and no
undeclared `var(--x)` -> INV-3; contrast gate in both modes -> INV-6; Tailwind v4 fixture with a `.theme-light` island
inside `.dark` -> `test/tailwind.test.ts` (INV-2 title, runs where tailwindcss is installed); text on `.glass` -> INV-7;
`@supports not (backdrop-filter)` -> INV-8; src size -> C19.

## Ported tests

| Source test | Status | New test title or reason |
|---|---|---|
| evntx `apps/web/test/tokens.test.ts` "%s on %s >= %d:1 (PAIRS, light and dark)" | changed | "[INV-design-tokens-contract-6] the reference theme meets every pairs row in light and in dark" (about 40 rows per theme became 87 data rows over the contract roles, measured on the theme file instead of parsed CSS) |
| evntx `apps/web/test/tokens.test.ts` "keeps the signal hue out of the categorical chart palette" | changed | "[INV-design-tokens-contract-11] a chart slot inside the signal's hue band fails the gate as viz-signal-hue" (a gate rule with a probe, plus a failing fixture) |
| evntx `apps/web/test/tokens.test.ts` "gives focused elements a solid outline style back after outline-none" | not portable | a base-stylesheet rule (focus outline), which belongs to design-base-css; this unit pins the ring colour rows instead (regression `focus-ring-on-raised-surface`) |

## Deviations

- The entry is `src/index.ts` (check C02), not `tokens/index.ts`; stylesheets are in `css/`, the JSON manifest in `contract/`.
- The pairs table has 87 rows (every text role on every text surface, state tones, chart marks) instead of about 40.
- The shadow scale's flat step is `none`; the dark elevation tint uses `surface-sunken`, because an ink-tinted shadow is invisible on a dark canvas.
- The chart colour-vision rules (CIEDE2000, Machado) are checked in tests through a helper: design-color-science is outside this unit's dependency closure.
- The Tailwind v4 leg needs tailwindcss (pinned 4.3.5), which the repository root does not install; it is skipped there.
- Mode scopes also answer to `[data-mode="light|dark"]` beside the classes.
- Fix round 1: `dark:` excludes only light scopes inside a dark scope (supported to dark > light > dark); the gate takes an injected `ColorReader` for glass and the chart hue gap as well as pairs; the test cascade throws on what it cannot model; alias names are reserved (contract test), and design-color-science's `secondary` extension must be renamed before design-tokens-build reads solver output (no new contract role in this round).
- The bridge is `@theme inline reference`, not plain `@theme inline` (plain emits self-referencing variables for scale names).
