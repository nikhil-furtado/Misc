# Changelog

## 0.1.0

- [feat] Build a token-contract theme file or a DTCG document into tokens.css (mode scopes plus the alias block), a Tailwind v4 bridge, shadcn HSL triplets, a hex module and tokens.json for email, PDF and OG, tokens.manifest.json, DTCG, a Flutter ThemeExtension and a Tailwind v3 migration preset.
- [feat] Contrast gate over the final cascade of several stylesheets (layers, !important, specificity, var() chains), manifest-driven: pairs with named minimums, ink x surface expansion, reasoned exemptions, uncovered colour tokens fail; chart hue band, CIEDE2000 distance and focus-ring rules; markdown report; `defineContrastSuite` for any runner.
- [feat] `colorReader` (the contract's tuple reader over the colour-science parser) and `withSolvedRoles` (solver output laid over a theme, solver-only roles renamed away from reserved alias names).
- [security] The gate fails closed (verify round 1): selectors are matched against the element a scope describes after canonicalising them, conditional rules are measured as variants beside the base, bare declarations in nested group rules and `@scope` are attributed, every colour declaration no measured scope took into account is reported with file:line (reasoned `ignore` entries opt out), unreadable colour values (color-mix(), lab(), light-dark(), named colours) and stale manifests (no modes, unknown modes, no scope, no pair) fail.
- [fix] The CSS reader closes blocks open at the end of input, keeps backslash escapes inside the current token, drops CDO/CDC, and is linear with bounded nesting, selectors per rule and var() work (performance-guard tests).
- [security] Reserved extension names are built from the contract's data (scale variables included); the theme id must be a lower-case slug before it reaches CSS, Dart or JS.
- [security] Only anchored colour literals and plain selectors reach an output; DTCG alias chains are bounded (8 hops) with typed errors; what cannot be measured fails the gate.
