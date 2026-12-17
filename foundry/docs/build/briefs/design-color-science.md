# Brief: design-color-science

Colour science and contrast-by-construction palette solver

| field | value |
|---|---|
| layer | design |
| kind | lib |
| track | ts-next |
| tier | A |
| wave | 2 |
| cut | core |
| priority | P0 |
| effort | M |
| weight | 2.0 |
| dest | modules/design-color-science |
| size_budget | {"src_lines": 1500} |
| also_writes | [] |

Summary: OKLCH/sRGB conversion, WCAG 2 contrast and APCA-style helpers, CVD simulation, ramps, gamut mapping, and a solver that derives accessible roles for NEW themes (surveyed themes are authored, never solver-synthesised).

## Dependencies (must already be built; read their AGENT.md or README, import only through exports)

- `foundry-schemas` -> `tools/schema` (tooling/tool)
- `toolchain-root` -> `tools/toolchain` (tooling/tool)

## Deliverables

- modules/design-color-science/module.json (manifest per tools/schema/module.schema.json: discover block with capabilities from the closed vocabulary, requires, env, tables, routes, lessons with invariant ids, size budget)
- modules/design-color-science/AGENT.md (90 lines or fewer, fixed headings: Use when, Not for, Install, Wire, Gotchas, Verify)
- modules/design-color-science/PROVENANCE.md (sources and absorbed candidate ids, plus a Ported tests table: every test file named in this unit's sources is listed as ported (with the new test title) or not portable (with the reason); excluded from copy-in, never copied into apps)
- modules/design-color-science/CHANGELOG.md ([security] and [breaking] tags drive foundry upgrade)
- modules/design-color-science/src/index.ts (pure public surface: no react or next imports)
- modules/design-color-science/src/{server,next}.ts (framework glue only where framework APIs are needed)
- modules/design-color-science/test/*.test.ts (vitest; test titles cite invariant ids)

## Acceptance (every item must be demonstrably true; run the commands)

- foundry verify design-color-science --strict exits 0 once module-verify and module-verify-runtime exist; until then (Tier A bootstrap) accept on strict tsc, the unit's own tests under TZ=Asia/Kolkata and UTC, and guard-scanners over modules/design-color-science. kit-conformance re-runs verify --strict on every Tier A module and sends a failing unit back to its owner
- PROVENANCE.md lists every source test file of this unit as ported or not portable with a reason (check C24); every candidate verification item below maps to a test, a manifest lesson, an AGENT.md gotcha or a recorded not-testable reason
- Unit tests against published vectors: WCAG ratios (black/white 21, #777 on white 4.48), OKLab reference values, CIEDE2000 Sharma test pairs, Machado matrices on pure primaries.
- Property tests: `oklchToHex(hexToOklch(h))` round-trips within 1/255; gamut mapping never returns out-of-range hex; `ratioLabel(4.499)` is '4.4'.
- Fuzz `parseColor` with 1000 malformed strings: always returns null, never throws.
- vitest: every `PAIR_RULES` pair meets its minimum for 200 random seeds including near-white, near-black, yellow and mid-tone seeds.
- Golden snapshots for 12 fixed seeds; deterministic across runs.
- src line count is within the size budget for effort M

## Notes

- Absorbs candidates: color-science, palette-solver.
- Interface sketches: [color-science] `parseColor(s): Rgb | null` (hex3/4/6/8, rgb(), hsl(), oklch(), named basics); `toHex(rgb)`; `hexToOklch`, `oklchToHex(l,c,h)` (gamut-mapped); `blendOver(fg, bg)`; `luminance(rgb)`; `contrast(fg, bg) -> number`; `ratioLabel(n) -> string` (floor to one decimal); `grade(ratio, {large}) -> 'AAA'|'AA'|'AA-large'|'fail'`;… || [palette-solver] `solvePalette(seed: {brand: string; secondary?: string; mode?: 'light'|'dark'|'both'; tone?: string}) -> {roles: Record<Role,string>, matrix: ContrastRow[], warnings: string[]}`; `toward(hex, backgrounds[], minRatio, {preserveHue}) -> hex`; `PAIR_RULES: readonly PairRule[]`; `toneVars(tone)` for sections that switch `…
- Lesson L0292 [color-science]: Report ratios by flooring: 4.499 must never read 4.5 (harness `ratioLabel`).
- Lesson L0293 [color-science]: Hex sanitisers must reject anything but #RGB/#RRGGBB because the result is spliced into inline styles (cohost, isw).
- Lesson L0294 [color-science]: A single hidden token at 2.98:1 (`--faint`) survived until a test asserted every text token against every surface (harness theme-css test).
- Lesson L0295 [palette-solver]: Solve against the worst of several backgrounds, not just the page colour, or the same ink fails on cards and table stripes.
- Lesson L0296 [palette-solver]: The focus ring equals the foreground role so it inherits contrast from the section it sits in (harness TONE_ROLES).
- Lesson L0297 [palette-solver]: Mid-tone brand seeds have no AA-safe accent on either extreme paper; the solver must tint or shade the paper instead of failing silently.
- Risk [color-science]: WCAG 2.x ratios disagree with perceived contrast for dark mode and thin fonts; document APCA as out of scope for the gate.
- Risk [palette-solver]: Hue drift: moving along lightness only can change perceived hue for yellows and blues; cap chroma loss or accept a documented tolerance.
- Tier A bootstrap: `foundry verify` does not exist yet when this unit is built. Accept on strict tsc, the unit's own tests (TZ=Asia/Kolkata and UTC) and guard-scanners over the unit directory; the unit is verified for real when kit-conformance re-runs `foundry verify --strict` over every Tier A module.

## Sources (read-only repositories under /home/user/<repo>; read at the seam, not whole)

- **harness** (primary): [color-science] OKLCH conversions, `contrast`, `ratioLabel` (floors, never rounds up), `grade`, `bestInk`, `deltaE`, `harmony`, `ramp` (11 steps 50-950), `simulate` (Machado 2009 CVD), `confusablePairs`, `contrastMatrix`; the dependency-free OKLab/OKLCH c… | [palette-solver] `toward()` (moves a colour along OKLCH lightness until it meets the minimum against the worst of several backgrounds), data-driven `PAIR_RULES` (ink 7:1 on paper/surface, mute/accentText/secondaryText 4.5:1, control 3:1, onAccent 4.5:1, ni… | [palette-solver] Second consumer (report studio) showing the solver reused outside sites.
  - `/home/user/harness/shared/color.ts`  [480 lines]
  - `/home/user/harness/server/brain/creative/color.ts`  [371 lines]
  - `/home/user/harness/server/site/tokens.ts`  [847 lines]
  - `/home/user/harness/tests/site/tokens.test.ts`  [788 lines]
  - `/home/user/harness/server/report/studio/palette.ts`  [546 lines]
- **cohost** (secondary): [color-science] Zero-import leaf with `blendOver` alpha compositing and AA constants; regex-validated 6-digit hex. | [palette-solver] `legibleOn` bisection as a faster exact alternative for single-pair fixes.
  - `/home/user/cohost/lib/public-site/color.ts`  [126 lines]
- **picasso** (secondary): [color-science] CIEDE2000 implementation (149 lines) and null-returning parse; `readContrast`/`contrastGrade`/`formatRatio` helpers. | [color-science] Grade vocabulary used by UI chips.
  - `/home/user/picasso/src/lib/colour/convert.ts`  [153 lines]
  - `/home/user/picasso/src/lib/colour/contrast.ts`  [101 lines]
  - `/home/user/picasso/src/components/ui/color-contrast.ts`  [80 lines]

## Absorbed candidates (2)

### color-science: Colour science primitives (OKLCH, WCAG contrast, ramps, CVD, CIEDE2000)  [P0/M]

One dependency-free TypeScript module for everything colour: parse any CSS colour to sRGB or null, OKLab/OKLCH conversion with chroma-reducing gamut mapping, alpha compositing, WCAG 2.x luminance and contrast with a floor-never-round label, grades, best-ink selection, 11-step ramps, harmony, CIEDE2000, Machado 2009 colour vision deficiency simulation and confusable-pair detection.

**best_of_breed_reason**:
harness has the broadest and best-tested implementation (OKLCH gamut mapping, CVD simulation, matrices, floor-based ratio labels, 85 golden files downstream). picasso contributes the only CIEDE2000 and the null-on-invalid contract.

**interface**:
`parseColor(s): Rgb | null` (hex3/4/6/8, rgb(), hsl(), oklch(), named basics); `toHex(rgb)`; `hexToOklch`, `oklchToHex(l,c,h)` (gamut-mapped); `blendOver(fg, bg)`; `luminance(rgb)`; `contrast(fg, bg) -> number`; `ratioLabel(n) -> string` (floor to one decimal); `grade(ratio, {large}) -> 'AAA'|'AA'|'AA-large'|'fail'`; `bestInk(bg, [ink, paper])`; `ramp(hex) -> Record<50..950,string>`; `harmony(hex, kind)`; `mixHex`; `deltaE2000(a,b)`; `simulateCvd(hex, 'deutan'|'protan'|'tritan', severity)`; `confusablePairs(palette, {minDeltaE, types})`. All pure, no throw on bad input.

**generalization**:
- Merge harness and picasso conversion code into one canonical path, keep the property tests from both.
- Drop `colorName` and the creative-brain imports; keep the module free of project imports.
- Keep `sharp`-based extraction and k-means (picasso extract.ts, kmeans.ts) out of this module.

**verification**:
- Unit tests against published vectors: WCAG ratios (black/white 21, #777 on white 4.48), OKLab reference values, CIEDE2000 Sharma test pairs, Machado matrices on pure primaries.
- Property tests: `oklchToHex(hexToOklch(h))` round-trips within 1/255; gamut mapping never returns out-of-range hex; `ratioLabel(4.499)` is '4.4'.
- Fuzz `parseColor` with 1000 malformed strings: always returns null, never throws.

**risks**:
- WCAG 2.x ratios disagree with perceived contrast for dark mode and thin fonts; document APCA as out of scope for the gate.

**lessons**:
- Report ratios by flooring: 4.499 must never read 4.5 (harness `ratioLabel`).
- Hex sanitisers must reject anything but #RGB/#RRGGBB because the result is spliced into inline styles (cohost, isw).
- A single hidden token at 2.98:1 (`--faint`) survived until a test asserted every text token against every surface (harness theme-css test).

### palette-solver: Contrast-by-construction palette solver  [P1/M]

Given one or two seed colours it derives a complete semantic role set (paper, surface, ink, mute, accent, accent-text, on-accent, control, focus, night variants) where every pair meets its declared minimum contrast by construction, using a lightness walk in OKLCH against the worst of several backgrounds.

**best_of_breed_reason**:
harness/site/tokens.ts is the only solver that guarantees all pairs of a whole role set rather than one accent against one background, and it is driven by a table (`PAIR_RULES`) that can be tested and extended.

**interface**:
`solvePalette(seed: {brand: string; secondary?: string; mode?: 'light'|'dark'|'both'; tone?: string}) -> {roles: Record<Role,string>, matrix: ContrastRow[], warnings: string[]}`; `toward(hex, backgrounds[], minRatio, {preserveHue}) -> hex`; `PAIR_RULES: readonly PairRule[]`; `toneVars(tone)` for sections that switch `data-tone`; `contrastMatrix(roles)` for QA tables; `toDtcg(roles)` adapter into tokens-build.

**generalization**:
- Strip the SiteSpec, siteOps, PatchOp and `brandRoles` coupling; take a plain seed object.
- Rename roles to the tokens-core vocabulary (signal, signal-ink, ink-1/2/3, line-ui) via a mapping table.
- Make `PAIR_RULES` injectable so an app can tighten (AAA body) or relax (large display) without forking.

**verification**:
- vitest: every `PAIR_RULES` pair meets its minimum for 200 random seeds including near-white, near-black, yellow and mid-tone seeds.
- Golden snapshots for 12 fixed seeds; deterministic across runs.

**risks**:
- Hue drift: moving along lightness only can change perceived hue for yellows and blues; cap chroma loss or accept a documented tolerance.

**lessons**:
- Solve against the worst of several backgrounds, not just the page colour, or the same ink fails on cards and table stripes.
- The focus ring equals the foreground role so it inherits contrast from the section it sits in (harness TONE_ROLES).
- Mid-tone brand seeds have no AA-safe accent on either extreme paper; the solver must tint or shade the paper instead of failing silently.


## Ledger lessons mapped to this unit (6)

Every lesson below must end up as: a test whose title cites its invariant id (defect), a mutation probe (security severity), or a mapped place (design: AGENT.md gotcha, recipe or backlog entry). `class_hint` is a heuristic; you decide.

- L0292 [defect] (color-science): Report ratios by flooring: 4.499 must never read 4.5 (harness `ratioLabel`).
- L0293 [design] (color-science): Hex sanitisers must reject anything but #RGB/#RRGGBB because the result is spliced into inline styles (cohost, isw).
- L0294 [design] (color-science): A single hidden token at 2.98:1 (`--faint`) survived until a test asserted every text token against every surface (harness theme-css test).
- L0295 [defect] (palette-solver): Solve against the worst of several backgrounds, not just the page colour, or the same ink fails on cards and table stripes.
- L0296 [design] (palette-solver): The focus ring equals the foreground role so it inherits contrast from the section it sits in (harness TONE_ROLES).
- L0297 [defect] (palette-solver): Mid-tone brand seeds have no AA-safe accent on either extreme paper; the solver must tint or shade the paper instead of failing silently.

## Environment variables

Owned by this unit: none
Used (declare `uses_env`, do not own): none
