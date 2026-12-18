# Provenance: design-color-science

Never copied into apps (`files.exclude`).

## Sources

- **harness** (primary): `shared/color.ts` (OKLab/OKLCH conversion, chroma-bisection gamut mapping, luminance, contrast, the floored `ratioLabel`, grades, best ink, ramps, harmony, Machado 2009 matrices, confusable pairs), `server/brain/creative/color.ts` (the creative-side copy of the same maths, merged into one path), `server/site/tokens.ts` (seams `toward`, `PAIR_RULES`, `TONE_ROLES`, `contrastMatrix`, the solver and the mid-tone paper tint), `server/report/studio/palette.ts` (the second consumer of the solver: the reason it takes a plain seed), `tests/site/tokens.test.ts` and `tests/brain/color.test.ts` (both ported below)
- **cohost** (secondary): `lib/public-site/color.ts` (seams `blendOver`, `legibleOn`: alpha compositing, NaN for unreadable input, the exact sRGB-mix bisection that became `toward(..., { preserveHue: false })`), `tests/unit/public-color.test.ts` (ported below)
- **picasso** (secondary): `src/lib/colour/convert.ts` (null-returning parse), `src/lib/colour/contrast.ts` and `src/components/ui/color-contrast.ts` (grade vocabulary for chips), `src/lib/colour/ciede2000.ts` (the CIEDE2000 implementation), `tests/unit/gates/ciede2000.test.ts` (the 34 Sharma pairs, ported below)
- rolo: not available in this container; not needed by this unit.

## Absorbed candidates

- color-science
- palette-solver

## Ledger lessons

| Ledger | Class | Where |
|---|---|---|
| L0292 | defect | INV-design-color-science-1 (probe: rounding instead of flooring) |
| L0293 | defect | INV-design-color-science-2 (made a security invariant with a probe: an unanchored pattern lets a trailing declaration through) |
| L0294 | defect | INV-design-color-science-3 (made a tested invariant with a probe on the surface list) |
| L0295 | defect | INV-design-color-science-4 (probe: best instead of worst background) |
| L0296 | design | INV-design-color-science-5 -> AGENT.md#gotchas; also tested |
| L0297 | defect | INV-design-color-science-6 |

Added by this build: INV-7 (200 random seeds), INV-8 (parse fuzz), INV-9 (gamut mapping), INV-10 (the signal is kept), INV-11 (no silent pass), INV-12 (APCA out of scope, design -> AGENT.md#gotchas), INV-13 (hue drift tolerance, the palette-solver risk), INV-14 (NEW themes only, design -> AGENT.md#gotchas), INV-15 (NaN fails closed). Added in fix round 1: INV-16 (security, from L0293's class of defect: `safeHex` is single-line; its probe adds the `m` flag, which a test with only one-line inputs could not see; cited by the same test as INV-2 because each lesson carries one probe).

Candidate verification items: published vectors -> `test/contrast.test.ts` (21:1, 4.48:1), `test/convert.test.ts` (OKLab reference), `test/science.test.ts` (Sharma pairs, Machado primaries); round trip, gamut and `ratioLabel(4.499)` -> `test/convert.test.ts`, INV-1, INV-9; 1000-string fuzz -> INV-8; 200 random seeds -> INV-7; 12 golden seeds -> `test/fixtures/solver-golden.json`, compared with deepEqual (never rewritten by the test); WCAG/APCA risk -> INV-12; hue drift risk -> INV-13 (measured worst 1.33 degrees over 400 seeds, tolerance 12).

## Ported tests

| Source test | Status | New test title or reason |
|---|---|---|
| harness `tests/site/tokens.test.ts` "12 personalities as written" | changed | "matches the golden role sets for 12 fixed seeds" (personalities are one product's themes; 12 neutral seeds stand in) |
| harness `tests/site/tokens.test.ts` "12 personalities x 20 brands (240 combinations): every pair meets its minimum and the accent is kept" | changed | "[INV-design-color-science-7] 200 random seeds in both modes: every rule, recomputed, meets its minimum" |
| harness `tests/site/tokens.test.ts` "is the same list in the QA report as in the solver (PAIR_RULES is both)" | ported | "the QA matrix and the solver's constraints are the same list, per mode" |
| harness `tests/site/tokens.test.ts` "the ratio in a row is floored, never rounded up to a pass" | ported | "a row's label is floored and the raw ratio decides: #777777 secondary text on white reads 4.4 and fails" |
| harness `tests/site/tokens.test.ts` "the focus ring is the tone's text colour, so it meets 3:1 on every tone" | ported | "[INV-design-color-science-5] the focus ring is the tone's text colour, so it meets 3:1 on every tone" |
| harness `tests/site/tokens.test.ts` "a yellow accent stays yellow and the label on it is the ink (the deck solver darkened it and failed the label)" | changed | "[INV-design-color-science-10] a yellow signal stays yellow and its label is the ink; the text twin is darker" |
| harness `tests/site/tokens.test.ts` "when neither ink nor paper reaches 4.5:1 on a mid-tone accent, the label is solved and the accent still does not move" | ported | "when neither ink nor page reaches 4.5:1 on a mid-tone signal, the label is solved and the signal does not move" |
| harness `tests/site/tokens.test.ts` "black or white reaches 4.5:1 on every accent, which is why the accent never has to move" | ported | "black or white reaches 4.5:1 on every signal colour, which is why the signal never has to move" |
| harness `tests/site/tokens.test.ts` "a dark personality gets a dark page, a light ink and a night band deeper than the page" | changed | "dark mode gets a dark page, a light ink, surfaces lighter than the page and a band deeper than it" |
| harness `tests/site/tokens.test.ts` "a light personality gets a deep night band in the ink's hue" | merged | into "dark mode gets a dark page, a light ink, surfaces lighter than the page and a band deeper than it" |
| harness `tests/site/tokens.test.ts` "polarity follows the paper actually used, not the personality's label" | changed | "a paper is used for the mode its lightness belongs to, and a mismatch is a warning" |
| harness `tests/site/tokens.test.ts` "a mid-tone paper becomes a tint of itself so 7:1 text is possible, and says so" | ported | "[INV-design-color-science-6] a mid-tone paper becomes a tint of itself so 7:1 text is possible, and says so" |
| harness `tests/site/tokens.test.ts` "the brand with a saturated green page still gets 7:1 text on every personality" | merged | into INV-6 (the saturated green page #2E8B57 is its second case) |
| harness `tests/site/tokens.test.ts` "an invisible hairline is replaced by a visible one" | changed | "the hairline is visible on the page" (the seed takes no hairline colour; the solved one is checked) |
| harness `tests/site/tokens.test.ts` "maps the lightest colour to the page of a light personality and the darkest to its text" | not portable | maps a brand kit onto a product's site spec (`brandLook`); no such mapping here, the seed is plain |
| harness `tests/site/tokens.test.ts` "a dark personality takes the brand's dark colour as the page" | not portable | `brandLook` site-spec mapping; the nearest behaviour is the `paper` seed, tested by the polarity test |
| harness `tests/site/tokens.test.ts` "leaves the accent out when the brand has none, so a later personality keeps its own" | not portable | `brandLook` personality layering; no personalities here |
| harness `tests/site/tokens.test.ts` "returns null for a brand with no usable colour" | not portable | `brandLook`; an unusable brand here is a warning and ok=false (INV-2 hostile seeds) |
| harness `tests/site/tokens.test.ts` "a paper or ink in the look derives a new mute and rule; an accent alone changes only the accent" | not portable | `brandLook` look overrides of a site spec |
| harness `tests/site/tokens.test.ts` "ignores a look value that is not a hex colour" | not portable | `brandLook` look values; seed validation is covered by INV-2 hostile seeds |
| harness `tests/site/tokens.test.ts` "has every palette role, the type, space and shape tokens in one :root rule inside @layer tokens" | not portable | stylesheet generation belongs to design-tokens-build; this module emits DTCG (`toDtcg` test) |
| harness `tests/site/tokens.test.ts` "switches the tone variables with [data-tone], every tone setting every variable" | not portable | CSS output; the slot table itself is tested through `toneVars` in INV-5 |
| harness `tests/site/tokens.test.ts` "tokensCss adds the caller's variables (the font stacks), validated, and can leave the layer off" | not portable | stylesheet generation (design-tokens-build) |
| harness `tests/site/tokens.test.ts` "every value is a plain CSS custom property value (nothing that loads, closes a rule or opens a tag)" | not portable | stylesheet values; the colour half is INV-2 (only #RRGGBB leaves the solver) |
| harness `tests/site/tokens.test.ts` "is byte-identical on a second build, and different personalities give different sheets" | not portable | stylesheet bytes; determinism is "is deterministic in any order of seeds" |
| harness `tests/site/tokens.test.ts` "a shape value that is not a plain length or shadow is refused and replaced, with an issue" | not portable | shape tokens are not colour |
| harness `tests/site/tokens.test.ts` "an unusable type scale is reported and replaced by a safe one, so the page is still drawn" | not portable | type tokens are not colour |
| harness `tests/site/tokens.test.ts` "reports the tokens that may not double under zoom" | not portable | type and space tokens are not colour |
| harness `tests/site/tokens.test.ts` "knows every custom property the tokens, the tone switches and the font stacks define" | not portable | CSS variable lint belongs to design-lint |
| harness `tests/site/tokens.test.ts` "finds the variable the prototype's base sheet used and never defined (--step-6)" | not portable | CSS variable lint (design-lint) |
| harness `tests/site/tokens.test.ts` "a variable the sheet defines itself, or reads with a fallback, is not undefined" | not portable | CSS variable lint (design-lint) |
| harness `tests/site/tokens.test.ts` "reads the palette back from the stylesheet's variables, and null when a role is missing" | not portable | reads a stylesheet; this module takes role sets, and `toDtcg` returns null for a missing role |
| harness `tests/site/tokens.test.ts` "a passing palette has nothing to fix" | merged | into "a damaged foreground repaired with toward passes, and the page, surfaces and signal are untouched" (a passing role is returned unchanged: "returns a passing colour unchanged, normalised to #RRGGBB") |
| harness `tests/site/tokens.test.ts` "a damaged foreground is moved until its pair passes; the page, the surface and the accent are never touched" | changed | "a damaged foreground repaired with toward passes, and the page, surfaces and signal are untouched" (repair by `toward` on a role set instead of stylesheet patch ops) |
| harness `tests/site/tokens.test.ts` "a user who changes the accent in the stylesheet gets the stale label and text twin repaired, not the accent" | not portable | stylesheet read-back and patch ops; keeping the signal is INV-10 |
| harness `tests/site/tokens.test.ts` "keeps hue and chroma, moves lightness, and satisfies the worst of several backgrounds" | ported | "[INV-design-color-science-4] satisfies the WORST of several backgrounds and keeps the hue" |
| harness `tests/site/tokens.test.ts` "returns the colour unchanged (normalised) when it already passes" | ported | "returns a passing colour unchanged, normalised to #RRGGBB" |
| harness `tests/site/tokens.test.ts` "goes the way that can reach the target on a mid-tone background" | ported | "goes the way that can reach the target on a mid-tone background" |
| harness `tests/site/tokens.test.ts` "falls back to the better extreme when nothing reaches it" | ported | "falls back to the better extreme when nothing reaches the target, and clamps a junk minimum" |
| harness `tests/site/tokens.test.ts` "400 random looks and shape values: no throw, only #RRGGBB colours, nothing that closes a rule or opens a tag" | changed | "[INV-design-color-science-2] 400 hostile seeds never throw, give only #RRGGBB roles and warn" |
| harness `tests/site/tokens.test.ts` "builds the same tokens in any order of personalities" | changed | "is deterministic in any order of seeds" |
| harness `tests/site/tokens.test.ts` "resolves every tone to the colours the matrix proved, and the fluid sizes to the formula at 360 and 1440 px" | not portable | needs Chromium and a stylesheet; no CSS is emitted here and Chrome is not installed |
| harness `tests/brain/color.test.ts` "contrast follows WCAG: black on white is 21, #777 on white is 4.478" | merged | into "black on white is 21:1, #777 on white 4.48:1, #767676 the lightest grey that passes 4.5:1" |
| harness `tests/brain/color.test.ts` "a ratio is shown floored: 4.499 reads 4.4 and fails, never 4.5" | merged | into "[INV-design-color-science-1] ratioLabel floors to one decimal: 4.499 reads 4.4 and no label ever reads above its ratio" |
| harness `tests/brain/color.test.ts` "hex -> OKLCH -> hex round-trips the Caffn kit (delta-E under 0.1)" | changed | "oklchToHex(hexToOklch(h)) round-trips within 1/255 for 3000 random colours" (the kit is one product's colours; random colours stand in, with a tighter bound) |
| harness `tests/brain/color.test.ts` "an out-of-gamut request is chroma-reduced, not clipped: hue and lightness hold" | merged | into "[INV-design-color-science-9] oklchToHex never returns an out-of-range hex and keeps the hue while reducing chroma" (now also pins the result to the gamut edge) |
| harness `tests/brain/color.test.ts` "20,000 gamut-mapped conversions stay well under half a second" | ported | "20,000 gamut-mapped OKLCH conversions finish well under half a second" |
| harness `tests/brain/color.test.ts` "bestInk picks by contrast, not by a luminance cut-off" | ported | "bestInk measures rather than cutting at a luminance, ties go to the first candidate" |
| harness `tests/brain/color.test.ts` "harmonies turn the hue at the same lightness and chroma" | ported | "turns the hue for each harmony and keeps lightness; monochrome steps lightness" |
| harness `tests/brain/color.test.ts` "a ramp has eleven steps, keeps the source colour and runs light to dark" | ported | "gives 11 steps from light to dark, keeps the colour at its own step and holds the contrast anchors" |
| harness `tests/brain/color.test.ts` "the CVD matrices are Machado's: every row sums to 1 (white stays white) and greys stay grey" | merged | into "keeps greys, is the identity at severity 0 and for normal vision, and refuses junk" (white and black stay themselves under all three matrices, which is rows summing to 1) and "maps the pure primaries to the matrix columns" |
| harness `tests/brain/color.test.ts` "confusablePairs finds a pair a colour-blind person cannot separate" | ported | "confusablePairs finds the red/green pair a deuteranope cannot tell apart, closest first" |
| harness `tests/brain/color.test.ts` "approved pairs for the Caffn kit: Roast on Foam and Coorg green on Foam read, Crema on Foam does not" | not portable | `approvedPairs` over one product's named kit; the general check is `contrastMatrix` over a rule table |
| harness `tests/brain/color.test.ts` "the contrast matrix is square, symmetric in ratio and marks the diagonal" | not portable | a square every-colour-against-every-colour matrix of a brand kit is a product report; here `contrastMatrix` measures a rule table on a role set |
| harness `tests/brain/color.test.ts` "roles: declared roles win, the rest are inferred the same way every time" | not portable | inferring roles for a brand kit's named colours is a product feature; roles here come from the solver |
| harness `tests/brain/color.test.ts` "usage shares add to 100 and weight the background most" | not portable | usage shares of a brand kit are a product feature |
| harness `tests/brain/color.test.ts` "names and CSS strings are for people" | not portable | colour naming and CSS strings for a product's kit page |
| cohost `tests/unit/public-color.test.ts` "contrastRatio matches the WCAG reference values" | merged | into "black on white is 21:1, #777 on white 4.48:1, #767676 the lightest grey that passes 4.5:1" |
| cohost `tests/unit/public-color.test.ts` "contrastRatio is NaN for anything that is not a 6-digit hex colour" | changed | "[INV-design-color-science-15] an unreadable colour gives NaN contrast, which fails every minimum and grades fail" (every CSS colour syntax is read here, so only unreadable input is NaN) |
| cohost `tests/unit/public-color.test.ts` "the brand orange and the default property colour are darkened to carry white text" | not portable | pins one product's brand colours |
| cohost `tests/unit/public-color.test.ts` "a colour that already reaches the ratio is returned exactly as typed" | merged | into "returns a passing colour unchanged, normalised to #RRGGBB" |
| cohost `tests/unit/public-color.test.ts` "the darkening is the smallest one that reaches the ratio, and it keeps the hue" | changed | "without hue preservation it mixes toward black or white, the smallest exact fix for one pair" |
| cohost `tests/unit/public-color.test.ts` "every colour of a coarse RGB grid ends up readable on white, unchanged when it already was" | merged | into INV-4 (150 seeded colours against three backgrounds each) |
| cohost `tests/unit/public-color.test.ts` "white and near-white accents are darkened all the way down to something readable" | merged | into INV-4 and INV-7 (near-white seeds) |
| cohost `tests/unit/public-color.test.ts` "input that is not a 6-digit hex falls back to the readable brand colour" | not portable | a product fallback colour; `toward` returns the better extreme for unreadable input (falls-back test) |
| cohost `tests/unit/public-color.test.ts` "legibleOn works against a tinted background too, and a bad background is not a crash" | merged | into INV-4 (tinted backgrounds; unreadable backgrounds are ignored) |
| cohost `tests/unit/public-color.test.ts` "accentOnTint needs a little more than accentForText because the tint is not quite white" | not portable | a product helper; the general case is solving against every surface (INV-3, INV-4) |
| cohost `tests/unit/public-color.test.ts` "blendOver mixes the way a CSS alpha does and refuses what it cannot read" | ported | "blendOver paints a tint over an opaque page, using the colour's own alpha unless one is given" |
| cohost `tests/unit/public-color.test.ts` "the work is constant: a long run of awkward colours is instant" | not portable | performance guard for a product helper; `toward` is bounded by fixed iteration counts (at most 2 x 401 scan steps and 16 bisections); the gamut-mapping guard is ported from harness below |
| cohost `tests/unit/public-color.test.ts` "heroGradient carries white text from end to end, for any colour a host can pick" | not portable | a product's hero gradient |
| picasso `tests/unit/gates/ciede2000.test.ts` "reproduces all 34 published pairs to 1e-4" | ported | "matches all 34 Sharma test pairs to 1e-4, in both argument orders" |
| picasso `tests/unit/gates/ciede2000.test.ts` "is symmetric" | merged | into "matches all 34 Sharma test pairs to 1e-4, in both argument orders" |
| picasso `tests/unit/gates/ciede2000.test.ts` "is zero for identical colours, including on the achromatic axis" | ported | "is zero for identical colours, also on the achromatic axis; large for black and white; NaN for junk" |
| picasso `tests/unit/gates/ciede2000.test.ts` "picks the nearest approved colour and reports the distance" | not portable | nearest-colour lookup against an approved list is a product gate, not in this interface |
| picasso `tests/unit/gates/ciede2000.test.ts` "returns null for an empty candidate set, rather than a false match" | not portable | same nearest-colour lookup |
| (none) | new | "maps the pure primaries to the matrix columns" (Machado 2009 published matrices) |
| (none) | new | "hexToOklch matches the published OKLab reference values" |
| (none) | new | "[INV-design-color-science-8] 1000 malformed strings: parseColor returns null and never throws" |
| (none) | new | "derives a theme from a brand colour with every pair passing, offline and deterministic" (the `examples/usage.ts` smoke) |
| (none) | new | "[INV-design-color-science-11] a rule that cannot be met is a warning and ok is false, never a silent pass" |

| (none) | new | "rules that pull a role toward a dark AND a light background are solved together, each with its own minimum" (fix round 1) |
| (none) | new | "a translucent seed is a warning and ok is false, never silently used as opaque" (fix round 1) |
| (none) | new | "untyped bad arguments never throw: null options, prototype keys, junk rules and role sets" (fix round 1) |
| (none) | new | "confusablePairs fails closed: a threshold that is not a finite positive number, or an unknown vision, is null" (fix round 1) |
| (none) | new | "an untyped vision, harmony or weight never throws and never reads the prototype" (fix round 1) |
| (none) | new | "null or junk options and candidate lists never throw" (fix round 1) |

## Deviations

- `solvePalette` returns `roles: { light?, dark? }` (one full role set per derived mode) instead of a flat `roles`, because `mode: "both"` must return both sets; the matrix rows carry their mode.
- The seed has no `tone`; tone is a property of a section, so it is the argument of `toneVars(roles, tone)`. The seed gains an optional `paper` (a page colour to start from).
- Role names follow the token contract (canvas, surface-1/2, surface-inverse, on-inverse, ink-1/2, line-1/3, ring, signal, on-signal, signal-ink) plus `secondary` and `secondary-ink`, an extension for the second spot colour.
- `confusablePairs(palette, { minDeltaE, visions? })`: `visions` instead of `types`, it includes normal sight by default, and `minDeltaE` is required (no hidden threshold).
- `simulateCvd` severity between 0 and 1 interpolates linearly between the identity and the severity-1 matrix, an approximation of Machado's per-severity tables (only severity 1 is checked against published values).
- `toDtcg` takes one mode's role set and returns null when any role is not a colour, instead of replacing it. `toneVars` likewise returns null when a slot's role is not a #RGB/#RRGGBB colour, and returns its slots normalised to #RRGGBB.
- `confusablePairs` returns null (not an empty list) for a threshold that is not a finite positive number, an unknown vision or a palette that is not a list, so a QA check with a bad threshold fails closed.
- `toward` searches both lightness (or mix) directions and returns the passing colour nearest the start, scanning in steps of 0.0025 lightness; the source walked one direction picked by the better extreme in steps of 0.01. The solver gives each rule its own minimum (the source used the largest minimum of a role for every background) and builds every background role before solving any foreground. Fix round 1 regenerated `test/fixtures/solver-golden.json`: 11 values of the grey seeds #777777, #FAFAFA and #050505 moved by one 8-bit step in one channel (the nearer passing colour), every other value and every `ok` flag is unchanged.
- `solvePalette` warns (ok false) about a translucent seed and about an entry of `rules` that is not a pair rule; both were used silently before.
- The inverse and signal tones use their one label colour (`on-inverse`, `on-signal`) for every text, line and control slot.
- No APCA helper: the brief summary mentions APCA-style helpers, but its own risk says APCA is out of scope for the gate; a helper nobody may gate on was left out (INV-12).
- Gamut mapping keeps hue within about 7 degrees for L >= 0.1; below that, 8-bit rounding of a near-black can move the hue further (INV-9 asserts the bound only where hue is meaningful).
- No `src/server.ts` or `src/next.ts`: nothing here needs a framework API.
