# Changelog

## 0.1.0

- [feat] Token contract v1: 60 colour roles in six groups (`TOKEN_ROLES`, equal to the theme schema), `tokenVar`, `isTokenRole`, and the space, type, font, radius, shadow, density, motion, z, breakpoint and glass scales with `scaleVar`.
- [feat] The data-driven contrast table: `PAIRS` (88 rows, three pinned regressions), `VIZ_RULES` and `REGRESSIONS`; `gateTheme`, `checkPairs`, `checkGlass` and the hex `contrastHex` measure, with an injectable measure for other colour syntaxes. Unreadable colours fail closed.
- [feat] Theme files: `themeProblems` and `resolveTheme` reject an incomplete theme, an undeclared mode and any role value that is not an anchored colour literal; the neutral `foundry-plain` reference theme passes the gate in light and dark.
- [feat] Stylesheets: `css/tokens.css` (scales, light and dark scopes, aliases and two-layer tinted shadows on every scope, density and reduced motion outside mode scopes), `css/tailwind-theme.css` (Tailwind v4 `@theme inline reference` bridge and a `dark:` variant that skips forced-light islands), `css/surfaces.css` (surface, raised, glass with opaque fallbacks and a solid preset, glows, grain, chamfer, atmosphere).
- [feat] `OVERLAY_STYLES`, `shadowAlpha` and `borderShadowConflict` for the one-edge rule; `ALIASES` and `contractManifest()`, published as `contract/tokens.manifest.json`.
